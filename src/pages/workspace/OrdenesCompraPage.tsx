import { useEffect, useState, useMemo } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  DollarSign,
  Edit2,
  FileSpreadsheet,
  FileText,
  Filter,
  Package,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Truck,
  User,
  XCircle,
} from 'lucide-react';
import { purchaseOrdersApi, suppliersApi } from '../../api/services';
import type {
  GrupoProveedorOrden,
  OrdenCompraDetalladaResponse,
  OrdenCompraEstado,
  OrdenCompraItemResumen,
  Proveedor,
} from '../../api/types';
import { SearchableSelect, type SearchableOption } from '../../components/SearchableSelect';
import { Badge, Empty } from '../../components/UI';
import { date, money } from '../../utils/format';
import { errorMessage, PageHeader, type WorkspacePageProps } from './shared';

export function OrdenesCompraPage({ notify, refreshTrigger }: WorkspacePageProps) {
  // Lista de órdenes
  const [ordenes, setOrdenes] = useState<OrdenCompraItemResumen[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [estadoFilter, setEstadoFilter] = useState<string>('TODOS');
  const [searchFilter, setSearchFilter] = useState('');
  const [ordenarPor, setOrdenarPor] = useState('FECHA_DESC');

  // Paginación
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [totalRegistros, setTotalRegistros] = useState(0);
  const [totalPaginas, setTotalPaginas] = useState(1);

  // Orden seleccionada para ver su detalle agrupado
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [orderDetail, setOrderDetail] = useState<OrdenCompraDetalladaResponse | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Proveedores maestros para cambio en línea
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);

  // Estados de edición en línea
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editQty, setEditQty] = useState<number>(1);
  const [editCost, setEditCost] = useState<number>(0);
  const [editSupplierId, setEditSupplierId] = useState<string>('Todos');
  const [savingAction, setSavingAction] = useState(false);

  // Cargar proveedores disponibles
  useEffect(() => {
    suppliersApi.getProveedores().then(setProveedores).catch(() => []);
  }, []);

  const proveedorOptions: SearchableOption[] = useMemo(() => {
    return proveedores.map((p) => ({
      value: p.id,
      label: p.razonSocial || p.nombre,
      subtitle: `RUC: ${p.ruc || 'S/N'} | Lead time: ${p.leadTimeDias ?? 3}d`,
    }));
  }, [proveedores]);

  // Cargar listado de órdenes
  const fetchOrdenes = async () => {
    setLoadingList(true);
    try {
      const res = await purchaseOrdersApi.getOrdenes({
        page,
        limit,
        estado: estadoFilter !== 'TODOS' ? estadoFilter : undefined,
        search: searchFilter.trim() || undefined,
        ordenarPor,
      });
      setOrdenes(res.data);
      setTotalRegistros(res.paginacion.totalRegistros);
      setTotalPaginas(res.paginacion.totalPaginas);
    } catch (e: any) {
      notify(errorMessage(e, 'Error al consultar las órdenes de compra'));
      setOrdenes([]);
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    fetchOrdenes();
  }, [page, limit, estadoFilter, ordenarPor, refreshTrigger]);

  // Cargar detalle cuando se selecciona una orden
  const fetchOrderDetail = async (id: string) => {
    setLoadingDetail(true);
    try {
      const res = await purchaseOrdersApi.getOrdenDetalle(id);
      setOrderDetail(res);
      setSelectedOrderId(id);
    } catch (e: any) {
      notify(errorMessage(e, 'Error al cargar el detalle de la orden'));
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchOrdenes();
  };

  // Cambio de estado de la orden
  const handleCambiarEstado = async (nuevoEstado: OrdenCompraEstado) => {
    if (!orderDetail) return;
    try {
      await purchaseOrdersApi.cambiarEstado(orderDetail.id, nuevoEstado);
      notify(`Orden ${orderDetail.codigoOrden} actualizada a ${nuevoEstado}`);
      await fetchOrderDetail(orderDetail.id);
      fetchOrdenes();
    } catch (e: any) {
      notify(errorMessage(e, 'Error al cambiar estado de la orden'));
    }
  };

  // Guardar edición de un producto
  const handleGuardarItem = async (itemId: string) => {
    if (!orderDetail) return;
    setSavingAction(true);
    try {
      // 1. Cambiar cantidad
      await purchaseOrdersApi.cambiarCantidadItem(orderDetail.id, itemId, editQty);
      // 2. Cambiar costo
      await purchaseOrdersApi.cambiarCostoItem(orderDetail.id, itemId, editCost);
      // 3. Cambiar proveedor si fue modificado
      const targetProv = editSupplierId !== 'Todos' ? editSupplierId : null;
      await purchaseOrdersApi.cambiarProveedorItem(orderDetail.id, itemId, targetProv);

      notify('Producto de la orden actualizado exitosamente');
      setEditingItemId(null);
      await fetchOrderDetail(orderDetail.id);
      fetchOrdenes();
    } catch (e: any) {
      notify(errorMessage(e, 'Error al actualizar el producto de la orden'));
    } finally {
      setSavingAction(false);
    }
  };

  const startEditItem = (item: any, currentProvId: string | null) => {
    setEditingItemId(item.id);
    setEditQty(item.cantidadSugerida);
    setEditCost(item.costoUnitarioEstimado);
    setEditSupplierId(currentProvId || 'Todos');
  };

  const getStatusBadgeTone = (st: OrdenCompraEstado): 'green' | 'amber' | 'red' | 'gray' => {
    switch (st) {
      case 'PENDIENTE':
        return 'amber';
      case 'APROBADA':
        return 'green';
      case 'PROCESADA':
        return 'green';
      case 'CANCELADA':
        return 'red';
      default:
        return 'gray';
    }
  };

  return (
    <>
      <PageHeader
        title="Órdenes de Compra y Planificación"
        description="Gestión consolidada de pedidos multi-proveedor, origen IA/Manual y edición ágil de cantidades y proveedores."
      />

      {/* VISTA 1: LISTADO DE ÓRDENES */}
      {!selectedOrderId && (
        <>
          {/* BARRA DE FILTROS */}
          <section className="panel" style={{ padding: '1rem', marginBottom: '1.25rem' }}>
            <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
              <div style={{ flex: '1 1 200px' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                  Buscar Orden
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="text"
                    className="input-text"
                    placeholder="Código de orden, observaciones..."
                    value={searchFilter}
                    onChange={(e) => setSearchFilter(e.target.value)}
                    style={{ width: '100%', paddingLeft: '2rem' }}
                  />
                  <Search size={15} style={{ position: 'absolute', left: '0.65rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                </div>
              </div>

              <div style={{ width: '170px' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                  Estado
                </label>
                <select
                  className="input-select"
                  value={estadoFilter}
                  onChange={(e) => {
                    setEstadoFilter(e.target.value);
                    setPage(1);
                  }}
                  style={{ width: '100%' }}
                >
                  <option value="TODOS">Todos los estados</option>
                  <option value="PENDIENTE">Pendiente</option>
                  <option value="APROBADA">Aprobada</option>
                  <option value="PROCESADA">Procesada</option>
                  <option value="CANCELADA">Cancelada</option>
                </select>
              </div>

              <div style={{ width: '170px' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                  Ordenar Por
                </label>
                <select
                  className="input-select"
                  value={ordenarPor}
                  onChange={(e) => {
                    setOrdenarPor(e.target.value);
                    setPage(1);
                  }}
                  style={{ width: '100%' }}
                >
                  <option value="FECHA_DESC">Más recientes primero</option>
                  <option value="FECHA_ASC">Más antiguas primero</option>
                  <option value="CODIGO_ASC">Código (A-Z)</option>
                  <option value="CODIGO_DESC">Código (Z-A)</option>
                </select>
              </div>

              <button type="submit" className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <Filter size={15} />
                Filtrar
              </button>
            </form>
          </section>

          {/* TABLA DE ÓRDENES */}
          <section className="panel" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '0.75rem 1.25rem', borderBottom: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
                Órdenes de Compra ({totalRegistros})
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
                </select>
              </div>
            </div>

            {loadingList ? (
              <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
                <RefreshCw size={24} className="spin" style={{ marginBottom: '0.5rem' }} />
                <p>Cargando órdenes de compra...</p>
              </div>
            ) : ordenes.length === 0 ? (
              <div style={{ padding: '3rem' }}>
                <Empty text="No se encontraron órdenes de compra registradas con los filtros seleccionados." />
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                  <thead>
                    <tr style={{ background: '#f1f5f9', borderBottom: '1px solid #cbd5e1', textAlign: 'left' }}>
                      <th style={{ padding: '0.65rem 1rem' }}>Código</th>
                      <th style={{ padding: '0.65rem 1rem' }}>Fecha Planificada</th>
                      <th style={{ padding: '0.65rem 1rem' }}>Sucursal</th>
                      <th style={{ padding: '0.65rem 1rem', textAlign: 'center' }}>Proveedores</th>
                      <th style={{ padding: '0.65rem 1rem', textAlign: 'right' }}>Productos / Cant.</th>
                      <th style={{ padding: '0.65rem 1rem', textAlign: 'right' }}>Monto Estimado</th>
                      <th style={{ padding: '0.65rem 1rem', textAlign: 'center' }}>Estado</th>
                      <th style={{ padding: '0.65rem 1rem', textAlign: 'center' }}>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ordenes.map((o) => (
                      <tr key={o.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '0.65rem 1rem', fontWeight: 600, color: '#1e40af' }}>
                          {o.codigoOrden}
                        </td>
                        <td style={{ padding: '0.65rem 1rem', color: '#475569' }}>
                          {date(o.fechaPlanificacion)}
                        </td>
                        <td style={{ padding: '0.65rem 1rem', color: '#334155' }}>
                          {o.sucursal.nombre}
                        </td>
                        <td style={{ padding: '0.65rem 1rem', textAlign: 'center' }}>
                          <span className="badge" style={{ backgroundColor: '#f1f5f9', color: '#475569' }}>
                            {o.metricas.totalProveedoresDistintos} prov.
                          </span>
                        </td>
                        <td style={{ padding: '0.65rem 1rem', textAlign: 'right' }}>
                          <div><strong>{o.metricas.totalUnidades} unds</strong></div>
                          <small style={{ color: '#64748b' }}>({o.metricas.totalItems} ítems)</small>
                        </td>
                        <td style={{ padding: '0.65rem 1rem', textAlign: 'right', fontWeight: 600, color: '#0f172a' }}>
                          {money(o.metricas.montoTotalEstimado)}
                        </td>
                        <td style={{ padding: '0.65rem 1rem', textAlign: 'center' }}>
                          <Badge tone={getStatusBadgeTone(o.estado)}>{o.estado}</Badge>
                        </td>
                        <td style={{ padding: '0.65rem 1rem', textAlign: 'center' }}>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => fetchOrderDetail(o.id)}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.75rem' }}
                          >
                            <FileText size={13} /> Ver Detalle
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* PAGINACIÓN */}
            <div style={{ padding: '0.75rem 1.25rem', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', background: '#f8fafc' }}>
              <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                Página {page} de {totalPaginas} ({totalRegistros} órdenes totales)
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={page <= 1 || loadingList}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                >
                  <ChevronLeft size={14} /> Anterior
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={page >= totalPaginas || loadingList}
                  onClick={() => setPage((p) => Math.min(totalPaginas, p + 1))}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                >
                  Siguiente <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </section>
        </>
      )}

      {/* VISTA 2: DETALLE DE LA ORDEN (AGRUPADA POR PROVEEDOR CON EDICIÓN EN LÍNEA) */}
      {selectedOrderId && orderDetail && (
        <section className="panel" style={{ padding: '1.25rem' }}>
          {/* CABECERA DE LA ORDEN Y ACCIONES */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '1rem', marginBottom: '1.25rem' }}>
            <div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setSelectedOrderId(null);
                  setOrderDetail(null);
                  setEditingItemId(null);
                }}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.5rem' }}
              >
                <ArrowLeft size={14} /> Volver a la lista
              </button>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 700 }}>
                  Orden: {orderDetail.codigoOrden}
                </h2>
                <Badge tone={getStatusBadgeTone(orderDetail.estado)}>{orderDetail.estado}</Badge>
              </div>
              <div style={{ display: 'flex', gap: '1.5rem', marginTop: '0.35rem', fontSize: '0.8rem', color: '#64748b', flexWrap: 'wrap' }}>
                <span><strong>Sucursal:</strong> {orderDetail.sucursal.nombre}</span>
                <span><strong>Fecha Planificada:</strong> {date(orderDetail.fechaPlanificacion)}</span>
                <span><strong>Creado por:</strong> {orderDetail.usuarioCreador.nombre}</span>
              </div>
            </div>

            {/* BOTONES DE CAMBIO DE ESTADO */}
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
              {orderDetail.estado === 'PENDIENTE' && (
                <>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => handleCambiarEstado('APROBADA')}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                  >
                    <CheckCircle2 size={15} /> Aprobar Orden
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => handleCambiarEstado('CANCELADA')}
                    style={{ color: '#dc2626', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                  >
                    <XCircle size={15} /> Cancelar
                  </button>
                </>
              )}

              {orderDetail.estado === 'APROBADA' && (
                <>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => handleCambiarEstado('PROCESADA')}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                  >
                    <CheckCircle2 size={15} /> Marcar como Procesada
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => handleCambiarEstado('PENDIENTE')}
                  >
                    Revertir a Pendiente
                  </button>
                </>
              )}
            </div>
          </div>

          {/* TARJETAS RESUMEN DE LA ORDEN */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', marginBottom: '1.5rem' }}>
            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px 14px' }}>
              <span style={{ fontSize: '0.72rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>Presupuesto Total Estimado</span>
              <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#2563eb', marginTop: '2px' }}>
                {money(orderDetail.resumen.montoTotalEstimado)}
              </div>
            </div>

            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px 14px' }}>
              <span style={{ fontSize: '0.72rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>Unidades a Pedir</span>
              <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#0f172a', marginTop: '2px' }}>
                {orderDetail.resumen.totalUnidades} unds
              </div>
              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>({orderDetail.resumen.totalItems} ítems en catálogo)</span>
            </div>

            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px 14px' }}>
              <span style={{ fontSize: '0.72rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>Grupos de Proveedores</span>
              <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#0f172a', marginTop: '2px' }}>
                {orderDetail.resumen.totalGruposProveedores} empresas
              </div>
            </div>
          </div>

          {/* LISTA DE PRODUCTOS AGRUPADOS POR PROVEEDOR */}
          <h3 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '0.75rem', color: '#1e293b' }}>
            Productos Agrupados por Proveedor Sugerido
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {orderDetail.gruposPorProveedor.map((grupo, gIdx) => (
              <div
                key={grupo.proveedor.id || `sin-prov-${gIdx}`}
                style={{
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  overflow: 'hidden',
                  backgroundColor: '#ffffff',
                }}
              >
                {/* CABECERA DEL PROVEEDOR */}
                <div
                  style={{
                    padding: '0.85rem 1.25rem',
                    background: '#f1f5f9',
                    borderBottom: '1px solid #cbd5e1',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.5rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Truck size={18} color="#2563eb" />
                    <div>
                      <strong style={{ fontSize: '0.95rem', color: '#0f172a' }}>
                        {grupo.proveedor.razonSocial}
                      </strong>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        {grupo.proveedor.ruc ? `RUC: ${grupo.proveedor.ruc}` : 'Sin RUC'} | Entrega estimada: ~{grupo.proveedor.leadTimeDias ?? 3} días
                      </div>
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Subtotal del Pedido: </span>
                    <strong style={{ fontSize: '1.05rem', color: '#1e40af' }}>{money(grupo.subtotalGrupo)}</strong>
                    <div style={{ fontSize: '0.75rem', color: '#64748b' }}>({grupo.totalUnidadesGrupo} unds en {grupo.items.length} productos)</div>
                  </div>
                </div>

                {/* TABLA DE PRODUCTOS DEL PROVEEDOR */}
                <div className="table-responsive">
                  <table className="table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                        <th style={{ padding: '0.65rem 1rem' }}>Producto</th>
                        <th style={{ padding: '0.65rem 1rem', textAlign: 'center' }}>Origen</th>
                        <th style={{ padding: '0.65rem 1rem', textAlign: 'right', width: '130px' }}>Cantidad</th>
                        <th style={{ padding: '0.65rem 1rem', textAlign: 'right', width: '130px' }}>Costo Unit.</th>
                        <th style={{ padding: '0.65rem 1rem', textAlign: 'right' }}>Subtotal</th>
                        <th style={{ padding: '0.65rem 1rem', textAlign: 'center', width: '120px' }}>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {grupo.items.map((item) => {
                        const isEditing = editingItemId === item.id;

                        return (
                          <tr key={item.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            {/* Producto */}
                            <td style={{ padding: '0.65rem 1rem' }}>
                              <div style={{ fontWeight: 600, color: '#1e293b' }}>{item.productoNombre}</div>
                              <small style={{ color: '#64748b' }}>
                                SKU: {item.productoSku} | Cat: {item.categoriaNombre}
                              </small>
                              {/* Justificación IA si existe */}
                              {item.recomendacionIa && (
                                <div style={{ fontSize: '0.72rem', color: '#1e40af', background: '#eff6ff', padding: '3px 6px', borderRadius: '4px', marginTop: '4px' }}>
                                  ✨ <em>{item.recomendacionIa.motivo || 'Demanda proyectada supera el stock disponible'}</em>
                                </div>
                              )}
                            </td>

                            {/* Origen (Badge IA vs MANUAL) */}
                            <td style={{ padding: '0.65rem 1rem', textAlign: 'center' }}>
                              {item.origen === 'IA' ? (
                                <span
                                  className="badge"
                                  style={{
                                    backgroundColor: '#eff6ff',
                                    color: '#1d4ed8',
                                    border: '1px solid #bfdbfe',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '3px',
                                  }}
                                >
                                  <Sparkles size={11} /> Sugerido IA
                                </span>
                              ) : (
                                <span
                                  className="badge"
                                  style={{
                                    backgroundColor: '#f1f5f9',
                                    color: '#475569',
                                    border: '1px solid #e2e8f0',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '3px',
                                  }}
                                >
                                  <User size={11} /> Manual
                                </span>
                              )}
                            </td>

                            {/* Cantidad (Editable o solo lectura) */}
                            <td style={{ padding: '0.65rem 1rem', textAlign: 'right' }}>
                              {isEditing ? (
                                <input
                                  type="number"
                                  min={1}
                                  value={editQty}
                                  onChange={(e) => setEditQty(Math.max(1, parseInt(e.target.value) || 1))}
                                  style={{ width: '80px', padding: '3px 6px', textAlign: 'right', fontSize: '0.85rem' }}
                                />
                              ) : (
                                <span style={{ fontWeight: 600 }}>{item.cantidadSugerida} {item.unidadMedida}</span>
                              )}
                            </td>

                            {/* Costo Unitario (Editable o solo lectura) */}
                            <td style={{ padding: '0.65rem 1rem', textAlign: 'right' }}>
                              {isEditing ? (
                                <input
                                  type="number"
                                  step="0.01"
                                  min={0}
                                  value={editCost}
                                  onChange={(e) => setEditCost(Math.max(0, parseFloat(e.target.value) || 0))}
                                  style={{ width: '80px', padding: '3px 6px', textAlign: 'right', fontSize: '0.85rem' }}
                                />
                              ) : (
                                <span>{money(item.costoUnitarioEstimado)}</span>
                              )}
                            </td>

                            {/* Subtotal */}
                            <td style={{ padding: '0.65rem 1rem', textAlign: 'right', fontWeight: 600 }}>
                              {isEditing ? money(editQty * editCost) : money(item.subtotalEstimado)}
                            </td>

                            {/* Acciones */}
                            <td style={{ padding: '0.65rem 1rem', textAlign: 'center' }}>
                              {orderDetail.estado !== 'PROCESADA' && (
                                <>
                                  {isEditing ? (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                      {/* Selector para cambiar de proveedor en línea */}
                                      <div style={{ textAlign: 'left', marginBottom: '4px' }}>
                                        <label style={{ fontSize: '0.65rem', color: '#64748b' }}>Cambiar Prov:</label>
                                        <select
                                          className="input-select"
                                          value={editSupplierId}
                                          onChange={(e) => setEditSupplierId(e.target.value)}
                                          style={{ fontSize: '0.72rem', padding: '2px 4px', width: '100%' }}
                                        >
                                          <option value="Todos">Sin Proveedor</option>
                                          {proveedores.map((p) => (
                                            <option key={p.id} value={p.id}>
                                              {p.razonSocial}
                                            </option>
                                          ))}
                                        </select>
                                      </div>

                                      <div style={{ display: 'flex', gap: '4px', justifyContent: 'center' }}>
                                        <button
                                          type="button"
                                          className="btn btn-primary btn-sm"
                                          disabled={savingAction}
                                          onClick={() => handleGuardarItem(item.id)}
                                          style={{ fontSize: '0.7rem', padding: '2px 6px' }}
                                        >
                                          Guardar
                                        </button>
                                        <button
                                          type="button"
                                          className="btn btn-secondary btn-sm"
                                          disabled={savingAction}
                                          onClick={() => setEditingItemId(null)}
                                          style={{ fontSize: '0.7rem', padding: '2px 6px' }}
                                        >
                                          Cancelar
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      className="btn btn-secondary btn-sm"
                                      onClick={() => startEditItem(item, grupo.proveedor.id)}
                                      style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '0.75rem' }}
                                    >
                                      <Edit2 size={12} /> Modificar
                                    </button>
                                  )}
                                </>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
