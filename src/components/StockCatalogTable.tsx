import React, { useState, useMemo } from 'react';
import { 
  Search, 
  Filter, 
  Boxes, 
  Plus, 
  Upload, 
  Download, 
  RotateCcw, 
  Check, 
  AlertTriangle, 
  Table as TableIcon, 
  Grid, 
  Layers, 
  DollarSign, 
  Truck, 
  Building2, 
  ShieldCheck, 
  Sparkles,
  X,
  FileSpreadsheet,
  Calendar,
  Eye,
  ShoppingCart
} from 'lucide-react';
import { Tire, Branch, Role, WarehouseName, SystemUser } from '../types';
import { saveTires, addAuditLog, resetCatalogTires } from '../utils/persistentStorage';

interface StockCatalogTableProps {
  tires: Tire[];
  onTiresChange: (newTires: Tire[]) => void;
  userRole: Role;
  userBranch: Branch;
  currentUser: SystemUser | null;
  onAddToCart: (tire: Tire) => void;
}

export const StockCatalogTable: React.FC<StockCatalogTableProps> = ({
  tires,
  onTiresChange,
  userRole,
  userBranch,
  currentUser,
  onAddToCart
}) => {
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRim, setSelectedRim] = useState<number | 'all'>('all');
  const [selectedBrand, setSelectedBrand] = useState<string | 'all'>('all');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [apartadoFilter, setApartadoFilter] = useState<'all' | 'reserved' | 'available'>('all');
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isNewProductModalOpen, setIsNewProductModalOpen] = useState(false);
  const [pasteData, setPasteData] = useState('');
  const [importStatus, setImportStatus] = useState<string | null>(null);

  // New product form
  const [newProduct, setNewProduct] = useState({
    code: '',
    size: '',
    brand: '',
    model: '',
    rim: 14,
    width: 185,
    profile: 75,
    price1: 0,
    price2: 1720,
    priceDistributor: 1200,
    msiPrice: 1900,
    local: 'A-01',
    min: 4,
    max: 12,
    plyRating: '',
    loadSpeedIndex: '',
    isLT: false,
    tireType: 'Auto' as const,
    stockHelios: 4,
    stockSanAndres: 0,
    stockIndustrial: 0,
    stockSurPoniente: 0,
    stockBodega1: 0,
    stockBodega2: 0,
  });

  const isAdmin = userRole === 'Administrador';
  const isSupplier = userRole === 'Proveedor';
  const supplierBrand = currentUser?.supplierBrand?.toUpperCase() || '';

  // Extract unique brands & rims
  const availableBrands = useMemo(() => {
    const bSet = new Set(tires.map(t => t.brand.toUpperCase()));
    return Array.from(bSet).sort();
  }, [tires]);

  const availableRims = useMemo(() => {
    const rSet = new Set(tires.map(t => Number(t.rim)).filter(r => !isNaN(r)));
    return Array.from(rSet).sort((a: number, b: number) => a - b);
  }, [tires]);

  // Universal continuous autocompleted search filter
  const filteredTires = useMemo(() => {
    return tires.filter(t => {
      // If user is Proveedor, limit to their brand only
      if (isSupplier && supplierBrand) {
        if (!t.brand.toUpperCase().includes(supplierBrand)) return false;
      }

      // Universal text search: code, size, brand, model, local
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase().trim();
        const matchCode = (t.code || '').toLowerCase().includes(query);
        const matchSize = t.size.toLowerCase().includes(query);
        const matchBrand = t.brand.toLowerCase().includes(query);
        const matchModel = t.model.toLowerCase().includes(query);
        const matchLocal = (t.local || '').toLowerCase().includes(query);
        const matchType = (t.tireType || '').toLowerCase().includes(query);

        if (!matchCode && !matchSize && !matchBrand && !matchModel && !matchLocal && !matchType) {
          return false;
        }
      }

      // Brand filter
      if (selectedBrand !== 'all') {
        if (t.brand.toUpperCase() !== selectedBrand.toUpperCase()) return false;
      }

      // Rim filter
      if (selectedRim !== 'all') {
        if (Number(t.rim) !== Number(selectedRim)) return false;
      }

      // Type filter
      if (selectedType !== 'all') {
        if ((t.tireType || 'Auto') !== selectedType) return false;
      }

      // Apartado filter
      if (apartadoFilter === 'reserved') {
        if ((t.totalReserved || 0) <= 0) return false;
      }
      if (apartadoFilter === 'available') {
        const avail = t.availableStock ?? Math.max(0, t.stock - (t.totalReserved || 0));
        if (avail <= 0) return false;
      }

      return true;
    });
  }, [tires, searchTerm, selectedBrand, selectedRim, selectedType, apartadoFilter, isSupplier, supplierBrand]);

  // Handle Excel paste import
  const handleProcessExcelPaste = () => {
    if (!pasteData.trim()) return;

    try {
      const rows = pasteData.trim().split('\n');
      const imported: Tire[] = [];

      rows.forEach((row, idx) => {
        // Tab-separated or comma-separated
        const cols = row.includes('\t') ? row.split('\t') : row.split(',');
        if (cols.length < 4) return;

        // Try to match: RIN, CODIGO, MEDIDA, MARCA, PRECIO1, PRECIO2, HELIOS, SAN ANDRES, INDUSTRIAL, SUR PONIENTE, BODEGA 1, BODEGA 2, LOCAL, MIN, MAX
        const rim = parseInt(cols[0]?.replace(/\D/g, '') || '14', 10);
        const code = cols[1]?.trim() || `EXP-${Date.now()}-${idx}`;
        const size = cols[2]?.trim() || '185/75R14';
        const brand = (cols[3]?.trim() || 'MULTILLANTAS').toUpperCase();
        const model = cols[4]?.trim() || 'ESTÁNDAR';
        const price1 = parseFloat(cols[5]?.replace(/[^0-9.]/g, '') || '0') || 0;
        const price2 = parseFloat(cols[6]?.replace(/[^0-9.]/g, '') || '1600') || 1600;
        const sHelios = parseInt(cols[7]?.replace(/\D/g, '') || '0', 10);
        const sSanAndres = parseInt(cols[8]?.replace(/\D/g, '') || '0', 10);
        const sIndustrial = parseInt(cols[9]?.replace(/\D/g, '') || '0', 10);
        const sSurPoniente = parseInt(cols[10]?.replace(/\D/g, '') || '0', 10);
        const sB1 = parseInt(cols[11]?.replace(/\D/g, '') || '0', 10);
        const sB2 = parseInt(cols[12]?.replace(/\D/g, '') || '0', 10);
        const local = cols[13]?.trim() || 'A-01';
        const min = parseInt(cols[14]?.replace(/\D/g, '') || '4', 10);
        const max = parseInt(cols[15]?.replace(/\D/g, '') || '16', 10);

        const branchStocks: Record<Branch, number> = {
          'Helios': isNaN(sHelios) ? 0 : sHelios,
          'San Andrés': isNaN(sSanAndres) ? 0 : sSanAndres,
          'Industrial': isNaN(sIndustrial) ? 0 : sIndustrial,
          'Sur Poniente': isNaN(sSurPoniente) ? 0 : sSurPoniente
        };

        const warehouseStocks: Record<WarehouseName, number> = {
          'Bodega 1': isNaN(sB1) ? 0 : sB1,
          'Bodega 2': isNaN(sB2) ? 0 : sB2
        };

        const totalStock = Object.values(branchStocks).reduce((a, b) => a + b, 0) +
          Object.values(warehouseStocks).reduce((a, b) => a + b, 0);

        imported.push({
          id: `imp-${Date.now()}-${idx}`,
          code,
          size,
          brand,
          model,
          rim: isNaN(rim) ? 14 : rim,
          width: 185,
          profile: 70,
          price: price2,
          price1,
          price2,
          priceDistributor: price1 > 0 ? price1 : Math.round(price2 * 0.75),
          msiPrice: Math.round(price2 * 1.12),
          stock: totalStock,
          branchStocks,
          warehouseStocks,
          local,
          min,
          max,
          tireType: size.includes('11R') || size.includes('12R') ? 'Camión' : size.includes('LT') ? 'Camioneta LT' : 'Auto',
          image: 'https://scontent2.llantas.mx/images/508X636/models/Altimax_One_62c30e6d47643.jpg'
        });
      });

      if (imported.length > 0) {
        const merged = [...imported, ...tires];
        saveTires(merged);
        onTiresChange(merged);
        addAuditLog(
          currentUser?.name || 'Administrador',
          'IMPORTACIÓN_EXCEL',
          'catalogo',
          'EXCEL-MASS',
          userBranch,
          `Se importaron ${imported.length} productos desde Excel (INVENTARIO.xlsx)`
        );
        setImportStatus(`¡Se importaron ${imported.length} productos con éxito al inventario!`);
        setTimeout(() => {
          setIsImportModalOpen(false);
          setImportStatus(null);
          setPasteData('');
        }, 1800);
      }
    } catch (err) {
      setImportStatus('Error al procesar los datos de Excel. Verifique el formato.');
    }
  };

  // Export full catalog to CSV (Excel compatible)
  const handleExportCSV = () => {
    const headers = [
      'RIN',
      'CODIGO',
      'MEDIDA',
      'MARCA',
      'MODELO',
      'PRECIO 1 (CONTADO)',
      'PRECIO 2 (MOSTRADOR)',
      'PRECIO DISTRIBUIDOR',
      'MSI',
      'HELIOS',
      'SAN ANDRES',
      'INDUSTRIAL',
      'SUR PONIENTE',
      'BODEGA 1',
      'BODEGA 2',
      'TOTAL EXISTENCIA',
      'LOCAL',
      'MIN',
      'MAX',
      'TIPO'
    ];

    const rows = filteredTires.map(t => [
      t.rim,
      `"${t.code || ''}"`,
      `"${t.size}"`,
      `"${t.brand}"`,
      `"${t.model}"`,
      t.price1 || 0,
      t.price2 || t.price,
      t.priceDistributor || 0,
      t.msiPrice || 0,
      t.branchStocks?.['Helios'] ?? 0,
      t.branchStocks?.['San Andrés'] ?? 0,
      t.branchStocks?.['Industrial'] ?? 0,
      t.branchStocks?.['Sur Poniente'] ?? 0,
      t.warehouseStocks?.['Bodega 1'] ?? 0,
      t.warehouseStocks?.['Bodega 2'] ?? 0,
      t.stock,
      `"${t.local || ''}"`,
      t.min || 4,
      t.max || 16,
      `"${t.tireType || 'Auto'}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + 
      [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `INVENTARIO_MULTILLANTAS_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Create new product form submit
  const handleCreateProductSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const branchStocks: Record<Branch, number> = {
      'Helios': Number(newProduct.stockHelios) || 0,
      'San Andrés': Number(newProduct.stockSanAndres) || 0,
      'Industrial': Number(newProduct.stockIndustrial) || 0,
      'Sur Poniente': Number(newProduct.stockSurPoniente) || 0,
    };
    const warehouseStocks: Record<WarehouseName, number> = {
      'Bodega 1': Number(newProduct.stockBodega1) || 0,
      'Bodega 2': Number(newProduct.stockBodega2) || 0,
    };
    const totalStock = Object.values(branchStocks).reduce((a, b) => a + b, 0) +
      Object.values(warehouseStocks).reduce((a, b) => a + b, 0);

    const created: Tire = {
      id: `prod-${Date.now()}`,
      code: newProduct.code || `${Date.now()}`.slice(-4),
      size: newProduct.size,
      brand: newProduct.brand.toUpperCase(),
      model: newProduct.model.toUpperCase(),
      rim: Number(newProduct.rim),
      width: Number(newProduct.width),
      profile: Number(newProduct.profile),
      price: Number(newProduct.price2),
      price1: Number(newProduct.price1),
      price2: Number(newProduct.price2),
      priceDistributor: Number(newProduct.priceDistributor),
      msiPrice: Number(newProduct.msiPrice),
      stock: totalStock,
      branchStocks,
      warehouseStocks,
      local: newProduct.local || 'A-01',
      min: Number(newProduct.min) || 4,
      max: Number(newProduct.max) || 16,
      plyRating: newProduct.plyRating,
      loadSpeedIndex: newProduct.loadSpeedIndex,
      isLT: newProduct.isLT,
      tireType: newProduct.tireType,
      image: 'https://scontent2.llantas.mx/images/508X636/models/Altimax_One_62c30e6d47643.jpg'
    };

    const updated = [created, ...tires];
    saveTires(updated);
    onTiresChange(updated);
    addAuditLog(
      currentUser?.name || 'Administrador',
      'ALTA_PRODUCTO',
      'catalogo',
      created.id,
      userBranch,
      `Se dio de alta el producto ${created.code} - ${created.brand} ${created.size}`
    );
    setIsNewProductModalOpen(false);
  };

  // Restricted factory reset
  const handleRestrictedReset = () => {
    if (!isAdmin) {
      alert('Opción restringida exclusivamente a la Dirección y Administración.');
      return;
    }
    const confirmText = prompt('ADVERTENCIA CRÍTICA:\nEsta acción sobreescribe las existencias actuales con el catálogo base.\nPara autorizar, escriba: RESTABLECER');
    if (confirmText === 'RESTABLECER') {
      const fresh = resetCatalogTires();
      onTiresChange(fresh);
      addAuditLog(
        currentUser?.name || 'Administrador',
        'RESTABLECER_CATALOGO',
        'catalogo',
        'RESET-ALL',
        userBranch,
        'La administración restableció el catálogo a valores de fábrica originales.'
      );
      alert('Catálogo restablecido y registrado en la bitácora de auditoría.');
    }
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Top Header & Search Control */}
      <header className="flex flex-col xl:flex-row justify-between items-start xl:items-end gap-5 bg-[#0E1724] border border-[#1C2B3C] p-6 rounded-3xl shadow-xl">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#0091DA]/20 border border-[#0091DA]/40 flex items-center justify-center text-[#0091DA] shadow-lg shadow-[#0091DA]/20">
              <Boxes size={22} />
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl font-black italic tracking-tight uppercase text-white">
                CATÁLOGO DE <span className="text-[#0091DA]">STOCK Y EXISTENCIAS</span>
              </h2>
              <p className="text-[10px] font-mono text-slate-400 font-bold uppercase tracking-widest mt-0.5">
                {isSupplier ? `Portal B2B • Proveedor ${supplierBrand}` : `Control multicentro • Sucursal Activa: ${userBranch}`}
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 w-full xl:w-auto">
          {/* Universal Continuous Search Bar */}
          <div className="relative flex-1 sm:w-80">
            <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#0091DA]">
              <Search size={16} />
            </div>
            <input 
              type="text"
              placeholder="Buscar por código, medida, marca..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-[#070D14] border border-[#1C2B3C] rounded-xl pl-10 pr-8 py-2.5 text-xs text-white outline-none focus:border-[#0091DA] transition-all font-mono"
            />
            {searchTerm && (
              <button 
                onClick={() => setSearchTerm('')} 
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* View Mode Toggle */}
          <div className="flex bg-[#070D14] border border-[#1C2B3C] rounded-xl p-1 gap-1">
            <button
              onClick={() => setViewMode('table')}
              className={`p-2 rounded-lg text-xs transition-all cursor-pointer ${
                viewMode === 'table' ? 'bg-[#0091DA] text-white shadow-md' : 'text-slate-400 hover:text-white'
              }`}
              title="Vista de Tabla ERP (Oficial)"
            >
              <TableIcon size={16} />
            </button>
            <button
              onClick={() => setViewMode('cards')}
              className={`p-2 rounded-lg text-xs transition-all cursor-pointer ${
                viewMode === 'cards' ? 'bg-[#0091DA] text-white shadow-md' : 'text-slate-400 hover:text-white'
              }`}
              title="Vista en Tarjetas"
            >
              <Grid size={16} />
            </button>
          </div>

          {/* Export to Excel */}
          <button
            onClick={handleExportCSV}
            className="px-3.5 py-2.5 rounded-xl bg-[#070D14] border border-[#1C2B3C] hover:border-[#0091DA] text-xs font-bold text-slate-200 hover:text-white transition-all flex items-center gap-1.5 cursor-pointer shadow-md"
            title="Exportar inventario a formato Excel / CSV"
          >
            <Download size={14} className="text-[#0091DA]" />
            <span className="hidden sm:inline">Exportar Excel</span>
          </button>

          {/* Import from Excel (Admin only) */}
          {isAdmin && (
            <>
              <button
                onClick={() => setIsImportModalOpen(true)}
                className="px-3.5 py-2.5 rounded-xl bg-[#070D14] border border-[#1C2B3C] hover:border-[#0091DA] text-xs font-bold text-slate-200 hover:text-white transition-all flex items-center gap-1.5 cursor-pointer shadow-md"
                title="Pegar catálogo masivo desde INVENTARIO.xlsx"
              >
                <Upload size={14} className="text-[#0091DA]" />
                <span className="hidden sm:inline">Pegar Excel</span>
              </button>

              <button
                onClick={() => setIsNewProductModalOpen(true)}
                className="px-4 py-2.5 rounded-xl bg-[#0091DA] hover:bg-[#0091DA]/90 text-white text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-lg shadow-[#0091DA]/25 active:scale-95 cursor-pointer"
              >
                <Plus size={15} strokeWidth={3} />
                <span>Alta Producto</span>
              </button>

              <button
                onClick={handleRestrictedReset}
                className="p-2.5 rounded-xl bg-[#070D14] border border-red-500/30 text-red-400 hover:bg-red-500/10 transition-all cursor-pointer"
                title="Restablecer Catálogo (Restringido con confirmación y auditoría)"
              >
                <RotateCcw size={15} />
              </button>
            </>
          )}
        </div>
      </header>

      {/* Filter Chips Bar */}
      <div className="flex flex-wrap items-center gap-3 p-3 bg-[#0A111C] border border-[#1C2B3C] rounded-2xl text-xs">
        <div className="flex items-center gap-1.5 text-slate-400 font-mono text-[11px] pr-2 border-r border-[#1C2B3C]">
          <Filter size={13} className="text-[#0091DA]" />
          <span>Filtros:</span>
        </div>

        {/* Rin filter */}
        <select
          value={selectedRim}
          onChange={(e) => setSelectedRim(e.target.value === 'all' ? 'all' : Number(e.target.value))}
          className="bg-[#070D14] border border-[#1C2B3C] rounded-lg px-2.5 py-1 text-xs text-slate-200 outline-none focus:border-[#0091DA]"
        >
          <option value="all">Todos los Rines</option>
          {availableRims.map(r => (
            <option key={r} value={r}>Rin {r}"</option>
          ))}
        </select>

        {/* Brand filter */}
        {!isSupplier && (
          <select
            value={selectedBrand}
            onChange={(e) => setSelectedBrand(e.target.value)}
            className="bg-[#070D14] border border-[#1C2B3C] rounded-lg px-2.5 py-1 text-xs text-slate-200 outline-none focus:border-[#0091DA]"
          >
            <option value="all">Todas las Marcas</option>
            {availableBrands.map(b => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
        )}

        {/* Type filter */}
        <select
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value)}
          className="bg-[#070D14] border border-[#1C2B3C] rounded-lg px-2.5 py-1 text-xs text-slate-200 outline-none focus:border-[#0091DA]"
        >
          <option value="all">Todos los Tipos</option>
          <option value="Auto">Automóvil</option>
          <option value="Camioneta LT">Camioneta LT (Light Truck)</option>
          <option value="Camión">Camión Pesado</option>
          <option value="Flotación">Flotación</option>
          <option value="Rines">Rines</option>
        </select>

        {/* Apartado & Disponibilidad filter */}
        <select
          value={apartadoFilter}
          onChange={(e) => setApartadoFilter(e.target.value as any)}
          className="bg-[#070D14] border border-amber-500/40 rounded-lg px-2.5 py-1 text-xs text-amber-300 outline-none focus:border-amber-400 font-bold"
        >
          <option value="all">Filtro Existencia: Todos</option>
          <option value="available">🟢 Solo Disponibles para Venta / Cotizar</option>
          <option value="reserved">🟡 Con Apartados Activos (Apartadas &gt; 0)</option>
        </select>

        <div className="ml-auto flex items-center gap-3 text-[11px] font-mono text-slate-400">
          <span className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400">
            🔒 Regla de Negocio: Lo apartado no se puede cotizar/vender
          </span>
          <span>
            Mostrando: <strong className="text-white">{filteredTires.length}</strong> productos
          </span>
        </div>
      </div>

      {/* MAIN VIEW: TABLE ERP (Requested by Client) */}
      {viewMode === 'table' ? (
        <div className="bg-[#0E1724] border border-[#1C2B3C] rounded-3xl overflow-hidden shadow-2xl">
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="bg-[#0A111C] border-b border-[#1C2B3C] text-[10px] font-black uppercase tracking-wider text-slate-400 font-mono">
                <tr>
                  <th className="p-3.5 pl-5">RIN</th>
                  <th className="p-3.5">CÓDIGO</th>
                  <th className="p-3.5">MEDIDA</th>
                  <th className="p-3.5">MARCA</th>
                  <th className="p-3.5">MODELO</th>
                  {!isSupplier && (
                    <>
                      <th className="p-3.5 text-right text-slate-300">PRECIO 1</th>
                      <th className="p-3.5 text-right text-[#0091DA]">PRECIO 2</th>
                      <th className="p-3.5 text-right text-cyan-400">MSI</th>
                    </>
                  )}
                  <th className="p-3.5 text-center bg-[#070D14]/60 text-slate-200" title="Existencia en Sucursal Helios (Disp / Apartadas)">HELIOS</th>
                  <th className="p-3.5 text-center bg-[#070D14]/60 text-slate-200" title="Existencia en Sucursal San Andrés (Disp / Apartadas)">SAN ANDRÉS</th>
                  <th className="p-3.5 text-center bg-[#070D14]/60 text-slate-200" title="Existencia en Sucursal Industrial (Disp / Apartadas)">INDUSTRIAL</th>
                  <th className="p-3.5 text-center bg-[#070D14]/60 text-slate-200" title="Existencia en Sucursal Sur Poniente (Disp / Apartadas)">SUR PONIENTE</th>
                  <th className="p-3.5 text-center bg-black/40 text-amber-400">BODEGA 1</th>
                  <th className="p-3.5 text-center bg-black/40 text-amber-400">BODEGA 2</th>
                  <th className="p-3.5 text-center text-slate-200 font-bold bg-[#070D14]/80 border-l border-[#1C2B3C]" title="Total de piezas físicas existentes en piso">FÍSICO</th>
                  <th className="p-3.5 text-center text-amber-400 font-black bg-amber-500/10" title="Piezas reservadas con anticipo en apartados vigentes">APARTADAS</th>
                  <th className="p-3.5 text-center text-emerald-400 font-black bg-emerald-500/10 border-r border-[#1C2B3C]" title="Piezas 100% libres para cotizar y vender">DISPONIBLE</th>
                  <th className="p-3.5 text-center">LOCAL</th>
                  <th className="p-3.5 text-center text-red-400">MÍN</th>
                  <th className="p-3.5 text-center text-green-400">MÁX</th>
                  <th className="p-3.5 text-center pr-5">ACCIÓN</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1C2B3C] text-slate-300">
                {filteredTires.length === 0 ? (
                  <tr>
                    <td colSpan={22} className="p-10 text-center text-slate-500 font-mono">
                      No se encontraron productos con los criterios de búsqueda actuales.
                    </td>
                  </tr>
                ) : (
                  filteredTires.map((t) => {
                    const stockHelios = t.branchStocks?.['Helios'] ?? 0;
                    const resHelios = t.reservedStocks?.['Helios'] ?? 0;
                    const dispHelios = Math.max(0, stockHelios - resHelios);

                    const stockSanAndres = t.branchStocks?.['San Andrés'] ?? 0;
                    const resSanAndres = t.reservedStocks?.['San Andrés'] ?? 0;
                    const dispSanAndres = Math.max(0, stockSanAndres - resSanAndres);

                    const stockIndustrial = t.branchStocks?.['Industrial'] ?? 0;
                    const resIndustrial = t.reservedStocks?.['Industrial'] ?? 0;
                    const dispIndustrial = Math.max(0, stockIndustrial - resIndustrial);

                    const stockSurPoniente = t.branchStocks?.['Sur Poniente'] ?? 0;
                    const resSurPoniente = t.reservedStocks?.['Sur Poniente'] ?? 0;
                    const dispSurPoniente = Math.max(0, stockSurPoniente - resSurPoniente);

                    const stockB1 = t.warehouseStocks?.['Bodega 1'] ?? 0;
                    const resB1 = t.warehouseReservedStocks?.['Bodega 1'] ?? 0;
                    const dispB1 = Math.max(0, stockB1 - resB1);

                    const stockB2 = t.warehouseStocks?.['Bodega 2'] ?? 0;
                    const resB2 = t.warehouseReservedStocks?.['Bodega 2'] ?? 0;
                    const dispB2 = Math.max(0, stockB2 - resB2);

                    const totalReserved = t.totalReserved ?? (resHelios + resSanAndres + resIndustrial + resSurPoniente + resB1 + resB2);
                    const availableTotal = t.availableStock ?? Math.max(0, t.stock - totalReserved);
                    const canSellOrQuote = availableTotal > 0;
                    const isLowStock = availableTotal <= (t.min || 4);

                    return (
                      <tr 
                        key={t.id} 
                        className={`hover:bg-white/[0.03] transition-colors ${
                          availableTotal === 0 ? 'bg-red-500/[0.06]' : totalReserved > 0 ? 'bg-amber-500/[0.03]' : ''
                        }`}
                      >
                        <td className="p-3.5 pl-5 font-bold font-mono text-slate-400">
                          {t.rim}"
                        </td>
                        <td className="p-3.5 font-bold font-mono text-[#0091DA]">
                          {t.code || t.id.slice(-4)}
                        </td>
                        <td className="p-3.5 font-bold text-white flex items-center gap-1.5">
                          <span>{t.size}</span>
                          {t.isLT && (
                            <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-400 text-[8px] font-mono">
                              LT
                            </span>
                          )}
                          {t.plyRating && (
                            <span className="px-1.5 py-0.2 rounded bg-blue-500/20 text-blue-400 text-[8px] font-mono">
                              {t.plyRating}
                            </span>
                          )}
                        </td>
                        <td className="p-3.5 font-black uppercase text-slate-200">
                          {t.brand}
                        </td>
                        <td className="p-3.5 text-slate-400 truncate max-w-[160px]">
                          {t.model}
                        </td>
                        {!isSupplier && (
                          <>
                            <td className="p-3.5 text-right font-mono text-slate-300">
                              ${(t.price1 || 0).toLocaleString()}
                            </td>
                            <td className="p-3.5 text-right font-mono font-bold text-[#0091DA]">
                              ${(t.price2 || t.price).toLocaleString()}
                            </td>
                            <td className="p-3.5 text-right font-mono text-cyan-400">
                              ${(t.msiPrice || Math.round((t.price2 || t.price) * 1.12)).toLocaleString()}
                            </td>
                          </>
                        )}
                        {/* HELIOS */}
                        <td className="p-3.5 text-center font-mono text-xs">
                          <span className={`font-bold ${dispHelios === 0 ? 'text-slate-500' : 'text-slate-200'}`}>
                            {dispHelios}
                          </span>
                          {resHelios > 0 && (
                            <span className="ml-1 px-1 py-0.2 rounded bg-amber-500/20 text-amber-400 text-[9px] font-bold" title={`${stockHelios} físico, ${resHelios} apartadas`}>
                              {resHelios}ap
                            </span>
                          )}
                        </td>
                        {/* SAN ANDRÉS */}
                        <td className="p-3.5 text-center font-mono text-xs">
                          <span className={`font-bold ${dispSanAndres === 0 ? 'text-slate-500' : 'text-slate-200'}`}>
                            {dispSanAndres}
                          </span>
                          {resSanAndres > 0 && (
                            <span className="ml-1 px-1 py-0.2 rounded bg-amber-500/20 text-amber-400 text-[9px] font-bold" title={`${stockSanAndres} físico, ${resSanAndres} apartadas`}>
                              {resSanAndres}ap
                            </span>
                          )}
                        </td>
                        {/* INDUSTRIAL */}
                        <td className="p-3.5 text-center font-mono text-xs">
                          <span className={`font-bold ${dispIndustrial === 0 ? 'text-slate-500' : 'text-slate-200'}`}>
                            {dispIndustrial}
                          </span>
                          {resIndustrial > 0 && (
                            <span className="ml-1 px-1 py-0.2 rounded bg-amber-500/20 text-amber-400 text-[9px] font-bold" title={`${stockIndustrial} físico, ${resIndustrial} apartadas`}>
                              {resIndustrial}ap
                            </span>
                          )}
                        </td>
                        {/* SUR PONIENTE */}
                        <td className="p-3.5 text-center font-mono text-xs">
                          <span className={`font-bold ${dispSurPoniente === 0 ? 'text-slate-500' : 'text-slate-200'}`}>
                            {dispSurPoniente}
                          </span>
                          {resSurPoniente > 0 && (
                            <span className="ml-1 px-1 py-0.2 rounded bg-amber-500/20 text-amber-400 text-[9px] font-bold" title={`${stockSurPoniente} físico, ${resSurPoniente} apartadas`}>
                              {resSurPoniente}ap
                            </span>
                          )}
                        </td>
                        {/* BODEGA 1 */}
                        <td className="p-3.5 text-center font-mono text-amber-300 bg-black/20 text-xs">
                          <span>{dispB1}</span>
                          {resB1 > 0 && <span className="text-[9px] text-amber-500 ml-0.5">({resB1}ap)</span>}
                        </td>
                        {/* BODEGA 2 */}
                        <td className="p-3.5 text-center font-mono text-amber-300 bg-black/20 text-xs">
                          <span>{dispB2}</span>
                          {resB2 > 0 && <span className="text-[9px] text-amber-500 ml-0.5">({resB2}ap)</span>}
                        </td>
                        {/* 1. TOTAL FÍSICO */}
                        <td className="p-3.5 text-center font-mono font-bold text-slate-200 bg-[#070D14]/80 border-l border-[#1C2B3C]">
                          {t.stock}
                        </td>
                        {/* 2. APARTADAS */}
                        <td className="p-3.5 text-center font-mono bg-amber-500/5">
                          {totalReserved > 0 ? (
                            <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 font-black text-xs inline-flex items-center gap-1 shadow-sm">
                              🔒 {totalReserved}
                            </span>
                          ) : (
                            <span className="text-slate-600 font-bold">0</span>
                          )}
                        </td>
                        {/* 3. DISPONIBLES (Lo único cotizable y vendible) */}
                        <td className="p-3.5 text-center font-mono bg-emerald-500/5 border-r border-[#1C2B3C]">
                          <span className={`px-2.5 py-1 rounded-full font-black text-xs inline-block shadow-sm ${
                            availableTotal > 0 
                              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40' 
                              : 'bg-red-500/20 text-red-400 border border-red-500/40'
                          }`}>
                            {availableTotal}
                          </span>
                        </td>
                        <td className="p-3.5 text-center font-mono text-[11px] text-slate-400">
                          {t.local || 'A-01'}
                        </td>
                        <td className="p-3.5 text-center font-mono text-red-400 font-bold">
                          {t.min || 4}
                        </td>
                        <td className="p-3.5 text-center font-mono text-green-400 font-bold">
                          {t.max || 16}
                        </td>
                        <td className="p-3.5 text-center pr-5">
                          <button
                            disabled={!canSellOrQuote}
                            onClick={() => canSellOrQuote && onAddToCart(t)}
                            className={`p-1.5 rounded-lg transition-all ${
                              canSellOrQuote 
                                ? 'bg-[#0091DA]/20 hover:bg-[#0091DA] text-[#0091DA] hover:text-white cursor-pointer shadow-md' 
                                : 'bg-slate-800 text-slate-600 cursor-not-allowed opacity-40'
                            }`}
                            title={canSellOrQuote ? `Cotizar / Vender esta llanta (${availableTotal} disponibles)` : 'BLOQUEADO: No hay piezas disponibles (Todas apartadas o agotadas)'}
                          >
                            <ShoppingCart size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* CARDS VIEW WITH 3 INVENTORY NUMBERS */
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredTires.map(t => {
            const reserved = t.totalReserved || 0;
            const available = t.availableStock ?? Math.max(0, t.stock - reserved);
            const canSell = available > 0;

            return (
              <div 
                key={t.id}
                className={`bg-[#0E1724] border rounded-2xl p-4 flex flex-col justify-between transition-all shadow-lg ${
                  !canSell ? 'border-red-500/30' : reserved > 0 ? 'border-amber-500/30 hover:border-amber-500' : 'border-[#1C2B3C] hover:border-[#0091DA]/60'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-mono text-[#0091DA] font-bold">Código: {t.code || t.id.slice(-4)}</span>
                    <span className="text-[10px] font-mono bg-slate-800 px-2 py-0.5 rounded text-slate-300">Rin {t.rim}"</span>
                  </div>
                  <h4 className="text-base font-black text-white">{t.size}</h4>
                  <p className="text-xs font-bold uppercase text-slate-300">{t.brand} • {t.model}</p>
                  
                  <div className="mt-3 p-2.5 bg-[#070D14] rounded-xl text-xs space-y-1 font-mono">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Precio Mostrador:</span>
                      <strong className="text-[#0091DA]">${(t.price2 || t.price).toLocaleString()}</strong>
                    </div>
                  </div>

                  {/* 3 INVENTORY NUMBERS BADGES */}
                  <div className="mt-3 grid grid-cols-3 gap-1.5 text-center font-mono">
                    <div className="bg-[#0A111C] border border-[#1C2B3C] rounded-xl p-2">
                      <span className="text-[8px] uppercase tracking-wider text-slate-400 block font-bold">Total Físico</span>
                      <strong className="text-xs text-white">{t.stock}</strong>
                    </div>
                    <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-2">
                      <span className="text-[8px] uppercase tracking-wider text-amber-400 block font-bold">Apartadas</span>
                      <strong className="text-xs text-amber-300">{reserved}</strong>
                    </div>
                    <div className={`rounded-xl p-2 border ${canSell ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-red-500/10 border-red-500/30'}`}>
                      <span className={`text-[8px] uppercase tracking-wider block font-bold ${canSell ? 'text-emerald-400' : 'text-red-400'}`}>Disponible</span>
                      <strong className={`text-xs ${canSell ? 'text-emerald-400' : 'text-red-400'}`}>{available}</strong>
                    </div>
                  </div>
                </div>

                <button
                  disabled={!canSell}
                  onClick={() => canSell && onAddToCart(t)}
                  className={`mt-4 w-full py-2 rounded-xl text-xs font-bold uppercase flex items-center justify-center gap-2 transition-all ${
                    canSell 
                      ? 'bg-[#0091DA] hover:bg-[#0091DA]/90 text-white cursor-pointer shadow-md' 
                      : 'bg-slate-800 text-slate-600 cursor-not-allowed opacity-50'
                  }`}
                >
                  <ShoppingCart size={14} /> 
                  {canSell ? 'Agregar al Pedido' : 'Sin Existencia Libre'}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL 1: EXCEL MASS IMPORT (Page 4 requirement) */}
      {isImportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
          <div className="bg-[#0E1724] border border-[#1C2B3C] rounded-3xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden text-slate-200">
            <div className="p-6 border-b border-[#1C2B3C] flex items-center justify-between bg-[#0A111C]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#0091DA]/20 border border-[#0091DA]/40 flex items-center justify-center text-[#0091DA]">
                  <FileSpreadsheet size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-black text-white italic uppercase tracking-tight">
                    Importación Directa desde Excel <span className="text-[#0091DA] font-mono text-sm">(INVENTARIO.xlsx)</span>
                  </h3>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">
                    Copie las celdas desde su archivo de Excel y péguelas aquí para cargar los 819 productos en segundos.
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsImportModalOpen(false)}
                className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-white/5 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6 flex-1 overflow-y-auto space-y-4">
              <div className="p-3.5 bg-[#070D14] border border-[#1C2B3C] rounded-2xl text-xs space-y-1 font-mono text-slate-300">
                <p className="text-[#0091DA] font-bold">📋 Estructura de Columnas esperada desde Excel:</p>
                <p className="text-[11px] text-slate-400">
                  RIN | CODIGO | MEDIDA | MARCA | MODELO | PRECIO 1 | PRECIO 2 | HELIOS | SAN ANDRÉS | INDUSTRIAL | SUR PONIENTE | BODEGA 1 | BODEGA 2 | LOCAL | MIN | MAX
                </p>
              </div>

              {importStatus && (
                <div className="p-3 rounded-xl bg-[#0091DA]/20 border border-[#0091DA]/40 text-xs font-bold text-white">
                  {importStatus}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                  Pegue aquí el contenido copiado de su hoja de Excel (Ctrl + V):
                </label>
                <textarea
                  rows={8}
                  placeholder={`Ejemplo:\n14\t62\t185/75R14\tTORNEL\tCLASSIC CARA BLANCA\t0\t1720\t4\t0\t0\t0\t2\t0\tA-01\t2\t8\n14\t63\t185/14C\tROADWING\tRW-02\t1800\t1640\t0\t0\t2\t0\t4\t0\tB-04\t4\t12`}
                  value={pasteData}
                  onChange={(e) => setPasteData(e.target.value)}
                  className="w-full bg-[#070D14] border border-[#1C2B3C] rounded-2xl p-4 text-xs font-mono text-cyan-300 outline-none focus:border-[#0091DA] custom-scrollbar"
                />
              </div>
            </div>

            <div className="p-4 bg-[#0A111C] border-t border-[#1C2B3C] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsImportModalOpen(false)}
                className="px-5 py-2.5 bg-[#1C2B3C] text-slate-300 hover:text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleProcessExcelPaste}
                disabled={!pasteData.trim()}
                className="px-6 py-2.5 bg-[#0091DA] hover:bg-[#0091DA]/90 disabled:opacity-50 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer shadow-lg shadow-[#0091DA]/20"
              >
                Procesar e Importar al Sistema
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: FULL PRODUCT CREATION FORM (Page 4 requirement) */}
      {isNewProductModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
          <div className="bg-[#0E1724] border border-[#1C2B3C] rounded-3xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden text-slate-200">
            <div className="p-6 border-b border-[#1C2B3C] flex items-center justify-between bg-[#0A111C]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#0091DA]/20 border border-[#0091DA]/40 flex items-center justify-center text-[#0091DA]">
                  <Plus size={20} strokeWidth={3} />
                </div>
                <div>
                  <h3 className="text-lg font-black text-white italic uppercase tracking-tight">
                    Alta Técnica de Neumático / Rin
                  </h3>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">
                    Soporta automóvil, camioneta LT, capas (PR), camión y flotación
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsNewProductModalOpen(false)}
                className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-white/5 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateProductSubmit} className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-slate-400">Código *</label>
                  <input
                    type="text" required placeholder="Ej. 62"
                    value={newProduct.code}
                    onChange={(e) => setNewProduct({ ...newProduct, code: e.target.value })}
                    className="w-full bg-[#070D14] border border-[#1C2B3C] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#0091DA]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-slate-400">Medida Exacta *</label>
                  <input
                    type="text" required placeholder="Ej. 185/14C o 11R22.5"
                    value={newProduct.size}
                    onChange={(e) => setNewProduct({ ...newProduct, size: e.target.value })}
                    className="w-full bg-[#070D14] border border-[#1C2B3C] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#0091DA]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-slate-400">Marca Comercial *</label>
                  <input
                    type="text" required placeholder="Ej. TORNEL, ROADWING"
                    value={newProduct.brand}
                    onChange={(e) => setNewProduct({ ...newProduct, brand: e.target.value })}
                    className="w-full bg-[#070D14] border border-[#1C2B3C] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#0091DA]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-slate-400">Modelo / Dibujo *</label>
                  <input
                    type="text" required placeholder="Ej. CLASSIC CARA BLANCA"
                    value={newProduct.model}
                    onChange={(e) => setNewProduct({ ...newProduct, model: e.target.value })}
                    className="w-full bg-[#070D14] border border-[#1C2B3C] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#0091DA]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-slate-400">Categoría / Tipo</label>
                  <select
                    value={newProduct.tireType}
                    onChange={(e: any) => setNewProduct({ ...newProduct, tireType: e.target.value })}
                    className="w-full bg-[#070D14] border border-[#1C2B3C] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#0091DA]"
                  >
                    <option value="Auto">Auto</option>
                    <option value="Camioneta LT">Camioneta LT</option>
                    <option value="Camión">Camión</option>
                    <option value="Flotación">Flotación</option>
                    <option value="Rines">Rines</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-slate-400">Rin (Pulgadas) *</label>
                  <input
                    type="number" required placeholder="14"
                    value={newProduct.rim}
                    onChange={(e) => setNewProduct({ ...newProduct, rim: Number(e.target.value) })}
                    className="w-full bg-[#070D14] border border-[#1C2B3C] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#0091DA]"
                  />
                </div>
              </div>

              {/* Technical specs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-[#070D14] rounded-2xl border border-[#1C2B3C]">
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-slate-400">Capas (Ply Rating)</label>
                  <input
                    type="text" placeholder="Ej. 8PR, 14PR, 16PR"
                    value={newProduct.plyRating}
                    onChange={(e) => setNewProduct({ ...newProduct, plyRating: e.target.value })}
                    className="w-full bg-[#0E1724] border border-[#1C2B3C] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#0091DA]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-slate-400">Índice Carga/Velocidad</label>
                  <input
                    type="text" placeholder="Ej. 102/100R, 146/143M"
                    value={newProduct.loadSpeedIndex}
                    onChange={(e) => setNewProduct({ ...newProduct, loadSpeedIndex: e.target.value })}
                    className="w-full bg-[#0E1724] border border-[#1C2B3C] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#0091DA]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-slate-400">Ubicación Local Anaquel</label>
                  <input
                    type="text" placeholder="Ej. A-12, B-04"
                    value={newProduct.local}
                    onChange={(e) => setNewProduct({ ...newProduct, local: e.target.value })}
                    className="w-full bg-[#0E1724] border border-[#1C2B3C] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#0091DA]"
                  />
                </div>
              </div>

              {/* Prices */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-slate-400">Precio 1 (Contado)</label>
                  <input
                    type="number" placeholder="0"
                    value={newProduct.price1}
                    onChange={(e) => setNewProduct({ ...newProduct, price1: Number(e.target.value) })}
                    className="w-full bg-[#070D14] border border-[#1C2B3C] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#0091DA]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-[#0091DA]">Precio 2 (Mostrador) *</label>
                  <input
                    type="number" required placeholder="1720"
                    value={newProduct.price2}
                    onChange={(e) => setNewProduct({ ...newProduct, price2: Number(e.target.value) })}
                    className="w-full bg-[#070D14] border border-[#0091DA]/50 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#0091DA]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-slate-400">Precio Distribuidor</label>
                  <input
                    type="number" placeholder="1200"
                    value={newProduct.priceDistributor}
                    onChange={(e) => setNewProduct({ ...newProduct, priceDistributor: Number(e.target.value) })}
                    className="w-full bg-[#070D14] border border-[#1C2B3C] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#0091DA]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-slate-400">Precio MSI</label>
                  <input
                    type="number" placeholder="1900"
                    value={newProduct.msiPrice}
                    onChange={(e) => setNewProduct({ ...newProduct, msiPrice: Number(e.target.value) })}
                    className="w-full bg-[#070D14] border border-[#1C2B3C] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#0091DA]"
                  />
                </div>
              </div>

              {/* Initial stock by Branch and Bodega */}
              <div className="space-y-2 p-3 bg-[#070D14] rounded-2xl border border-[#1C2B3C]">
                <p className="text-[10px] font-black uppercase tracking-wider text-[#0091DA]">Existencias Iniciales por Ubicación:</p>
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                  <div>
                    <label className="text-[9px] text-slate-400 uppercase font-mono">Helios</label>
                    <input
                      type="number" value={newProduct.stockHelios}
                      onChange={(e) => setNewProduct({ ...newProduct, stockHelios: Number(e.target.value) })}
                      className="w-full bg-[#0E1724] border border-[#1C2B3C] rounded-lg px-2 py-1 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[9px] text-slate-400 uppercase font-mono">San Andrés</label>
                    <input
                      type="number" value={newProduct.stockSanAndres}
                      onChange={(e) => setNewProduct({ ...newProduct, stockSanAndres: Number(e.target.value) })}
                      className="w-full bg-[#0E1724] border border-[#1C2B3C] rounded-lg px-2 py-1 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[9px] text-slate-400 uppercase font-mono">Industrial</label>
                    <input
                      type="number" value={newProduct.stockIndustrial}
                      onChange={(e) => setNewProduct({ ...newProduct, stockIndustrial: Number(e.target.value) })}
                      className="w-full bg-[#0E1724] border border-[#1C2B3C] rounded-lg px-2 py-1 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[9px] text-slate-400 uppercase font-mono">Sur Poniente</label>
                    <input
                      type="number" value={newProduct.stockSurPoniente}
                      onChange={(e) => setNewProduct({ ...newProduct, stockSurPoniente: Number(e.target.value) })}
                      className="w-full bg-[#0E1724] border border-[#1C2B3C] rounded-lg px-2 py-1 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[9px] text-amber-400 uppercase font-mono">Bodega 1</label>
                    <input
                      type="number" value={newProduct.stockBodega1}
                      onChange={(e) => setNewProduct({ ...newProduct, stockBodega1: Number(e.target.value) })}
                      className="w-full bg-[#0E1724] border border-[#1C2B3C] rounded-lg px-2 py-1 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[9px] text-amber-400 uppercase font-mono">Bodega 2</label>
                    <input
                      type="number" value={newProduct.stockBodega2}
                      onChange={(e) => setNewProduct({ ...newProduct, stockBodega2: Number(e.target.value) })}
                      className="w-full bg-[#0E1724] border border-[#1C2B3C] rounded-lg px-2 py-1 text-xs text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Mín & Máx */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-red-400">Stock MÍNIMO (Alerta de Resurtido)</label>
                  <input
                    type="number" value={newProduct.min}
                    onChange={(e) => setNewProduct({ ...newProduct, min: Number(e.target.value) })}
                    className="w-full bg-[#070D14] border border-[#1C2B3C] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#0091DA]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-green-400">Stock MÁXIMO (Capacidad)</label>
                  <input
                    type="number" value={newProduct.max}
                    onChange={(e) => setNewProduct({ ...newProduct, max: Number(e.target.value) })}
                    className="w-full bg-[#070D14] border border-[#1C2B3C] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#0091DA]"
                  />
                </div>
              </div>

              <div className="p-4 bg-[#0A111C] border-t border-[#1C2B3C] flex items-center justify-end gap-3 mt-4">
                <button
                  type="button"
                  onClick={() => setIsNewProductModalOpen(false)}
                  className="px-5 py-2.5 bg-[#1C2B3C] text-slate-300 hover:text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-[#0091DA] hover:bg-[#0091DA]/90 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer shadow-lg shadow-[#0091DA]/20"
                >
                  Guardar en Catálogo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
