import React, { useState, useEffect, useMemo } from 'react';
import { 
  CreditCard, 
  PlusCircle, 
  ArrowUpRight, 
  ArrowDownRight, 
  Trash2, 
  User, 
  Calendar, 
  CheckCircle2, 
  Search, 
  DollarSign, 
  Building2, 
  FileText,
  Percent,
  Clock,
  ShieldCheck,
  Tag,
  Edit2,
  Eye,
  EyeOff
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { AccountReceivable, AccountPayable, Branch, Cliente, ApartadoRecord } from '../types';
import { getCXC, saveCXC, getCXP, saveCXP, addAuditLog, getClientes, getApartados, liquidateApartado, cancelApartado } from '../utils/persistentStorage';

interface CobranzaPanelProps {
  userRole: string;
  userBranch: Branch;
}

function MsiCalculator() {
  const [monto, setMonto] = useState<number>(12000);
  const [plazo, setPlazo] = useState<number>(6);
  const pagoMensual = plazo > 0 ? (monto / plazo) : 0;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 font-sans">
        <div className="space-y-2">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">Monto de Venta ($ MXN)</label>
          <input 
            type="number"
            value={monto}
            onChange={(e) => setMonto(Math.max(0, Number(e.target.value)))}
            className="w-full bg-brand-dark border border-brand-border rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-brand-gold transition-all"
          />
        </div>
        <div className="space-y-2">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">Plazo Dividido (Meses)</label>
          <div className="flex bg-brand-dark border border-brand-border p-1 rounded-xl">
            {[3, 6, 9, 12].map(p => (
              <button
                key={p}
                onClick={() => setPlazo(p)}
                type="button"
                className={`flex-1 py-2 rounded-lg text-xs font-black transition-all ${
                  plazo === p ? 'bg-brand-gold text-black' : 'text-slate-500 hover:text-white'
                }`}
              >
                {p} MSI
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="p-6 bg-brand-dark rounded-3xl border border-brand-border flex flex-col md:flex-row md:items-center justify-between gap-4 font-sans">
        <div>
          <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Monto de Pago Mensual</p>
          <p className="text-3xl font-black text-brand-gold italic">${pagoMensual.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MXN</p>
        </div>
        <div className="text-left shrink-0">
          <p className="text-[8px] font-mono text-slate-500 uppercase">Sin intereses de financiamiento</p>
          <p className="text-xs text-green-500 font-bold uppercase mt-1">🔴 Cargo Directo Terminal SAT CFDI 4.0</p>
        </div>
      </div>
    </div>
  );
}

export const CobranzaPanel: React.FC<CobranzaPanelProps> = ({ userRole, userBranch }) => {
  const [activeTab, setActiveTab] = useState<'cxc' | 'cxp' | 'msi' | 'apartados'>('cxc');
  const [cxcList, setCxcList] = useState<AccountReceivable[]>([]);
  const [cxpList, setCxpList] = useState<AccountPayable[]>([]);
  const [apartadosList, setApartadosList] = useState<ApartadoRecord[]>(() => getApartados());
  const [clientes, setClientes] = useState<Cliente[]>(() => getClientes());
  const [selectedCxc, setSelectedCxc] = useState<AccountReceivable | null>(null);
  const [selectedCxp, setSelectedCxp] = useState<AccountPayable | null>(null);

  // Modals state
  const [isNewCxcModalOpen, setIsNewCxcModalOpen] = useState(false);
  const [isNewCxpModalOpen, setIsNewCxpModalOpen] = useState(false);

  // New Credit (CXC) Form State
  const [cxcForm, setCxcForm] = useState({
    clienteId: '',
    noteId: '',
    total: 0,
    dueDate: '',
  });
  const [clientSearch, setClientSearch] = useState('');
  const [showClientResults, setShowClientResults] = useState(false);

  // Search & Filter State for CXC
  const [cxcSearch, setCxcSearch] = useState('');
  const [cxcStatusFilter, setCxcStatusFilter] = useState<'all' | 'pendiente' | 'parcial' | 'liquidado'>('all');

  // Search & Filter State for CXP
  const [cxpSearch, setCxpSearch] = useState('');
  const [cxpStatusFilter, setCxpStatusFilter] = useState<'all' | 'Pendiente' | 'Pagado' | 'Vencido'>('all');

  const filteredCxcList = useMemo(() => {
    return cxcList.filter(cxc => {
      const matchesSearch = cxc.clienteNombre.toLowerCase().includes(cxcSearch.toLowerCase()) ||
                            cxc.id.toLowerCase().includes(cxcSearch.toLowerCase()) ||
                            (cxc.noteId && cxc.noteId.toLowerCase().includes(cxcSearch.toLowerCase()));
      if (!matchesSearch) return false;

      if (cxcStatusFilter === 'pendiente') return cxc.saldo === cxc.total;
      if (cxcStatusFilter === 'parcial') return cxc.saldo > 0 && cxc.saldo < cxc.total;
      if (cxcStatusFilter === 'liquidado') return cxc.saldo === 0;
      return true;
    });
  }, [cxcList, cxcSearch, cxcStatusFilter]);

  const filteredCxpList = useMemo(() => {
    return cxpList.filter(cxp => {
      const matchesSearch = cxp.supplier.toLowerCase().includes(cxpSearch.toLowerCase()) ||
                            cxp.id.toLowerCase().includes(cxpSearch.toLowerCase()) ||
                            (cxp.description && cxp.description.toLowerCase().includes(cxpSearch.toLowerCase()));
      if (!matchesSearch) return false;

      if (cxpStatusFilter !== 'all') return cxp.status === cxpStatusFilter;
      return true;
    });
  }, [cxpList, cxpSearch, cxpStatusFilter]);

  // New Payable (CXP) Form State
  const [cxpForm, setCxpForm] = useState({
    supplier: '',
    amount: 0,
    dueDate: '',
    description: '',
  });

  // Pay/Abonar Inputs
  const [cxcAbonoAmount, setCxcAbonoAmount] = useState<string>('');
  const [cxpAbonoAmount, setCxpAbonoAmount] = useState<string>('');

  // CXC / CXP Edit Mode States
  const [isEditingCxc, setIsEditingCxc] = useState(false);
  const [editCxcData, setEditCxcData] = useState({
    noteId: '',
    total: 0,
    dueDate: '',
    isActive: true
  });

  const [isEditingCxp, setIsEditingCxp] = useState(false);
  const [editCxpData, setEditCxpData] = useState({
    supplier: '',
    amount: 0,
    dueDate: '',
    description: '',
    isActive: true
  });

  const startEditingCxc = () => {
    if (!selectedCxc) return;
    setEditCxcData({
      noteId: selectedCxc.noteId,
      total: selectedCxc.total,
      dueDate: selectedCxc.dueDate ? selectedCxc.dueDate.substring(0, 10) : '',
      isActive: selectedCxc.isActive !== false
    });
    setIsEditingCxc(true);
  };

  const saveEditedCxc = () => {
    if (!selectedCxc) return;
    const updated = cxcList.map(c => c.id === selectedCxc.id ? {
      ...c,
      noteId: editCxcData.noteId,
      total: Number(editCxcData.total),
      saldo: Number(editCxcData.total) - (c.total - c.saldo), // maintain correct outstanding payment diff
      dueDate: new Date(editCxcData.dueDate + 'T12:00:00').toISOString(),
      isActive: editCxcData.isActive
    } : c);
    saveCXC(updated);
    setIsEditingCxc(false);
    
    // Audit Log
    addAuditLog(
      userRole,
      'Edición Crédito',
      'AccountReceivable',
      selectedCxc.id,
      userBranch,
      `Crédito folio ${selectedCxc.id} modificado. Nuevo total: $${editCxcData.total.toLocaleString()} MXN.`
    );
  };

  const deleteCxc = (id: string) => {
    if (window.confirm('¿Está seguro de eliminar este registro de crédito de forma permanente?')) {
      const updated = cxcList.filter(c => c.id !== id);
      saveCXC(updated);
      setSelectedCxc(null);
      
      addAuditLog(
        userRole,
        'Eliminación Crédito',
        'AccountReceivable',
        id,
        userBranch,
        `Se eliminó permanentemente el crédito con id ${id}.`
      );
    }
  };

  const toggleActiveCxc = (id: string) => {
    const updated = cxcList.map(c => c.id === id ? {
      ...c,
      isActive: c.isActive === false
    } : c);
    saveCXC(updated);
  };

  const startEditingCxp = () => {
    if (!selectedCxp) return;
    setEditCxpData({
      supplier: selectedCxp.supplier,
      amount: selectedCxp.amount,
      dueDate: selectedCxp.dueDate ? selectedCxp.dueDate.substring(0, 10) : '',
      description: selectedCxp.description || '',
      isActive: selectedCxp.isActive !== false
    });
    setIsEditingCxp(true);
  };

  const saveEditedCxp = () => {
    if (!selectedCxp) return;
    const updated = cxpList.map(c => c.id === selectedCxp.id ? {
      ...c,
      supplier: editCxpData.supplier,
      amount: Number(editCxpData.amount),
      dueDate: new Date(editCxpData.dueDate + 'T12:00:00').toISOString(),
      description: editCxpData.description,
      isActive: editCxpData.isActive
    } : c);
    saveCXP(updated);
    setIsEditingCxp(false);

    // Audit Log
    addAuditLog(
      userRole,
      'Edición Cuenta por Pagar',
      'AccountPayable',
      selectedCxp.id,
      userBranch,
      `Cuenta por pagar ${selectedCxp.id} modificada. Nuevo monto: $${editCxpData.amount.toLocaleString()} MXN.`
    );
  };

  const deleteCxp = (id: string) => {
    if (window.confirm('¿Está seguro de eliminar esta cuenta por pagar de forma permanente?')) {
      const updated = cxpList.filter(c => c.id !== id);
      saveCXP(updated);
      setSelectedCxp(null);

      addAuditLog(
        userRole,
        'Eliminación Cuenta por Pagar',
        'AccountPayable',
        id,
        userBranch,
        `Se eliminó permanentemente la cuenta por pagar con id ${id}.`
      );
    }
  };

  const toggleActiveCxp = (id: string) => {
    const updated = cxpList.map(c => c.id === id ? {
      ...c,
      isActive: c.isActive === false
    } : c);
    saveCXP(updated);
  };

  // Load and refresh lists from localStorage
  useEffect(() => {
    setCxcList(getCXC());
    setCxpList(getCXP());
    setClientes(getClientes());
    setApartadosList(getApartados());

    const handleStateUpdate = () => {
      setCxcList(getCXC());
      setCxpList(getCXP());
      setClientes(getClientes());
      setApartadosList(getApartados());
    };

    window.addEventListener('multillantas_state_update', handleStateUpdate);
    return () => window.removeEventListener('multillantas_state_update', handleStateUpdate);
  }, []);

  const handleLiquidateApartadoRecord = (ap: ApartadoRecord) => {
    if (ap.status !== 'VIGENTE') return;
    const confirmPrompt = window.confirm(
      `¿Confirmas liquidar el apartado ${ap.folio}?\n` +
      `Cliente: ${ap.clienteNombre}\n` +
      `Saldo por cobrar: $${ap.saldoRestante.toLocaleString()} MXN\n` +
      `Cantidad: ${ap.quantity} piezas en ${ap.branch}.\n\n` +
      `Al liquidar, se registra el cobro y las llantas se descuentan definitivamente del inventario físico.`
    );
    if (!confirmPrompt) return;
    liquidateApartado(ap.id);
    setApartadosList(getApartados());
    addAuditLog(userRole, 'Liquidación de Apartado', 'Apartado', ap.folio, ap.branch as Branch, `Apartado ${ap.folio} liquidado con cobro de $${ap.saldoRestante.toLocaleString()} MXN.`);
    alert(`Apartado ${ap.folio} liquidado con éxito.`);
  };

  const handleCancelApartadoRecord = (ap: ApartadoRecord) => {
    if (ap.status !== 'VIGENTE') return;
    const confirmPrompt = window.confirm(
      `¿Confirmas CANCELAR el apartado ${ap.folio}?\n` +
      `Las ${ap.quantity} llantas se liberarán del bloqueo y regresarán a estar DISPONIBLES para venta en ${ap.branch}.`
    );
    if (!confirmPrompt) return;
    cancelApartado(ap.id);
    setApartadosList(getApartados());
    addAuditLog(userRole, 'Cancelación de Apartado', 'Apartado', ap.folio, ap.branch as Branch, `Apartado ${ap.folio} cancelado. ${ap.quantity} llantas liberadas.`);
    alert(`Apartado ${ap.folio} cancelado. Llantas liberadas a disponibles.`);
  };

  // Update selected credit profile on list state updates
  useEffect(() => {
    if (selectedCxc) {
      const current = cxcList.find(c => c.id === selectedCxc.id);
      setSelectedCxc(current || null);
    }
  }, [cxcList]);

  useEffect(() => {
    if (selectedCxp) {
      const current = cxpList.find(c => c.id === selectedCxp.id);
      setSelectedCxp(current || null);
    }
  }, [cxpList]);

  // Client Selection helper for New Credit Creation
  const selectedCliente = useMemo(() => {
    return clientes.find(c => c.id === cxcForm.clienteId);
  }, [cxcForm.clienteId, clientes]);

  // Handlers for CXC (Customer Credits)
  const handleCreateCxc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cxcForm.clienteId || cxcForm.total <= 0 || !cxcForm.dueDate) return;

    const chosenClient = clientes.find(c => c.id === cxcForm.clienteId);
    if (!chosenClient) return;

    const newCredit: AccountReceivable = {
      id: 'CXC' + Math.random().toString(36).substring(2, 9).toUpperCase(),
      noteId: cxcForm.noteId || 'S/N-Ref',
      clienteId: cxcForm.clienteId,
      clienteNombre: chosenClient.nombre,
      total: Number(cxcForm.total),
      saldo: Number(cxcForm.total),
      dueDate: new Date(cxcForm.dueDate).toISOString(),
      status: 'Al Corriente'
    };

    const updated = [...cxcList, newCredit];
    saveCXC(updated);

    // Audit Log
    addAuditLog(
      userRole,
      'Registro Crédito',
      'AccountReceivable',
      newCredit.id,
      userBranch,
      `Concedido un nuevo crédito a ${chosenClient.nombre} por un monto de $${newCredit.total.toLocaleString()} MXN con vencimiento al ${new Date(newCredit.dueDate).toLocaleDateString()}.`
    );

    // Reset Form
    setCxcForm({ clienteId: '', noteId: '', total: 0, dueDate: '' });
    setClientSearch('');
    setIsNewCxcModalOpen(false);
  };

  const handleCxcAbono = () => {
    if (!selectedCxc) return;
    const payment = Number(cxcAbonoAmount);
    if (isNaN(payment) || payment <= 0 || payment > selectedCxc.saldo) return;

    const updated = cxcList.map(cxc => {
      if (cxc.id === selectedCxc.id) {
        const remaining = Number((cxc.saldo - payment).toFixed(2));
        return {
          ...cxc,
          saldo: remaining,
          lastPaymentDate: new Date().toISOString(),
          status: remaining === 0 ? 'Al Corriente' : cxc.status // Reset status if paid in full
        };
      }
      return cxc;
    });

    saveCXC(updated);

    // Audit Log
    addAuditLog(
      userRole,
      'Abono Crédito',
      'AccountReceivable',
      selectedCxc.id,
      userBranch,
      `Abono registrado a la cuenta de ${selectedCxc.clienteNombre} por un monto de $${payment.toLocaleString()} MXN. Saldo anterior: $${selectedCxc.saldo.toLocaleString()} MXN, Saldo restante: $${(selectedCxc.saldo - payment).toLocaleString()} MXN.`
    );

    setCxcAbonoAmount('');
  };

  // Handlers for CXP (Supplier Payments / Accounts Payable)
  const handleCreateCxp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cxpForm.supplier || cxpForm.amount <= 0 || !cxpForm.dueDate) return;

    const newPayable: AccountPayable = {
      id: 'CXP' + Math.random().toString(36).substring(2, 9).toUpperCase(),
      supplier: cxpForm.supplier,
      amount: Number(cxpForm.amount),
      dueDate: new Date(cxpForm.dueDate).toISOString(),
      description: cxpForm.description || 'Suministros varios',
      status: 'Pendiente'
    };

    const updated = [...cxpList, newPayable];
    saveCXP(updated);

    // Audit Log
    addAuditLog(
      userRole,
      'Registro Cuenta por Pagar',
      'AccountPayable',
      newPayable.id,
      userBranch,
      `Nueva cuenta por pagar registrada para el proveedor ${newPayable.supplier} por $${newPayable.amount.toLocaleString()} MXN.`
    );

    setCxpForm({ supplier: '', amount: 0, dueDate: '', description: '' });
    setIsNewCxpModalOpen(false);
  };

  const handleCxpAbono = () => {
    if (!selectedCxp) return;
    const payment = Number(cxpAbonoAmount);
    if (isNaN(payment) || payment <= 0 || payment > selectedCxp.amount) return;

    const updated = cxpList.map(cxp => {
      if (cxp.id === selectedCxp.id) {
        const remaining = Number((cxp.amount - payment).toFixed(2));
        return {
          ...cxp,
          amount: remaining,
          status: remaining === 0 ? 'Pagado' : cxp.status
        };
      }
      return cxp;
    });

    saveCXP(updated);

    // Audit Log
    addAuditLog(
      userRole,
      'Abono Proveedor',
      'AccountPayable',
      selectedCxp.id,
      userBranch,
      `Abono registrado a la cuenta del proveedor ${selectedCxp.supplier} por un valor de $${payment.toLocaleString()} MXN.`
    );

    setCxpAbonoAmount('');
  };

  const handleCxpLiquidar = () => {
    if (!selectedCxp) return;
    const liquidationAmount = selectedCxp.amount;

    const updated = cxpList.map(cxp => {
      if (cxp.id === selectedCxp.id) {
        return {
          ...cxp,
          amount: 0,
          status: 'Pagado' as const
        };
      }
      return cxp;
    });

    saveCXP(updated);

    // Audit Log
    addAuditLog(
      userRole,
      'Liquidación Proveedor',
      'AccountPayable',
      selectedCxp.id,
      userBranch,
      `Liquidación total realizada a la cuenta del proveedor ${selectedCxp.supplier} por un total de $${liquidationAmount.toLocaleString()} MXN. Estado cambiado a Pagado.`
    );
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20">
      {/* Search & Navigation Bar */}
      <div className="bg-brand-matte border border-brand-border rounded-[2.5rem] p-4 flex flex-col md:flex-row justify-between items-center gap-4 shadow-2xl">
        <div className="flex bg-brand-dark border border-brand-border/60 p-1 rounded-2xl w-full md:w-auto">
          <button 
            onClick={() => { setActiveTab('cxc'); setSelectedCxc(null); }}
            className={`flex-1 md:flex-none px-6 py-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${activeTab === 'cxc' ? 'bg-brand-red text-white' : 'text-slate-500 hover:text-white'}`}
          >
            <ArrowUpRight size={16} /> Créditos Clientes (CXC)
          </button>
          <button 
            onClick={() => { setActiveTab('cxp'); setSelectedCxp(null); }}
            className={`flex-1 md:flex-none px-6 py-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${activeTab === 'cxp' ? 'bg-brand-red text-white' : 'text-slate-500 hover:text-white'}`}
          >
            <ArrowDownRight size={16} /> Proveedores (CXP)
          </button>
          <button 
            onClick={() => { setActiveTab('msi'); setSelectedCxc(null); setSelectedCxp(null); }}
            className={`flex-1 md:flex-none px-6 py-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${activeTab === 'msi' ? 'bg-brand-red text-white' : 'text-slate-500 hover:text-white'}`}
          >
            <Percent size={16} /> Promociones MSI
          </button>
          <button 
            onClick={() => { setActiveTab('apartados'); setSelectedCxc(null); setSelectedCxp(null); }}
            className={`flex-1 md:flex-none px-6 py-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${activeTab === 'apartados' ? 'bg-amber-500 text-black font-black shadow-lg shadow-amber-500/20' : 'text-slate-500 hover:text-white'}`}
          >
            <Clock size={16} /> Apartados por Liquidar
          </button>
        </div>

        <div>
          {activeTab === 'cxc' && (
            <button 
              onClick={() => setIsNewCxcModalOpen(true)}
              className="w-full md:w-auto flex items-center justify-center gap-2 px-6 py-3 bg-brand-red hover:bg-brand-red/90 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-brand-red/20 active:scale-95 transition-all"
            >
              <PlusCircle size={16} strokeWidth={3} /> Registrar Crédito Clientes
            </button>
          )}
          {activeTab === 'cxp' && (
            <button 
              onClick={() => setIsNewCxpModalOpen(true)}
              className="w-full md:w-auto flex items-center justify-center gap-2 px-6 py-3 bg-brand-red hover:bg-brand-red/90 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-brand-red/20 active:scale-95 transition-all"
            >
              <PlusCircle size={16} strokeWidth={3} /> Crear Cuenta Proveedor
            </button>
          )}
        </div>
      </div>

      {activeTab === 'apartados' ? (
        <div className="bg-[#050505] border border-amber-500/30 rounded-[2.5rem] p-8 shadow-2xl space-y-6 font-sans">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-brand-border/40 pb-4">
            <div>
              <h3 className="text-xl font-black italic uppercase text-white tracking-widest flex items-center gap-3">
                <Clock className="text-amber-400" size={22} />
                Gestión y Liquidación de Apartados Amarrados a Inventario
              </h3>
              <p className="text-slate-400 text-xs font-mono mt-1">
                Llantas reservadas con anticipo. Las apartadas están bloqueadas y solo se descuentan físicamente al liquidar.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-3 py-1.5 rounded-xl bg-amber-500/20 text-amber-300 font-bold font-mono text-xs border border-amber-500/40">
                {apartadosList.filter(a => a.status === 'VIGENTE').length} Apartados Activos
              </span>
            </div>
          </div>

          {/* Apartados Table */}
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left text-xs whitespace-nowrap font-mono">
              <thead className="bg-[#0D1524] text-slate-400 text-[10px] uppercase tracking-wider border-b border-brand-border">
                <tr>
                  <th className="py-3 px-4">FOLIO</th>
                  <th className="py-3 px-4">CLIENTE / VEHÍCULO</th>
                  <th className="py-3 px-3">SUCURSAL</th>
                  <th className="py-3 px-3 text-center">CANTIDAD</th>
                  <th className="py-3 px-3 text-right">TOTAL</th>
                  <th className="py-3 px-3 text-right text-amber-400">ANTICIPO</th>
                  <th className="py-3 px-3 text-right text-white font-bold">SALDO POR COBRAR</th>
                  <th className="py-3 px-3 text-center">FECHA LÍMITE</th>
                  <th className="py-3 px-3 text-center">ESTADO</th>
                  <th className="py-3 px-4 text-center">ACCIONES</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border/40 text-slate-300">
                {apartadosList.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="p-8 text-center text-slate-500">
                      No hay apartados registrados en el sistema.
                    </td>
                  </tr>
                ) : (
                  apartadosList.map(ap => {
                    const isOverdue = new Date(ap.fechaLimite) < new Date() && ap.status === 'VIGENTE';
                    return (
                      <tr key={ap.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-3 px-4 font-bold text-amber-400">{ap.folio}</td>
                        <td className="py-3 px-4 font-sans">
                          <strong className="text-white block">{ap.clienteNombre}</strong>
                          <span className="text-[10px] text-slate-400 font-mono">{ap.clientePlaca} {ap.clienteTelefono ? `• ${ap.clienteTelefono}` : ''}</span>
                        </td>
                        <td className="py-3 px-3 text-cyan-400 font-bold">{ap.branch}</td>
                        <td className="py-3 px-3 text-center font-bold text-white">
                          <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            {ap.quantity} pzas
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right">${ap.total.toLocaleString()}</td>
                        <td className="py-3 px-3 text-right text-amber-400 font-bold">${ap.anticipo.toLocaleString()}</td>
                        <td className="py-3 px-3 text-right text-white font-black text-sm">${ap.saldoRestante.toLocaleString()}</td>
                        <td className="py-3 px-3 text-center">
                          <span className={isOverdue ? 'text-red-400 font-bold animate-pulse' : 'text-slate-300'}>
                            {ap.fechaLimite}
                          </span>
                          {isOverdue && <span className="block text-[8px] text-red-400 uppercase font-black">Vencido</span>}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                            ap.status === 'VIGENTE' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' :
                            ap.status === 'LIQUIDADO' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40' :
                            'bg-red-500/20 text-red-400 border border-red-500/40'
                          }`}>
                            {ap.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          {ap.status === 'VIGENTE' ? (
                            <div className="flex items-center justify-center gap-2">
                              <button
                                onClick={() => handleLiquidateApartadoRecord(ap)}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10px] uppercase tracking-wider transition-all cursor-pointer shadow-md"
                                title="Liquidar saldo y entregar producto"
                              >
                                Liquidar (${ap.saldoRestante.toLocaleString()})
                              </button>
                              <button
                                onClick={() => handleCancelApartadoRecord(ap)}
                                className="px-2 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500 text-red-400 hover:text-white font-bold text-[10px] uppercase transition-all cursor-pointer"
                                title="Cancelar y liberar llantas"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <span className="text-[10px] text-slate-500 italic">Concluido</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeTab === 'msi' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="bg-brand-matte border border-brand-border rounded-[2.5rem] p-8 shadow-2xl space-y-6">
            <h3 className="text-lg font-black italic uppercase text-white">💰 Promociones Bancarias MSI</h3>
            <p className="text-xs text-slate-400">Convenios activos para diferir compras con Tarjeta de Crédito.</p>
            <div className="space-y-3">
              {[
                { bank: "BBVA México", msi: "3, 6, 9 Meses", rate: "Sin comisión", color: "text-blue-400 hover:border-blue-400/30" },
                { bank: "CitiBanamex", msi: "3, 6, 12 Meses", rate: "Sin comisión", color: "text-blue-500 hover:border-blue-500/30" },
                { bank: "Banorte / Santander", msi: "3, 6 Meses", rate: "Fijo 2.5%", color: "text-red-400 hover:border-red-400/30" },
                { bank: "American Express", msi: "6, 12 Meses", rate: "Fijo 4.8%", color: "text-cyan-400 hover:border-cyan-400/30" }
              ].map((promo, idx) => (
                <div key={idx} className={`p-4 bg-brand-dark/40 border border-brand-border/60 rounded-2xl flex items-center justify-between gap-4 transition-all hover:-translate-y-0.5 ${promo.color}`}>
                  <div>
                    <p className="text-sm font-black text-white">{promo.bank}</p>
                    <p className="text-[10px] text-slate-500 uppercase font-bold mt-1 font-mono">{promo.rate}</p>
                  </div>
                  <span className="text-xs font-black text-brand-gold bg-brand-gold/10 border border-brand-gold/20 px-3 py-1 rounded-lg font-mono">
                    {promo.msi}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-brand-matte border border-brand-border rounded-[2.5rem] p-8 shadow-2xl space-y-6 lg:col-span-2">
            <h3 className="text-lg font-black italic uppercase text-white">🧮 Simulador de Liquidación MSI</h3>
            <p className="text-xs text-slate-400">Calcula los pagos mensuales de forma instantánea según la sucursal y la promoción seleccionada.</p>
            <MsiCalculator />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Left column: List of Credits / Payables */}
          <div className="lg:col-span-2 space-y-6">
            {activeTab === 'cxc' ? (
            <div className="bg-[#050505] border border-brand-border/60 rounded-[2.5rem] p-8 shadow-2xl space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-brand-border/40 pb-4">
                <div>
                  <h3 className="text-xl font-black italic uppercase text-white tracking-widest flex items-center gap-3">
                    <CreditCard className="text-brand-gold" size={20} />
                    Perfil de Créditos Concedidos
                  </h3>
                  <p className="text-slate-500 text-[10px] uppercase font-bold mt-1 font-mono">Control y cobro de cartera de clientes</p>
                </div>
              </div>

              {/* CXC Search & Filter Bar */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="relative md:col-span-1">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" size={14} />
                  <input
                    type="text"
                    placeholder="Buscar cliente o folio..."
                    value={cxcSearch}
                    onChange={(e) => setCxcSearch(e.target.value)}
                    className="w-full bg-brand-dark border border-brand-border rounded-xl pl-9 pr-4 py-2 text-xs text-white outline-none focus:border-brand-gold transition-all"
                  />
                </div>
                <div className="flex bg-brand-dark border border-brand-border/60 p-0.5 rounded-xl md:col-span-2 overflow-x-auto custom-scrollbar-horizontal">
                  {(['all', 'pendiente', 'parcial', 'liquidado'] as const).map(f => (
                    <button
                      key={f}
                      onClick={() => setCxcStatusFilter(f)}
                      type="button"
                      className={`flex-1 min-w-[70px] py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all ${
                        cxcStatusFilter === f ? 'bg-brand-gold text-black' : 'text-slate-500 hover:text-white'
                      }`}
                    >
                      {f === 'all' ? 'Todos' : f === 'pendiente' ? 'Pendientes' : f === 'parcial' ? 'Parciales' : 'Liquidados'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                {filteredCxcList.map(cxc => (
                  <button 
                    key={cxc.id} 
                    onClick={() => setSelectedCxc(cxc)}
                    className={`w-full text-left p-6 rounded-3xl border transition-all flex items-center justify-between group ${
                      cxc.isActive === false ? 'opacity-40 saturate-50 bg-[#0d0d0d]' : ''
                    } ${
                      selectedCxc?.id === cxc.id 
                        ? 'bg-brand-red/10 border-brand-red' 
                        : 'bg-brand-matte border-brand-border/60 hover:border-brand-gold/40'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <div className={`p-4 rounded-2xl flex items-center justify-center ${selectedCxc?.id === cxc.id ? 'bg-brand-red/20 text-brand-red' : 'bg-brand-dark text-slate-500'}`}>
                        <User size={20} />
                      </div>
                      <div>
                        <h4 className="text-sm font-black text-white uppercase tracking-wider group-hover:text-brand-gold transition-colors">{cxc.clienteNombre}</h4>
                        <p className="text-[10px] text-slate-500 font-mono mt-1">Folio Operativo: <span className="font-extrabold text-slate-400">{cxc.noteId}</span></p>
                      </div>
                    </div>
                    
                    <div className="text-right space-y-1">
                      <p className="text-[11px] font-black uppercase text-brand-gold font-mono">Saldo: ${cxc.saldo.toLocaleString()} MXN</p>
                      <p className="text-[9px] text-slate-500 font-mono">Límite Total: ${cxc.total.toLocaleString()} MXN</p>
                      <span className={`inline-block px-2.5 py-0.5 rounded-lg text-[8px] font-black uppercase tracking-widest mt-1 border ${
                        cxc.saldo === cxc.total 
                          ? 'bg-brand-red/10 text-brand-red border-brand-red/20' 
                          : cxc.saldo > 0 
                            ? 'bg-brand-gold/10 text-brand-gold border-brand-gold/20' 
                            : 'bg-green-500/10 text-green-400 border-green-500/20'
                      }`}>
                        {cxc.saldo === cxc.total ? 'Pendiente' : cxc.saldo > 0 ? 'Parcial' : 'Liquidado'}
                      </span>
                    </div>
                  </button>
                ))}

                {filteredCxcList.length === 0 && (
                  <div className="py-12 border border-dashed border-brand-border/40 rounded-3xl text-center text-slate-600 space-y-3">
                    <Clock size={36} className="mx-auto" />
                    <p className="text-[10px] font-black uppercase tracking-widest">No hay créditos que coincidan con la búsqueda.</p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-[#050505] border border-brand-border/60 rounded-[2.5rem] p-8 shadow-2xl space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-brand-border/40 pb-4">
                <div>
                  <h3 className="text-xl font-black italic uppercase text-white tracking-widest flex items-center gap-3">
                    <Building2 className="text-brand-red" size={20} />
                    Cartera de Proveedores
                  </h3>
                  <p className="text-slate-500 text-[10px] uppercase font-bold mt-1 font-mono">Cuentas por pagar con proveedores</p>
                </div>
              </div>

              {/* CXP Search & Filter Bar */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="relative md:col-span-1">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" size={14} />
                  <input
                    type="text"
                    placeholder="Buscar proveedor..."
                    value={cxpSearch}
                    onChange={(e) => setCxpSearch(e.target.value)}
                    className="w-full bg-brand-dark border border-brand-border rounded-xl pl-9 pr-4 py-2 text-xs text-white outline-none focus:border-brand-red transition-all"
                  />
                </div>
                <div className="flex bg-brand-dark border border-brand-border/60 p-0.5 rounded-xl md:col-span-2 overflow-x-auto custom-scrollbar-horizontal">
                  {(['all', 'Pendiente', 'Pagado', 'Vencido'] as const).map(f => (
                    <button
                      key={f}
                      onClick={() => setCxpStatusFilter(f)}
                      type="button"
                      className={`flex-1 min-w-[70px] py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all ${
                        cxpStatusFilter === f ? 'bg-brand-red text-white' : 'text-slate-500 hover:text-white'
                      }`}
                    >
                      {f === 'all' ? 'Todos' : f === 'Pendiente' ? 'Pendientes' : f === 'Pagado' ? 'Pagados' : 'Vencidos'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                {filteredCxpList.map(cxp => (
                  <button 
                    key={cxp.id} 
                    onClick={() => setSelectedCxp(cxp)}
                    className={`w-full text-left p-6 rounded-3xl border transition-all flex items-center justify-between group ${
                      cxp.isActive === false ? 'opacity-40 saturate-50 bg-[#0d0d0d]' : ''
                    } ${
                      selectedCxp?.id === cxp.id 
                        ? 'bg-brand-red/10 border-brand-red' 
                        : 'bg-brand-matte border-brand-border/60 hover:border-brand-red/40'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <div className={`p-4 rounded-2xl flex items-center justify-center ${selectedCxp?.id === cxp.id ? 'bg-brand-red/20 text-brand-red' : 'bg-brand-dark text-slate-500'}`}>
                        <Building2 size={20} />
                      </div>
                      <div>
                        <h4 className="text-sm font-black text-white uppercase tracking-wider group-hover:text-brand-red transition-colors">{cxp.supplier}</h4>
                        <p className="text-[10px] text-slate-500 max-w-sm truncate mt-1">{cxp.description}</p>
                      </div>
                    </div>
                    
                    <div className="text-right space-y-1">
                      <p className="text-[11px] font-black uppercase text-brand-red font-mono">${cxp.amount.toLocaleString()} MXN</p>
                      <span className={`inline-block px-2.5 py-0.5 rounded-lg text-[8px] font-black uppercase tracking-widest ${cxp.status === 'Pagado' ? 'bg-green-500/10 text-green-400 border border-green-500/20' : cxp.status === 'Vencido' ? 'bg-brand-red/10 text-brand-red border border-brand-red/20 animate-pulse' : 'bg-brand-gold/10 text-brand-gold border border-brand-gold/20'}`}>{cxp.status}</span>
                    </div>
                  </button>
                ))}

                {filteredCxpList.length === 0 && (
                  <div className="py-12 border border-dashed border-brand-border/40 rounded-3xl text-center text-slate-600 space-y-3">
                    <Clock size={36} className="mx-auto" />
                    <p className="text-[10px] font-black uppercase tracking-widest">No hay cuentas por pagar que coincidan con la búsqueda.</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right column: Selected Profile View & Payments/Abonos */}
        <div className="space-y-6">
          {activeTab === 'cxc' ? (
            selectedCxc ? (
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-brand-matte border border-brand-border/60 rounded-[2.5rem] p-8 shadow-2xl space-y-6"
              >
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-[8px] font-black text-brand-gold bg-brand-gold/10 border border-brand-gold/20 px-2 py-1 rounded-xl uppercase tracking-widest">Perfil de Crédito Cliente</span>
                    <h3 className="text-2xl font-black italic uppercase text-white mt-4">{selectedCxc.clienteNombre}</h3>
                    <p className="text-[10px] font-mono text-slate-500">ID Crédito: {selectedCxc.id}</p>
                    <div className="mt-2 flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-widest ${selectedCxc.isActive !== false ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 'bg-brand-red/10 text-brand-red border border-brand-red/20 animate-pulse'}`}>
                        {selectedCxc.isActive !== false ? 'Activo' : 'Inactivo'}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-1.5 bg-brand-dark/40 p-1.5 rounded-2xl border border-brand-border/60">
                    {!isEditingCxc ? (
                      <>
                        <button 
                          onClick={startEditingCxc}
                          className="p-2.5 text-slate-400 hover:text-white hover:bg-white/5 rounded-xl transition-all"
                          title="Editar Crédito"
                        >
                          <Edit2 size={14} />
                        </button>
                        <button 
                          onClick={() => toggleActiveCxc(selectedCxc.id)}
                          className="p-2.5 text-slate-400 hover:text-white hover:bg-white/5 rounded-xl transition-all"
                          title={selectedCxc.isActive !== false ? "Desactivar Crédito" : "Activar Crédito"}
                        >
                          {selectedCxc.isActive !== false ? <EyeOff size={14} className="text-brand-red" /> : <Eye size={14} className="text-green-400" />}
                        </button>
                        <button 
                          onClick={() => deleteCxc(selectedCxc.id)}
                          className="p-2.5 text-slate-400 hover:text-brand-red hover:bg-[#ff0000]/5 rounded-xl transition-all"
                          title="Borrar Crédito"
                        >
                          <Trash2 size={14} />
                        </button>
                      </>
                    ) : (
                      <div className="flex gap-1">
                        <button 
                          onClick={() => setIsEditingCxc(false)}
                          className="px-3 py-1.5 text-[9px] font-bold text-slate-400 hover:text-white rounded-lg transition-all"
                        >
                          Cancelar
                        </button>
                        <button 
                          onClick={saveEditedCxc}
                          className="px-3 py-1.5 text-[9px] font-black bg-brand-gold text-black rounded-lg transition-all"
                        >
                          Guardar
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {isEditingCxc ? (
                  <div className="space-y-4 bg-brand-dark/20 border border-brand-border p-5 rounded-3xl">
                    <div className="space-y-1">
                      <label className="text-[9px] font-black uppercase text-slate-400 block font-mono pl-1">Folio Operativo</label>
                      <input 
                        type="text"
                        value={editCxcData.noteId}
                        onChange={(e) => setEditCxcData({ ...editCxcData, noteId: e.target.value })}
                        className="w-full bg-brand-dark border border-brand-border rounded-xl px-4 py-2.5 text-xs text-white font-mono outline-none focus:border-brand-gold"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-black uppercase text-slate-400 block font-mono pl-1">Financiamiento Concedido ($)</label>
                      <input 
                        type="number"
                        value={editCxcData.total}
                        onChange={(e) => setEditCxcData({ ...editCxcData, total: Number(e.target.value) || 0 })}
                        className="w-full bg-brand-dark border border-brand-border rounded-xl px-4 py-2.5 text-xs text-white font-mono outline-none focus:border-brand-gold"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-black uppercase text-slate-400 block font-mono pl-1">Fecha Vencimiento</label>
                      <input 
                        type="date"
                        value={editCxcData.dueDate}
                        onChange={(e) => setEditCxcData({ ...editCxcData, dueDate: e.target.value })}
                        className="w-full bg-brand-dark border border-brand-border rounded-xl px-4 py-2.5 text-xs text-white font-mono outline-none focus:border-brand-gold"
                      />
                    </div>
                    <div className="flex items-center justify-between p-3 bg-black/45 border border-brand-border rounded-xl">
                      <span className="text-[9px] font-black uppercase text-slate-300 font-mono">Estatus Activo</span>
                      <button 
                        type="button"
                        onClick={() => setEditCxcData({ ...editCxcData, isActive: !editCxcData.isActive })}
                        className={`px-3 py-1 rounded-lg text-[8px] font-black uppercase tracking-widest ${editCxcData.isActive ? 'bg-green-500/10 text-green-400 border border-green-500/25' : 'bg-brand-red/10 text-brand-red border border-brand-red/25'}`}
                      >
                        {editCxcData.isActive ? 'Activo' : 'Inactivo'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="bg-brand-dark/40 border border-brand-border/40 rounded-2xl p-4 divide-y divide-brand-border/20 space-y-3 text-xs">
                    <div className="flex justify-between py-2">
                      <span className="text-slate-500 font-bold uppercase text-[9px] tracking-widest">Estatus de Crédito</span>
                      <span className={`inline-block px-2.5 py-0.5 rounded-lg text-[8px] font-black uppercase tracking-widest border ${
                        selectedCxc.saldo === selectedCxc.total 
                          ? 'bg-brand-red/10 text-brand-red border-brand-red/20' 
                          : selectedCxc.saldo > 0 
                            ? 'bg-brand-gold/10 text-brand-gold border-brand-gold/20' 
                            : 'bg-green-500/10 text-green-400 border-green-500/20'
                      }`}>
                        {selectedCxc.saldo === selectedCxc.total ? 'Pendiente' : selectedCxc.saldo > 0 ? 'Parcial' : 'Liquidado'}
                      </span>
                    </div>
                    <div className="flex justify-between py-2">
                      <span className="text-slate-500 font-bold uppercase text-[9px] tracking-widest">Saldo outstanding</span>
                      <span className="font-extrabold text-brand-gold text-sm">${selectedCxc.saldo.toLocaleString()} MXN</span>
                    </div>
                    <div className="flex justify-between py-2">
                      <span className="text-slate-500 font-bold uppercase text-[9px] tracking-widest">Financiamiento Concedido</span>
                      <span className="font-bold text-white">${selectedCxc.total.toLocaleString()} MXN</span>
                    </div>
                    <div className="flex justify-between py-2">
                      <span className="text-slate-500 font-bold uppercase text-[9px] tracking-widest">Folio Relacionado</span>
                      <span className="font-mono text-white">{selectedCxc.noteId}</span>
                    </div>
                    <div className="flex justify-between py-2">
                      <span className="text-slate-500 font-bold uppercase text-[9px] tracking-widest">Siguiente Vencimiento</span>
                      <span className="font-bold text-brand-red flex items-center gap-1">
                        <Calendar size={12} />
                        {new Date(selectedCxc.dueDate).toLocaleDateString()}
                      </span>
                    </div>
                    {selectedCxc.lastPaymentDate && (
                      <div className="flex justify-between py-2">
                        <span className="text-slate-500 font-bold uppercase text-[9px] tracking-widest">Último Abono Recibido</span>
                        <span className="text-slate-400">{new Date(selectedCxc.lastPaymentDate).toLocaleDateString()}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* (5) Choose payment amount / abonar */}
                <div className="space-y-4 pt-4 border-t border-brand-border/30">
                  <h4 className="text-xs font-black uppercase text-white tracking-widest">Registrar Abono Parcial</h4>
                  <p className="text-[10px] text-slate-500">Introduzca un valor numérico para abonar saldo al crédito.</p>

                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
                      <input 
                        type="number"
                        placeholder="Monto"
                        value={cxcAbonoAmount}
                        onChange={(e) => setCxcAbonoAmount(e.target.value)}
                        className="w-full bg-brand-dark border border-brand-border rounded-xl pl-9 pr-3 py-3 text-xs text-white outline-none focus:border-brand-gold transition-all"
                      />
                    </div>
                    <button 
                      onClick={handleCxcAbono}
                      className="px-6 py-3 bg-brand-gold text-black rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-brand-gold/20 hover:scale-[1.02] active:scale-95 transition-all"
                    >
                      Abonar
                    </button>
                  </div>
                </div>
              </motion.div>
            ) : (
              <div className="bg-brand-matte border border-brand-border/60 rounded-[2.5rem] p-8 text-center py-16 text-slate-600 space-y-3">
                <User size={36} className="mx-auto" />
                <p className="text-[10px] font-black uppercase tracking-widest">Seleccione un cliente para ver su perfil de crédito y abonar.</p>
              </div>
            )
          ) : (
            selectedCxp ? (
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-brand-matte border border-brand-border/60 rounded-[2.5rem] p-8 shadow-2xl space-y-6"
              >
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-[8px] font-black text-brand-red bg-brand-red/10 border border-brand-red/20 px-2 py-1 rounded-xl uppercase tracking-widest">Cuenta Proveedor CXP</span>
                    <h3 className="text-2xl font-black italic uppercase text-white mt-4">{selectedCxp.supplier}</h3>
                    <p className="text-[10px] font-mono text-slate-500">ID Payable: {selectedCxp.id}</p>
                    <div className="mt-2 flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-widest ${selectedCxp.isActive !== false ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 'bg-brand-red/10 text-brand-red border border-brand-red/20 animate-pulse'}`}>
                        {selectedCxp.isActive !== false ? 'Activo' : 'Inactivo'}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-1.5 bg-brand-dark/40 p-1.5 rounded-2xl border border-brand-border/60">
                    {!isEditingCxp ? (
                      <>
                        <button 
                          onClick={startEditingCxp}
                          className="p-2.5 text-slate-400 hover:text-white hover:bg-white/5 rounded-xl transition-all"
                          title="Editar CXP"
                        >
                          <Edit2 size={14} />
                        </button>
                        <button 
                          onClick={() => toggleActiveCxp(selectedCxp.id)}
                          className="p-2.5 text-slate-400 hover:text-white hover:bg-white/5 rounded-xl transition-all"
                          title={selectedCxp.isActive !== false ? "Desactivar Cuenta" : "Activar Cuenta"}
                        >
                          {selectedCxp.isActive !== false ? <EyeOff size={14} className="text-brand-red" /> : <Eye size={14} className="text-green-400" />}
                        </button>
                        <button 
                          onClick={() => deleteCxp(selectedCxp.id)}
                          className="p-2.5 text-slate-400 hover:text-brand-red hover:bg-[#ff0000]/5 rounded-xl transition-all"
                          title="Borrar Cuenta"
                        >
                          <Trash2 size={14} />
                        </button>
                      </>
                    ) : (
                      <div className="flex gap-1">
                        <button 
                          onClick={() => setIsEditingCxp(false)}
                          className="px-3 py-1.5 text-[9px] font-bold text-slate-400 hover:text-white rounded-lg transition-all"
                        >
                          Cancelar
                        </button>
                        <button 
                          onClick={saveEditedCxp}
                          className="px-3 py-1.5 text-[9px] font-black bg-brand-red text-white hover:bg-brand-red/90 rounded-lg transition-all"
                        >
                          Guardar
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {isEditingCxp ? (
                  <div className="space-y-4 bg-brand-dark/20 border border-brand-border p-5 rounded-3xl">
                    <div className="space-y-1">
                      <label className="text-[9px] font-black uppercase text-slate-400 block font-mono pl-1">Proveedor</label>
                      <input 
                        type="text"
                        value={editCxpData.supplier}
                        onChange={(e) => setEditCxpData({ ...editCxpData, supplier: e.target.value })}
                        className="w-full bg-brand-dark border border-brand-border rounded-xl px-4 py-2.5 text-xs text-white font-mono outline-none focus:border-brand-red"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-black uppercase text-slate-400 block font-mono pl-1">Monto Total ($)</label>
                      <input 
                        type="number"
                        value={editCxpData.amount}
                        onChange={(e) => setEditCxpData({ ...editCxpData, amount: Number(e.target.value) || 0 })}
                        className="w-full bg-brand-dark border border-brand-border rounded-xl px-4 py-2.5 text-xs text-white font-mono outline-none focus:border-brand-red"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-black uppercase text-slate-400 block font-mono pl-1">Fecha Compromiso</label>
                      <input 
                        type="date"
                        value={editCxpData.dueDate}
                        onChange={(e) => setEditCxpData({ ...editCxpData, dueDate: e.target.value })}
                        className="w-full bg-brand-dark border border-brand-border rounded-xl px-4 py-2.5 text-xs text-white font-mono outline-none focus:border-brand-red"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-black uppercase text-slate-400 block font-mono pl-1">Descripción / Concepto</label>
                      <input 
                        type="text"
                        value={editCxpData.description}
                        onChange={(e) => setEditCxpData({ ...editCxpData, description: e.target.value })}
                        className="w-full bg-brand-dark border border-brand-border rounded-xl px-4 py-2.5 text-xs text-white font-mono outline-none focus:border-brand-red"
                      />
                    </div>
                    <div className="flex items-center justify-between p-3 bg-black/45 border border-brand-border rounded-xl">
                      <span className="text-[9px] font-black uppercase text-slate-300 font-mono">Estatus Activo</span>
                      <button 
                        type="button"
                        onClick={() => setEditCxpData({ ...editCxpData, isActive: !editCxpData.isActive })}
                        className={`px-3 py-1 rounded-lg text-[8px] font-black uppercase tracking-widest ${editCxpData.isActive ? 'bg-green-500/10 text-green-400 border border-green-500/25' : 'bg-brand-red/10 text-brand-red border border-brand-red/25'}`}
                      >
                        {editCxpData.isActive ? 'Activo' : 'Inactivo'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="bg-brand-dark/40 border border-brand-border/40 rounded-2xl p-4 divide-y divide-brand-border/20 space-y-3 text-xs">
                    <div className="flex justify-between py-2">
                      <span className="text-slate-500 font-bold uppercase text-[9px] tracking-widest">Saldo Pendiente</span>
                      <span className="font-extrabold text-brand-red text-sm">${selectedCxp.amount.toLocaleString()} MXN</span>
                    </div>
                    <div className="flex justify-between py-2">
                      <span className="text-slate-500 font-bold uppercase text-[9px] tracking-widest">Fecha Compromiso</span>
                      <span className="font-bold text-white flex items-center gap-1">
                        <Calendar size={12} />
                        {new Date(selectedCxp.dueDate).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="flex justify-between py-2">
                      <span className="text-slate-500 font-bold uppercase text-[9px] tracking-widest">Descripción</span>
                      <span className="text-slate-400 truncate max-w-[150px]">{selectedCxp.description}</span>
                    </div>
                    <div className="flex justify-between py-2">
                      <span className="text-slate-500 font-bold uppercase text-[9px] tracking-widest">Estado</span>
                      <span className={`font-black uppercase text-[10px] ${selectedCxp.status === 'Pagado' ? 'text-green-400' : 'text-brand-gold'}`}>{selectedCxp.status}</span>
                    </div>
                  </div>
                )}

                {/* (6) Choose payment amount / abonar to supplier or liquidate */}
                <div className="space-y-4 pt-4 border-t border-brand-border/30">
                  <h4 className="text-xs font-black uppercase text-white tracking-widest">Registrar Abono Proveedor</h4>
                  <p className="text-[10px] text-slate-500">Introduzca un abono parcial o liquide el total de la cuenta.</p>

                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
                      <input 
                        type="number"
                        placeholder="Monto"
                        value={cxpAbonoAmount}
                        onChange={(e) => setCxpAbonoAmount(e.target.value)}
                        className="w-full bg-brand-dark border border-brand-border rounded-xl pl-9 pr-3 py-3 text-xs text-white outline-none focus:border-brand-red transition-all"
                      />
                    </div>
                    <button 
                      onClick={handleCxpAbono}
                      className="px-6 py-3 bg-brand-red text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-brand-red/20 hover:scale-[1.02] active:scale-95 transition-all"
                    >
                      Abonar
                    </button>
                  </div>

                  <button 
                    onClick={handleCxpLiquidar}
                    disabled={selectedCxp.amount === 0}
                    className="w-full py-3 border border-brand-red/30 hover:bg-brand-red/10 disabled:opacity-30 disabled:hover:bg-transparent text-brand-red rounded-xl text-[10px] font-black uppercase tracking-widest transition-all"
                  >
                    Liquidar Cuenta Completa ($ {selectedCxp.amount.toLocaleString()} MXN)
                  </button>
                </div>
              </motion.div>
            ) : (
              <div className="bg-brand-matte border border-brand-border/60 rounded-[2.5rem] p-8 text-center py-16 text-slate-600 space-y-3">
                <Building2 size={36} className="mx-auto" />
                <p className="text-[10px] font-black uppercase tracking-widest">Seleccione una cuenta por pagar para ver detalles o abonar o liquidar.</p>
              </div>
            )
          )}
        </div>

      </div>
      )}

      {/* MODAL 1: New Credit (CXC) Form */}
      <AnimatePresence>
        {isNewCxcModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/95 backdrop-blur-xl">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-brand-matte border border-brand-border w-full max-w-xl rounded-[2.5rem] overflow-hidden shadow-2xl flex flex-col p-8"
            >
              <div className="flex items-center justify-between mb-8 pb-4 border-b border-brand-border/40">
                <h3 className="text-xl font-black italic uppercase text-white tracking-wider">
                  Registrar <span className="text-brand-gold">Nuevo Crédito (CXC)</span>
                </h3>
                <button 
                  onClick={() => setIsNewCxcModalOpen(false)} 
                  className="p-2 text-slate-500 hover:text-white rounded-full bg-white/5 text-xs font-black"
                >
                  X
                </button>
              </div>

              <form onSubmit={handleCreateCxc} className="space-y-6">
                
                {/* Search Client */}
                <div className="space-y-2 relative">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 block">Buscar y Seleccionar Cliente</label>
                  <div className="relative">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
                    <input 
                      type="text"
                      placeholder="Nombre del cliente..."
                      value={clientSearch}
                      onChange={(e) => {
                        setClientSearch(e.target.value);
                        setShowClientResults(true);
                      }}
                      className="w-full bg-brand-dark border border-brand-border rounded-xl pl-12 pr-4 py-3 text-xs text-white outline-none focus:border-brand-gold transition-all"
                    />
                  </div>

                  {showClientResults && clientSearch && (
                    <div className="absolute top-full left-0 w-full mt-2 bg-[#050505] border border-brand-border rounded-2xl shadow-2xl z-20 max-h-48 overflow-y-auto custom-scrollbar py-2">
                      {clientes.filter(c => c.nombre.toLowerCase().includes(clientSearch.toLowerCase())).map(c => (
                        <button 
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setCxcForm({ ...cxcForm, clienteId: c.id });
                            setClientSearch(c.nombre);
                            setShowClientResults(false);
                          }}
                          className="w-full px-6 py-3 text-left hover:bg-white/5 flex items-center justify-between group"
                        >
                          <div>
                            <p className="text-xs font-bold text-slate-200 group-hover:text-brand-gold transition-colors">{c.nombre}</p>
                            <p className="text-[9px] text-slate-500 font-mono">{c.placa_vehiculo}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {selectedCliente && (
                    <div className="mt-2 p-3 bg-brand-gold/5 border border-brand-gold/20 rounded-xl flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <User size={14} className="text-brand-gold" />
                        <span className="text-xs text-white font-bold">{selectedCliente.nombre}</span>
                      </div>
                      <span className="text-[9px] font-mono text-slate-500">Vehículo: {selectedCliente.placa_vehiculo}</span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest pl-1">Folio o Referencia</label>
                    <input 
                      type="text"
                      placeholder="Ej. MF-1002, T-899"
                      value={cxcForm.noteId}
                      onChange={(e) => setCxcForm({ ...cxcForm, noteId: e.target.value })}
                      className="w-full bg-brand-dark border border-brand-border rounded-xl px-4 py-3 text-xs text-white outline-none focus:border-brand-gold transition-all"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest pl-1">Importe del Crédito ($)</label>
                    <input 
                      type="number"
                      placeholder="0.00"
                      value={cxcForm.total || ''}
                      onChange={(e) => setCxcForm({ ...cxcForm, total: Number(e.target.value) })}
                      className="w-full bg-brand-dark border border-brand-border rounded-xl px-4 py-3 text-xs text-white outline-none focus:border-brand-gold transition-all"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest pl-1">Fecha de Vencimiento de Pago</label>
                  <input 
                    type="date"
                    value={cxcForm.dueDate}
                    onChange={(e) => setCxcForm({ ...cxcForm, dueDate: e.target.value })}
                    className="w-full bg-brand-dark border border-brand-border rounded-xl px-4 py-3 text-xs text-white outline-none focus:border-brand-gold transition-all"
                    required
                  />
                </div>

                <div className="flex gap-4 pt-4">
                  <button 
                    type="button" 
                    onClick={() => setIsNewCxcModalOpen(false)}
                    className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-slate-400 rounded-xl text-[10px] font-black uppercase tracking-widest"
                  >
                    Cancelar
                  </button>
                  <button 
                    type="submit"
                    disabled={!cxcForm.clienteId || cxcForm.total <= 0 || !cxcForm.dueDate}
                    className="flex-1 py-3 bg-brand-gold text-black disabled:opacity-30 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-brand-gold/10"
                  >
                    Registrar Crédito
                  </button>
                </div>

              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 2: New Payable (CXP) Form */}
      <AnimatePresence>
        {isNewCxpModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/95 backdrop-blur-xl">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-brand-matte border border-brand-border w-full max-w-xl rounded-[2.5rem] overflow-hidden shadow-2xl flex flex-col p-8"
            >
              <div className="flex items-center justify-between mb-8 pb-4 border-b border-brand-border/40">
                <h3 className="text-xl font-black italic uppercase text-white tracking-wider">
                  Registrar <span className="text-brand-red font-bold">Cuenta Proveedor (CXP)</span>
                </h3>
                <button 
                  onClick={() => setIsNewCxpModalOpen(false)} 
                  className="p-2 text-slate-500 hover:text-white rounded-full bg-white/0 text-xs font-black"
                >
                  X
                </button>
              </div>

              <form onSubmit={handleCreateCxp} className="space-y-6">
                
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest pl-1">Nombre o Razón Social del Proveedor</label>
                  <input 
                    type="text"
                    placeholder="Ej. Distribuidor Nacional Michelin S.A."
                    value={cxpForm.supplier}
                    onChange={(e) => setCxpForm({ ...cxpForm, supplier: e.target.value })}
                    className="w-full bg-brand-dark border border-brand-border rounded-xl px-4 py-3 text-xs text-white outline-none focus:border-brand-red transition-all"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest pl-1">Importe de la Factura ($)</label>
                    <input 
                      type="number"
                      placeholder="0.00"
                      value={cxpForm.amount || ''}
                      onChange={(e) => setCxpForm({ ...cxpForm, amount: Number(e.target.value) })}
                      className="w-full bg-brand-dark border border-brand-border rounded-xl px-4 py-3 text-xs text-white outline-none focus:border-brand-red transition-all"
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest pl-1">Fecha Límite Pago</label>
                    <input 
                      type="date"
                      value={cxpForm.dueDate}
                      onChange={(e) => setCxpForm({ ...cxpForm, dueDate: e.target.value })}
                      className="w-full bg-brand-dark border border-brand-border rounded-xl px-4 py-3 text-xs text-white outline-none focus:border-brand-red transition-all"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest pl-1">Concepto o Descripción de Suministros</label>
                  <input 
                    type="text"
                    placeholder="Ej. Adquisición lote de llantas Pilot Sport"
                    value={cxpForm.description}
                    onChange={(e) => setCxpForm({ ...cxpForm, description: e.target.value })}
                    className="w-full bg-brand-dark border border-brand-border rounded-xl px-4 py-3 text-xs text-white outline-none focus:border-brand-red transition-all"
                    required
                  />
                </div>

                <div className="flex gap-4 pt-4">
                  <button 
                    type="button" 
                    onClick={() => setIsNewCxpModalOpen(false)}
                    className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-slate-400 rounded-xl text-[10px] font-black uppercase tracking-widest"
                  >
                    Cancelar
                  </button>
                  <button 
                    type="submit"
                    disabled={!cxpForm.supplier || cxpForm.amount <= 0 || !cxpForm.dueDate}
                    className="flex-1 py-3 bg-brand-red text-white disabled:opacity-30 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-brand-red/20"
                  >
                    Crear Cuenta CXP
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
