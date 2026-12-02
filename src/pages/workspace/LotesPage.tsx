import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Package,
  ShieldAlert,
} from "lucide-react";
import { catalogApi, organizationApi } from "../../api/services";
import type { Almacen, Lote, PaginacionLotes } from "../../api/types";
import { Badge, Empty, Table } from "../../components/UI";
import { date, daysLeft, downloadCSV, money } from "../../utils/format";
import { PageHeader, SearchToolbar, type WorkspacePageProps } from "./shared";

const initialPaginacion: PaginacionLotes = {
  totalRegistros: 0,
  totalPaginas: 1,
  paginaActual: 1,
  limite: 10,
  tieneMas: false,
};

export function LotesPage({ notify, refreshTrigger }: WorkspacePageProps) {
  const [lots, setLots] = useState<Lote[]>([]);
  const [warehouses, setWarehouses] = useState<Almacen[]>([]);

  // Filtros y paginación server-side
  const [search, setSearch] = useState("");
  const [warehouse, setWarehouse] = useState("Todos");
  const [estadoFilter, setEstadoFilter] = useState("TODOS");
  const [ordenarPor, setOrdenarPor] = useState("FEFO_ASC");
  const [limite, setLimite] = useState<number>(10);
  const [paginaActual, setPaginaActual] = useState<number>(1);
  const [paginacion, setPaginacion] = useState<PaginacionLotes>(initialPaginacion);
  const [loading, setLoading] = useState(true);

  // Cargar almacenes al iniciar o al refrescar
  useEffect(() => {
    organizationApi
      .getAlmacenes()
      .then((loadedWarehouses) => setWarehouses(loadedWarehouses))
      .catch(() => setWarehouses([]));
  }, [refreshTrigger]);

  // Cargar lotes paginados vía Stored Procedure
  const fetchLots = useCallback(async () => {
    setLoading(true);
    try {
      const res = await catalogApi.getLotesPaginados({
        page: paginaActual,
        limit: limite,
        almacenId: warehouse !== "Todos" ? warehouse : undefined,
        estado: estadoFilter !== "TODOS" ? estadoFilter : undefined,
        search: search.trim() || undefined,
        ordenarPor,
      });
      setLots(res.data);
      setPaginacion(res.paginacion);
    } catch {
      notify("Error al consultar el listado de lotes y vencimientos");
      setLots([]);
      setPaginacion(initialPaginacion);
    } finally {
      setLoading(false);
    }
  }, [paginaActual, limite, warehouse, estadoFilter, search, ordenarPor, notify]);

  useEffect(() => {
    fetchLots();
  }, [fetchLots, refreshTrigger]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || (paginacion.totalPaginas > 0 && newPage > paginacion.totalPaginas)) return;
    setPaginaActual(newPage);
  };

  const exportLots = async () => {
    try {
      const allLots = await catalogApi.getLotes({
        almacenId: warehouse !== "Todos" ? warehouse : undefined,
        estado: estadoFilter !== "TODOS" ? estadoFilter : undefined,
        search: search.trim() || undefined,
        ordenarPor,
      });

      if (!allLots.length) {
        notify("No hay lotes para exportar con los filtros seleccionados");
        return;
      }

      downloadCSV(
        `lotes_fefo_${new Date().toISOString().slice(0, 10)}`,
        [
          [
            "#",
            "Producto",
            "SKU",
            "Código Barras",
            "Categoría",
            "N° de Lote",
            "Fecha Fabricación",
            "Fecha Vencimiento",
            "Días Restantes",
            "Almacén",
            "Cantidad Disponible",
            "Cantidad Actual",
            "Cantidad Reservada",
            "Costo Unitario",
            "Precio Venta",
            "Estado",
          ],
          ...allLots.map((item) => {
            const left =
              item.diasRestantes !== null && item.diasRestantes !== undefined
                ? item.diasRestantes
                : daysLeft(item.fechaVencimiento);
            return [
              item.filaNro ?? "",
              item.productoNombre || item.producto?.nombre || "",
              item.productoSku || item.producto?.sku || "",
              item.productoCodigoBarras || "",
              item.categoriaNombre || "",
              item.numeroLote,
              item.fechaFabricacion || "",
              item.fechaVencimiento,
              left,
              item.almacenResumenNombre || item.almacen?.nombre || "Múltiples",
              item.cantidadDisponible,
              item.cantidadActual ?? item.cantidadDisponible,
              item.cantidadReservada ?? 0,
              item.costoUnitario,
              item.precioVenta ?? 0,
              item.estadoCalculado || item.estado,
            ];
          }),
        ],
      );
      notify("Exportación de lotes completada con éxito");
    } catch {
      notify("Error al generar la exportación de lotes");
    }
  };

  return (
    <>
      <PageHeader
        title="Lotes y vencimientos"
        description="Trazabilidad FEFO (First-Expired, First-Out), control de vidas útiles y prevención de mermas."
        actions={
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button
              type="button"
              className="secondary"
              onClick={exportLots}
              title="Descargar reporte completo en formato CSV"
              style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
            >
              <Download size={16} />
              Exportar CSV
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

        {/* FILTRO POR ESTADO */}
        <select
          aria-label="Filtrar por estado"
          value={estadoFilter}
          onChange={(event) => {
            setEstadoFilter(event.target.value);
            setPaginaActual(1);
          }}
          style={{ minWidth: 160 }}
        >
          <option value="TODOS">Todos los estados</option>
          <option value="DISPONIBLE">Vigente / Disponible</option>
          <option value="POR_VENCER">Próximo a Vencer</option>
          <option value="VENCIDO">Vencido</option>
          <option value="CUARENTENA">En Cuarentena</option>
          <option value="AGOTADO">Agotado</option>
        </select>

        {/* ORDENAMIENTO */}
        <select
          aria-label="Ordenar listado"
          value={ordenarPor}
          onChange={(event) => {
            setOrdenarPor(event.target.value);
            setPaginaActual(1);
          }}
          style={{ minWidth: 180 }}
        >
          <option value="FEFO_ASC">FEFO: Próximos a vencer</option>
          <option value="FEFO_DESC">Vencimiento más lejano</option>
          <option value="LOTE_ASC">Código de Lote (A-Z)</option>
          <option value="PRODUCTO_ASC">Producto (A-Z)</option>
          <option value="CANTIDAD_DESC">Mayor existencia</option>
          <option value="CANTIDAD_ASC">Menor existencia</option>
        </select>
      </SearchToolbar>

      {/* BANNER INFORMATIVO FEFO */}
      <div className="info-banner">
        <Clock size={24} />
        <div>
          <strong>Trazabilidad FEFO: First-Expired, First-Out</strong>
          <p>
            Los lotes se priorizan automáticamente por fecha de vencimiento más próxima para despachos y
            ventas. Los lotes vencidos quedan automáticamente bloqueados para su comercialización y deben aislarse.
          </p>
        </div>
      </div>

      {/* TABLA PRINCIPAL DE LOTES */}
      <section className="panel">
        <Table
          headers={[
            "#",
            "Producto",
            "N° de Lote",
            "Almacén / Ubicación",
            "Vencimiento",
            "Días Restantes",
            "Disponible",
            "Costo Unit.",
            "Estado",
          ]}
        >
          {lots.map((item, index) => {
            const rowNumber =
              item.filaNro ?? (paginacion.paginaActual - 1) * paginacion.limite + (index + 1);
            const left =
              item.diasRestantes !== null && item.diasRestantes !== undefined
                ? item.diasRestantes
                : daysLeft(item.fechaVencimiento);
            const isExpired =
              item.estadoCalculado === "VENCIDO" || item.estado === "VENCIDO" || left < 0;
            const isSoon =
              item.estadoCalculado === "POR_VENCER" ||
              item.estado === "POR_VENCER" ||
              (left >= 0 && left <= 30);
            const isCuarentena =
              item.estadoCalculado === "CUARENTENA" || item.estado === "CUARENTENA";
            const isAgotado =
              item.estadoCalculado === "AGOTADO" ||
              item.estado === "AGOTADO" ||
              item.cantidadDisponible <= 0;

            const badgeTone = isExpired
              ? "red"
              : isCuarentena
                ? "red"
                : isSoon
                  ? "amber"
                  : isAgotado
                    ? "gray"
                    : "green";

            const badgeText = isExpired
              ? "Vencido"
              : isCuarentena
                ? "Cuarentena"
                : isSoon
                  ? "Por Vencer"
                  : isAgotado
                    ? "Agotado"
                    : "Vigente";

            const productName = item.productoNombre || item.producto?.nombre || "Producto";
            const productSku = item.productoSku || item.producto?.sku || "";

            return (
              <tr key={item.id}>
                <td style={{ color: "#94a3b8", fontSize: 12, width: 40 }}>{rowNumber}</td>
                <td>
                  <strong>{productName}</strong>
                  <div style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 2 }}>
                    {productSku && <small style={{ color: "#64748b" }}>SKU: {productSku}</small>}
                    {item.categoriaNombre && (
                      <span
                        style={{
                          fontSize: 10,
                          padding: "1px 5px",
                          borderRadius: 4,
                          background: "#f1f5f9",
                          color: "#475569",
                        }}
                      >
                        {item.categoriaNombre}
                      </span>
                    )}
                  </div>
                </td>
                <td className="mono">
                  <span style={{ fontWeight: 600 }}>{item.numeroLote}</span>
                  {item.fechaFabricacion && (
                    <small style={{ display: "block", color: "#94a3b8", fontSize: 11 }}>
                      Fab: {date(item.fechaFabricacion)}
                    </small>
                  )}
                </td>
                <td>
                  <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                    <Package size={14} style={{ color: "#64748b" }} />
                    <span style={{ fontWeight: 500, fontSize: 13 }}>
                      {item.almacenesDetalle && item.almacenesDetalle.length > 1
                        ? "Múltiples almacenes"
                        : item.almacenResumenNombre?.toLowerCase().includes("ltiples")
                          ? "Múltiples almacenes"
                          : (item.almacenResumenNombre || item.almacen?.nombre || "Sin existencias")}
                    </span>
                  </div>
                  {item.almacenesDetalle && item.almacenesDetalle.length > 1 && (
                    <small
                      style={{ color: "#3b82f6", display: "block", marginTop: 2, fontSize: 11 }}
                      title={item.almacenesDetalle
                        .map((ad) => `${ad.almacen_nombre}: ${ad.cantidad_disponible}`)
                        .join(" | ")}
                    >
                      {item.almacenesDetalle.length} almacenes vinculados
                    </small>
                  )}
                </td>
                <td>
                  <span style={{ fontWeight: 500 }}>{date(item.fechaVencimiento)}</span>
                </td>
                <td>
                  {isExpired ? (
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                        color: "#ef4444",
                        fontWeight: 600,
                        fontSize: 12,
                      }}
                    >
                      <ShieldAlert size={14} />
                      Venció hace {Math.abs(left)} d
                    </span>
                  ) : isSoon ? (
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                        color: "#d97706",
                        fontWeight: 600,
                        fontSize: 12,
                      }}
                    >
                      <AlertTriangle size={14} />
                      Vence en {left} d
                    </span>
                  ) : (
                    <span style={{ color: "#10b981", fontSize: 12 }}>{left} días restantes</span>
                  )}
                </td>
                <td className="quantity">
                  <strong style={{ fontSize: 14 }}>{item.cantidadDisponible}</strong>
                  {item.unidadMedidaSimbolo && (
                    <span style={{ fontSize: 11, color: "#64748b", marginLeft: 4 }}>
                      {item.unidadMedidaSimbolo}
                    </span>
                  )}
                  {item.cantidadReservada ? (
                    <small style={{ display: "block", color: "#f59e0b", fontSize: 11 }}>
                      (Res: {item.cantidadReservada})
                    </small>
                  ) : null}
                </td>
                <td>{money(item.costoUnitario)}</td>
                <td>
                  <Badge tone={badgeTone}>{badgeText}</Badge>
                </td>
              </tr>
            );
          })}
        </Table>

        {!lots.length && !loading && (
          <Empty text="No se encontraron lotes con los filtros seleccionados" />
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
                {Math.min(paginacion.paginaActual * paginacion.limite, paginacion.totalRegistros)}
              </strong>{" "}
              de <strong style={{ color: "#1e293b" }}>{paginacion.totalRegistros}</strong> lotes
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
    </>
  );
}
