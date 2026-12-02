import { useState, useEffect } from "react";
import {
  FileText,
  Package,
  Truck,
  DollarSign,
  AlertCircle,
  CheckCircle2,
  Calendar,
  Sparkles,
} from "lucide-react";
import { purchaseOrdersApi, suppliersApi } from "../api/services";
import type { Proveedor } from "../api/types";
import { Modal } from "./UI";

export interface PlanificarOrdenItem {
  productoId: string;
  productoNombre: string;
  productoSku: string;
  unidadMedida?: string;
  cantidadSugerida: number;
  costoUnitarioEstimado?: number;
  proveedorId?: string | null;
  proveedorNombre?: string | null;
  origen: "MANUAL" | "SUGERENCIA_IA" | "SISTEMA_ROP";
  recomendacionIaId?: string | null;
  motivo?: string | null;
}

interface PlanificarOrdenCompraModalProps {
  item: PlanificarOrdenItem | null;
  onClose: () => void;
  onSuccess: (result: { codigoOrden: string; cantidad: number }) => void;
  notify: (msg: string) => void;
}

export function PlanificarOrdenCompraModal({
  item,
  onClose,
  onSuccess,
  notify,
}: PlanificarOrdenCompraModalProps) {
  const [cantidad, setCantidad] = useState<number>(1);
  const [costo, setCosto] = useState<number>(0);
  const [proveedorId, setProveedorId] = useState<string>("");
  const [notas, setNotas] = useState<string>("");
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingProveedores, setLoadingProveedores] = useState<boolean>(true);

  useEffect(() => {
    if (item) {
      setCantidad(item.cantidadSugerida > 0 ? item.cantidadSugerida : 1);
      setCosto(item.costoUnitarioEstimado ? Number(item.costoUnitarioEstimado) : 0);
      setProveedorId(item.proveedorId || "");
      setNotas(item.motivo ? `Planificado por: ${item.motivo}` : "");
    }
  }, [item]);

  useEffect(() => {
    suppliersApi
      .getProveedores()
      .then((provs) => setProveedores(provs.filter((p) => p.activo)))
      .catch(() => setProveedores([]))
      .finally(() => setLoadingProveedores(false));
  }, []);

  if (!item) return null;

  const subtotal = Number((cantidad * costo).toFixed(2));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cantidad <= 0) {
      notify("La cantidad planificada debe ser mayor a 0");
      return;
    }

    setLoading(true);
    try {
      const res = await purchaseOrdersApi.agregarItemAOrden({
        productoId: item.productoId,
        cantidadSugerida: cantidad,
        proveedorId: proveedorId || null,
        costoUnitarioEstimado: costo > 0 ? costo : undefined,
        origen: item.origen,
        recomendacionIaId: item.recomendacionIaId || undefined,
        notas: notas.trim() || undefined,
      });

      notify(
        `¡Producto añadido a la Orden de Compra ${res.codigoOrden}! Queda en estado PENDIENTE para revisión y consolidación.`
      );
      onSuccess({ codigoOrden: res.codigoOrden, cantidad });
      onClose();
    } catch (err: any) {
      notify(`Error al planificar orden de compra: ${err.message || err}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      title="Planificar en Orden de Compra del Día"
      onClose={onClose}
      size="wide"
    >
      <form onSubmit={handleSubmit} style={{ padding: "0.5rem 0", display: "flex", flexDirection: "column", gap: "1.25rem" }}>
        {/* Banner Explicativo de Separación de Conceptos */}
        <div
          style={{
            padding: "0.75rem 1rem",
            background: "#eff6ff",
            border: "1px solid #bfdbfe",
            borderRadius: "8px",
            fontSize: "0.825rem",
            color: "#1e3a8a",
            display: "flex",
            alignItems: "flex-start",
            gap: "0.6rem",
          }}
        >
          <FileText size={18} style={{ color: "#2563eb", flexShrink: 0, marginTop: "2px" }} />
          <div>
            <strong>Documento de Planificación de Compras (No es movimiento de stock inmediato):</strong>
            <p style={{ margin: "0.25rem 0 0", color: "#1e40af", fontSize: "0.775rem" }}>
              Este pedido se anexará a la orden de compra en estado <strong>PENDIENTE</strong> del día. En este documento se consolidan los pedidos del usuario y las sugerencias de la IA para que puedan revisar precios, negociar con proveedores y aprobar antes del ingreso físico.
            </p>
          </div>
        </div>

        {/* Ficha Resumen del Producto */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: "0.75rem",
            padding: "0.85rem 1rem",
            background: "#f8fafc",
            borderRadius: "8px",
            border: "1px solid #e2e8f0",
          }}
        >
          <div>
            <span style={{ fontSize: "0.7rem", color: "#64748b", display: "block" }}>Producto Seleccionado</span>
            <strong style={{ fontSize: "0.95rem", color: "#0f172a", display: "flex", alignItems: "center", gap: "0.35rem" }}>
              <Package size={15} style={{ color: "#2563eb" }} />
              {item.productoNombre}
            </strong>
            <small style={{ color: "#64748b", fontSize: "0.75rem" }}>SKU: {item.productoSku}</small>
          </div>

          <div>
            <span style={{ fontSize: "0.7rem", color: "#64748b", display: "block" }}>Origen de la Sugerencia</span>
            <div style={{ marginTop: "0.25rem" }}>
              {item.origen === "SUGERENCIA_IA" ? (
                <span className="badge" style={{ background: "#ede9fe", color: "#6d28d9", border: "1px solid #ddd6fe", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                  <Sparkles size={11} /> Sugerido por IA
                </span>
              ) : item.origen === "SISTEMA_ROP" ? (
                <span className="badge" style={{ background: "#fef3c7", color: "#92400e", border: "1px solid #fde68a" }}>
                  Punto de Reorden ROP
                </span>
              ) : (
                <span className="badge" style={{ background: "#f1f5f9", color: "#475569", border: "1px solid #e2e8f0" }}>
                  Planificación Manual
                </span>
              )}
            </div>
          </div>

          <div>
            <span style={{ fontSize: "0.7rem", color: "#64748b", display: "block" }}>Total Estimado de esta Línea</span>
            <strong style={{ fontSize: "1.1rem", color: "#166534", display: "block", marginTop: "0.15rem" }}>
              S/ {subtotal.toFixed(2)}
            </strong>
            <small style={{ color: "#64748b", fontSize: "0.7rem" }}>
              ({cantidad} {item.unidadMedida || "UND"} x S/ {costo.toFixed(2)})
            </small>
          </div>
        </div>

        {/* Campos del Formulario */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "1rem" }}>
          <div>
            <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 600, marginBottom: "0.35rem" }}>
              Cantidad Planificada a Pedir *
            </label>
            <input
              type="number"
              min="1"
              step="1"
              value={cantidad}
              onChange={(e) => setCantidad(Math.max(1, parseInt(e.target.value) || 1))}
              required
              style={{ width: "100%", padding: "0.45rem 0.65rem", fontSize: "0.9rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
            />
            <small style={{ color: "#64748b", fontSize: "0.7rem", marginTop: "2px", display: "block" }}>
              Unidades sugeridas por el análisis de demanda/ROP
            </small>
          </div>

          <div>
            <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 600, marginBottom: "0.35rem" }}>
              Costo Unitario de Compra Estimado (S/)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={costo}
              onChange={(e) => setCosto(Math.max(0, parseFloat(e.target.value) || 0))}
              style={{ width: "100%", padding: "0.45rem 0.65rem", fontSize: "0.9rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
            />
            <small style={{ color: "#64748b", fontSize: "0.7rem", marginTop: "2px", display: "block" }}>
              Puedes ajustarlo según la cotización pactada
            </small>
          </div>

          <div style={{ gridColumn: "1 / -1" }}>
            <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 600, marginBottom: "0.35rem" }}>
              Proveedor Sugerido / Destinatario
            </label>
            <select
              value={proveedorId}
              onChange={(e) => setProveedorId(e.target.value)}
              disabled={loadingProveedores}
              style={{ width: "100%", padding: "0.45rem 0.65rem", fontSize: "0.85rem", borderRadius: "6px", border: "1px solid #cbd5e1", background: "#fff" }}
            >
              <option value="">-- Sin proveedor definido (Asignar luego en la orden) --</option>
              {proveedores.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre || p.razonSocial} (RUC: {p.ruc || "S/R"} - Entrega ~{p.leadTimeDias}d)
                </option>
              ))}
            </select>
            <small style={{ color: "#64748b", fontSize: "0.7rem", marginTop: "2px", display: "block" }}>
              Recuerda: En la orden del día los pedidos se agrupan por proveedor para generar compras separadas.
            </small>
          </div>

          <div style={{ gridColumn: "1 / -1" }}>
            <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 600, marginBottom: "0.35rem" }}>
              Notas / Observaciones de la Planificación
            </label>
            <input
              type="text"
              placeholder="Ej: Pedir urgente por rotación alta o reposición semanal..."
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              style={{ width: "100%", padding: "0.45rem 0.65rem", fontSize: "0.85rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
            />
          </div>
        </div>

        {/* Botones de Acción */}
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            gap: "0.6rem",
            borderTop: "1px solid #e2e8f0",
            paddingTop: "0.85rem",
          }}
        >
          <button
            type="button"
            className="secondary"
            onClick={onClose}
            disabled={loading}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="primary"
            disabled={loading}
            style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}
          >
            <FileText size={16} />
            {loading ? "Planificando..." : "Anexar a la Orden del Día"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
