import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  Download,
  FileSpreadsheet,
  Filter,
  Package,
  Printer,
  RefreshCw,
  Search,
  Warehouse,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { catalogApi, inventoryApi, organizationApi, reportsApi } from '../../api/services';
import type {
  Almacen,
  Categoria,
  LineaKardexDetalle,
  Movimiento,
  Producto,
  StockAlmacen,
} from '../../api/types';
import { SearchableSelect, type SearchableOption } from '../../components/SearchableSelect';
import { Empty } from '../../components/UI';
import { date, downloadCSV, money } from '../../utils/format';
import { errorMessage, getProductStock, PageHeader, type WorkspacePageProps } from './shared';

export function ReportesPage({ notify, refreshTrigger }: WorkspacePageProps) {
  // Datos maestros
  const [products, setProducts] = useState<Producto[]>([]);
  const [stock, setStock] = useState<StockAlmacen[]>([]);
  const [movements, setMovements] = useState<Movimiento[]>([]);
  const [categories, setCategories] = useState<Categoria[]>([]);
  const [warehouses, setWarehouses] = useState<Almacen[]>([]);

  // Filtros de búsqueda para seleccionar producto
  const [productCategoryFilter, setProductCategoryFilter] = useState<string>('Todos');
  const [selectedProduct, setSelectedProduct] = useState<string>('');

  // Filtros de kárdex
  const [almacenFilter, setAlmacenFilter] = useState<string>('Todos');
  const [loteFilter, setLoteFilter] = useState<string>('');
  const [searchFilter, setSearchFilter] = useState<string>('');
  const [fechaDesde, setFechaDesde] = useState<string>('');
  const [fechaHasta, setFechaHasta] = useState<string>('');

  // Paginación server-side del kárdex
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(10);
  const [totalRegistros, setTotalRegistros] = useState<number>(0);
  const [totalPaginas, setTotalPaginas] = useState<number>(1);

  // Datos del kárdex
  const [kardexLines, setKardexLines] = useState<LineaKardexDetalle[]>([]);
  const [kardexResumen, setKardexResumen] = useState<any>(null);
  const [kardexProducto, setKardexProducto] = useState<any>(null);
  const [todasLasLineas, setTodasLasLineas] = useState<LineaKardexDetalle[]>([]);
  const [loadingKardex, setLoadingKardex] = useState<boolean>(false);

  // Cargar datos maestros al inicio
  useEffect(() => {
    Promise.all([
      catalogApi.getProductos().catch(() => []),
      catalogApi.getCategorias().catch(() => []),
      organizationApi.getAlmacenes().catch(() => []),
      inventoryApi.getStock().catch(() => []),
      inventoryApi.getMovimientos().catch(() => []),
    ]).then(([loadedProducts, loadedCats, loadedAlm, loadedStock, loadedMovements]) => {
      setProducts(loadedProducts);
      setCategories(loadedCats);
      setWarehouses(loadedAlm);
      setStock(loadedStock);
      setMovements(loadedMovements);
      setSelectedProduct((current) => current || loadedProducts[0]?.id || '');
    });
  }, [refreshTrigger]);

  // Filtrar productos según la categoría seleccionada para el selector de producto
  const availableProducts = useMemo(() => {
    if (productCategoryFilter === 'Todos') return products;
    return products.filter((p) => p.categoriaId === productCategoryFilter || p.categoria?.id === productCategoryFilter);
  }, [products, productCategoryFilter]);

  // Si cambia la categoría de filtro y el producto seleccionado ya no pertenece a ella, ajustar
  useEffect(() => {
    if (availableProducts.length > 0) {
      const exists = availableProducts.some((p) => p.id === selectedProduct);
      if (!exists && selectedProduct !== '') {
        setSelectedProduct(availableProducts[0]?.id || '');
      }
    } else {
      setSelectedProduct('');
    }
  }, [availableProducts]);

  // Opciones de producto para SearchableSelect (con SKU, nombre y categoría en subtitle)
  const productOptions: SearchableOption[] = useMemo(() => {
    return availableProducts.map((p) => ({
      value: p.id,
      label: `${p.sku} · ${p.nombre}`,
      subtitle: `${p.categoria?.nombre || 'Sin categoría'} | Código: ${p.codigoBarras || p.sku}`,
    }));
  }, [availableProducts]);

  // Opciones de categoría para SearchableSelect
  const categoryOptions: SearchableOption[] = useMemo(() => {
    return categories.map((c) => ({
      value: c.id,
      label: c.nombre,
      subtitle: c.descripcion || undefined,
    }));
  }, [categories]);

  // Cargar kárdex al cambiar producto, filtros o página
  const fetchKardex = async () => {
    if (!selectedProduct) {
      setKardexLines([]);
      setKardexResumen(null);
      setKardexProducto(null);
      setTotalRegistros(0);
      setTotalPaginas(1);
      return;
    }

    setLoadingKardex(true);
    try {
      const res = await reportsApi.getKardex(selectedProduct, {
        almacenId: almacenFilter !== 'Todos' ? almacenFilter : undefined,
        fechaInicio: fechaDesde || undefined,
        fechaFin: fechaHasta || undefined,
        search: searchFilter.trim() || undefined,
        lote: loteFilter.trim() || undefined,
        page,
        limit,
      });

      setKardexLines(res.lineasKardex || []);
      setTodasLasLineas(res.todasLasLineas || res.lineasKardex || []);
      setKardexResumen(res.resumen);
      setKardexProducto(res.producto);
      setTotalRegistros(res.paginacion?.totalRegistros ?? res.lineasKardex.length);
      setTotalPaginas(res.paginacion?.totalPaginas ?? 1);
    } catch (e: any) {
      notify(errorMessage(e, 'Error al consultar el kárdex valorizado'));
      setKardexLines([]);
    } finally {
      setLoadingKardex(false);
    }
  };

  useEffect(() => {
    fetchKardex();
  }, [selectedProduct, almacenFilter, page, limit, refreshTrigger]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchKardex();
  };

  // Exportar Catálogo de Productos
  const exportProducts = () => {
    downloadCSV('inventix-productos', [
      ['SKU', 'Producto', 'Categoría', 'Stock Total', 'Costo Promedio', 'Precio Venta', 'Valorizado Costo'],
      ...products.map((product) => {
        const current = getProductStock(stock, product.id);
        return [
          product.sku,
          product.nombre,
          product.categoria?.nombre || 'General',
          current,
          product.costoPromedio,
          product.precioVenta,
          current * product.costoPromedio,
        ];
      }),
    ]);
    notify('Reporte de productos descargado en CSV');
  };

  // Exportar Movimientos
  const exportMovements = () => {
    downloadCSV('inventix-kardex-movimientos', [
      ['Fecha', 'Tipo', 'Estado', 'Motivo', 'Almacén'],
      ...movements.map((item) => [
        item.fecha,
        item.tipo,
        item.estado,
        item.motivo || '',
        item.almacenDestino?.nombre || item.almacenOrigen?.nombre || '',
      ]),
    ]);
    notify('Reporte de movimientos descargado');
  };

  // Exportar Kárdex Específico del Producto
  const exportKardexCSV = () => {
    const list = todasLasLineas.length > 0 ? todasLasLineas : kardexLines;
    if (!list.length) return;
    const prodName = kardexProducto?.nombre || 'producto';

    downloadCSV(`kardex-${kardexProducto?.sku || 'sku'}-${new Date().toISOString().slice(0, 10)}`, [
      [
        '#',
        'Fecha',
        'Tipo Operación',
        'Concepto / Motivo',
        'Almacén Origen',
        'Almacén Destino',
        'Lote',
        'Vencimiento',
        'Entrada Cant.',
        'Entrada C.U.',
        'Entrada Total',
        'Salida Cant.',
        'Salida C.U.',
        'Salida Total',
        'Saldo Cant.',
        'Saldo Costo Prom.',
        'Saldo Total',
      ],
      ...list.map((l) => [
        l.filaNro,
        date(l.fecha),
        l.tipo,
        `"${(l.motivo || '').replace(/"/g, '""')}"`,
        l.almacenOrigen || '—',
        l.almacenDestino || '—',
        l.lote || '—',
        l.loteVencimiento || '—',
        l.entrada.cantidad,
        l.entrada.costoUnitario.toFixed(4),
        l.entrada.total.toFixed(2),
        l.salida.cantidad,
        l.salida.costoUnitario.toFixed(4),
        l.salida.total.toFixed(2),
        l.saldo.cantidad,
        l.saldo.costoPromedio.toFixed(4),
        l.saldo.valorTotal.toFixed(2),
      ]),
    ]);
    notify(`Kárdex de ${prodName} exportado en CSV`);
  };

  // Cierre Diario
  const runClosing = async () => {
    try {
      const result = await reportsApi.ejecutarCierre();
      notify(`Cierre ejecutado: ${result.registros} almacenes consolidados.`);
    } catch (error) {
      notify(errorMessage(error, 'Error al ejecutar cierre'));
    }
  };

  return (
    <>
      <PageHeader
        title="Reportes y Kárdex Valorizado"
        description="Kárdex formal bajo costo promedio ponderado móvil, trazabilidad por lote y cierre de inventario."
      />

      {/* Tarjetas de Reportes Globales */}
      <div className="cards-grid report-options" style={{ marginBottom: '1.5rem' }}>
        <article className="panel report-card">
          <span className="card-icon">
            <FileSpreadsheet size={24} />
          </span>
          <h2>Catálogo Valorizado</h2>
          <p>Existencias físicas, costo promedio ponderado y valor económico total del inventario.</p>
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: 'auto' }}>
            <button className="primary full" onClick={exportProducts}>
              <Download size={16} /> Descargar CSV
            </button>
            <button className="secondary full" onClick={() => window.print()}>
              <Printer size={16} /> Imprimir / PDF
            </button>
          </div>
        </article>

        <article className="panel report-card">
          <span className="card-icon">
            <Download size={24} />
          </span>
          <h2>Trazabilidad de Movimientos</h2>
          <p>Historial completo de entradas, salidas, traslados y mermas con autorizaciones y lotes.</p>
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: 'auto' }}>
            <button className="primary full" onClick={exportMovements}>
              <Download size={16} /> Descargar CSV
            </button>
            <button className="secondary full" onClick={() => window.print()}>
              <Printer size={16} /> Imprimir / PDF
            </button>
          </div>
        </article>

        <article className="panel report-card">
          <span className="card-icon">
            <Clock size={24} />
          </span>
          <h2>Cierre Diario de Inventario</h2>
          <p>Ejecutar snapshot formal de inventario para auditoría, control de pérdidas y consistencia contable.</p>
          <button
            className="secondary full"
            style={{ marginTop: 'auto' }}
            onClick={() => void runClosing()}
          >
            Ejecutar Cierre Diario
          </button>
        </article>
      </div>

      {/* SECCIÓN KÁRDEX DETALLADO */}
      <section className="panel" style={{ padding: '1.25rem', marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 600, margin: 0 }}>Consulta de Kárdex por Producto</h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '0.2rem 0 0' }}>
              Filtra por categoría, escribe el nombre, SKU o código de barras, y audita los movimientos cronológicos con lotes.
            </p>
          </div>
          {kardexLines.length > 0 && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={exportKardexCSV}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <Download size={15} />
              Exportar Kárdex CSV
            </button>
          )}
        </div>

        {/* SELECTOR DE PRODUCTO Y FILTRO DE CATEGORÍA */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: '1rem',
            padding: '1rem',
            backgroundColor: '#f8fafc',
            borderRadius: '8px',
            border: '1px solid #e2e8f0',
            marginBottom: '1.25rem',
          }}
        >
          {/* Filtro de Categoría previa */}
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '0.35rem' }}>
              Filtrar Categoría de Productos
            </label>
            <SearchableSelect
              options={categoryOptions}
              selectedValue={productCategoryFilter}
              onSelect={(val) => {
                setProductCategoryFilter(val);
                setPage(1);
              }}
              placeholder="Todas las categorías..."
              allOptionLabel="Todas las categorías"
            />
          </div>

          {/* Selector de Producto Inteligente (Escribible directo) */}
          <div style={{ gridColumn: 'span 2' }}>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '0.35rem' }}>
              Seleccionar Producto (Escribe SKU, nombre o código de barras)
            </label>
            <SearchableSelect
              options={productOptions}
              selectedValue={selectedProduct}
              onSelect={(val) => {
                setSelectedProduct(val);
                setPage(1);
              }}
              placeholder="Escribe el nombre o SKU para seleccionar producto..."
              allOptionLabel="Selecciona un producto..."
            />
          </div>
        </div>

        {/* BARRA DE FILTROS SECUNDARIOS DE KÁRDEX (Lote, Almacén, Búsqueda, Fechas) */}
        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: '1.25rem' }}>
          <div style={{ flex: '1 1 180px' }}>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '0.35rem' }}>
              Buscar en Concepto / Comprobante
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                className="input-text"
                placeholder="Motivo, comprobante, transferencia..."
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                style={{ width: '100%', paddingLeft: '2rem' }}
              />
              <Search size={15} style={{ position: 'absolute', left: '0.65rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
            </div>
          </div>

          <div style={{ width: '150px' }}>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '0.35rem' }}>
              Filtrar por Lote
            </label>
            <input
              type="text"
              className="input-text"
              placeholder="Número de lote..."
              value={loteFilter}
              onChange={(e) => setLoteFilter(e.target.value)}
              style={{ width: '100%' }}
            />
          </div>

          <div style={{ width: '170px' }}>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '0.35rem' }}>
              Almacén
            </label>
            <select
              className="input-select"
              value={almacenFilter}
              onChange={(e) => {
                setAlmacenFilter(e.target.value);
                setPage(1);
              }}
              style={{ width: '100%' }}
            >
              <option value="Todos">Todos los almacenes</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.nombre}
                </option>
              ))}
            </select>
          </div>

          <div style={{ width: '135px' }}>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '0.35rem' }}>
              Desde
            </label>
            <input
              type="date"
              className="input-text"
              value={fechaDesde}
              onChange={(e) => setFechaDesde(e.target.value)}
              style={{ width: '100%' }}
            />
          </div>

          <div style={{ width: '135px' }}>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '0.35rem' }}>
              Hasta
            </label>
            <input
              type="date"
              className="input-text"
              value={fechaHasta}
              onChange={(e) => setFechaHasta(e.target.value)}
              style={{ width: '100%' }}
            />
          </div>

          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button type="submit" className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <Filter size={15} />
              Filtrar
            </button>
            {(searchFilter || loteFilter || fechaDesde || fechaHasta) && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setSearchFilter('');
                  setLoteFilter('');
                  setFechaDesde('');
                  setFechaHasta('');
                  setPage(1);
                  fetchKardex();
                }}
              >
                Limpiar
              </button>
            )}
          </div>
        </form>

        {/* Resumen Superior del Producto Seleccionado */}
        {kardexResumen && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '12px',
              marginBottom: '1.25rem',
            }}
          >
            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderLeft: '4px solid #64748b', borderRadius: '8px', padding: '10px 14px' }}>
              <span style={{ fontSize: '0.72rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>Saldo Inicial</span>
              <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#0f172a' }}>{kardexResumen.saldoInicial.cantidad} unds</div>
              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>{money(kardexResumen.saldoInicial.valorTotal)}</span>
            </div>

            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderLeft: '4px solid #16a34a', borderRadius: '8px', padding: '10px 14px' }}>
              <span style={{ fontSize: '0.72rem', color: '#16a34a', textTransform: 'uppercase', fontWeight: 600 }}>Total Entradas (+)</span>
              <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#16a34a' }}>+{kardexResumen.totalEntradas.cantidad} unds</div>
              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>{money(kardexResumen.totalEntradas.valorTotal)}</span>
            </div>

            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderLeft: '4px solid #dc2626', borderRadius: '8px', padding: '10px 14px' }}>
              <span style={{ fontSize: '0.72rem', color: '#dc2626', textTransform: 'uppercase', fontWeight: 600 }}>Total Salidas (-)</span>
              <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#dc2626' }}>-{kardexResumen.totalSalidas.cantidad} unds</div>
              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>{money(kardexResumen.totalSalidas.valorTotal)}</span>
            </div>

            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderLeft: '4px solid #2563eb', borderRadius: '8px', padding: '10px 14px' }}>
              <span style={{ fontSize: '0.72rem', color: '#2563eb', textTransform: 'uppercase', fontWeight: 600 }}>Saldo Final Disponible</span>
              <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#2563eb' }}>{kardexResumen.saldoFinal.cantidad} unds</div>
              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                Costo Prom.: {money(kardexResumen.saldoFinal.costoPromedio)} | {money(kardexResumen.saldoFinal.valorTotal)}
              </span>
            </div>
          </div>
        )}

        {/* TABLA FORMAL DE KÁRDEX VALORIZADO CON ÍNDICE Y PAGINACIÓN */}
        <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}>
          <div style={{ padding: '0.75rem 1rem', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
              Movimientos Registrados ({totalRegistros})
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Mostrar:</span>
              <select
                className="input-select"
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setPage(1);
                }}
                style={{ width: 'auto', padding: '0.2rem 0.5rem', fontSize: '0.75rem' }}
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>
          </div>

          {loadingKardex ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
              <RefreshCw size={24} className="spin" style={{ marginBottom: '0.5rem' }} />
              <p>Consultando kárdex valorizado en tiempo real...</p>
            </div>
          ) : !selectedProduct ? (
            <div style={{ padding: '3rem' }}>
              <Empty text="Selecciona un producto para visualizar su kárdex." />
            </div>
          ) : kardexLines.length === 0 ? (
            <div style={{ padding: '3rem' }}>
              <Empty text="No se encontraron movimientos registrados para los filtros especificados." />
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                <thead>
                  <tr style={{ background: '#f1f5f9', borderBottom: '1px solid #cbd5e1', textAlign: 'left' }}>
                    <th style={{ padding: '0.65rem 0.75rem', width: '45px' }}>#</th>
                    <th style={{ padding: '0.65rem 0.75rem', minWidth: '130px' }}>Fecha</th>
                    <th style={{ padding: '0.65rem 0.75rem' }}>Operación</th>
                    <th style={{ padding: '0.65rem 0.75rem' }}>Almacén</th>
                    <th style={{ padding: '0.65rem 0.75rem' }}>Lote</th>
                    <th style={{ padding: '0.65rem 0.75rem', textAlign: 'right', background: '#f0fdf4' }}>Entrada</th>
                    <th style={{ padding: '0.65rem 0.75rem', textAlign: 'right', background: '#fef2f2' }}>Salida</th>
                    <th style={{ padding: '0.65rem 0.75rem', textAlign: 'right', background: '#eff6ff' }}>Saldo Final</th>
                    <th style={{ padding: '0.65rem 0.75rem', textAlign: 'right', background: '#eff6ff' }}>Costo Prom.</th>
                  </tr>
                </thead>
                <tbody>
                  {kardexLines.map((line) => {
                    const isInitial = line.esSaldoInicial;
                    const isEntry = line.entrada.cantidad > 0;
                    const isExit = line.salida.cantidad > 0;

                    return (
                      <tr
                        key={line.filaNro}
                        style={{
                          borderBottom: '1px solid #f1f5f9',
                          backgroundColor: isInitial ? '#faf5ff' : 'transparent',
                        }}
                      >
                        <td style={{ padding: '0.65rem 0.75rem', color: '#64748b', fontWeight: 600 }}>
                          {line.filaNro}
                        </td>
                        <td style={{ padding: '0.65rem 0.75rem', color: '#334155' }}>
                          {date(line.fecha)}
                        </td>
                        <td style={{ padding: '0.65rem 0.75rem' }}>
                          <span
                            className="badge"
                            style={{
                              backgroundColor: isInitial ? '#f3e8ff' : isEntry ? '#dcfce7' : '#fee2e2',
                              color: isInitial ? '#7e22ce' : isEntry ? '#166534' : '#991b1b',
                              fontSize: '0.72rem',
                            }}
                            title={line.motivo || line.tipo}
                          >
                            {line.tipo}
                          </span>
                          {line.codigoTransferencia && (
                            <div style={{ fontSize: '0.7rem', color: '#2563eb', marginTop: '2px' }}>
                              Trf: {line.codigoTransferencia}
                            </div>
                          )}
                        </td>
                        <td style={{ padding: '0.65rem 0.75rem', color: '#475569' }}>
                          {line.almacenDestino || line.almacenOrigen || 'General'}
                        </td>
                        <td style={{ padding: '0.65rem 0.75rem', fontFamily: 'monospace', fontSize: '0.8rem' }}>
                          {line.lote ? (
                            <div>
                              <span>{line.lote}</span>
                              {line.loteVencimiento && (
                                <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
                                  Vence: {line.loteVencimiento}
                                </div>
                              )}
                            </div>
                          ) : (
                            '—'
                          )}
                        </td>
                        {/* Entrada */}
                        <td style={{ padding: '0.65rem 0.75rem', textAlign: 'right', background: '#f0fdf4', color: isEntry ? '#166534' : '#94a3b8' }}>
                          {isEntry ? (
                            <div>
                              <strong>+{line.entrada.cantidad}</strong>
                              <div style={{ fontSize: '0.7rem' }}>{money(line.entrada.costoUnitario)}</div>
                            </div>
                          ) : (
                            '—'
                          )}
                        </td>
                        {/* Salida */}
                        <td style={{ padding: '0.65rem 0.75rem', textAlign: 'right', background: '#fef2f2', color: isExit ? '#991b1b' : '#94a3b8' }}>
                          {isExit ? (
                            <div>
                              <strong>-{line.salida.cantidad}</strong>
                              <div style={{ fontSize: '0.7rem' }}>{money(line.salida.costoUnitario)}</div>
                            </div>
                          ) : (
                            '—'
                          )}
                        </td>
                        {/* Saldo */}
                        <td style={{ padding: '0.65rem 0.75rem', textAlign: 'right', background: '#eff6ff', fontWeight: 700, color: '#1e40af' }}>
                          {line.saldo.cantidad}
                          <div style={{ fontSize: '0.7rem', fontWeight: 400, color: '#64748b' }}>
                            {money(line.saldo.valorTotal)}
                          </div>
                        </td>
                        {/* Costo Promedio */}
                        <td style={{ padding: '0.65rem 0.75rem', textAlign: 'right', background: '#eff6ff', fontWeight: 600, color: '#0f172a' }}>
                          {money(line.saldo.costoPromedio)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* PIE DE PAGINACIÓN CON ÍNDICE SEGURO */}
          <div
            style={{
              padding: '0.75rem 1.25rem',
              borderTop: '1px solid #e2e8f0',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.5rem',
              background: '#f8fafc',
            }}
          >
            <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
              Página {page} de {totalPaginas} ({totalRegistros} movimientos en total)
            </div>

            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={page <= 1 || loadingKardex}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
              >
                <ChevronLeft size={14} /> Anterior
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={page >= totalPaginas || loadingKardex}
                onClick={() => setPage((p) => Math.min(totalPaginas, p + 1))}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
              >
                Siguiente <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
