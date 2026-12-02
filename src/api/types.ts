export type RoleName = string;

export interface BusinessRole {
  id: string;
  nombre: RoleName;
  nivelJerarquia: number;
  permisos: string[];
}

export interface UserProfile {
  id: string;
  nombre: string;
  correo: string;
  activo?: boolean;
}

export interface BusinessItem {
  id: string;
  nombre: string;
  ruc: string;
  correoContacto?: string;
  telefono?: string;
  rol: BusinessRole;
}

export interface AuthResponse {
  accessToken: string;
  usuario: UserProfile;
  negocios: BusinessItem[];
}

export interface AuthProfileResponse {
  usuario: UserProfile;
  negocios: BusinessItem[];
}

export interface Categoria {
  id: string;
  nombre: string;
  descripcion?: string;
  activo: boolean;
}

export interface UnidadMedida {
  id: string;
  codigo: string;
  nombre: string;
  simbolo: string;
  activo: boolean;
}

export interface Producto {
  id: string;
  sku: string;
  codigoBarras?: string;
  nombre: string;
  descripcion?: string;
  precioVenta: number;
  costoPromedio: number;
  stockMinimo: number;
  stockMaximo?: number;
  puntoReorden?: number;
  manejaLotes: boolean;
  maneja_lotes?: boolean;
  categoriaId: string;
  unidadMedidaId: string;
  activo: boolean;
  categoria?: { id: string; nombre: string };
  unidadMedida?: { id: string; nombre: string; simbolo: string };
  stockTotal?: number;
  stockDisponible?: number;
  margenGananciaPorcentaje?: number;
  claseAbc?: string;
  estadoStock?: string;
  filaNro?: number;
}

export interface PaginacionProductos {
  totalRegistros: number;
  totalPaginas: number;
  paginaActual: number;
  limite: number;
  tieneMas: boolean;
}

export interface ProductosPaginadosResponse {
  data: Producto[];
  paginacion: PaginacionProductos;
}

export interface Almacen {
  id: string;
  sucursalId: string;
  nombre: string;
  descripcion?: string;
  tipo: 'PRINCIPAL' | 'EXPOSICION' | 'RECEPCION' | 'MERMAS_CUARENTENA';
  activo: boolean;
  sucursal?: { id: string; nombre: string };
  _count?: { stock_almacen: number };
}

export interface Sucursal {
  id: string;
  nombre: string;
  ciudad?: string;
  telefono?: string;
  direccion?: string;
  almacenes?: Almacen[];
}

export interface LoteAlmacenDetalle {
  almacen_id: string;
  almacen_nombre: string;
  cantidad_actual: number;
  cantidad_disponible: number;
}

export interface Lote {
  filaNro?: number;
  id: string;
  productoId: string;
  productoNombre?: string;
  productoSku?: string;
  productoCodigoBarras?: string;
  categoriaNombre?: string;
  unidadMedidaSimbolo?: string;
  numeroLote: string;
  codigoLote?: string;
  fechaVencimiento: string;
  fechaFabricacion?: string;
  diasRestantes?: number | null;
  cantidadInicial: number;
  cantidadActual?: number;
  cantidadReservada?: number;
  cantidadDisponible: number;
  costoUnitario: number;
  precioVenta?: number;
  estado: 'DISPONIBLE' | 'POR_VENCER' | 'CUARENTENA' | 'AGOTADO' | 'VENCIDO';
  estadoSanitario?: string;
  estadoCalculado?: 'DISPONIBLE' | 'POR_VENCER' | 'CUARENTENA' | 'AGOTADO' | 'VENCIDO';
  almacenResumenNombre?: string;
  almacenesDetalle?: LoteAlmacenDetalle[];
  producto?: { id: string; nombre: string; sku: string };
  almacen?: { id: string; nombre: string };
}

export interface PaginacionLotes {
  totalRegistros: number;
  totalPaginas: number;
  paginaActual: number;
  limite: number;
  tieneMas: boolean;
}

export interface LotesPaginadosResponse {
  data: Lote[];
  paginacion: PaginacionLotes;
}

export interface StockAlmacen {
  id: string;
  almacenId: string;
  productoId: string;
  codigoExistencia: string;
  cantidad: number;
  cantidadReservada?: number;
  almacen?: { id: string; nombre: string };
  producto?: { id: string; nombre: string; sku: string; precioVenta: number; costoPromedio: number };
}

export interface ExistenciaAlmacenItem {
  filaNro: number;
  stockId: string;
  almacenId: string;
  almacenNombre: string;
  almacenTipo: string;
  productoId: string;
  productoNombre: string;
  productoSku: string;
  productoCodigoBarras?: string | null;
  categoriaNombre: string;
  unidadMedidaSimbolo: string;
  costoPromedio: number;
  precioVenta: number;
  codigoExistencia: string;
  cantidadActual: number;
  cantidadReservada: number;
  cantidadDisponible: number;
  loteId?: string | null;
  codigoLote?: string | null;
  fechaFabricacion?: string | null;
  fechaVencimiento?: string | null;
  diasRestantes?: number | null;
  estadoExistencia: 'DISPONIBLE' | 'POR_VENCER' | 'VENCIDO' | 'CUARENTENA' | 'SIN_STOCK';
}

export interface PaginacionExistenciasAlmacen {
  totalRegistros: number;
  totalPaginas: number;
  paginaActual: number;
  limite: number;
  tieneMas: boolean;
}

export interface ExistenciasAlmacenResponse {
  data: ExistenciaAlmacenItem[];
  paginacion: PaginacionExistenciasAlmacen;
}

export interface Proveedor {
  id: string;
  nombre: string;
  razonSocial?: string;
  ruc: string;
  correo?: string;
  telefono?: string;
  leadTimeDias: number;
  activo: boolean;
}

export type MovimientoTipo =
  | 'ENTRADA_COMPRA'
  | 'SALIDA_VENTA'
  | 'TRASLADO_INTERNO'
  | 'SALIDA_MERMA'
  | 'AJUSTE_INVENTARIO';

export type MovimientoEstado = 'BORRADOR' | 'APROBADO' | 'COMPLETADO' | 'ANULADO';

export interface MovimientoDetalle {
  id: string;
  productoId: string;
  cantidad: number;
  costoUnitario: number;
  producto?: { id: string; nombre: string; sku: string };
  lote?: { id: string; codigoLote: string; fechaVencimiento?: string };
  producto_lote?: { id: string; codigo_lote: string; fecha_vencimiento?: string };
}

export interface Movimiento {
  id: string;
  tipo: MovimientoTipo;
  estado: MovimientoEstado;
  motivo?: string;
  fecha: string;
  fechaRegistro?: string;
  fechaAplicacion?: string;
  almacenOrigenId?: string;
  almacenDestinoId?: string;
  almacenOrigen?: { id: string; nombre: string; tipo?: string };
  almacenDestino?: { id: string; nombre: string; tipo?: string };
  proveedorId?: string;
  proveedor?: { id: string; razonSocial?: string; razon_social?: string; ruc?: string; nombre?: string };
  usuario?: { id: string; nombre: string; correo?: string };
  codigoTransferencia?: string;
  movimientoReversoId?: string;
  totalItems?: number;
  totalUnidades?: number;
  costoTotalMovimiento?: number;
  filaNro?: number;
  detalles: MovimientoDetalle[];
  detalle_movimiento?: any[];
}

export interface PaginacionMovimientos {
  totalRegistros: number;
  totalPaginas: number;
  paginaActual: number;
  limite: number;
  tieneMas: boolean;
}

export interface MovimientosPaginadosResponse {
  data: Movimiento[];
  paginacion: PaginacionMovimientos;
}

export interface MetodoPago {
  id: string;
  codigo: string;
  nombre: string;
  activo: boolean;
}

export interface VentaDetalle {
  id: string;
  productoId: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
  producto?: { id: string; nombre: string; sku: string };
}

export interface MetricasCaja {
  totalVentasEmitidas: number;
  subtotalNeto: number;
  impuestoTotal: number;
  montoTotalFacturado: number;
  montoEfectivo: number;
  montoTarjetas: number;
  montoBilleteras: number;
  montoTotalDigital: number;
  totalVentasAnuladas: number;
  montoTotalAnulado: number;
  periodoDesde?: string;
  periodoHasta?: string;
}

export interface PaginacionVentas {
  totalRegistros: number;
  limite: number;
  offset: number;
  totalPaginas: number;
  paginaActual: number;
  tieneMas: boolean;
}

export interface ResumenCajaData {
  metricas: MetricasCaja;
  ventas: Venta[];
  paginacion: PaginacionVentas;
}

export interface Venta {
  filaNro?: number;
  id: string;
  numeroComprobante: string;
  tipoComprobante: string;
  clienteNombre?: string;
  clienteDocumento?: string;
  subtotal?: number;
  impuesto?: number;
  total: number;
  fecha: string;
  estado: string;
  totalUnidades?: number;
  metodosPagoResumen?: string;
  usuario?: { id: string; nombre: string; correo?: string };
  sucursal?: { id: string; nombre: string };
  almacen?: { id: string; nombre: string };
  pagos?: {
    id: string;
    monto: number;
    referencia?: string;
    metodoPago?: { id?: string; nombre: string };
  }[];
  detalles: VentaDetalle[];
  anulacion?: {
    motivo: string;
    fecha: string;
    usuario?: { id: string; nombre: string; correo?: string };
  };
}

export interface AbcClassification {
  filaNro?: number;
  id: string;
  productoId?: string;
  productoNombre?: string;
  productoSku?: string;
  productoCodigoBarras?: string;
  categoriaId?: string;
  categoriaNombre?: string;
  unidadMedidaSimbolo?: string;
  costoPromedio?: number;
  precioVenta?: number;
  stockTotal?: number;
  stockDisponible?: number;
  clase?: 'A' | 'B' | 'C';
  classification: 'A' | 'B' | 'C';
  valorConsumo?: number;
  consumptionValue: number;
  porcentajeParticipacion?: number;
  participationPercentage: number;
  porcentajeAcumulado?: number;
  periodoInicio?: string;
  periodoFin?: string;
  periodStart: string;
  periodEnd: string;
  calculadoEl?: string;
  calculatedAt?: string;
  product: { id: string; name: string; sku?: string };
}

export interface MetricasAbc {
  granTotalConsumo: number;
  totalClaseA: number;
  totalClaseB: number;
  totalClaseC: number;
}

export interface PaginacionAbc {
  totalRegistros: number;
  totalPaginas: number;
  paginaActual: number;
  limite: number;
  tieneMas: boolean;
}

export interface AbcPaginadaResponse {
  data: AbcClassification[];
  metricas: MetricasAbc;
  paginacion: PaginacionAbc;
}

export interface ReplenishmentPolicy {
  filaNro?: number;
  id: string;
  almacenId?: string;
  almacenNombre?: string;
  sucursalId?: string;
  sucursalNombre?: string;
  productoId?: string;
  productoNombre?: string;
  productoSku?: string;
  productoCodigoBarras?: string;
  categoriaId?: string;
  categoriaNombre?: string;
  unidadMedidaSimbolo?: string;
  costoPromedio?: number;
  precioVenta?: number;
  stockActual?: number;
  stockReservado?: number;
  stockDisponible?: number;
  stockSeguridad?: number;
  puntoReorden?: number;
  stockMaximo?: number;
  estadoReposicion?: 'SIN_STOCK' | 'REPONER' | 'OPTIMO' | 'SOBRESTOCK';
  cantidadSugerida?: number;
  inversionEstimada?: number;
  proveedorSugeridoId?: string;
  proveedorSugeridoNombre?: string;
  proveedorLeadTimeDias?: number | null;
  proveedorCostoCompra?: number | null;
  calculadoEl?: string;
  // Compatibilidad anterior
  product: { id: string; name: string; sku?: string };
  warehouse: { id: string; name: string };
  safetyStock: number;
  reorderPoint: number;
  maximumStock: number;
  calculatedAt?: string;
}

export interface PaginacionPoliticas {
  totalRegistros: number;
  totalPaginas: number;
  paginaActual: number;
  limite: number;
  tieneMas: boolean;
}

export interface PoliticasPaginadasResponse {
  data: ReplenishmentPolicy[];
  paginacion: PaginacionPoliticas;
}

export interface SerieHistoricaPunto {
  semanaAtras: number;
  etiqueta: string;
  unidades: number;
}

export interface PronosticoDemanda {
  filaNro: number;
  productoId: string;
  productoNombre: string;
  productoSku: string;
  productoCodigoBarras?: string;
  categoriaId?: string;
  categoriaNombre: string;
  unidadMedidaSimbolo: string;
  costoPromedio: number;
  precioVenta: number;
  stockTotal: number;
  stockDisponible: number;
  unidadesVendidasHistoricas: number;
  diasConVentas: number;
  horizonteDias: number;
  ventanaHistoricaDias: number;
  demandaDiariaPromedio: number;
  demandaProyectada: number;
  diasCobertura: number;
  fechaEstimadaQuiebre?: string | null;
  estadoPronostico: 'TODOS' | 'QUIEBRE_INMINENTE' | 'SIN_STOCK' | 'CUBIERTO';
  deficitProyectado: number;
  inversionRequeridaEstimada: number;
  nivelConfianza: 'ALTA' | 'MEDIA' | 'BAJA';
  proveedorSugeridoId?: string | null;
  proveedorSugeridoNombre?: string | null;
  proveedorLeadTimeDias?: number | null;
  proveedorCostoCompra?: number | null;
  recomendacionId?: string | null;
  recomendacionEstado?: 'PENDIENTE' | 'ACEPTADA' | 'DESCARTADA' | null;
  recomendacionCantidadSugerida?: number | null;
  recomendacionConfianza?: number | null;
  recomendacionMotivo?: string | null;
  serieHistorica: SerieHistoricaPunto[];
}

export interface MetricasPronosticos {
  totalEnRiesgoQuiebre: number;
  totalDeficitUnidades: number;
  totalInversionRequerida: number;
  horizonteDias: number;
  ventanaHistoricaDias: number;
}

export interface PaginacionPronosticos {
  totalRegistros: number;
  totalPaginas: number;
  paginaActual: number;
  limite: number;
  tieneMas: boolean;
}

export interface PronosticosPaginadosResponse {
  data: PronosticoDemanda[];
  metricas: MetricasPronosticos;
  paginacion: PaginacionPronosticos;
}

export interface AnalysisResult {
  updatedClassifications: number;
  updatedPolicies: number;
  generatedRecommendations: number;
}

export interface DashboardReporte {
  resumen: {
    valor_total_inventario: number;
    unidades_disponibles: number;
    productos_bajo_stock: number;
    lotes_por_vencer: number;
    ventas_hoy_monto: number;
    ventas_mes_monto: number;
  };
  ultimos_movimientos: Movimiento[];
  productos_alerta_stock: {
    producto_id: string;
    nombre: string;
    sku: string;
    stock_actual: number;
    stock_minimo: number;
    almacen: string;
  }[];
  lotes_alerta_vencimiento: {
    lote_id: string;
    producto: string;
    numero_lote: string;
    fecha_vencimiento: string;
    dias_restantes: number;
    cantidad_disponible: number;
    almacen: string;
  }[];
  ventas_ultimos_dias?: {
    fecha: string;
    monto: number;
    cantidad: number;
  }[];
}

export interface IamUserItem {
  id: string;
  usuarioId: string;
  rol: RoleName | { id: string; nombre: string; nivel_jerarquia?: number };
  activo: boolean;
  usuario: {
    id: string;
    nombre: string;
    correo: string;
    activo: boolean;
  };
}

export interface IamRole {
  id: string;
  nombre: string;
  descripcion?: string;
  nivel_jerarquia?: number;
  negocio_id?: string | null;
  esGlobal?: boolean;
  permisos: string[];
}

export interface IamPermission {
  id: string;
  clave: string;
  descripcion: string;
}

export interface LineaKardexDetalle {
  filaNro: number;
  movimientoId?: string | null;
  fecha: string;
  tipo: string;
  motivo: string;
  codigoTransferencia?: string | null;
  sucursal?: string | null;
  almacenOrigen?: string | null;
  almacenDestino?: string | null;
  proveedor?: string | null;
  lote?: string | null;
  loteVencimiento?: string | null;
  entrada: {
    cantidad: number;
    costoUnitario: number;
    total: number;
  };
  salida: {
    cantidad: number;
    costoUnitario: number;
    total: number;
  };
  saldo: {
    cantidad: number;
    costoPromedio: number;
    valorTotal: number;
  };
  esSaldoInicial: boolean;
}

export interface KardexPaginadoResponse {
  producto: {
    id: string;
    nombre: string;
    sku: string;
    costoPromedioActual: number;
    precioVentaBase: number;
  };
  filtroAplicado: any;
  resumen: {
    saldoInicial: { cantidad: number; valorTotal: number };
    totalEntradas: { cantidad: number; valorTotal: number };
    totalSalidas: { cantidad: number; valorTotal: number };
    saldoFinal: { cantidad: number; costoPromedio: number; valorTotal: number };
  };
  totalMovimientos: number;
  lineasKardex: LineaKardexDetalle[];
  todasLasLineas?: LineaKardexDetalle[];
  paginacion: {
    totalRegistros: number;
    totalPaginas: number;
    paginaActual: number;
    limite: number;
    tieneMas: boolean;
  };
}

export type OrdenCompraEstado = 'PENDIENTE' | 'APROBADA' | 'PROCESADA' | 'CANCELADA';
export type DetalleOrdenOrigen = 'IA' | 'MANUAL';

export interface OrdenCompraItemResumen {
  id: string;
  codigoOrden: string;
  fechaPlanificacion: string;
  estado: OrdenCompraEstado;
  observaciones?: string | null;
  sucursal: { id: string; nombre: string };
  usuarioCreador: { id: string; nombre: string; correo: string };
  createdAt: string;
  updatedAt: string;
  metricas: {
    totalItems: number;
    totalUnidades: number;
    montoTotalEstimado: number;
    totalProveedoresDistintos: number;
  };
}

export interface DetalleOrdenCompraItem {
  id: string;
  productoId: string;
  productoNombre: string;
  productoSku: string;
  productoCodigoBarras?: string | null;
  categoriaNombre: string;
  unidadMedida: string;
  cantidadSugerida: number;
  costoUnitarioEstimado: number;
  subtotalEstimado: number;
  origen: DetalleOrdenOrigen;
  recomendacionIa?: {
    id: string;
    confianza: number;
    motivo?: string | null;
  } | null;
  notas?: string | null;
  createdAt: string;
}

export interface GrupoProveedorOrden {
  proveedor: {
    id: string | null;
    razonSocial: string;
    ruc?: string | null;
    telefono?: string | null;
    correo?: string | null;
    leadTimeDias?: number | null;
  };
  items: DetalleOrdenCompraItem[];
  subtotalGrupo: number;
  totalUnidadesGrupo: number;
}

export interface OrdenCompraDetalladaResponse {
  id: string;
  codigoOrden: string;
  fechaPlanificacion: string;
  estado: OrdenCompraEstado;
  observaciones?: string | null;
  sucursal: { id: string; nombre: string };
  usuarioCreador: { id: string; nombre: string; correo: string };
  createdAt: string;
  updatedAt: string;
  resumen: {
    totalItems: number;
    totalUnidades: number;
    montoTotalEstimado: number;
    totalGruposProveedores: number;
  };
  gruposPorProveedor: GrupoProveedorOrden[];
  itemsPlano: any[];
}

export interface OrdenesCompraPaginadasResponse {
  data: OrdenCompraItemResumen[];
  paginacion: {
    totalRegistros: number;
    totalPaginas: number;
    paginaActual: number;
    limite: number;
    tieneMas: boolean;
  };
}


