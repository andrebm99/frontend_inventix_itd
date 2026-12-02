import { useEffect, useId, useState, useMemo } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  BarChart2,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileText,
  Filter,
  Package,
  RefreshCw,
  Search,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
  Truck,
  XCircle,
} from 'lucide-react';
import { analyticsApi, catalogApi, organizationApi } from '../../api/services';
import type { Almacen, Categoria, PronosticoDemanda } from '../../api/types';
import { Empty } from '../../components/UI';
import { SearchableSelect, type SearchableOption } from '../../components/SearchableSelect';
import { PlanificarOrdenCompraModal, type PlanificarOrdenItem } from '../../components/PlanificarOrdenCompraModal';
import { PageHeader, type WorkspacePageProps } from './shared';

export function PronosticosPage({ openForm, notify, refreshTrigger }: WorkspacePageProps) {
  // Configuración de proyección
  const [horizonte, setHorizonte] = useState<number>(30);
  const [ventanaHistorica, setVentanaHistorica] = useState<number>(60);

  // Filtros
  const [riesgoFiltro, setRiesgoFiltro] = useState<string>('TODOS');
  const [categoriaId, setCategoriaId] = useState<string>('Todos');
  const [search, setSearch] = useState<string>('');
  const [ordenarPor, setOrdenarPor] = useState<string>('QUIEBRE_ASC');

  // Paginación server-side
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(10);
  const [totalRegistros, setTotalRegistros] = useState<number>(0);
  const [totalPaginas, setTotalPaginas] = useState<number>(1);

  // Datos y métricas
  const [pronosticos, setPronosticos] = useState<PronosticoDemanda[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [warehouses, setWarehouses] = useState<Almacen[]>([]);
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>('');
  const [metricas, setMetricas] = useState({
    totalEnRiesgoQuiebre: 0,
    totalDeficitUnidades: 0,
    totalInversionRequerida: 0,
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Modal / Vista detallada de producto individual
  const [selectedProductDetail, setSelectedProductDetail] = useState<PronosticoDemanda | null>(null);

  // Modal dedicado a Planificar Orden de Compra
  const [planificarItem, setPlanificarItem] = useState<PlanificarOrdenItem | null>(null);

  // Opciones de categoría formateadas para SearchableSelect
  const categoriaOptions: SearchableOption[] = useMemo(() => {
    return categorias.map((c) => ({
      value: c.id,
      label: c.nombre,
      subtitle: c.descripcion || undefined,
    }));
  }, [categorias]);

  // Cargar categorías y almacenes al inicio
  useEffect(() => {
    catalogApi.getCategorias().then(setCategorias).catch(() => []);
    organizationApi.getAlmacenes().then((whs) => {
      setWarehouses(whs);
      if (whs.length > 0) {
        setSelectedWarehouseId(whs[0].id);
      }
    }).catch(() => []);
  }, []);

  // Cargar pronósticos paginados
  const fetchPronosticos = async () => {
    setLoading(true);
    try {
      const res = await analyticsApi.getPronosticosPaginados({
        page,
        limit,
        horizonteDias: horizonte,
        ventanaHistoricaDias: ventanaHistorica,
        categoriaId: categoriaId !== 'Todos' ? categoriaId : undefined,
        riesgoQuiebre: riesgoFiltro !== 'TODOS' ? riesgoFiltro : undefined,
        search: search.trim() || undefined,
        ordenarPor,
      });

      setPronosticos(res.data);
      setMetricas({
        totalEnRiesgoQuiebre: res.metricas.totalEnRiesgoQuiebre,
        totalDeficitUnidades: res.metricas.totalDeficitUnidades,
        totalInversionRequerida: res.metricas.totalInversionRequerida,
      });
      setTotalRegistros(res.paginacion.totalRegistros);
      setTotalPaginas(res.paginacion.totalPaginas);

      // Si hay un producto en deep-dive seleccionado, sincronizarlo
      if (selectedProductDetail) {
        const found = res.data.find((p) => p.productoId === selectedProductDetail.productoId);
        if (found) setSelectedProductDetail(found);
      }
    } catch (error) {
      console.error('Error al cargar pronósticos de demanda:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPronosticos();
  }, [page, limit, horizonte, ventanaHistorica, riesgoFiltro, categoriaId, ordenarPor, refreshTrigger]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchPronosticos();
  };

  // Human-in-the-Loop: Aceptar recomendación IA
  const handleAceptarRecomendacion = async (item: PronosticoDemanda) => {
    if (!item.recomendacionId) return;
    setActionLoading(item.recomendacionId);
    try {
      await analyticsApi.decidirRecomendacion(
        item.recomendacionId,
        'ACEPTADA',
        undefined,
        item.recomendacionCantidadSugerida || item.deficitProyectado || undefined,
      );
      await fetchPronosticos();
    } catch (e: any) {
      alert(`Error al aprobar recomendación: ${e.message || e}`);
    } finally {
      setActionLoading(null);
    }
  };

  // Exportar a CSV
  const handleExportCSV = () => {
    if (pronosticos.length === 0) return;
    const headers = [
      'N°',
      'Producto',
      'SKU',
      'Categoría',
      'Stock Disp.',
      'Demanda Diaria',
      `Demanda (${horizonte}d)`,
      'Días Cobertura',
      'Fecha Quiebre',
      'Estado',
      'Déficit',
      'Inversión Req. (S/)',
      'Confianza',
      'Proveedor Sugerido',
    ];

    const rows = pronosticos.map((p) => [
      p.filaNro,
      `"${p.productoNombre.replace(/"/g, '""')}"`,
      p.productoSku,
      `"${p.categoriaNombre}"`,
      p.stockDisponible,
      p.demandaDiariaPromedio.toFixed(2),
      p.demandaProyectada,
      p.diasCobertura >= 999 ? 'Sin rotación' : p.diasCobertura,
      p.fechaEstimadaQuiebre || 'N/A',
      p.estadoPronostico,
      p.deficitProyectado,
      p.inversionRequeridaEstimada.toFixed(2),
      p.nivelConfianza,
      `"${p.proveedorSugeridoNombre || 'No asignado'}"`,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `pronostico_demanda_${horizonte}d_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const categoriaSelectId = useId();
  const riesgoSelectId = useId();
  const ordenarSelectId = useId();

  return (
    <>
      <PageHeader
        title="Pronósticos de Demanda"
        description="Modelado predictivo basado en velocidad de ventas real, detección de quiebres futuros y sugerencias inteligentes de abastecimiento."
      />

      {/* Selector de Horizonte y Ventana Histórica */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Horizonte de Proyección:</span>
          <div className="segmented">
            {[30, 60, 90].map((d) => (
              <button
                key={d}
                type="button"
                className={horizonte === d ? 'selected' : ''}
                onClick={() => {
                  setHorizonte(d);
                  setPage(1);
                }}
              >
                {d} días
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>Ventana histórica de ventas:</span>
          <select
            className="input-select"
            value={ventanaHistorica}
            onChange={(e) => {
              setVentanaHistorica(Number(e.target.value));
              setPage(1);
            }}
            style={{ width: 'auto', padding: '0.35rem 0.75rem' }}
          >
            <option value={30}>Últimos 30 días</option>
            <option value={60}>Últimos 60 días (Estándar)</option>
            <option value={90}>Últimos 90 días (Trimestre)</option>
            <option value={180}>Últimos 180 días (Semestre)</option>
          </select>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={fetchPronosticos}
            title="Recalcular con parámetros seleccionados"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
          >
            <RefreshCw size={15} />
            Actualizar
          </button>
        </div>
      </div>

      {/* KPI Cards de Proyección (Estilo Inventix) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: '14px',
          marginBottom: '1.5rem',
        }}
      >
        {/* CARD 1: ARTÍCULOS EN RIESGO */}
        <div
          style={{
            background: '#fff',
            padding: '16px 18px',
            borderRadius: '10px',
            border: '1px solid #e2e8f0',
            borderLeft: metricas.totalEnRiesgoQuiebre > 0 ? '4px solid #ef4444' : '4px solid #10b981',
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
          }}
        >
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 8,
              background: metricas.totalEnRiesgoQuiebre > 0 ? '#fef2f2' : '#f0fdf4',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: metricas.totalEnRiesgoQuiebre > 0 ? '#ef4444' : '#10b981',
              flexShrink: 0,
            }}
          >
            <AlertTriangle size={22} />
          </div>
          <div>
            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Artículos en Riesgo
            </span>
            <div style={{ fontSize: '1.5rem', fontWeight: 700, color: metricas.totalEnRiesgoQuiebre > 0 ? '#ef4444' : '#0f172a', lineHeight: 1.2, marginTop: '2px' }}>
              {metricas.totalEnRiesgoQuiebre}
            </div>
            <p style={{ margin: '3px 0 0', fontSize: '0.72rem', color: '#94a3b8' }}>
              Quiebre en ≤ {horizonte} días o agotados
            </p>
          </div>
        </div>

        {/* CARD 2: DÉFICIT PROYECTADO */}
        <div
          style={{
            background: '#fff',
            padding: '16px 18px',
            borderRadius: '10px',
            border: '1px solid #e2e8f0',
            borderLeft: '4px solid #f59e0b',
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
          }}
        >
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 8,
              background: '#fffbeb',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#f59e0b',
              flexShrink: 0,
            }}
          >
            <TrendingDown size={22} />
          </div>
          <div>
            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Déficit Proyectado
            </span>
            <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#0f172a', lineHeight: 1.2, marginTop: '2px' }}>
              {metricas.totalDeficitUnidades.toLocaleString()} unds
            </div>
            <p style={{ margin: '3px 0 0', fontSize: '0.72rem', color: '#94a3b8' }}>
              Faltantes para cubrir la demanda esperada
            </p>
          </div>
        </div>

        {/* CARD 3: INVERSIÓN PREVENTIVA */}
        <div
          style={{
            background: '#fff',
            padding: '16px 18px',
            borderRadius: '10px',
            border: '1px solid #e2e8f0',
            borderLeft: '4px solid #2563eb',
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
          }}
        >
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 8,
              background: '#eff6ff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#2563eb',
              flexShrink: 0,
            }}
          >
            <ShoppingCart size={22} />
          </div>
          <div>
            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Inversión Preventiva
            </span>
            <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#2563eb', lineHeight: 1.2, marginTop: '2px' }}>
              S/ {metricas.totalInversionRequerida.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <p style={{ margin: '3px 0 0', fontSize: '0.72rem', color: '#94a3b8' }}>
              Costo estimado para reabastecer el déficit
            </p>
          </div>
        </div>
      </div>

      {/* Barra de Filtros y Búsqueda */}
      <section className="panel" style={{ marginBottom: '1.5rem', padding: '1rem' }}>
        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div style={{ flex: '1 1 200px' }}>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '0.35rem' }}>
              Buscar Producto
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                className="input-text"
                placeholder="Nombre, SKU o código de barras..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ width: '100%', paddingLeft: '2rem' }}
              />
              <Search size={15} style={{ position: 'absolute', left: '0.65rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
            </div>
          </div>

          <div style={{ width: '220px' }}>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '0.35rem' }}>
              Categoría
            </label>
            <SearchableSelect
              options={categoriaOptions}
              selectedValue={categoriaId}
              onSelect={(val) => {
                setCategoriaId(val);
                setPage(1);
              }}
              placeholder="Escribe para buscar categoría..."
              allOptionLabel="Todas las categorías"
            />
          </div>

          <div style={{ width: '180px' }}>
            <label htmlFor={riesgoSelectId} style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '0.35rem' }}>
              Nivel de Riesgo
            </label>
            <select
              id={riesgoSelectId}
              className="input-select"
              value={riesgoFiltro}
              onChange={(e) => {
                setRiesgoFiltro(e.target.value);
                setPage(1);
              }}
              style={{ width: '100%' }}
            >
              <option value="TODOS">Todos los estados</option>
              <option value="QUIEBRE_INMINENTE">⚠️ Quiebre Inminente</option>
              <option value="SIN_STOCK">🚫 Sin Stock</option>
              <option value="CUBIERTO">✅ Stock Cubierto</option>
            </select>
          </div>

          <div style={{ width: '180px' }}>
            <label htmlFor={ordenarSelectId} style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '0.35rem' }}>
              Ordenar Por
            </label>
            <select
              id={ordenarSelectId}
              className="input-select"
              value={ordenarPor}
              onChange={(e) => {
                setOrdenarPor(e.target.value);
                setPage(1);
              }}
              style={{ width: '100%' }}
            >
              <option value="QUIEBRE_ASC">Mayor urgencia de quiebre</option>
              <option value="DEMANDA_DESC">Mayor demanda proyectada</option>
              <option value="DEFICIT_DESC">Mayor déficit de unidades</option>
              <option value="COBERTURA_ASC">Menor cobertura de días</option>
              <option value="PRODUCTO_ASC">Nombre (A - Z)</option>
            </select>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button type="submit" className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <Filter size={15} />
              Filtrar
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleExportCSV}
              title="Descargar proyección en CSV"
              disabled={pronosticos.length === 0}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <Download size={15} />
              CSV
            </button>
          </div>
        </form>
      </section>

      {/* Modal / Deep-Dive del Producto Seleccionado */}
      {selectedProductDetail && (
        <section className="panel" style={{ marginBottom: '1.5rem', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '1.25rem', backgroundColor: 'var(--bg-secondary, #f8fafc)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                <span className="badge badge-primary">{selectedProductDetail.productoSku}</span>
                <h3 style={{ margin: 0, fontSize: '1.25rem' }}>{selectedProductDetail.productoNombre}</h3>
                <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>({selectedProductDetail.categoriaNombre})</span>
              </div>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                Evaluación en base a las ventas de los últimos {selectedProductDetail.ventanaHistoricaDias} días y proyección a {selectedProductDetail.horizonteDias} días.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setSelectedProductDetail(null)}
            >
              Cerrar Detalle
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
            <div style={{ padding: '0.75rem', background: '#fff', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Velocidad Diaria (d)</span>
              <div style={{ fontSize: '1.25rem', fontWeight: 600 }}>{selectedProductDetail.demandaDiariaPromedio.toFixed(2)} unds/día</div>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>{selectedProductDetail.unidadesVendidasHistoricas} unds en {selectedProductDetail.diasConVentas} días con venta</span>
            </div>

            <div style={{ padding: '0.75rem', background: '#fff', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Stock Disponible vs Demanda</span>
              <div style={{ fontSize: '1.25rem', fontWeight: 600 }}>
                {selectedProductDetail.stockDisponible} / {selectedProductDetail.demandaProyectada} {selectedProductDetail.unidadMedidaSimbolo}
              </div>
              <span style={{ fontSize: '0.7rem', color: selectedProductDetail.deficitProyectado > 0 ? '#ef4444' : '#10b981', fontWeight: 600 }}>
                {selectedProductDetail.deficitProyectado > 0 ? `Déficit: -${selectedProductDetail.deficitProyectado} unds` : 'Sin déficit proyectado'}
              </span>
            </div>

            <div style={{ padding: '0.75rem', background: '#fff', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Cobertura & Fecha de Quiebre</span>
              <div style={{ fontSize: '1.25rem', fontWeight: 600, color: selectedProductDetail.diasCobertura <= selectedProductDetail.horizonteDias ? '#ef4444' : 'inherit' }}>
                {selectedProductDetail.diasCobertura >= 999 ? 'Alta / Sin rotación' : `${selectedProductDetail.diasCobertura} días`}
              </div>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                {selectedProductDetail.fechaEstimadaQuiebre ? `Quiebre estimado: ${selectedProductDetail.fechaEstimadaQuiebre}` : 'No proyecta quiebre'}
              </span>
            </div>

            <div style={{ padding: '0.75rem', background: '#fff', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Proveedor Asignado</span>
              <div style={{ fontSize: '1rem', fontWeight: 600, textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                {selectedProductDetail.proveedorSugeridoNombre || 'No definido'}
              </div>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                {selectedProductDetail.proveedorLeadTimeDias ? `Lead time: ${selectedProductDetail.proveedorLeadTimeDias} días | Costo: S/ ${selectedProductDetail.proveedorCostoCompra?.toFixed(2)}` : 'Sin condiciones pactadas'}
              </span>
            </div>
          </div>

          {/* Gráfico Visual de Serie Temporal Semanal */}
          <div style={{ background: '#fff', padding: '1rem', borderRadius: '6px', border: '1px solid var(--border-color)', marginBottom: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <span style={{ fontWeight: 600, fontSize: '0.85rem' }}>Tendencia de Ventas (Últimas 8 semanas)</span>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Fijo 56 días para visualización de ritmo</span>
            </div>
            {selectedProductDetail.serieHistorica.length === 0 ? (
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)', textAlign: 'center', padding: '1.5rem 0' }}>
                No se registraron ventas en las últimas semanas para este artículo.
              </p>
            ) : (
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: '1rem', height: '110px', paddingTop: '10px' }}>
                {selectedProductDetail.serieHistorica.map((p, idx) => {
                  const maxVal = Math.max(...selectedProductDetail.serieHistorica.map((s) => s.unidades), 1);
                  const barHeight = Math.max(12, Math.round((p.unidades / maxVal) * 80));
                  return (
                    <div key={idx} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.25rem' }}>
                      <span style={{ fontSize: '0.7rem', fontWeight: 600 }}>{p.unidades}</span>
                      <div
                        style={{
                          width: '100%',
                          maxWidth: '36px',
                          height: `${barHeight}px`,
                          backgroundColor: 'var(--brand-primary, #3b82f6)',
                          borderRadius: '4px 4px 0 0',
                          transition: 'height 0.3s ease',
                        }}
                      />
                      <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                        {p.semanaAtras === 0 ? 'Esta sem.' : `-${p.semanaAtras}s`}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Acciones Rápidas Inteligentes según Almacén Destino */}
          <div
            style={{
              padding: '1rem',
              background: '#fff',
              borderRadius: '8px',
              border: '1px solid var(--border-color)',
              marginBottom: '1rem',
              display: 'flex',
              flexWrap: 'wrap',
              gap: '1rem',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ fontWeight: 600, fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Package size={16} style={{ color: 'var(--brand-primary, #2563eb)' }} />
                Reposición según tipo de almacén objetivo
              </div>
              <p style={{ margin: '0.2rem 0 0', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                Si el destino es <strong>Principal/Recepción</strong>, se gestiona una <strong>Orden de Compra</strong> externa. Si es <strong>Pulmón, Mostrador o Exposición</strong>, se ejecuta un <strong>Traslado Interno</strong> de stock.
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  Almacén destino:
                </label>
                <select
                  className="input-select"
                  value={selectedWarehouseId}
                  onChange={(e) => setSelectedWarehouseId(e.target.value)}
                  style={{ fontSize: '0.8rem', padding: '0.25rem 0.5rem', minWidth: '180px' }}
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.nombre} ({w.tipo})
                    </option>
                  ))}
                </select>
              </div>

              {(() => {
                const targetWh = warehouses.find((w) => w.id === selectedWarehouseId);
                const isSecondary = targetWh && ['PULMON', 'EXPOSICION', 'VENTA_MOSTRADOR'].includes(targetWh.tipo);

                if (isSecondary) {
                  return (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => openForm('movement', null, 'TRASLADO_INTERNO')}
                      title={`Generar traslado interno hacia ${targetWh.nombre}`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        backgroundColor: '#f0fdf4',
                        color: '#166534',
                        border: '1px solid #bbf7d0',
                        padding: '0.4rem 0.85rem',
                        borderRadius: '6px',
                        cursor: 'pointer',
                      }}
                    >
                      <Truck size={14} />
                      Reponer vía Traslado Interno
                    </button>
                  );
                }

                return (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      setPlanificarItem({
                        productoId: selectedProductDetail.productoId,
                        productoNombre: selectedProductDetail.productoNombre,
                        productoSku: selectedProductDetail.productoSku,
                        unidadMedida: selectedProductDetail.unidadMedidaSimbolo,
                        cantidadSugerida: selectedProductDetail.deficitProyectado > 0 ? selectedProductDetail.deficitProyectado : 10,
                        costoUnitarioEstimado: selectedProductDetail.proveedorCostoCompra ?? selectedProductDetail.costoPromedio,
                        proveedorId: selectedProductDetail.proveedorSugeridoId,
                        proveedorNombre: selectedProductDetail.proveedorSugeridoNombre,
                        origen: 'MANUAL',
                        motivo: `Déficit proyectado a ${horizonte} días: ${selectedProductDetail.deficitProyectado} unds`,
                      });
                    }}
                    title="Planificar en la Orden de Compra PENDIENTE"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      padding: '0.4rem 0.85rem',
                      borderRadius: '6px',
                      cursor: 'pointer',
                    }}
                  >
                    <FileText size={14} />
                    Planificar en Orden de Compra
                  </button>
                );
              })()}
            </div>
          </div>

          {/* Sugerencia de Reposición IA vinculada */}
          {selectedProductDetail.recomendacionId ? (
            <div style={{ padding: '0.85rem 1rem', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span className="badge badge-info">Sugerencia IA Pendiente</span>
                  <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Reponer {selectedProductDetail.recomendacionCantidadSugerida} {selectedProductDetail.unidadMedidaSimbolo}</span>
                  <span style={{ fontSize: '0.75rem', color: '#1e40af' }}>(Confianza: {(Number(selectedProductDetail.recomendacionConfianza || 0) * 100).toFixed(0)}%)</span>
                </div>
                {selectedProductDetail.recomendacionMotivo && (
                  <p style={{ margin: '0.25rem 0 0', fontSize: '0.8rem', color: '#1e3a8a' }}>
                    {selectedProductDetail.recomendacionMotivo}
                  </p>
                )}
              </div>
              {selectedProductDetail.recomendacionEstado === 'PENDIENTE' && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={actionLoading === selectedProductDetail.recomendacionId}
                  onClick={() => {
                    setPlanificarItem({
                      productoId: selectedProductDetail.productoId,
                      productoNombre: selectedProductDetail.productoNombre,
                      productoSku: selectedProductDetail.productoSku,
                      unidadMedida: selectedProductDetail.unidadMedidaSimbolo,
                      cantidadSugerida: selectedProductDetail.recomendacionCantidadSugerida || selectedProductDetail.deficitProyectado || 1,
                      costoUnitarioEstimado: selectedProductDetail.proveedorCostoCompra ?? selectedProductDetail.costoPromedio,
                      proveedorId: selectedProductDetail.proveedorSugeridoId,
                      proveedorNombre: selectedProductDetail.proveedorSugeridoNombre,
                      origen: 'SUGERENCIA_IA',
                      recomendacionIaId: selectedProductDetail.recomendacionId,
                      motivo: selectedProductDetail.recomendacionMotivo,
                    });
                  }}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                >
                  <FileText size={14} />
                  Anexar Sugerencia IA a Orden de Compra
                </button>
              )}
            </div>
          ) : (
            <div style={{ padding: '0.85rem 1rem', background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '6px' }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
                Sin sugerencia IA
              </div>
              <p style={{ margin: '0.25rem 0 0', fontSize: '0.8rem', color: '#64748b' }}>
                {selectedProductDetail.demandaDiariaPromedio <= 0
                  ? `No hay ventas emitidas para este producto en los últimos ${selectedProductDetail.ventanaHistoricaDias} días; Gemini no genera una recomendación sin evidencia de demanda.`
                  : 'El stock disponible cubre la demanda calculada y actualmente no requiere reposición.'}
              </p>
            </div>
          )}
        </section>
      )}

      {/* Tabla de Resultados */}
      <section className="panel" style={{ padding: 0 }}>
        <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ fontSize: '1rem', fontWeight: 600, margin: 0 }}>Listado de Pronósticos de Demanda</h2>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: '0.2rem 0 0' }}>
              Mostrando {pronosticos.length} de {totalRegistros} artículos evaluados
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Filas:</span>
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

        {loading ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
            <RefreshCw size={24} className="spin" style={{ marginBottom: '0.5rem' }} />
            <p>Calculando proyecciones de demanda en tiempo real...</p>
          </div>
        ) : pronosticos.length === 0 ? (
          <div style={{ padding: '3rem' }}>
            <Empty text="No se encontraron artículos que coincidan con los filtros de búsqueda o riesgo seleccionados." />
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
              <thead>
                <tr style={{ background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                  <th style={{ padding: '0.75rem 1rem', width: '50px' }}>#</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Producto</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Categoría</th>
                  <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Stock Disp.</th>
                  <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Demanda/Día</th>
                  <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Demanda ({horizonte}d)</th>
                  <th style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>Cobertura</th>
                  <th style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>Estado</th>
                  <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Déficit</th>
                  <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Inversión Req.</th>
                  <th style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {pronosticos.map((p) => {
                  const isQuiebre = p.estadoPronostico === 'QUIEBRE_INMINENTE';
                  const isSinStock = p.estadoPronostico === 'SIN_STOCK';
                  const isCubierto = p.estadoPronostico === 'CUBIERTO';

                  return (
                    <tr
                      key={p.productoId}
                      style={{
                        borderBottom: '1px solid var(--border-color)',
                        backgroundColor: selectedProductDetail?.productoId === p.productoId ? 'rgba(59, 130, 246, 0.05)' : 'transparent',
                      }}
                    >
                      <td style={{ padding: '0.75rem 1rem', color: 'var(--text-secondary)' }}>{p.filaNro}</td>
                      <td style={{ padding: '0.75rem 1rem' }}>
                        <div style={{ fontWeight: 600 }}>{p.productoNombre}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>SKU: {p.productoSku}</div>
                      </td>
                      <td style={{ padding: '0.75rem 1rem', color: 'var(--text-secondary)' }}>{p.categoriaNombre}</td>
                      <td style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 600 }}>
                        {p.stockDisponible} <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>{p.unidadMedidaSimbolo}</span>
                      </td>
                      <td style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>
                        {p.demandaDiariaPromedio.toFixed(2)}
                      </td>
                      <td style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 600 }}>
                        {p.demandaProyectada}
                      </td>
                      <td style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>
                        {p.diasCobertura >= 999 ? (
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Sin rotación</span>
                        ) : (
                          <span
                            style={{
                              fontWeight: 600,
                              color: p.diasCobertura <= horizonte ? '#ef4444' : '#10b981',
                            }}
                          >
                            {p.diasCobertura} días
                          </span>
                        )}
                        {p.fechaEstimadaQuiebre && (
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                            {p.fechaEstimadaQuiebre}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>
                        {isSinStock ? (
                          <span className="badge" style={{ backgroundColor: '#fee2e2', color: '#991b1b', border: '1px solid #fecaca' }}>
                            Sin Stock
                          </span>
                        ) : isQuiebre ? (
                          <span className="badge" style={{ backgroundColor: '#ffedd5', color: '#9a3412', border: '1px solid #fed7aa' }}>
                            Quiebre Inminente
                          </span>
                        ) : (
                          <span className="badge" style={{ backgroundColor: '#dcfce7', color: '#166534', border: '1px solid #bbf7d0' }}>
                            Cubierto
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>
                        {p.deficitProyectado > 0 ? (
                          <span style={{ fontWeight: 700, color: '#ef4444' }}>
                            {p.deficitProyectado}
                          </span>
                        ) : (
                          <span style={{ color: 'var(--text-secondary)' }}>0</span>
                        )}
                      </td>
                      <td style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 600 }}>
                        {p.inversionRequeridaEstimada > 0 ? (
                          <span>S/ {p.inversionRequeridaEstimada.toFixed(2)}</span>
                        ) : (
                          <span style={{ color: 'var(--text-secondary)' }}>S/ 0.00</span>
                        )}
                      </td>
                      <td style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => {
                            setSelectedProductDetail(p);
                            window.scrollTo({ top: 380, behavior: 'smooth' });
                          }}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            padding: '0.3rem 0.65rem',
                            borderRadius: '6px',
                            backgroundColor: selectedProductDetail?.productoId === p.productoId ? '#eff6ff' : '#ffffff',
                            color: selectedProductDetail?.productoId === p.productoId ? '#1d4ed8' : '#334155',
                            border: selectedProductDetail?.productoId === p.productoId ? '1px solid #93c5fd' : '1px solid #cbd5e1',
                            boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease-in-out',
                          }}
                        >
                          <BarChart2 size={13} style={{ color: '#2563eb' }} />
                          Ver Análisis
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Paginación Server-Side */}
        <div style={{ padding: '0.75rem 1.25rem', borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            Página {page} de {totalPaginas} ({totalRegistros} productos totales)
          </div>

          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
            >
              <ChevronLeft size={14} /> Anterior
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={page >= totalPaginas || loading}
              onClick={() => setPage((p) => Math.min(totalPaginas, p + 1))}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
            >
              Siguiente <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </section>

      {/* Modal Dedicado para Planificación de Orden de Compra */}
      {planificarItem && (
        <PlanificarOrdenCompraModal
          item={planificarItem}
          onClose={() => setPlanificarItem(null)}
          onSuccess={() => {
            fetchPronosticos();
          }}
          notify={notify}
        />
      )}
    </>
  );
}
