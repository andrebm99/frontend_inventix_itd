import { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Download,
  Package,
  Percent,
  RefreshCw,
  TrendingUp,
} from "lucide-react";
import { analyticsApi, catalogApi } from "../../api/services";
import type {
  AbcClassification,
  Categoria,
  MetricasAbc,
  PaginacionAbc,
} from "../../api/types";
import { Badge, Empty, Table } from "../../components/UI";
import { date, downloadCSV, money } from "../../utils/format";
import { errorMessage, PageHeader, SearchToolbar, type WorkspacePageProps } from "./shared";

const initialPaginacion: PaginacionAbc = {
  totalRegistros: 0,
  totalPaginas: 1,
  paginaActual: 1,
  limite: 10,
  tieneMas: false,
};

const initialMetricas: MetricasAbc = {
  granTotalConsumo: 0,
  totalClaseA: 0,
  totalClaseB: 0,
  totalClaseC: 0,
};

export function ClasificacionAbcPage({ notify, refreshTrigger }: WorkspacePageProps) {
  const [items, setItems] = useState<AbcClassification[]>([]);
  const [categories, setCategories] = useState<Categoria[]>([]);
  const [metricas, setMetricas] = useState<MetricasAbc>(initialMetricas);

  // Filtros y paginación
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("Todos");
  const [claseFilter, setClaseFilter] = useState("TODOS");
  const [ordenarPor, setOrdenarPor] = useState("VALOR_DESC");
  const [limite, setLimite] = useState<number>(10);
  const [paginaActual, setPaginaActual] = useState<number>(1);
  const [paginacion, setPaginacion] = useState<PaginacionAbc>(initialPaginacion);

  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  // Cargar categorías al inicio o al refrescar
  useEffect(() => {
    catalogApi
      .getCategorias()
      .then((cats) => setCategories(cats))
      .catch(() => setCategories([]));
  }, [refreshTrigger]);

  // Cargar clasificación ABC paginada vía Stored Procedure
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await analyticsApi.getAbcClassificationPaginada({
        page: paginaActual,
        limit: limite,
        clase: claseFilter !== "TODOS" ? claseFilter : undefined,
        categoriaId: categoryFilter !== "Todos" ? categoryFilter : undefined,
        search: search.trim() || undefined,
        ordenarPor,
      });
      setItems(res.data);
      setMetricas(res.metricas);
      setPaginacion(res.paginacion);
    } catch {
      notify("Error al consultar el análisis ABC de inventario");
      setItems([]);
      setPaginacion(initialPaginacion);
    } finally {
      setLoading(false);
    }
  }, [paginaActual, limite, claseFilter, categoryFilter, search, ordenarPor, notify]);

  useEffect(() => {
    void loadData();
  }, [loadData, refreshTrigger]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || (paginacion.totalPaginas > 0 && newPage > paginacion.totalPaginas)) return;
    setPaginaActual(newPage);
  };

  const handleUpdate = async () => {
    try {
      setUpdating(true);
      const result = await analyticsApi.updateCalculations(30, 14);
      notify(
        `Cálculos actualizados: ${result.updatedClassifications} clasificaciones y ${result.updatedPolicies} políticas de reposición.`,
      );
      setPaginaActual(1);
      await loadData();
    } catch (error) {
      notify(errorMessage(error, "No se pudieron actualizar los cálculos"));
    } finally {
      setUpdating(false);
    }
  };

  const exportABC = async () => {
    try {
      const allItems = await analyticsApi.getAbcClassification({
        clase: claseFilter !== "TODOS" ? claseFilter : undefined,
        categoriaId: categoryFilter !== "Todos" ? categoryFilter : undefined,
        search: search.trim() || undefined,
        ordenarPor,
      });

      if (!allItems.length) {
        notify("No hay registros para exportar con los filtros seleccionados");
        return;
      }

      downloadCSV(`clasificacion_abc_${new Date().toISOString().slice(0, 10)}`, [
        [
          "#",
          "Producto",
          "SKU",
          "Código Barras",
          "Categoría",
          "Stock Disponible",
          "Clase ABC",
          "Valor Consumo (PEN)",
          "% Participación",
          "% Acumulado (Curva Pareto)",
          "Período Inicio",
          "Período Fin",
        ],
        ...allItems.map((item) => [
          item.filaNro ?? "",
          item.productoNombre || item.product?.name || "",
          item.productoSku || item.product?.sku || "",
          item.productoCodigoBarras || "",
          item.categoriaNombre || "",
          item.stockDisponible ?? 0,
          item.classification,
          item.consumptionValue,
          `${item.participationPercentage.toFixed(2)}%`,
          `${(item.porcentajeAcumulado ?? item.participationPercentage).toFixed(2)}%`,
          item.periodStart || item.periodoInicio || "",
          item.periodEnd || item.periodoFin || "",
        ]),
      ]);
      notify("Exportación de Clasificación ABC completada con éxito");
    } catch {
      notify("Error al generar la exportación del reporte ABC");
    }
  };

  const totalProds =
    metricas.totalClaseA + metricas.totalClaseB + metricas.totalClaseC || paginacion.totalRegistros || 1;

  return (
    <>
      <PageHeader
        title="Clasificación ABC"
        description="Priorización del catálogo mediante el principio de Pareto (80/20) según el valor de rotación y ventas."
        actions={
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button
              type="button"
              className="secondary"
              onClick={exportABC}
              title="Descargar reporte completo en formato CSV"
              style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
            >
              <Download size={16} />
              Exportar CSV
            </button>
            <button
              type="button"
              className="primary"
              onClick={() => void handleUpdate()}
              disabled={updating}
              style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
            >
              <RefreshCw size={16} className={updating ? "spin" : ""} />
              {updating ? "Actualizando cálculos..." : "Actualizar cálculos"}
            </button>
          </div>
        }
      />

      {/* KPI CARDS RESUMEN DE PARETO */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
          gap: 14,
          marginBottom: 18,
        }}
      >
        {/* TOTAL VALORIZADO */}
        <div
          style={{
            background: "#fff",
            padding: "14px 16px",
            borderRadius: 10,
            border: "1px solid #e2e8f0",
            display: "flex",
            alignItems: "center",
            gap: 12,
          }}
        >
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 8,
              background: "#eff6ff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#2563eb",
            }}
          >
            <TrendingUp size={20} />
          </div>
          <div>
            <span style={{ fontSize: 12, color: "#64748b" }}>Rotación Valorizada Total</span>
            <div style={{ fontSize: 18, fontWeight: 700, color: "#0f172a" }}>
              {money(metricas.granTotalConsumo)}
            </div>
          </div>
        </div>

        {/* CLASE A */}
        <div
          style={{
            background: "#fff",
            padding: "14px 16px",
            borderRadius: 10,
            border: "1px solid #e2e8f0",
            borderLeft: "4px solid #16a34a",
            display: "flex",
            alignItems: "center",
            gap: 12,
          }}
        >
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 8,
              background: "#f0fdf4",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#16a34a",
            }}
          >
            <strong style={{ fontSize: 16 }}>A</strong>
          </div>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ fontSize: 12, color: "#64748b" }}>Artículos Estrella (80%)</span>
              <span style={{ fontSize: 10, padding: "1px 5px", borderRadius: 4, background: "#dcfce7", color: "#15803d" }}>
                {Math.round((metricas.totalClaseA / totalProds) * 100)}% cat.
              </span>
            </div>
            <div style={{ fontSize: 18, fontWeight: 700, color: "#16a34a" }}>
              {metricas.totalClaseA} <small style={{ fontSize: 12, fontWeight: 400, color: "#64748b" }}>productos</small>
            </div>
          </div>
        </div>

        {/* CLASE B */}
        <div
          style={{
            background: "#fff",
            padding: "14px 16px",
            borderRadius: 10,
            border: "1px solid #e2e8f0",
            borderLeft: "4px solid #d97706",
            display: "flex",
            alignItems: "center",
            gap: 12,
          }}
        >
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 8,
              background: "#fffbeb",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#d97706",
            }}
          >
            <strong style={{ fontSize: 16 }}>B</strong>
          </div>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ fontSize: 12, color: "#64748b" }}>Rotación Media (15%)</span>
              <span style={{ fontSize: 10, padding: "1px 5px", borderRadius: 4, background: "#fef3c7", color: "#b45309" }}>
                {Math.round((metricas.totalClaseB / totalProds) * 100)}% cat.
              </span>
            </div>
            <div style={{ fontSize: 18, fontWeight: 700, color: "#d97706" }}>
              {metricas.totalClaseB} <small style={{ fontSize: 12, fontWeight: 400, color: "#64748b" }}>productos</small>
            </div>
          </div>
        </div>

        {/* CLASE C */}
        <div
          style={{
            background: "#fff",
            padding: "14px 16px",
            borderRadius: 10,
            border: "1px solid #e2e8f0",
            borderLeft: "4px solid #64748b",
            display: "flex",
            alignItems: "center",
            gap: 12,
          }}
        >
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 8,
              background: "#f8fafc",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#64748b",
            }}
          >
            <strong style={{ fontSize: 16 }}>C</strong>
          </div>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ fontSize: 12, color: "#64748b" }}>Baja Rotación (5%)</span>
              <span style={{ fontSize: 10, padding: "1px 5px", borderRadius: 4, background: "#f1f5f9", color: "#475569" }}>
                {Math.round((metricas.totalClaseC / totalProds) * 100)}% cat.
              </span>
            </div>
            <div style={{ fontSize: 18, fontWeight: 700, color: "#475569" }}>
              {metricas.totalClaseC} <small style={{ fontSize: 12, fontWeight: 400, color: "#64748b" }}>productos</small>
            </div>
          </div>
        </div>
      </div>

      {/* BARRA DE BÚSQUEDA Y FILTROS */}
      <SearchToolbar
        value={search}
        onChange={(val) => {
          setSearch(val);
          setPaginaActual(1);
        }}
      >
        {/* FILTRO POR CLASE ABC */}
        <select
          aria-label="Filtrar por clase ABC"
          value={claseFilter}
          onChange={(event) => {
            setClaseFilter(event.target.value);
            setPaginaActual(1);
          }}
          style={{ minWidth: 150 }}
        >
          <option value="TODOS">Todas las clases</option>
          <option value="A">Clase A (Mayor impacto)</option>
          <option value="B">Clase B (Intermedio)</option>
          <option value="C">Clase C (Menor impacto)</option>
        </select>

        {/* FILTRO POR CATEGORÍA */}
        <select
          aria-label="Filtrar por categoría"
          value={categoryFilter}
          onChange={(event) => {
            setCategoryFilter(event.target.value);
            setPaginaActual(1);
          }}
          style={{ minWidth: 160 }}
        >
          <option value="Todos">Todas las categorías</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.nombre}
            </option>
          ))}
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
          <option value="VALOR_DESC">Mayor Valor de Consumo</option>
          <option value="VALOR_ASC">Menor Valor de Consumo</option>
          <option value="PARTICIPACION_DESC">Mayor % de Participación</option>
          <option value="PRODUCTO_ASC">Producto (A-Z)</option>
          <option value="CLASE_ASC">Clase (A - B - C)</option>
        </select>
      </SearchToolbar>

      {/* BANNER INFORMATIVO */}
      <div className="info-banner">
        <BarChart3 size={24} />
        <div>
          <strong>Análisis de Pareto y Clasificación de Rotación ABC</strong>
          <p>
            Los productos de <strong>Clase A</strong> concentran el ~80% del movimiento financiero y
            deben tener políticas de reposición estrictas. Los de <strong>Clase B</strong> aportan el
            ~15% y los de <strong>Clase C</strong> corresponden a la cola larga de baja rotación.
          </p>
        </div>
      </div>

      {/* TABLA PRINCIPAL DE CLASIFICACIÓN ABC */}
      <section className="panel">
        <Table
          headers={[
            "#",
            "Producto",
            "Stock Disponible",
            "Clase",
            "Valor de Consumo",
            "Participación",
            "Curva Pareto (% Acum.)",
            "Período Analizado",
          ]}
        >
          {items.map((item, index) => {
            const rowNumber =
              item.filaNro ?? (paginacion.paginaActual - 1) * paginacion.limite + (index + 1);

            const productName = item.productoNombre || item.product?.name || "Producto";
            const productSku = item.productoSku || item.product?.sku || "";
            const acum = item.porcentajeAcumulado ?? item.participationPercentage;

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
                <td className="quantity">
                  <span style={{ fontWeight: 600 }}>{item.stockDisponible ?? 0}</span>
                  <span style={{ fontSize: 11, color: "#64748b", marginLeft: 4 }}>
                    {item.unidadMedidaSimbolo || "UND"}
                  </span>
                </td>
                <td>
                  <Badge
                    tone={
                      item.classification === "A"
                        ? "green"
                        : item.classification === "B"
                          ? "amber"
                          : "gray"
                    }
                  >
                    Clase {item.classification}
                  </Badge>
                </td>
                <td>
                  <strong style={{ fontSize: 14 }}>{money(item.consumptionValue)}</strong>
                </td>
                <td>
                  <span style={{ fontWeight: 500, color: "#0f172a" }}>
                    {item.participationPercentage.toFixed(2)}%
                  </span>
                </td>
                <td>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 120 }}>
                    <div
                      style={{
                        flex: 1,
                        height: 6,
                        background: "#e2e8f0",
                        borderRadius: 3,
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          width: `${Math.min(100, Math.max(0, acum))}%`,
                          height: "100%",
                          background:
                            item.classification === "A"
                              ? "#16a34a"
                              : item.classification === "B"
                                ? "#d97706"
                                : "#64748b",
                          borderRadius: 3,
                        }}
                      />
                    </div>
                    <span style={{ fontSize: 11, fontWeight: 600, color: "#334155", minWidth: 42 }}>
                      {acum.toFixed(1)}%
                    </span>
                  </div>
                </td>
                <td>
                  <small style={{ color: "#64748b" }}>
                    {date(item.periodStart || item.periodoInicio)} – {date(item.periodEnd || item.periodoFin)}
                  </small>
                </td>
              </tr>
            );
          })}
        </Table>

        {!items.length && !loading && (
          <Empty text="No se encontraron productos clasificados con los filtros seleccionados. Registra ventas y actualiza los cálculos." />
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
              de <strong style={{ color: "#1e293b" }}>{paginacion.totalRegistros}</strong> productos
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
