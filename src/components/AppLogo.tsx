import React, { useState } from 'react';

interface AppLogoProps {
  className?: string;
  showSubtitle?: boolean;
}

export const SUPABASE_LOGO_URL = 'https://agcumxbabxybuotpblle.supabase.co/storage/v1/object/public/logos/multillantaslogo.png';
const LOCAL_LOGO_URL = '/multillantaslogo.png';
const FALLBACK_LOGO_URL = 'https://appdesign.appdesignproyectos.com/multillantas.png';

export const AppLogo: React.FC<AppLogoProps> = ({ 
  className = 'h-10 w-auto',
  showSubtitle = false
}) => {
  // Use the local transparent PNG first to blend seamlessly into dark backgrounds without white box
  const [currentSrc, setCurrentSrc] = useState<string>(LOCAL_LOGO_URL);

  const handleError = () => {
    if (currentSrc === LOCAL_LOGO_URL) {
      setCurrentSrc(SUPABASE_LOGO_URL);
    } else if (currentSrc === SUPABASE_LOGO_URL) {
      setCurrentSrc(FALLBACK_LOGO_URL);
    }
  };

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <img
        src={currentSrc}
        alt="Multillantas de la Frontera"
        className={`${className} object-contain`}
        onError={handleError}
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
