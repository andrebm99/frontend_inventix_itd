import { apiFetch } from './client';
import type {
  Almacen,
  AbcClassification,
  AbcPaginadaResponse,
  AnalysisResult,
  AuthProfileResponse,
  AuthResponse,
  BusinessItem,
  Categoria,
  DashboardReporte,
  IamRole,
  IamPermission,
  IamUserItem,
  Lote,
  LotesPaginadosResponse,
  PaginacionLotes,
  MetricasAbc,
  MetodoPago,
  Movimiento,
  PaginacionAbc,
  Producto,
  Proveedor,
  ReplenishmentPolicy,
  PaginacionPoliticas,
  PoliticasPaginadasResponse,
  StockAlmacen,
  Sucursal,
  UnidadMedida,
  UserProfile,
  Venta,
  ResumenCajaData,
} from './types';

type ApiBusinessItem = Omit<BusinessItem, 'id' | 'rol'> & {
  id?: string;
  negocioId?: string;
  rol: BusinessItem['rol'] | string;
};

type ApiAuthResponse = Omit<AuthResponse, 'negocios'> & { negocios?: ApiBusinessItem[] };
type ApiAuthProfileResponse = Omit<AuthProfileResponse, 'negocios'> & { negocios?: ApiBusinessItem[] };

function normalizeBusiness(item: ApiBusinessItem): BusinessItem {
  const id = item.id ?? item.negocioId;
  if (!id) {
    throw new Error('El servidor devolvió un negocio sin identificador.');
  }

  return {
    ...item,
    id,
    rol: typeof item.rol === 'string'
      ? { id: '', nombre: item.rol, nivelJerarquia: 1, permisos: [] }
      : item.rol,
  };
}

function normalizeBusinesses(items: ApiBusinessItem[] = []): BusinessItem[] {
  return items.map(normalizeBusiness);
}

interface ApiAbcClassification {
  id: string;
  clase: 'A' | 'B' | 'C';
  valor_consumo: number | string;
  porcentaje_participacion: number | string;
  periodo_inicio: string;
  periodo_fin: string;
  calculado_el?: string;
  producto: { id: string; nombre: string; sku?: string };
}

interface ApiReplenishmentPolicy {
  id: string;
  stock_seguridad?: number;
  punto_reorden?: number;
  stock_maximo?: number;
  calculado_el?: string;
  producto: { id: string; nombre: string; sku?: string };
  almacen: { id: string; nombre: string };
}

interface ApiDashboardResponse {
  inventario: {
    totalProductosActivos: number;
    totalUnidadesFisicas: number;
    valorTotalInventario: number;
  };
  ventasHoy: {
    totalVendido: number;
    cantidadComprobantes: number;
  };
  alertas: {
    productosSinStock: number;
    productosStockBajo: number;
    lotesPorVencer: number;
    lotesVencidos: number;
    recomendacionesPendientes: number;
  };
}

interface ApiMovimiento {
  id: string;
  tipo: Movimiento['tipo'];
  estado: Movimiento['estado'];
  motivo?: string;
  fecha_registro?: string;
  fecha_aplicacion?: string;
  almacen_origen_id?: string;
  almacen_destino_id?: string;
  proveedor_id?: string;
  proveedor?: { id: string; razon_social?: string; razonSocial?: string; ruc?: string; nombre?: string };
  almacen_movimiento_almacen_origen_idToalmacen?: { id: string; nombre: string };
  almacen_movimiento_almacen_destino_idToalmacen?: { id: string; nombre: string };
  usuario?: { id: string; nombre: string };
  detalle_movimiento?: Array<{
    id: string;
    producto_id: string;
    cantidad: number;
    costo_unitario: number | string;
    producto?: { id: string; nombre: string; sku: string };
    producto_lote?: { id: string; codigo_lote: string; fecha_vencimiento?: string };
  }>;
}

interface ApiSalesReport {
  totales: {
    totalFacturado: number;
  };
}

interface ApiLote {
  id: string;
  producto_id: string;
  codigo_lote: string;
  fecha_fabricacion?: string | null;
  fecha_vencimiento: string;
  estado?: Lote['estado'] | null;
  producto?: { id: string; nombre: string; sku: string };
}

interface ApiStockForLot {
  id?: string;
  almacen_id?: string;
  producto_id?: string;
  lote_id?: string | null;
  codigo_existencia?: string | null;
  cantidad_actual: number;
  cantidad_reservada: number;
  almacen?: { id: string; nombre: string };
  producto?: {
    id?: string;
    nombre?: string;
    sku?: string | null;
    costo_promedio?: number | string | null;
    precio_venta_base?: number | string | null;
  };
}

interface ApiProducto {
  id: string;
  sku?: string | null;
  codigo_barras?: string | null;
  nombre: string;
  descripcion?: string | null;
  precio_venta_base: number | string;
  costo_promedio?: number | string | null;
  maneja_lotes?: boolean | null;
  categoria_id?: string | null;
  unidad_medida_id?: string | null;
  activo?: boolean | null;
  categoria?: { id: string; nombre: string } | null;
  unidad_medida?: { id: string; nombre: string; simbolo: string } | null;
}

interface ApiAlmacen {
  id: string;
  sucursal_id: string;
  nombre: string;
  tipo: Almacen['tipo'];
  descripcion?: string | null;
  activo?: boolean | null;
  sucursal?: { id: string; nombre: string };
}

interface ApiSucursal {
  id: string;
  nombre: string;
  direccion?: string | null;
  ciudad?: string | null;
  telefono?: string | null;
  almacen?: ApiAlmacen[];
}

interface ApiProveedor {
  id: string;
  razon_social: string;
  ruc: string;
  correo?: string | null;
  telefono?: string | null;
  lead_time_promedio_dias?: number | null;
  activo?: boolean | null;
}

interface ApiVenta {
  id: string;
  numero_comprobante: string;
  total: number | string;
  fecha_venta?: string;
  estado?: string | null;
  detalle_venta?: Array<{
    id: string;
    producto_id: string;
    cantidad: number;
    precio_unitario: number | string;
    subtotal_linea: number | string;
    producto?: { id: string; nombre: string; sku: string };
  }>;
}

interface ApiIamMember {
  id: string;
  activo?: boolean | null;
  usuario: { id: string; nombre: string; correo: string };
  rol: { id: string; nombre: string; nivel_jerarquia?: number | null };
}

interface ApiKardexResponse {
  lineasKardex: Array<{
    fecha: string;
    tipo: string;
    motivo?: string;
    almacenOrigen?: string | null;
    almacenDestino?: string | null;
    lote?: string | null;
    entrada: { cantidad: number; costoUnitario: number };
    salida: { cantidad: number; costoUnitario: number };
  }>;
}

function normalizeMovement(item: any): Movimiento {
  const lineas = Array.isArray(item.detalles)
    ? item.detalles
    : Array.isArray(item.detalle_movimiento)
      ? item.detalle_movimiento
      : [];

  const detalles = lineas.map((detail: any) => ({
    id: detail.id ?? detail.detalle_id,
    productoId: detail.productoId || detail.producto_id,
    cantidad: Number(detail.cantidad ?? 0),
    costoUnitario: Number(detail.costoUnitario ?? detail.costo_unitario ?? 0),
    producto: detail.producto
      ? {
          id: detail.producto.id ?? detail.producto_id,
          nombre: detail.producto.nombre ?? detail.producto_nombre ?? 'Producto',
          sku: detail.producto.sku ?? detail.sku ?? '',
        }
      : undefined,
    producto_lote: detail.producto_lote || detail.lote
      ? {
          id: detail.producto_lote?.id || detail.lote?.id || detail.lote_id,
          codigo_lote:
            detail.producto_lote?.codigo_lote ||
            detail.lote?.codigoLote ||
            detail.codigo_lote ||
            '',
          fecha_vencimiento:
            detail.producto_lote?.fecha_vencimiento ||
            detail.lote?.fechaVencimiento ||
            detail.fecha_vencimiento,
        }
      : undefined,
    lote: detail.lote || detail.producto_lote
      ? {
          id: detail.lote?.id || detail.producto_lote?.id || detail.lote_id,
          codigoLote:
            detail.lote?.codigoLote ||
            detail.producto_lote?.codigo_lote ||
            detail.codigo_lote ||
            '',
          fechaVencimiento:
            detail.lote?.fechaVencimiento ||
            detail.producto_lote?.fecha_vencimiento ||
            detail.fecha_vencimiento,
        }
      : undefined,
  }));

  return {
    id: item.id,
    filaNro: item.filaNro ?? item.fila_nro ?? undefined,
    tipo: item.tipo,
    estado: item.estado,
    motivo: item.motivo,
    fecha: item.fecha || item.fecha_registro || item.fecha_aplicacion || new Date().toISOString(),
    fechaRegistro: item.fechaRegistro || item.fecha_registro,
    fechaAplicacion: item.fechaAplicacion || item.fecha_aplicacion,
    almacenOrigenId: item.almacenOrigenId || item.almacen_origen_id,
    almacenDestinoId: item.almacenDestinoId || item.almacen_destino_id,
    almacenOrigen:
      item.almacenOrigen ||
      item.almacen_movimiento_almacen_origen_idToalmacen ||
      undefined,
    almacenDestino:
      item.almacenDestino ||
      item.almacen_movimiento_almacen_destino_idToalmacen ||
      undefined,
    proveedorId: item.proveedorId || item.proveedor_id,
    proveedor: item.proveedor
      ? {
          id: item.proveedor.id,
          razonSocial:
            item.proveedor.razonSocial ||
            item.proveedor.razon_social ||
            item.proveedor.nombre,
          razon_social:
            item.proveedor.razon_social ||
            item.proveedor.razonSocial ||
            item.proveedor.nombre,
          ruc: item.proveedor.ruc,
          nombre:
            item.proveedor.nombre ||
            item.proveedor.razon_social ||
            item.proveedor.razonSocial,
        }
      : undefined,
    usuario: item.usuario
      ? {
          id: item.usuario.id,
          nombre: item.usuario.nombre,
          correo: item.usuario.correo,
        }
      : undefined,
    codigoTransferencia: item.codigoTransferencia || item.codigo_transferencia,
    movimientoReversoId: item.movimientoReversoId || item.movimiento_reverso_id,
    totalItems:
      item.totalItems !== undefined
        ? Number(item.totalItems)
        : Number(item.total_items ?? lineas.length),
    totalUnidades:
      item.totalUnidades !== undefined
        ? Number(item.totalUnidades)
        : Number(item.total_unidades ?? 0),
    costoTotalMovimiento:
      item.costoTotalMovimiento !== undefined
        ? Number(item.costoTotalMovimiento)
        : Number(item.costo_total_movimiento ?? 0),
    detalles,
    detalle_movimiento: detalles,
  };
}

function normalizeProduct(item: any): Producto {
  return {
    id: item.id,
    sku: item.sku ?? '',
    codigoBarras: item.codigo_barras ?? item.codigoBarras ?? undefined,
    nombre: item.nombre,
    descripcion: item.descripcion ?? undefined,
    precioVenta: Number(item.precio_venta_base ?? item.precioVenta ?? 0),
    costoPromedio: Number(item.costo_promedio ?? item.costoPromedio ?? 0),
    stockMinimo: Number(item.stock_seguridad ?? item.stockMinimo ?? 0),
    stockMaximo: Number(item.stock_maximo ?? item.stockMaximo ?? 0),
    puntoReorden: Number(item.punto_reorden ?? item.puntoReorden ?? 0),
    manejaLotes: item.maneja_lotes ?? item.manejaLotes ?? false,
    activo: item.activo ?? true,
    categoriaId: item.categoria_id ?? item.categoriaId ?? '',
    unidadMedidaId: item.unidad_medida_id ?? item.unidadMedidaId ?? '',
    categoria: item.categoria ?? undefined,
    unidadMedida: item.unidad_medida ?? item.unidadMedida ?? undefined,
    stockTotal: Number(item.stock_total ?? item.stockTotal ?? 0),
    stockDisponible: Number(item.stock_disponible ?? item.stockDisponible ?? 0),
    margenGananciaPorcentaje: Number(item.margen_ganancia_porcentaje ?? item.margenGananciaPorcentaje ?? 0),
    claseAbc: item.clase_abc ?? item.claseAbc ?? 'C',
    estadoStock: item.estado_stock ?? item.estadoStock ?? 'DISPONIBLE',
    filaNro: item.fila_nro ?? item.filaNro ?? undefined,
  };
}

function normalizeLot(item: any): Lote {
  const numeroLote = item.codigoLote ?? item.codigo_lote ?? item.numeroLote ?? '';
  const fechaVenc = (item.fechaVencimiento ?? item.fecha_vencimiento ?? '').slice(0, 10);
  const fechaFab =
    item.fechaFabricacion ?? item.fecha_fabricacion
      ? (item.fechaFabricacion ?? item.fecha_fabricacion).slice(0, 10)
      : undefined;
  const cantDisp = Number(
    item.cantidadDisponible ??
      item.cantidad_disponible ??
      item.cantidadActual ??
      item.cantidad_actual ??
      0,
  );
  const cantActual = Number(item.cantidadActual ?? item.cantidad_actual ?? cantDisp);
  const cantReserv = Number(item.cantidadReservada ?? item.cantidad_reservada ?? 0);
  const costo = Number(item.costoUnitario ?? item.costo_unitario ?? 0);
  const precio = Number(item.precioVenta ?? item.precio_venta ?? 0);

  return {
    filaNro: item.filaNro ?? item.fila_nro ?? undefined,
    id: item.id,
    productoId: item.productoId ?? item.producto_id ?? (item.producto?.id || ''),
    productoNombre: item.productoNombre ?? item.producto_nombre ?? item.producto?.nombre,
    productoSku: item.productoSku ?? item.producto_sku ?? item.producto?.sku,
    productoCodigoBarras: item.productoCodigoBarras ?? item.producto_codigo_barras,
    categoriaNombre: item.categoriaNombre ?? item.categoria_nombre,
    unidadMedidaSimbolo: item.unidadMedidaSimbolo ?? item.unidad_medida_simbolo,
    numeroLote,
    codigoLote: numeroLote,
    fechaVencimiento: fechaVenc,
    fechaFabricacion: fechaFab,
    diasRestantes:
      item.diasRestantes !== undefined
        ? item.diasRestantes
        : item.dias_restantes !== undefined
          ? item.dias_restantes
          : null,
    cantidadInicial: Number(item.cantidadInicial ?? cantActual),
    cantidadActual: cantActual,
    cantidadReservada: cantReserv,
    cantidadDisponible: cantDisp,
    costoUnitario: costo,
    precioVenta: precio,
    estado:
      item.estadoCalculado ??
      item.estado_calculado ??
      item.estadoSanitario ??
      item.estado ??
      'DISPONIBLE',
    estadoSanitario: item.estadoSanitario ?? item.estado_sanitario ?? item.estado,
    estadoCalculado:
      item.estadoCalculado ??
      item.estado_calculado ??
      item.estado ??
      'DISPONIBLE',
    almacenResumenNombre:
      item.almacenesDetalle && item.almacenesDetalle.length > 1
        ? 'Múltiples almacenes'
        : (item.almacenResumenNombre ?? item.almacen_resumen_nombre)?.toLowerCase().includes('ltiples')
          ? 'Múltiples almacenes'
          : (item.almacenResumenNombre ?? item.almacen_resumen_nombre ?? item.almacen?.nombre),
    almacenesDetalle: item.almacenesDetalle ?? item.almacenes_detalle ?? [],
    producto:
      item.producto ??
      (item.productoNombre
        ? {
            id: item.productoId ?? item.producto_id,
            nombre: item.productoNombre,
            sku: item.productoSku,
          }
        : undefined),
    almacen:
      item.almacen ??
      (item.almacenResumenNombre ? { id: '', nombre: item.almacenResumenNombre } : undefined),
  };
}

function normalizeReplenishmentPolicy(item: any): ReplenishmentPolicy {
  const prodId =
    item.productoId ?? item.producto_id ?? item.product?.id ?? item.producto?.id ?? '';
  const prodName =
    item.productoNombre ??
    item.producto_nombre ??
    item.product?.name ??
    item.producto?.nombre ??
    'Producto';
  const prodSku =
    item.productoSku ?? item.producto_sku ?? item.product?.sku ?? item.producto?.sku ?? '';
  const almId =
    item.almacenId ?? item.almacen_id ?? item.warehouse?.id ?? item.almacen?.id ?? '';
  const almName =
    item.almacenNombre ??
    item.almacen_nombre ??
    item.warehouse?.name ??
    item.almacen?.nombre ??
    'Almacén';

  const stockSeg = Number(
    item.stockSeguridad ?? item.stock_seguridad ?? item.safetyStock ?? 0,
  );
  const puntoReo = Number(
    item.puntoReorden ?? item.punto_reorden ?? item.reorderPoint ?? 0,
  );
  const stockMax = Number(
    item.stockMaximo ?? item.stock_maximo ?? item.maximumStock ?? 0,
  );
  const stockDisp = Number(item.stockDisponible ?? item.stock_disponible ?? 0);
  const stockAct = Number(
    item.stockActual ?? item.stock_actual ?? stockDisp,
  );
  const stockRes = Number(
    item.stockReservado ?? item.stock_reservado ?? 0,
  );

  return {
    filaNro: item.filaNro ?? item.fila_nro ?? undefined,
    id: item.id,
    almacenId: almId,
    almacenNombre: almName,
    sucursalId: item.sucursalId ?? item.sucursal_id,
    sucursalNombre: item.sucursalNombre ?? item.sucursal_nombre,
    productoId: prodId,
    productoNombre: prodName,
    productoSku: prodSku,
    productoCodigoBarras: item.productoCodigoBarras ?? item.producto_codigo_barras,
    categoriaId: item.categoriaId ?? item.categoria_id,
    categoriaNombre: item.categoriaNombre ?? item.categoria_nombre,
    unidadMedidaSimbolo: item.unidadMedidaSimbolo ?? item.unidad_medida_simbolo ?? 'UND',
    costoPromedio: Number(item.costoPromedio ?? item.costo_promedio ?? 0),
    precioVenta: Number(item.precioVenta ?? item.precio_venta ?? 0),
    stockActual: stockAct,
    stockReservado: stockRes,
    stockDisponible: stockDisp,
    stockSeguridad: stockSeg,
    puntoReorden: puntoReo,
    stockMaximo: stockMax,
    estadoReposicion:
      item.estadoReposicion ??
      item.estado_reposicion ??
      (stockDisp <= 0 ? 'SIN_STOCK' : stockDisp <= puntoReo ? 'REPONER' : 'OPTIMO'),
    cantidadSugerida: Number(
      item.cantidadSugerida ??
        item.cantidad_sugerida ??
        (stockDisp <= puntoReo ? Math.max(0, (stockMax || puntoReo * 2) - stockDisp) : 0),
    ),
    inversionEstimada: Number(item.inversionEstimada ?? item.inversion_estimada ?? 0),
    proveedorSugeridoId: item.proveedorSugeridoId ?? item.proveedor_sugerido_id,
    proveedorSugeridoNombre: item.proveedorSugeridoNombre ?? item.proveedor_sugerido_nombre,
    proveedorLeadTimeDias:
      item.proveedorLeadTimeDias !== null && item.proveedorLeadTimeDias !== undefined
        ? Number(item.proveedorLeadTimeDias)
        : item.proveedor_lead_time_dias
          ? Number(item.proveedor_lead_time_dias)
          : null,
    proveedorCostoCompra:
      item.proveedorCostoCompra !== null && item.proveedorCostoCompra !== undefined
        ? Number(item.proveedorCostoCompra)
        : item.proveedor_costo_compra
          ? Number(item.proveedor_costo_compra)
          : null,
    calculadoEl: item.calculadoEl ?? item.calculado_el ?? item.calculatedAt,
    // Compatibilidad:
    safetyStock: stockSeg,
    reorderPoint: puntoReo,
    maximumStock: stockMax,
    calculatedAt: item.calculadoEl ?? item.calculado_el ?? item.calculatedAt,
    product: { id: prodId, name: prodName, sku: prodSku },
    warehouse: { id: almId, name: almName },
  };
}

function normalizeAbcClassification(item: any): AbcClassification {
  const prodId =
    item.productoId ?? item.producto_id ?? item.product?.id ?? item.producto?.id ?? '';
  const prodName =
    item.productoNombre ??
    item.producto_nombre ??
    item.product?.name ??
    item.producto?.nombre ??
    'Producto';
  const prodSku =
    item.productoSku ?? item.producto_sku ?? item.product?.sku ?? item.producto?.sku ?? '';
  const clase = item.clase ?? item.classification ?? 'C';
  const valConsumo = Number(
    item.valorConsumo ?? item.valor_consumo ?? item.consumptionValue ?? 0,
  );
  const part = Number(
    item.porcentajeParticipacion ??
      item.porcentaje_participacion ??
      item.participationPercentage ??
      0,
  );
  const acum = Number(
    item.porcentajeAcumulado ?? item.porcentaje_acumulado ?? part,
  );
  const pIni =
    item.periodoInicio ?? item.periodo_inicio ?? item.periodStart ?? '';
  const pFin = item.periodoFin ?? item.periodo_fin ?? item.periodEnd ?? '';
  const calc = item.calculadoEl ?? item.calculado_el ?? item.calculatedAt;

  return {
    filaNro: item.filaNro ?? item.fila_nro ?? undefined,
    id: item.id,
    productoId: prodId,
    productoNombre: prodName,
    productoSku: prodSku,
    productoCodigoBarras: item.productoCodigoBarras ?? item.producto_codigo_barras,
    categoriaId: item.categoriaId ?? item.categoria_id,
    categoriaNombre: item.categoriaNombre ?? item.categoria_nombre,
    unidadMedidaSimbolo: item.unidadMedidaSimbolo ?? item.unidad_medida_simbolo ?? 'UND',
    costoPromedio: Number(item.costoPromedio ?? item.costo_promedio ?? 0),
    precioVenta: Number(
      item.precioVenta ?? item.precio_venta ?? item.producto?.precio_venta_base ?? 0,
    ),
    stockTotal: Number(item.stockTotal ?? item.stock_total ?? 0),
    stockDisponible: Number(item.stockDisponible ?? item.stock_disponible ?? 0),
    clase,
    classification: clase,
    valorConsumo: valConsumo,
    consumptionValue: valConsumo,
    porcentajeParticipacion: part,
    participationPercentage: part,
    porcentajeAcumulado: acum,
    periodoInicio: pIni,
    periodoFin: pFin,
    periodStart: pIni,
    periodEnd: pFin,
    calculadoEl: calc,
    calculatedAt: calc,
    product: { id: prodId, name: prodName, sku: prodSku },
  };
}

function normalizePronostico(item: any): import('./types').PronosticoDemanda {
  return {
    filaNro: Number(item.filaNro ?? item.fila_nro ?? 1),
    productoId: item.productoId ?? item.producto_id,
    productoNombre: item.productoNombre ?? item.producto_nombre ?? 'Producto sin nombre',
    productoSku: item.productoSku ?? item.producto_sku ?? 'N/A',
    productoCodigoBarras: item.productoCodigoBarras ?? item.producto_codigo_barras ?? undefined,
    categoriaId: item.categoriaId ?? item.categoria_id ?? undefined,
    categoriaNombre: item.categoriaNombre ?? item.categoria_nombre ?? 'Sin categoría',
    unidadMedidaSimbolo: item.unidadMedidaSimbolo ?? item.unidad_medida_simbolo ?? 'UND',
    costoPromedio: Number(item.costoPromedio ?? item.costo_promedio ?? 0),
    precioVenta: Number(item.precioVenta ?? item.precio_venta ?? 0),
    stockTotal: Number(item.stockTotal ?? item.stock_total ?? 0),
    stockDisponible: Number(item.stockDisponible ?? item.stock_disponible ?? 0),
    unidadesVendidasHistoricas: Number(item.unidadesVendidasHistoricas ?? item.unidades_vendidas_historicas ?? 0),
    diasConVentas: Number(item.diasConVentas ?? item.dias_con_ventas ?? 0),
    horizonteDias: Number(item.horizonteDias ?? item.horizonte_dias ?? 30),
    ventanaHistoricaDias: Number(item.ventanaHistoricaDias ?? item.ventana_historica_dias ?? 60),
    demandaDiariaPromedio: Number(item.demandaDiariaPromedio ?? item.demanda_diaria_promedio ?? 0),
    demandaProyectada: Number(item.demandaProyectada ?? item.demanda_proyectada ?? 0),
    diasCobertura: Number(item.diasCobertura ?? item.dias_cobertura ?? 999),
    fechaEstimadaQuiebre: item.fechaEstimadaQuiebre ?? item.fecha_estimada_quiebre ?? null,
    estadoPronostico: item.estadoPronostico ?? item.estado_pronostico ?? 'CUBIERTO',
    deficitProyectado: Number(item.deficitProyectado ?? item.deficit_proyectado ?? 0),
    inversionRequeridaEstimada: Number(item.inversionRequeridaEstimada ?? item.inversion_requerida_estimada ?? 0),
    nivelConfianza: item.nivelConfianza ?? item.nivel_confianza ?? 'BAJA',
    proveedorSugeridoId: item.proveedorSugeridoId ?? item.proveedor_sugerido_id ?? null,
    proveedorSugeridoNombre: item.proveedorSugeridoNombre ?? item.proveedor_sugerido_nombre ?? null,
    proveedorLeadTimeDias: item.proveedorLeadTimeDias != null ? Number(item.proveedorLeadTimeDias) : null,
    proveedorCostoCompra: item.proveedorCostoCompra != null ? Number(item.proveedorCostoCompra) : null,
    recomendacionId: item.recomendacionId ?? item.recomendacion_id ?? null,
    recomendacionEstado: item.recomendacionEstado ?? item.recomendacion_estado ?? null,
    recomendacionCantidadSugerida: item.recomendacionCantidadSugerida != null ? Number(item.recomendacionCantidadSugerida) : null,
    recomendacionConfianza: item.recomendacionConfianza != null ? Number(item.recomendacionConfianza) : null,
    recomendacionMotivo: item.recomendacionMotivo ?? item.recomendacion_motivo ?? null,
    serieHistorica: Array.isArray(item.serieHistorica)
      ? item.serieHistorica.map((s: any) => ({
          semanaAtras: Number(s.semanaAtras ?? s.semana_atras ?? 0),
          etiqueta: String(s.etiqueta ?? `Semana -${s.semana_atras}`),
          unidades: Number(s.unidades ?? 0),
        }))
      : [],
  };
}

function normalizeWarehouse(item: ApiAlmacen): Almacen {
  return {
    id: item.id,
    sucursalId: item.sucursal_id,
    nombre: item.nombre,
    tipo: item.tipo,
    descripcion: item.descripcion ?? undefined,
    activo: item.activo ?? true,
    sucursal: item.sucursal,
  };
}

function normalizeSupplier(item: ApiProveedor): Proveedor {
  return {
    id: item.id,
    nombre: item.razon_social,
    razonSocial: item.razon_social,
    ruc: item.ruc,
    correo: item.correo ?? undefined,
    telefono: item.telefono ?? undefined,
    leadTimeDias: item.lead_time_promedio_dias ?? 3,
    activo: item.activo ?? true,
  };
}

function normalizeSale(item: ApiVenta): Venta {
  return {
    id: item.id,
    numeroComprobante: item.numero_comprobante,
    tipoComprobante: 'VENTA',
    total: Number(item.total),
    fecha: item.fecha_venta ?? new Date().toISOString(),
    estado: item.estado ?? 'EMITIDA',
    detalles: (item.detalle_venta ?? []).map((detail) => ({
      id: detail.id,
      productoId: detail.producto_id,
      cantidad: detail.cantidad,
      precioUnitario: Number(detail.precio_unitario),
      subtotal: Number(detail.subtotal_linea),
      producto: detail.producto,
    })),
  };
}

export const authApi = {
  // Autentica al usuario y normaliza los negocios recibidos.
  login: async (data: { correo: string; password: string }): Promise<AuthResponse> => {
    const response = await apiFetch<ApiAuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return { ...response, negocios: normalizeBusinesses(response.negocios) };
  },

  // Crea una cuenta y devuelve su token de acceso.
  register: (data: { nombre: string; correo: string; password: string }) =>
    apiFetch<{ accessToken: string; usuario: UserProfile }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Obtiene el perfil y los negocios de la sesión activa.
  getMe: async (): Promise<AuthProfileResponse> => {
    const response = await apiFetch<ApiAuthProfileResponse>('/auth/me');
    return { ...response, negocios: normalizeBusinesses(response.negocios) };
  },
};

export const negocioApi = {
  getMyBusinesses: async () => {
    const response = await apiFetch<ApiBusinessItem[]>('/negocios');
    return normalizeBusinesses(response);
  },

  create: (data: {
    nombre: string;
    ruc: string;
    correoContacto?: string;
    telefono?: string;
    sucursalPrincipalNombre?: string;
    almacenPrincipalNombre?: string;
  }) =>
    apiFetch<{ id: string; nombre: string; ruc: string; sucursalPrincipal: any }>('/negocios', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getCurrent: () => apiFetch<any>('/negocios/actual'),
};

export const organizationApi = {
  getSucursales: async (): Promise<Sucursal[]> => {
    const response = await apiFetch<ApiSucursal[]>('/sucursales');
    return response.map((item) => ({
      id: item.id,
      nombre: item.nombre,
      direccion: item.direccion ?? undefined,
      ciudad: item.ciudad ?? undefined,
      telefono: item.telefono ?? undefined,
      almacenes: (item.almacen ?? []).map(normalizeWarehouse),
    }));
  },

  getAlmacenes: async (): Promise<Almacen[]> => {
    const response = await apiFetch<ApiAlmacen[]>('/almacenes');
    return response.map(normalizeWarehouse);
  },

  createAlmacen: (data: {
    sucursalId: string;
    nombre: string;
    tipo: Almacen['tipo'];
    descripcion?: string;
  }) =>
    apiFetch<ApiAlmacen>('/almacenes', {
      method: 'POST',
      body: JSON.stringify(data),
    }).then(normalizeWarehouse),

  getExistenciasAlmacenPaginadas: (
    almacenId: string,
    params?: {
      search?: string;
      estado?: string;
      ordenarPor?: string;
      page?: number;
      limit?: number;
    },
  ): Promise<import('./types').ExistenciasAlmacenResponse> => {
    const q = new URLSearchParams();
    if (params?.search) q.append('search', params.search);
    if (params?.estado && params.estado !== 'TODOS') q.append('estado', params.estado);
    if (params?.ordenarPor) q.append('ordenarPor', params.ordenarPor);
    if (params?.page) q.append('page', String(params.page));
    if (params?.limit) q.append('limit', String(params.limit));

    return apiFetch<import('./types').ExistenciasAlmacenResponse>(
      `/almacenes/${almacenId}/existencias?${q.toString()}`,
    );
  },
};

export const catalogApi = {
  getCategorias: () => apiFetch<Categoria[]>('/categorias'),

  createCategoria: (data: { nombre: string; descripcion?: string }) =>
    apiFetch<Categoria>('/categorias', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getUnidadesMedida: () => apiFetch<UnidadMedida[]>('/unidades-medida'),

  getProductos: async (): Promise<Producto[]> => {
    const res = await apiFetch<any>('/productos?limit=500&paginate=false');
    const list = Array.isArray(res) ? res : (res?.data ?? []);
    return list.map(normalizeProduct);
  },

  getProductosPaginados: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    categoriaId?: string;
    almacenId?: string;
    estadoStock?: string;
    claseAbc?: string;
    activo?: boolean;
    ordenarPor?: string;
  }): Promise<{ data: Producto[]; paginacion: import('./types').PaginacionProductos }> => {
    const q = new URLSearchParams();
    if (params?.page) q.append('page', String(params.page));
    if (params?.limit) q.append('limit', String(params.limit));
    if (params?.search) q.append('search', params.search);
    if (params?.categoriaId && params.categoriaId !== 'Todos') q.append('categoriaId', params.categoriaId);
    if (params?.almacenId && params.almacenId !== 'Todos') q.append('almacenId', params.almacenId);
    if (params?.estadoStock && params.estadoStock !== 'TODOS') q.append('estadoStock', params.estadoStock);
    if (params?.claseAbc && params.claseAbc !== 'TODOS') q.append('claseAbc', params.claseAbc);
    if (params?.activo !== undefined) q.append('activo', String(params.activo));
    if (params?.ordenarPor) q.append('ordenarPor', params.ordenarPor);
    q.append('paginate', 'true');

    const res = await apiFetch<any>(`/productos?${q.toString()}`);
    const items = Array.isArray(res) ? res : (res?.data ?? []);
    return {
      data: items.map(normalizeProduct),
      paginacion: res?.paginacion ?? {
        totalRegistros: items.length,
        totalPaginas: 1,
        paginaActual: params?.page || 1,
        limite: params?.limit || 10,
        tieneMas: false,
      },
    };
  },

  createProducto: (data: {
    sku: string;
    codigoBarras?: string;
    nombre: string;
    descripcion?: string;
    precioVenta?: number;
    precioVentaBase?: number;
    costoPromedio?: number;
    stockMinimo?: number;
    stockMaximo?: number;
    puntoReorden?: number;
    manejaLotes?: boolean;
    categoriaId: string;
    unidadMedidaId: string;
  }) => {
    const payload = {
      ...data,
      precioVenta: data.precioVenta ?? data.precioVentaBase,
      precioVentaBase: data.precioVentaBase ?? data.precioVenta,
    };
    return apiFetch<ApiProducto>('/productos', {
      method: 'POST',
      body: JSON.stringify(payload),
    }).then(normalizeProduct);
  },

  updateProducto: (
    id: string,
    data: Partial<{
      sku: string;
      codigoBarras: string;
      nombre: string;
      descripcion: string;
      precioVenta: number;
      precioVentaBase: number;
      costoPromedio: number;
      stockMinimo: number;
      stockMaximo: number;
      puntoReorden: number;
      manejaLotes: boolean;
      categoriaId: string;
      unidadMedidaId: string;
      activo: boolean;
    }>,
  ) => {
    const payload = {
      ...data,
      precioVenta: data.precioVenta ?? data.precioVentaBase,
      precioVentaBase: data.precioVentaBase ?? data.precioVenta,
    };
    return apiFetch<ApiProducto>(`/productos/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }).then(normalizeProduct);
  },

  createLote: (data: {
    productoId: string;
    codigoLote: string;
    fechaFabricacion?: string;
    fechaVencimiento: string;
  }) =>
    apiFetch<ApiLote>('/lotes', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getLotes: async (params?: {
    almacenId?: string;
    productoId?: string;
    estado?: string;
    search?: string;
    ordenarPor?: string;
  }): Promise<Lote[]> => {
    const query = new URLSearchParams();
    query.set('paginate', 'false');
    if (params?.almacenId && params.almacenId !== 'Todos') query.set('almacenId', params.almacenId);
    if (params?.productoId) query.set('productoId', params.productoId);
    if (params?.estado && params.estado !== 'TODOS') query.set('estado', params.estado);
    if (params?.search) query.set('search', params.search);
    if (params?.ordenarPor) query.set('ordenarPor', params.ordenarPor);

    const res = await apiFetch<any>(`/lotes?${query.toString()}`);
    const items = Array.isArray(res) ? res : (res.data || []);
    return items.map(normalizeLot);
  },

  getLotesPaginados: async (params?: {
    page?: number;
    limit?: number;
    almacenId?: string;
    productoId?: string;
    estado?: string;
    search?: string;
    ordenarPor?: string;
  }): Promise<LotesPaginadosResponse> => {
    const query = new URLSearchParams();
    query.set('paginate', 'true');
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.almacenId && params.almacenId !== 'Todos') query.set('almacenId', params.almacenId);
    if (params?.productoId) query.set('productoId', params.productoId);
    if (params?.estado && params.estado !== 'TODOS') query.set('estado', params.estado);
    if (params?.search) query.set('search', params.search);
    if (params?.ordenarPor) query.set('ordenarPor', params.ordenarPor);

    const res = await apiFetch<any>(`/lotes?${query.toString()}`);
    const rawItems = Array.isArray(res) ? res : (res.data || []);
    const data = rawItems.map(normalizeLot);
    const paginacion: PaginacionLotes = res.paginacion ?? {
      totalRegistros: data.length,
      totalPaginas: 1,
      paginaActual: params?.page ?? 1,
      limite: params?.limit ?? 10,
      tieneMas: false,
    };
    return { data, paginacion };
  },
};

export const suppliersApi = {
  getProveedores: async (): Promise<Proveedor[]> => {
    const response = await apiFetch<ApiProveedor[]>('/proveedores');
    return response.map(normalizeSupplier);
  },

  createProveedor: (data: {
    razonSocial: string;
    ruc: string;
    correo?: string;
    telefono?: string;
    leadTimePromedioDias?: number;
  }) =>
    apiFetch<ApiProveedor>('/proveedores', {
      method: 'POST',
      body: JSON.stringify(data),
    }).then(normalizeSupplier),
};

export const inventoryApi = {
  getStock: async (): Promise<StockAlmacen[]> => {
    const list = await apiFetch<any[]>('/stock');
    return (list || []).map((s: any) => ({
      id: s.id ?? '',
      almacenId: s.almacenId || s.almacen_id || '',
      productoId: s.productoId || s.producto_id || '',
      codigoExistencia: s.codigoExistencia || s.codigo_existencia || '',
      cantidad: s.cantidad !== undefined ? Number(s.cantidad) : Number(s.cantidad_actual || 0),
      cantidadReservada: Number(s.cantidadReservada ?? s.cantidad_reservada ?? 0),
      almacen: s.almacen,
      producto: s.producto
        ? {
            id: s.producto.id,
            nombre: s.producto.nombre ?? '',
            sku: s.producto.sku ?? '',
            precioVenta: Number(s.producto.precio_venta_base ?? s.producto.precioVenta ?? 0),
            costoPromedio: Number(s.producto.costo_promedio ?? s.producto.costoPromedio ?? 0),
          }
        : undefined,
    })) as StockAlmacen[];
  },

  getMovimientos: async (): Promise<Movimiento[]> => {
    const res = await apiFetch<any>('/movimientos?limit=500&paginate=false');
    const list = Array.isArray(res) ? res : (res?.data ?? []);
    return list.map(normalizeMovement);
  },

  getMovimientosPaginados: async (params?: {
    page?: number;
    limit?: number;
    tipo?: string;
    estado?: string;
    sucursalId?: string;
    almacenId?: string;
    productoId?: string;
    proveedorId?: string;
    fechaDesde?: string;
    fechaHasta?: string;
    search?: string;
    ordenarPor?: string;
  }): Promise<import('./types').MovimientosPaginadosResponse> => {
    const q = new URLSearchParams();
    if (params?.page) q.append('page', String(params.page));
    if (params?.limit) q.append('limit', String(params.limit));
    if (params?.tipo && params.tipo !== 'Todos') q.append('tipo', params.tipo);
    if (params?.estado && params.estado !== 'Todos') q.append('estado', params.estado);
    if (params?.sucursalId) q.append('sucursalId', params.sucursalId);
    if (params?.almacenId && params.almacenId !== 'Todos') q.append('almacenId', params.almacenId);
    if (params?.productoId) q.append('productoId', params.productoId);
    if (params?.proveedorId) q.append('proveedorId', params.proveedorId);
    if (params?.fechaDesde) q.append('fechaDesde', params.fechaDesde);
    if (params?.fechaHasta) q.append('fechaHasta', params.fechaHasta);
    if (params?.search) q.append('search', params.search);
    if (params?.ordenarPor) q.append('ordenarPor', params.ordenarPor);
    q.append('paginate', 'true');

    const res = await apiFetch<any>(`/movimientos?${q.toString()}`);
    const items = Array.isArray(res) ? res : (res?.data ?? []);
    return {
      data: items.map(normalizeMovement),
      paginacion: res?.paginacion ?? {
        totalRegistros: items.length,
        totalPaginas: 1,
        paginaActual: params?.page || 1,
        limite: params?.limit || 10,
        tieneMas: false,
      },
    };
  },

  getMovimiento: (id: string) =>
    apiFetch<ApiMovimiento>(`/movimientos/${id}`).then(normalizeMovement),

  createMovimiento: (data: {
    tipo: Movimiento['tipo'] | string;
    sucursalId?: string;
    motivo?: string;
    almacenOrigenId?: string;
    almacenDestinoId?: string;
    proveedorId?: string;
    completarInmediato?: boolean;
    detalles: {
      productoId: string;
      cantidad: number;
      costoUnitario?: number;
      numeroLote?: string;
      codigoLote?: string;
      fechaVencimiento?: string;
      loteId?: string;
    }[];
  }) =>
    apiFetch<ApiMovimiento>('/movimientos', {
      method: 'POST',
      body: JSON.stringify(data),
    }).then(normalizeMovement),

  updateMovimiento: (id: string, data: any) =>
    apiFetch<ApiMovimiento>(`/movimientos/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }).then(normalizeMovement),

  aprobarMovimiento: (id: string) =>
    apiFetch<ApiMovimiento>(`/movimientos/${id}/aprobar`, {
      method: 'POST',
    }).then(normalizeMovement),

  completarMovimiento: (id: string) =>
    apiFetch<ApiMovimiento>(`/movimientos/${id}/completar`, {
      method: 'POST',
    }).then(normalizeMovement),

  anularMovimiento: (id: string, motivo?: string) =>
    apiFetch<any>(`/movimientos/${id}/anular`, {
      method: 'POST',
      body: JSON.stringify({ motivo: motivo || 'Anulación solicitada por el usuario' }),
    }),
};

export const salesApi = {
  getMetodosPago: () => apiFetch<MetodoPago[]>('/metodos-pago'),

  getResumenCaja: async (params?: {
    sucursalId?: string;
    almacenId?: string;
    usuarioId?: string;
    metodoPagoId?: string;
    estado?: string;
    fechaDesde?: string;
    fechaHasta?: string;
    limite?: number;
    offset?: number;
  }): Promise<ResumenCajaData> => {
    const q = new URLSearchParams();
    if (params?.sucursalId) q.append('sucursalId', params.sucursalId);
    if (params?.almacenId) q.append('almacenId', params.almacenId);
    if (params?.usuarioId) q.append('usuarioId', params.usuarioId);
    if (params?.metodoPagoId) q.append('metodoPagoId', params.metodoPagoId);
    if (params?.estado) q.append('estado', params.estado);
    if (params?.fechaDesde) q.append('fechaDesde', params.fechaDesde);
    if (params?.fechaHasta) q.append('fechaHasta', params.fechaHasta);
    if (params?.limite) q.append('limite', String(params.limite));
    if (params?.offset !== undefined) q.append('offset', String(params.offset));
    const res = await apiFetch<any>(`/ventas/resumen-caja?${q.toString()}`);
    return {
      metricas: res?.metricas || {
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
      },
      ventas: (res?.ventas || []).map((v: any) => ({
        filaNro: v.filaNro ?? v.fila_nro ?? 1,
        id: v.id,
        numeroComprobante: v.numeroComprobante || v.numero_comprobante || 'VTA-000',
        tipoComprobante: v.tipoComprobante || v.tipo_comprobante || 'BOLETA',
        clienteNombre: v.clienteNombre || v.cliente_nombre || 'Cliente Mostrador',
        clienteDocumento: v.clienteDocumento || v.cliente_documento,
        subtotal: Number(v.subtotal ?? 0),
        impuesto: Number(v.impuesto ?? 0),
        total: Number(v.total ?? 0),
        fecha: v.fecha || v.fecha_venta || new Date().toISOString(),
        estado: v.estado ?? 'EMITIDA',
        totalUnidades: Number(v.totalUnidades ?? v.total_unidades ?? 0),
        metodosPagoResumen: v.metodosPagoResumen || v.metodos_pago_resumen || '',
        usuario: v.usuarioId ? { id: v.usuarioId, nombre: v.usuarioNombre || 'Usuario', correo: v.usuarioCorreo } : undefined,
        sucursal: v.sucursalId ? { id: v.sucursalId, nombre: v.sucursalNombre || 'Sucursal' } : undefined,
        almacen: v.almacenId ? { id: v.almacenId, nombre: v.almacenNombre || 'Almacén' } : undefined,
        detalles: [],
        pagos: [],
      })),
      paginacion: res?.paginacion || {
        totalRegistros: 0,
        limite: params?.limite || 10,
        offset: params?.offset || 0,
        totalPaginas: 0,
        paginaActual: 1,
        tieneMas: false,
      },
    };
  },

  getVentaById: async (id: string): Promise<Venta> => {
    const v = await apiFetch<any>(`/ventas/${id}`);
    const rev = v.movimiento?.other_movimiento?.[0];
    return {
      id: v.id,
      numeroComprobante: v.numero_comprobante || v.numeroComprobante || 'VTA-000',
      tipoComprobante: v.tipo_comprobante || v.tipoComprobante || 'BOLETA',
      clienteNombre: v.cliente_nombre || v.clienteNombre || 'Cliente Mostrador',
      clienteDocumento: v.cliente_documento || v.clienteDocumento,
      subtotal: Number(v.subtotal ?? 0),
      impuesto: Number(v.impuesto ?? 0),
      total: Number(v.total ?? 0),
      fecha: v.fecha_venta || v.fecha || v.created_at || new Date().toISOString(),
      estado: v.estado ?? 'EMITIDA',
      usuario: v.usuario,
      sucursal: v.sucursal,
      almacen: v.almacen,
      pagos: (v.pago_venta ?? []).map((p: any) => ({
        id: p.id,
        monto: Number(p.monto ?? 0),
        referencia: p.referencia,
        metodoPago: p.metodo_pago,
      })),
      detalles: (v.detalle_venta ?? v.detalles ?? []).map((d: any) => ({
        id: d.id,
        productoId: d.producto_id || d.productoId,
        cantidad: Number(d.cantidad ?? 1),
        precioUnitario: Number(d.precio_unitario ?? d.precioUnitario ?? 0),
        subtotal: Number(d.subtotal_linea ?? d.subtotal ?? 0),
        producto: d.producto,
      })),
      anulacion: rev
        ? {
            motivo: rev.motivo?.replace(/^REVERSIÓN \([^)]*\):\s*/, '') || rev.motivo,
            fecha: rev.fecha_aplicacion,
            usuario: rev.usuario,
          }
        : undefined,
    };
  },

  getVentas: async (): Promise<Venta[]> => {
    const list = await apiFetch<any[]>('/ventas');
    return (list ?? []).map((v: any) => {
      const rev = v.movimiento?.other_movimiento?.[0];
      return {
        id: v.id,
        numeroComprobante: v.numero_comprobante || v.numeroComprobante || 'VTA-000',
        tipoComprobante: v.tipo_comprobante || v.tipoComprobante || 'BOLETA',
        clienteNombre: v.cliente_nombre || v.clienteNombre || 'Cliente Mostrador',
        clienteDocumento: v.cliente_documento || v.clienteDocumento,
        subtotal: Number(v.subtotal ?? 0),
        impuesto: Number(v.impuesto ?? 0),
        total: Number(v.total ?? 0),
        fecha: v.fecha_venta || v.fecha || v.created_at || new Date().toISOString(),
        estado: v.estado ?? 'EMITIDA',
        usuario: v.usuario,
        sucursal: v.sucursal,
        almacen: v.almacen,
        pagos: (v.pago_venta ?? []).map((p: any) => ({
          id: p.id,
          monto: Number(p.monto ?? 0),
          referencia: p.referencia,
          metodoPago: p.metodo_pago,
        })),
        detalles: (v.detalle_venta ?? v.detalles ?? []).map((d: any) => ({
          id: d.id,
          productoId: d.producto_id || d.productoId,
          cantidad: Number(d.cantidad ?? 1),
          precioUnitario: Number(d.precio_unitario ?? d.precioUnitario ?? 0),
          subtotal: Number(d.subtotal_linea ?? d.subtotal ?? 0),
          producto: d.producto,
        })),
        anulacion: rev
          ? {
              motivo: rev.motivo?.replace(/^REVERSIÓN \([^)]*\):\s*/, '') || rev.motivo,
              fecha: rev.fecha_aplicacion,
              usuario: rev.usuario,
            }
          : undefined,
      };
    });
  },

  anularVenta: (id: string, motivo: string) =>
    apiFetch<any>(`/ventas/${id}/anular`, {
      method: 'POST',
      body: JSON.stringify({ motivo }),
    }),

  createVenta: (data: {
    almacenDespachoId: string;
    numeroComprobante?: string;
    tipoComprobante?: string;
    autoCorrelativo?: boolean;
    clienteNombre?: string;
    clienteDocumento?: string;
    descuentoGlobal?: number;
    tasaImpuesto?: number;
    detalles: {
      productoId: string;
      loteId?: string;
      cantidad: number;
      precioUnitario?: number;
      descuento?: number;
    }[];
    pagos: {
      metodoPagoId: string;
      monto: number;
      referencia?: string;
    }[];
  }) =>
    apiFetch<ApiVenta>('/ventas', {
      method: 'POST',
      body: JSON.stringify(data),
    }).then(normalizeSale),
};

export const analyticsApi = {
  getAbcClassification: async (params?: {
    clase?: string;
    categoriaId?: string;
    search?: string;
    ordenarPor?: string;
  }): Promise<AbcClassification[]> => {
    const query = new URLSearchParams();
    query.set('paginate', 'false');
    if (params?.clase && params.clase !== 'TODOS') query.set('clase', params.clase);
    if (params?.categoriaId && params.categoriaId !== 'Todos') query.set('categoriaId', params.categoriaId);
    if (params?.search) query.set('search', params.search);
    if (params?.ordenarPor) query.set('ordenarPor', params.ordenarPor);

    const res = await apiFetch<any>(`/ia/clasificacion-abc?${query.toString()}`);
    const items = Array.isArray(res) ? res : (res.data || []);
    return items.map(normalizeAbcClassification);
  },

  getAbcClassificationPaginada: async (params?: {
    page?: number;
    limit?: number;
    clase?: string;
    categoriaId?: string;
    search?: string;
    ordenarPor?: string;
  }): Promise<AbcPaginadaResponse> => {
    const query = new URLSearchParams();
    query.set('paginate', 'true');
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.clase && params.clase !== 'TODOS') query.set('clase', params.clase);
    if (params?.categoriaId && params.categoriaId !== 'Todos') query.set('categoriaId', params.categoriaId);
    if (params?.search) query.set('search', params.search);
    if (params?.ordenarPor) query.set('ordenarPor', params.ordenarPor);

    const res = await apiFetch<any>(`/ia/clasificacion-abc?${query.toString()}`);
    const rawItems = Array.isArray(res) ? res : (res.data || []);
    const data: AbcClassification[] = rawItems.map(normalizeAbcClassification);
    const metricas: MetricasAbc = res.metricas ?? {
      granTotalConsumo: data.reduce((acc: number, curr: AbcClassification) => acc + curr.consumptionValue, 0),
      totalClaseA: data.filter((d: AbcClassification) => d.classification === 'A').length,
      totalClaseB: data.filter((d: AbcClassification) => d.classification === 'B').length,
      totalClaseC: data.filter((d: AbcClassification) => d.classification === 'C').length,
    };
    const paginacion: PaginacionAbc = res.paginacion ?? {
      totalRegistros: data.length,
      totalPaginas: 1,
      paginaActual: params?.page ?? 1,
      limite: params?.limit ?? 10,
      tieneMas: false,
    };
    return { data, metricas, paginacion };
  },

  getReplenishmentPolicies: async (params?: {
    almacenId?: string;
    categoriaId?: string;
    estado?: string;
    search?: string;
    ordenarPor?: string;
  }): Promise<ReplenishmentPolicy[]> => {
    const query = new URLSearchParams();
    query.set('paginate', 'false');
    if (params?.almacenId && params.almacenId !== 'Todos') query.set('almacenId', params.almacenId);
    if (params?.categoriaId && params.categoriaId !== 'Todos') query.set('categoriaId', params.categoriaId);
    if (params?.estado && params.estado !== 'TODOS') query.set('estado', params.estado);
    if (params?.search) query.set('search', params.search);
    if (params?.ordenarPor) query.set('ordenarPor', params.ordenarPor);

    const res = await apiFetch<any>(`/ia/politicas-reposicion?${query.toString()}`);
    const items = Array.isArray(res) ? res : (res.data || []);
    return items.map(normalizeReplenishmentPolicy);
  },

  getReplenishmentPoliciesPaginadas: async (params?: {
    page?: number;
    limit?: number;
    almacenId?: string;
    categoriaId?: string;
    estado?: string;
    search?: string;
    ordenarPor?: string;
  }): Promise<PoliticasPaginadasResponse> => {
    const query = new URLSearchParams();
    query.set('paginate', 'true');
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.almacenId && params.almacenId !== 'Todos') query.set('almacenId', params.almacenId);
    if (params?.categoriaId && params.categoriaId !== 'Todos') query.set('categoriaId', params.categoriaId);
    if (params?.estado && params.estado !== 'TODOS') query.set('estado', params.estado);
    if (params?.search) query.set('search', params.search);
    if (params?.ordenarPor) query.set('ordenarPor', params.ordenarPor);

    const res = await apiFetch<any>(`/ia/politicas-reposicion?${query.toString()}`);
    const rawItems = Array.isArray(res) ? res : (res.data || []);
    const data = rawItems.map(normalizeReplenishmentPolicy);
    const paginacion: PaginacionPoliticas = res.paginacion ?? {
      totalRegistros: data.length,
      totalPaginas: 1,
      paginaActual: params?.page ?? 1,
      limite: params?.limit ?? 10,
      tieneMas: false,
    };
    return { data, paginacion };
  },

  getPronosticosPaginados: async (params?: {
    page?: number;
    limit?: number;
    productoId?: string;
    horizonteDias?: number;
    ventanaHistoricaDias?: number;
    categoriaId?: string;
    riesgoQuiebre?: string;
    search?: string;
    ordenarPor?: string;
  }): Promise<import('./types').PronosticosPaginadosResponse> => {
    const query = new URLSearchParams();
    query.set('paginate', 'true');
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.productoId) query.set('productoId', params.productoId);
    if (params?.horizonteDias) query.set('horizonteDias', String(params.horizonteDias));
    if (params?.ventanaHistoricaDias) query.set('ventanaHistoricaDias', String(params.ventanaHistoricaDias));
    if (params?.categoriaId && params.categoriaId !== 'Todos') query.set('categoriaId', params.categoriaId);
    if (params?.riesgoQuiebre && params.riesgoQuiebre !== 'TODOS') query.set('riesgoQuiebre', params.riesgoQuiebre);
    if (params?.search) query.set('search', params.search);
    if (params?.ordenarPor) query.set('ordenarPor', params.ordenarPor);

    const res = await apiFetch<any>(`/ia/pronosticos?${query.toString()}`);
    const rawItems = Array.isArray(res) ? res : (res.data || []);
    const data = rawItems.map(normalizePronostico);
    const metricas: import('./types').MetricasPronosticos = res.metricas ?? {
      totalEnRiesgoQuiebre: data.filter((d: import('./types').PronosticoDemanda) => d.estadoPronostico !== 'CUBIERTO').length,
      totalDeficitUnidades: data.reduce((acc: number, d: import('./types').PronosticoDemanda) => acc + d.deficitProyectado, 0),
      totalInversionRequerida: data.reduce((acc: number, d: import('./types').PronosticoDemanda) => acc + d.inversionRequeridaEstimada, 0),
      horizonteDias: params?.horizonteDias ?? 30,
      ventanaHistoricaDias: params?.ventanaHistoricaDias ?? 60,
    };
    const paginacion: import('./types').PaginacionPronosticos = res.paginacion ?? {
      totalRegistros: data.length,
      totalPaginas: 1,
      paginaActual: params?.page ?? 1,
      limite: params?.limit ?? 10,
      tieneMas: false,
    };
    return { data, metricas, paginacion };
  },

  decidirRecomendacion: (
    id: string,
    decision: 'ACEPTADA' | 'DESCARTADA',
    almacenDestinoId?: string,
    cantidadAjustada?: number,
  ) =>
    apiFetch<any>(`/ia/recomendaciones/${id}/decidir`, {
      method: 'POST',
      body: JSON.stringify({ decision, almacenDestinoId, cantidadAjustada }),
    }),

  updateCalculations: async (historyWindowDays = 30, targetCoverageDays = 14): Promise<AnalysisResult> => {
    const response = await apiFetch<{
      clasificacionesAbcActualizadas: number;
      politicasActualizadas: number;
      recomendacionesGeneradas: unknown[];
    }>('/ia/analizar', {
      method: 'POST',
      body: JSON.stringify({ ventanaDias: historyWindowDays, diasCoberturaObjetivo: targetCoverageDays }),
    });
    return {
      updatedClassifications: response.clasificacionesAbcActualizadas,
      updatedPolicies: response.politicasActualizadas,
      generatedRecommendations: response.recomendacionesGeneradas.length,
    };
  },
};

export const reportsApi = {
  getDashboard: async (): Promise<DashboardReporte> => {
    const now = new Date();
    const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    const [dashboard, movementsResponse, monthlySales] = await Promise.all([
      apiFetch<ApiDashboardResponse>('/reportes/dashboard'),
      apiFetch<ApiMovimiento[] | { data: ApiMovimiento[] }>('/movimientos').catch(() => []),
      apiFetch<ApiSalesReport>(
        `/reportes/ventas?fechaInicio=${encodeURIComponent(monthStart)}&fechaFin=${encodeURIComponent(today)}`,
      ).catch(() => ({ totales: { totalFacturado: 0 } })),
    ]);
    const movements = Array.isArray(movementsResponse)
      ? movementsResponse
      : (movementsResponse.data ?? []);

    return {
      resumen: {
        valor_total_inventario: Number(dashboard.inventario.valorTotalInventario ?? 0),
        unidades_disponibles: Number(dashboard.inventario.totalUnidadesFisicas ?? 0),
        productos_bajo_stock:
          Number(dashboard.alertas.productosSinStock ?? 0) +
          Number(dashboard.alertas.productosStockBajo ?? 0),
        lotes_por_vencer: Number(dashboard.alertas.lotesPorVencer ?? 0),
        ventas_hoy_monto: Number(dashboard.ventasHoy.totalVendido ?? 0),
        ventas_mes_monto: Number(monthlySales.totales.totalFacturado ?? 0),
      },
      ultimos_movimientos: movements.map(normalizeMovement),
      productos_alerta_stock: [],
      lotes_alerta_vencimiento: [],
    };
  },

  getKardex: async (productoId: string, params?: {
    almacenId?: string;
    fechaInicio?: string;
    fechaFin?: string;
    search?: string;
    lote?: string;
    page?: number;
    limit?: number;
  }): Promise<import('./types').KardexPaginadoResponse> => {
    const q = new URLSearchParams();
    if (params?.almacenId && params.almacenId !== 'Todos') q.append('almacenId', params.almacenId);
    if (params?.fechaInicio) q.append('fechaInicio', params.fechaInicio);
    if (params?.fechaFin) q.append('fechaFin', params.fechaFin);
    if (params?.search) q.append('search', params.search);
    if (params?.lote) q.append('lote', params.lote);
    if (params?.page) q.append('page', String(params.page));
    if (params?.limit) q.append('limit', String(params.limit));

    const query = q.toString() ? `?${q.toString()}` : '';
    return apiFetch<import('./types').KardexPaginadoResponse>(`/reportes/kardex/${productoId}${query}`);
  },

  getVentas: (desde?: string, hasta?: string) => {
    const q = new URLSearchParams();
    if (desde) q.append('fechaInicio', desde);
    if (hasta) q.append('fechaFin', hasta);
    const query = q.toString() ? `?${q.toString()}` : '';
    return apiFetch<any>(`/reportes/ventas${query}`);
  },

  getMermas: (desde?: string, hasta?: string) => {
    const q = new URLSearchParams();
    if (desde) q.append('fechaInicio', desde);
    if (hasta) q.append('fechaFin', hasta);
    const query = q.toString() ? `?${q.toString()}` : '';
    return apiFetch<any>(`/reportes/mermas${query}`);
  },

  ejecutarCierre: async () => {
    const response = await apiFetch<{ resultados: unknown[] }>('/cierres/ejecutar', {
      method: 'POST',
    });
    return { mensaje: 'Cierre ejecutado', registros: response.resultados.length };
  },
};

export const iamApi = {
  // Lista los miembros del negocio con su rol y estado normalizados.
  getUsuarios: async (): Promise<IamUserItem[]> => {
    const response = await apiFetch<ApiIamMember[]>('/usuarios-negocio');
    return response.map((item) => ({
      id: item.id,
      usuarioId: item.usuario.id,
      rol: {
        ...item.rol,
        nivel_jerarquia: item.rol.nivel_jerarquia ?? undefined,
      },
      activo: item.activo ?? true,
      usuario: {
        ...item.usuario,
        activo: item.activo ?? true,
      },
    }));
  },

  // Invita un usuario al negocio y le asigna un rol.
  createUsuario: (data: {
    nombre: string;
    correo: string;
    password?: string;
    rolId: string;
  }) =>
    apiFetch<ApiIamMember>('/usuarios-negocio/invitar', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Obtiene los roles disponibles para el negocio actual.
  getRoles: () => apiFetch<IamRole[]>('/roles'),
  // Obtiene el catálogo de permisos que pueden asignarse a un rol.
  getPermissions: () => apiFetch<IamPermission[]>('/roles/permisos'),
  // Crea un rol personalizado con su nivel y permisos.
  createRole: (data: {
    nombre: string;
    descripcion?: string;
    nivelJerarquia: number;
    permisoClaves: string[];
  }) => apiFetch<IamRole>('/roles', {
    method: 'POST',
    body: JSON.stringify(data),
  }),
  // Actualiza la configuración de un rol existente.
  updateRole: (id: string, data: {
    nombre?: string;
    descripcion?: string;
    nivelJerarquia?: number;
    permisoClaves?: string[];
  }) => apiFetch<IamRole>(`/roles/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  }),
};

export const purchaseOrdersApi = {
  getOrdenes: async (params?: {
    page?: number;
    limit?: number;
    sucursalId?: string;
    estado?: string;
    fechaDesde?: string;
    fechaHasta?: string;
    search?: string;
    ordenarPor?: string;
  }): Promise<import('./types').OrdenesCompraPaginadasResponse> => {
    const q = new URLSearchParams();
    if (params?.page) q.append('page', String(params.page));
    if (params?.limit) q.append('limit', String(params.limit));
    if (params?.sucursalId && params.sucursalId !== 'Todos') q.append('sucursalId', params.sucursalId);
    if (params?.estado && params.estado !== 'TODOS') q.append('estado', params.estado);
    if (params?.fechaDesde) q.append('fechaDesde', params.fechaDesde);
    if (params?.fechaHasta) q.append('fechaHasta', params.fechaHasta);
    if (params?.search) q.append('search', params.search);
    if (params?.ordenarPor) q.append('ordenarPor', params.ordenarPor);

    const query = q.toString() ? `?${q.toString()}` : '';
    return apiFetch<import('./types').OrdenesCompraPaginadasResponse>(`/ordenes-compra${query}`);
  },

  getOrdenDetalle: (id: string): Promise<import('./types').OrdenCompraDetalladaResponse> =>
    apiFetch<import('./types').OrdenCompraDetalladaResponse>(`/ordenes-compra/${id}`),

  cambiarEstado: (id: string, estado: string, observaciones?: string) =>
    apiFetch<any>(`/ordenes-compra/${id}/estado`, {
      method: 'PATCH',
      body: JSON.stringify({ estado, observaciones }),
    }),

  cambiarProveedorItem: (orderId: string, itemId: string, proveedorId: string | null) =>
    apiFetch<any>(`/ordenes-compra/${orderId}/items/${itemId}/proveedor`, {
      method: 'PATCH',
      body: JSON.stringify({ proveedorId }),
    }),

  cambiarCantidadItem: (orderId: string, itemId: string, cantidadSugerida: number) =>
    apiFetch<any>(`/ordenes-compra/${orderId}/items/${itemId}/cantidad`, {
      method: 'PATCH',
      body: JSON.stringify({ cantidadSugerida }),
    }),

  cambiarCostoItem: (orderId: string, itemId: string, costoUnitarioEstimado: number) =>
    apiFetch<any>(`/ordenes-compra/${orderId}/items/${itemId}/costo`, {
      method: 'PATCH',
      body: JSON.stringify({ costoUnitarioEstimado }),
    }),

  agregarItemAOrden: (data: {
    productoId: string;
    cantidadSugerida: number;
    proveedorId?: string | null;
    costoUnitarioEstimado?: number;
    sucursalId?: string;
    origen?: 'MANUAL' | 'SUGERENCIA_IA' | 'SISTEMA_ROP';
    recomendacionIaId?: string | null;
    notas?: string;
  }) =>
    apiFetch<{ ordenCompraId: string; codigoOrden: string; estado: string; item: any }>(
      '/ordenes-compra/items',
      {
        method: 'POST',
        body: JSON.stringify(data),
      },
    ),
};


