import React from 'react';

export const TitleEmblem: React.FC = () => {
  return (
    <div className="select-none">
      <svg
        viewBox="0 0 460 112"
        className="w-full max-w-[440px] h-auto"
        role="img"
        aria-label="Apir Apir: Journey to Las Islas Filipinas"
      >
        <defs>
          <linearGradient id="sunBrass" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F5D896" />
            <stop offset="55%" stopColor="#D4A853" />
            <stop offset="100%" stopColor="#9A722C" />
          </linearGradient>
        </defs>

        {/* 8-Rayed Philippine Sun & Archipelago Crest */}
        <g transform="translate(38, 44)">
          <circle cx="0" cy="0" r="24" fill="#121822" stroke="url(#sunBrass)" strokeWidth="1.75" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <polygon
              key={deg}
              points="0,-32 3.2,-20 -3.2,-20"
              fill="url(#sunBrass)"
              transform={`rotate(${deg})`}
            />
          ))}
          <circle cx="0" cy="0" r="10" fill="url(#sunBrass)" />
          <circle cx="0" cy="0" r="5" fill="#121822" />
        </g>

        {/* Main Title Wordmark */}
        <text
          x="86"
          y="50"
          fill="#F5EFE6"
          fontFamily="Cinzel, Georgia, serif"
          fontWeight="700"
          fontSize="40"
          letterSpacing="3"
        >
          APIR APIR
        </text>
        <line x1="86" y1="62" x2="430" y2="62" stroke="#D4A853" strokeOpacity="0.5" strokeWidth="1.2" />
        <text
          x="86"
          y="85"
          fill="#D4A853"
          fontFamily="Cinzel, Georgia, serif"
          fontWeight="600"
          fontSize="16"
          letterSpacing="1.8"
        >
          JOURNEY TO LAS ISLAS FILIPINAS
        </text>
      </svg>
    </div>
  );
};

export const CardArtFallback: React.FC<{ category: string; title: string }> = ({
  category,
  title,
}) => {
  return (
    <div
      className="relative w-full h-full flex flex-col items-center justify-center bg-[#10151D] text-[#D4A853] p-4 overflow-hidden"
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 44%, rgba(212, 168, 83, 0.14) 0%, rgba(16, 21, 29, 0.96) 72%)',
      }}
      aria-hidden="true"
    >
      <span className="absolute top-2.5 left-2.5 w-3 h-3 border-t border-l border-[#D4A853]/35" />
      <span className="absolute top-2.5 right-2.5 w-3 h-3 border-t border-r border-[#D4A853]/35" />
      <span className="absolute bottom-2.5 left-2.5 w-3 h-3 border-b border-l border-[#D4A853]/35" />
      <span className="absolute bottom-2.5 right-2.5 w-3 h-3 border-b border-r border-[#D4A853]/35" />

      <svg viewBox="0 0 64 64" className="w-12 h-12 mb-1.5 opacity-90">
        {category === 'chronicles' ? (
          <>
            <circle cx="32" cy="32" r="24" fill="#161D28" stroke="#D4A853" strokeWidth="1.75" />
            <circle cx="32" cy="32" r="15" fill="none" stroke="#D4A853" strokeOpacity="0.45" strokeWidth="1.25" />
            <polygon points="32,12 36,32 32,52 28,32" fill="#D4A853" />
            <circle cx="32" cy="32" r="3" fill="#F5EFE6" />
          </>
        ) : category === 'packs' ? (
          <>
            <rect x="13" y="7" width="38" height="50" rx="3" fill="#161D28" stroke="#D4A853" strokeWidth="1.75" />
            <rect x="17" y="11" width="30" height="42" rx="1.5" fill="none" stroke="#D4A853" strokeOpacity="0.35" strokeWidth="1" />
            <polygon points="32,19 41,32 32,45 23,32" fill="#D4A853" />
          </>
        ) : (
          <>
            <polygon points="32,8 52,24 44,52 20,52 12,24" fill="#161D28" stroke="#D4A853" strokeWidth="1.75" />
            <circle cx="32" cy="32" r="8" fill="none" stroke="#D4A853" strokeOpacity="0.55" strokeWidth="1.5" />
            <circle cx="32" cy="32" r="3" fill="#D4A853" />
          </>
        )}
      </svg>
      <span className="font-display text-[11px] tracking-wider uppercase text-[#B5C0CF] text-center truncate max-w-full">
        {title}
      </span>
    </div>
  );
};
