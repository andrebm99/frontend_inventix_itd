import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  MoreVertical,
  Pencil,
  Plus,
} from "lucide-react";
import { catalogApi, inventoryApi, organizationApi } from "../../api/services";
import type { Almacen, Movimiento, PaginacionMovimientos, Producto } from "../../api/types";
import { Badge, Empty, Modal, Table } from "../../components/UI";
import { date, downloadCSV, money } from "../../utils/format";
import { errorMessage, PageHeader, SearchToolbar, type WorkspacePageProps } from "./shared";

const initialPaginacion: PaginacionMovimientos = {
  totalRegistros: 0,
  totalPaginas: 1,
  paginaActual: 1,
  limite: 10,
  tieneMas: false,
};

export function MovimientosPage({ openForm, notify, refreshTrigger }: WorkspacePageProps) {
  const [movements, setMovements] = useState<Movimiento[]>([]);
  const [warehouses, setWarehouses] = useState<Almacen[]>([]);
  const [products, setProducts] = useState<Producto[]>([]);

  // Filtros y paginación
  const [search, setSearch] = useState("");
  const [type, setType] = useState("Todos");
  const [estadoFilter, setEstadoFilter] = useState("Todos");
  const [warehouse, setWarehouse] = useState("Todos");
  const [ordenarPor, setOrdenarPor] = useState("FECHA_DESC");
  const [limite, setLimite] = useState<number>(10);
  const [paginaActual, setPaginaActual] = useState<number>(1);
  const [paginacion, setPaginacion] = useState<PaginacionMovimientos>(initialPaginacion);
  const [loading, setLoading] = useState(true);

  // Contextual dropdown & modals
  const [openActionMenuId, setOpenActionMenuId] = useState<string | null>(null);
  const [selectedViewMovement, setSelectedViewMovement] = useState<Movimiento | null>(null);
  const [cancelMovementTarget, setCancelMovementTarget] = useState<Movimiento | null>(null);
  const [cancelMovementReason, setCancelMovementReason] = useState<string>("");
  const [cancelMovementLoading, setCancelMovementLoading] = useState<boolean>(false);

  const loadMovements = useCallback(async () => {
    setLoading(true);
    try {
      const res = await inventoryApi.getMovimientosPaginados({
        page: paginaActual,
        limit: limite,
        tipo: type !== "Todos" ? type : undefined,
        estado: estadoFilter !== "Todos" ? estadoFilter : undefined,
        almacenId: warehouse !== "Todos" ? warehouse : undefined,
        search: search.trim() || undefined,
        ordenarPor,
      });
      setMovements(res.data);
      setPaginacion(res.paginacion);
    } catch {
      notify("Error al consultar movimientos");
      setMovements([]);
      setPaginacion(initialPaginacion);
    } finally {
      setLoading(false);
    }
  }, [paginaActual, limite, type, estadoFilter, warehouse, search, ordenarPor, notify]);

  useEffect(() => {
    void loadMovements();
  }, [loadMovements, refreshTrigger]);

  useEffect(() => {
    Promise.all([
      organizationApi.getAlmacenes().catch(() => []),
      catalogApi.getProductos().catch(() => []),
    ]).then(([loadedWarehouses, loadedProducts]) => {
      setWarehouses(loadedWarehouses);
      setProducts(loadedProducts);
    });
  }, [refreshTrigger]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest(".action-menu-container")) {
        setOpenActionMenuId(null);
      }
    };
    document.addEventListener("click", handleOutsideClick);
    return () => document.removeEventListener("click", handleOutsideClick);
  }, []);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || (paginacion.totalPaginas > 0 && newPage > paginacion.totalPaginas)) return;
    setPaginaActual(newPage);
  };

  const changeStatus = async (id: string, action: "approve" | "complete") => {
    try {
      if (action === "approve") await inventoryApi.aprobarMovimiento(id);
      else await inventoryApi.completarMovimiento(id);
      notify(action === "approve" ? "Movimiento aprobado" : "Movimiento completado. Stock actualizado.");
      await loadMovements();
    } catch (error) {
      notify(errorMessage(error, "No se pudo actualizar el movimiento"));
    }
  };

  const handleConfirmCancelMovement = async () => {
    if (!cancelMovementTarget) return;
    setCancelMovementLoading(true);
    try {
      await inventoryApi.anularMovimiento(
        cancelMovementTarget.id,
        cancelMovementReason || "Anulación de movimiento solicitada por el usuario"
      );
      notify("Movimiento anulado correctamente");
      setCancelMovementTarget(null);
      setCancelMovementReason("");
      await loadMovements();
    } catch (err: any) {
      notify(errorMessage(err, "No se pudo anular el movimiento"));
    } finally {
      setCancelMovementLoading(false);
    }
  };

  const exportMovements = async () => {
    try {
      const allMovs = await inventoryApi.getMovimientos();
      downloadCSV("inventix-kardex-movimientos", [
        ["#", "Fecha", "Tipo", "Estado", "Motivo", "Código TRF", "Almacén Origen", "Almacén Destino", "Proveedor", "Items", "Unidades", "Costo Total"],
        ...allMovs.map((item) => [
          item.filaNro ?? "",
          item.fecha,
          item.tipo,
          item.estado,
          item.motivo || "",
          item.codigoTransferencia || "",
          item.almacenOrigen?.nombre || "",
          item.almacenDestino?.nombre || "",
          item.proveedor?.razonSocial || item.proveedor?.razon_social || item.proveedor?.nombre || "",
          item.totalItems ?? item.detalles?.length ?? 0,
          item.totalUnidades ?? 0,
          item.costoTotalMovimiento ?? 0,
        ]),
      ]);
      notify("Reporte completo de movimientos descargado en CSV");
    } catch {
      notify("Error al exportar movimientos");
    }
  };

  const query = search.toLowerCase();

  return (
    <>
      <PageHeader
        title="Movimientos"
        description="Kardex continuo con ciclo Borrador → Aprobado → Completado."
        actions={
          <>
            <button className="secondary" onClick={exportMovements}>
              <Download size={17} /> Exportar Kardex
            </button>
            <button className="primary" onClick={() => openForm("movement")}>
              <Plus size={18} /> Registrar Movimiento
            </button>
          </>
        }
      />
      <SearchToolbar
        value={search}
        onChange={(val) => {
          setSearch(val);
          setPaginaActual(1);
        }}
      >
        <select
          aria-label="Tipo de movimiento"
          value={type}
          onChange={(event) => {
            setType(event.target.value);
            setPaginaActual(1);
          }}
        >
          <option value="Todos">Todos los tipos</option>
          <option value="ENTRADA_COMPRA">Entrada por Compra</option>
          <option value="SALIDA_VENTA">Salida por Venta</option>
          <option value="TRASLADO_INTERNO">Transferencia</option>
          <option value="SALIDA_MERMA">Merma / Pérdida</option>
          <option value="AJUSTE_INVENTARIO">Ajuste de Inventario</option>
        </select>

        <select
          aria-label="Filtrar estado"
          value={estadoFilter}
          onChange={(event) => {
            setEstadoFilter(event.target.value);
            setPaginaActual(1);
          }}
        >
          <option value="Todos">Todos los estados</option>
          <option value="COMPLETADO">Completados</option>
          <option value="APROBADO">Aprobados</option>
          <option value="BORRADOR">Borradores</option>
          <option value="ANULADO">Anulados</option>
        </select>

        <select
          aria-label="Filtrar almacén"
          value={warehouse}
          onChange={(event) => {
            setWarehouse(event.target.value);
            setPaginaActual(1);
          }}
        >
          <option value="Todos">Todos los almacenes</option>
          {warehouses.map((item) => (
            <option key={item.id} value={item.id}>
              {item.nombre}
            </option>
          ))}
        </select>

        <select
          aria-label="Ordenar por"
          value={ordenarPor}
          onChange={(event) => {
            setOrdenarPor(event.target.value);
            setPaginaActual(1);
          }}
        >
          <option value="FECHA_DESC">Más recientes</option>
          <option value="FECHA_ASC">Más antiguos</option>
          <option value="TIPO_ASC">Tipo (A-Z)</option>
          <option value="ESTADO_ASC">Estado</option>
        </select>
      </SearchToolbar>

      <section className="panel" style={{ minHeight: 380 }}>
        <Table
          headers={[
            "#",
            "Fecha",
            "Tipo de Movimiento",
            "Código / Producto",
            "Almacén",
            "Unidades / Costo",
            "Estado",
            "Acción",
          ]}
        >
          {movements.map((m) => {
            const isEntrada = m.tipo.startsWith("ENTRADA") || m.tipo.includes("POSITIVO");
            const lineas = m.detalles && m.detalles.length > 0 ? m.detalles : (m.detalle_movimiento || []);
            const firstLine = lineas[0];
            const matchedProd =
              firstLine?.producto ||
              products.find((p) => p.id === (firstLine?.productoId || (firstLine as any)?.producto_id));
            const prodSku =
              matchedProd?.sku ||
              matchedProd?.codigo_barras ||
              (firstLine as any)?.producto_lote?.codigo_lote ||
              firstLine?.lote?.codigoLote ||
              "—";
            const prodNombre = matchedProd?.nombre || (firstLine as any)?.producto_nombre || "Producto asignado";
            const extraCount = lineas.length > 1 ? lineas.length - 1 : 0;

            return (
              <tr key={m.id}>
                <td style={{ color: "#94a3b8", fontSize: 12, fontWeight: 500, width: 40 }}>
                  {m.filaNro ?? "-"}
                </td>
                <td>{date(m.fecha)}</td>
                <td>
                  <Badge tone={isEntrada ? "green" : "gray"}>{m.tipo}</Badge>
                  <div style={{ fontSize: 11, color: "#7a8d80", marginTop: 3 }}>
                    Por: {m.usuario?.nombre || "Sistema"}
                  </div>
                </td>
                <td>
                  <div style={{ display: "flex", flexDirection: "column" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <span
                        style={{
                          fontFamily: "monospace",
                          fontWeight: 700,
                          fontSize: 12,
                          color: "#166534",
                          background: "#eef8f2",
                          padding: "2px 6px",
                          borderRadius: 4,
                          border: "1px solid #c7e6d3",
                        }}
                      >
                        {prodSku}
                      </span>
                      {extraCount > 0 && (
                        <span
                          style={{
                            fontSize: 10,
                            color: "#556b5b",
                            background: "#e8ece9",
                            padding: "1px 5px",
                            borderRadius: 4,
                          }}
                        >
                          +{extraCount} más
                        </span>
                      )}
                    </div>
                    <small style={{ marginTop: 2, color: "#3b4e41", fontWeight: 500 }}>
                      {prodNombre} {firstLine?.cantidad ? `(${firstLine.cantidad} uds)` : ""}
                    </small>
                  </div>
                </td>
                <td>
                  <div>
                    {m.almacenOrigen?.nombre && `${m.almacenOrigen.nombre} → `}
                    {m.almacenDestino?.nombre || "Almacén Principal"}
                  </div>
                  {m.proveedor && (
                    <div style={{ fontSize: 11, color: "#274b33", marginTop: 2 }}>
                      📦 Prov: {m.proveedor.razonSocial || m.proveedor.razon_social || m.proveedor.nombre}
                    </div>
                  )}
                </td>
                <td>
                  <div>
                    <strong>{m.totalUnidades ?? 0} uds</strong>
                  </div>
                  <small style={{ color: "#64748b", fontSize: 11 }}>
                    {money(m.costoTotalMovimiento ?? 0)}
                  </small>
                </td>
                <td>
                  <Badge
                    tone={
                      m.estado === "COMPLETADO"
                        ? "green"
                        : m.estado === "APROBADO"
                          ? "amber"
                          : m.estado === "ANULADO"
                            ? "red"
                            : "gray"
                    }
                  >
                    {m.estado}
                  </Badge>
                </td>
                <td style={{ position: "relative" }}>
                    <div className="action-menu-container" style={{ position: "relative", display: "inline-block" }}>
                      <button
                        type="button"
                        className="icon-button"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          padding: 5,
                          borderRadius: 6,
                          background: openActionMenuId === m.id ? "#e2e8e2" : "transparent",
                          border: "1px solid",
                          borderColor: openActionMenuId === m.id ? "#c0cdc2" : "#d8e2d9",
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenActionMenuId(openActionMenuId === m.id ? null : m.id);
                        }}
                        title="Opciones del movimiento"
                      >
                        <MoreVertical size={16} />
                      </button>

                      {openActionMenuId === m.id && (
                        <div
                          style={{
                            position: "absolute",
                            right: 0,
                            top: "100%",
                            marginTop: 4,
                            background: "#ffffff",
                            border: "1px solid #d5dfd6",
                            borderRadius: 8,
                            boxShadow: "0 6px 16px rgba(23, 75, 59, 0.12)",
                            zIndex: 50,
                            minWidth: 165,
                            overflow: "hidden",
                            padding: "4px 0",
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedViewMovement(m);
                              setOpenActionMenuId(null);
                            }}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 8,
                              width: "100%",
                              padding: "8px 12px",
                              border: "none",
                              background: "none",
                              fontSize: 12,
                              color: "#284435",
                              textAlign: "left",
                              cursor: "pointer",
                              fontWeight: 500,
                            }}
                            onMouseEnter={(e) => (e.currentTarget.style.background = "#f0f5f1")}
                            onMouseLeave={(e) => (e.currentTarget.style.background = "none")}
                          >
                            <Eye size={14} style={{ color: "#28634f" }} />
                            <span>Ver Detalle</span>
                          </button>

                          {m.estado !== "ANULADO" && (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenActionMenuId(null);
                                openForm("movement", m);
                              }}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 8,
                                width: "100%",
                                padding: "8px 12px",
                                border: "none",
                                background: "none",
                                fontSize: 12,
                                color: "#284435",
                                textAlign: "left",
                                cursor: "pointer",
                                fontWeight: 500,
                              }}
                              onMouseEnter={(e) => (e.currentTarget.style.background = "#f0f5f1")}
                              onMouseLeave={(e) => (e.currentTarget.style.background = "none")}
                            >
                              <Pencil size={14} style={{ color: "#b79a60" }} />
                              <span>Editar y Recalcular</span>
                            </button>
                          )}

                          {m.estado === "BORRADOR" && (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenActionMenuId(null);
                                void changeStatus(m.id, "approve");
                              }}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 8,
                                width: "100%",
                                padding: "8px 12px",
                                border: "none",
                                background: "none",
                                fontSize: 12,
                                color: "#92400e",
                                textAlign: "left",
                                cursor: "pointer",
                                fontWeight: 500,
                              }}
                              onMouseEnter={(e) => (e.currentTarget.style.background = "#fef3c7")}
                              onMouseLeave={(e) => (e.currentTarget.style.background = "none")}
                            >
                              <CheckCircle2 size={14} style={{ color: "#d97706" }} />
                              <span>Aprobar</span>
                            </button>
                          )}

                          {m.estado === "APROBADO" && (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenActionMenuId(null);
                                void changeStatus(m.id, "complete");
                              }}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 8,
                                width: "100%",
                                padding: "8px 12px",
                                border: "none",
                                background: "none",
                                fontSize: 12,
                                color: "#166534",
                                textAlign: "left",
                                cursor: "pointer",
                                fontWeight: 500,
                              }}
                              onMouseEnter={(e) => (e.currentTarget.style.background = "#dcfce7")}
                              onMouseLeave={(e) => (e.currentTarget.style.background = "none")}
                            >
                              <CheckCircle2 size={14} style={{ color: "#16a34a" }} />
                              <span>Completar</span>
                            </button>
                          )}

                          {m.estado !== "ANULADO" && (
                            <div style={{ borderTop: "1px solid #edf2ee", margin: "4px 0" }}>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenActionMenuId(null);
                                  setCancelMovementTarget(m);
                                  setCancelMovementReason("");
                                }}
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 8,
                                  width: "100%",
                                  padding: "8px 12px",
                                  border: "none",
                                  background: "none",
                                  fontSize: 12,
                                  color: "#dc2626",
                                  textAlign: "left",
                                  cursor: "pointer",
                                  fontWeight: 500,
                                }}
                                onMouseEnter={(e) => (e.currentTarget.style.background = "#fef2f2")}
                                onMouseLeave={(e) => (e.currentTarget.style.background = "none")}
                              >
                                <Ban size={14} style={{ color: "#dc2626" }} />
                                <span>Anular Movimiento</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
        </Table>
        {!movements.length && !loading && (
          <Empty text="No se encontraron movimientos con los filtros aplicados" />
        )}

        {/* CONTROLES DE PAGINACIÓN COMPLETA */}
        {paginacion.totalRegistros > 0 && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 12,
              padding: "14px 18px",
              borderTop: "1px solid #e2e8f0",
              background: "#fafbfd",
              fontSize: 12,
              color: "#64748b",
            }}
          >
            <div>
              Mostrando{" "}
              <strong style={{ color: "#1e293b" }}>
                {(paginacion.paginaActual - 1) * paginacion.limite + 1}
              </strong>{" "}
              a{" "}
              <strong style={{ color: "#1e293b" }}>
                {Math.min(paginacion.paginaActual * paginacion.limite, paginacion.totalRegistros)}
              </strong>{" "}
              de <strong style={{ color: "#1e293b" }}>{paginacion.totalRegistros}</strong> movimientos
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <label style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <span>Filas por página:</span>
                <select
                  value={limite}
                  onChange={(e) => {
                    setLimite(Number(e.target.value));
                    setPaginaActual(1);
                  }}
                  style={{
                    padding: "4px 8px",
                    borderRadius: 6,
                    border: "1px solid #cbd5e1",
                    fontSize: 12,
                    background: "#fff",
                  }}
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
              </label>

              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => handlePageChange(paginacion.paginaActual - 1)}
                  disabled={paginacion.paginaActual <= 1 || loading}
                  style={{
                    height: 30,
                    padding: "0 10px",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                    fontSize: 12,
                  }}
                >
                  <ChevronLeft size={14} /> Anterior
                </button>

                <span style={{ fontWeight: 600, color: "#334155", padding: "0 6px" }}>
                  Página {paginacion.paginaActual} de {paginacion.totalPaginas || 1}
                </span>

                <button
                  type="button"
                  className="secondary"
                  onClick={() => handlePageChange(paginacion.paginaActual + 1)}
                  disabled={!paginacion.tieneMas || loading}
                  style={{
                    height: 30,
                    padding: "0 10px",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                    fontSize: 12,
                  }}
                >
                  Siguiente <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* MODAL VER DETALLE DEL MOVIMIENTO */}
      {selectedViewMovement && (
        <Modal
          title={`Detalle de Movimiento: ${selectedViewMovement.tipo}`}
          size="wide"
          onClose={() => setSelectedViewMovement(null)}
        >
          <div style={{ padding: "4px 10px" }}>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                gap: 12,
                background: "#f7f9f7",
                padding: 14,
                borderRadius: 8,
                marginBottom: 16,
                fontSize: 12,
              }}
            >
              <div>
                <span style={{ color: "#687b6e", display: "block", marginBottom: 2 }}>Estado:</span>
                <Badge
                  tone={
                    selectedViewMovement.estado === "COMPLETADO"
                      ? "green"
                      : selectedViewMovement.estado === "APROBADO"
                        ? "amber"
                        : selectedViewMovement.estado === "ANULADO"
                          ? "red"
                          : "gray"
                  }
                >
                  {selectedViewMovement.estado}
                </Badge>
              </div>
              <div>
                <span style={{ color: "#687b6e", display: "block", marginBottom: 2 }}>Fecha y Hora:</span>
                <strong>{new Date(selectedViewMovement.fecha).toLocaleString()}</strong>
              </div>
              <div>
                <span style={{ color: "#687b6e", display: "block", marginBottom: 2 }}>Almacén Origen:</span>
                <strong>{selectedViewMovement.almacenOrigen?.nombre || "—"}</strong>
              </div>
              <div>
                <span style={{ color: "#687b6e", display: "block", marginBottom: 2 }}>Almacén Destino:</span>
                <strong>{selectedViewMovement.almacenDestino?.nombre || "—"}</strong>
              </div>
              <div>
                <span style={{ color: "#687b6e", display: "block", marginBottom: 2 }}>Usuario Responsable:</span>
                <strong>{selectedViewMovement.usuario?.nombre || "Sistema"}</strong>
              </div>
              <div>
                <span style={{ color: "#687b6e", display: "block", marginBottom: 2 }}>Motivo / Referencia:</span>
                <strong>{selectedViewMovement.motivo || "Sin motivo especificado"}</strong>
              </div>
              {selectedViewMovement.proveedor && (
                <div>
                  <span style={{ color: "#687b6e", display: "block", marginBottom: 2 }}>Proveedor Asignado:</span>
                  <strong>
                    {selectedViewMovement.proveedor.razonSocial ||
                      selectedViewMovement.proveedor.razon_social ||
                      selectedViewMovement.proveedor.nombre ||
                      "—"}
                    {selectedViewMovement.proveedor.ruc ? ` (RUC: ${selectedViewMovement.proveedor.ruc})` : ""}
                  </strong>
                </div>
              )}
            </div>

            {/* Line items table */}
            <div style={{ marginBottom: 16 }}>
              <h3 style={{ fontSize: 13, fontWeight: 700, color: "#24372b", marginBottom: 8 }}>
                Líneas de Productos del Movimiento
              </h3>
              <div style={{ overflowX: "auto", border: "1px solid #e1e8e2", borderRadius: 8 }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                  <thead style={{ background: "#f3f6f3", textAlign: "left", color: "#4d6253" }}>
                    <tr>
                      <th style={{ padding: "8px 12px" }}>Producto / SKU</th>
                      <th style={{ padding: "8px 12px" }}>Lote / Vencimiento</th>
                      <th style={{ padding: "8px 12px", textAlign: "right" }}>Cantidad</th>
                      <th style={{ padding: "8px 12px", textAlign: "right" }}>Costo Unitario</th>
                      <th style={{ padding: "8px 12px", textAlign: "right" }}>Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(
                      selectedViewMovement.detalles?.length > 0
                        ? selectedViewMovement.detalles
                        : (selectedViewMovement.detalle_movimiento || []).map((d: any) => ({
                            id: d.id,
                            productoId: d.producto_id,
                            cantidad: d.cantidad,
                            costoUnitario: Number(d.costo_unitario || 0),
                            producto: d.producto,
                            lote: d.producto_lote
                              ? {
                                  id: d.producto_lote.id,
                                  codigoLote: d.producto_lote.codigo_lote,
                                  fechaVencimiento: d.producto_lote.fecha_vencimiento,
                                }
                              : undefined,
                          }))
                    ).map((line, idx) => {
                      const prod =
                        line.producto || products.find((p) => p.id === (line.productoId || (line as any).producto_id));
                      const subtotal = Number(line.cantidad || 0) * Number(line.costoUnitario || 0);
                      return (
                        <tr key={idx} style={{ borderTop: "1px solid #edf2ee" }}>
                          <td style={{ padding: "8px 12px" }}>
                            <strong>{prod?.nombre || "Producto"}</strong>
                            <div style={{ fontSize: 10, fontFamily: "monospace", color: "#166534" }}>
                              SKU: {prod?.sku || (line as any).sku || "—"}
                            </div>
                          </td>
                          <td style={{ padding: "8px 12px" }}>
                            {line.lote ? (
                              <div>
                                <span>{line.lote.codigoLote}</span>
                                {line.lote.fechaVencimiento && (
                                  <small style={{ color: "#7a8d80", display: "block" }}>
                                    Vence: {String(line.lote.fechaVencimiento).split("T")[0]}
                                  </small>
                                )}
                              </div>
                            ) : (
                              <span style={{ color: "#8c9b90" }}>—</span>
                            )}
                          </td>
                          <td style={{ padding: "8px 12px", textAlign: "right", fontWeight: 700 }}>
                            {line.cantidad} uds
                          </td>
                          <td style={{ padding: "8px 12px", textAlign: "right" }}>
                            {money(line.costoUnitario || 0)}
                          </td>
                          <td style={{ padding: "8px 12px", textAlign: "right", fontWeight: 600 }}>
                            {money(subtotal)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot style={{ background: "#f8faf8", fontWeight: 700 }}>
                    <tr style={{ borderTop: "2px solid #dde5de" }}>
                      <td colSpan={2} style={{ padding: "8px 12px" }}>
                        Totales del Movimiento:
                      </td>
                      <td style={{ padding: "8px 12px", textAlign: "right" }}>
                        {(
                          selectedViewMovement.detalles || selectedViewMovement.detalle_movimiento || []
                        ).reduce((acc: number, cur: any) => acc + Number(cur.cantidad || 0), 0)}{" "}
                        uds
                      </td>
                      <td style={{ padding: "8px 12px" }}></td>
                      <td style={{ padding: "8px 12px", textAlign: "right", color: "#174b3b" }}>
                        {money(
                          (
                            selectedViewMovement.detalles || selectedViewMovement.detalle_movimiento || []
                          ).reduce(
                            (acc: number, cur: any) =>
                              acc +
                              Number(cur.cantidad || 0) *
                                Number(cur.costoUnitario || cur.costo_unitario || 0),
                            0
                          )
                        )}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Modal actions */}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 16 }}>
              {selectedViewMovement.estado !== "ANULADO" && (
                <>
                  <button
                    type="button"
                    className="secondary"
                    style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "#dc2626" }}
                    onClick={() => {
                      const target = selectedViewMovement;
                      setSelectedViewMovement(null);
                      setCancelMovementTarget(target);
                      setCancelMovementReason("");
                    }}
                  >
                    <Ban size={15} /> Anular Movimiento
                  </button>
                  <button
                    type="button"
                    className="primary"
                    style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                    onClick={() => {
                      const target = selectedViewMovement;
                      setSelectedViewMovement(null);
                      openForm("movement", target);
                    }}
                  >
                    <Pencil size={15} /> Editar y Recalcular
                  </button>
                </>
              )}
              <button
                type="button"
                className="secondary"
                onClick={() => setSelectedViewMovement(null)}
              >
                Cerrar
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL ANULAR MOVIMIENTO */}
      {cancelMovementTarget && (
        <Modal
          title={`Anular Movimiento: ${cancelMovementTarget.tipo}`}
          onClose={() => {
            if (!cancelMovementLoading) {
              setCancelMovementTarget(null);
              setCancelMovementReason("");
            }
          }}
        >
          <div style={{ padding: "4px 10px" }}>
            <div
              style={{
                display: "flex",
                gap: 12,
                background: "#fef2f2",
                border: "1px solid #fecaca",
                padding: 14,
                borderRadius: 8,
                marginBottom: 16,
              }}
            >
              <AlertTriangle size={24} style={{ color: "#dc2626", flexShrink: 0 }} />
              <div style={{ fontSize: 12, color: "#991b1b", lineHeight: 1.5 }}>
                <strong>¿Confirmar anulación del movimiento?</strong>
                <p style={{ margin: "4px 0 0" }}>
                  {cancelMovementTarget.estado === "COMPLETADO"
                    ? "Este movimiento ya fue completado y afectó existencias. Al anularlo, el sistema revertirá físicamente el stock de los productos involucrados en sus almacenes correspondientes."
                    : `Este movimiento está en estado ${cancelMovementTarget.estado}. Al anularlo quedará registrado como ANULADO en el kárdex sin alterar existencias.`}
                </p>
              </div>
            </div>

            <div
              style={{
                background: "#f8faf7",
                border: "1px solid #dce4dc",
                borderRadius: 8,
                padding: 12,
                marginBottom: 16,
                fontSize: 12,
              }}
            >
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px 14px" }}>
                <div>Operación: <strong>{cancelMovementTarget.tipo}</strong></div>
                <div>Estado Actual: <strong>{cancelMovementTarget.estado}</strong></div>
                <div>Fecha: <strong>{new Date(cancelMovementTarget.fecha).toLocaleString()}</strong></div>
                <div>
                  Almacén:{" "}
                  <strong>
                    {cancelMovementTarget.almacenDestino?.nombre ||
                      cancelMovementTarget.almacenOrigen?.nombre ||
                      "—"}
                  </strong>
                </div>
              </div>
            </div>

            <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: "#2b3f33" }}>
                Motivo / Justificación de la Anulación (Opcional)
              </span>
              <textarea
                rows={3}
                value={cancelMovementReason}
                onChange={(e) => setCancelMovementReason(e.target.value)}
                placeholder="Indica el motivo de la anulación (ej. Error en el conteo de unidades ingresadas, devolución de mercadería no autorizada, duplicación)..."
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  borderRadius: 8,
                  border: "1px solid #d0dad1",
                  padding: 10,
                  fontSize: 12,
                  fontFamily: "inherit",
                  resize: "vertical",
                }}
              />
            </label>

            <div
              className="form-actions"
              style={{
                marginTop: 20,
                display: "flex",
                justifyContent: "flex-end",
                gap: 10,
              }}
            >
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setCancelMovementTarget(null);
                  setCancelMovementReason("");
                }}
                disabled={cancelMovementLoading}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="primary"
                onClick={handleConfirmCancelMovement}
                disabled={cancelMovementLoading}
                style={{
                  background: "#dc2626",
                  borderColor: "#b91c1c",
                }}
              >
                {cancelMovementLoading ? "Anulando..." : "Confirmar Anulación"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
