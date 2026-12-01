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
  PhysicalInventoryAudit,
  ApartadoRecord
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

export const deduplicateTires = (list: Tire[]): Tire[] => {
  const map = new Map<string, Tire>();

  for (const t of list) {
    const rawCode = (t.code || '').trim().toUpperCase();
    const key = rawCode 
      ? `CODE_${rawCode}` 
      : `SPEC_${(t.brand || '').trim().toUpperCase()}_${(t.model || '').trim().toUpperCase()}_${(t.size || '').trim().toUpperCase()}_${t.rim || ''}`;

    if (!map.has(key)) {
      map.set(key, { ...t });
    } else {
      const existing = map.get(key)!;
      // Prefer imported or newest non-zero stock
      const isImported = t.id.startsWith('imp-') && !existing.id.startsWith('imp-');
      const base = isImported ? t : existing;
      const other = isImported ? existing : t;

      // Consolidate reservations so apartados are never lost
      const reservedStocks: Record<Branch, number> = {
        'Helios': Math.max(base.reservedStocks?.['Helios'] || 0, other.reservedStocks?.['Helios'] || 0),
        'San Andrés': Math.max(base.reservedStocks?.['San Andrés'] || 0, other.reservedStocks?.['San Andrés'] || 0),
        'Industrial': Math.max(base.reservedStocks?.['Industrial'] || 0, other.reservedStocks?.['Industrial'] || 0),
        'Sur Poniente': Math.max(base.reservedStocks?.['Sur Poniente'] || 0, other.reservedStocks?.['Sur Poniente'] || 0),
      };
      const warehouseReservedStocks: Record<WarehouseName, number> = {
        'Bodega 1': Math.max(base.warehouseReservedStocks?.['Bodega 1'] || 0, other.warehouseReservedStocks?.['Bodega 1'] || 0),
        'Bodega 2': Math.max(base.warehouseReservedStocks?.['Bodega 2'] || 0, other.warehouseReservedStocks?.['Bodega 2'] || 0),
      };

      const branchStocks: Record<Branch, number> = {
        'Helios': base.branchStocks?.['Helios'] ?? other.branchStocks?.['Helios'] ?? 0,
        'San Andrés': base.branchStocks?.['San Andrés'] ?? other.branchStocks?.['San Andrés'] ?? 0,
        'Industrial': base.branchStocks?.['Industrial'] ?? other.branchStocks?.['Industrial'] ?? 0,
        'Sur Poniente': base.branchStocks?.['Sur Poniente'] ?? other.branchStocks?.['Sur Poniente'] ?? 0,
      };

      const warehouseStocks: Record<WarehouseName, number> = {
        'Bodega 1': base.warehouseStocks?.['Bodega 1'] ?? other.warehouseStocks?.['Bodega 1'] ?? 0,
        'Bodega 2': base.warehouseStocks?.['Bodega 2'] ?? other.warehouseStocks?.['Bodega 2'] ?? 0,
      };

      const totalStock = Object.values(branchStocks).reduce((a, b) => a + b, 0) +
        Object.values(warehouseStocks).reduce((a, b) => a + b, 0);
      const totalReserved = Object.values(reservedStocks).reduce((a, b) => a + b, 0) +
        Object.values(warehouseReservedStocks).reduce((a, b) => a + b, 0);

      map.set(key, {
        ...base,
        branchStocks,
        warehouseStocks,
        reservedStocks,
        warehouseReservedStocks,
        stock: totalStock,
        totalReserved,
        availableStock: Math.max(0, totalStock - totalReserved),
        imageFront: base.imageFront || other.imageFront,
        imageProfile: base.imageProfile || other.imageProfile,
        min: base.min !== undefined && base.min !== 4 ? base.min : (other.min ?? base.min ?? 2),
        max: base.max !== undefined && base.max !== 16 ? base.max : (other.max ?? base.max ?? 12),
        local: base.local && base.local !== 'A-01' ? base.local : (other.local || 'A-01')
      });
    }
  }

  return Array.from(map.values());
};

export const cleanAndDeduplicateCatalog = (): { before: number; after: number; stockBefore: number; stockAfter: number } => {
  const current = getTires();
  const beforeCount = current.length;
  const stockBefore = current.reduce((acc, t) => acc + t.stock, 0);

  const cleaned = deduplicateTires(current);
  const afterCount = cleaned.length;
  const stockAfter = cleaned.reduce((acc, t) => acc + t.stock, 0);

  saveTires(cleaned);
  addAuditLog(
    'Administrador',
    'DEPURACIÓN_CATÁLOGO',
    'catalogo',
    'DEDUPLICATE_CLEAN',
    'Helios',
    `Se depuró el catálogo de ${beforeCount} renglones a ${afterCount} productos únicos. Existencia ajustada de ${stockBefore} a ${stockAfter} piezas reales.`
  );

  return { before: beforeCount, after: afterCount, stockBefore, stockAfter };
};

export const getTires = (): Tire[] => {
  if (typeof window === 'undefined') return TIRES;
  const stored = localStorage.getItem(TIRES_STORAGE_KEY);
  
  const validateStocks = (list: Tire[]): Tire[] => {
    // Run deduplication to consolidate multiple imports into 1 row per code
    const deduplicated = deduplicateTires(list);

    return deduplicated.map((t) => {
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
      const reservedStocks: Record<Branch, number> = {
        'Helios': t.reservedStocks?.['Helios'] ?? 0,
        'San Andrés': t.reservedStocks?.['San Andrés'] ?? 0,
        'Industrial': t.reservedStocks?.['Industrial'] ?? 0,
        'Sur Poniente': t.reservedStocks?.['Sur Poniente'] ?? 0,
      };
      const warehouseReservedStocks: Record<WarehouseName, number> = {
        'Bodega 1': t.warehouseReservedStocks?.['Bodega 1'] ?? 0,
        'Bodega 2': t.warehouseReservedStocks?.['Bodega 2'] ?? 0,
      };

      const totalStock = Object.values(branchStocks).reduce((a, b) => a + b, 0) +
        Object.values(warehouseStocks).reduce((a, b) => a + b, 0);

      const totalReserved = Object.values(reservedStocks).reduce((a, b) => a + b, 0) +
        Object.values(warehouseReservedStocks).reduce((a, b) => a + b, 0);

      const availableStock = Math.max(0, totalStock - totalReserved);

      return {
        ...t,
        branchStocks,
        warehouseStocks,
        reservedStocks,
        warehouseReservedStocks,
        stock: totalStock,
        totalReserved,
        availableStock,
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
    const validated = validateStocks(parsed);
    // If deduplication removed rows from localStorage, save the clean version
    if (validated.length !== parsed.length) {
      localStorage.setItem(TIRES_STORAGE_KEY, JSON.stringify(validated));
    }
    return validated;
  } catch (e) {
    return validateStocks(TIRES);
  }
};

export const saveTires = (tires: Tire[]) => {
  if (typeof window !== 'undefined') {
    const cleanList = deduplicateTires(tires);
    localStorage.setItem(TIRES_STORAGE_KEY, JSON.stringify(cleanList));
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

// ========================================================
// APARTADOS VINCULADOS A INVENTARIO (TOTAL / APARTADAS / DISPONIBLES)
// ========================================================
const APARTADOS_STORAGE_KEY = 'multillantas_apartados_v2';

export const MOCK_APARTADOS: ApartadoRecord[] = [
  {
    id: 'AP-1',
    folio: 'AP-2026-0001',
    noteId: 'N1',
    tireId: '64',
    tireCode: '64',
    tireDesc: 'SUNFULL MAX TERRA M/T (185/14C)',
    branch: 'Helios',
    quantity: 2,
    clienteId: '1',
    clienteNombre: 'Transportes Acuña Express',
    clienteTelefono: '877-100-2233',
    clientePlaca: 'CU-8842-A',
    unitPrice: 1750,
    total: 3500,
    anticipo: 1500,
    saldoRestante: 2000,
    fechaLimite: '2026-12-10',
    status: 'VIGENTE',
    vendedor: 'Harold Anguiano',
    createdAt: '2026-11-25T10:00:00Z',
    notes: 'Apartado vigente por 15 días con anticipo del 42%'
  }
];

export const getApartados = (): ApartadoRecord[] => {
  if (typeof window === 'undefined') return MOCK_APARTADOS;
  const stored = localStorage.getItem(APARTADOS_STORAGE_KEY);
  if (!stored) {
    localStorage.setItem(APARTADOS_STORAGE_KEY, JSON.stringify(MOCK_APARTADOS));
    return MOCK_APARTADOS;
  }
  try {
    return JSON.parse(stored);
  } catch (e) {
    return MOCK_APARTADOS;
  }
};

export const saveApartados = (apartados: ApartadoRecord[]) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem(APARTADOS_STORAGE_KEY, JSON.stringify(apartados));
    window.dispatchEvent(new Event('multillantas_state_update'));
  }
};

export const createApartado = (data: {
  folio?: string;
  tireId: string;
  branch: Branch;
  quantity: number;
  clienteId: string;
  clienteNombre: string;
  clienteTelefono?: string;
  clientePlaca: string;
  unitPrice: number;
  total: number;
  anticipo: number;
  saldoRestante: number;
  fechaLimite: string;
  vendedor: string;
  notes?: string;
  noteId?: string;
}): { success: boolean; error?: string; record?: ApartadoRecord } => {
  const tires = getTires();
  const tire = tires.find(t => t.id === data.tireId);
  if (!tire) {
    return { success: false, error: 'Neumático no encontrado en el catálogo de inventario.' };
  }

  // VALIDACIÓN ESTRICTA: NO SE PUEDE APARTAR MÁS DE LO DISPONIBLE
  const branchStock = tire.branchStocks[data.branch] || 0;
  const reservedInBranch = tire.reservedStocks?.[data.branch] || 0;
  const availableInBranch = Math.max(0, branchStock - reservedInBranch);

  if (data.quantity > availableInBranch) {
    return {
      success: false,
      error: `No es posible apartar ${data.quantity} piezas. En Sucursal ${data.branch} hay ${branchStock} en existencia física, ${reservedInBranch} apartadas y solo ${availableInBranch} disponibles para comprometer.`
    };
  }

  // El Total físico NO se resta. Se incrementan las APARTADAS en esa sucursal
  const updatedTires = tires.map(t => {
    if (t.id === data.tireId) {
      const resStocks = { ...(t.reservedStocks || { 'Helios': 0, 'San Andrés': 0, 'Industrial': 0, 'Sur Poniente': 0 }) };
      resStocks[data.branch] = (resStocks[data.branch] || 0) + data.quantity;
      const totalReserved = Object.values(resStocks).reduce((a, b) => a + b, 0);
      return {
        ...t,
        reservedStocks: resStocks,
        totalReserved,
        availableStock: Math.max(0, t.stock - totalReserved)
      };
    }
    return t;
  });

  saveTires(updatedTires);

  const existingApartados = getApartados();
  const folioNum = `AP-${new Date().getFullYear()}-${String(existingApartados.length + 1).padStart(4, '0')}`;
  
  const newApartado: ApartadoRecord = {
    id: 'AP-' + Date.now(),
    folio: data.folio || folioNum,
    noteId: data.noteId,
    tireId: tire.id,
    tireCode: tire.code || tire.id,
    tireDesc: `${tire.brand} ${tire.model} (${tire.size})`,
    branch: data.branch,
    quantity: data.quantity,
    clienteId: data.clienteId,
    clienteNombre: data.clienteNombre,
    clienteTelefono: data.clienteTelefono,
    clientePlaca: data.clientePlaca,
    unitPrice: data.unitPrice,
    total: data.total,
    anticipo: data.anticipo,
    saldoRestante: data.saldoRestante,
    fechaLimite: data.fechaLimite,
    status: 'VIGENTE',
    vendedor: data.vendedor,
    createdAt: new Date().toISOString(),
    notes: data.notes || `Apartado registrado con anticipo de $${data.anticipo.toLocaleString()} MXN`
  };

  const updatedApartados = [newApartado, ...existingApartados];
  saveApartados(updatedApartados);

  addAuditLog(
    data.vendedor,
    'Apartado de Inventario',
    'Apartado',
    folioNum,
    data.branch,
    `Apartado ${folioNum}: ${data.quantity} pzas de ${tire.brand} ${tire.model} apartadas para ${data.clienteNombre} (Placa: ${data.clientePlaca}). Anticipo: $${data.anticipo}, Saldo: $${data.saldoRestante}, Vence: ${data.fechaLimite}.`
  );

  return { success: true, record: newApartado };
};

export const liquidateApartado = (
  apartadoId: string, 
  user: string = 'Admin'
): { success: boolean; error?: string } => {
  const apartados = getApartados();
  const target = apartados.find(a => a.id === apartadoId);
  if (!target) return { success: false, error: 'Apartado no encontrado.' };
  if (target.status !== 'VIGENTE') return { success: false, error: `El apartado ya está ${target.status}.` };

  const tires = getTires();
  // Al liquidar: se descuentan del físico y de apartadas (entrega de llantas)
  const updatedTires = tires.map(t => {
    if (t.id === target.tireId) {
      const bStocks = { ...t.branchStocks };
      const resStocks = { ...(t.reservedStocks || { 'Helios': 0, 'San Andrés': 0, 'Industrial': 0, 'Sur Poniente': 0 }) };
      const b = target.branch as Branch;

      bStocks[b] = Math.max(0, (bStocks[b] || 0) - target.quantity);
      resStocks[b] = Math.max(0, (resStocks[b] || 0) - target.quantity);

      const totalStock = Math.max(0, t.stock - target.quantity);
      const totalReserved = Object.values(resStocks).reduce((acc, curr) => acc + curr, 0);

      return {
        ...t,
        stock: totalStock,
        branchStocks: bStocks,
        reservedStocks: resStocks,
        totalReserved,
        availableStock: Math.max(0, totalStock - totalReserved)
      };
    }
    return t;
  });

  saveTires(updatedTires);

  const updatedApartados = apartados.map(a => {
    if (a.id === apartadoId) {
      return {
        ...a,
        status: 'LIQUIDADO' as const,
        liquidatedAt: new Date().toISOString()
      };
    }
    return a;
  });

  saveApartados(updatedApartados);

  // If tied to a service note, mark it as Pagado
  if (target.noteId) {
    const notes = getNotes();
    const updatedNotes = notes.map(n => n.id === target.noteId ? { ...n, status: 'Pagado' as const } : n);
    saveNotes(updatedNotes);
  }

  addAuditLog(
    user,
    'Liquidación de Apartado',
    'Apartado',
    target.folio,
    target.branch === 'Bodega 1' || target.branch === 'Bodega 2' ? 'Helios' : (target.branch as Branch),
    `Apartado ${target.folio} liquidado. Se entregaron ${target.quantity} pzas a ${target.clienteNombre} y se descontaron del inventario físico.`
  );

  return { success: true };
};

export const cancelApartado = (
  apartadoId: string, 
  reason: string = 'Cancelación de cliente', 
  user: string = 'Admin'
): { success: boolean; error?: string } => {
  const apartados = getApartados();
  const target = apartados.find(a => a.id === apartadoId);
  if (!target) return { success: false, error: 'Apartado no encontrado.' };
  if (target.status !== 'VIGENTE') return { success: false, error: `El apartado ya está ${target.status}.` };

  const tires = getTires();
  // Al cancelar/vencer: el físico NO cambia, solo se liberan las APARTADAS (vuelven a disponibles)
  const updatedTires = tires.map(t => {
    if (t.id === target.tireId) {
      const resStocks = { ...(t.reservedStocks || { 'Helios': 0, 'San Andrés': 0, 'Industrial': 0, 'Sur Poniente': 0 }) };
      const b = target.branch as Branch;
      resStocks[b] = Math.max(0, (resStocks[b] || 0) - target.quantity);
      const totalReserved = Object.values(resStocks).reduce((acc, curr) => acc + curr, 0);

      return {
        ...t,
        reservedStocks: resStocks,
        totalReserved,
        availableStock: Math.max(0, t.stock - totalReserved)
      };
    }
    return t;
  });

  saveTires(updatedTires);

  const updatedApartados = apartados.map(a => {
    if (a.id === apartadoId) {
      return {
        ...a,
        status: 'CANCELADO' as const,
        cancelledAt: new Date().toISOString(),
        notes: (a.notes || '') + ` [Cancelado: ${reason}]`
      };
    }
    return a;
  });

  saveApartados(updatedApartados);

  addAuditLog(
    user,
    'Cancelación / Liberación de Apartado',
    'Apartado',
    target.folio,
    target.branch === 'Bodega 1' || target.branch === 'Bodega 2' ? 'Helios' : (target.branch as Branch),
    `Apartado ${target.folio} cancelado (${reason}). Se liberaron ${target.quantity} pzas de ${target.tireDesc} y volvieron a estar disponibles.`
  );

  return { success: true };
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

// Debounce cache to prevent duplicate audit logs in tight intervals (Requirement 10)
let lastAuditCall: {
  key: string;
  time: number;
  log: AuditLog;
} | null = null;

export const addAuditLog = (
  userName: string,
  action: string,
  entity: string,
  entityId: string,
  branch: Branch,
  details: string
): AuditLog => {
  const dedupKey = `${userName}|${action}|${entity}|${entityId}|${branch}`;
  const now = Date.now();

  // If identical log within 3 seconds, ignore duplicate call
  if (lastAuditCall && lastAuditCall.key === dedupKey && (now - lastAuditCall.time) < 3000) {
    return lastAuditCall.log;
  }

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

  lastAuditCall = {
    key: dedupKey,
    time: now,
    log: newLog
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
    approvalStatus: 'APROBADO',
    createdAt: '2026-11-25T10:00:00.000Z'
  },
  {
    id: 'usr-admin-dorian',
    username: 'dorian_orlando',
    password: 'Dorian#123',
    name: 'Dorian Orlando',
    role: 'Administrador',
    branch: 'Helios',
    permissions: ['dashboard', 'ecommerce', 'taller', 'clientes', 'notas', 'credito-msi', 'facturacion', 'control-operativo', 'inventario', 'analytics', 'plataforma-cobro', 'usuarios'],
    isActive: true,
    approvalStatus: 'APROBADO',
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
    approvalStatus: 'APROBADO',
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
    approvalStatus: 'APROBADO',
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
    approvalStatus: 'APROBADO',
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
    approvalStatus: 'APROBADO',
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
    approvalStatus: 'APROBADO',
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
    approvalStatus: 'APROBADO',
    createdAt: '2026-11-25T10:00:00.000Z'
  },
  {
    id: 'usr-baja-ricardo',
    username: 'ricardo',
    password: 'Baja#Ricardo2026',
    name: 'Ricardo (Baja Sur Poniente)',
    role: 'Vendedor',
    branch: 'Sur Poniente',
    permissions: [],
    isActive: false,
    approvalStatus: 'RECHAZADO',
    createdAt: '2026-11-20T10:00:00.000Z'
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
      } else {
        // Auto-heal core credentials if outdated in localStorage
        if (initUser.username === 'dorian_orlando' || initUser.username === 'admin_123') {
          if (
            merged[existingIdx].password !== initUser.password || 
            !merged[existingIdx].isActive ||
            merged[existingIdx].name !== initUser.name
          ) {
            merged[existingIdx].password = initUser.password;
            merged[existingIdx].name = initUser.name;
            merged[existingIdx].isActive = true;
            merged[existingIdx].approvalStatus = 'APROBADO';
            merged[existingIdx].role = 'Administrador';
            merged[existingIdx].permissions = initUser.permissions;
            updated = true;
          }
        }
      }
    }

    // Enforce Ricardo de Sur Poniente revocation (Requirement 2)
    for (const u of merged) {
      if (
        u.username.toLowerCase() === 'ricardo' || 
        u.username.toLowerCase() === 'ricardo_sur' ||
        (u.name.toLowerCase().includes('ricardo') && u.branch === 'Sur Poniente')
      ) {
        if (u.isActive !== false || u.approvalStatus !== 'RECHAZADO') {
          u.isActive = false;
          u.approvalStatus = 'RECHAZADO';
          updated = true;
        }
      }
      if (!u.approvalStatus) {
        u.approvalStatus = u.isActive !== false ? 'APROBADO' : 'PENDIENTE';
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
  const newUser: SystemUser = {
    ...user,
    approvalStatus: user.approvalStatus || 'PENDIENTE',
    isActive: user.isActive !== undefined ? user.isActive : false
  };
  const updated = [...users, newUser];
  saveSystemUsers(updated);
  return newUser;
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
