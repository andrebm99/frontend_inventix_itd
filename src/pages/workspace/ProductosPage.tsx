import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Package, Pencil, Plus } from "lucide-react";
import { catalogApi, organizationApi } from "../../api/services";
import type { Almacen, Categoria, PaginacionProductos, Producto } from "../../api/types";
import { Badge, Empty, Table } from "../../components/UI";
import { downloadCSV, money } from "../../utils/format";
import { PageHeader, SearchToolbar, type WorkspacePageProps } from "./shared";

const initialPaginacion: PaginacionProductos = {
  totalRegistros: 0,
  totalPaginas: 1,
  paginaActual: 1,
  limite: 10,
  tieneMas: false,
};

export function ProductosPage({ openForm, notify, refreshTrigger }: WorkspacePageProps) {
  const [products, setProducts] = useState<Producto[]>([]);
  const [categories, setCategories] = useState<Categoria[]>([]);
  const [warehouses, setWarehouses] = useState<Almacen[]>([]);

  // Filtros y paginación
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Todos");
  const [warehouseFilter, setWarehouseFilter] = useState("Todos");
  const [estadoStockFilter, setEstadoStockFilter] = useState("TODOS");
  const [ordenarPor, setOrdenarPor] = useState("NOMBRE_ASC");
  const [limite, setLimite] = useState<number>(10);
  const [paginaActual, setPaginaActual] = useState<number>(1);
  const [paginacion, setPaginacion] = useState<PaginacionProductos>(initialPaginacion);
  const [loading, setLoading] = useState(true);

  // Cargar categorías y almacenes una sola vez o con refreshTrigger
  useEffect(() => {
    Promise.all([
      catalogApi.getCategorias().catch(() => []),
      organizationApi.getAlmacenes().catch(() => []),
    ]).then(([loadedCategories, loadedWarehouses]) => {
      setCategories(loadedCategories);
      setWarehouses(loadedWarehouses);
    });
  }, [refreshTrigger]);

  // Cargar productos paginados vía Stored Procedure
  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await catalogApi.getProductosPaginados({
        page: paginaActual,
        limit: limite,
        search: search.trim() || undefined,
        categoriaId: category !== "Todos" ? category : undefined,
        almacenId: warehouseFilter !== "Todos" ? warehouseFilter : undefined,
        estadoStock: estadoStockFilter !== "TODOS" ? estadoStockFilter : undefined,
        ordenarPor,
      });
      setProducts(res.data);
      setPaginacion(res.paginacion);
    } catch {
      notify("Error al consultar el catálogo de productos");
      setProducts([]);
      setPaginacion(initialPaginacion);
    } finally {
      setLoading(false);
    }
  }, [paginaActual, limite, search, category, warehouseFilter, estadoStockFilter, ordenarPor, notify]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts, refreshTrigger]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || (paginacion.totalPaginas > 0 && newPage > paginacion.totalPaginas)) return;
    setPaginaActual(newPage);
  };

  const exportProducts = async () => {
    try {
      // Descargar catálogo completo exportable
      const allProducts = await catalogApi.getProductos();
      downloadCSV("inventix-productos", [
        [
          "SKU",
          "Código Barras",
          "Producto",
          "Categoría",
          "Unidad",
          "Stock Disponible",
          "Costo Promedio",
          "Precio Venta",
          "Margen %",
          "Estado Stock",
        ],
        ...allProducts.map((p) => [
          p.sku,
          p.codigoBarras || "",
          p.nombre,
          p.categoria?.nombre || "Sin categoría",
          p.unidadMedida?.simbolo || "UND",
          p.stockDisponible ?? p.stockTotal ?? 0,
          p.costoPromedio,
          p.precioVenta,
          p.margenGananciaPorcentaje ? `${p.margenGananciaPorcentaje}%` : "0%",
          p.estadoStock || "DISPONIBLE",
        ]),
      ]);
      notify("Catálogo de productos exportado en CSV");
    } catch {
      notify("No se pudo exportar el catálogo");
    }
  };

  const selectedWarehouse = warehouses.find((w) => w.id === warehouseFilter);
  const stockHeader = selectedWarehouse ? `Stock en ${selectedWarehouse.nombre}` : "Stock Disponible";

  return (
    <>
      <PageHeader
        title="Productos"
        description="Catálogo maestro paginado y valorizado en tiempo real con control de SKU, almacén y costos."
        actions={
          <>
            <button className="secondary" onClick={exportProducts}>
              <Download size={17} /> Exportar CSV
            </button>
            <button className="primary" onClick={() => openForm("product")}>
              <Plus size={18} /> Nuevo Producto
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
          aria-label="Filtrar categoría"
          value={category}
          onChange={(event) => {
            setCategory(event.target.value);
            setPaginaActual(1);
          }}
        >
          <option value="Todos">Todas las categorías</option>
          {categories.map((item) => (
            <option key={item.id} value={item.id}>
              {item.nombre}
            </option>
          ))}
        </select>

        <select
          aria-label="Filtrar almacén"
          value={warehouseFilter}
          onChange={(event) => {
            setWarehouseFilter(event.target.value);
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
          aria-label="Filtrar estado de stock"
          value={estadoStockFilter}
          onChange={(event) => {
            setEstadoStockFilter(event.target.value);
            setPaginaActual(1);
          }}
        >
          <option value="TODOS">Todos los niveles</option>
          <option value="DISPONIBLE">Stock Disponible</option>
          <option value="BAJO_STOCK">Stock Bajo (ROP)</option>
          <option value="AGOTADO">Agotados</option>
        </select>

        <select
          aria-label="Ordenar por"
          value={ordenarPor}
          onChange={(event) => {
            setOrdenarPor(event.target.value);
            setPaginaActual(1);
          }}
        >
          <option value="NOMBRE_ASC">Nombre (A-Z)</option>
          <option value="NOMBRE_DESC">Nombre (Z-A)</option>
          <option value="STOCK_DESC">Mayor Stock</option>
          <option value="STOCK_ASC">Menor Stock</option>
          <option value="PRECIO_DESC">Mayor Precio</option>
          <option value="PRECIO_ASC">Menor Precio</option>
          <option value="MARGEN_DESC">Mayor Margen %</option>
          <option value="RECIENTES">Últimos Creados</option>
        </select>
      </SearchToolbar>

      <section className="panel">
        <Table
          headers={[
            "#",
            "Producto / SKU",
            "Categoría",
            stockHeader,
            "Costo Promedio",
            "Precio Venta",
            "Margen",
            "Estado",
            "Acción",
          ]}
        >
          {products.map((product) => {
            const isOut = (product.stockDisponible ?? 0) <= 0;
            const isLow = product.estadoStock === "BAJO_STOCK";
            const margin = product.margenGananciaPorcentaje ?? 0;

            return (
              <tr key={product.id}>
                <td style={{ color: "#94a3b8", fontSize: 12, fontWeight: 500, width: 40 }}>
                  {product.filaNro ?? "-"}
                </td>
                <td>
                  <div className="product-cell">
                    <span className="product-icon">
                      <Package size={20} />
                    </span>
                    <div>
                      <strong>{product.nombre}</strong>
                      <small>
                        {product.sku || "SIN-SKU"} {product.codigoBarras ? `· ${product.codigoBarras}` : ""}
                        {product.manejaLotes && (
                          <span
                            style={{
                              marginLeft: 6,
                              padding: "1px 5px",
                              borderRadius: 4,
                              background: "#f1f5f9",
                              color: "#475569",
                              fontSize: 10,
                              fontWeight: 600,
                            }}
                          >
                            Lotes
                          </span>
                        )}
                      </small>
                    </div>
                  </div>
                </td>
                <td>{product.categoria?.nombre || "Sin categoría"}</td>
                <td>
                  <strong>{product.stockDisponible ?? product.stockTotal ?? 0}</strong>{" "}
                  <small className="inline">{product.unidadMedida?.simbolo || "UND"}</small>
                  {product.stockMinimo > 0 && (
                    <div style={{ fontSize: 10, color: "#687b6e" }}>
                      Seguridad: {product.stockMinimo}
                    </div>
                  )}
                </td>
                <td>{money(product.costoPromedio)}</td>
                <td>{money(product.precioVenta)}</td>
                <td>
                  <span
                    style={{
                      fontWeight: 600,
                      fontSize: 12,
                      color: margin >= 30 ? "#16a34a" : margin >= 10 ? "#d97706" : "#dc2626",
                    }}
                  >
                    {margin.toFixed(1)}%
                  </span>
                </td>
                <td>
                  <Badge tone={isOut ? "red" : isLow ? "amber" : "green"}>
                    {isOut ? "Agotado" : isLow ? "Stock Bajo" : "Disponible"}
                  </Badge>
                </td>
                <td>
                  <button
                    className="icon-button"
                    aria-label={`Editar ${product.nombre}`}
                    onClick={() => openForm("product", product)}
                    title="Editar producto"
                  >
                    <Pencil size={16} />
                  </button>
                </td>
              </tr>
            );
          })}
        </Table>

        {!products.length && !loading && <Empty text="No se encontraron productos con los filtros aplicados" />}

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
    </>
  );
}
