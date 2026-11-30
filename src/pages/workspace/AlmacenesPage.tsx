import { useEffect, useState, useCallback } from "react";
import {
  ArrowUpRight,
  Eye,
  Info,
  LayoutGrid,
  List,
  Package,
  Plus,
  Search,
  Warehouse,
  Boxes,
  MapPin,
  Calendar,
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  Filter,
  Tag,
  Clock,
  Layers,
} from "lucide-react";
import { organizationApi } from "../../api/services";
import type {
  Almacen,
  ExistenciaAlmacenItem,
  PaginacionExistenciasAlmacen,
} from "../../api/types";
import { Badge, Empty, Modal, Table } from "../../components/UI";
import { PageHeader, SearchToolbar, type WorkspacePageProps } from "./shared";

const initialModalPaginacion: PaginacionExistenciasAlmacen = {
  totalRegistros: 0,
  totalPaginas: 1,
  paginaActual: 1,
  limite: 10,
  tieneMas: false,
};

export function AlmacenesPage({ openForm, refreshTrigger }: WorkspacePageProps) {
  const [warehouses, setWarehouses] = useState<Almacen[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [search, setSearch] = useState("");

  // Estado del modal de detalles del almacén
  const [selectedWarehouse, setSelectedWarehouse] = useState<Almacen | null>(null);
  const [warehouseStock, setWarehouseStock] = useState<ExistenciaAlmacenItem[]>([]);
  const [modalPaginacion, setModalPaginacion] = useState<PaginacionExistenciasAlmacen>(
    initialModalPaginacion
  );
  const [loadingStock, setLoadingStock] = useState(false);

  // Filtros internos dentro del modal
  const [modalSearch, setModalSearch] = useState("");
  const [modalEstado, setModalEstado] = useState("TODOS");
  const [modalOrdenarPor, setModalOrdenarPor] = useState("PRODUCTO_ASC");
  const [modalPage, setModalPage] = useState(1);
  const [modalLimit, setModalLimit] = useState(10);

  useEffect(() => {
    setLoading(true);
    organizationApi
      .getAlmacenes()
      .catch(() => [])
      .then((data) => {
        setWarehouses(data);
        setLoading(false);
      });
  }, [refreshTrigger]);

  // Cargar existencias paginadas del almacén activo en el modal
  const fetchWarehouseStock = useCallback(async () => {
    if (!selectedWarehouse) return;
    setLoadingStock(true);
    try {
      const res = await organizationApi.getExistenciasAlmacenPaginadas(
        selectedWarehouse.id,
        {
          search: modalSearch.trim() || undefined,
          estado: modalEstado !== "TODOS" ? modalEstado : undefined,
          ordenarPor: modalOrdenarPor,
          page: modalPage,
          limit: modalLimit,
        }
      );
      setWarehouseStock(res.data);
      setModalPaginacion(res.paginacion);
    } catch (error) {
      console.error("Error al consultar existencias del almacén:", error);
      setWarehouseStock([]);
      setModalPaginacion(initialModalPaginacion);
    } finally {
      setLoadingStock(false);
    }
  }, [selectedWarehouse, modalSearch, modalEstado, modalOrdenarPor, modalPage, modalLimit]);

  useEffect(() => {
    if (selectedWarehouse) {
      void fetchWarehouseStock();
    }
  }, [fetchWarehouseStock, selectedWarehouse]);

  // Al abrir el modal de detalles, reiniciar filtros y seleccionar almacén
  const handleOpenDetails = (almacen: Almacen) => {
    setSelectedWarehouse(almacen);
    setModalSearch("");
    setModalEstado("TODOS");
    setModalOrdenarPor("PRODUCTO_ASC");
    setModalPage(1);
    setModalLimit(10);
  };

  const query = search.trim().toLowerCase();
  const filteredWarehouses = warehouses.filter((item) => {
    if (!query) return true;
    const nameMatch = item.nombre.toLowerCase().includes(query);
    const branchMatch = (item.sucursal?.nombre || "").toLowerCase().includes(query);
    const typeMatch = item.tipo.toLowerCase().includes(query);
    return nameMatch || branchMatch || typeMatch;
  });

  const getTipoDescription = (tipo: Almacen["tipo"]) => {
    switch (tipo) {
      case "PRINCIPAL":
        return "Almacén Central / Recepción general de mercancías de proveedores.";
      case "EXPOSICION":
        return "Almacén de sala de exhibición o muestra de productos.";
      case "RECEPCION":
        return "Área designada para inspección física y recepción inicial.";
      case "MERMAS_CUARENTENA":
        return "Área aislada para productos dañados, vencidos o en evaluación sanitaria.";
      default:
        return "Almacén operativo para gestión y resguardo de inventario.";
    }
  };

  const getTipoBadgeTone = (tipo: Almacen["tipo"]): "green" | "amber" | "red" | "gray" => {
    switch (tipo) {
      case "PRINCIPAL":
        return "green";
      case "MERMAS_CUARENTENA":
        return "amber";
      case "RECEPCION":
        return "green";
      case "EXPOSICION":
        return "gray";
      default:
        return "green";
    }
  };

  const getEstadoExistenciaBadge = (estado: ExistenciaAlmacenItem["estadoExistencia"]) => {
    switch (estado) {
      case "DISPONIBLE":
        return <Badge tone="green">Disponible</Badge>;
      case "POR_VENCER":
        return <Badge tone="amber">Por Vencer</Badge>;
      case "VENCIDO":
        return <Badge tone="red">Vencido</Badge>;
      case "CUARENTENA":
        return <Badge tone="amber">Cuarentena</Badge>;
      case "SIN_STOCK":
        return <Badge tone="red">Sin Stock</Badge>;
      default:
        return <Badge tone="gray">{estado}</Badge>;
    }
  };

  return (
    <>
      <PageHeader
        title="Almacenes"
        description="Centros de distribución, puntos de venta y zonas de cuarentena."
        actions={
          <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
            {/* Toggle de vistas Cards vs Tabla */}
            <div
              style={{
                display: "inline-flex",
                background: "#e8ece5",
                borderRadius: "8px",
                padding: "2px",
                border: "1px solid #dce2db",
              }}
            >
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                title="Vista Cuadrícula / Tarjetas"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.3rem",
                  padding: "0.4rem 0.65rem",
                  fontSize: "0.8rem",
                  fontWeight: 600,
                  borderRadius: "6px",
                  border: "none",
                  background: viewMode === "cards" ? "#ffffff" : "transparent",
                  color: viewMode === "cards" ? "#174b3b" : "#64748b",
                  boxShadow: viewMode === "cards" ? "0 1px 2px rgba(0,0,0,0.08)" : "none",
                  cursor: "pointer",
                }}
              >
                <LayoutGrid size={15} />
                Tarjetas
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                title="Vista Tabla / Filas"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.3rem",
                  padding: "0.4rem 0.65rem",
                  fontSize: "0.8rem",
                  fontWeight: 600,
                  borderRadius: "6px",
                  border: "none",
                  background: viewMode === "table" ? "#ffffff" : "transparent",
                  color: viewMode === "table" ? "#174b3b" : "#64748b",
                  boxShadow: viewMode === "table" ? "0 1px 2px rgba(0,0,0,0.08)" : "none",
                  cursor: "pointer",
                }}
              >
                <List size={15} />
                Tabla
              </button>
            </div>

            <button className="primary" onClick={() => openForm("warehouse")}>
              <Plus size={18} /> Nuevo Almacén
            </button>
          </div>
        }
      />

      <SearchToolbar value={search} onChange={setSearch} />

      {/* VISTA 1: CARDS */}
      {viewMode === "cards" && (
        <div className="cards-grid">
          {filteredWarehouses.map((item) => (
            <article className="panel warehouse-card" key={item.id}>
              <div className="supplier-top">
                <span className="card-icon">
                  <Warehouse size={25} />
                </span>
                <Badge tone={getTipoBadgeTone(item.tipo)}>{item.tipo}</Badge>
              </div>
              <h2>{item.nombre}</h2>
              <p>Sucursal: {item.sucursal?.nombre || "Sin especificar"}</p>
              <div className="warehouse-metrics">
                <div>
                  <strong>{item.tipo === "PRINCIPAL" ? "Centro" : "Soporte"}</strong>
                  <small>Rol Operativo</small>
                </div>
                <div>
                  <strong>{item.activo ? "Activo" : "Inactivo"}</strong>
                  <small>Estado</small>
                </div>
              </div>
              <div className="card-detail">
                Sucursal: <strong>{item.sucursal?.nombre || "Principal"}</strong>
              </div>
              <button
                type="button"
                className="text-button"
                onClick={() => handleOpenDetails(item)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.4rem",
                  fontWeight: 600,
                  marginTop: "0.75rem",
                  color: "var(--color-forest, #174b3b)",
                  cursor: "pointer",
                }}
              >
                <Eye size={16} /> Ver detalles del almacén
              </button>
            </article>
          ))}
        </div>
      )}

      {/* VISTA 2: TABLA DE FILAS */}
      {viewMode === "table" && (
        <Table
          headers={[
            "#",
            "Nombre del Almacén",
            "Tipo / Clasificación",
            "Sucursal Asociada",
            "Estado",
            "Acciones",
          ]}
        >
          {filteredWarehouses.map((item, idx) => (
            <tr key={item.id}>
              <td style={{ color: "#94a3b8", fontSize: 12, width: 40 }}>{idx + 1}</td>
              <td>
                <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                  <Warehouse size={18} style={{ color: "var(--color-forest, #174b3b)" }} />
                  <div>
                    <strong style={{ fontSize: "0.95rem" }}>{item.nombre}</strong>
                    {item.descripcion && (
                      <small style={{ display: "block", color: "#64748b", fontSize: "0.75rem" }}>
                        {item.descripcion}
                      </small>
                    )}
                  </div>
                </div>
              </td>
              <td>
                <Badge tone={getTipoBadgeTone(item.tipo)}>{item.tipo}</Badge>
              </td>
              <td>
                <span style={{ fontWeight: 500 }}>
                  {item.sucursal?.nombre || "Sucursal Principal"}
                </span>
              </td>
              <td>
                <Badge tone={item.activo ? "green" : "gray"}>
                  {item.activo ? "Activo" : "Inactivo"}
                </Badge>
              </td>
              <td>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => handleOpenDetails(item)}
                  title="Consultar detalles e inventario del almacén"
                  style={{
                    padding: "4px 10px",
                    fontSize: "0.75rem",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.35rem",
                    cursor: "pointer",
                  }}
                >
                  <Eye size={13} /> Ver detalles
                </button>
              </td>
            </tr>
          ))}
        </Table>
      )}

      {!filteredWarehouses.length && !loading && (
        <Empty text="No se encontraron almacenes registrados" />
      )}

      {/* MODAL DE DETALLES DEL ALMACÉN CON TABLA MULTICRITERIO Y PAGINADA */}
      {selectedWarehouse && (
        <Modal
          title={`Detalles de Almacén: ${selectedWarehouse.nombre}`}
          onClose={() => setSelectedWarehouse(null)}
          size="extra-wide"
        >
          <div style={{ padding: "0.25rem 0", display: "flex", flexDirection: "column", gap: "1rem" }}>
            {/* Cabecera y Resumen de Ficha Técnica */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: "0.75rem",
                padding: "0.85rem 1rem",
                background: "#f8fafc",
                borderRadius: "8px",
                border: "1px solid #e2e8f0",
              }}
            >
              <div>
                <span style={{ fontSize: "0.7rem", color: "#64748b", display: "block" }}>
                  Tipo Operativo
                </span>
                <div style={{ marginTop: "0.2rem" }}>
                  <Badge tone={getTipoBadgeTone(selectedWarehouse.tipo)}>
                    {selectedWarehouse.tipo}
                  </Badge>
                </div>
                <small style={{ display: "block", color: "#475569", marginTop: "0.3rem", fontSize: "0.7rem" }}>
                  {getTipoDescription(selectedWarehouse.tipo)}
                </small>
              </div>

              <div>
                <span style={{ fontSize: "0.7rem", color: "#64748b", display: "block" }}>
                  Sucursal Perteneciente
                </span>
                <strong style={{ fontSize: "0.9rem", color: "#1e293b", display: "flex", alignItems: "center", gap: "0.35rem", marginTop: "0.2rem" }}>
                  <MapPin size={14} style={{ color: "#2563eb" }} />
                  {selectedWarehouse.sucursal?.nombre || "Sin sucursal asignada"}
                </strong>
              </div>

              <div>
                <span style={{ fontSize: "0.7rem", color: "#64748b", display: "block" }}>
                  Estado Operativo
                </span>
                <strong style={{ fontSize: "0.9rem", color: selectedWarehouse.activo ? "#166534" : "#64748b", display: "flex", alignItems: "center", gap: "0.35rem", marginTop: "0.2rem" }}>
                  {selectedWarehouse.activo ? (
                    <>
                      <CheckCircle2 size={14} style={{ color: "#16a34a" }} /> Operativo y Habilitado
                    </>
                  ) : (
                    <>
                      <XCircle size={14} style={{ color: "#ef4444" }} /> Deshabilitado
                    </>
                  )}
                </strong>
              </div>

              <div>
                <span style={{ fontSize: "0.7rem", color: "#64748b", display: "block" }}>
                  Total de Existencias Registradas
                </span>
                <strong style={{ fontSize: "1.05rem", color: "#0f172a", display: "flex", alignItems: "center", gap: "0.35rem", marginTop: "0.2rem" }}>
                  <Boxes size={16} style={{ color: "var(--color-forest, #174b3b)" }} />
                  {modalPaginacion.totalRegistros} registros
                </strong>
              </div>
            </div>

            {selectedWarehouse.descripcion && (
              <div
                style={{
                  padding: "0.5rem 0.75rem",
                  background: "#eff6ff",
                  borderLeft: "3px solid #3b82f6",
                  borderRadius: "4px",
                  fontSize: "0.8rem",
                  color: "#1e3a8a",
                }}
              >
                <strong>Observaciones: </strong>
                {selectedWarehouse.descripcion}
              </div>
            )}

            {/* BARRA DE FILTROS Y BÚSQUEDA DEL MODAL */}
            <div
              style={{
                display: "flex",
                gap: "0.5rem",
                flexWrap: "wrap",
                alignItems: "center",
                padding: "0.6rem 0.8rem",
                background: "#ffffff",
                borderRadius: "6px",
                border: "1px solid #e2e8f0",
              }}
            >
              <div style={{ flex: "1 1 200px", position: "relative" }}>
                <input
                  type="text"
                  placeholder="Buscar por Producto, SKU, Lote o Código..."
                  value={modalSearch}
                  onChange={(e) => {
                    setModalSearch(e.target.value);
                    setModalPage(1);
                  }}
                  style={{
                    width: "100%",
                    padding: "0.35rem 0.6rem 0.35rem 1.8rem",
                    fontSize: "0.8rem",
                    borderRadius: "6px",
                    border: "1px solid #cbd5e1",
                  }}
                />
                <Search
                  size={14}
                  style={{
                    position: "absolute",
                    left: "0.55rem",
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: "#94a3b8",
                  }}
                />
              </div>

              <select
                aria-label="Filtrar por estado de stock"
                value={modalEstado}
                onChange={(e) => {
                  setModalEstado(e.target.value);
                  setModalPage(1);
                }}
                style={{
                  padding: "0.35rem 0.5rem",
                  fontSize: "0.8rem",
                  borderRadius: "6px",
                  border: "1px solid #cbd5e1",
                  background: "#fff",
                }}
              >
                <option value="TODOS">Todos los estados</option>
                <option value="CON_STOCK">Con Stock Disponible</option>
                <option value="SIN_STOCK">Sin Stock (Agotado)</option>
                <option value="POR_VENCER">Lote Por Vencer</option>
                <option value="VENCIDO">Lote Vencido</option>
              </select>

              <select
                aria-label="Criterio de ordenamiento"
                value={modalOrdenarPor}
                onChange={(e) => {
                  setModalOrdenarPor(e.target.value);
                  setModalPage(1);
                }}
                style={{
                  padding: "0.35rem 0.5rem",
                  fontSize: "0.8rem",
                  borderRadius: "6px",
                  border: "1px solid #cbd5e1",
                  background: "#fff",
                }}
              >
                <option value="PRODUCTO_ASC">Producto (A - Z)</option>
                <option value="STOCK_DESC">Mayor Stock disponible</option>
                <option value="STOCK_ASC">Menor Stock disponible</option>
                <option value="FEFO_ASC">FEFO (Vence primero)</option>
                <option value="SKU_ASC">SKU (A - Z)</option>
              </select>
            </div>

            {/* TABLA PAGINADA DE EXISTENCIAS Y LOTES */}
            <div style={{ border: "1px solid #e2e8f0", borderRadius: "6px", overflow: "hidden" }}>
              <div style={{ maxHeight: "300px", overflowY: "auto" }}>
                <Table
                  headers={[
                    "#",
                    "Producto / SKU",
                    "Categoría",
                    "Lote / Vencimiento",
                    "Cód. Existencia",
                    "Stock Físico",
                    "Reservado",
                    "Disponible",
                    "Estado",
                  ]}
                >
                  {warehouseStock.map((stk) => {
                    const isVencido = stk.estadoExistencia === "VENCIDO";
                    const isPorVencer = stk.estadoExistencia === "POR_VENCER";

                    return (
                      <tr key={stk.stockId}>
                        <td style={{ color: "#94a3b8", fontSize: "0.75rem", width: "35px" }}>
                          {stk.filaNro}
                        </td>
                        <td>
                          <div>
                            <strong style={{ fontSize: "0.85rem", color: "#1e293b" }}>
                              {stk.productoNombre}
                            </strong>
                            <div style={{ display: "flex", gap: "0.4rem", alignItems: "center", marginTop: "2px" }}>
                              <span style={{ fontSize: "0.7rem", color: "#2563eb", fontWeight: 600 }}>
                                SKU: {stk.productoSku}
                              </span>
                              {stk.productoCodigoBarras && (
                                <small style={{ color: "#64748b", fontSize: "0.68rem" }}>
                                  ({stk.productoCodigoBarras})
                                </small>
                              )}
                            </div>
                          </div>
                        </td>
                        <td style={{ color: "#475569", fontSize: "0.8rem" }}>
                          {stk.categoriaNombre}
                        </td>
                        <td>
                          {stk.codigoLote ? (
                            <div>
                              <div style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}>
                                <Tag size={12} style={{ color: "#64748b" }} />
                                <strong style={{ fontSize: "0.8rem", color: "#334155" }}>
                                  {stk.codigoLote}
                                </strong>
                              </div>
                              {stk.fechaVencimiento && (
                                <small
                                  style={{
                                    display: "block",
                                    fontSize: "0.7rem",
                                    fontWeight: 600,
                                    color: isVencido ? "#ef4444" : isPorVencer ? "#d97706" : "#64748b",
                                  }}
                                >
                                  Vence: {stk.fechaVencimiento}{" "}
                                  {stk.diasRestantes !== null && stk.diasRestantes !== undefined && (
                                    <span>({stk.diasRestantes < 0 ? `${Math.abs(stk.diasRestantes)}d vencido` : `${stk.diasRestantes}d`})</span>
                                  )}
                                </small>
                              )}
                            </div>
                          ) : (
                            <span style={{ color: "#94a3b8", fontSize: "0.75rem" }}>
                              Sin lote (Estándar)
                            </span>
                          )}
                        </td>
                        <td style={{ color: "#64748b", fontSize: "0.75rem", fontFamily: "monospace" }}>
                          {stk.codigoExistencia || "—"}
                        </td>
                        <td style={{ textAlign: "right", fontWeight: 500, fontSize: "0.85rem" }}>
                          {stk.cantidadActual} {stk.unidadMedidaSimbolo}
                        </td>
                        <td style={{ textAlign: "right", color: stk.cantidadReservada > 0 ? "#f59e0b" : "#94a3b8", fontSize: "0.85rem" }}>
                          {stk.cantidadReservada}
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <strong
                            style={{
                              fontSize: "0.9rem",
                              color: stk.cantidadDisponible > 0 ? "#166534" : "#dc2626",
                            }}
                          >
                            {stk.cantidadDisponible} {stk.unidadMedidaSimbolo}
                          </strong>
                        </td>
                        <td style={{ textAlign: "center" }}>
                          {getEstadoExistenciaBadge(stk.estadoExistencia)}
                        </td>
                      </tr>
                    );
                  })}
                </Table>
              </div>

              {loadingStock && (
                <div style={{ padding: "1.5rem", textAlign: "center", color: "#64748b", fontSize: "0.85rem" }}>
                  Actualizando existencias por almacén...
                </div>
              )}

              {!loadingStock && warehouseStock.length === 0 && (
                <div
                  style={{
                    padding: "2rem",
                    textAlign: "center",
                    color: "#64748b",
                    fontSize: "0.85rem",
                  }}
                >
                  No se encontraron productos o lotes en este almacén con los filtros aplicados.
                </div>
              )}

              {/* PIE DE PAGINACIÓN DENTRO DEL MODAL */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "0.5rem 0.85rem",
                  borderTop: "1px solid #e2e8f0",
                  background: "#f8fafc",
                  fontSize: "0.78rem",
                  flexWrap: "wrap",
                  gap: "0.5rem",
                }}
              >
                <span style={{ color: "#64748b" }}>
                  Página <strong>{modalPaginacion.paginaActual}</strong> de{" "}
                  <strong>{modalPaginacion.totalPaginas}</strong> (
                  {modalPaginacion.totalRegistros} artículos registrados)
                </span>

                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}>
                    <span style={{ color: "#64748b" }}>Filas:</span>
                    <select
                      value={modalLimit}
                      onChange={(e) => {
                        setModalLimit(Number(e.target.value));
                        setModalPage(1);
                      }}
                      style={{
                        padding: "0.15rem 0.4rem",
                        fontSize: "0.75rem",
                        borderRadius: "4px",
                        border: "1px solid #cbd5e1",
                      }}
                    >
                      <option value={5}>5</option>
                      <option value={10}>10</option>
                      <option value={20}>20</option>
                      <option value={50}>50</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    className="secondary"
                    disabled={modalPage <= 1 || loadingStock}
                    onClick={() => setModalPage((p) => Math.max(1, p - 1))}
                    style={{
                      padding: "0.2rem 0.5rem",
                      fontSize: "0.75rem",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.2rem",
                    }}
                  >
                    <ChevronLeft size={13} /> Anterior
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    disabled={modalPage >= modalPaginacion.totalPaginas || loadingStock}
                    onClick={() => setModalPage((p) => Math.min(modalPaginacion.totalPaginas, p + 1))}
                    style={{
                      padding: "0.2rem 0.5rem",
                      fontSize: "0.75rem",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.2rem",
                    }}
                  >
                    Siguiente <ChevronRight size={13} />
                  </button>
                </div>
              </div>
            </div>

            {/* Acciones de Cierre */}
            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: "0.5rem",
                borderTop: "1px solid #e2e8f0",
                paddingTop: "0.5rem",
              }}
            >
              <button
                type="button"
                className="secondary"
                onClick={() => setSelectedWarehouse(null)}
              >
                Cerrar
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
