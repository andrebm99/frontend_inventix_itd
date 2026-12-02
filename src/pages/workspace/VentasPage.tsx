import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  DollarSign,
  Eye,
  FileText,
  Plus,
  Printer,
  RotateCcw,
  Smartphone,
  Wallet,
} from "lucide-react";
import { salesApi } from "../../api/services";
import type { MetricasCaja, PaginacionVentas, Venta } from "../../api/types";
import { Badge, Empty, Modal, Table } from "../../components/UI";
import { date, money } from "../../utils/format";
import { useAuth } from "../../context/AuthContext";
import { ThermalReceipt } from "../../components/ThermalReceipt";
import { errorMessage, PageHeader, SearchToolbar, type WorkspacePageProps } from "./shared";

const initialMetricas: MetricasCaja = {
  totalVentasEmitidas: 0,
  subtotalNeto: 0,
  impuestoTotal: 0,
  montoTotalFacturado: 0,
  montoEfectivo: 0,
  montoTarjetas: 0,
  montoBilleteras: 0,
  montoTotalDigital: 0,
  totalVentasAnuladas: 0,
  montoTotalAnulado: 0,
};

const initialPaginacion: PaginacionVentas = {
  totalRegistros: 0,
  limite: 10,
  offset: 0,
  totalPaginas: 1,
  paginaActual: 1,
  tieneMas: false,
};

function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function VentasPage({ openForm, notify, refreshTrigger }: WorkspacePageProps) {
  const { user } = useAuth();
  const [sales, setSales] = useState<Venta[]>([]);
  const [metricas, setMetricas] = useState<MetricasCaja>(initialMetricas);
  const [paginacion, setPaginacion] = useState<PaginacionVentas>(initialPaginacion);

  // Filters & Pagination state (por defecto inicializado con la fecha de hoy)
  const todayStr = getTodayDateString();
  const [search, setSearch] = useState("");
  const [estadoFilter, setEstadoFilter] = useState<string>("");
  const [fechaDesde, setFechaDesde] = useState<string>(todayStr);
  const [fechaHasta, setFechaHasta] = useState<string>(todayStr);
  const [limite, setLimite] = useState<number>(10);
  const [paginaActual, setPaginaActual] = useState<number>(1);
  const [loading, setLoading] = useState(true);

  // View receipt & Cancellation state
  const [selectedSaleToView, setSelectedSaleToView] = useState<Venta | null>(null);
  const [selectedSaleToCancel, setSelectedSaleToCancel] = useState<Venta | null>(null);
  const [cancelMotivo, setCancelMotivo] = useState("");
  const [cancelLoading, setCancelLoading] = useState(false);
  const [loadingTicket, setLoadingTicket] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const offset = (paginaActual - 1) * limite;
      const data = await salesApi.getResumenCaja({
        estado: estadoFilter || undefined,
        fechaDesde: fechaDesde ? `${fechaDesde}T00:00:00` : undefined,
        fechaHasta: fechaHasta ? `${fechaHasta}T23:59:59` : undefined,
        limite,
        offset,
      });

      setSales(data.ventas || []);
      setMetricas(data.metricas || initialMetricas);
      setPaginacion(data.paginacion || initialPaginacion);
    } catch (err: any) {
      notify(errorMessage(err, "No se pudo cargar el listado de ventas"));
      setSales([]);
    } finally {
      setLoading(false);
    }
  }, [paginaActual, limite, estadoFilter, fechaDesde, fechaHasta, notify]);

  useEffect(() => {
    void loadData();
  }, [loadData, refreshTrigger]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || (paginacion.totalPaginas > 0 && newPage > paginacion.totalPaginas)) return;
    setPaginaActual(newPage);
  };

  const handleOpenReceipt = async (s: Venta) => {
    // Si ya contiene detalles completos, abrir modal directamente
    if (s.detalles && s.detalles.length > 0) {
      setSelectedSaleToView(s);
      return;
    }
    // Si es una fila del listado ligero, consultar los ítems al endpoint detallado
    setLoadingTicket(true);
    try {
      const fullSale = await salesApi.getVentaById(s.id);
      setSelectedSaleToView(fullSale);
    } catch {
      // Fallback a la venta básica
      setSelectedSaleToView(s);
    } finally {
      setLoadingTicket(false);
    }
  };

  const handleConfirmCancelSale = async () => {
    if (!selectedSaleToCancel) return;
    if (cancelMotivo.trim().length < 30) {
      notify("El motivo de anulación debe tener al menos 30 letras.");
      return;
    }
    setCancelLoading(true);
    try {
      await salesApi.anularVenta(selectedSaleToCancel.id, cancelMotivo.trim());
      notify("Venta anulada y existencias reintegradas al inventario");
      setSelectedSaleToCancel(null);
      setCancelMotivo("");
      await loadData();
    } catch (err: any) {
      notify(errorMessage(err, "No se pudo anular la venta"));
    } finally {
      setCancelLoading(false);
    }
  };

  const query = search.toLowerCase();
  const filteredSales = sales.filter((s) =>
    `${s.numeroComprobante || ""} ${s.clienteNombre || ""}`.toLowerCase().includes(query)
  );

  return (
    <>
      <PageHeader
        title="Ventas y Punto de Venta"
        description="Gestión integral de ventas con deducción atómica de existencias y arqueo de caja en tiempo real."
        actions={
          <button className="primary" onClick={() => openForm("sale")}>
            <Plus size={18} /> Registrar Venta (POS)
          </button>
        }
      />

      {/* METRICAS DE ARQUEO DE CAJA DEL TURNO */}
      <div className="mini-stats" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
        <div style={{ borderLeft: "4px solid #16a34a" }}>
          <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <FileText size={14} color="#16a34a" /> Ventas Emitidas
          </span>
          <strong style={{ color: "#166534" }}>{metricas.totalVentasEmitidas}</strong>
          <small style={{ color: "#64748b" }}>Comprobantes válidos</small>
        </div>

        <div style={{ borderLeft: "4px solid #0284c7" }}>
          <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <DollarSign size={14} color="#0284c7" /> Facturado Neto
          </span>
          <strong style={{ color: "#0369a1" }}>{money(metricas.montoTotalFacturado)}</strong>
          <small style={{ color: "#64748b" }}>Sin ventas anuladas</small>
        </div>

        <div style={{ borderLeft: "4px solid #d97706" }}>
          <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <Wallet size={14} color="#d97706" /> Efectivo en Gaveta
          </span>
          <strong style={{ color: "#b45309" }}>{money(metricas.montoEfectivo)}</strong>
          <small style={{ color: "#64748b" }}>Caja física real</small>
        </div>

        <div style={{ borderLeft: "4px solid #7c3aed" }}>
          <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <CreditCard size={14} color="#7c3aed" /> Pagos Digitales
          </span>
          <strong style={{ color: "#6d28d9" }}>{money(metricas.montoTotalDigital)}</strong>
          <small style={{ color: "#64748b" }}>
            POS ({money(metricas.montoTarjetas)}) + Yape/Plin ({money(metricas.montoBilleteras)})
          </small>
        </div>

        {metricas.totalVentasAnuladas > 0 && (
          <div style={{ borderLeft: "4px solid #dc2626" }}>
            <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
              <RotateCcw size={14} color="#dc2626" /> Ventas Anuladas
            </span>
            <strong style={{ color: "#b91c1c" }}>{metricas.totalVentasAnuladas}</strong>
            <small style={{ color: "#dc2626" }}>Reversado: {money(metricas.montoTotalAnulado)}</small>
          </div>
        )}
      </div>

      {/* BARRA DE FILTROS Y BÚSQUEDA */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          marginBottom: 16,
        }}
      >
        <div style={{ flex: "1 1 300px" }}>
          <SearchToolbar value={search} onChange={setSearch} />
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, color: "#475569" }}>
            <span>Desde:</span>
            <input
              type="date"
              value={fechaDesde}
              onChange={(e) => {
                setFechaDesde(e.target.value);
                setPaginaActual(1);
              }}
              style={{ padding: "5px 8px", borderRadius: 6, border: "1px solid #cbd5e1", fontSize: 12 }}
            />
          </label>

          <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, color: "#475569" }}>
            <span>Hasta:</span>
            <input
              type="date"
              value={fechaHasta}
              onChange={(e) => {
                setFechaHasta(e.target.value);
                setPaginaActual(1);
              }}
              style={{ padding: "5px 8px", borderRadius: 6, border: "1px solid #cbd5e1", fontSize: 12 }}
            />
          </label>

          <select
            value={estadoFilter}
            onChange={(e) => {
              setEstadoFilter(e.target.value);
              setPaginaActual(1);
            }}
            style={{ padding: "6px 10px", borderRadius: 6, border: "1px solid #cbd5e1", fontSize: 12 }}
          >
            <option value="">Todos los Estados</option>
            <option value="EMITIDA">Emitidas</option>
            <option value="ANULADA">Anuladas</option>
          </select>

          <button
            type="button"
            className={fechaDesde === todayStr && fechaHasta === todayStr ? "primary" : "secondary"}
            onClick={() => {
              setFechaDesde(todayStr);
              setFechaHasta(todayStr);
              setPaginaActual(1);
            }}
            style={{ fontSize: 11, padding: "5px 10px", height: 32 }}
            title="Filtrar ventas del día de hoy"
          >
            Hoy
          </button>

          {(fechaDesde || fechaHasta || estadoFilter) && (
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setFechaDesde("");
                setFechaHasta("");
                setEstadoFilter("");
                setPaginaActual(1);
              }}
              style={{ fontSize: 11, padding: "5px 10px", height: 32 }}
              title="Mostrar todas las ventas históricas sin filtro de fecha"
            >
              Ver todas
            </button>
          )}
        </div>
      </div>

      {/* GRILLA POS CON CORRELATIVO CANÓNICO DE BASE DE DATOS */}
      <section className="panel">
        <Table headers={["#", "Comprobante", "Fecha / Hora", "Cajero / Sucursal", "Items", "Medios de Pago", "Total (S/)", "Estado", "Acciones"]}>
          {filteredSales.map((s) => {
            const saleTime = new Date(s.fecha).getTime();
            const hoursElapsed = (Date.now() - saleTime) / (1000 * 60 * 60);
            const isWithin24h = hoursElapsed <= 24;
            const canCancel = isWithin24h && s.estado !== "ANULADA";

            return (
              <tr key={s.id} style={{ opacity: s.estado === "ANULADA" ? 0.75 : 1 }}>
                {/* CORRELATIVO CONTINUO GENERADO POR EL PROCEDIMIENTO ALMACENADO */}
                <td style={{ fontWeight: 700, color: "#64748b", width: 45, textAlign: "center" }}>
                  #{s.filaNro ?? "-"}
                </td>

                <td>
                  <strong>{s.numeroComprobante}</strong>
                  <small>{s.tipoComprobante}</small>
                </td>

                <td>{date(s.fecha)}</td>

                <td>
                  <strong>{s.usuario?.nombre || "Cajero Demo"}</strong>
                  <small>{s.sucursal?.nombre || s.almacen?.nombre || "Punto de Venta"}</small>
                </td>

                <td>
                  <span className="badge gray">{s.totalUnidades ?? 0} unid.</span>
                </td>

                <td>
                  <span style={{ fontSize: 11, color: "#334155", fontWeight: 500 }}>
                    {s.metodosPagoResumen || "Efectivo"}
                  </span>
                </td>

                <td
                  className="quantity"
                  style={{
                    fontWeight: 700,
                    textDecoration: s.estado === "ANULADA" ? "line-through" : undefined,
                    color: s.estado === "ANULADA" ? "#94a3b8" : undefined,
                  }}
                >
                  {money(s.total)}
                </td>

                <td>
                  <Badge tone={s.estado === "ANULADA" ? "red" : "green"}>
                    {s.estado}
                  </Badge>
                </td>

                <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                  <div style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => handleOpenReceipt(s)}
                      disabled={loadingTicket}
                      style={{
                        padding: "5px 10px",
                        fontSize: 11,
                        height: 30,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                        fontWeight: 600,
                      }}
                      title="Ver e imprimir ticket de boleta / comprobante"
                    >
                      <Eye size={13} />
                      <span>Ver boleta</span>
                    </button>

                    {canCancel && (
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => {
                          setSelectedSaleToCancel(s);
                          setCancelMotivo("");
                        }}
                        style={{
                          padding: "5px 10px",
                          fontSize: 11,
                          height: 30,
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          color: "#b91c1c",
                          borderColor: "#fca5a5",
                          background: "#fef2f2",
                          fontWeight: 600,
                        }}
                        title={`Anular boleta (disponible hasta ${Math.max(0, Math.ceil(24 - hoursElapsed))}h restantes)`}
                      >
                        <RotateCcw size={13} />
                        <span>Anular ({Math.max(0, Math.ceil(24 - hoursElapsed))}h)</span>
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </Table>

        {!sales.length && !loading && <Empty text="No se encontraron ventas para los filtros seleccionados" />}

        {/* CONTROLES DE PAGINACIÓN COMPLETA */}
        {paginacion.totalRegistros > 0 && (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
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
              de <strong style={{ color: "#1e293b" }}>{paginacion.totalRegistros}</strong> ventas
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

      {/* MODAL VER DETALLE / BOLETA TÉRMICA */}
      {selectedSaleToView && (
        <Modal
          title={`Detalle de Comprobante: ${selectedSaleToView.numeroComprobante}`}
          size="normal"
          onClose={() => setSelectedSaleToView(null)}
        >
          <div style={{ padding: "4px 8px" }}>
            <ThermalReceipt sale={selectedSaleToView} />
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 14 }}>
              <button
                type="button"
                className="secondary"
                style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                onClick={() => window.print()}
              >
                <Printer size={15} /> Imprimir Comprobante
              </button>
              <button
                type="button"
                className="primary"
                onClick={() => setSelectedSaleToView(null)}
              >
                Cerrar
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL ANULAR VENTA */}
      {selectedSaleToCancel && (
        <Modal
          title={`Anular Venta: ${selectedSaleToCancel.numeroComprobante}`}
          onClose={() => {
            if (!cancelLoading) {
              setSelectedSaleToCancel(null);
              setCancelMotivo("");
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
                <strong>Confirmación de anulación de venta:</strong>
                <p style={{ margin: "4px 0 0" }}>
                  Esta acción anulará el comprobante <strong>{selectedSaleToCancel.numeroComprobante}</strong> y reintegrará automáticamente las existencias a los lotes y almacenes de despacho originales.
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
                <div>Comprobante: <strong>{selectedSaleToCancel.numeroComprobante}</strong> ({selectedSaleToCancel.tipoComprobante})</div>
                <div>Monto Total: <strong>S/ {selectedSaleToCancel.total.toFixed(2)}</strong></div>
                <div>Fecha de Emisión: <strong>{new Date(selectedSaleToCancel.fecha).toLocaleString()}</strong></div>
                <div>Usuario Responsable: <strong>{user?.nombre || user?.correo}</strong></div>
              </div>
            </div>

            <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: "#2b3f33" }}>
                Motivo / Justificación de la Anulación <span style={{ color: "#dc2626" }}>* (Mínimo 30 letras obligatorio)</span>
              </span>
              <textarea
                rows={4}
                value={cancelMotivo}
                onChange={(e) => setCancelMotivo(e.target.value)}
                placeholder="Ingresa la justificación formal (ej. Error en la cantidad de productos cobrados en caja, solicitado expresamente por el cliente en ventanilla)..."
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
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginTop: 6,
                fontSize: 11,
              }}
            >
              <span
                style={{
                  color: cancelMotivo.trim().length >= 30 ? "#166534" : "#b91c1c",
                  fontWeight: 600,
                }}
              >
                {cancelMotivo.trim().length >= 30
                  ? `✓ Justificación válida (${cancelMotivo.trim().length} caracteres)`
                  : `Faltan ${30 - cancelMotivo.trim().length} letras para cumplir el mínimo de 30`}
              </span>
              <span style={{ color: "#88988b" }}>{cancelMotivo.trim().length} / 30 letras</span>
            </div>

            <div
              className="form-actions"
              style={{
                marginTop: 22,
                display: "flex",
                justifyContent: "flex-end",
                gap: 10,
              }}
            >
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setSelectedSaleToCancel(null);
                  setCancelMotivo("");
                }}
                disabled={cancelLoading}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="primary"
                onClick={handleConfirmCancelSale}
                disabled={cancelMotivo.trim().length < 30 || cancelLoading}
                style={{
                  background: "#dc2626",
                  borderColor: "#b91c1c",
                }}
              >
                {cancelLoading ? "Anulando..." : "Confirmar Anulación de Venta"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
