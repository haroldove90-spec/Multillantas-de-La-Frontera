import React, { useState } from 'react';
import { 
  User, 
  Lock, 
  Briefcase, 
  MapPin, 
  AlertTriangle,
  UserPlus,
  LogIn,
  ShieldCheck,
  Eye,
  EyeOff
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { SystemUser, Role, Branch } from '../types';
import { getSystemUsers, saveSystemUsers, saveLoggedUser } from '../utils/persistentStorage';
import { AppLogo } from './AppLogo';

interface LoginScreenProps {
  onLoginSuccess: (user: SystemUser) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLoginSuccess }) => {
  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');
  
  // Login States
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Registry States
  const [regName, setRegName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regRole, setRegRole] = useState<Role>('Vendedor');
  const [regBranch, setRegBranch] = useState<Branch>('Helios');
  const [regSuccess, setRegSuccess] = useState('');
  const [regError, setRegError] = useState('');

  const handleLogin = (e?: React.FormEvent, customUser?: string, customPass?: string) => {
    if (e) e.preventDefault();
    setLoginError('');

    const targetUser = (customUser !== undefined ? customUser : loginUsername).trim().toLowerCase();
    const targetPass = (customPass !== undefined ? customPass : loginPassword).trim();

    if (!targetUser || !targetPass) {
      setLoginError('Por favor ingrese su usuario y contraseña.');
      return;
    }

    const users = getSystemUsers();
    const foundUser = users.find(u => {
      if (u.username.toLowerCase() !== targetUser) return false;
      const storedPass = (u.password || '').trim();
      // Exact match
      if (storedPass === targetPass) return true;
      // Tolerant match (allows Dorian#123 or Dorian#123. interchangeably)
      if (storedPass.replace(/\.+$/, '') === targetPass.replace(/\.+$/, '')) return true;
      return false;
    });

    if (foundUser) {
      if (
        foundUser.username.toLowerCase() === 'ricardo' || 
        foundUser.username.toLowerCase() === 'ricardo_sur' ||
        foundUser.approvalStatus === 'RECHAZADO'
      ) {
        setLoginError('Acceso denegado: El usuario Ricardo (Sucursal Sur Poniente) ha sido dado de baja definitivamente del sistema.');
        return;
      }
      if (foundUser.approvalStatus === 'PENDIENTE') {
        setLoginError('Acceso pendiente: Su registro requiere aprobación por un Administrador antes de poder ingresar.');
        return;
      }
      if (foundUser.isActive === false) {
        setLoginError('Cuenta desactivada temporalmente por la administración.');
        return;
      }
      saveLoggedUser(foundUser);
      onLoginSuccess(foundUser);
    } else {
      // Check if user is ricardo even if wrong password attempted
      if (targetUser === 'ricardo' || targetUser === 'ricardo_sur') {
        setLoginError('Acceso denegado: El usuario Ricardo (Sucursal Sur Poniente) ha sido dado de baja definitivamente del sistema.');
        return;
      }
      setLoginError('Credenciales incorrectas. Verifique su usuario y contraseña.');
    }
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');
    setRegSuccess('');

    if (!regName.trim() || !regUsername.trim() || !regPassword.trim()) {
      setRegError('Todos los campos con asterisco son obligatorios.');
      return;
    }

    const cleanUsername = regUsername.trim().toLowerCase();

    // Prevent re-registering banned user Ricardo
    if (cleanUsername === 'ricardo' || cleanUsername === 'ricardo_sur') {
      setRegError('El registro para este nombre de usuario no está permitido.');
      return;
    }

    const users = getSystemUsers();
    const usernameExists = users.some(u => u.username.toLowerCase() === cleanUsername);

    if (usernameExists) {
      setRegError('El nombre de usuario ya está registrado en el sistema.');
      return;
    }

    // Requirement 6: New user registrations require Admin approval (not open access)
    const newUser: SystemUser = {
      id: 'usr-' + Math.random().toString(36).substr(2, 9),
      name: regName.trim(),
      username: cleanUsername,
      password: regPassword,
      role: regRole,
      branch: regBranch,
      isActive: false, // Closed by default
      approvalStatus: 'PENDIENTE',
      createdAt: new Date().toISOString()
    };

    const updatedUsers = [...users, newUser];
    saveSystemUsers(updatedUsers);

    setRegSuccess(`¡Solicitud enviada para "${newUser.username}"! Su cuenta ha quedado registrada como PENDIENTE y podrá ingresar una vez que el Administrador la apruebe.`);
    
    // Reset fields
    setRegName('');
    setRegUsername('');
    setRegPassword('');
    
    setTimeout(() => {
      setLoginUsername(newUser.username);
      setActiveTab('login');
      setRegSuccess('');
    }, 4000);
  };

  return (
    <div className="min-h-screen bg-[#070D14] flex flex-col justify-center items-center p-4 relative overflow-hidden font-sans selection:bg-[#0091DA] selection:text-white">
      {/* Background Subtle Corporate Lighting */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-[#0091DA]/15 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-[#0091DA]/10 rounded-full blur-[140px] pointer-events-none" />

      {/* Logo no encapsulado arriba del formulario */}
      <div className="mb-6 flex flex-col items-center select-none">
        <AppLogo className="w-72 sm:w-80 md:w-96 max-w-[85vw] h-auto drop-shadow-[0_10px_30px_rgba(0,145,218,0.2)]" />
      </div>

      {/* Main card box container */}
      <motion.div 
        initial={{ opacity: 0, y: 25 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-lg bg-[#0E1724]/90 border border-[#1C2B3C] backdrop-blur-3xl rounded-[2.5rem] shadow-[0_20px_70px_rgba(0,145,218,0.08)] overflow-hidden flex flex-col"
      >
        <div className="p-6 pb-5 border-b border-[#1C2B3C] bg-[#0A111C]/80 flex flex-col items-center text-center">
          <h2 className="text-xl md:text-2xl font-black italic uppercase text-white tracking-tight flex items-center gap-2">
            MULTILLANTAS <span className="text-[#0091DA]">DE LA FRONTERA</span>
          </h2>
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-1 flex items-center gap-2 justify-center">
            <span className="w-2 h-2 rounded-full bg-[#0091DA] animate-pulse" />
            Acceso Corporativo Seguro
          </p>
          <p className="text-[9px] font-mono text-slate-500 mt-0.5 uppercase">
            Suc. Helios • San Andrés • Industrial • Sur Poniente
          </p>
        </div>

        {/* Tab switch control */}
        <div className="flex bg-[#070D14] border-b border-[#1C2B3C] p-2 gap-2 text-xs font-mono font-black uppercase">
          <button
            type="button"
            onClick={() => { setActiveTab('login'); setLoginError(''); setRegSuccess(''); }}
            className={`flex-1 py-3 rounded-2xl flex items-center justify-center gap-2 transition-all cursor-pointer ${
              activeTab === 'login'
                ? 'bg-[#0091DA] text-white shadow-lg shadow-[#0091DA]/25 font-bold'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <LogIn size={15} /> Iniciar Sesión
          </button>
          <button
            type="button"
            onClick={() => { setActiveTab('register'); setLoginError(''); setRegSuccess(''); }}
            className={`flex-1 py-3 rounded-2xl flex items-center justify-center gap-2 transition-all cursor-pointer ${
              activeTab === 'register'
                ? 'bg-[#0091DA] text-white shadow-lg shadow-[#0091DA]/25 font-bold'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <UserPlus size={15} /> Registrar Usuario
          </button>
        </div>

        <div className="p-8 md:p-10 pt-7">
          <AnimatePresence mode="wait">
            {activeTab === 'login' ? (
              <motion.form 
                key="login"
                initial={{ opacity: 0, x: -15 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 15 }}
                transition={{ duration: 0.25 }}
                onSubmit={handleLogin}
                className="space-y-5"
              >
                {loginError && (
                  <motion.div 
                    initial={{ opacity: 0, y: -5 }} 
                    animate={{ opacity: 1, y: 0 }}
                    className="p-3.5 bg-red-500/10 border border-red-500/30 rounded-2xl flex gap-3 text-red-400"
                  >
                    <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                    <p className="text-xs font-bold leading-relaxed">{loginError}</p>
                  </motion.div>
                )}

                <div className="space-y-1.5 font-sans">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-300 pl-1">
                    Usuario
                  </label>
                  <div className="relative">
                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                      <User size={16} />
                    </div>
                    <input 
                      type="text"
                      required
                      placeholder="Ingrese su nombre de usuario"
                      value={loginUsername}
                      onChange={(e) => setLoginUsername(e.target.value)}
                      className="w-full bg-[#070D14] border border-[#1C2B3C] rounded-2xl pl-12 pr-4 py-3.5 text-xs text-white outline-none focus:border-[#0091DA] focus:ring-1 focus:ring-[#0091DA]/30 transition-all font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1.5 font-sans">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-300 pl-1">
                    Contraseña
                  </label>
                  <div className="relative">
                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                      <Lock size={16} />
                    </div>
                    <input 
                      type={showLoginPassword ? "text" : "password"}
                      required
                      placeholder="••••••••"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      className="w-full bg-[#070D14] border border-[#1C2B3C] rounded-2xl pl-12 pr-12 py-3.5 text-xs text-white outline-none focus:border-[#0091DA] focus:ring-1 focus:ring-[#0091DA]/30 transition-all font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword(!showLoginPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors cursor-pointer p-1"
                      title={showLoginPassword ? "Ocultar contraseña" : "Ver contraseña"}
                    >
                      {showLoginPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <button 
                  type="submit"
                  className="w-full bg-[#0091DA] hover:bg-[#0091DA]/90 text-white py-4 rounded-2xl font-black uppercase tracking-[0.2em] text-xs shadow-lg shadow-[#0091DA]/25 active:scale-95 transition-all flex items-center justify-center gap-2 mt-4 cursor-pointer"
                >
                  <LogIn size={15} /> Entrar al Sistema
                </button>

                <div className="pt-4 border-t border-[#1C2B3C] text-center">
                  <p className="text-[10px] text-slate-400 font-mono flex items-center justify-center gap-1.5">
                    <ShieldCheck size={13} className="text-[#0091DA]" />
                    Acceso protegido con cifrado y cierre de sesión automático por pestaña
                  </p>
                </div>
              </motion.form>
            ) : (
              <motion.form 
                key="register"
                initial={{ opacity: 0, x: -15 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 15 }}
                transition={{ duration: 0.25 }}
                onSubmit={handleRegister}
                className="space-y-4"
              >
                {regSuccess && (
                  <motion.div 
                    initial={{ opacity: 0, y: -5 }} 
                    animate={{ opacity: 1, y: 0 }}
                    className="p-3.5 bg-green-500/10 border border-green-500/30 rounded-2xl flex gap-3 text-green-400"
                  >
                    <ShieldCheck size={16} className="shrink-0 mt-0.5" />
                    <p className="text-xs font-bold leading-relaxed">{regSuccess}</p>
                  </motion.div>
                )}

                {regError && (
                  <motion.div 
                    initial={{ opacity: 0, y: -5 }} 
                    animate={{ opacity: 1, y: 0 }}
                    className="p-3.5 bg-red-500/10 border border-red-500/30 rounded-2xl flex gap-3 text-red-400"
                  >
                    <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                    <p className="text-xs font-bold leading-relaxed">{regError}</p>
                  </motion.div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5 font-sans sm:col-span-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-300 pl-1">Nombre Completo *</label>
                    <input 
                      type="text"
                      required
                      placeholder="Ej. Roberto Gómez"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      className="w-full bg-[#070D14] border border-[#1C2B3C] rounded-2xl px-4 py-3 text-xs text-white outline-none focus:border-[#0091DA] transition-all font-sans"
                    />
                  </div>

                  <div className="space-y-1.5 font-sans">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-300 pl-1">Usuario *</label>
                    <input 
                      type="text"
                      required
                      placeholder="roberto_g"
                      value={regUsername}
                      onChange={(e) => setRegUsername(e.target.value)}
                      className="w-full bg-[#070D14] border border-[#1C2B3C] rounded-2xl px-4 py-3 text-xs text-white outline-none focus:border-[#0091DA] transition-all font-mono"
                    />
                  </div>

                  <div className="space-y-1.5 font-sans">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-300 pl-1">Contraseña *</label>
                    <div className="relative">
                      <input 
                        type={showRegPassword ? "text" : "password"}
                        required
                        placeholder="Contraseña segura"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        className="w-full bg-[#070D14] border border-[#1C2B3C] rounded-2xl pl-4 pr-11 py-3 text-xs text-white outline-none focus:border-[#0091DA] transition-all font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPassword(!showRegPassword)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors cursor-pointer p-1"
                        title={showRegPassword ? "Ocultar contraseña" : "Ver contraseña"}
                      >
                        {showRegPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5 font-sans">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-300 pl-1 flex items-center gap-1.5">
                      <Briefcase size={12} className="text-[#0091DA]" /> Rol Asignado
                    </label>
                    <select 
                      value={regRole}
                      onChange={(e) => setRegRole(e.target.value as Role)}
                      className="w-full bg-[#070D14] border border-[#1C2B3C] rounded-2xl px-4 py-3 text-xs text-slate-200 outline-none focus:border-[#0091DA] transition-all cursor-pointer font-bold"
                    >
                      <option value="Vendedor">Vendedor</option>
                      <option value="Técnico">Técnico</option>
                      <option value="Secretaria Facturista">Secretaria Facturista</option>
                      <option value="Administrador">Administrador</option>
                      <option value="Proveedor">Proveedor (Portal B2B)</option>
                      <option value="Cliente">Cliente</option>
                    </select>
                  </div>

                  <div className="space-y-1.5 font-sans">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-300 pl-1 flex items-center gap-1.5">
                      <MapPin size={12} className="text-[#0091DA]" /> Sucursal Asignada
                    </label>
                    <select 
                      value={regBranch}
                      onChange={(e) => setRegBranch(e.target.value as Branch)}
                      className="w-full bg-[#070D14] border border-[#1C2B3C] rounded-2xl px-4 py-3 text-xs text-slate-200 outline-none focus:border-[#0091DA] transition-all cursor-pointer font-bold"
                    >
                      <option value="Helios">Suc. Helios</option>
                      <option value="San Andrés">Suc. San Andrés</option>
                      <option value="Industrial">Suc. Industrial</option>
                      <option value="Sur Poniente">Suc. Sur Poniente</option>
                    </select>
                  </div>
                </div>

                <button 
                  type="submit"
                  className="w-full bg-[#0091DA] hover:bg-[#0091DA]/90 text-white py-3.5 rounded-2xl font-black uppercase tracking-[0.2em] text-xs shadow-lg shadow-[#0091DA]/25 active:scale-95 transition-all flex items-center justify-center gap-2 mt-4 cursor-pointer"
                >
                  <UserPlus size={14} /> Registrar Nuevo Colaborador
                </button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </motion.div>

      {/* Footer credits */}
      <div className="mt-6 text-center text-[10px] text-slate-500 font-mono flex items-center gap-2 font-bold uppercase tracking-widest">
        <span>© 2026 Multillantas de la Frontera S.A. de C.V.</span>
        <span>•</span>
        <span>Ciudad Acuña, Coahuila</span>
      </div>
    </div>
  );
};
