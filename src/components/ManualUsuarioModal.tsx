import React, { useState } from 'react';
import { 
  X, 
  Printer, 
  BookOpen, 
  ShieldCheck, 
  User, 
  Wrench, 
  CreditCard, 
  FileText, 
  Car, 
  Boxes, 
  Activity, 
  Users, 
  CheckCircle2, 
  HelpCircle,
  Truck,
  Box,
  Lock
} from 'lucide-react';
import { AppLogo } from './AppLogo';

interface ManualUsuarioModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ManualUsuarioModal: React.FC<ManualUsuarioModalProps> = ({ isOpen, onClose }) => {
  const [activeSection, setActiveSection] = useState<'todo' | 'roles' | 'modulos' | 'seguridad' | 'faq'>('todo');

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-black/85 backdrop-blur-md overflow-hidden font-sans">
      {/* Container */}
      <div className="bg-[#0E1724] border border-[#1C2B3C] rounded-[2rem] w-full max-w-5xl h-[92vh] flex flex-col shadow-[0_25px_80px_rgba(0,145,218,0.12)] overflow-hidden text-slate-200">
        
        {/* Header - Screen only */}
        <div className="p-4 sm:p-6 border-b border-[#1C2B3C] bg-[#0A111C] flex flex-wrap items-center justify-between gap-4 shrink-0 print:hidden">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-[#0091DA]/15 text-[#0091DA] border border-[#0091DA]/30">
              <BookOpen size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black uppercase text-white tracking-wider">
                  Manual de Operación Interna
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-[#0091DA] text-white text-[9px] font-black uppercase font-mono">
                  Oficial 2026
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Multillantas de la Frontera • Ciudad Acuña, Coahuila
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={handlePrint}
              className="px-4 py-2.5 rounded-xl bg-[#0091DA] hover:bg-[#0091DA]/90 text-white text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 shadow-lg shadow-[#0091DA]/20 active:scale-95 cursor-pointer"
              title="Guardar o imprimir como archivo PDF"
            >
              <Printer size={16} />
              <span>Imprimir / Guardar en PDF</span>
            </button>

            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-full transition-all cursor-pointer"
            >
              <X size={22} />
            </button>
          </div>
        </div>

        {/* Navigation Tabs - Screen only */}
        <div className="flex items-center gap-1.5 px-6 py-2.5 bg-[#070D14] border-b border-[#1C2B3C] text-xs font-bold overflow-x-auto shrink-0 print:hidden">
          <button
            onClick={() => setActiveSection('todo')}
            className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
              activeSection === 'todo'
                ? 'bg-[#0091DA] text-white font-black'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            Ver Manual Completo
          </button>
          <button
            onClick={() => setActiveSection('seguridad')}
            className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
              activeSection === 'seguridad'
                ? 'bg-[#0091DA] text-white font-black'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            1. Seguridad y Acceso
          </button>
          <button
            onClick={() => setActiveSection('roles')}
            className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
              activeSection === 'roles'
                ? 'bg-[#0091DA] text-white font-black'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            2. Guía por Roles
          </button>
          <button
            onClick={() => setActiveSection('modulos')}
            className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
              activeSection === 'modulos'
                ? 'bg-[#0091DA] text-white font-black'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            3. Módulos y Logística
          </button>
          <button
            onClick={() => setActiveSection('faq')}
            className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
              activeSection === 'faq'
                ? 'bg-[#0091DA] text-white font-black'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            4. Preguntas Frecuentes
          </button>
        </div>

        {/* Printable & Scrollable Manual Content */}
        <div 
          id="manual-print-area" 
          className="flex-1 overflow-y-auto p-6 sm:p-10 space-y-8 custom-scrollbar print:p-0 print:overflow-visible print:bg-white print:text-black"
        >
          {/* Cover Header */}
          <div className="border border-[#1C2B3C] rounded-3xl p-6 sm:p-8 bg-[#070D14] print:border-black print:bg-white print:text-black">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-6 pb-6 border-b border-[#1C2B3C] print:border-black">
              <div className="flex items-center gap-4">
                <AppLogo className="h-16 w-auto" showSubtitle={false} />
                <div>
                  <h1 className="text-2xl sm:text-3xl font-black italic uppercase tracking-tight text-white print:text-black">
                    MULTILLANTAS <span className="text-[#0091DA] print:text-black">DE LA FRONTERA</span>
                  </h1>
                  <p className="text-xs font-bold text-[#0091DA] uppercase tracking-widest mt-0.5 print:text-black">
                    Manual de Procedimientos y Control de Inventarios v4.2
                  </p>
                </div>
              </div>
              <div className="text-right text-[11px] font-mono text-slate-400 print:text-black space-y-0.5">
                <p><strong className="text-white print:text-black">Sucursales:</strong> Helios • San Andrés • Industrial • Sur Poniente</p>
                <p><strong className="text-white print:text-black">Bodegas:</strong> Bodega 1 • Bodega 2</p>
                <p><strong className="text-white print:text-black">Sede:</strong> Ciudad Acuña, Coahuila</p>
              </div>
            </div>

            <div className="mt-4 pt-2 flex flex-wrap gap-4 text-xs text-slate-300 print:text-black">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 size={14} className="text-[#0091DA] print:text-black" />
                Control de inventarios multicentro en tiempo real.
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 size={14} className="text-[#0091DA] print:text-black" />
                Traspasos en dos pasos con estado "En Tránsito".
              </span>
            </div>
          </div>

          {/* SECTION 1: SEGURIDAD */}
          {(activeSection === 'todo' || activeSection === 'seguridad') && (
            <section className="space-y-4 print:break-inside-avoid">
              <div className="flex items-center gap-2.5 pb-2 border-b border-[#1C2B3C] print:border-black">
                <span className="w-7 h-7 rounded-lg bg-[#0091DA] text-white flex items-center justify-center font-black text-xs">
                  1
                </span>
                <h2 className="text-lg sm:text-xl font-black uppercase text-white print:text-black tracking-wide">
                  Seguridad y Gestión de Accesos
                </h2>
              </div>

              <div className="p-4 rounded-2xl bg-[#070D14] border border-[#1C2B3C] print:bg-white print:border-black space-y-2">
                <div className="flex items-center gap-2 text-white print:text-black font-bold text-sm">
                  <Lock size={16} className="text-[#0091DA]" />
                  <span>Política Estricta de Confidencialidad</span>
                </div>
                <p className="text-xs text-slate-300 print:text-black leading-relaxed">
                  Por norma de seguridad corporativa, las contraseñas de acceso nunca se imprimen ni se comparten en documentos públicos. Cada colaborador cuenta con un usuario personal intransferible asignado por la Dirección General.
                </p>
                <ul className="list-disc list-inside text-xs text-slate-300 print:text-black space-y-1 pl-2">
                  <li><strong>Cierre de Sesión Automático:</strong> Al cerrar la pestaña del navegador, la sesión se finaliza en el acto para proteger la caja y el inventario.</li>
                  <li><strong>Solicitud de Claves:</strong> Para altas, cambios de clave o permisos especiales, comunicarse con la Administración (Harold Anguiano o Ing. Dorian Flores).</li>
                  <li><strong>Roles Habilitados:</strong> Administrador, Vendedor de Mostrador, Técnico de Taller, Secretaria Facturista y Portal del Proveedor.</li>
                </ul>
              </div>
            </section>
          )}

          {/* SECTION 2: ROLES */}
          {(activeSection === 'todo' || activeSection === 'roles') && (
            <section className="space-y-4 print:break-inside-avoid">
              <div className="flex items-center gap-2.5 pb-2 border-b border-[#1C2B3C] print:border-black">
                <span className="w-7 h-7 rounded-lg bg-[#0091DA] text-white flex items-center justify-center font-black text-xs">
                  2
                </span>
                <h2 className="text-lg sm:text-xl font-black uppercase text-white print:text-black tracking-wide">
                  Responsabilidades Operativas por Puesto
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-[#070D14] border border-[#1C2B3C] print:bg-white print:border-black space-y-2">
                  <h3 className="text-xs font-black uppercase text-[#0091DA] print:text-black flex items-center gap-2">
                    <ShieldCheck size={16} /> Administrador
                  </h3>
                  <p className="text-xs text-slate-300 print:text-black leading-relaxed">
                    Supervisa las 4 sucursales (Helios, San Andrés, Industrial, Sur Poniente) y las 2 bodegas. Autoriza compras, traspasos mayores, auditorías y cambios de personal.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-[#070D14] border border-[#1C2B3C] print:bg-white print:border-black space-y-2">
                  <h3 className="text-xs font-black uppercase text-[#0091DA] print:text-black flex items-center gap-2">
                    <User size={16} /> Vendedor de Mostrador
                  </h3>
                  <p className="text-xs text-slate-300 print:text-black leading-relaxed">
                    Consulta existencias en tabla rápida (código, medida, marca, Precio 1, Precio 2, MSI). Puede ver piezas en camino con fecha prometida al cliente con +1 día de margen.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-[#070D14] border border-[#1C2B3C] print:bg-white print:border-black space-y-2">
                  <h3 className="text-xs font-black uppercase text-[#0091DA] print:text-black flex items-center gap-2">
                    <Wrench size={16} /> Técnico de Taller
                  </h3>
                  <p className="text-xs text-slate-300 print:text-black leading-relaxed">
                    Recepción de unidades por placa, medición de dibujo de llantas en milímetros (mm), semáforo de desgaste y checklist de 5 puntos de seguridad mecánica.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-[#070D14] border border-[#1C2B3C] print:bg-white print:border-black space-y-2">
                  <h3 className="text-xs font-black uppercase text-[#0091DA] print:text-black flex items-center gap-2">
                    <Truck size={16} /> Proveedor (Portal B2B)
                  </h3>
                  <p className="text-xs text-slate-300 print:text-black leading-relaxed">
                    Acceso restringido donde cada proveedor ve únicamente las existencias, MÍN y MÁX de su propia marca para resurtir en automático sin ver precios ni otras marcas.
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* SECTION 3: MODULOS Y LOGISTICA */}
          {(activeSection === 'todo' || activeSection === 'modulos') && (
            <section className="space-y-4 print:break-inside-avoid">
              <div className="flex items-center gap-2.5 pb-2 border-b border-[#1C2B3C] print:border-black">
                <span className="w-7 h-7 rounded-lg bg-[#0091DA] text-white flex items-center justify-center font-black text-xs">
                  3
                </span>
                <h2 className="text-lg sm:text-xl font-black uppercase text-white print:text-black tracking-wide">
                  Reglas de Control de Inventarios y Traspasos
                </h2>
              </div>

              <div className="space-y-3">
                <div className="p-4 rounded-2xl bg-[#070D14] border border-[#1C2B3C] print:bg-white print:border-black space-y-1.5">
                  <h4 className="text-xs font-black uppercase text-white print:text-black flex items-center gap-2">
                    <Truck size={15} className="text-[#0091DA]" />
                    Traspasos en dos pasos con estado "EN TRÁNSITO"
                  </h4>
                  <p className="text-xs text-slate-300 print:text-black leading-relaxed">
                    Cuando una sucursal o bodega envía mercancía a otra, el sistema genera un <strong>Folio Único</strong> y marca las piezas en estado <strong>"EN TRÁNSITO"</strong>. El stock solo se suma al inventario de la sucursal destino cuando el encargado confirma físicamente la recepción.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-[#070D14] border border-[#1C2B3C] print:bg-white print:border-black space-y-1.5">
                  <h4 className="text-xs font-black uppercase text-white print:text-black flex items-center gap-2">
                    <Boxes size={15} className="text-[#0091DA]" />
                    Alertas al caer al MÍNIMO Individual
                  </h4>
                  <p className="text-xs text-slate-300 print:text-black leading-relaxed">
                    Cada producto cuenta con sus propios parámetros de <strong>MÍN</strong> y <strong>MÁX</strong> configurados desde el catálogo de Excel. El centro de notificaciones avisa en cuanto una medida llega a su umbral mínimo específico para generar la orden de resurtido.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-[#070D14] border border-[#1C2B3C] print:bg-white print:border-black space-y-1.5">
                  <h4 className="text-xs font-black uppercase text-white print:text-black flex items-center gap-2">
                    <FileText size={15} className="text-[#0091DA]" />
                    Inventario Físico Semestral / Anual (Congelado y Match)
                  </h4>
                  <p className="text-xs text-slate-300 print:text-black leading-relaxed">
                    Permite congelar el saldo del sistema a fecha y hora corte, capturar las hojas de conteo manual y obtener de forma automática las diferencias (faltantes o sobrantes) con opción de exportación a Excel.
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* SECTION 4: FAQ */}
          {(activeSection === 'todo' || activeSection === 'faq') && (
            <section className="space-y-4 print:break-inside-avoid">
              <div className="flex items-center gap-2.5 pb-2 border-b border-[#1C2B3C] print:border-black">
                <span className="w-7 h-7 rounded-lg bg-[#0091DA] text-white flex items-center justify-center font-black text-xs">
                  4
                </span>
                <h2 className="text-lg sm:text-xl font-black uppercase text-white print:text-black tracking-wide">
                  Preguntas Frecuentes
                </h2>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="p-3.5 rounded-xl bg-[#070D14] border border-[#1C2B3C] print:bg-white print:border-black">
                  <strong className="text-white print:text-black">¿Cómo cambio de sucursal activa?</strong>
                  <p className="text-slate-300 print:text-black mt-1">
                    En la barra superior, haga clic en su nombre de usuario y seleccione Suc. Helios, San Andrés, Industrial o Sur Poniente.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-[#070D14] border border-[#1C2B3C] print:bg-white print:border-black">
                  <strong className="text-white print:text-black">¿Cómo busco una llanta rápidamente?</strong>
                  <p className="text-slate-300 print:text-black mt-1">
                    Use el buscador universal de catálogo; teclee la medida (ej. 185/14C o 11R22.5) y el sistema filtrará en vivo en todas las sucursales sin reiniciar el campo.
                  </p>
                </div>
              </div>
            </section>
          )}

          <footer className="pt-6 border-t border-[#1C2B3C] text-center text-[10px] text-slate-500 font-mono print:text-black print:border-black">
            Multillantas de la Frontera S.A. de C.V. • Ciudad Acuña, Coahuila • Manual Oficial
          </footer>
        </div>

        {/* Modal Bottom Bar */}
        <div className="p-4 border-t border-[#1C2B3C] bg-[#0A111C] flex items-center justify-between text-xs text-slate-400 shrink-0 print:hidden">
          <span className="flex items-center gap-2 font-mono text-[11px]">
            <span className="w-2 h-2 rounded-full bg-[#0091DA] animate-pulse" />
            Sistema en Línea • Multillantas v4.2
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="px-4 py-2 rounded-xl bg-[#0091DA] text-white font-black uppercase text-xs hover:bg-[#0091DA]/90 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Printer size={14} /> Imprimir / PDF
            </button>
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#1C2B3C] hover:bg-white/10 text-white font-bold transition-all cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
