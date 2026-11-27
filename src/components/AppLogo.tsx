import React, { useState } from 'react';
import { Disc } from 'lucide-react';

interface AppLogoProps {
  className?: string;
  showSubtitle?: boolean;
}

const PRIMARY_LOGO_URL = 'https://appdesign.appdesignproyectos.com/multillantas.png';

export const AppLogo: React.FC<AppLogoProps> = ({ 
  className = 'h-10 w-auto',
  showSubtitle = false
}) => {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div className={`flex items-center gap-2.5 select-none ${className}`}>
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0091DA] to-black border border-[#0091DA]/40 flex items-center justify-center text-white shadow-lg shadow-[#0091DA]/20 shrink-0">
          <Disc className="animate-spin-slow text-[#0091DA]" size={20} strokeWidth={2.5} />
        </div>
        <div className="flex flex-col leading-none">
          <div className="flex items-center gap-1">
            <span className="font-black italic tracking-tighter text-white text-base uppercase">
              MULTILLANTAS
            </span>
            <span className="text-[10px] font-black text-black bg-[#0091DA] px-1.5 py-0.5 rounded uppercase tracking-widest font-mono">
              FRONTERA
            </span>
          </div>
          {showSubtitle && (
            <span className="text-[8px] font-bold uppercase tracking-widest text-slate-400 mt-1">
              Suc. Helios • San Andrés • Industrial • Sur Poniente
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5 select-none">
      <img
        src={PRIMARY_LOGO_URL}
        alt="Multillantas de la Frontera"
        className={`${className} object-contain`}
        onError={() => setHasError(true)}
      />
      {showSubtitle && (
        <div className="hidden sm:flex flex-col leading-tight border-l border-[#1C2B3C] pl-2.5">
          <span className="text-[10px] font-black uppercase text-white tracking-widest">
            MULTILLANTAS DE LA FRONTERA
          </span>
          <span className="text-[8px] font-bold uppercase tracking-wider text-[#0091DA]">
            Helios • San Andrés • Industrial • Sur Poniente
          </span>
        </div>
      )}
    </div>
  );
};
