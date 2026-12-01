export type Role = 
  | 'Administrador' 
  | 'Vendedor' 
  | 'Técnico' 
  | 'Cliente' 
  | 'Tienda en línea' 
  | 'Secretaria Facturista'
  | 'Proveedor';

export type Branch = 'Helios' | 'San Andrés' | 'Industrial' | 'Sur Poniente';
export type WarehouseName = 'Bodega 1' | 'Bodega 2';
export type LocationName = Branch | WarehouseName;

export interface SystemUser {
  id: string;
  username: string;
  password?: string;
  name: string;
  role: Role;
  branch: Branch;
  createdAt: string;
  permissions?: string[];
  isActive?: boolean;
  approvalStatus?: 'APROBADO' | 'PENDIENTE' | 'RECHAZADO';
  supplierBrand?: string; // If role === 'Proveedor', limits view to their brand
}

export interface Sucursal {
  id: string;
  nombre: Branch;
  direccion?: string;
  telefono?: string;
  created_at: string;
}

export interface Cliente {
  id: string;
  nombre: string;
  rfc?: string;
  telefono?: string;
  direccion?: string;
  placa_vehiculo: string;
  sucursal_registro_id: Branch;
  created_at: string;
  updated_at: string;
  isActive?: boolean;
}

export type StatusColor = 'verde' | 'amarillo' | 'rojo';

export interface InspectionPoint {
  label: string;
  status: StatusColor;
  icon: string;
}

export interface InspectionData {
  tires: {
    fl: { depth: number; psi: number };
    fr: { depth: number; psi: number };
    rl: { depth: number; psi: number };
    rr: { depth: number; psi: number };
  };
  checklist: InspectionPoint[];
  completedAt?: string;
}

export interface VehicleEntry {
  id: string;
  plate: string;
  brand: string;
  model: string;
  reason: string;
  status: 'recepcion' | 'taller' | 'inspeccionada' | 'listo';
  entryTime: string;
  branch: Branch;
  inspection?: InspectionData;
}

export type TireCategory = 'Nueva' | 'Seminueva' | 'Rines';

export interface Tire {
  id: string;
  code?: string; // Código Excel ej. '62', '63', '64'
  brand: string; // ej. Tornel, Roadwing, Sunfull, Maximo, Antares, Goodyear, Michelin
  model: string; // ej. Classic Cara Blanca, RW-02, Max Terra M/T
  category?: TireCategory;
  width: number;
  profile: number;
  rim: number;
  size: string; // ej. '185/75R14', '185/14C', '11R22.5', '31x10.50R15'
  price: number; // Precio Mostrador / Lista
  price1?: number; // Precio 1 (Contado / Distribuidor)
  price2?: number; // Precio 2 (Lista / Mostrador)
  priceDistributor?: number; // Precio neto distribuidor
  msiPrice?: number; // Precio o cuota mensual MSI
  stock: number; // Existencia total física
  branchStocks: Record<Branch, number>; // Físico por sucursal
  warehouseStocks?: Record<WarehouseName, number>; // Físico por bodega
  reservedStocks?: Record<Branch, number>; // Apartadas por sucursal
  warehouseReservedStocks?: Record<WarehouseName, number>; // Apartadas por bodega
  totalReserved?: number; // Total apartadas
  availableStock?: number; // Total disponibles = stock - totalReserved
  local?: string; // Ubicación anaquel/pasillo ej. 'A-12', 'B-04'
  min?: number; // Stock Mínimo para alertas
  max?: number; // Stock Máximo para compras
  incoming?: number; // Piezas en camino de proveedor
  incomingDate?: string; // Fecha estimada de llegada
  isLT?: boolean; // Light Truck / Camioneta
  plyRating?: string; // Capas: '6PR', '8PR', '10PR', '14PR', '16PR'
  loadSpeedIndex?: string; // ej. '102/100R', '104/102Q', '146/143M'
  tireType?: 'Auto' | 'Camioneta LT' | 'Camión' | 'Flotación' | 'Agrícola' | 'Rines';
  discount?: number;
  image: string;
  imageFront?: string; // Vista frontal (diseño de piso)
  imageProfile?: string; // Vista de perfil (costado y letras)
  isActive?: boolean;
}

export type MovementType = 'Entrada' | 'Salida';

export interface InventoryMovement {
  id: string;
  tireId: string;
  type: MovementType;
  quantity: number;
  reason: string;
  branch: Branch;
  date: string;
  user: string;
}

export type TransferStatus = 'EN TRÁNSITO' | 'RECIBIDO' | 'DISCREPANCIA' | 'CANCELADO';

export interface StockTransfer {
  id: string;
  folio: string; // ej. 'TR-2026-0042'
  tireId: string;
  tireCode?: string;
  tireDesc: string;
  fromBranch: Branch | WarehouseName;
  toBranch: Branch | WarehouseName;
  quantity: number;
  status: TransferStatus;
  sentDate: string;
  sentUser: string;
  receivedDate?: string;
  receivedUser?: string;
  notes?: string;
}

export interface SupplierOrder {
  id: string;
  folio: string; // ej. 'PED-2026-0105'
  supplier: string; // Marca o Proveedor
  items: Array<{
    tireId: string;
    code: string;
    measure: string;
    brand: string;
    quantity: number;
  }>;
  targetBranch: Branch | WarehouseName;
  orderDate: string;
  estimatedArrival: string; // Fecha prometida (+1 día margen cliente)
  status: 'COTIZADO' | 'PAGADO_EN_CAMINO' | 'RECIBIDO';
  carrier?: string;
  registeredBy: string;
}

export interface PhysicalInventoryAudit {
  id: string;
  auditNumber: string;
  date: string;
  branch: Branch | WarehouseName;
  status: 'CONGELADO' | 'EN_CONTEO' | 'FINALIZADO';
  frozenAt: string;
  frozenBy: string;
  items: Array<{
    tireId: string;
    code: string;
    measure: string;
    brand: string;
    systemStock: number;
    countedStock: number;
    difference: number;
    notes?: string;
  }>;
  totalSystem: number;
  totalCounted: number;
  totalDifference: number;
}

export interface ExchangeRate {
  rate: number;
  lastUpdate: string;
}

export type NoteType = 'Venta' | 'Apartado' | 'Pedido' | 'Credito';
export type NoteStatus = 'Pendiente' | 'Pagado' | 'En Taller' | 'Listo para Entrega' | 'Finalizado';

export interface NoteItem {
  id: string;
  type: 'Producto' | 'Servicio';
  itemId: string;
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
  image?: string;
}

export interface ServiceNote {
  id: string;
  folio: string;
  type: NoteType;
  status: NoteStatus;
  clienteId: string;
  clienteNombre: string;
  clientePlaca: string;
  clienteTelefono?: string;
  branch: Branch;
  items: NoteItem[];
  subtotal: number;
  iva: number;
  total: number;
  anticipo?: number;
  saldoRestante?: number;
  fechaLimite?: string; // YYYY-MM-DD para apartados
  exchangeRate: number;
  createdAt: string;
  updatedAt: string;
  vendedor: string;
}

export type ApartadoStatus = 'VIGENTE' | 'LIQUIDADO' | 'CANCELADO' | 'VENCIDO';

export interface ApartadoRecord {
  id: string;
  folio: string; // ej. 'AP-2026-0012' o 'MF-1005'
  noteId?: string;
  tireId: string;
  tireCode?: string;
  tireDesc: string;
  branch: Branch | WarehouseName;
  quantity: number;
  clienteId: string;
  clienteNombre: string;
  clienteTelefono?: string;
  clientePlaca: string;
  unitPrice: number;
  total: number;
  anticipo: number;
  saldoRestante: number;
  fechaLimite: string; // YYYY-MM-DD
  status: ApartadoStatus;
  vendedor: string;
  createdAt: string;
  liquidatedAt?: string;
  cancelledAt?: string;
  notes?: string;
}

export interface FinanceMovement {
  id: string;
  type: 'Ingreso' | 'Egreso';
  category: 'Venta' | 'Servicio' | 'Proveedor' | 'Gasto Operativo';
  amount: number;
  description: string;
  date: string;
  branch: Branch;
  status: 'Completado' | 'Pendiente' | 'Vencido';
}

export interface AccountReceivable {
  id: string;
  noteId: string;
  clienteId: string;
  clienteNombre: string;
  total: number;
  saldo: number;
  dueDate: string;
  lastPaymentDate?: string;
  status: 'Al Corriente' | 'Atrasado';
  isActive?: boolean;
}

export interface AccountPayable {
  id: string;
  supplier: string;
  amount: number;
  dueDate: string;
  description: string;
  status: 'Pendiente' | 'Pagado' | 'Vencido';
  isActive?: boolean;
}

export interface AuditLog {
  id: string;
  userId: string;
  userName: string;
  action: string;
  entity: string;
  entityId: string;
  timestamp: string;
  branch: Branch;
  details: string;
}

export interface Service {
  id: string;
  name: string;
  price: number;
  duration: string;
  status: 'pending' | 'completed' | 'in-progress';
  customer: string;
}

export interface Sale {
  id: string;
  date: string;
  amount: number;
  items: string[];
  seller: string;
}

export interface TPMS {
  id: string;
  name: string;
  price: number;
  stock: number;
}

export interface MercadoPagoConfig {
  publicKey: string;
  accessToken: string;
  isActive: boolean;
  isSandbox: boolean;
  businessName?: string;
  allowMsi?: boolean;
  minMsiAmount?: number;
}
