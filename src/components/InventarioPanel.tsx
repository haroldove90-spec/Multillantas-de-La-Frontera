import React, { useState, useMemo, useEffect } from 'react';
import { 
  Box, 
  Search, 
  Plus, 
  ArrowRightLeft, 
  History, 
  AlertTriangle, 
  Grid, 
  List, 
  Filter, 
  Download, 
  Truck, 
  Package, 
  RefreshCw,
  TrendingUp,
  Image as ImageIcon,
  Bell,
  Trash2,
  CheckCircle2,
  ArrowRight,
  User,
  Info,
  Layers,
  Sparkles,
  Edit2,
  Eye,
  EyeOff,
  Upload,
  Save,
  FileSpreadsheet,
  Calendar,
  Check,
  X,
  Printer,
  ShieldCheck,
  Building2,
  FileText,
  Clock,
  ArrowDownRight,
  ArrowUpRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Tire, 
  Branch, 
  Role, 
  WarehouseName,
  LocationName,
  StockTransfer, 
  TransferStatus,
  SupplierOrder,
  PhysicalInventoryAudit,
  ServiceNote
} from '../types';
import { 
  getTires, 
  saveTires, 
  getStockTransfers, 
  saveStockTransfers, 
  getSupplierOrders, 
  saveSupplierOrders, 
  getPhysicalAudits, 
  savePhysicalAudits, 
  addAuditLog,
  getNotes
} from '../utils/persistentStorage';
import { AppLogo } from './AppLogo';

interface InventarioPanelProps {
  userRole: Role;
}

interface LogNotification {
  id: string;
  type: 'incoming' | 'outgoing' | 'transfer' | 'system';
  title: string;
  message: string;
  timestamp: string;
}

const NOTIFICATIONS_STORAGE_KEY = 'multillantas_warehouse_notifs_v4';

export const InventarioPanel: React.FC<InventarioPanelProps> = ({ userRole }) => {
  // Main sub-tabs: 'stock' | 'transfers' | 'supplier-orders' | 'physical-audit' | 'sales-report'
  const [mainTab, setMainTab] = useState<'stock' | 'transfers' | 'supplier-orders' | 'physical-audit' | 'sales-report'>('stock');

  // Stock & tires state
  const [tires, setTires] = useState<Tire[]>(() => getTires());
  const [transfers, setTransfers] = useState<StockTransfer[]>(() => getStockTransfers());
  const [supplierOrders, setSupplierOrders] = useState<SupplierOrder[]>(() => getSupplierOrders());
  const [physicalAudits, setPhysicalAudits] = useState<PhysicalInventoryAudit[]>(() => getPhysicalAudits());
  const [notes] = useState<ServiceNote[]>(() => getNotes());

  // Listen to cross-component state updates
  useEffect(() => {
    const handleSync = () => {
      setTires(getTires());
      setTransfers(getStockTransfers());
      setSupplierOrders(getSupplierOrders());
      setPhysicalAudits(getPhysicalAudits());
    };
    window.addEventListener('multillantas_state_update', handleSync);
    return () => window.removeEventListener('multillantas_state_update', handleSync);
  }, []);

  const isAdmin = userRole === 'Administrador';

  // ==========================================
  // TAB 1: STOCK & EXISTENCIAS STATE
  // ==========================================
  const [viewMode, setViewMode] = useState<'grid' | 'list' | 'table'>('table');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBrand, setSelectedBrand] = useState('Todas');
  const [selectedCategory, setSelectedCategory] = useState<'Todas' | 'Nueva' | 'Seminueva' | 'Rines'>('Todas');
  
  // Channels: 'sucursales' | 'bodega1' | 'bodega2'
  const [activeAccessTab, setActiveAccessTab] = useState<'sucursales' | 'bodega1' | 'bodega2'>('sucursales');

  // Editable table data state
  const [tableEditableData, setTableEditableData] = useState<Record<string, {
    price: number;
    helios: number;
    sanAndres: number;
    industrial: number;
    surPoniente: number;
    bodega1: number;
    bodega2: number;
    saved?: boolean;
  }>>({});

  useEffect(() => {
    const initial: typeof tableEditableData = {};
    tires.forEach(t => {
      initial[t.id] = {
        price: t.price || 0,
        helios: t.branchStocks?.['Helios'] || 0,
        sanAndres: t.branchStocks?.['San Andrés'] || 0,
        industrial: t.branchStocks?.['Industrial'] || 0,
        surPoniente: t.branchStocks?.['Sur Poniente'] || 0,
        bodega1: t.warehouseStocks?.['Bodega 1'] || 0,
        bodega2: t.warehouseStocks?.['Bodega 2'] || 0,
        saved: false
      };
    });
    setTableEditableData(initial);
  }, [tires]);

  // Notifications state
  const [notifications, setNotifications] = useState<LogNotification[]>(() => {
    if (typeof window === 'undefined') return [];
    const stored = localStorage.getItem(NOTIFICATIONS_STORAGE_KEY);
    if (stored) {
      try { return JSON.parse(stored); } catch (e) { return []; }
    }
    const initial: LogNotification[] = [
      {
        id: 'n1',
        type: 'system',
        title: 'Sincronización Operativa 4 Sucursales',
        message: 'Inventario unificado entre Helios, San Andrés, Industrial y Sur Poniente vinculado a Bodega 1 y Bodega 2.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ];
    localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(initial));
    return initial;
  });

  const addAndSaveNotification = (type: 'incoming' | 'outgoing' | 'transfer' | 'system', title: string, message: string) => {
    const newN: LogNotification = {
      id: 'notif-' + Date.now(),
      type,
      title,
      message,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    };
    const updated = [newN, ...notifications.slice(0, 49)];
    setNotifications(updated);
    if (typeof window !== 'undefined') {
      localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(updated));
    }
  };

  const clearNotifications = () => {
    setNotifications([]);
    if (typeof window !== 'undefined') {
      localStorage.removeItem(NOTIFICATIONS_STORAGE_KEY);
    }
  };

  // Brands list
  const brands = useMemo(() => {
    const list = Array.from(new Set(tires.map(t => t.brand))).filter(Boolean);
    return ['Todas', ...list.sort()];
  }, [tires]);

  // Filtered tires for stock view
  const filteredTires = useMemo(() => {
    return tires.filter(tire => {
      const matchSearch = 
        (tire.brand || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (tire.model || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (tire.size || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (tire.code || '').toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchBrand = selectedBrand === 'Todas' || tire.brand === selectedBrand;
      
      let matchCat = true;
      if (selectedCategory === 'Nueva') {
        matchCat = tire.category === 'Nueva' || !tire.category;
      } else if (selectedCategory === 'Seminueva') {
        matchCat = tire.category === 'Seminueva' || tire.model.toLowerCase().includes('usad') || tire.model.toLowerCase().includes('semi');
      } else if (selectedCategory === 'Rines') {
        matchCat = tire.category === 'Rines' || tire.brand.toLowerCase().includes('rin');
      }

      return matchSearch && matchBrand && matchCat;
    });
  }, [tires, searchTerm, selectedBrand, selectedCategory]);

  // Fast inline stock adjustment
  const handleDirectAdd = (tireId: string, location: Branch | WarehouseName) => {
    const qty = 4;
    const updated = tires.map(t => {
      if (t.id === tireId) {
        if (location === 'Bodega 1' || location === 'Bodega 2') {
          const wStocks = { ...(t.warehouseStocks || { 'Bodega 1': 0, 'Bodega 2': 0 }) };
          wStocks[location] = (wStocks[location] || 0) + qty;
          return {
            ...t,
            stock: t.stock + qty,
            warehouseStocks: wStocks
          };
        } else {
          const bStocks = { ...t.branchStocks };
          bStocks[location as Branch] = (bStocks[location as Branch] || 0) + qty;
          return {
            ...t,
            stock: t.stock + qty,
            branchStocks: bStocks
          };
        }
      }
      return t;
    });

    saveTires(updated);
    setTires(updated);

    const tireObj = tires.find(t => t.id === tireId);
    addAndSaveNotification('incoming', 'Ingreso Directo', `Se añadieron +${qty} pzas a ${tireObj?.brand} ${tireObj?.model} en ${location}.`);
    addAuditLog('Administrador', 'Ingreso Stock', 'Tire', tireId, 'Helios', `Ingreso directo rápido de +${qty} unidades en ${location}`);
  };

  // Table cell editing
  const handleTableCellChange = (tireId: string, field: 'price' | 'helios' | 'sanAndres' | 'industrial' | 'surPoniente' | 'bodega1' | 'bodega2', value: number) => {
    setTableEditableData(prev => ({
      ...prev,
      [tireId]: {
        ...prev[tireId],
        [field]: value,
        saved: false
      }
    }));
  };

  const handleSaveTableRow = (tireId: string) => {
    const row = tableEditableData[tireId];
    if (!row) return;

    const updated = tires.map(t => {
      if (t.id === tireId) {
        const branchStocks: Record<Branch, number> = {
          'Helios': Math.max(0, Number(row.helios)),
          'San Andrés': Math.max(0, Number(row.sanAndres)),
          'Industrial': Math.max(0, Number(row.industrial)),
          'Sur Poniente': Math.max(0, Number(row.surPoniente)),
        };
        const warehouseStocks: Record<WarehouseName, number> = {
          'Bodega 1': Math.max(0, Number(row.bodega1)),
          'Bodega 2': Math.max(0, Number(row.bodega2)),
        };
        const total = 
          branchStocks['Helios'] + branchStocks['San Andrés'] + 
          branchStocks['Industrial'] + branchStocks['Sur Poniente'] + 
          warehouseStocks['Bodega 1'] + warehouseStocks['Bodega 2'];

        return {
          ...t,
          price: Math.max(0, Number(row.price)),
          branchStocks,
          warehouseStocks,
          stock: total
        };
      }
      return t;
    });

    saveTires(updated);
    setTires(updated);

    setTableEditableData(prev => ({
      ...prev,
      [tireId]: {
        ...prev[tireId],
        saved: true
      }
    }));

    addAndSaveNotification('system', 'Actualización de Fila', `Fila de producto ${tireId} actualizada en sistema ERP.`);
    addAuditLog('Administrador', 'Edición Rápida Tabla', 'Tire', tireId, 'Helios', `Ajuste de existencias y precio en tabla ERP.`);
  };

  // ==========================================
  // TAB 2: TRASPASOS EN TRÁNSITO (2-STEP FLOW)
  // ==========================================
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [transferSource, setTransferSource] = useState<LocationName>('Bodega 1');
  const [transferDest, setTransferDest] = useState<LocationName>('Helios');
  const [transferSelectedTireId, setTransferSelectedTireId] = useState('');
  const [transferQty, setTransferQty] = useState(2);
  const [transferNotes, setTransferNotes] = useState('');
  const [transferError, setTransferError] = useState('');

  // Step 1: Create transfer (Leaves stock in transit, deducts from origin only)
  const handleCreateTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    setTransferError('');

    if (transferSource === transferDest) {
      setTransferError('El origen y el destino no pueden ser iguales.');
      return;
    }
    if (!transferSelectedTireId) {
      setTransferError('Por favor selecciona el neumático que deseas traspasar.');
      return;
    }
    if (transferQty <= 0) {
      setTransferError('La cantidad debe ser mayor a 0.');
      return;
    }

    const tire = tires.find(t => t.id === transferSelectedTireId);
    if (!tire) {
      setTransferError('Producto no encontrado.');
      return;
    }

    // Check available stock at source (Total Físico menos Apartadas)
    let totalInLoc = 0;
    let reservedInLoc = 0;
    if (transferSource === 'Bodega 1' || transferSource === 'Bodega 2') {
      totalInLoc = tire.warehouseStocks?.[transferSource] || 0;
      reservedInLoc = tire.warehouseReservedStocks?.[transferSource] || 0;
    } else {
      totalInLoc = tire.branchStocks[transferSource as Branch] || 0;
      reservedInLoc = tire.reservedStocks?.[transferSource as Branch] || 0;
    }
    const available = Math.max(0, totalInLoc - reservedInLoc);

    if (available < transferQty) {
      setTransferError(
        `Stock libre insuficiente en ${transferSource}. Físico: ${totalInLoc}, Apartadas: ${reservedInLoc}, Disponibles para traspaso: ${available}. Solicitado: ${transferQty}. Las piezas con apartado están protegidas para entrega a clientes.`
      );
      return;
    }

    // Deduct stock from origin ONLY (Does NOT add to destination until verified physically)
    const updatedTires = tires.map(t => {
      if (t.id === transferSelectedTireId) {
        if (transferSource === 'Bodega 1' || transferSource === 'Bodega 2') {
          const w = { ...(t.warehouseStocks || { 'Bodega 1': 0, 'Bodega 2': 0 }) };
          w[transferSource] = Math.max(0, (w[transferSource] || 0) - transferQty);
          return { ...t, stock: t.stock - transferQty, warehouseStocks: w };
        } else {
          const b = { ...t.branchStocks };
          b[transferSource as Branch] = Math.max(0, (b[transferSource as Branch] || 0) - transferQty);
          return { ...t, stock: t.stock - transferQty, branchStocks: b };
        }
      }
      return t;
    });

    saveTires(updatedTires);
    setTires(updatedTires);

    // Create Transfer Record with Status "EN TRÁNSITO"
    const folioNumber = `TR-${new Date().getFullYear()}-${String(transfers.length + 42).padStart(4, '0')}`;
    const newTransfer: StockTransfer = {
      id: 'TR-' + Date.now(),
      folio: folioNumber,
      tireId: tire.id,
      tireCode: tire.code || tire.id,
      tireDesc: `${tire.brand} ${tire.model} (${tire.size})`,
      fromBranch: transferSource,
      toBranch: transferDest,
      quantity: transferQty,
      status: 'EN TRÁNSITO',
      sentDate: new Date().toISOString(),
      sentUser: 'Harold Anguiano',
      notes: transferNotes || 'Traspaso solicitado entre sucursales/bodegas'
    };

    const updatedTransfers = [newTransfer, ...transfers];
    saveStockTransfers(updatedTransfers);
    setTransfers(updatedTransfers);

    addAndSaveNotification(
      'transfer',
      `Traspaso Enviado (${folioNumber})`,
      `Se descontaron ${transferQty} piezas de ${transferSource}. Estado: EN TRÁNSITO hacia ${transferDest}.`
    );

    addAuditLog(
      'Administrador',
      'Envío Traspaso Logístico',
      'StockTransfer',
      folioNumber,
      transferSource === 'Bodega 1' || transferSource === 'Bodega 2' ? 'Helios' : (transferSource as Branch),
      `Traspaso ${folioNumber}: ${transferQty} pzas de ${tire.brand} ${tire.model} salieron de ${transferSource} rumbo a ${transferDest}. En tránsito.`
    );

    setIsTransferModalOpen(false);
    setTransferNotes('');
    setTransferSelectedTireId('');
    setTransferQty(2);
  };

  // Step 2: Destination confirms physical arrival (Stock finally enters destination)
  const handleConfirmReception = (transfer: StockTransfer) => {
    if (transfer.status !== 'EN TRÁNSITO') return;

    const confirmMsg = `¿Confirmas que recibiste físicamente ${transfer.quantity} pzas de ${transfer.tireDesc} en ${transfer.toBranch}?`;
    if (!window.confirm(confirmMsg)) return;

    // Add stock to destination
    const updatedTires = tires.map(t => {
      if (t.id === transfer.tireId) {
        if (transfer.toBranch === 'Bodega 1' || transfer.toBranch === 'Bodega 2') {
          const w = { ...(t.warehouseStocks || { 'Bodega 1': 0, 'Bodega 2': 0 }) };
          w[transfer.toBranch] = (w[transfer.toBranch] || 0) + transfer.quantity;
          return { ...t, stock: t.stock + transfer.quantity, warehouseStocks: w };
        } else {
          const b = { ...t.branchStocks };
          b[transfer.toBranch as Branch] = (b[transfer.toBranch as Branch] || 0) + transfer.quantity;
          return { ...t, stock: t.stock + transfer.quantity, branchStocks: b };
        }
      }
      return t;
    });

    saveTires(updatedTires);
    setTires(updatedTires);

    // Update transfer status to RECIBIDO
    const updatedTransfers = transfers.map(tr => {
      if (tr.id === transfer.id) {
        return {
          ...tr,
          status: 'RECIBIDO' as TransferStatus,
          receivedDate: new Date().toISOString(),
          receivedUser: 'Dorian Orlando'
        };
      }
      return tr;
    });

    saveStockTransfers(updatedTransfers);
    setTransfers(updatedTransfers);

    addAndSaveNotification(
      'incoming',
      `Recepción Confirmada (${transfer.folio})`,
      `${transfer.quantity} piezas de ${transfer.tireDesc} ingresaron formalmente al inventario de ${transfer.toBranch}.`
    );

    addAuditLog(
      'Administrador',
      'Recepción Física Traspaso',
      'StockTransfer',
      transfer.folio,
      transfer.toBranch === 'Bodega 1' || transfer.toBranch === 'Bodega 2' ? 'Helios' : (transfer.toBranch as Branch),
      `Traspaso ${transfer.folio} recibido físicamente en ${transfer.toBranch}. Stock incrementado.`
    );
  };

  // ==========================================
  // TAB 3: PEDIDOS A PROVEEDOR EN CAMINO
  // ==========================================
  const [isNewSupplierOrderModal, setIsNewSupplierOrderModal] = useState(false);
  const [newOrderSupplier, setNewOrderSupplier] = useState('TORNEL');
  const [newOrderTireId, setNewOrderTireId] = useState('');
  const [newOrderQty, setNewOrderQty] = useState(8);
  const [newOrderTarget, setNewOrderTarget] = useState<LocationName>('Bodega 1');
  const [newOrderCarrier, setNewOrderCarrier] = useState('Transportes Castores');
  const [newOrderDays, setNewOrderDays] = useState(5);

  const handleCreateSupplierOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOrderTireId) return;

    const tire = tires.find(t => t.id === newOrderTireId);
    if (!tire) return;

    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + newOrderDays + 1); // +1 day margin for customer promise

    const folio = `PED-${new Date().getFullYear()}-${String(supplierOrders.length + 101).padStart(4, '0')}`;
    const newOrder: SupplierOrder = {
      id: 'SO-' + Date.now(),
      folio,
      supplier: newOrderSupplier.toUpperCase(),
      items: [
        {
          tireId: tire.id,
          code: tire.code || tire.id,
          measure: tire.size,
          brand: tire.brand,
          quantity: newOrderQty
        }
      ],
      targetBranch: newOrderTarget,
      orderDate: new Date().toISOString().split('T')[0],
      estimatedArrival: targetDate.toISOString().split('T')[0],
      status: 'PAGADO_EN_CAMINO',
      carrier: newOrderCarrier,
      registeredBy: 'Harold Anguiano'
    };

    const updated = [newOrder, ...supplierOrders];
    saveSupplierOrders(updated);
    setSupplierOrders(updated);

    addAndSaveNotification(
      'incoming',
      `Orden a Proveedor Creada (${folio})`,
      `${newOrderQty} pzas de ${tire.brand} ${tire.model} pedidas a ${newOrderSupplier}. Llegada estimada: ${newOrder.estimatedArrival}.`
    );

    addAuditLog(
      'Administrador',
      'Compra a Proveedor',
      'SupplierOrder',
      folio,
      newOrderTarget === 'Bodega 1' || newOrderTarget === 'Bodega 2' ? 'Helios' : (newOrderTarget as Branch),
      `Pedido a ${newOrderSupplier} folio ${folio} registrado con ${newOrderQty} llantas rumbo a ${newOrderTarget}.`
    );

    setIsNewSupplierOrderModal(false);
  };

  const handleReceiveSupplierOrder = (order: SupplierOrder) => {
    if (order.status !== 'PAGADO_EN_CAMINO') return;

    if (!window.confirm(`¿Confirmar recepción de mercancía para la orden ${order.folio}? Las piezas se sumarán a ${order.targetBranch}.`)) {
      return;
    }

    // Add stock for each item
    const updatedTires = tires.map(t => {
      const match = order.items.find(item => item.tireId === t.id);
      if (match) {
        const qty = match.quantity;
        if (order.targetBranch === 'Bodega 1' || order.targetBranch === 'Bodega 2') {
          const w = { ...(t.warehouseStocks || { 'Bodega 1': 0, 'Bodega 2': 0 }) };
          w[order.targetBranch] = (w[order.targetBranch] || 0) + qty;
          return { ...t, stock: t.stock + qty, warehouseStocks: w };
        } else {
          const b = { ...t.branchStocks };
          b[order.targetBranch as Branch] = (b[order.targetBranch as Branch] || 0) + qty;
          return { ...t, stock: t.stock + qty, branchStocks: b };
        }
      }
      return t;
    });

    saveTires(updatedTires);
    setTires(updatedTires);

    // Update order status
    const updatedOrders = supplierOrders.map(o => {
      if (o.id === order.id) {
        return { ...o, status: 'RECIBIDO' as const };
      }
      return o;
    });

    saveSupplierOrders(updatedOrders);
    setSupplierOrders(updatedOrders);

    addAndSaveNotification('incoming', `Mercancía Proveedor Recibida`, `La orden ${order.folio} de ${order.supplier} ingresó a ${order.targetBranch}.`);
    addAuditLog('Administrador', 'Recepción Proveedor', 'SupplierOrder', order.folio, 'Helios', `Orden ${order.folio} recibida y contabilizada.`);
  };

  // ==========================================
  // TAB 4: AUDITORÍA INVENTARIO FÍSICO (MATCH)
  // ==========================================
  const [auditLocation, setAuditLocation] = useState<LocationName>('Helios');
  const [activeAudit, setActiveAudit] = useState<PhysicalInventoryAudit | null>(null);
  const [physicalCounts, setPhysicalCounts] = useState<Record<string, number>>({});

  const handleStartAuditFreeze = () => {
    const freezeNumber = `AUD-${new Date().getFullYear()}-${String(physicalAudits.length + 1).padStart(3, '0')}`;
    const items = tires.map(t => {
      let sysStock = 0;
      if (auditLocation === 'Bodega 1' || auditLocation === 'Bodega 2') {
        sysStock = t.warehouseStocks?.[auditLocation] || 0;
      } else {
        sysStock = t.branchStocks[auditLocation as Branch] || 0;
      }

      return {
        tireId: t.id,
        code: t.code || t.id,
        measure: t.size,
        brand: t.brand,
        systemStock: sysStock,
        countedStock: sysStock, // initialize with system count
        difference: 0
      };
    });

    const totalSys = items.reduce((acc, curr) => acc + curr.systemStock, 0);

    const newAudit: PhysicalInventoryAudit = {
      id: 'AUD-' + Date.now(),
      auditNumber: freezeNumber,
      date: new Date().toISOString().split('T')[0],
      branch: auditLocation,
      status: 'EN_CONTEO',
      frozenAt: new Date().toISOString(),
      frozenBy: 'Dorian Orlando',
      items,
      totalSystem: totalSys,
      totalCounted: totalSys,
      totalDifference: 0
    };

    setActiveAudit(newAudit);

    const initCounts: Record<string, number> = {};
    items.forEach(it => {
      initCounts[it.tireId] = it.systemStock;
    });
    setPhysicalCounts(initCounts);

    addAuditLog('Administrador', 'Congelado Auditoría', 'Audit', freezeNumber, 'Helios', `Inventario congelado para auditoría en ${auditLocation}`);
  };

  const handleUpdatePhysicalCount = (tireId: string, val: number) => {
    setPhysicalCounts(prev => ({
      ...prev,
      [tireId]: Math.max(0, val)
    }));
  };

  // Calculate discrepancies
  const auditDiffAnalysis = useMemo(() => {
    if (!activeAudit) return null;

    let totalSys = 0;
    let totalCount = 0;
    let missingCount = 0;
    let surplusCount = 0;

    const rows = activeAudit.items.map(it => {
      const counted = physicalCounts[it.tireId] ?? it.systemStock;
      const diff = counted - it.systemStock;
      totalSys += it.systemStock;
      totalCount += counted;
      if (diff < 0) missingCount += Math.abs(diff);
      if (diff > 0) surplusCount += diff;

      return {
        ...it,
        countedStock: counted,
        difference: diff
      };
    });

    return {
      rows,
      totalSys,
      totalCount,
      netDiff: totalCount - totalSys,
      missingCount,
      surplusCount
    };
  }, [activeAudit, physicalCounts]);

  // Export audit match to CSV
  const handleExportAuditCSV = () => {
    if (!auditDiffAnalysis || !activeAudit) return;

    let csv = `AUDITORIA FISICA MULTILLANTAS DE LA FRONTERA\n`;
    csv += `Folio,${activeAudit.auditNumber}\n`;
    csv += `Ubicación,${activeAudit.branch}\n`;
    csv += `Fecha Congelado,${activeAudit.frozenAt}\n`;
    csv += `Responsable,${activeAudit.frozenBy}\n\n`;
    csv += `CODIGO,MARCA,MEDIDA,STOCK SISTEMA,CONTEO FISICO,DIFERENCIA,ESTADO\n`;

    auditDiffAnalysis.rows.forEach(r => {
      const status = r.difference === 0 ? 'CONCILIADO' : r.difference > 0 ? 'SOBRANTE' : 'FALTANTE';
      csv += `"${r.code}","${r.brand}","${r.measure}",${r.systemStock},${r.countedStock},${r.difference},"${status}"\n`;
    });

    csv += `\nTOTALES,,,${auditDiffAnalysis.totalSys},${auditDiffAnalysis.totalCount},${auditDiffAnalysis.netDiff},\n`;

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Auditoria_${activeAudit.branch}_${activeAudit.auditNumber}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Reconcile and apply physical counts to system
  const handleApplyAuditAdjustments = () => {
    if (!auditDiffAnalysis || !activeAudit) return;

    if (!window.confirm(`¿Confirmas aplicar los conteos físicos de la auditoría ${activeAudit.auditNumber} al stock del sistema en ${activeAudit.branch}?`)) {
      return;
    }

    const loc = activeAudit.branch;
    const updatedTires = tires.map(t => {
      const match = auditDiffAnalysis.rows.find(r => r.tireId === t.id);
      if (match) {
        const newCount = match.countedStock;
        if (loc === 'Bodega 1' || loc === 'Bodega 2') {
          const w = { ...(t.warehouseStocks || { 'Bodega 1': 0, 'Bodega 2': 0 }) };
          const oldW = w[loc] || 0;
          w[loc] = newCount;
          return { ...t, stock: t.stock + (newCount - oldW), warehouseStocks: w };
        } else {
          const b = { ...t.branchStocks };
          const oldB = b[loc as Branch] || 0;
          b[loc as Branch] = newCount;
          return { ...t, stock: t.stock + (newCount - oldB), branchStocks: b };
        }
      }
      return t;
    });

    saveTires(updatedTires);
    setTires(updatedTires);

    const completedAudit: PhysicalInventoryAudit = {
      ...activeAudit,
      status: 'FINALIZADO',
      items: auditDiffAnalysis.rows,
      totalSystem: auditDiffAnalysis.totalSys,
      totalCounted: auditDiffAnalysis.totalCount,
      totalDifference: auditDiffAnalysis.netDiff
    };

    const updatedAudits = [completedAudit, ...physicalAudits.filter(a => a.id !== activeAudit.id)];
    savePhysicalAudits(updatedAudits);
    setPhysicalAudits(updatedAudits);
    setActiveAudit(null);

    alert(`Auditoría ${completedAudit.auditNumber} conciliada exitosamente. Se ajustó el stock real en ${loc}.`);
    addAuditLog('Administrador', 'Ajuste Auditoría Conciliada', 'Audit', completedAudit.auditNumber, 'Helios', `Stock de ${loc} ajustado con base en auditoría física.`);
  };

  // ==========================================
  // TAB 5: REPORTE DE VENTAS POR RANGO
  // ==========================================
  const [salesRange, setSalesRange] = useState<'today' | 'week' | 'month' | 'year' | 'all'>('month');

  const salesReportMetrics = useMemo(() => {
    // Aggregate data from service notes
    const validNotes = notes.filter(n => n.status !== 'Pendiente');
    
    const branchSales: Record<Branch, { total: number; count: number }> = {
      'Helios': { total: 0, count: 0 },
      'San Andrés': { total: 0, count: 0 },
      'Industrial': { total: 0, count: 0 },
      'Sur Poniente': { total: 0, count: 0 },
    };

    let totalRevenue = 0;
    let totalItemsCount = 0;
    const brandCounts: Record<string, number> = {};

    validNotes.forEach(note => {
      const b = (note.branch as Branch) || 'Helios';
      const noteTotal = note.total || 0;
      totalRevenue += noteTotal;

      if (branchSales[b]) {
        branchSales[b].total += noteTotal;
        branchSales[b].count += 1;
      }

      note.items.forEach(it => {
        totalItemsCount += it.quantity;
        // Try to identify brand
        const words = it.description.split(' ');
        const brandCandidate = words[0]?.toUpperCase() || 'GENERAL';
        brandCounts[brandCandidate] = (brandCounts[brandCandidate] || 0) + it.quantity;
      });
    });

    // Top brands
    const topBrands = Object.entries(brandCounts)
      .map(([brand, qty]) => ({ brand, qty }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    return {
      totalRevenue,
      totalNotes: validNotes.length,
      totalItemsCount,
      averageTicket: validNotes.length > 0 ? totalRevenue / validNotes.length : 0,
      branchSales,
      topBrands,
      notes: validNotes
    };
  }, [notes, salesRange]);

  const handleExportSalesReportCSV = () => {
    let csv = `REPORTE DE VENTAS - MULTILLANTAS DE LA FRONTERA\n`;
    csv += `Periodo Seleccionado,${salesRange.toUpperCase()}\n`;
    csv += `Fecha de Generacion,${new Date().toLocaleString()}\n\n`;
    csv += `RESUMEN GENERAL\n`;
    csv += `Total Facturado,$${salesReportMetrics.totalRevenue.toLocaleString()} MXN\n`;
    csv += `Notas de Servicio,${salesReportMetrics.totalNotes}\n`;
    csv += `Piezas y Servicios,${salesReportMetrics.totalItemsCount}\n`;
    csv += `Ticket Promedio,$${salesReportMetrics.averageTicket.toFixed(2)} MXN\n\n`;
    csv += `DESGLOSE POR SUCURSAL\n`;
    csv += `Sucursal,Total ($ MXN),Operaciones\n`;
    (Object.keys(salesReportMetrics.branchSales) as Branch[]).forEach(b => {
      csv += `"${b}",$${salesReportMetrics.branchSales[b].total.toLocaleString()},${salesReportMetrics.branchSales[b].count}\n`;
    });
    csv += `\nDETALLE DE NOTAS\n`;
    csv += `FOLIO,FECHA,CLIENTE,SUCURSAL,TIPO,TOTAL\n`;
    salesReportMetrics.notes.forEach(n => {
      csv += `"${n.folio}","${n.date}","${n.clienteNombre}","${n.branch}","${n.type}",$${n.total}\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Reporte_Ventas_${salesRange}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20 font-sans">
      {/* Header Section */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-brand-border/40 pb-6">
        <div className="flex items-center gap-6">
          <AppLogo className="h-12 w-auto hidden md:block" />
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-brand-blue rounded-xl flex items-center justify-center text-white shadow-lg shadow-brand-blue/20">
                <Box size={22} />
              </div>
              <h2 className="text-3xl font-black tracking-tight text-white italic uppercase">
                INVENTARIO <span className="text-brand-blue">MULTIBODEGA</span>
              </h2>
            </div>
            <p className="text-slate-400 text-[11px] font-black uppercase tracking-[0.2em] mt-1 border-l-2 border-brand-blue pl-3">
              Administración Centralizada • 4 Sucursales & 2 Bodegas • Ciudad Acuña
            </p>
          </div>
        </div>

        {/* Global Summary Badge */}
        <div className="flex items-center gap-3">
          <div className="bg-[#050505] border border-brand-border rounded-2xl px-5 py-3 flex items-center gap-3 shadow-xl">
            <span className="w-2.5 h-2.5 rounded-full bg-brand-blue animate-pulse" />
            <div>
              <p className="text-[9px] font-black uppercase text-slate-500 tracking-wider">Red de Sucursales</p>
              <p className="text-xs font-black text-white">4 PUNTOS + 2 BODEGAS</p>
            </div>
          </div>
          <div className="bg-[#050505] border border-brand-border rounded-2xl px-5 py-3 flex items-center gap-3 shadow-xl">
            <Package size={16} className="text-brand-gold" />
            <div>
              <p className="text-[9px] font-black uppercase text-slate-500 tracking-wider">Existencia Global</p>
              <p className="text-sm font-black text-brand-gold font-mono">
                {tires.reduce((acc, t) => acc + t.stock, 0).toLocaleString()} pzas
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* 5 SUB-TABS NAVIGATION */}
      <div className="bg-[#05080E] border border-brand-border/60 p-2 rounded-2xl flex flex-wrap gap-2 justify-between items-center shadow-2xl">
        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => setMainTab('stock')}
            className={`py-2.5 px-4 rounded-xl flex items-center gap-2 text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
              mainTab === 'stock'
                ? 'bg-brand-blue text-white shadow-lg shadow-brand-blue/30 border border-brand-blue/30'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Layers size={15} /> Existencias y Catálogo
          </button>

          <button
            type="button"
            onClick={() => setMainTab('transfers')}
            className={`py-2.5 px-4 rounded-xl flex items-center gap-2 text-xs font-black uppercase tracking-wider transition-all cursor-pointer relative ${
              mainTab === 'transfers'
                ? 'bg-brand-gold text-black shadow-lg shadow-brand-gold/30 font-black'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <ArrowRightLeft size={15} /> Traspasos en Tránsito
            {transfers.filter(t => t.status === 'EN TRÁNSITO').length > 0 && (
              <span className="bg-brand-red text-white text-[9px] font-black px-1.5 py-0.5 rounded-full ml-1 animate-pulse">
                {transfers.filter(t => t.status === 'EN TRÁNSITO').length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMainTab('supplier-orders')}
            className={`py-2.5 px-4 rounded-xl flex items-center gap-2 text-xs font-black uppercase tracking-wider transition-all cursor-pointer relative ${
              mainTab === 'supplier-orders'
                ? 'bg-brand-red text-white shadow-lg shadow-brand-red/30'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Truck size={15} /> Pedidos a Proveedor en Camino
            {supplierOrders.filter(o => o.status === 'PAGADO_EN_CAMINO').length > 0 && (
              <span className="bg-brand-gold text-black text-[9px] font-black px-1.5 py-0.5 rounded-full ml-1">
                {supplierOrders.filter(o => o.status === 'PAGADO_EN_CAMINO').length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMainTab('physical-audit')}
            className={`py-2.5 px-4 rounded-xl flex items-center gap-2 text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
              mainTab === 'physical-audit'
                ? 'bg-brand-blue text-white shadow-lg shadow-brand-blue/30 border border-brand-blue/30'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <ShieldCheck size={15} /> Auditoría Físico & Match
          </button>

          <button
            type="button"
            onClick={() => setMainTab('sales-report')}
            className={`py-2.5 px-4 rounded-xl flex items-center gap-2 text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
              mainTab === 'sales-report'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <TrendingUp size={15} /> Reporte de Ventas por Rango
          </button>
        </div>

        {/* Global Action Button */}
        {isAdmin && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsTransferModalOpen(true)}
              className="py-2.5 px-4 bg-brand-gold text-black hover:bg-brand-gold/90 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-md transition-all flex items-center gap-2 cursor-pointer"
            >
              <ArrowRightLeft size={13} strokeWidth={3} /> + Nuevo Traspaso
            </button>
          </div>
        )}
      </div>

      {/* ========================================================
          SUB-TAB 1: EXISTENCIAS Y CATÁLOGO
      ======================================================== */}
      {mainTab === 'stock' && (
        <div className="space-y-6">
          {/* Sub-channel pills (Sucursales vs Bodegas) */}
          <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4 bg-[#0A101D] p-3 rounded-2xl border border-brand-border/40">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setActiveAccessTab('sucursales')}
                className={`py-2 px-4 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 ${
                  activeAccessTab === 'sucursales'
                    ? 'bg-brand-blue text-white shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Building2 size={14} /> 4 Sucursales Físicas
              </button>
              <button
                type="button"
                onClick={() => setActiveAccessTab('bodega1')}
                className={`py-2 px-4 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 ${
                  activeAccessTab === 'bodega1'
                    ? 'bg-brand-gold text-black shadow-md font-black'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Box size={14} /> Bodega 1 (Central)
              </button>
              <button
                type="button"
                onClick={() => setActiveAccessTab('bodega2')}
                className={`py-2 px-4 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 ${
                  activeAccessTab === 'bodega2'
                    ? 'bg-brand-gold text-black shadow-md font-black'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Layers size={14} /> Bodega 2 (Importaciones)
              </button>
            </div>

            {/* View Mode Buttons */}
            <div className="flex items-center gap-2">
              <div className="bg-brand-dark border border-brand-border p-1 rounded-xl flex">
                <button
                  onClick={() => setViewMode('table')}
                  className={`p-2 rounded-lg transition-all ${viewMode === 'table' ? 'bg-brand-blue text-white' : 'text-slate-500 hover:text-white'}`}
                  title="Vista Tabla ERP"
                >
                  <FileSpreadsheet size={15} />
                </button>
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-2 rounded-lg transition-all ${viewMode === 'grid' ? 'bg-brand-blue text-white' : 'text-slate-500 hover:text-white'}`}
                  title="Vista Cuadrícula"
                >
                  <Grid size={15} />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-2 rounded-lg transition-all ${viewMode === 'list' ? 'bg-brand-blue text-white' : 'text-slate-500 hover:text-white'}`}
                  title="Vista Lista"
                >
                  <List size={15} />
                </button>
              </div>
            </div>
          </div>

          {/* Search & Brand Filter */}
          <div className="flex flex-col sm:flex-row gap-3 items-center">
            <div className="relative flex-1 w-full">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
              <input
                type="text"
                placeholder="Buscar por código, marca, modelo, o medida (ej. 185/75R14, Tornel, Sunfull)..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-[#05080E] border border-brand-border rounded-xl pl-11 pr-4 py-2.5 text-xs text-white outline-none focus:border-brand-blue transition-all"
              />
            </div>
            <select
              value={selectedBrand}
              onChange={(e) => setSelectedBrand(e.target.value)}
              className="bg-[#05080E] border border-brand-border rounded-xl px-4 py-2.5 text-xs font-black uppercase text-slate-300 outline-none cursor-pointer"
            >
              {brands.map(b => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>

          {/* VIEW: TABLE ERP */}
          {viewMode === 'table' ? (
            <div className="bg-[#05080E] border border-brand-border/60 rounded-2xl overflow-hidden shadow-2xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0D1524] text-slate-400 font-mono text-[9px] uppercase tracking-wider border-b border-brand-border/60">
                    <tr>
                      <th className="py-3 px-3">CÓDIGO</th>
                      <th className="py-3 px-3">MARCA & MODELO</th>
                      <th className="py-3 px-3">MEDIDA</th>
                      <th className="py-3 px-2 text-center text-brand-gold">LOCAL</th>
                      <th className="py-3 px-2 text-right">PRECIO ($)</th>
                      <th className="py-3 px-2 text-center text-cyan-400">HELIOS</th>
                      <th className="py-3 px-2 text-center text-blue-400">SAN ANDRÉS</th>
                      <th className="py-3 px-2 text-center text-amber-400">INDUSTRIAL</th>
                      <th className="py-3 px-2 text-center text-emerald-400">SUR PONIENTE</th>
                      <th className="py-3 px-2 text-center text-purple-400">BODEGA 1</th>
                      <th className="py-3 px-2 text-center text-pink-400">BODEGA 2</th>
                      <th className="py-3 px-2 text-center font-bold text-white bg-black/40">FÍSICO</th>
                      <th className="py-3 px-2 text-center font-bold text-amber-400 bg-amber-500/10">APARTADAS</th>
                      <th className="py-3 px-2 text-center font-black text-emerald-400 bg-emerald-500/10">DISPONIBLE</th>
                      <th className="py-3 px-2 text-center">ALERTA</th>
                      {isAdmin && <th className="py-3 px-3 text-center">ACCIONES</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-border/30 font-mono text-[11px]">
                    {filteredTires.map(t => {
                      const row = tableEditableData[t.id] || {
                        price: t.price || 0,
                        helios: t.branchStocks?.['Helios'] || 0,
                        sanAndres: t.branchStocks?.['San Andrés'] || 0,
                        industrial: t.branchStocks?.['Industrial'] || 0,
                        surPoniente: t.branchStocks?.['Sur Poniente'] || 0,
                        bodega1: t.warehouseStocks?.['Bodega 1'] || 0,
                        bodega2: t.warehouseStocks?.['Bodega 2'] || 0,
                      };

                      const totalCurrent = 
                        (row.helios || 0) + (row.sanAndres || 0) + 
                        (row.industrial || 0) + (row.surPoniente || 0) + 
                        (row.bodega1 || 0) + (row.bodega2 || 0);

                      const minStock = t.min || 4;
                      const isLowStock = totalCurrent <= minStock;

                      return (
                        <tr key={t.id} className="hover:bg-white/[0.02] transition-colors">
                          <td className="py-2.5 px-3 font-black text-brand-gold">{t.code || t.id}</td>
                          <td className="py-2.5 px-3 font-sans">
                            <span className="font-black text-white">{t.brand}</span>
                            <span className="text-slate-400 ml-1.5">{t.model}</span>
                          </td>
                          <td className="py-2.5 px-3 font-black text-white">{t.size}</td>
                          <td className="py-2.5 px-2 text-center text-slate-400">{t.local || 'A-01'}</td>
                          <td className="py-2.5 px-2 text-right">
                            {isAdmin ? (
                              <input
                                type="number"
                                value={row.price}
                                onChange={(e) => handleTableCellChange(t.id, 'price', Number(e.target.value))}
                                className="w-16 bg-black/60 border border-brand-border/60 rounded px-1.5 py-0.5 text-right text-brand-gold font-bold outline-none"
                              />
                            ) : (
                              <span className="text-brand-gold font-bold">${t.price?.toLocaleString()}</span>
                            )}
                          </td>

                          {/* Branch 1: Helios */}
                          <td className="py-2.5 px-2 text-center">
                            {isAdmin ? (
                              <input
                                type="number"
                                value={row.helios}
                                onChange={(e) => handleTableCellChange(t.id, 'helios', Number(e.target.value))}
                                className="w-12 bg-black/60 border border-brand-border/60 rounded px-1 py-0.5 text-center text-cyan-300 font-bold outline-none"
                              />
                            ) : (
                              <span className="text-cyan-300">{t.branchStocks?.['Helios'] || 0}</span>
                            )}
                          </td>

                          {/* Branch 2: San Andrés */}
                          <td className="py-2.5 px-2 text-center">
                            {isAdmin ? (
                              <input
                                type="number"
                                value={row.sanAndres}
                                onChange={(e) => handleTableCellChange(t.id, 'sanAndres', Number(e.target.value))}
                                className="w-12 bg-black/60 border border-brand-border/60 rounded px-1 py-0.5 text-center text-blue-300 font-bold outline-none"
                              />
                            ) : (
                              <span className="text-blue-300">{t.branchStocks?.['San Andrés'] || 0}</span>
                            )}
                          </td>

                          {/* Branch 3: Industrial */}
                          <td className="py-2.5 px-2 text-center">
                            {isAdmin ? (
                              <input
                                type="number"
                                value={row.industrial}
                                onChange={(e) => handleTableCellChange(t.id, 'industrial', Number(e.target.value))}
                                className="w-12 bg-black/60 border border-brand-border/60 rounded px-1 py-0.5 text-center text-amber-300 font-bold outline-none"
                              />
                            ) : (
                              <span className="text-amber-300">{t.branchStocks?.['Industrial'] || 0}</span>
                            )}
                          </td>

                          {/* Branch 4: Sur Poniente */}
                          <td className="py-2.5 px-2 text-center">
                            {isAdmin ? (
                              <input
                                type="number"
                                value={row.surPoniente}
                                onChange={(e) => handleTableCellChange(t.id, 'surPoniente', Number(e.target.value))}
                                className="w-12 bg-black/60 border border-brand-border/60 rounded px-1 py-0.5 text-center text-emerald-300 font-bold outline-none"
                              />
                            ) : (
                              <span className="text-emerald-300">{t.branchStocks?.['Sur Poniente'] || 0}</span>
                            )}
                          </td>

                          {/* Bodega 1 */}
                          <td className="py-2.5 px-2 text-center">
                            {isAdmin ? (
                              <input
                                type="number"
                                value={row.bodega1}
                                onChange={(e) => handleTableCellChange(t.id, 'bodega1', Number(e.target.value))}
                                className="w-12 bg-black/60 border border-brand-border/60 rounded px-1 py-0.5 text-center text-purple-300 font-bold outline-none"
                              />
                            ) : (
                              <span className="text-purple-300">{t.warehouseStocks?.['Bodega 1'] || 0}</span>
                            )}
                          </td>

                          {/* Bodega 2 */}
                          <td className="py-2.5 px-2 text-center">
                            {isAdmin ? (
                              <input
                                type="number"
                                value={row.bodega2}
                                onChange={(e) => handleTableCellChange(t.id, 'bodega2', Number(e.target.value))}
                                className="w-12 bg-black/60 border border-brand-border/60 rounded px-1 py-0.5 text-center text-pink-300 font-bold outline-none"
                              />
                            ) : (
                              <span className="text-pink-300">{t.warehouseStocks?.['Bodega 2'] || 0}</span>
                            )}
                          </td>

                          {/* 1. Físico */}
                          <td className="py-2.5 px-2 text-center font-bold text-slate-200 text-xs bg-black/40">{totalCurrent}</td>

                          {/* 2. Apartadas */}
                          <td className="py-2.5 px-2 text-center font-bold text-xs bg-amber-500/5">
                            {(t.totalReserved || 0) > 0 ? (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-black">
                                🔒 {t.totalReserved}
                              </span>
                            ) : (
                              <span className="text-slate-600 text-[10px]">0</span>
                            )}
                          </td>

                          {/* 3. Disponible */}
                          <td className="py-2.5 px-2 text-center font-black text-xs bg-emerald-500/5">
                            <span className={`px-1.5 py-0.5 rounded font-black text-[10px] ${
                              Math.max(0, totalCurrent - (t.totalReserved || 0)) > 0
                                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                : 'bg-red-500/20 text-red-400 border border-red-500/30'
                            }`}>
                              {Math.max(0, totalCurrent - (t.totalReserved || 0))}
                            </span>
                          </td>

                          {/* Alerta de Stock Mínimo Individual */}
                          <td className="py-2.5 px-2 text-center">
                            {isLowStock ? (
                              <span className="px-2 py-0.5 bg-brand-red/20 text-brand-red border border-brand-red/30 rounded text-[9px] font-black inline-flex items-center gap-1">
                                <AlertTriangle size={10} /> MÍN ({minStock})
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded text-[9px] font-black">
                                OK
                              </span>
                            )}
                          </td>

                          {/* Acciones */}
                          {isAdmin && (
                            <td className="py-2.5 px-3 text-center">
                              <button
                                onClick={() => handleSaveTableRow(t.id)}
                                className={`px-2.5 py-1 rounded text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                                  row.saved 
                                    ? 'bg-emerald-600 text-white' 
                                    : 'bg-brand-blue hover:bg-brand-blue/90 text-white shadow-sm'
                                }`}
                                title="Guardar cambios de fila"
                              >
                                {row.saved ? 'Guardado' : 'Guardar'}
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            /* CARDS OR LIST VIEW */
            <div className={viewMode === 'grid' ? "grid grid-cols-1 md:grid-cols-3 xl:grid-cols-4 gap-4" : "space-y-3"}>
              {filteredTires.map(t => {
                let displayedStock = 0;
                if (activeAccessTab === 'sucursales') {
                  displayedStock = 
                    (t.branchStocks['Helios'] || 0) + (t.branchStocks['San Andrés'] || 0) + 
                    (t.branchStocks['Industrial'] || 0) + (t.branchStocks['Sur Poniente'] || 0);
                } else if (activeAccessTab === 'bodega1') {
                  displayedStock = t.warehouseStocks?.['Bodega 1'] || 0;
                } else {
                  displayedStock = t.warehouseStocks?.['Bodega 2'] || 0;
                }

                const minStock = t.min || 4;

                return (
                  <div key={t.id} className="bg-[#05080E] border border-brand-border/60 rounded-2xl p-4 space-y-3 hover:border-brand-blue/40 transition-all">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="text-[10px] font-black text-brand-gold font-mono">#{t.code || t.id}</span>
                        <h4 className="font-black text-white text-sm">{t.brand} {t.model}</h4>
                        <p className="text-xs text-slate-400 font-mono font-bold">{t.size}</p>
                      </div>
                      <span className="text-sm font-black text-brand-gold font-mono">${t.price?.toLocaleString()}</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[10px] font-mono bg-black/40 p-2 rounded-xl">
                      <div>
                        <span className="text-slate-500 block uppercase">Canal</span>
                        <span className="font-bold text-white capitalize">{activeAccessTab}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block uppercase">Existencia</span>
                        <span className={`font-black ${displayedStock <= minStock ? 'text-brand-red' : 'text-emerald-400'}`}>
                          {displayedStock} pzas {displayedStock <= minStock && `(Mín ${minStock})`}
                        </span>
                      </div>
                    </div>

                    {isAdmin && (
                      <div className="flex gap-2 pt-2 border-t border-brand-border/40">
                        <button
                          onClick={() => handleDirectAdd(t.id, activeAccessTab === 'sucursales' ? 'Helios' : activeAccessTab === 'bodega1' ? 'Bodega 1' : 'Bodega 2')}
                          className="flex-1 py-1.5 bg-brand-blue/20 hover:bg-brand-blue text-brand-blue hover:text-white rounded-lg text-[9px] font-black uppercase tracking-wider transition-all"
                        >
                          +4 Pzas Rápido
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================
          SUB-TAB 2: TRASPASOS EN TRÁNSITO (2-STEP FLOW)
      ======================================================== */}
      {mainTab === 'transfers' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-[#0A101D] p-4 rounded-2xl border border-brand-border/60">
            <div>
              <h3 className="text-lg font-black text-white italic uppercase flex items-center gap-2">
                <ArrowRightLeft className="text-brand-gold" size={18} /> CONTROL DE TRASPASOS EN DOS PASOS
              </h3>
              <p className="text-slate-400 text-xs mt-1">
                El stock se descuenta del origen pero <strong>no ingresa al destino</strong> hasta que el encargado confirme la recepción física de la mercancía.
              </p>
            </div>
            {isAdmin && (
              <button
                onClick={() => setIsTransferModalOpen(true)}
                className="py-2.5 px-4 bg-brand-gold text-black rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-lg shadow-brand-gold/20 cursor-pointer"
              >
                <Plus size={14} strokeWidth={3} /> Nuevo Traspaso
              </button>
            )}
          </div>

          <div className="bg-[#05080E] border border-brand-border/60 rounded-2xl overflow-hidden shadow-2xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-[#0D1524] text-slate-400 text-[9px] uppercase tracking-wider border-b border-brand-border/60">
                  <tr>
                    <th className="py-3 px-4">FOLIO</th>
                    <th className="py-3 px-4">PRODUCTO</th>
                    <th className="py-3 px-3 text-center text-brand-red">ORIGEN</th>
                    <th className="py-3 px-3 text-center text-brand-gold">DESTINO</th>
                    <th className="py-3 px-3 text-center">CANTIDAD</th>
                    <th className="py-3 px-3 text-center">ESTADO</th>
                    <th className="py-3 px-4">FECHA ENVÍO</th>
                    <th className="py-3 px-4 text-center">ACCIÓN DESTINO</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-border/30 text-[11px]">
                  {transfers.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-500 font-sans">
                        No hay traspasos registrados en el sistema.
                      </td>
                    </tr>
                  ) : (
                    transfers.map(tr => (
                      <tr key={tr.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-3 px-4 font-black text-brand-gold">{tr.folio}</td>
                        <td className="py-3 px-4 font-sans text-white font-bold">{tr.tireDesc}</td>
                        <td className="py-3 px-3 text-center text-slate-300 font-bold">{tr.fromBranch}</td>
                        <td className="py-3 px-3 text-center text-brand-gold font-bold">{tr.toBranch}</td>
                        <td className="py-3 px-3 text-center font-black text-white">{tr.quantity} pzas</td>
                        <td className="py-3 px-3 text-center">
                          {tr.status === 'EN TRÁNSITO' ? (
                            <span className="px-2.5 py-1 bg-amber-500/10 text-amber-400 border border-amber-500/30 rounded-lg text-[9px] font-black inline-flex items-center gap-1 animate-pulse">
                              <Truck size={10} /> EN TRÁNSITO
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 rounded-lg text-[9px] font-black inline-flex items-center gap-1">
                              <CheckCircle2 size={10} /> RECIBIDO
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-400 text-[10px]">
                          {new Date(tr.sentDate).toLocaleDateString()} {new Date(tr.sentDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td className="py-3 px-4 text-center font-sans">
                          {tr.status === 'EN TRÁNSITO' ? (
                            <button
                              onClick={() => handleConfirmReception(tr)}
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[10px] font-black uppercase tracking-wider shadow-md transition-all flex items-center gap-1 mx-auto cursor-pointer"
                            >
                              <Check size={12} strokeWidth={3} /> Confirmar Recepción Física
                            </button>
                          ) : (
                            <span className="text-[10px] text-slate-500 italic">
                              Recibido por {tr.receivedUser || 'Operador'}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          SUB-TAB 3: PEDIDOS A PROVEEDOR EN CAMINO
      ======================================================== */}
      {mainTab === 'supplier-orders' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-[#0A101D] p-4 rounded-2xl border border-brand-border/60">
            <div>
              <h3 className="text-lg font-black text-white italic uppercase flex items-center gap-2">
                <Truck className="text-brand-red" size={18} /> PEDIDOS A PROVEEDORES EN CAMINO
              </h3>
              <p className="text-slate-400 text-xs mt-1">
                Monitoreo de embarques con fecha prometida calculada con margen de seguridad (+1 día para promesas a clientes).
              </p>
            </div>
            {isAdmin && (
              <button
                onClick={() => setIsNewSupplierOrderModal(true)}
                className="py-2.5 px-4 bg-brand-red text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-lg shadow-brand-red/20 cursor-pointer"
              >
                <Plus size={14} strokeWidth={3} /> Nueva Orden a Proveedor
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {supplierOrders.map(order => (
              <div key={order.id} className="bg-[#05080E] border border-brand-border/60 rounded-2xl p-5 space-y-4 hover:border-brand-red/40 transition-all">
                <div className="flex justify-between items-start border-b border-brand-border/40 pb-3">
                  <div>
                    <span className="text-[10px] font-mono text-brand-gold font-black">{order.folio}</span>
                    <h4 className="text-base font-black text-white uppercase">{order.supplier}</h4>
                    <p className="text-xs text-slate-400 font-sans">Transporte: {order.carrier || 'Castores'}</p>
                  </div>
                  <span className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase font-mono ${
                    order.status === 'PAGADO_EN_CAMINO'
                      ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                      : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                  }`}>
                    {order.status === 'PAGADO_EN_CAMINO' ? 'EN CAMINO' : 'RECIBIDO EN BODEGA'}
                  </span>
                </div>

                {/* Items list */}
                <div className="space-y-2">
                  <p className="text-[9px] font-black text-slate-500 uppercase tracking-wider font-mono">Productos en Tránsito:</p>
                  {order.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between items-center bg-black/40 p-2 rounded-xl text-xs font-mono">
                      <span className="text-white font-bold">{item.brand} ({item.measure})</span>
                      <span className="text-brand-gold font-black">{item.quantity} piezas</span>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-2 text-[10px] font-mono bg-[#0D1524] p-3 rounded-xl border border-brand-border/30">
                  <div>
                    <span className="text-slate-500 block uppercase">Fecha Pedido</span>
                    <span className="font-bold text-slate-200">{order.orderDate || '2026-11-20'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block uppercase">Destino</span>
                    <span className="font-bold text-white">{order.targetBranch}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block uppercase">Llegada Prometida</span>
                    <span className="font-bold text-brand-gold">{order.estimatedArrival} (+1d margen)</span>
                  </div>
                </div>

                {order.status === 'PAGADO_EN_CAMINO' && isAdmin && (
                  <button
                    onClick={() => handleReceiveSupplierOrder(order)}
                    className="w-full py-2.5 bg-brand-blue hover:bg-brand-blue/90 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-lg shadow-brand-blue/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <CheckCircle2 size={14} /> Confirmar Llegada / Ingresar a Stock
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================
          SUB-TAB 4: AUDITORÍA INVENTARIO FÍSICO (MATCH)
      ======================================================== */}
      {mainTab === 'physical-audit' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-[#0A101D] p-4 rounded-2xl border border-brand-border/60">
            <div>
              <h3 className="text-lg font-black text-white italic uppercase flex items-center gap-2">
                <ShieldCheck className="text-brand-blue" size={18} /> AUDITORÍA FÍSICA & MATCH DE CONCILIACIÓN
              </h3>
              <p className="text-slate-400 text-xs mt-1">
                Congela el stock de sistema, captura el conteo real en piso y genera el reporte automático de sobrantes y faltantes (+/-).
              </p>
            </div>

            {/* Location selector and freeze button */}
            <div className="flex items-center gap-3">
              <select
                value={auditLocation}
                onChange={(e) => setAuditLocation(e.target.value as LocationName)}
                disabled={!!activeAudit}
                className="bg-[#05080E] border border-brand-border rounded-xl px-4 py-2.5 text-xs font-black uppercase text-white outline-none cursor-pointer"
              >
                <optgroup label="Sucursales">
                  <option value="Helios">Sucursal Helios</option>
                  <option value="San Andrés">Sucursal San Andrés</option>
                  <option value="Industrial">Sucursal Industrial</option>
                  <option value="Sur Poniente">Sucursal Sur Poniente</option>
                </optgroup>
                <optgroup label="Bodegas">
                  <option value="Bodega 1">Bodega 1 (Central)</option>
                  <option value="Bodega 2">Bodega 2 (Importaciones)</option>
                </optgroup>
              </select>

              {!activeAudit ? (
                <button
                  onClick={handleStartAuditFreeze}
                  className="py-2.5 px-4 bg-brand-blue hover:bg-brand-blue/90 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-lg shadow-brand-blue/20 cursor-pointer"
                >
                  <Clock size={14} /> Iniciar Conteo / Congelar Stock
                </button>
              ) : (
                <div className="flex gap-2">
                  <button
                    onClick={handleExportAuditCSV}
                    className="py-2.5 px-3 bg-brand-matte border border-brand-border hover:border-brand-gold text-brand-gold rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download size={14} /> Exportar Excel
                  </button>
                  <button
                    onClick={handleApplyAuditAdjustments}
                    className="py-2.5 px-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-lg shadow-emerald-600/30"
                  >
                    <Check size={14} strokeWidth={3} /> Aplicar Ajuste
                  </button>
                </div>
              )}
            </div>
          </div>

          {activeAudit && auditDiffAnalysis ? (
            <div className="space-y-4">
              {/* Summary KPIs */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-[#05080E] border border-brand-border/60 p-4 rounded-2xl">
                  <span className="text-[10px] text-slate-500 uppercase font-mono block">Stock Sistema</span>
                  <span className="text-xl font-black text-white font-mono">{auditDiffAnalysis.totalSys} pzas</span>
                </div>
                <div className="bg-[#05080E] border border-brand-border/60 p-4 rounded-2xl">
                  <span className="text-[10px] text-slate-500 uppercase font-mono block">Conteo Físico Real</span>
                  <span className="text-xl font-black text-brand-gold font-mono">{auditDiffAnalysis.totalCount} pzas</span>
                </div>
                <div className="bg-[#05080E] border border-brand-border/60 p-4 rounded-2xl">
                  <span className="text-[10px] text-slate-500 uppercase font-mono block">Faltantes (-)</span>
                  <span className="text-xl font-black text-brand-red font-mono">-{auditDiffAnalysis.missingCount} pzas</span>
                </div>
                <div className="bg-[#05080E] border border-brand-border/60 p-4 rounded-2xl">
                  <span className="text-[10px] text-slate-500 uppercase font-mono block">Sobrantes (+)</span>
                  <span className="text-xl font-black text-emerald-400 font-mono">+{auditDiffAnalysis.surplusCount} pzas</span>
                </div>
              </div>

              {/* Counting Table */}
              <div className="bg-[#05080E] border border-brand-border/60 rounded-2xl overflow-hidden shadow-2xl">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs font-mono">
                    <thead className="bg-[#0D1524] text-slate-400 text-[9px] uppercase tracking-wider border-b border-brand-border/60">
                      <tr>
                        <th className="py-3 px-4">CÓDIGO</th>
                        <th className="py-3 px-4">PRODUCTO / MEDIDA</th>
                        <th className="py-3 px-3 text-center">STOCK SISTEMA</th>
                        <th className="py-3 px-3 text-center text-brand-gold">CONTEO FÍSICO</th>
                        <th className="py-3 px-3 text-center">DIFERENCIA</th>
                        <th className="py-3 px-4 text-center">ESTADO</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-brand-border/30 text-[11px]">
                      {auditDiffAnalysis.rows.map(row => (
                        <tr key={row.tireId} className="hover:bg-white/[0.02]">
                          <td className="py-2.5 px-4 font-black text-brand-gold">{row.code}</td>
                          <td className="py-2.5 px-4 font-sans text-white font-bold">{row.brand} ({row.measure})</td>
                          <td className="py-2.5 px-3 text-center text-slate-300 font-bold">{row.systemStock}</td>
                          <td className="py-2.5 px-3 text-center">
                            <input
                              type="number"
                              min={0}
                              value={row.countedStock}
                              onChange={(e) => handleUpdatePhysicalCount(row.tireId, Number(e.target.value))}
                              className="w-16 bg-black/60 border border-brand-border rounded px-2 py-1 text-center text-brand-gold font-black outline-none focus:border-brand-blue"
                            />
                          </td>
                          <td className={`py-2.5 px-3 text-center font-black ${
                            row.difference === 0 ? 'text-slate-400' : row.difference > 0 ? 'text-emerald-400' : 'text-brand-red'
                          }`}>
                            {row.difference > 0 ? `+${row.difference}` : row.difference}
                          </td>
                          <td className="py-2.5 px-4 text-center">
                            {row.difference === 0 ? (
                              <span className="text-emerald-400 font-bold text-[10px] inline-flex items-center gap-1">
                                <Check size={12} /> Conciliado
                              </span>
                            ) : row.difference > 0 ? (
                              <span className="text-blue-400 font-bold text-[10px] inline-flex items-center gap-1">
                                <ArrowUpRight size={12} /> Sobrante
                              </span>
                            ) : (
                              <span className="text-brand-red font-bold text-[10px] inline-flex items-center gap-1">
                                <ArrowDownRight size={12} /> Faltante
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-[#05080E] border border-brand-border/60 rounded-2xl p-12 text-center text-slate-500">
              <ShieldCheck size={48} className="mx-auto mb-3 text-slate-600" />
              <p className="text-sm font-bold uppercase text-white">No hay ninguna auditoría activa en curso</p>
              <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                Selecciona la sucursal o bodega deseada arriba y pulsa <strong>"Iniciar Conteo / Congelar Stock"</strong> para comenzar la verificación física.
              </p>
            </div>
          )}
        </div>
      )}

      {/* ========================================================
          SUB-TAB 5: REPORTE DE VENTAS POR RANGO (1-CLICK)
      ======================================================== */}
      {mainTab === 'sales-report' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-[#0A101D] p-4 rounded-2xl border border-brand-border/60">
            <div>
              <h3 className="text-lg font-black text-white italic uppercase flex items-center gap-2">
                <TrendingUp className="text-emerald-400" size={18} /> REPORTE DE VENTAS EN 1 CLIC
              </h3>
              <p className="text-slate-400 text-xs mt-1">
                Generador de reportes consolidados por rango de fechas, mes o año con desglose de sucursales y marcas.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex bg-[#05080E] border border-brand-border p-1 rounded-xl">
                {(['today', 'week', 'month', 'year', 'all'] as const).map(p => (
                  <button
                    key={p}
                    onClick={() => setSalesRange(p)}
                    className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                      salesRange === p ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {p === 'today' ? 'Hoy' : p === 'week' ? 'Semana' : p === 'month' ? 'Mes' : p === 'year' ? 'Año' : 'Todo'}
                  </button>
                ))}
              </div>

              <button
                onClick={handleExportSalesReportCSV}
                className="py-2 px-3 bg-brand-gold text-black rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md cursor-pointer"
              >
                <Download size={14} /> Exportar Reporte
              </button>
            </div>
          </div>

          {/* Metrics Overview */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-[#05080E] border border-brand-border/60 p-5 rounded-2xl space-y-1">
              <span className="text-[10px] font-mono uppercase text-slate-500">Ingresos Totales</span>
              <p className="text-2xl font-black text-emerald-400 font-mono">
                ${salesReportMetrics.totalRevenue.toLocaleString()}
              </p>
              <span className="text-[9px] text-slate-500 font-mono">Pesos Mexicanos (MXN)</span>
            </div>

            <div className="bg-[#05080E] border border-brand-border/60 p-5 rounded-2xl space-y-1">
              <span className="text-[10px] font-mono uppercase text-slate-500">Notas de Servicio</span>
              <p className="text-2xl font-black text-white font-mono">
                {salesReportMetrics.totalNotes}
              </p>
              <span className="text-[9px] text-slate-500 font-mono">Operaciones cerradas</span>
            </div>

            <div className="bg-[#05080E] border border-brand-border/60 p-5 rounded-2xl space-y-1">
              <span className="text-[10px] font-mono uppercase text-slate-500">Piezas & Servicios</span>
              <p className="text-2xl font-black text-brand-gold font-mono">
                {salesReportMetrics.totalItemsCount}
              </p>
              <span className="text-[9px] text-slate-500 font-mono">Llantas/instalaciones</span>
            </div>

            <div className="bg-[#05080E] border border-brand-border/60 p-5 rounded-2xl space-y-1">
              <span className="text-[10px] font-mono uppercase text-slate-500">Ticket Promedio</span>
              <p className="text-2xl font-black text-cyan-400 font-mono">
                ${salesReportMetrics.averageTicket.toFixed(2)}
              </p>
              <span className="text-[9px] text-slate-500 font-mono">Por cliente atendido</span>
            </div>
          </div>

          {/* Branch breakdown cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {(Object.keys(salesReportMetrics.branchSales) as Branch[]).map(b => (
              <div key={b} className="bg-[#05080E] border border-brand-border/60 p-4 rounded-2xl space-y-2">
                <span className="text-xs font-black uppercase text-brand-blue tracking-wider">{b}</span>
                <p className="text-lg font-black text-white font-mono">
                  ${salesReportMetrics.branchSales[b].total.toLocaleString()}
                </p>
                <p className="text-[10px] text-slate-400 font-mono">
                  {salesReportMetrics.branchSales[b].count} notas de venta
                </p>
              </div>
            ))}
          </div>

          {/* Notes list */}
          <div className="bg-[#05080E] border border-brand-border/60 rounded-2xl overflow-hidden shadow-2xl">
            <div className="p-4 border-b border-brand-border/60 bg-[#0D1524]">
              <h4 className="text-xs font-black uppercase text-slate-300 tracking-wider">Detalle de Operaciones en Periodo</h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-[#0A101D] text-slate-500 text-[9px] uppercase tracking-wider border-b border-brand-border/40">
                  <tr>
                    <th className="py-2.5 px-4">FOLIO</th>
                    <th className="py-2.5 px-4">FECHA</th>
                    <th className="py-2.5 px-4">CLIENTE</th>
                    <th className="py-2.5 px-3">SUCURSAL</th>
                    <th className="py-2.5 px-3">TIPO</th>
                    <th className="py-2.5 px-4 text-right">TOTAL ($)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-border/20 text-[11px]">
                  {salesReportMetrics.notes.map(n => (
                    <tr key={n.id} className="hover:bg-white/[0.02]">
                      <td className="py-2.5 px-4 font-black text-brand-gold">{n.folio}</td>
                      <td className="py-2.5 px-4 text-slate-400">{n.date}</td>
                      <td className="py-2.5 px-4 font-sans text-white font-bold">{n.clienteNombre}</td>
                      <td className="py-2.5 px-3 text-cyan-300 font-bold">{n.branch}</td>
                      <td className="py-2.5 px-3 text-slate-300">{n.type}</td>
                      <td className="py-2.5 px-4 text-right font-black text-brand-gold">${n.total.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL: NUEVO TRASPASO ENTRE SUCURSALES / BODEGAS
      ======================================================== */}
      <AnimatePresence>
        {isTransferModalOpen && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/95 backdrop-blur-md">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[#05080E] border border-brand-border w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl p-6 space-y-6"
            >
              <div className="flex justify-between items-center border-b border-brand-border/60 pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-brand-gold/10 rounded-xl text-brand-gold">
                    <ArrowRightLeft size={20} />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-white uppercase italic">Nuevo Traspaso Logístico</h3>
                    <p className="text-[10px] text-slate-400 font-mono">Paso 1: Salida en Tránsito con Folio</p>
                  </div>
                </div>
                <button onClick={() => setIsTransferModalOpen(false)} className="text-slate-400 hover:text-white">
                  <X size={18} />
                </button>
              </div>

              {transferError && (
                <div className="p-3 bg-brand-red/10 border border-brand-red/30 rounded-xl text-brand-red text-xs font-bold flex gap-2">
                  <AlertTriangle size={14} className="shrink-0" />
                  <span>{transferError}</span>
                </div>
              )}

              <form onSubmit={handleCreateTransfer} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-slate-400 font-mono">Origen</label>
                    <select
                      value={transferSource}
                      onChange={(e) => setTransferSource(e.target.value as LocationName)}
                      className="w-full bg-black/60 border border-brand-border rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-brand-gold font-bold"
                    >
                      <option value="Bodega 1">Bodega 1 (Central)</option>
                      <option value="Bodega 2">Bodega 2 (Importaciones)</option>
                      <option value="Helios">Sucursal Helios</option>
                      <option value="San Andrés">Sucursal San Andrés</option>
                      <option value="Industrial">Sucursal Industrial</option>
                      <option value="Sur Poniente">Sucursal Sur Poniente</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-brand-gold font-mono">Destino</label>
                    <select
                      value={transferDest}
                      onChange={(e) => setTransferDest(e.target.value as LocationName)}
                      className="w-full bg-black/60 border border-brand-border rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-brand-gold font-bold"
                    >
                      <option value="Helios">Sucursal Helios</option>
                      <option value="San Andrés">Sucursal San Andrés</option>
                      <option value="Industrial">Sucursal Industrial</option>
                      <option value="Sur Poniente">Sucursal Sur Poniente</option>
                      <option value="Bodega 1">Bodega 1 (Central)</option>
                      <option value="Bodega 2">Bodega 2 (Importaciones)</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-slate-400 font-mono">Seleccionar Neumático</label>
                  <select
                    value={transferSelectedTireId}
                    onChange={(e) => setTransferSelectedTireId(e.target.value)}
                    className="w-full bg-black/60 border border-brand-border rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-brand-gold font-bold"
                  >
                    <option value="">-- Elige un neumático --</option>
                    {tires.map(t => {
                      let avail = 0;
                      if (transferSource === 'Bodega 1' || transferSource === 'Bodega 2') {
                        avail = t.warehouseStocks?.[transferSource] || 0;
                      } else {
                        avail = t.branchStocks[transferSource as Branch] || 0;
                      }
                      return (
                        <option key={t.id} value={t.id}>
                          {t.brand} {t.model} ({t.size}) - Disponible en origen: {avail}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-slate-400 font-mono">Cantidad a Traspasar</label>
                    <input
                      type="number"
                      min={1}
                      value={transferQty}
                      onChange={(e) => setTransferQty(Number(e.target.value))}
                      className="w-full bg-black/60 border border-brand-border rounded-xl px-3 py-2 text-xs text-white font-black font-mono outline-none focus:border-brand-gold"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-slate-400 font-mono">Motivo / Notas</label>
                    <input
                      type="text"
                      placeholder="Ej. Resurtido de piso"
                      value={transferNotes}
                      onChange={(e) => setTransferNotes(e.target.value)}
                      className="w-full bg-black/60 border border-brand-border rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-brand-gold"
                    />
                  </div>
                </div>

                <div className="p-3 bg-brand-gold/10 border border-brand-gold/20 rounded-xl text-[10px] font-mono text-slate-300">
                  <p className="font-black text-brand-gold uppercase">Regla de Dos Pasos:</p>
                  <p>Al procesar, las piezas saldrán de {transferSource} con estatus <strong>"EN TRÁNSITO"</strong>. El stock solo entrará a {transferDest} cuando se verifique físicamente su llegada.</p>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsTransferModalOpen(false)}
                    className="flex-1 py-3 bg-transparent border border-brand-border rounded-xl text-xs font-black uppercase text-slate-400 hover:text-white"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-3 bg-brand-gold hover:bg-brand-gold/90 text-black rounded-xl text-xs font-black uppercase tracking-wider font-mono shadow-lg shadow-brand-gold/20"
                  >
                    Emitir Traspaso
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================
          MODAL: NUEVA ORDEN A PROVEEDOR
      ======================================================== */}
      <AnimatePresence>
        {isNewSupplierOrderModal && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/95 backdrop-blur-md">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[#05080E] border border-brand-border w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl p-6 space-y-6"
            >
              <div className="flex justify-between items-center border-b border-brand-border/60 pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-brand-red/10 rounded-xl text-brand-red">
                    <Truck size={20} />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-white uppercase italic">Nueva Compra a Proveedor</h3>
                    <p className="text-[10px] text-slate-400 font-mono">Registro de pedido en tránsito</p>
                  </div>
                </div>
                <button onClick={() => setIsNewSupplierOrderModal(false)} className="text-slate-400 hover:text-white">
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleCreateSupplierOrder} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-slate-400 font-mono">Proveedor / Marca</label>
                    <select
                      value={newOrderSupplier}
                      onChange={(e) => setNewOrderSupplier(e.target.value)}
                      className="w-full bg-black/60 border border-brand-border rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-brand-red font-bold"
                    >
                      <option value="TORNEL">TORNEL</option>
                      <option value="ROADWING">ROADWING</option>
                      <option value="SUNFULL">SUNFULL</option>
                      <option value="MAXIMO">MAXIMO</option>
                      <option value="ANTARES">ANTARES</option>
                      <option value="GOODYEAR">GOODYEAR</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-slate-400 font-mono">Destino de Entrada</label>
                    <select
                      value={newOrderTarget}
                      onChange={(e) => setNewOrderTarget(e.target.value as LocationName)}
                      className="w-full bg-black/60 border border-brand-border rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-brand-red font-bold"
                    >
                      <option value="Bodega 1">Bodega 1 (Central)</option>
                      <option value="Bodega 2">Bodega 2 (Importaciones)</option>
                      <option value="Helios">Sucursal Helios</option>
                      <option value="San Andrés">Sucursal San Andrés</option>
                      <option value="Industrial">Sucursal Industrial</option>
                      <option value="Sur Poniente">Sucursal Sur Poniente</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-slate-400 font-mono">Producto</label>
                  <select
                    value={newOrderTireId}
                    onChange={(e) => setNewOrderTireId(e.target.value)}
                    required
                    className="w-full bg-black/60 border border-brand-border rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-brand-red font-bold"
                  >
                    <option value="">-- Seleccionar --</option>
                    {tires.map(t => (
                      <option key={t.id} value={t.id}>
                        {t.brand} {t.model} ({t.size})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-slate-400 font-mono">Cantidad</label>
                    <input
                      type="number"
                      min={1}
                      value={newOrderQty}
                      onChange={(e) => setNewOrderQty(Number(e.target.value))}
                      className="w-full bg-black/60 border border-brand-border rounded-xl px-3 py-2 text-xs text-white font-mono font-black outline-none focus:border-brand-red"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-slate-400 font-mono">Días de Tránsito</label>
                    <input
                      type="number"
                      min={1}
                      value={newOrderDays}
                      onChange={(e) => setNewOrderDays(Number(e.target.value))}
                      className="w-full bg-black/60 border border-brand-border rounded-xl px-3 py-2 text-xs text-white font-mono font-black outline-none focus:border-brand-red"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-slate-400 font-mono">Paquetería / Flete</label>
                  <input
                    type="text"
                    value={newOrderCarrier}
                    onChange={(e) => setNewOrderCarrier(e.target.value)}
                    className="w-full bg-black/60 border border-brand-border rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-brand-red"
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsNewSupplierOrderModal(false)}
                    className="flex-1 py-3 bg-transparent border border-brand-border rounded-xl text-xs font-black uppercase text-slate-400"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-3 bg-brand-red hover:bg-brand-red/90 text-white rounded-xl text-xs font-black uppercase tracking-wider font-mono shadow-lg shadow-brand-red/20"
                  >
                    Registrar Pedido
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
