import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Package,
  RefreshCw,
  ShoppingCart,
  Truck,
} from "lucide-react";
import { analyticsApi, organizationApi } from "../../api/services";
import type { Almacen, PaginacionPoliticas, ReplenishmentPolicy } from "../../api/types";
import { Badge, Empty, Table } from "../../components/UI";
import { PlanificarOrdenCompraModal, type PlanificarOrdenItem } from "../../components/PlanificarOrdenCompraModal";
import { downloadCSV, money } from "../../utils/format";
import { errorMessage, PageHeader, SearchToolbar, type WorkspacePageProps } from "./shared";

const initialPaginacion: PaginacionPoliticas = {
  totalRegistros: 0,
  totalPaginas: 1,
  paginaActual: 1,
  limite: 10,
  tieneMas: false,
};

export function ReabastecimientoPage({ openForm, notify, refreshTrigger }: WorkspacePageProps) {
  const [policies, setPolicies] = useState<ReplenishmentPolicy[]>([]);
  const [warehouses, setWarehouses] = useState<Almacen[]>([]);
  const [planificarItem, setPlanificarItem] = useState<PlanificarOrdenItem | null>(null);

  // Filtros y paginación server-side
  const [search, setSearch] = useState("");
  const [warehouse, setWarehouse] = useState("Todos");
  const [estadoFilter, setEstadoFilter] = useState("TODOS");
  const [ordenarPor, setOrdenarPor] = useState("URGENCIA_DESC");
  const [limite, setLimite] = useState<number>(10);
  const [paginaActual, setPaginaActual] = useState<number>(1);
  const [paginacion, setPaginacion] = useState<PaginacionPoliticas>(initialPaginacion);

  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  // Cargar lista de almacenes disponibles
  useEffect(() => {
    organizationApi
      .getAlmacenes()
      .then((loaded) => setWarehouses(loaded))
      .catch(() => setWarehouses([]));
  }, [refreshTrigger]);

  // Cargar políticas paginadas vía Stored Procedure
  const fetchPolicies = useCallback(async () => {
    setLoading(true);
    try {
      const res = await analyticsApi.getReplenishmentPoliciesPaginadas({
        page: paginaActual,
        limit: limite,
        almacenId: warehouse !== "Todos" ? warehouse : undefined,
        estado: estadoFilter !== "TODOS" ? estadoFilter : undefined,
        search: search.trim() || undefined,
        ordenarPor,
      });
      setPolicies(res.data);
      setPaginacion(res.paginacion);
    } catch {
      notify("Error al consultar las políticas de reposición ROP");
      setPolicies([]);
      setPaginacion(initialPaginacion);
    } finally {
      setLoading(false);
    }
  }, [paginaActual, limite, warehouse, estadoFilter, search, ordenarPor, notify]);

  useEffect(() => {
    void fetchPolicies();
  }, [fetchPolicies, refreshTrigger]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || (paginacion.totalPaginas > 0 && newPage > paginacion.totalPaginas)) return;
    setPaginaActual(newPage);
  };

  // Recálculo masivo de políticas con el procedimiento analítico
  const handleUpdateCalculations = async () => {
    try {
      setUpdating(true);
      const result = await analyticsApi.updateCalculations(30, 14);
      notify(
        `Cálculos actualizados: ${result.updatedClassifications} clasificaciones y ${result.updatedPolicies} políticas de reposición.`,
      );
      setPaginaActual(1);
      await fetchPolicies();
    } catch (error) {
      notify(errorMessage(error, "No se pudieron actualizar los cálculos"));
    } finally {
      setUpdating(false);
    }
  };

  // Exportar reporte completo de reabastecimiento en CSV
  const exportPolicies = async () => {
    try {
      const allPolicies = await analyticsApi.getReplenishmentPolicies({
        almacenId: warehouse !== "Todos" ? warehouse : undefined,
        estado: estadoFilter !== "TODOS" ? estadoFilter : undefined,
        search: search.trim() || undefined,
        ordenarPor,
      });

      if (!allPolicies.length) {
        notify("No hay datos para exportar con los filtros seleccionados");
        return;
      }

      downloadCSV(`reabastecimiento_rop_${new Date().toISOString().slice(0, 10)}`, [
        [
          "#",
          "Producto",
          "SKU",
          "Código Barras",
          "Categoría",
          "Almacén",
          "Stock Actual",
          "Stock Reservado",
          "Stock Disponible",
          "Stock Seguridad",
          "Punto Reorden (ROP)",
          "Stock Máximo",
          "Estado Reposición",
          "Cantidad Sugerida",
          "Inversión Estimada",
          "Proveedor Sugerido",
          "Lead Time (días)",
          "Costo Unitario",
        ],
        ...allPolicies.map((p) => [
          p.filaNro ?? "",
          p.productoNombre || p.product?.name || "",
          p.productoSku || p.product?.sku || "",
          p.productoCodigoBarras || "",
          p.categoriaNombre || "",
          p.almacenNombre || p.warehouse?.name || "",
          p.stockActual ?? 0,
          p.stockReservado ?? 0,
          p.stockDisponible ?? 0,
          p.stockSeguridad ?? p.safetyStock,
          p.puntoReorden ?? p.reorderPoint,
          p.stockMaximo ?? p.maximumStock,
          p.estadoReposicion || "",
          p.cantidadSugerida ?? 0,
          p.inversionEstimada ?? 0,
          p.proveedorSugeridoNombre || "Sin proveedor",
          p.proveedorLeadTimeDias ?? "",
          p.costoPromedio ?? 0,
        ]),
      ]);
      notify("Reporte de reabastecimiento exportado en CSV con éxito");
    } catch {
      notify("Error al generar la exportación de políticas");
    }
  };

  return (
    <>
      <PageHeader
        title="Reabastecimiento"
        description="Puntos de reorden (ROP), stock de seguridad dinámico y sugerencias de compra para evitar quiebres de inventario."
        actions={
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button
              type="button"
              className="secondary"
              onClick={exportPolicies}
              title="Descargar reporte completo en formato CSV"
              style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
            >
              <Download size={16} />
              Exportar CSV
            </button>
            <button
              type="button"
              className="primary"
              onClick={() => void handleUpdateCalculations()}
              disabled={updating}
              style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
            >
              <RefreshCw size={16} className={updating ? "spin" : ""} />
              {updating ? "Actualizando cálculos..." : "Actualizar cálculos"}
            </button>
          </div>
        }
      />

      {/* BARRA DE BÚSQUEDA Y FILTROS */}
      <SearchToolbar
        value={search}
        onChange={(val) => {
          setSearch(val);
          setPaginaActual(1);
        }}
      >
        {/* FILTRO POR ALMACÉN */}
        <select
          aria-label="Filtrar por almacén"
          value={warehouse}
          onChange={(event) => {
            setWarehouse(event.target.value);
            setPaginaActual(1);
          }}
          style={{ minWidth: 170 }}
        >
          <option value="Todos">Todos los almacenes</option>
          {warehouses.map((item) => (
            <option key={item.id} value={item.id}>
              {item.nombre}
            </option>
          ))}
        </select>

        {/* FILTRO POR ESTADO DE REPOSICIÓN */}
        <select
          aria-label="Filtrar por estado de reposición"
          value={estadoFilter}
          onChange={(event) => {
            setEstadoFilter(event.target.value);
            setPaginaActual(1);
          }}
          style={{ minWidth: 160 }}
        >
          <option value="TODOS">Todos los estados</option>
          <option value="SIN_STOCK">Sin Stock (Crítico)</option>
          <option value="REPONER">Requiere Reposición</option>
          <option value="OPTIMO">Nivel Óptimo</option>
          <option value="SOBRESTOCK">Sobrestock</option>
        </select>

        {/* ORDENAMIENTO */}
        <select
          aria-label="Criterio de ordenamiento"
          value={ordenarPor}
          onChange={(event) => {
            setOrdenarPor(event.target.value);
            setPaginaActual(1);
          }}
          style={{ minWidth: 180 }}
        >
          <option value="URGENCIA_DESC">Mayor Urgencia primero</option>
          <option value="STOCK_ASC">Menor Stock disponible</option>
          <option value="STOCK_DESC">Mayor Stock disponible</option>
          <option value="PRODUCTO_ASC">Producto (A-Z)</option>
          <option value="SUGERIDO_DESC">Mayor Cantidad sugerida</option>
          <option value="ALMACEN_ASC">Almacén (A-Z)</option>
        </select>
      </SearchToolbar>

      {/* BANNER INFORMATIVO */}
      <div className="info-banner">
        <ShoppingCart size={24} />
        <div>
          <strong>Control Automático de Reabastecimiento (ROP & Stock de Seguridad)</strong>
          <p>
            Compara en tiempo real las existencias físicas con el punto de reorden y el stock de
            seguridad según el tiempo de entrega del proveedor y la demanda histórica.
          </p>
        </div>
      </div>

      {/* TABLA DE POLÍTICAS DE REPOSICIÓN */}
      <section className="panel">
        <Table
          headers={[
            "#",
            "Producto",
            "Almacén",
            "Disponible",
            "Seguridad",
            "Pto. Reorden",
            "Stock Máx.",
            "Sugerido",
            "Proveedor Óptimo",
            "Estado",
            "Acción",
          ]}
        >
          {policies.map((policy, index) => {
            const rowNumber =
              policy.filaNro ??
              (paginacion.paginaActual - 1) * paginacion.limite + (index + 1);

            const disp = policy.stockDisponible ?? 0;
            const rop = policy.puntoReorden ?? policy.reorderPoint ?? 0;
            const ss = policy.stockSeguridad ?? policy.safetyStock ?? 0;
            const max = policy.stockMaximo ?? policy.maximumStock ?? 0;

            const estado = policy.estadoReposicion || (disp <= 0 ? "SIN_STOCK" : disp <= rop ? "REPONER" : "OPTIMO");
            const isSinStock = estado === "SIN_STOCK";
            const isReponer = estado === "REPONER";
            const isSobrestock = estado === "SOBRESTOCK";

            const badgeTone = isSinStock
              ? "red"
              : isReponer
                ? "amber"
                : isSobrestock
                  ? "gray"
                  : "green";

            const badgeText = isSinStock
              ? "Sin Stock"
              : isReponer
                ? "Reponer"
                : isSobrestock
                  ? "Sobrestock"
                  : "Óptimo";

            const productName = policy.productoNombre || policy.product?.name || "Producto";
            const productSku = policy.productoSku || policy.product?.sku || "";
            const warehouseName = policy.almacenNombre || policy.warehouse?.name || "Almacén";

            const qtySugerida = policy.cantidadSugerida ?? (isSinStock || isReponer ? Math.max(0, (max || rop * 2) - disp) : 0);

            return (
              <tr key={policy.id}>
                <td style={{ color: "#94a3b8", fontSize: 12, width: 40 }}>{rowNumber}</td>
                <td>
                  <strong>{productName}</strong>
                  <div style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 2 }}>
                    {productSku && <small style={{ color: "#64748b" }}>SKU: {productSku}</small>}
                    {policy.categoriaNombre && (
                      <span
                        style={{
                          fontSize: 10,
                          padding: "1px 5px",
                          borderRadius: 4,
                          background: "#f1f5f9",
                          color: "#475569",
                        }}
                      >
                        {policy.categoriaNombre}
                      </span>
                    )}
                  </div>
                </td>
                <td>
                  <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                    <Package size={14} style={{ color: "#64748b" }} />
                    <span style={{ fontWeight: 500, fontSize: 13 }}>{warehouseName}</span>
                  </div>
                  {policy.sucursalNombre && (
                    <small style={{ color: "#94a3b8", display: "block", fontSize: 11 }}>
                      {policy.sucursalNombre}
                    </small>
                  )}
                </td>
                <td className="quantity">
                  <strong style={{ fontSize: 14, color: isSinStock ? "#ef4444" : isReponer ? "#d97706" : "#0f172a" }}>
                    {disp}
                  </strong>
                  <span style={{ fontSize: 11, color: "#64748b", marginLeft: 4 }}>
                    {policy.unidadMedidaSimbolo || "UND"}
                  </span>
                  {policy.stockReservado ? (
                    <small style={{ display: "block", color: "#f59e0b", fontSize: 11 }}>
                      (Res: {policy.stockReservado})
                    </small>
                  ) : null}
                </td>
                <td>
                  <span style={{ fontWeight: 500 }}>{ss}</span>
                </td>
                <td>
                  <span style={{ fontWeight: 600, color: isReponer || isSinStock ? "#d97706" : "#334155" }}>
                    {rop}
                  </span>
                </td>
                <td>{max > 0 ? max : "—"}</td>
                <td>
                  {qtySugerida > 0 ? (
                    <div>
                      <strong style={{ color: "#2563eb", fontSize: 13 }}>+{qtySugerida}</strong>
                      {policy.inversionEstimada ? (
                        <small style={{ display: "block", color: "#64748b", fontSize: 11 }}>
                          Est: {money(policy.inversionEstimada)}
                        </small>
                      ) : null}
                    </div>
                  ) : (
                    <span style={{ color: "#94a3b8" }}>—</span>
                  )}
                </td>
                <td>
                  {policy.proveedorSugeridoNombre ? (
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <Truck size={13} style={{ color: "#64748b" }} />
                        <span style={{ fontSize: 12, fontWeight: 500 }}>
                          {policy.proveedorSugeridoNombre}
                        </span>
                      </div>
                      {policy.proveedorLeadTimeDias && (
                        <small style={{ color: "#64748b", fontSize: 11 }}>
                          Entrega: ~{policy.proveedorLeadTimeDias} días
                        </small>
                      )}
                    </div>
                  ) : (
                    <small style={{ color: "#94a3b8" }}>Sin asignar</small>
                  )}
                </td>
                <td>
                  <Badge tone={badgeTone}>{badgeText}</Badge>
                </td>
                <td>
                  {(isSinStock || isReponer) && (() => {
                    const matchedWarehouse = warehouses.find((w) => w.id === policy.almacenId || w.nombre === warehouseName);
                    const isSecondaryWarehouse = matchedWarehouse && ['PULMON', 'EXPOSICION', 'VENTA_MOSTRADOR'].includes(matchedWarehouse.tipo);

                    if (isSecondaryWarehouse) {
                      return (
                        <button
                          type="button"
                          className="secondary"
                          onClick={() => openForm("movement", null, "TRASLADO_INTERNO")}
                          title={`Solicitar reposición por traslado interno hacia ${warehouseName}`}
                          style={{
                            padding: "4px 9px",
                            fontSize: 11,
                            fontWeight: 600,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            backgroundColor: "#f0fdf4",
                            color: "#166534",
                            borderColor: "#bbf7d0",
                            borderRadius: 6,
                            cursor: "pointer",
                          }}
                        >
                          <Truck size={12} />
                          Trasladar
                        </button>
                      );
                    }

                    return (
                      <button
                        type="button"
                        className="primary"
                        onClick={() => {
                          setPlanificarItem({
                            productoId: policy.productoId || policy.product?.id || '',
                            productoNombre: productName,
                            productoSku: productSku,
                            unidadMedida: policy.unidadMedidaSimbolo || 'UND',
                            cantidadSugerida: qtySugerida > 0 ? qtySugerida : 10,
                            costoUnitarioEstimado: policy.proveedorCostoCompra ?? policy.costoPromedio,
                            proveedorId: policy.proveedorSugeridoId,
                            proveedorNombre: policy.proveedorSugeridoNombre,
                            origen: 'SISTEMA_ROP',
                            motivo: `Reposición ROP (Punto Reorden: ${rop}, Stock actual: ${disp})`,
                          });
                        }}
                        title="Planificar en la orden de compra pendiente consolidada"
                        style={{
                          padding: "4px 9px",
                          fontSize: 11,
                          fontWeight: 600,
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          borderRadius: 6,
                          cursor: "pointer",
                        }}
                      >
                        <FileText size={12} />
                        Planificar Compra
                      </button>
                    );
                  })()}
                </td>
              </tr>
            );
          })}
        </Table>

        {!policies.length && !loading && (
          <Empty text="No se encontraron políticas de reposición con los filtros seleccionados" />
        )}

        {/* PIE DE PAGINACIÓN COMPLETA */}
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
                {Math.min(
                  paginacion.paginaActual * paginacion.limite,
                  paginacion.totalRegistros,
                )}
              </strong>{" "}
              de{" "}
              <strong style={{ color: "#1e293b" }}>{paginacion.totalRegistros}</strong>{" "}
              políticas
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
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                    padding: "4px 10px",
                    fontSize: 12,
                    opacity: paginacion.paginaActual <= 1 ? 0.5 : 1,
                    cursor: paginacion.paginaActual <= 1 ? "not-allowed" : "pointer",
                  }}
                >
                  <ChevronLeft size={14} />
                  Anterior
                </button>

                {/* BOTONES NUMÉRICOS DE PÁGINA */}
                {Array.from({ length: paginacion.totalPaginas }, (_, i) => i + 1)
                  .filter((p) => {
                    return (
                      p === 1 ||
                      p === paginacion.totalPaginas ||
                      Math.abs(p - paginacion.paginaActual) <= 1
                    );
                  })
                  .map((p, idx, arr) => {
                    const prev = arr[idx - 1];
                    const showEllipsis = prev && p - prev > 1;

                    return (
                      <span key={p} style={{ display: "inline-flex", alignItems: "center" }}>
                        {showEllipsis && <span style={{ padding: "0 4px" }}>...</span>}
                        <button
                          type="button"
                          onClick={() => handlePageChange(p)}
                          style={{
                            padding: "4px 9px",
                            borderRadius: 6,
                            fontSize: 12,
                            fontWeight: p === paginacion.paginaActual ? 700 : 500,
                            background: p === paginacion.paginaActual ? "#2563eb" : "#f1f5f9",
                            color: p === paginacion.paginaActual ? "#fff" : "#334155",
                            border: "none",
                            cursor: "pointer",
                          }}
                        >
                          {p}
                        </button>
                      </span>
                    );
                  })}

                <button
                  type="button"
                  className="secondary"
                  onClick={() => handlePageChange(paginacion.paginaActual + 1)}
                  disabled={paginacion.paginaActual >= paginacion.totalPaginas || loading}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                    padding: "4px 10px",
                    fontSize: 12,
                    opacity: paginacion.paginaActual >= paginacion.totalPaginas ? 0.5 : 1,
                    cursor:
                      paginacion.paginaActual >= paginacion.totalPaginas
                        ? "not-allowed"
                        : "pointer",
                  }}
                >
                  Siguiente
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Modal Dedicado para Planificación de Orden de Compra */}
      {planificarItem && (
        <PlanificarOrdenCompraModal
          item={planificarItem}
          onClose={() => setPlanificarItem(null)}
          onSuccess={() => {
            fetchPolicies();
          }}
          notify={notify}
        />
      )}
    </>
  );
}
