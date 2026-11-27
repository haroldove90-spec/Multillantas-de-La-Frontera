import React, { useState, useMemo, useRef, useEffect } from 'react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { 
  FileText, 
  Search, 
  Plus, 
  Printer, 
  Trash2, 
  ShoppingCart, 
  Car, 
  User, 
  CheckCircle2, 
  Clock, 
  Wrench, 
  PackageCheck,
  ChevronRight,
  Filter,
  DollarSign,
  Download,
  AlertCircle,
  X,
  PlusCircle,
  MinusCircle,
  MapPin,
  Tag,
  Briefcase,
  CreditCard
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ServiceNote, NoteType, NoteStatus, Cliente, Tire, Branch, NoteItem, AccountReceivable } from '../types';
import { MOCK_NOTES, TIRES } from '../constants';
import { 
  getInvoices, 
  saveInvoices, 
  addAuditLog, 
  getClientes, 
  saveClientes, 
  getServiceNotes, 
  saveServiceNotes, 
  getCXC, 
  saveCXC, 
  updateTireStock,
  getTires,
  getApartados,
  createApartado,
  liquidateApartado,
  cancelApartado
} from '../utils/persistentStorage';
import { AppLogo } from './AppLogo';

const STATUS_CONFIG: Record<NoteStatus, { icon: any, bg: string, text: string, label: string }> = {
  'Pendiente': { icon: Clock, bg: 'bg-brand-gold/10', text: 'text-brand-gold', label: 'Pendiente' },
  'Pagado': { icon: DollarSign, bg: 'bg-brand-blue/10', text: 'text-brand-blue', label: 'Pagado' },
  'En Taller': { icon: Wrench, bg: 'bg-brand-red/10', text: 'text-brand-red', label: 'En Taller' },
  'Listo para Entrega': { icon: PackageCheck, bg: 'bg-brand-gold/20', text: 'text-brand-gold', label: 'Listo' },
  'Finalizado': { icon: CheckCircle2, bg: 'bg-slate-800', text: 'text-slate-400', label: 'Finalizado' }
};

const COLUMNS: NoteStatus[] = ['Pendiente', 'Pagado', 'En Taller', 'Listo para Entrega', 'Finalizado'];

export const GeneradorNotas: React.FC = () => {
  const [notes, setNotes] = useState<ServiceNote[]>(() => getServiceNotes());
  const [view, setView] = useState<'kanban' | 'list'>('kanban');
  const [selectedBranch, setSelectedBranch] = useState<Branch | 'Todas'>('Todas');
  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [selectedNote, setSelectedNote] = useState<ServiceNote | null>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);

  const handleDownloadPDF = async () => {
    if (!printRef.current || !selectedNote) return;
    
    try {
      setIsGeneratingPdf(true);
      const element = printRef.current;
      
      const canvas = await html2canvas(element, {
        scale: 2.5,
        useCORS: true,
        allowTaint: true,
        logging: false,
        backgroundColor: '#ffffff',
        width: element.offsetWidth,
        height: element.offsetHeight,
        onclone: (clonedDoc) => {
          const clonedElement = clonedDoc.getElementById('print-area') as HTMLElement;
          if (clonedElement) {
            clonedElement.style.background = 'white';
            clonedElement.style.color = 'black';
            clonedElement.querySelectorAll('*').forEach((node) => {
              const el = node as HTMLElement;
              if (el.classList.contains('text-brand-red')) el.style.color = '#E30613';
              if (el.classList.contains('text-brand-blue')) el.style.color = '#0055b8';
              if (el.classList.contains('text-brand-gold')) el.style.color = '#D4AF37';
              if (el.classList.contains('text-slate-900')) el.style.color = '#000000';
              if (el.classList.contains('text-slate-500')) el.style.color = '#64748b';
              if (el.classList.contains('bg-slate-50')) el.style.backgroundColor = '#f8fafc';
              if (el.classList.contains('bg-blue-50')) el.style.backgroundColor = '#eff6ff';
            });
          }
        }
      });
      
      const imgData = canvas.toDataURL('image/png', 1.0);
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'letter'
      });
      
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
      
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save(`Nota_Multillantas_${selectedNote.folio}.pdf`);
    } catch (error) {
      console.error('Error generating PDF:', error);
      alert('Error técnico al generar PDF. Use el botón de "Imprimir" y seleccione "Guardar como PDF".');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  // Clientes persistent state
  const [clientes, setClientes] = useState<Cliente[]>(() => getClientes());
  const [isQuickClientModalOpen, setIsQuickClientModalOpen] = useState(false);
  const [quickClientForm, setQuickClientForm] = useState({
    nombre: '',
    rfc: '',
    telefono: '',
    direccion: '',
    placa_vehiculo: ''
  });

  useEffect(() => {
    const handleUpdate = () => {
      setClientes(getClientes());
    };
    window.addEventListener('multillantas_state_update', handleUpdate);
    return () => window.removeEventListener('multillantas_state_update', handleUpdate);
  }, []);

  // Manual invoicing options inside POS
  // Manual invoicing options inside POS
  const [facturarVenta, setFacturarVenta] = useState(false);
  const [facturarNombre, setFacturarNombre] = useState('');
  const [facturarRfc, setFacturarRfc] = useState('');

  const getDefaultDueDate = () => {
    const d = new Date();
    d.setDate(d.getDate() + 15);
    return d.toISOString().split('T')[0];
  };
  
  // New Note State
  const [noteForm, setNoteForm] = useState<{
    clienteId: string;
    type: NoteType;
    items: NoteItem[];
    anticipo: number;
    fechaLimite: string;
    branch: Branch;
  }>({
    clienteId: '',
    type: 'Venta',
    items: [],
    anticipo: 0,
    fechaLimite: getDefaultDueDate(),
    branch: 'Helios'
  });

  const [customerSearch, setCustomerSearch] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [showCustomerResults, setShowCustomerResults] = useState(false);
  const [showProductResults, setShowProductResults] = useState(false);
  const [showManualForm, setShowManualForm] = useState(false);
  const [customItem, setCustomItem] = useState<{
    description: string;
    price: number;
    image: string | null;
    brand: string;
    serviceType: string;
  }>({
    description: '',
    price: 0,
    image: null,
    brand: '',
    serviceType: ''
  });
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Derived Data
  const filteredNotes = useMemo(() => {
    return notes.filter(n => selectedBranch === 'Todas' || n.branch === selectedBranch);
  }, [notes, selectedBranch]);

  const selectedCliente = useMemo(() => {
    return clientes.find(c => c.id === noteForm.clienteId);
  }, [noteForm.clienteId, clientes]);

  const subtotal = noteForm.items.reduce((acc, item) => acc + item.total, 0);
  const total = subtotal; // Simplified for this view, maybe add taxes logic if needed
  const saldoRestante = noteForm.type === 'Apartado' ? total - noteForm.anticipo : 0;

  // Handlers
  const handleAddProduct = (tire: Tire) => {
    // Check branch availability (Available = Total - Apartadas)
    const branchStock = tire.branchStocks?.[noteForm.branch] ?? 0;
    const branchReserved = tire.reservedStocks?.[noteForm.branch] ?? 0;
    const branchAvailable = Math.max(0, branchStock - branchReserved);

    const existing = noteForm.items.find(i => i.itemId === tire.id);
    const requestedQty = (existing?.quantity || 0) + 1;

    if (requestedQty > branchAvailable) {
      alert(
        `⚠️ EXISTENCIA INSUFICIENTE EN SUCURSAL ${noteForm.branch.toUpperCase()}\n\n` +
        `Producto: ${tire.brand} ${tire.model} (${tire.size})\n` +
        `• Total Físico en sucursal: ${branchStock} piezas\n` +
        `• Ya Apartadas con anticipo: ${branchReserved} piezas\n` +
        `• DISPONIBLES PARA VENTA O APARTADO: ${branchAvailable} piezas\n\n` +
        `No es posible agregar ${requestedQty} piezas. Una llanta apartada no se puede vender a otro cliente ni sobre-apartar.`
      );
      return;
    }

    if (existing) {
      setNoteForm({
        ...noteForm,
        items: noteForm.items.map(i => i.itemId === tire.id ? { 
          ...i, 
          quantity: i.quantity + 1, 
          total: (i.quantity + 1) * i.unitPrice 
        } : i)
      });
    } else {
      const newItem: NoteItem = {
        id: Math.random().toString(36).substr(2, 9),
        type: 'Producto',
        itemId: tire.id,
        description: `${tire.brand} ${tire.model} (${tire.size})`,
        quantity: 1,
        unitPrice: tire.price,
        total: tire.price,
        image: tire.image
      };
      setNoteForm({ ...noteForm, items: [...noteForm.items, newItem] });
    }
    setShowProductResults(false);
    setProductSearch('');
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setCustomItem(prev => ({ ...prev, image: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAddCustomItem = () => {
    if (!customItem.description || customItem.price <= 0) return;
    
    const formattedDesc = `${customItem.brand ? '[' + customItem.brand + '] ' : ''}${customItem.serviceType ? '(' + customItem.serviceType + ') ' : ''}${customItem.description}`;
    
    const newItem: NoteItem = {
      id: Math.random().toString(36).substr(2, 9),
      type: 'Producto',
      itemId: 'custom-' + Date.now(),
      description: formattedDesc,
      quantity: 1,
      unitPrice: customItem.price,
      total: customItem.price,
      image: customItem.image || 'https://images.unsplash.com/photo-1599256621730-535171e06ef2?q=80&w=200&auto=format&fit=crop'
    };
    
    setNoteForm(prev => ({ ...prev, items: [...prev.items, newItem] }));
    setCustomItem({ description: '', price: 0, image: null, brand: '', serviceType: '' });
    setShowManualForm(false);
  };

  const handleUpdateQuantity = (id: string, delta: number) => {
    const item = noteForm.items.find(i => i.id === id);
    if (!item) return;

    if (delta > 0 && !item.itemId.startsWith('custom-')) {
      const currentTires = getTires();
      const tire = currentTires.find(t => t.id === item.itemId);
      if (tire) {
        const branchStock = tire.branchStocks?.[noteForm.branch] ?? 0;
        const branchReserved = tire.reservedStocks?.[noteForm.branch] ?? 0;
        const branchAvailable = Math.max(0, branchStock - branchReserved);
        if (item.quantity + delta > branchAvailable) {
          alert(`Existencia insuficiente en ${noteForm.branch}. Disponible libre: ${branchAvailable} piezas (Físico: ${branchStock}, Apartadas: ${branchReserved}).`);
          return;
        }
      }
    }

    setNoteForm({
      ...noteForm,
      items: noteForm.items.map(i => {
        if (i.id === id) {
          const newQty = Math.max(1, i.quantity + delta);
          return { ...i, quantity: newQty, total: newQty * i.unitPrice };
        }
        return i;
      })
    });
  };

  const handleRemoveItem = (id: string) => {
    setNoteForm({ ...noteForm, items: noteForm.items.filter(i => i.id !== id) });
  };

  const handleLiquidateNoteApartado = (note: ServiceNote) => {
    const confirmPrompt = window.confirm(
      `¿Confirmas liquidar el apartado ${note.folio}?\n` +
      `Cliente: ${note.clienteNombre}\n` +
      `Saldo restante: $${(note.saldoRestante || 0).toLocaleString()} MXN\n\n` +
      `Al liquidar, las llantas se descuentan físicamente del inventario y se entregan al cliente.`
    );
    if (!confirmPrompt) return;

    const allAps = getApartados();
    const matching = allAps.filter(a => a.folio === `AP-${note.folio}` || a.clienteNombre === note.clienteNombre);
    matching.forEach(a => {
      if (a.status === 'VIGENTE') {
        liquidateApartado(a.id);
      }
    });

    const updated = notes.map(n => n.id === note.id ? { 
      ...n, 
      status: 'Finalizado' as NoteStatus, 
      saldoRestante: 0,
      updatedAt: new Date().toISOString() 
    } : n);
    setNotes(updated);
    saveServiceNotes(updated);
    addAuditLog('Admin', 'Liquidación de Apartado', 'ServiceNote', note.folio, note.branch, `Apartado ${note.folio} liquidado en su totalidad. Llantas entregadas y descontadas del físico.`);
    alert(`¡Apartado ${note.folio} liquidado con éxito! Llantas entregadas.`);
  };

  const handleCancelNoteApartado = (note: ServiceNote) => {
    const confirmPrompt = window.confirm(
      `¿Confirmas CANCELAR el apartado ${note.folio}?\n` +
      `Las llantas apartadas se liberarán inmediatamente y volverán a estar DISPONIBLES para venta.`
    );
    if (!confirmPrompt) return;

    const allAps = getApartados();
    const matching = allAps.filter(a => a.folio === `AP-${note.folio}` || a.clienteNombre === note.clienteNombre);
    matching.forEach(a => {
      if (a.status === 'VIGENTE') {
        cancelApartado(a.id);
      }
    });

    const updated = notes.map(n => n.id === note.id ? { 
      ...n, 
      status: 'Finalizado' as NoteStatus,
      updatedAt: new Date().toISOString() 
    } : n);
    setNotes(updated);
    saveServiceNotes(updated);
    addAuditLog('Admin', 'Cancelación de Apartado', 'ServiceNote', note.folio, note.branch, `Apartado ${note.folio} cancelado. Llantas liberadas al stock disponible.`);
    alert(`Apartado cancelado. Las llantas han sido liberadas a disponibles.`);
  };

  const handleCreateNote = () => {
    if (!noteForm.clienteId || noteForm.items.length === 0) return;
    
    // Determine initial status based on note type (Section 3.2.1)
    // Venta is automatically marked as 'Finalizado'
    const initialStatus: NoteStatus = noteForm.type === 'Venta' ? 'Finalizado' : 'Pendiente';

    const newNote: ServiceNote = {
      id: Math.random().toString(36).substr(2, 9),
      folio: `MF-${1000 + notes.length + 1}`,
      type: noteForm.type,
      status: initialStatus,
      clienteId: noteForm.clienteId,
      clienteNombre: selectedCliente?.nombre || '',
      clientePlaca: selectedCliente?.placa_vehiculo || '',
      clienteTelefono: selectedCliente?.telefono,
      branch: noteForm.branch,
      items: noteForm.items,
      subtotal: total / 1.16,
      iva: total - (total / 1.16),
      total: total,
      anticipo: (noteForm.type === 'Apartado' || noteForm.type === 'Credito') ? noteForm.anticipo : undefined,
      saldoRestante: (noteForm.type === 'Apartado' || noteForm.type === 'Credito') ? saldoRestante : undefined,
      fechaLimite: noteForm.type === 'Apartado' ? (noteForm.fechaLimite || getDefaultDueDate()) : undefined,
      exchangeRate: 20.50,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      vendedor: 'Admin'
    };

    // 1. Sync physical inventory stock vs apartado reservation
    if (newNote.type === 'Apartado') {
      try {
        newNote.items.forEach(item => {
          if (item.type === 'Producto' && !item.itemId.startsWith('custom-')) {
            const propAnticipo = total > 0 ? Math.round((item.total / total) * (noteForm.anticipo || 0)) : 0;
            createApartado({
              folio: `AP-${newNote.folio}`,
              tireId: item.itemId,
              branch: newNote.branch,
              quantity: item.quantity,
              clienteId: selectedCliente?.id || 'CLIENTE-GEN',
              clienteNombre: selectedCliente?.nombre || 'Cliente General',
              clienteTelefono: selectedCliente?.telefono,
              clientePlaca: selectedCliente?.placa_vehiculo || 'SIN-PLACA',
              unitPrice: item.unitPrice,
              total: item.total,
              anticipo: propAnticipo,
              saldoRestante: item.total - propAnticipo,
              fechaLimite: noteForm.fechaLimite || getDefaultDueDate(),
              vendedor: 'Admin',
              notes: `Apartado amarrado a Nota POS ${newNote.folio}`
            });
          }
        });
      } catch (err: any) {
        alert(err.message || 'Error al apartar producto en inventario');
        return;
      }
    } else {
      newNote.items.forEach(item => {
        if (item.type === 'Producto' && !item.itemId.startsWith('custom-')) {
          updateTireStock(
            item.itemId,
            newNote.branch,
            -item.quantity,
            'Admin',
            `Venta registrada en Nota de POS ${newNote.folio}`
          );
        }
      });
    }

    // 2. Auto-generate CXC for Credito note (Sección 2)
    if (newNote.type === 'Credito') {
      const currentCXC = getCXC();
      const nextCxcId = `CXC-${Date.now()}`;
      const thirtyDaysLater = new Date();
      thirtyDaysLater.setDate(thirtyDaysLater.getDate() + 30);

      const newCxcRecord: AccountReceivable = {
        id: nextCxcId,
        noteId: newNote.id,
        clienteId: newNote.clienteId,
        clienteNombre: newNote.clienteNombre,
        total: newNote.total,
        saldo: newNote.total - (noteForm.anticipo || 0),
        dueDate: thirtyDaysLater.toISOString(),
        status: 'Al Corriente',
        isActive: true
      };
      saveCXC([newCxcRecord, ...currentCXC]);

      addAuditLog(
        'Admin',
        'Crédito Automático Registrado',
        'AccountReceivable',
        newCxcRecord.id,
        newNote.branch,
        `Se ha activado un crédito de cobranza para ${newNote.clienteNombre} por la Nota de Venta ${newNote.folio} con un total de $${newNote.total.toLocaleString()} y saldo pendiente de $${newCxcRecord.saldo.toLocaleString()} MXN.`
      );
    }

    const updatedNotes = [newNote, ...notes];
    setNotes(updatedNotes);
    saveServiceNotes(updatedNotes);
    setIsNoteModalOpen(false);
    
    // Process optional manual invoicing (Requerimiento 2)
    if (facturarVenta) {
      const currentInvoices = getInvoices();
      const nextId = 1000 + currentInvoices.length + 1;
      const newInvoice = {
        id: `F-${nextId}`,
        uuid: Math.random().toString(36).substring(2, 6).toUpperCase() + '-' + Math.random().toString(36).substring(2, 6).toUpperCase() + '-X-99',
        customer: facturarNombre || selectedCliente?.nombre || 'Público General',
        rfc: (facturarRfc || 'XAXX010101000').toUpperCase(),
        date: new Date().toISOString().split('T')[0],
        total: total,
        status: 'Timbrada' as const,
        type: 'Ingreso' as const,
        branch: noteForm.branch
      };
      saveInvoices([newInvoice, ...currentInvoices]);

      addAuditLog(
        'Admin / Facturista',
        'Factura Generada',
        'Invoice',
        newInvoice.id,
        noteForm.branch,
        `Facturación solicitada desde POS para la Nota ${newNote.folio} a nombre de ${newInvoice.customer} (${newInvoice.rfc}) por un monto de $${newInvoice.total.toLocaleString()} MXN.`
      );
    }

    setIsNoteModalOpen(false);
    // Reset form
    setNoteForm({ clienteId: '', type: 'Venta', items: [], anticipo: 0, branch: 'Helios' });
    setFacturarVenta(false);
    setFacturarNombre('');
    setFacturarRfc('');
  };

  const moveNote = (id: string, newStatus: NoteStatus) => {
    const updatedNotes = notes.map(n => n.id === id ? { ...n, status: newStatus, updatedAt: new Date().toISOString() } : n);
    setNotes(updatedNotes);
    saveServiceNotes(updatedNotes);
  };

  const handlePrint = (note: ServiceNote) => {
    setSelectedNote(note);
    setIsPrintModalOpen(true);
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-700">
      {/* Header */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="flex items-center gap-6">
          <AppLogo className="h-12 w-auto" />
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-brand-red rounded-xl flex items-center justify-center text-white shadow-lg shadow-brand-red/20">
                <FileText size={22} />
              </div>
              <h2 className="text-3xl font-black tracking-tight text-white italic uppercase">
                NOTAS <span className="text-brand-red">INTELIGENTES</span>
              </h2>
            </div>
            <p className="text-slate-500 text-[11px] font-black uppercase tracking-[0.2em] mt-1 border-l-2 border-brand-red pl-3">
              Generación de folios, ventas y apartados
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="bg-brand-matte border border-brand-border p-1 rounded-xl flex">
            {(['kanban', 'list'] as const).map(m => (
              <button 
                key={m}
                onClick={() => setView(m)}
                className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${view === m ? 'bg-brand-red text-white' : 'text-slate-500 hover:text-white'}`}
              >
                {m}
              </button>
            ))}
          </div>
          <button 
            onClick={() => setIsNoteModalOpen(true)}
            className="flex items-center gap-2 px-6 py-3 bg-brand-red hover:bg-brand-red/90 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-brand-red/20 active:scale-95 transition-all"
          >
            <Plus size={16} strokeWidth={3} /> Nueva Nota
          </button>
        </div>
      </header>

      {/* Filter Bar */}
      <div className="bg-brand-matte border border-brand-border rounded-2xl p-4 flex flex-col md:flex-row gap-4 items-center shadow-2xl">
        <div className="flex items-center gap-4 flex-1">
          <Filter size={18} className="text-slate-600" />
          <div className="flex gap-2">
            {(['Todas', 'Helios', 'San Andrés', 'Industrial', 'Sur Poniente'] as const).map(b => (
              <button
                key={b}
                onClick={() => setSelectedBranch(b)}
                className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest border transition-all ${
                  selectedBranch === b ? 'bg-[#0091DA] border-[#0091DA] text-white' : 'bg-brand-dark border-brand-border text-slate-500 hover:text-white'
                }`}
              >
                {b}
              </button>
            ))}
          </div>
        </div>
        <div className="text-[10px] font-black uppercase tracking-widest text-slate-500">
          Total de Notas: <span className="text-white">{filteredNotes.length}</span>
        </div>
      </div>

      {/* Kanban Board */}
      {view === 'kanban' && (
        <div className="flex flex-col lg:flex-row gap-6 overflow-x-auto pb-6 custom-scrollbar">
          {COLUMNS.map(status => (
            <div key={status} className="flex-1 min-w-[300px] flex flex-col gap-4">
              <div className={`p-4 rounded-2xl border border-brand-border/50 flex items-center justify-between ${STATUS_CONFIG[status].bg} bg-opacity-5`}>
                <div className="flex items-center gap-3">
                    <div className={`${STATUS_CONFIG[status].bg} ${STATUS_CONFIG[status].text} p-2 rounded-lg`}>
                        {React.createElement(STATUS_CONFIG[status].icon, { size: 18 })}
                    </div>
                    <h3 className="text-sm font-black uppercase tracking-tighter text-white">{status}</h3>
                </div>
                <span className="text-[10px] font-black text-slate-500">{filteredNotes.filter(n => n.status === status).length}</span>
              </div>

              <div className="flex flex-col gap-4">
                <AnimatePresence mode='popLayout'>
                    {filteredNotes.filter(n => n.status === status).map(note => (
                      <motion.div 
                        key={note.id}
                        layout
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="bg-brand-matte border border-brand-border rounded-2xl p-5 group hover:border-brand-red/40 transition-all shadow-xl hover:shadow-brand-red/5"
                      >
                        <div className="flex justify-between items-start mb-4">
                            <div>
                                <span className="block text-[10px] font-black text-brand-red uppercase tracking-widest mb-1">{note.folio}</span>
                                <h4 className="text-sm font-bold text-white group-hover:text-brand-red transition-colors">{note.clienteNombre}</h4>
                            </div>
                            <div className="flex flex-col items-end">
                                <span className={`px-2 py-1 rounded text-[8px] font-black uppercase tracking-widest ${
                                    note.type === 'Venta' ? 'bg-brand-blue/10 text-brand-blue' : 
                                    note.type === 'Apartado' ? 'bg-brand-gold/10 text-brand-gold' : 'bg-brand-red/10 text-brand-red'
                                }`}>
                                    {note.type}
                                </span>
                                <span className="text-[10px] font-mono text-slate-600 mt-1">{note.clientePlaca}</span>
                            </div>
                        </div>

                        <div className="space-y-3">
                            <div className="flex flex-wrap gap-1">
                                {note.items.map(item => (
                                    <div key={item.id} className="w-8 h-8 rounded-lg bg-brand-dark border border-brand-border p-1 overflow-hidden" title={item.description}>
                                        <img src={item.image} alt="" className="w-full h-full object-contain" />
                                    </div>
                                ))}
                            </div>
                            <div className="flex justify-between items-center text-xs">
                                <span className="text-slate-500">Total:</span>
                                <span className="font-black text-white">${note.total.toLocaleString()}</span>
                            </div>

                            {note.type === 'Apartado' && (
                              <div className="p-2.5 bg-[#070D14] rounded-xl border border-amber-500/30 text-[10px] font-mono space-y-1">
                                <div className="flex justify-between">
                                  <span className="text-slate-400">Anticipo:</span>
                                  <strong className="text-amber-400">${(note.anticipo || 0).toLocaleString()}</strong>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-slate-400">Por Liquidar:</span>
                                  <strong className="text-white">${(note.saldoRestante || 0).toLocaleString()}</strong>
                                </div>
                                {note.fechaLimite && (
                                  <div className="flex items-center gap-1 text-[9px] text-amber-300/80 pt-1 border-t border-white/5">
                                    <Clock size={10} /> Vence: <strong>{note.fechaLimite}</strong>
                                  </div>
                                )}
                                {status !== 'Finalizado' && (
                                  <div className="flex items-center gap-1.5 pt-1.5">
                                    <button
                                      onClick={(e) => { e.stopPropagation(); handleLiquidateNoteApartado(note); }}
                                      className="flex-1 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500 text-emerald-400 hover:text-white font-bold text-[8px] uppercase tracking-wider transition-all cursor-pointer text-center"
                                    >
                                      ✓ Liquidar
                                    </button>
                                    <button
                                      onClick={(e) => { e.stopPropagation(); handleCancelNoteApartado(note); }}
                                      className="px-2 py-1 rounded bg-red-500/20 hover:bg-red-500 text-red-400 hover:text-white font-bold text-[8px] uppercase tracking-wider transition-all cursor-pointer text-center"
                                      title="Cancelar y liberar llantas al inventario disponible"
                                    >
                                      ✕ Liberar
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                        </div>

                        <div className="mt-5 pt-4 border-t border-brand-border/30 flex items-center justify-between">
                            <button 
                                onClick={() => handlePrint(note)}
                                className="p-2 text-slate-500 hover:text-white transition-all bg-white/5 rounded-lg"
                                title="Imprimir Nota"
                            >
                                <Printer size={16} />
                            </button>
                            <div className="flex items-center gap-1">
                                {COLUMNS.indexOf(status) < COLUMNS.length - 1 && (
                                    <button 
                                        onClick={() => moveNote(note.id, COLUMNS[COLUMNS.indexOf(status) + 1])}
                                        className="flex items-center gap-1 px-3 py-1.5 bg-brand-dark hover:bg-brand-red text-[8px] font-black uppercase tracking-widest text-slate-400 hover:text-white rounded-lg transition-all"
                                    >
                                        Mover <ChevronRight size={10} />
                                    </button>
                                )}
                            </div>
                        </div>
                      </motion.div>
                    ))}
                </AnimatePresence>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New Note Modal */}
      <AnimatePresence>
        {isNoteModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/95 backdrop-blur-xl">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-brand-matte border border-brand-border w-full max-w-5xl h-[85vh] rounded-[2.5rem] overflow-hidden shadow-2xl flex flex-col"
            >
              <div className="p-8 border-b border-brand-border flex items-center justify-between shrink-0">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-brand-red/10 rounded-2xl text-brand-red border border-brand-red/20 shadow-lg shadow-brand-red/10">
                    <PlusCircle size={24} />
                  </div>
                  <div>
                    <h3 className="text-xl font-black italic uppercase text-white">
                      Nueva <span className="text-brand-red">Nota de Servicio</span>
                    </h3>
                    <p className="text-[9px] text-slate-500 font-black uppercase tracking-widest">Generador inteligente de folios</p>
                  </div>
                </div>
                <button onClick={() => setIsNoteModalOpen(false)} className="p-2 text-slate-500 hover:text-white rounded-full bg-white/5"><X size={20} /></button>
              </div>

              <div className="flex-1 overflow-hidden flex flex-col lg:flex-row">
                {/* Left: Search & Form */}
                <div className="flex-1 p-8 border-r border-brand-border overflow-y-auto custom-scrollbar space-y-8">
                  {/* Branch & Type Selection */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-2">
                            <MapPin size={12} className="text-brand-red" /> Sucursal
                        </label>
                        <select 
                            value={noteForm.branch}
                            onChange={(e) => setNoteForm({...noteForm, branch: e.target.value as Branch})}
                            className="w-full bg-brand-dark border border-brand-border rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-[#0091DA] transition-all"
                        >
                            <option value="Helios">Suc. Helios</option>
                            <option value="San Andrés">Suc. San Andrés</option>
                            <option value="Industrial">Suc. Industrial</option>
                            <option value="Sur Poniente">Suc. Sur Poniente</option>
                        </select>
                    </div>
                    <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-2">
                            <Tag size={12} className="text-brand-red" /> Tipo de Nota
                        </label>
                        <div className="flex bg-brand-dark border border-brand-border p-1 rounded-xl">
                            {(['Venta', 'Apartado', 'Pedido'] as NoteType[]).map(t => (
                                <button 
                                    key={t}
                                    onClick={() => setNoteForm({...noteForm, type: t})}
                                    className={`flex-1 py-2 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${noteForm.type === t ? 'bg-brand-red text-white' : 'text-slate-500 hover:text-white'}`}
                                >
                                    {t}
                                </button>
                            ))}
                        </div>
                    </div>
                  </div>

                  {/* Customer Search */}
                  <div className="space-y-4">
                    <div className="relative">
                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2 block">Buscar Cliente (Nombre o Placa)</label>
                        <div className="relative">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
                            <input 
                                type="text"
                                placeholder="Ej. ABC-1234"
                                value={customerSearch}
                                onChange={(e) => {
                                    setCustomerSearch(e.target.value);
                                    setShowCustomerResults(true);
                                }}
                                className="w-full bg-brand-dark border border-brand-border rounded-2xl pl-12 pr-4 py-4 text-sm text-white outline-none focus:border-brand-red transition-all shadow-xl"
                            />
                        </div>
                        {showCustomerResults && customerSearch && (
                            <div className="absolute top-full left-0 w-full mt-2 bg-brand-matte border border-brand-border rounded-2xl shadow-2xl z-[150] max-h-64 overflow-y-auto custom-scrollbar py-2">
                                {(() => {
                                    const matched = clientes.filter(c => 
                                        c.nombre.toLowerCase().includes(customerSearch.toLowerCase()) || 
                                        c.placa_vehiculo.toLowerCase().includes(customerSearch.toLowerCase()) ||
                                        (c.telefono && c.telefono.toLowerCase().includes(customerSearch.toLowerCase()))
                                    );
                                    return (
                                        <>
                                            {matched.map(c => (
                                                <button 
                                                    key={c.id}
                                                    type="button"
                                                    onClick={() => {
                                                        setNoteForm({...noteForm, clienteId: c.id});
                                                        setShowCustomerResults(false);
                                                        setCustomerSearch('');
                                                        setFacturarNombre(c.nombre);
                                                    }}
                                                    className="w-full px-6 py-3 text-left hover:bg-white/5 flex items-center justify-between group"
                                                >
                                                    <div>
                                                        <p className="text-sm font-bold text-slate-200 group-hover:text-brand-red transition-colors">{c.nombre}</p>
                                                        <div className="flex items-center gap-3 mt-0.5">
                                                            <p className="text-[10px] text-slate-500 font-mono italic">{c.placa_vehiculo}</p>
                                                            {c.telefono && <p className="text-[10px] text-slate-500 font-mono">📞 {c.telefono}</p>}
                                                        </div>
                                                    </div>
                                                    <ChevronRight size={16} className="text-slate-700" />
                                                </button>
                                            ))}
                                            <button 
                                                type="button"
                                                onClick={() => {
                                                    setQuickClientForm({
                                                        nombre: customerSearch,
                                                        rfc: '',
                                                        telefono: '',
                                                        direccion: '',
                                                        placa_vehiculo: ''
                                                    });
                                                    setIsQuickClientModalOpen(true);
                                                    setShowCustomerResults(false);
                                                }}
                                                className="w-full px-6 py-4 text-left border-t border-brand-border/40 hover:bg-white/5 flex items-center gap-3 text-brand-gold hover:text-white transition-colors duration-200"
                                            >
                                                <div className="w-6 h-6 rounded-full bg-brand-gold/10 flex items-center justify-center text-brand-gold">
                                                    <Plus size={14} strokeWidth={3} />
                                                </div>
                                                <div>
                                                    <p className="text-xs font-black uppercase tracking-wider">¿No encuentras al cliente?</p>
                                                    <p className="text-[10px] text-slate-400 font-bold uppercase pl-0.5">Registrar "{customerSearch}" como nuevo</p>
                                                </div>
                                            </button>
                                        </>
                                    );
                                })()}
                            </div>
                        )}
                    </div>

                    {selectedCliente && (
                        <div className="bg-[#050505] border border-brand-border/80 rounded-2xl p-6 space-y-4 animate-in zoom-in duration-300">
                           <div className="flex items-center justify-between">
                             <div className="flex items-center gap-3">
                               <div className="w-10 h-10 bg-brand-red/10 rounded-full flex items-center justify-center text-brand-red border border-brand-red/20 shadow-lg shadow-brand-red/5">
                                    <User size={18} />
                               </div>
                               <div>
                                    <h4 className="text-xs font-black uppercase text-brand-red tracking-widest pl-0.5">Cliente Seleccionado y Editable</h4>
                                    <p className="text-[10px] text-slate-500 uppercase tracking-tight">Los cambios se guardarán automáticamente en su ficha</p>
                               </div>
                             </div>
                             <button onClick={() => setNoteForm({...noteForm, clienteId: ''})} className="p-2 text-slate-600 hover:text-brand-red transition-colors">
                                  <X size={18} />
                             </button>
                           </div>

                           <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-2">
                             <div className="space-y-1">
                               <label className="text-[8px] font-black uppercase tracking-widest text-slate-500 ml-1">Nombre</label>
                               <input 
                                 type="text" 
                                 value={selectedCliente.nombre} 
                                 onChange={(e) => {
                                   const updated = clientes.map(c => c.id === selectedCliente.id ? { ...c, nombre: e.target.value } : c);
                                   setClientes(updated);
                                   saveClientes(updated);
                                 }}
                                 className="w-full bg-brand-dark border border-brand-border rounded-lg px-3 py-2 text-xs text-white focus:border-brand-red outline-none font-bold" 
                               />
                             </div>
                             <div className="space-y-1">
                               <label className="text-[8px] font-black uppercase tracking-widest text-slate-500 ml-1">Placa Vehículo</label>
                               <input 
                                 type="text" 
                                 value={selectedCliente.placa_vehiculo} 
                                 onChange={(e) => {
                                   const updated = clientes.map(c => c.id === selectedCliente.id ? { ...c, placa_vehiculo: e.target.value } : c);
                                   setClientes(updated);
                                   saveClientes(updated);
                                 }}
                                 className="w-full bg-brand-dark border border-brand-border rounded-lg px-3 py-2 text-xs text-white focus:border-brand-red outline-none font-mono font-bold" 
                               />
                             </div>
                             <div className="space-y-1">
                               <label className="text-[8px] font-black uppercase tracking-widest text-slate-500 ml-1">Teléfono</label>
                               <input 
                                 type="text" 
                                 value={selectedCliente.telefono || ''} 
                                 onChange={(e) => {
                                   const updated = clientes.map(c => c.id === selectedCliente.id ? { ...c, telefono: e.target.value } : c);
                                   setClientes(updated);
                                   saveClientes(updated);
                                 }}
                                 className="w-full bg-brand-dark border border-brand-border rounded-lg px-3 py-2 text-xs text-white focus:border-brand-red outline-none font-bold" 
                               />
                             </div>
                             <div className="space-y-1">
                               <label className="text-[8px] font-black uppercase tracking-widest text-slate-500 ml-1">RFC</label>
                               <input 
                                 type="text" 
                                 value={selectedCliente.rfc || ''} 
                                 onChange={(e) => {
                                   const updated = clientes.map(c => c.id === selectedCliente.id ? { ...c, rfc: e.target.value } : c);
                                   setClientes(updated);
                                   saveClientes(updated);
                                 }}
                                 className="w-full bg-brand-dark border border-brand-border rounded-lg px-3 py-2 text-xs text-white focus:border-brand-red outline-none font-mono font-bold uppercase" 
                               />
                             </div>
                             <div className="col-span-1 md:col-span-2 space-y-1">
                               <label className="text-[8px] font-black uppercase tracking-widest text-slate-500 ml-1">Dirección</label>
                               <input 
                                 type="text" 
                                 value={selectedCliente.direccion || ''} 
                                 onChange={(e) => {
                                   const updated = clientes.map(c => c.id === selectedCliente.id ? { ...c, direccion: e.target.value } : c);
                                   setClientes(updated);
                                   saveClientes(updated);
                                 }}
                                 className="w-full bg-brand-dark border border-brand-border rounded-lg px-3 py-2 text-xs text-white focus:border-brand-red outline-none" 
                               />
                             </div>
                           </div>
                        </div>
                    )}
                  </div>

                  <div className="space-y-4 relative">
                        <div className="flex justify-between items-center">
                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Agregar Llantas o Servicios</label>
                            <button 
                                onClick={() => setShowManualForm(!showManualForm)}
                                className="text-[10px] font-black uppercase text-brand-red flex items-center gap-1 hover:underline"
                            >
                                <Plus size={12} /> {showManualForm ? 'Ver Inventario' : 'Artículo Manual'}
                            </button>
                        </div>
                        
                        {!showManualForm ? (
                            <div className="relative">
                                <ShoppingCart className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
                                <input 
                                    type="text"
                                    placeholder="Escribe marca, modelo o medida..."
                                    value={productSearch}
                                    onChange={(e) => {
                                        setProductSearch(e.target.value);
                                        setShowProductResults(true);
                                    }}
                                    className="w-full bg-brand-dark border border-brand-border rounded-xl pl-12 pr-4 py-3 text-sm text-white outline-none focus:border-brand-red transition-all"
                                />
                                {showProductResults && productSearch && (
                                    <div className="absolute bottom-full left-0 w-full mb-2 bg-brand-matte border border-brand-border rounded-2xl shadow-2xl z-10 max-h-60 overflow-y-auto custom-scrollbar py-2">
                                        {TIRES.filter(t => t.brand.toLowerCase().includes(productSearch.toLowerCase()) || t.model.toLowerCase().includes(productSearch.toLowerCase()) || t.size.toLowerCase().includes(productSearch.toLowerCase())).map(t => (
                                            <button 
                                                key={t.id}
                                                onClick={() => handleAddProduct(t)}
                                                className="w-full px-6 py-3 text-left hover:bg-white/5 flex items-center gap-4 group"
                                            >
                                                <div className="w-10 h-10 rounded bg-brand-dark p-1">
                                                    <img src={t.image} alt="" className="w-full h-full object-contain" />
                                                </div>
                                                <div className="flex-1">
                                                    <p className="text-xs font-bold text-white group-hover:text-brand-red transition-colors">{t.brand} {t.model}</p>
                                                    <p className="text-[10px] text-slate-500">{t.size}</p>
                                                </div>
                                                <span className="text-xs font-black text-brand-gold">${t.price.toLocaleString()}</span>
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ) : (
                            <motion.div 
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                className="bg-brand-dark/30 border border-brand-border rounded-2xl p-6 space-y-4"
                            >
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="space-y-1">
                                        <label className="text-[9px] font-black uppercase text-slate-500 tracking-widest pl-1">Marca / Fabricante (Opcional)</label>
                                        <input 
                                            type="text"
                                            placeholder="Ej. Michelin, Castrol..."
                                            value={customItem.brand}
                                            onChange={(e) => setCustomItem({ ...customItem, brand: e.target.value })}
                                            className="w-full bg-brand-dark border border-brand-border rounded-xl px-4 py-2 text-xs text-white outline-none focus:border-brand-red transition-all"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[9px] font-black uppercase text-slate-500 tracking-widest pl-1">Tipo de Servicio / Subcategoría</label>
                                        <input 
                                            type="text"
                                            placeholder="Ej. Afinación, Balanceo..."
                                            value={customItem.serviceType}
                                            onChange={(e) => setCustomItem({ ...customItem, serviceType: e.target.value })}
                                            className="w-full bg-brand-dark border border-brand-border rounded-xl px-4 py-2 text-xs text-white outline-none focus:border-brand-red transition-all"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[9px] font-black uppercase text-slate-500 tracking-widest pl-1">Descripción / Detalle</label>
                                        <input 
                                            type="text"
                                            placeholder="Ej. Cambio de Aceite Sintético..."
                                            value={customItem.description}
                                            onChange={(e) => setCustomItem({ ...customItem, description: e.target.value })}
                                            className="w-full bg-brand-dark border border-brand-border rounded-xl px-4 py-2 text-xs text-white outline-none focus:border-brand-red transition-all"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[9px] font-black uppercase text-slate-500 tracking-widest pl-1">Precio Unitario ($)</label>
                                        <input 
                                            type="number"
                                            placeholder="0.00"
                                            value={customItem.price}
                                            onChange={(e) => setCustomItem({ ...customItem, price: Number(e.target.value) })}
                                            className="w-full bg-brand-dark border border-brand-border rounded-xl px-4 py-2 text-xs text-white outline-none focus:border-brand-red transition-all"
                                        />
                                    </div>
                                </div>

                                <div className="flex items-center gap-4">
                                    <div 
                                        onClick={() => fileInputRef.current?.click()}
                                        className="w-24 h-24 bg-brand-dark border-2 border-dashed border-brand-border rounded-xl flex flex-col items-center justify-center gap-2 cursor-pointer hover:border-brand-red/50 hover:bg-brand-red/5 transition-all text-slate-500 group overflow-hidden"
                                    >
                                        {customItem.image ? (
                                            <img src={customItem.image} alt="Preview" className="w-full h-full object-cover" />
                                        ) : (
                                            <>
                                                <Briefcase size={20} className="group-hover:text-brand-red" />
                                                <span className="text-[8px] font-black uppercase">Foto</span>
                                            </>
                                        )}
                                        <input 
                                            type="file" 
                                            ref={fileInputRef}
                                            onChange={handleImageUpload}
                                            className="hidden" 
                                            accept="image/*"
                                        />
                                    </div>
                                    <div className="flex-1 space-y-3">
                                        <p className="text-[8px] text-slate-500 italic">Opcional: Sube una foto del producto, registro de serie o evidencia del servicio para la nota.</p>
                                        <button 
                                            onClick={handleAddCustomItem}
                                            className="w-full py-2 bg-brand-red text-white rounded-xl text-[9px] font-black uppercase tracking-widest shadow-lg shadow-brand-red/20 active:scale-95 transition-all"
                                        >
                                            Agregar a la Lista
                                        </button>
                                    </div>
                                </div>
                            </motion.div>
                        )}
                  </div>
                </div>

                {/* Right: Summary */}
                <div className="w-full lg:w-[400px] bg-brand-dark/50 p-8 flex flex-col">
                  <h4 className="text-[10px] font-black uppercase text-slate-600 tracking-[0.3em] mb-6 border-b border-brand-border pb-4">Artículos Seleccionados</h4>
                  <div className="flex-1 overflow-y-auto custom-scrollbar space-y-4 pr-2">
                    {noteForm.items.map(item => (
                        <div key={item.id} className="bg-brand-matte border border-brand-border rounded-2xl p-4 flex items-center gap-4 animate-in slide-in-from-right duration-300 shadow-xl group">
                            <div className="w-12 h-12 bg-white rounded-xl p-1 shrink-0">
                                <img src={item.image} alt="" className="w-full h-full object-contain" />
                            </div>
                            <div className="flex-1 overflow-hidden">
                                <p className="text-xs font-bold text-white truncate">{item.description}</p>
                                <p className="text-[10px] font-black text-brand-gold">${item.unitPrice.toLocaleString()}</p>
                            </div>
                            <div className="flex flex-col items-center gap-2">
                                <div className="flex items-center gap-2 bg-brand-dark p-1 rounded-lg border border-brand-border shadow-inner">
                                    <button onClick={() => handleUpdateQuantity(item.id, -1)} className="text-slate-500 hover:text-white transition-colors"><MinusCircle size={14} /></button>
                                    <span className="text-xs font-black text-white w-4 text-center">{item.quantity}</span>
                                    <button onClick={() => handleUpdateQuantity(item.id, 1)} className="text-slate-500 hover:text-white transition-colors"><PlusCircle size={14} /></button>
                                </div>
                                <button onClick={() => handleRemoveItem(item.id)} className="text-slate-700 hover:text-brand-red transition-colors"><Trash2 size={12} /></button>
                            </div>
                        </div>
                    ))}
                    {noteForm.items.length === 0 && (
                        <div className="h-full flex flex-col items-center justify-center gap-4 text-slate-700 opacity-50">
                            <ShoppingCart size={48} strokeWidth={1} />
                            <p className="text-[10px] font-black uppercase tracking-widest text-center">La lista está vacía.<br/>Agregue productos para comenzar.</p>
                        </div>
                    )}
                  </div>

                  <div className="pt-6 border-t border-brand-border space-y-4 bg-brand-matte/50 -mx-8 -mb-8 px-8 pb-8 mt-6">
                    {noteForm.type === 'Apartado' && (
                        <div className="space-y-3 animate-in slide-in-from-bottom duration-500 bg-brand-dark/80 p-3.5 rounded-2xl border border-brand-gold/30">
                            <div className="flex justify-between items-center text-[10px] font-black uppercase text-brand-gold tracking-widest">
                                <span>Anticipo Recibido ($)</span>
                                <input 
                                  type="number" 
                                  min={0}
                                  max={total}
                                  value={noteForm.anticipo}
                                  onChange={(e) => setNoteForm({...noteForm, anticipo: Math.min(total, Math.max(0, Number(e.target.value)))})}
                                  className="w-28 bg-brand-matte border border-brand-gold/40 rounded-lg px-2.5 py-1 text-right text-xs font-mono font-bold text-brand-gold outline-none focus:border-brand-gold"
                                />
                            </div>
                            <input 
                                type="range" 
                                min={0} 
                                max={total} 
                                step={100}
                                value={noteForm.anticipo}
                                onChange={(e) => setNoteForm({...noteForm, anticipo: Number(e.target.value)})}
                                className="w-full accent-brand-gold h-1.5 bg-brand-dark rounded-full cursor-pointer"
                            />
                            <div className="flex justify-between items-center text-[10px] font-black uppercase text-slate-400 tracking-widest">
                                <span>Saldo por Liquidar</span>
                                <span className="text-white font-mono font-bold">${saldoRestante.toLocaleString()} MXN</span>
                            </div>

                            {/* Fecha Límite de Apartado */}
                            <div className="pt-2 border-t border-brand-border/40 space-y-1">
                              <label className="text-[9px] font-black uppercase text-amber-400 tracking-wider flex items-center gap-1.5">
                                <Clock size={12} /> Fecha Límite para Liquidar
                              </label>
                              <input 
                                type="date"
                                value={noteForm.fechaLimite}
                                onChange={(e) => setNoteForm({...noteForm, fechaLimite: e.target.value})}
                                className="w-full bg-brand-matte border border-brand-border rounded-xl px-3 py-2 text-xs text-white font-mono outline-none focus:border-amber-400"
                              />
                              <p className="text-[8px] text-slate-500 uppercase tracking-tight">
                                🔒 Las llantas se apartan y descuentan de "Disponibles" hasta esta fecha.
                              </p>
                            </div>
                        </div>
                    )}

                    {/* Sección de Facturación Manual (Requerimiento 2) */}
                    <div className="bg-brand-dark/50 border border-brand-border/60 rounded-2xl p-4 space-y-3">
                      <label className="flex items-center gap-3 cursor-pointer select-none">
                        <input 
                          type="checkbox"
                          checked={facturarVenta}
                          onChange={(e) => setFacturarVenta(e.target.checked)}
                          className="w-4 h-4 rounded border-brand-border text-brand-gold bg-brand-matte focus:ring-0 focus:ring-offset-0 cursor-pointer accent-brand-gold"
                        />
                        <div className="flex-1">
                          <p className="text-[10px] font-black uppercase text-white tracking-wider flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-brand-gold animate-pulse" />
                            ¿Desea Generar Factura CFDI?
                          </p>
                          <p className="text-[9px] text-slate-500 italic uppercase">La venta no se factura de forma automática.</p>
                        </div>
                      </label>

                      {facturarVenta && (
                        <div className="space-y-3 pt-2 border-t border-brand-border/40">
                          <div className="space-y-1 font-sans">
                            <label className="text-[9px] font-black uppercase tracking-widest text-slate-400 pl-1">Razón Social / Nombre Comercial</label>
                            <input 
                              type="text"
                              value={facturarNombre}
                              onChange={(e) => setFacturarNombre(e.target.value)}
                              placeholder="Nombre para Facturación"
                              className="w-full bg-brand-matte border border-brand-border rounded-xl px-4 py-2.5 text-xs text-white outline-none focus:border-brand-gold transition-all"
                            />
                          </div>
                          <div className="space-y-1 font-sans">
                            <label className="text-[9px] font-black uppercase tracking-widest text-slate-400 pl-1">RFC del Receptor</label>
                            <input 
                              type="text"
                              value={facturarRfc}
                              onChange={(e) => setFacturarRfc(e.target.value)}
                              placeholder="Eje: XAXX010101000, ANS120512QW1"
                              className="w-full bg-brand-matte border border-brand-border rounded-xl px-4 py-2.5 text-xs text-white outline-none focus:border-brand-gold transition-all font-mono uppercase"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex justify-between items-center text-lg font-black text-white py-2">
                        <span className="text-slate-500 uppercase text-[10px] tracking-widest italic">Total Estimado</span>
                        <span className="text-3xl tracking-tighter">${total.toLocaleString()}</span>
                    </div>

                    <button 
                        disabled={!noteForm.clienteId || noteForm.items.length === 0}
                        onClick={handleCreateNote}
                        className={`w-full py-5 rounded-2xl flex items-center justify-center gap-3 font-black uppercase text-xs tracking-widest shadow-2xl transition-all active:scale-95 ${
                            !noteForm.clienteId || noteForm.items.length === 0 
                                ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-brand-border' 
                                : 'bg-brand-red text-white shadow-brand-red/20 hover:bg-brand-red/90'
                        }`}
                    >
                        {noteForm.type === 'Pedido' ? <PackageCheck size={18} /> : <CheckCircle2 size={18} />}
                        {noteForm.type === 'Apartado' ? 'Confirmar Apartado' : noteForm.type === 'Pedido' ? 'Generar Pedido' : 'Generar Nota de Venta'}
                    </button>
                    <p className="text-[8px] text-center text-slate-600 font-black uppercase tracking-[0.2em] italic">Se registrará con folio automático y tasa de $20.50 MXN</p>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Quick Client Registration Modal (Requerimiento de registrar cliente al vuelo) */}
      <AnimatePresence>
        {isQuickClientModalOpen && (
          <div className="fixed inset-0 z-[250] flex items-center justify-center p-4 bg-black/95 backdrop-blur-md">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-brand-matte border border-brand-border w-full max-w-lg rounded-[2.5rem] overflow-hidden shadow-[0_0_100px_rgba(230,190,0,0.15)] flex flex-col"
            >
              {/* Modal Header */}
              <div className="p-8 border-b border-brand-border flex items-center justify-between bg-black/40">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-brand-gold/10 rounded-2xl text-brand-gold border border-brand-gold/20">
                    <User size={24} />
                  </div>
                  <div>
                    <h3 className="text-xl font-black italic uppercase text-white">
                      Registro de <span className="text-brand-gold">Nuevo Cliente</span>
                    </h3>
                    <p className="text-[9px] text-slate-500 font-black uppercase tracking-widest">Crear cliente al instante para esta nota</p>
                  </div>
                </div>
                <button 
                  type="button"
                  onClick={() => setIsQuickClientModalOpen(false)}
                  className="p-2 text-slate-500 hover:text-white rounded-full bg-white/5 transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Form Content */}
              <form 
                onSubmit={(e) => {
                  e.preventDefault();
                  const newCliente: Cliente = {
                    id: Math.random().toString(36).substr(2, 9),
                    nombre: quickClientForm.nombre,
                    rfc: quickClientForm.rfc.toUpperCase() || 'XAXX010101000',
                    telefono: quickClientForm.telefono,
                    direccion: quickClientForm.direccion || 'Sin dirección',
                    placa_vehiculo: quickClientForm.placa_vehiculo.toUpperCase(),
                    sucursal_registro_id: noteForm.branch,
                    created_at: new Date().toISOString(),
                    updated_at: new Date().toISOString()
                  };

                  const updatedList = [newCliente, ...clientes];
                  saveClientes(updatedList);
                  setClientes(updatedList);

                  // Link newly created client unit
                  setNoteForm({ ...noteForm, clienteId: newCliente.id });
                  setFacturarNombre(newCliente.nombre);
                  setFacturarRfc(newCliente.rfc || '');

                  addAuditLog(
                    'Vendedor / Admin',
                    'Cliente Creado POS',
                    'Cliente',
                    newCliente.id,
                    noteForm.branch,
                    `Cliente "${newCliente.nombre}" con placas ${newCliente.placa_vehiculo} registrado de manera rápida desde el creador de notas de servicio.`
                  );

                  setIsQuickClientModalOpen(false);
                }}
                className="p-8 space-y-6"
              >
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2 space-y-2 font-sans">
                    <label className="text-[10px] font-black uppercase tracking-widest text-[slate-400] pl-1">Nombre Completo / Razón Social</label>
                    <input 
                      type="text"
                      required
                      placeholder="Ej. Juan Pérez"
                      value={quickClientForm.nombre}
                      onChange={(e) => setQuickClientForm({...quickClientForm, nombre: e.target.value})}
                      className="w-full bg-brand-dark border border-brand-border rounded-xl px-4 py-3 text-xs text-white outline-none focus:border-brand-gold transition-all"
                    />
                  </div>

                  <div className="space-y-2 font-sans">
                    <label className="text-[10px] font-black uppercase tracking-widest text-[slate-400] pl-1">Placa del Vehículo</label>
                    <input 
                      type="text"
                      required
                      placeholder="ABC-1234"
                      value={quickClientForm.placa_vehiculo}
                      onChange={(e) => setQuickClientForm({...quickClientForm, placa_vehiculo: e.target.value})}
                      className="w-full bg-brand-dark border border-brand-border rounded-xl px-4 py-3 text-xs text-white outline-none focus:border-brand-gold transition-all uppercase"
                    />
                  </div>

                  <div className="space-y-2 font-sans">
                    <label className="text-[10px] font-black uppercase tracking-widest text-[slate-400] pl-1">Teléfono</label>
                    <input 
                      type="tel"
                      required
                      placeholder="5512345678"
                      value={quickClientForm.telefono}
                      onChange={(e) => setQuickClientForm({...quickClientForm, telefono: e.target.value})}
                      className="w-full bg-brand-dark border border-brand-border rounded-xl px-4 py-3 text-xs text-white outline-none focus:border-brand-gold transition-all"
                    />
                  </div>

                  <div className="space-y-2 font-sans">
                    <label className="text-[10px] font-black uppercase tracking-widest text-[slate-400] pl-1 font-mono">RFC (Opcional)</label>
                    <input 
                      type="text"
                      placeholder="XAXX010101000"
                      value={quickClientForm.rfc}
                      onChange={(e) => setQuickClientForm({...quickClientForm, rfc: e.target.value})}
                      className="w-full bg-brand-dark border border-brand-border rounded-xl px-4 py-3 text-xs text-white outline-none focus:border-brand-gold transition-all uppercase"
                    />
                  </div>

                  <div className="space-y-2 font-sans">
                    <label className="text-[10px] font-black uppercase tracking-widest text-[slate-400] pl-1">Sucursal Registro</label>
                    <div className="w-full bg-brand-dark/50 border border-brand-border/60 rounded-xl px-4 py-3 text-xs text-brand-gold font-bold">
                      {noteForm.branch.toUpperCase()}
                    </div>
                  </div>

                  <div className="col-span-2 space-y-2 font-sans">
                    <label className="text-[10px] font-black uppercase tracking-widest text-[slate-400] pl-1">Dirección (Opcional)</label>
                    <input 
                      type="text"
                      placeholder="Calle, Número, Colonia, CP..."
                      value={quickClientForm.direccion}
                      onChange={(e) => setQuickClientForm({...quickClientForm, direccion: e.target.value})}
                      className="w-full bg-brand-dark border border-brand-border rounded-xl px-4 py-3 text-xs text-white outline-none focus:border-brand-gold transition-all"
                    />
                  </div>
                </div>

                <div className="flex gap-4 pt-4 border-t border-brand-border/40 font-mono">
                  <button 
                    type="button"
                    onClick={() => setIsQuickClientModalOpen(false)}
                    className="flex-1 px-6 py-4 bg-transparent border border-brand-border hover:bg-white/5 rounded-2xl text-[10px] font-bold uppercase tracking-widest text-slate-500 transition-all"
                  >
                    Cancelar
                  </button>
                  <button 
                    type="submit"
                    className="flex-[2] px-6 py-4 bg-brand-gold hover:bg-brand-gold/90 text-black rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-brand-gold/20 active:scale-95 transition-all"
                  >
                    Guardar y Seleccionar
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Print Preview Modal */}
      <AnimatePresence>
        {isPrintModalOpen && selectedNote && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/95 backdrop-blur-3xl overflow-y-auto">
             <div className="flex flex-col gap-6 max-w-[800px] w-full">
                <div className="flex justify-end gap-3 no-print">
                    <button 
                        onClick={() => {
                            window.print();
                        }}
                        className="px-6 py-3 bg-brand-red text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-xl flex items-center gap-2 hover:bg-brand-red/90"
                    >
                        <Printer size={16} /> Imprimir / Guardar PDF
                    </button>
                    <button 
                        onClick={handleDownloadPDF}
                        disabled={isGeneratingPdf}
                        className="px-6 py-3 bg-brand-gold text-black rounded-xl text-[10px] font-black uppercase tracking-widest shadow-xl flex items-center gap-2 hover:bg-brand-gold/90 disabled:opacity-55 active:scale-95 transition-all"
                    >
                        <Download size={16} /> {isGeneratingPdf ? 'Generando PDF...' : 'Descargar PDF (Archivo)'}
                    </button>
                    <button 
                        onClick={() => setIsPrintModalOpen(false)}
                        className="px-6 py-3 bg-white/10 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-white/20 active:scale-95 transition-all"
                    >
                        Cerrar
                    </button>
                </div>

                {/* Print Template */}
                <div ref={printRef} className="bg-white text-black p-12 shadow-2xl rounded-sm print:p-8 print:shadow-none print:m-0 print:rounded-none" id="print-area">
                    {/* Header Layout based on Image */}
                    <div className="flex justify-between items-start border-b-4 border-black pb-8 mb-8">
                        <div className="space-y-4">
                            <img src="https://appdesign.appdesignproyectos.com/multillantas.png" alt="Logo" className="h-20 w-auto invert brightness-0" />
                            <div className="text-[12px] font-bold">
                                <p>MULTILLANTAS DE LA FRONTERA</p>
                                <p>Blvd. Luis Echeverría No. 1200</p>
                                <p>Tel: (899) 923-4567 | (899) 922-1133</p>
                                <p>Reynosa, Tamaulipas, México</p>
                            </div>
                        </div>
                        <div className="text-right space-y-2">
                             <div className="bg-black text-white px-6 py-2 rounded-lg font-black text-xl mb-4 italic">
                                NOTA DE {selectedNote.type.toUpperCase()}
                             </div>
                             <p className="text-xs"><span className="text-slate-400 font-bold uppercase">Folio:</span> <span className="text-xl font-black">{selectedNote.folio}</span></p>
                             <p className="text-xs"><span className="text-slate-400 font-bold uppercase">Fecha:</span> {new Date(selectedNote.createdAt).toLocaleDateString()}</p>
                             <p className="text-xs"><span className="text-slate-400 font-bold uppercase">Sucursal:</span> {selectedNote.branch}</p>
                        </div>
                    </div>

                    {/* Customer Data */}
                    <div className="grid grid-cols-2 gap-8 mb-8 bg-slate-50 p-6 rounded-xl border border-slate-200">
                        <div>
                            <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2">Datos del Cliente</h5>
                            <p className="font-black text-lg">{selectedNote.clienteNombre}</p>
                            <p className="text-xs text-slate-600 mt-1">{selectedNote.clienteTelefono || 'Sin teléfono registrado'}</p>
                        </div>
                        <div className="text-right">
                             <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2">Vehículo / Placa</h5>
                             <p className="font-black text-lg uppercase font-mono">{selectedNote.clientePlaca}</p>
                             <p className="text-[10px] text-slate-500 mt-1">Status: {selectedNote.status}</p>
                        </div>
                    </div>

                    {/* Table */}
                    <table className="w-full text-sm border-collapse mb-8">
                        <thead>
                            <tr className="bg-slate-900 text-white">
                                <th className="px-4 py-3 text-left font-black uppercase text-[10px] tracking-widest rounded-tl-lg">Descripción</th>
                                <th className="px-4 py-3 text-center font-black uppercase text-[10px] tracking-widest">Cant.</th>
                                <th className="px-4 py-3 text-right font-black uppercase text-[10px] tracking-widest">P. Unitario</th>
                                <th className="px-4 py-3 text-right font-black uppercase text-[10px] tracking-widest rounded-tr-lg">Importe</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 border-x border-b border-slate-200">
                            {selectedNote.items.map((item, idx) => (
                                <tr key={item.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50' }>
                                    <td className="px-4 py-4">
                                        <p className="font-bold">{item.description}</p>
                                        <p className="text-[10px] text-slate-400 italic">Garantía Aplicable: 1 año</p>
                                    </td>
                                    <td className="px-4 py-4 text-center font-bold">{item.quantity}</td>
                                    <td className="px-4 py-4 text-right">${item.unitPrice.toLocaleString()}</td>
                                    <td className="px-4 py-4 text-right font-bold text-lg">${item.total.toLocaleString()}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {/* Totals */}
                    <div className="flex justify-end mb-12">
                        <div className="w-[300px] space-y-3">
                            <div className="flex justify-between items-center text-xs text-slate-500">
                                <span>SUBTOTAL:</span>
                                <span className="font-bold">${selectedNote.subtotal.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between items-center text-xs text-slate-500">
                                <span>IVA (16%):</span>
                                <span className="font-bold">${selectedNote.iva.toLocaleString()}</span>
                            </div>
                            {selectedNote.anticipo && (
                                <div className="flex justify-between items-center text-xs text-brand-blue font-bold p-2 bg-brand-blue/5 rounded">
                                    <span>ANTICIPO RECIBIDO:</span>
                                    <span>- ${selectedNote.anticipo.toLocaleString()}</span>
                                </div>
                            )}
                            <div className="flex justify-between items-center pt-3 border-t-4 border-black">
                                <span className="font-black text-[12px] uppercase tracking-widest">TOTAL A PAGAR:</span>
                                <span className="font-black text-2xl">${(selectedNote.saldoRestante ?? selectedNote.total).toLocaleString()} MXN</span>
                            </div>
                        </div>
                    </div>

                    {/* Footer / Warranties */}
                    <div className="grid grid-cols-2 gap-12 pt-8 border-t border-slate-200">
                        <div className="space-y-2">
                             <h6 className="text-[10px] font-black uppercase tracking-widest border-b pb-1 mb-2">Garantías y Políticas</h6>
                             <div className="text-[9px] text-slate-600 space-y-1">
                                <p className="font-bold">• Llantas Nuevas: 1 Año contra defectos de fábrica.</p>
                                <p className="font-bold">• Llantas Seminuevas/Usadas: 15 Días de garantía por bola.</p>
                                <p>• No hay devoluciones en efectivo, únicamente cambio físico o nota a favor.</p>
                                <p>• No nos hacemos responsables por objetos olvidados dentro de su vehículo.</p>
                             </div>
                        </div>
                        <div className="flex flex-col items-center justify-end">
                            <div className="w-48 h-1 bg-black mb-1" />
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Firma de Conformidad del Cliente</p>
                        </div>
                    </div>
                </div>
             </div>
          </div>
        )}
      </AnimatePresence>

      <style>{`
        @media print {
            body * {
                visibility: hidden;
            }
            #print-area, #print-area * {
                visibility: visible;
            }
            #print-area {
                position: fixed;
                left: 0;
                top: 0;
                width: 100%;
                background: white;
                color: black;
            }
            .no-print {
                display: none !important;
            }
        }
      `}</style>
    </div>
  );
};
