import { 
  Tire, 
  AuditLog, 
  Branch, 
  AccountReceivable, 
  AccountPayable, 
  Cliente, 
  SystemUser, 
  WarehouseName, 
  MercadoPagoConfig, 
  ServiceNote,
  StockTransfer,
  SupplierOrder,
  PhysicalInventoryAudit
} from '../types';
import { 
  TIRES, 
  MOCK_AUDIT, 
  MOCK_CXC, 
  MOCK_CXP, 
  MOCK_CLIENTES, 
  MOCK_NOTES, 
  MOCK_TRANSFERS, 
  MOCK_SUPPLIER_ORDERS 
} from '../constants';

const TIRES_STORAGE_KEY = 'multillantas_tires_v4';
const AUDIT_STORAGE_KEY = 'multillantas_audit_v2';
const TRANSFERS_STORAGE_KEY = 'multillantas_transfers_v2';
const SUPPLIER_ORDERS_STORAGE_KEY = 'multillantas_orders_v2';
const AUDITS_STORAGE_KEY = 'multillantas_audits_v2';

export const getTires = (): Tire[] => {
  if (typeof window === 'undefined') return TIRES;
  const stored = localStorage.getItem(TIRES_STORAGE_KEY);
  
  const validateStocks = (list: Tire[]): Tire[] => {
    return list.map((t) => {
      const branchStocks: Record<Branch, number> = {
        'Helios': t.branchStocks?.['Helios'] ?? 0,
        'San Andrés': t.branchStocks?.['San Andrés'] ?? 0,
        'Industrial': t.branchStocks?.['Industrial'] ?? 0,
        'Sur Poniente': t.branchStocks?.['Sur Poniente'] ?? 0,
      };
      const warehouseStocks: Record<WarehouseName, number> = {
        'Bodega 1': t.warehouseStocks?.['Bodega 1'] ?? 0,
        'Bodega 2': t.warehouseStocks?.['Bodega 2'] ?? 0,
      };
      const totalStock = Object.values(branchStocks).reduce((a, b) => a + b, 0) +
        Object.values(warehouseStocks).reduce((a, b) => a + b, 0);

      return {
        ...t,
        branchStocks,
        warehouseStocks,
        stock: totalStock,
        min: t.min ?? 2,
        max: t.max ?? 12,
        price1: t.price1 ?? 0,
        price2: t.price2 ?? t.price,
        local: t.local ?? 'A-01'
      };
    });
  };

  if (!stored) {
    const validated = validateStocks(TIRES);
    localStorage.setItem(TIRES_STORAGE_KEY, JSON.stringify(validated));
    return validated;
  }
  try {
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed) || parsed.length < 5) {
      const validated = validateStocks(TIRES);
      localStorage.setItem(TIRES_STORAGE_KEY, JSON.stringify(validated));
      return validated;
    }
    return validateStocks(parsed);
  } catch (e) {
    return validateStocks(TIRES);
  }
};

export const saveTires = (tires: Tire[]) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem(TIRES_STORAGE_KEY, JSON.stringify(tires));
    window.dispatchEvent(new Event('multillantas_state_update'));
  }
};

export const resetCatalogTires = (): Tire[] => {
  if (typeof window !== 'undefined') {
    localStorage.setItem(TIRES_STORAGE_KEY, JSON.stringify(TIRES));
    window.dispatchEvent(new Event('multillantas_state_update'));
  }
  return TIRES;
};

export const updateTireStock = (
  tireId: string,
  branch: Branch,
  delta: number,
  user: string = 'Sistema',
  reason: string = 'Movimiento de inventario'
): boolean => {
  const tires = getTires();
  const updated = tires.map(t => {
    if (t.id === tireId) {
      const bStocks = { ...t.branchStocks };
      const current = bStocks[branch] || 0;
      bStocks[branch] = Math.max(0, current + delta);
      return {
        ...t,
        stock: Math.max(0, t.stock + delta),
        branchStocks: bStocks
      };
    }
    return t;
  });
  saveTires(updated);
  addAuditLog(user, delta < 0 ? 'Salida Stock' : 'Entrada Stock', 'Tire', tireId, branch, reason);
  return true;
};

// STOCK TRANSFERS (EN TRÁNSITO -> RECIBIDO)
export const getStockTransfers = (): StockTransfer[] => {
  if (typeof window === 'undefined') return MOCK_TRANSFERS;
  const stored = localStorage.getItem(TRANSFERS_STORAGE_KEY);
  if (!stored) {
    localStorage.setItem(TRANSFERS_STORAGE_KEY, JSON.stringify(MOCK_TRANSFERS));
    return MOCK_TRANSFERS;
  }
  try {
    return JSON.parse(stored);
  } catch (e) {
    return MOCK_TRANSFERS;
  }
};

export const saveStockTransfers = (transfers: StockTransfer[]) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem(TRANSFERS_STORAGE_KEY, JSON.stringify(transfers));
    window.dispatchEvent(new Event('multillantas_state_update'));
  }
};

// SUPPLIER ORDERS (EN CAMINO)
export const getSupplierOrders = (): SupplierOrder[] => {
  if (typeof window === 'undefined') return MOCK_SUPPLIER_ORDERS;
  const stored = localStorage.getItem(SUPPLIER_ORDERS_STORAGE_KEY);
  if (!stored) {
    localStorage.setItem(SUPPLIER_ORDERS_STORAGE_KEY, JSON.stringify(MOCK_SUPPLIER_ORDERS));
    return MOCK_SUPPLIER_ORDERS;
  }
  try {
    return JSON.parse(stored);
  } catch (e) {
    return MOCK_SUPPLIER_ORDERS;
  }
};

export const saveSupplierOrders = (orders: SupplierOrder[]) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem(SUPPLIER_ORDERS_STORAGE_KEY, JSON.stringify(orders));
    window.dispatchEvent(new Event('multillantas_state_update'));
  }
};

// PHYSICAL INVENTORY AUDITS (CONGELADO Y MATCH)
export const getPhysicalAudits = (): PhysicalInventoryAudit[] => {
  if (typeof window === 'undefined') return [];
  const stored = localStorage.getItem(AUDITS_STORAGE_KEY);
  if (!stored) return [];
  try {
    return JSON.parse(stored);
  } catch (e) {
    return [];
  }
};

export const savePhysicalAudits = (audits: PhysicalInventoryAudit[]) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem(AUDITS_STORAGE_KEY, JSON.stringify(audits));
    window.dispatchEvent(new Event('multillantas_state_update'));
  }
};

// OPERATIONAL CONTROL PHYSICAL COUNTS
export interface PhysicalCountRecord {
  id: string;
  timestamp: string;
  date?: string;
  branch: Branch;
  user: string;
  items: Array<{
    tireId: string;
    brand: string;
    size: string;
    theoretical: number;
    physical: number;
    discrepancy: number;
  }>;
}

const PHYSICAL_COUNTS_STORAGE_KEY = 'multillantas_physical_counts_v1';

export const getPhysicalCounts = (): PhysicalCountRecord[] => {
  if (typeof window === 'undefined') return [];
  const stored = localStorage.getItem(PHYSICAL_COUNTS_STORAGE_KEY);
  if (!stored) return [];
  try {
    return JSON.parse(stored);
  } catch (e) {
    return [];
  }
};

export const savePhysicalCount = (data: {
  branch: Branch;
  user: string;
  items: Array<{
    tireId: string;
    brand: string;
    size: string;
    theoretical: number;
    physical: number;
    discrepancy: number;
  }>;
}): PhysicalCountRecord => {
  const existing = getPhysicalCounts();
  const now = new Date().toISOString();
  const record: PhysicalCountRecord = {
    id: 'PC-' + Date.now(),
    timestamp: now,
    date: now,
    branch: data.branch,
    user: data.user,
    items: data.items,
  };
  const updated = [record, ...existing];
  if (typeof window !== 'undefined') {
    localStorage.setItem(PHYSICAL_COUNTS_STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new Event('multillantas_state_update'));
  }
  return record;
};

export const deletePhysicalCount = (id: string) => {
  const existing = getPhysicalCounts();
  const updated = existing.filter(c => c.id !== id);
  if (typeof window !== 'undefined') {
    localStorage.setItem(PHYSICAL_COUNTS_STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new Event('multillantas_state_update'));
  }
};

export const getAuditLogs = (): AuditLog[] => {
  if (typeof window === 'undefined') return MOCK_AUDIT;
  const stored = localStorage.getItem(AUDIT_STORAGE_KEY);
  if (!stored) {
    localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(MOCK_AUDIT));
    return MOCK_AUDIT;
  }
  try {
    return JSON.parse(stored);
  } catch (e) {
    return MOCK_AUDIT;
  }
};

export const saveAuditLogs = (logs: AuditLog[]) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(logs));
    window.dispatchEvent(new Event('multillantas_state_update'));
  }
};

export const addAuditLog = (
  userName: string,
  action: string,
  entity: string,
  entityId: string,
  branch: Branch,
  details: string
): AuditLog => {
  const logs = getAuditLogs();
  const newLog: AuditLog = {
    id: 'L-' + Math.random().toString(36).substring(2, 9).toUpperCase(),
    userId: userName.includes('Harold') ? 'A1' : userName.includes('Dorian') ? 'A2' : 'V1',
    userName,
    action,
    entity,
    entityId,
    timestamp: new Date().toISOString(),
    branch,
    details,
  };
  const updated = [newLog, ...logs];
  saveAuditLogs(updated);
  return newLog;
};

// SERVICE NOTES
const NOTES_STORAGE_KEY = 'multillantas_notes_v2';

export const getNotes = (): ServiceNote[] => {
  if (typeof window === 'undefined') return MOCK_NOTES;
  const stored = localStorage.getItem(NOTES_STORAGE_KEY);
  if (!stored) {
    localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(MOCK_NOTES));
    return MOCK_NOTES;
  }
  try {
    return JSON.parse(stored);
  } catch (e) {
    return MOCK_NOTES;
  }
};

export const saveNotes = (notes: ServiceNote[]) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
    window.dispatchEvent(new Event('multillantas_state_update'));
  }
};

export const getServiceNotes = getNotes;
export const saveServiceNotes = saveNotes;

// CXC & CXP
const CXC_STORAGE_KEY = 'multillantas_cxc_v2';
const CXP_STORAGE_KEY = 'multillantas_cxp_v2';

export const getCXC = (): AccountReceivable[] => {
  if (typeof window === 'undefined') return MOCK_CXC;
  const stored = localStorage.getItem(CXC_STORAGE_KEY);
  if (!stored) {
    localStorage.setItem(CXC_STORAGE_KEY, JSON.stringify(MOCK_CXC));
    return MOCK_CXC;
  }
  try {
    return JSON.parse(stored);
  } catch (e) {
    return MOCK_CXC;
  }
};

export const saveCXC = (cxc: AccountReceivable[]) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem(CXC_STORAGE_KEY, JSON.stringify(cxc));
    window.dispatchEvent(new Event('multillantas_state_update'));
  }
};

export const getCXP = (): AccountPayable[] => {
  if (typeof window === 'undefined') return MOCK_CXP;
  const stored = localStorage.getItem(CXP_STORAGE_KEY);
  if (!stored) {
    localStorage.setItem(CXP_STORAGE_KEY, JSON.stringify(MOCK_CXP));
    return MOCK_CXP;
  }
  try {
    return JSON.parse(stored);
  } catch (e) {
    return MOCK_CXP;
  }
};

export const saveCXP = (cxp: AccountPayable[]) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem(CXP_STORAGE_KEY, JSON.stringify(cxp));
    window.dispatchEvent(new Event('multillantas_state_update'));
  }
};

// INVOICES
const INVOICES_STORAGE_KEY = 'multillantas_invoices_v2';

export interface Invoice {
  id: string;
  uuid: string;
  customer: string;
  rfc: string;
  date: string;
  total: number;
  status: 'Timbrada' | 'Cancelada' | 'Pendiente';
  type: 'Ingreso' | 'Egreso';
  branch: Branch;
  isActive?: boolean;
}

const MOCK_INVOICES_INITIAL: Invoice[] = [
  { id: 'F-1025', uuid: 'E48-842-X-99-4A1', customer: 'Transportes Acuña Express', rfc: 'TAE120801KL8', date: '2026-11-25', total: 10900.00, status: 'Timbrada', type: 'Ingreso', branch: 'Helios' },
  { id: 'F-1026', uuid: 'B22-111-Y-00-5B2', customer: 'Automotriz Frontera S.A.', rfc: 'ANS120512QW1', date: '2026-11-24', total: 24600.50, status: 'Timbrada', type: 'Ingreso', branch: 'Industrial' },
  { id: 'F-1027', uuid: 'C33-222-Z-11-6C3', customer: 'María Elena Garza', rfc: 'GARM900505ABC', date: '2026-11-20', total: 6160.00, status: 'Cancelada', type: 'Ingreso', branch: 'San Andrés' },
];

export const getInvoices = (): Invoice[] => {
  if (typeof window === 'undefined') return MOCK_INVOICES_INITIAL;
  const stored = localStorage.getItem(INVOICES_STORAGE_KEY);
  if (!stored) {
    localStorage.setItem(INVOICES_STORAGE_KEY, JSON.stringify(MOCK_INVOICES_INITIAL));
    return MOCK_INVOICES_INITIAL;
  }
  try {
    return JSON.parse(stored);
  } catch (e) {
    return MOCK_INVOICES_INITIAL;
  }
};

export const saveInvoices = (invoices: Invoice[]) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem(INVOICES_STORAGE_KEY, JSON.stringify(invoices));
    window.dispatchEvent(new Event('multillantas_state_update'));
  }
};

// CLIENTES
const CLIENTES_STORAGE_KEY = 'multillantas_clientes_v2';

export const getClientes = (): Cliente[] => {
  if (typeof window === 'undefined') return MOCK_CLIENTES;
  const stored = localStorage.getItem(CLIENTES_STORAGE_KEY);
  if (!stored) {
    localStorage.setItem(CLIENTES_STORAGE_KEY, JSON.stringify(MOCK_CLIENTES));
    return MOCK_CLIENTES;
  }
  try {
    return JSON.parse(stored);
  } catch (e) {
    return MOCK_CLIENTES;
  }
};

export const saveClientes = (clientes: Cliente[]) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem(CLIENTES_STORAGE_KEY, JSON.stringify(clientes));
    window.dispatchEvent(new Event('multillantas_state_update'));
  }
};

// USERS & SESSIONS
const USERS_STORAGE_KEY = 'multillantas_users_v2';
const LOGGED_USER_STORAGE_KEY = 'multillantas_logged_user_v2';

const INITIAL_USERS: SystemUser[] = [
  {
    id: 'usr-admin-harold',
    username: 'admin_123',
    password: 'Chevropar#1970',
    name: 'Harold Anguiano',
    role: 'Administrador',
    branch: 'Helios',
    permissions: ['dashboard', 'ecommerce', 'taller', 'clientes', 'notas', 'credito-msi', 'facturacion', 'control-operativo', 'inventario', 'analytics', 'plataforma-cobro', 'usuarios'],
    isActive: true,
    createdAt: '2026-11-25T10:00:00.000Z'
  },
  {
    id: 'usr-admin-dorian',
    username: 'dorian_orlando',
    password: 'Dorian#123.',
    name: 'Ing. Dorian Flores',
    role: 'Administrador',
    branch: 'San Andrés',
    permissions: ['dashboard', 'ecommerce', 'taller', 'clientes', 'notas', 'credito-msi', 'facturacion', 'control-operativo', 'inventario', 'analytics', 'plataforma-cobro', 'usuarios'],
    isActive: true,
    createdAt: '2026-11-25T10:00:00.000Z'
  },
  {
    id: 'usr-admin-soporte',
    username: 'admin1',
    password: 'Admin#2026Secured!',
    name: 'Administrador General',
    role: 'Administrador',
    branch: 'Industrial',
    permissions: ['dashboard', 'ecommerce', 'taller', 'clientes', 'notas', 'credito-msi', 'facturacion', 'control-operativo', 'inventario', 'analytics', 'plataforma-cobro', 'usuarios'],
    isActive: true,
    createdAt: '2026-11-25T10:00:00.000Z'
  },
  {
    id: 'usr-vendedor',
    username: 'vendedor1',
    password: 'Ventas#Helios26',
    name: 'Vendedor Mostrador Helios',
    role: 'Vendedor',
    branch: 'Helios',
    permissions: ['dashboard', 'ecommerce', 'taller', 'clientes', 'facturacion', 'control-operativo', 'inventario'],
    isActive: true,
    createdAt: '2026-11-25T10:00:00.000Z'
  },
  {
    id: 'usr-tecnico',
    username: 'tecnico1',
    password: 'Taller#Indus26',
    name: 'Técnico Bahías Industrial',
    role: 'Técnico',
    branch: 'Industrial',
    permissions: ['dashboard', 'taller'],
    isActive: true,
    createdAt: '2026-11-25T10:00:00.000Z'
  },
  {
    id: 'usr-secretaria',
    username: 'facturacion1',
    password: 'Factura#Sur26',
    name: 'Secretaría y Caja Sur Poniente',
    role: 'Secretaria Facturista',
    branch: 'Sur Poniente',
    permissions: ['dashboard', 'clientes', 'notas', 'credito-msi', 'facturacion', 'inventario', 'analytics'],
    isActive: true,
    createdAt: '2026-11-25T10:00:00.000Z'
  },
  {
    id: 'usr-prov-tornel',
    username: 'proveedor_tornel',
    password: 'Tornel#Resurtido26',
    name: 'Comercializadora Tornel B2B',
    role: 'Proveedor',
    supplierBrand: 'TORNEL',
    branch: 'Helios',
    permissions: ['ecommerce', 'inventario'],
    isActive: true,
    createdAt: '2026-11-25T10:00:00.000Z'
  },
  {
    id: 'usr-prov-goodyear',
    username: 'proveedor_goodyear',
    password: 'Goodyear#Resurtido26',
    name: 'Goodyear México B2B',
    role: 'Proveedor',
    supplierBrand: 'GOODYEAR',
    branch: 'Helios',
    permissions: ['ecommerce', 'inventario'],
    isActive: true,
    createdAt: '2026-11-25T10:00:00.000Z'
  }
];

export const getSystemUsers = (): SystemUser[] => {
  if (typeof window === 'undefined') return INITIAL_USERS;
  const stored = localStorage.getItem(USERS_STORAGE_KEY);
  if (!stored) {
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(INITIAL_USERS));
    return INITIAL_USERS;
  }
  try {
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(INITIAL_USERS));
      return INITIAL_USERS;
    }

    let updated = false;
    const merged: SystemUser[] = [...parsed];

    for (const initUser of INITIAL_USERS) {
      const existingIdx = merged.findIndex(
        u => u.username.toLowerCase() === initUser.username.toLowerCase()
      );
      if (existingIdx === -1) {
        merged.unshift(initUser);
        updated = true;
      }
    }

    if (updated) {
      localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(merged));
    }
    return merged;
  } catch (e) {
    return INITIAL_USERS;
  }
};

export const saveSystemUsers = (users: SystemUser[]) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
    window.dispatchEvent(new Event('multillantas_state_update'));
  }
};

export const addSystemUser = (user: SystemUser): SystemUser => {
  const users = getSystemUsers();
  const updated = [...users, user];
  saveSystemUsers(updated);
  return user;
};

export const updateSystemUser = (updatedUser: SystemUser): boolean => {
  const users = getSystemUsers();
  const index = users.findIndex(u => u.id === updatedUser.id);
  if (index === -1) return false;
  users[index] = updatedUser;
  saveSystemUsers([...users]);
  return true;
};

export const deleteSystemUser = (userId: string): boolean => {
  const users = getSystemUsers();
  const filtered = users.filter(u => u.id !== userId);
  saveSystemUsers(filtered);
  return true;
};

export const resetSystemUsers = (): SystemUser[] => {
  if (typeof window !== 'undefined') {
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(INITIAL_USERS));
    window.dispatchEvent(new Event('multillantas_state_update'));
  }
  return INITIAL_USERS;
};

/**
 * Session is stored strictly in sessionStorage so closing the tab
 * or browser immediately ends the user session and requires re-login.
 */
export const getLoggedUser = (): SystemUser | null => {
  if (typeof window === 'undefined') return null;
  try {
    localStorage.removeItem(LOGGED_USER_STORAGE_KEY);
  } catch (_) {}

  const stored = sessionStorage.getItem(LOGGED_USER_STORAGE_KEY);
  if (!stored) return null;
  try {
    return JSON.parse(stored);
  } catch (e) {
    return null;
  }
};

export const saveLoggedUser = (user: SystemUser) => {
  if (typeof window !== 'undefined') {
    sessionStorage.setItem(LOGGED_USER_STORAGE_KEY, JSON.stringify(user));
    localStorage.removeItem(LOGGED_USER_STORAGE_KEY);
    window.dispatchEvent(new Event('multillantas_state_update'));
  }
};

export const clearLoggedUser = () => {
  if (typeof window !== 'undefined') {
    sessionStorage.removeItem(LOGGED_USER_STORAGE_KEY);
    localStorage.removeItem(LOGGED_USER_STORAGE_KEY);
    window.dispatchEvent(new Event('multillantas_state_update'));
  }
};

const MERCADO_PAGO_STORAGE_KEY = 'multillantas_mercado_pago_v2';

const INITIAL_MERCADO_PAGO: MercadoPagoConfig = {
  publicKey: '',
  accessToken: '',
  isActive: false,
  isSandbox: true,
  businessName: 'Multillantas de la Frontera',
  allowMsi: true,
  minMsiAmount: 1000
};

export const getMercadoPagoConfig = (): MercadoPagoConfig => {
  if (typeof window === 'undefined') return INITIAL_MERCADO_PAGO;
  const stored = localStorage.getItem(MERCADO_PAGO_STORAGE_KEY);
  if (!stored) return INITIAL_MERCADO_PAGO;
  try {
    return JSON.parse(stored);
  } catch (e) {
    return INITIAL_MERCADO_PAGO;
  }
};

export const saveMercadoPagoConfig = (config: MercadoPagoConfig) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem(MERCADO_PAGO_STORAGE_KEY, JSON.stringify(config));
    window.dispatchEvent(new Event('multillantas_state_update'));
  }
};
