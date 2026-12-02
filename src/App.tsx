import { useEffect, useState, useCallback } from "react";
import { CheckCircle2, X } from "lucide-react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { AppLayout } from "./layouts/AppLayout";
import { Dashboard } from "./pages/Dashboard";
import { Login } from "./pages/Login";
import { ProductosPage } from "./pages/workspace/ProductosPage";
import { MovimientosPage } from "./pages/workspace/MovimientosPage";
import { AlmacenesPage } from "./pages/workspace/AlmacenesPage";
import { LotesPage } from "./pages/workspace/LotesPage";
import { ProveedoresPage } from "./pages/workspace/ProveedoresPage";
import { VentasPage } from "./pages/workspace/VentasPage";
import { PronosticosPage } from "./pages/workspace/PronosticosPage";
import { OrdenesCompraPage } from "./pages/workspace/OrdenesCompraPage";
import { ClasificacionAbcPage } from "./pages/workspace/ClasificacionAbcPage";
import { ReabastecimientoPage } from "./pages/workspace/ReabastecimientoPage";
import { ReportesPage } from "./pages/workspace/ReportesPage";
import { UsuariosPage } from "./pages/workspace/UsuariosPage";
import { AlertasPage } from "./pages/workspace/AlertasPage";
import { Modal } from "./components/UI";
import { RecordForm, type FormKind } from "./components/RecordForm";
import type { Page } from "./types";
import type { Producto } from "./api/types";
import { reportsApi } from "./api/services";
import { canAccessPage, FORM_PERMISSION } from "./auth/permissions";

const pages: Page[] = [
  "Resumen",
  "Productos",
  "Movimientos",
  "Almacenes",
  "Lotes y vencimientos",
  "Proveedores",
  "Ventas",
  "Pronósticos",
  "Órdenes de compra",
  "Clasificación ABC",
  "Reabastecimiento",
  "Reportes",
  "Usuarios",
  "Alertas",
];

function currentPage(): Page {
  try {
    const p = decodeURIComponent(location.hash.slice(1));
    return pages.includes(p as Page) ? (p as Page) : "Resumen";
  } catch {
    return "Resumen";
  }
}

function MainApp() {
  const { user, token, activeNegocio, loading, hasPermission } = useAuth();
  const [page, setPage] = useState<Page>(currentPage);
  const [form, setForm] = useState<
    { kind: FormKind; edit?: Producto; initialType?: string } | undefined
  >();
  const [toast, setToast] = useState("");
  const [mobile, setMobile] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [alertCount, setAlertCount] = useState(0);

  useEffect(() => {
    const handler = () => setPage(currentPage());
    window.addEventListener("hashchange", handler);
    return () => window.removeEventListener("hashchange", handler);
  }, []);

  // Redirige a una sección permitida si el rol no puede ver la actual.
  useEffect(() => {
    if (!activeNegocio || canAccessPage(page, hasPermission)) return;
    const fallback = pages.find((candidate) =>
      canAccessPage(candidate, hasPermission),
    );
    if (fallback) navigate(fallback);
  }, [activeNegocio, hasPermission, page]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  // Fetch alert count from dashboard
  const fetchAlerts = useCallback(async () => {
    if (!token || !activeNegocio || !hasPermission("reporte:read")) return;
    try {
      const rep = await reportsApi.getDashboard();
      const count =
        ((rep as any)?.alertas?.productosStockBajo ?? rep?.resumen?.productos_bajo_stock ?? 0) +
        ((rep as any)?.alertas?.lotesPorVencer ?? rep?.resumen?.lotes_por_vencer ?? 0);
      setAlertCount(count);
    } catch {
      // ignore
    }
  }, [token, activeNegocio, hasPermission]);

  useEffect(() => {
    fetchAlerts();
  }, [fetchAlerts, refreshTrigger]);

  function navigate(p: Page) {
    location.hash = encodeURIComponent(p);
    setPage(p);
    window.scrollTo({ top: 0 });
  }

  // Abre un formulario solo si el rol posee el permiso requerido.
  function openForm(kind: FormKind, edit?: Producto, initialType?: string) {
    if (!hasPermission(FORM_PERMISSION[kind])) {
      setToast("Tu rol no tiene permiso para realizar esta acción.");
      return;
    }
    setForm({ kind, edit, initialType });
  }

  const handleFormSuccess = () => {
    setRefreshTrigger((prev) => prev + 1);
  };

  const workspaceProps = {
    openForm,
    notify: setToast,
    refreshTrigger,
    hasPermission,
  };

  function renderPage() {
    switch (page) {
      case "Productos": return <ProductosPage {...workspaceProps} />;
      case "Movimientos": return <MovimientosPage {...workspaceProps} />;
      case "Almacenes": return <AlmacenesPage {...workspaceProps} />;
      case "Lotes y vencimientos": return <LotesPage {...workspaceProps} />;
      case "Proveedores": return <ProveedoresPage {...workspaceProps} />;
      case "Ventas": return <VentasPage {...workspaceProps} />;
      case "Pronósticos": return <PronosticosPage {...workspaceProps} />;
      case "Órdenes de compra": return <OrdenesCompraPage {...workspaceProps} />;
      case "Clasificación ABC": return <ClasificacionAbcPage {...workspaceProps} />;
      case "Reabastecimiento": return <ReabastecimientoPage {...workspaceProps} />;
      case "Reportes": return <ReportesPage {...workspaceProps} />;
      case "Usuarios": return <UsuariosPage {...workspaceProps} />;
      case "Alertas": return <AlertasPage {...workspaceProps} />;
      default: return (
        <Dashboard
          navigate={navigate}
          onMovement={() => openForm("movement")}
          onProduct={() => openForm("product")}
          onSale={() => openForm("sale")}
          hasPermission={hasPermission}
        />
      );
    }
  }

  if (loading) {
    return (
      <div
        style={{
          display: "grid",
          placeItems: "center",
          minHeight: "100vh",
          background: "#f6f7f3",
          fontFamily: "Inter, sans-serif",
          color: "#174b3b",
        }}
      >
        <div style={{ textAlign: "center" }}>
          <h2 style={{ marginBottom: 8 }}>Iniciando InventiX...</h2>
          <p style={{ color: "#889988", fontSize: 13 }}>
            Conectando con la base de datos y verificando sesión
          </p>
        </div>
      </div>
    );
  }

  // Un usuario recién registrado todavía no pertenece a un negocio.
  // Login también contiene el flujo de configuración inicial que crea el
  // negocio, la sucursal, el almacén principal y asigna el rol PROPIETARIO.
  if (!user || !token || !activeNegocio) {
    return <Login />;
  }

  return (
    <>
      <AppLayout
        page={page}
        navigate={navigate}
        alerts={alertCount}
        mobile={mobile}
        setMobile={setMobile}
      >
        {renderPage()}
      </AppLayout>

      {form && (
        <Modal
          size={form.kind === "sale" ? "wide" : "normal"}
          title={
            form.edit
              ? form.kind === "movement"
                ? "Editar y Recalcular Movimiento"
                : "Editar Producto"
              : {
                  product: "Nuevo Producto",
                  supplier: "Nuevo Proveedor",
                  warehouse: "Nuevo Almacén",
                  user: "Invitar Usuario al Equipo",
                  movement: "Registrar Movimiento de Inventario",
                  sale: "Punto de Venta / Facturación Rápida",
                }[form.kind]
          }
          onClose={() => setForm(undefined)}
        >
          <RecordForm
            kind={form.kind}
            edit={form.edit}
            initialType={form.initialType}
            close={() => setForm(undefined)}
            notify={setToast}
            onSuccess={handleFormSuccess}
          />
        </Modal>
      )}

      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={20} />
          <span>{toast}</span>
          <button aria-label="Cerrar aviso" onClick={() => setToast("")}>
            <X size={16} />
          </button>
        </div>
      )}
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MainApp />
    </AuthProvider>
  );
}
