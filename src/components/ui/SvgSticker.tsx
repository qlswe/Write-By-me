import React from 'react';

export interface SvgStickerItem {
  id: string;
  name: string;
  category: 'aha' | 'honkai' | 'cyber' | 'meme';
  render: (size: number) => React.ReactNode;
}

export const SVG_STICKERS: SvgStickerItem[] = [
  // 1. Aha The Elation Mask (Gilded theater mask of Joy & Chaos)
  {
    id: 'sticker_aha_mask',
    name: 'Aha Joy Mask',
    category: 'aha',
    render: (size) => (
      <svg width={size} height={size} viewBox="0 0 100 100" fill="none" className="drop-shadow-lg">
        <defs>
          <radialGradient id="ahaMaskBg" cx="50%" cy="40%" r="60%">
            <stop offset="0%" stopColor="#ff4d6d" />
            <stop offset="50%" stopColor="#9b111e" />
            <stop offset="100%" stopColor="#1a0b2e" />
          </radialGradient>
          <linearGradient id="ahaGold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffe066" />
            <stop offset="50%" stopColor="#f39c12" />
            <stop offset="100%" stopColor="#b7791f" />
          </linearGradient>
        </defs>
        {/* Halo / Aura */}
        <circle cx="50" cy="50" r="46" fill="url(#ahaMaskBg)" stroke="url(#ahaGold)" strokeWidth="2.5" />
        {/* Piercing laughing eyes */}
        <path d="M28 40c4-6 12-6 16 0" stroke="url(#ahaGold)" strokeWidth="4" strokeLinecap="round" />
        <path d="M56 40c4-6 12-6 16 0" stroke="url(#ahaGold)" strokeWidth="4" strokeLinecap="round" />
        <circle cx="36" cy="42" r="3" fill="#ffe066" />
        <circle cx="64" cy="42" r="3" fill="#ffe066" />
        {/* Cheek teardrop of joy */}
        <path d="M30 48c0 3 2 5 4 5s4-2 4-5c0-3-4-8-4-8s-4 5-4 8z" fill="#38bdf8" />
        {/* Iconic wide Aha Elation grin */}
        <path d="M25 60c8 16 42 16 50 0-8 6-42 6-50 0z" fill="url(#ahaGold)" />
        <path d="M32 64c5 7 31 7 36 0" stroke="#1a0b2e" strokeWidth="2" strokeLinecap="round" />
        {/* Crown bells / Jester prongs */}
        <path d="M20 25L35 34L25 15Z" fill="url(#ahaGold)" />
        <circle cx="20" cy="16" r="3" fill="#ffe066" />
        <path d="M80 25L65 34L75 15Z" fill="url(#ahaGold)" />
        <circle cx="80" cy="16" r="3" fill="#ffe066" />
        <path d="M50 18L44 30h12Z" fill="url(#ahaGold)" />
        <circle cx="50" cy="12" r="3.5" fill="#ffe066" />
      </svg>
    )
  },

  // 2. Stellar Jade Crystal Prism (Star Rail currency)
  {
    id: 'sticker_stellar_jade',
    name: 'Stellar Jade',
    category: 'honkai',
    render: (size) => (
      <svg width={size} height={size} viewBox="0 0 100 100" fill="none" className="drop-shadow-xl">
        <defs>
          <linearGradient id="jadeGrad1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#e0f2fe" />
            <stop offset="40%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#0369a1" />
          </linearGradient>
          <linearGradient id="jadeGrad2" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="50%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor="#b45309" />
          </linearGradient>
        </defs>
        {/* 4-Point Star Diamond Facets */}
        <polygon points="50,6 64,36 94,50 64,64 50,94 36,64 6,50 36,36" fill="url(#jadeGrad1)" stroke="#f8fafc" strokeWidth="1.5" />
        {/* Inner golden prismatic core */}
        <polygon points="50,22 58,42 78,50 58,58 50,78 42,58 22,50 42,42" fill="url(#jadeGrad2)" opacity="0.9" />
        {/* Crystalline facets */}
        <line x1="50" y1="6" x2="50" y2="94" stroke="#ffffff" strokeWidth="1" strokeOpacity="0.7" />
        <line x1="6" y1="50" x2="94" y2="50" stroke="#ffffff" strokeWidth="1" strokeOpacity="0.7" />
        <circle cx="50" cy="50" r="6" fill="#ffffff" />
      </svg>
    )
  },

  // 3. Star Rail Special Pass (Golden Hologram Ticket)
  {
    id: 'sticker_special_pass',
    name: 'Special Pass',
    category: 'honkai',
    render: (size) => (
      <svg width={size} height={size} viewBox="0 0 100 100" fill="none" className="drop-shadow-lg">
        <defs>
          <linearGradient id="ticketGold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="30%" stopColor="#f59e0b" />
            <stop offset="70%" stopColor="#b45309" />
            <stop offset="100%" stopColor="#78350f" />
          </linearGradient>
          <linearGradient id="ticketCosmic" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1e1b4b" />
            <stop offset="50%" stopColor="#431407" />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>
        </defs>
        {/* Ticket card */}
        <rect x="14" y="24" width="72" height="52" rx="8" fill="url(#ticketCosmic)" stroke="url(#ticketGold)" strokeWidth="2.5" />
        {/* Ticket notches */}
        <circle cx="14" cy="50" r="6" fill="#0c0814" />
        <circle cx="86" cy="50" r="6" fill="#0c0814" />
        {/* Cosmic star logo */}
        <path d="M50 32c1 5 5 9 10 10-5 1-9 5-10 10-1-5-5-9-10-10 5-1 9-5 10-10z" fill="url(#ticketGold)" />
        {/* Hologram barcode */}
        <line x1="30" y1="62" x2="30" y2="68" stroke="#fbbf24" strokeWidth="2" />
        <line x1="34" y1="62" x2="34" y2="68" stroke="#fbbf24" strokeWidth="1" />
        <line x1="38" y1="62" x2="38" y2="68" stroke="#fbbf24" strokeWidth="3" />
        <line x1="44" y1="62" x2="44" y2="68" stroke="#fbbf24" strokeWidth="1.5" />
        <line x1="48" y1="62" x2="48" y2="68" stroke="#fbbf24" strokeWidth="2" />
        <text x="56" y="68" fill="#fef08a" fontSize="7" fontWeight="bold" fontFamily="monospace">WARP-5★</text>
      </svg>
    )
  },

  // 4. Pom-Pom Conductor Hat (Adorable Astral Express Icon)
  {
    id: 'sticker_pompom',
    name: 'Pom-Pom Conductor',
    category: 'honkai',
    render: (size) => (
      <svg width={size} height={size} viewBox="0 0 100 100" fill="none" className="drop-shadow-lg">
        <defs>
          <linearGradient id="pompomRed" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ef4444" />
            <stop offset="100%" stopColor="#991b1b" />
          </linearGradient>
        </defs>
        {/* Fur Face */}
        <circle cx="50" cy="58" r="30" fill="#f8fafc" />
        {/* Rosy Cheeks */}
        <circle cx="34" cy="62" r="5" fill="#fca5a5" opacity="0.6" />
        <circle cx="66" cy="62" r="5" fill="#fca5a5" opacity="0.6" />
        {/* Eyes */}
        <ellipse cx="38" cy="54" rx="3.5" ry="4.5" fill="#1e293b" />
        <ellipse cx="62" cy="54" rx="3.5" ry="4.5" fill="#1e293b" />
        <circle cx="39" cy="52" r="1.2" fill="#ffffff" />
        <circle cx="63" cy="52" r="1.2" fill="#ffffff" />
        {/* Cute Nose/Mouth */}
        <polygon points="50,58 47,56 53,56" fill="#f43f5e" />
        <path d="M46 62c2 2 4 2 4 0c0 2 2 2 4 0" stroke="#1e293b" strokeWidth="1.5" strokeLinecap="round" />
        {/* Conductor Hat */}
        <ellipse cx="50" cy="38" rx="26" ry="6" fill="#1e1b4b" />
        <path d="M30 38c0-12 8-18 20-18s20 6 20 18z" fill="url(#pompomRed)" />
        <rect x="28" y="36" width="44" height="4" rx="1" fill="#fbbf24" />
        <circle cx="50" cy="30" r="3" fill="#fbbf24" />
      </svg>
    )
  },

  // 5. Silver Wolf Glitch Arcade (Hacker pixel sticker)
  {
    id: 'sticker_silverwolf_glitch',
    name: 'Silver Wolf Glitch',
    category: 'cyber',
    render: (size) => (
      <svg width={size} height={size} viewBox="0 0 100 100" fill="none" className="drop-shadow-lg">
        <defs>
          <linearGradient id="swNeon" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#a855f7" />
            <stop offset="50%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#06b6d4" />
          </linearGradient>
        </defs>
        <rect x="15" y="15" width="70" height="70" rx="14" fill="#0f0728" stroke="url(#swNeon)" strokeWidth="2.5" />
        {/* Glitch Offset Pixel Wolf */}
        <polygon points="30,35 42,20 46,38" fill="#38bdf8" opacity="0.8" />
        <polygon points="70,35 58,20 54,38" fill="#ec4899" opacity="0.8" />
        <polygon points="32,38 68,38 50,68" fill="url(#swNeon)" />
        {/* Cyber Visor */}
        <rect x="36" y="44" width="28" height="6" rx="2" fill="#06b6d4" />
        <rect x="40" y="45" width="6" height="4" fill="#ffffff" />
        <text x="24" y="80" fill="#a855f7" fontSize="7" fontWeight="bold" fontFamily="monospace">&lt;AHA_PWNED/&gt;</text>
      </svg>
    )
  },

  // 6. Trash Can Emperor (Legendary Golden Trash Can with Crown)
  {
    id: 'sticker_trash_king',
    name: 'Trash King',
    category: 'meme',
    render: (size) => (
      <svg width={size} height={size} viewBox="0 0 100 100" fill="none" className="drop-shadow-xl">
        <defs>
          <linearGradient id="trashGold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="50%" stopColor="#eab308" />
            <stop offset="100%" stopColor="#854d0e" />
          </linearGradient>
        </defs>
        {/* Trash Can Body */}
        <polygon points="26,38 32,84 68,84 74,38" fill="url(#trashGold)" stroke="#fef08a" strokeWidth="2" />
        {/* Ridges */}
        <line x1="38" y1="46" x2="42" y2="76" stroke="#713f12" strokeWidth="2" />
        <line x1="50" y1="46" x2="50" y2="76" stroke="#713f12" strokeWidth="2" />
        <line x1="62" y1="46" x2="58" y2="76" stroke="#713f12" strokeWidth="2" />
        {/* Lid */}
        <ellipse cx="50" cy="38" rx="26" ry="6" fill="#ca8a04" stroke="#fef08a" strokeWidth="1.5" />
        <rect x="46" y="28" width="8" height="6" rx="2" fill="#eab308" />
        {/* Royal Crown on Top */}
        <path d="M40 28l4-8 6 5 6-5 4 8z" fill="#facc15" stroke="#78350f" strokeWidth="1" />
        <circle cx="50" cy="20" r="1.5" fill="#ef4444" />
        {/* Sparkles */}
        <path d="M20 30c1 2 2 3 4 3-2 1-3 2-3 4-1-2-2-3-4-3 2-1 3-2 3-4z" fill="#fde047" />
        <path d="M80 60c1 2 2 3 4 3-2 1-3 2-3 4-1-2-2-3-4-3 2-1 3-2 3-4z" fill="#fde047" />
      </svg>
    )
  },

  // 7. Cyber Kitty (Matrix Hologram Cat)
  {
    id: 'sticker_cyber_cat',
    name: 'Cyber Kitty',
    category: 'cyber',
    render: (size) => (
      <svg width={size} height={size} viewBox="0 0 100 100" fill="none" className="drop-shadow-lg">
        <defs>
          <linearGradient id="catNeon" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f43f5e" />
            <stop offset="100%" stopColor="#8b5cf6" />
          </linearGradient>
        </defs>
        {/* Head */}
        <circle cx="50" cy="55" r="28" fill="#1e1333" stroke="url(#catNeon)" strokeWidth="2.5" />
        {/* Ears */}
        <polygon points="26,40 22,18 42,30" fill="url(#catNeon)" />
        <polygon points="74,40 78,18 58,30" fill="url(#catNeon)" />
        {/* Eyes */}
        <ellipse cx="38" cy="52" rx="5" ry="7" fill="#38bdf8" />
        <ellipse cx="62" cy="52" rx="5" ry="7" fill="#38bdf8" />
        <line x1="38" y1="46" x2="38" y2="58" stroke="#082f49" strokeWidth="2" />
        <line x1="62" y1="46" x2="62" y2="58" stroke="#082f49" strokeWidth="2" />
        {/* Nose & Whiskers */}
        <polygon points="50,62 47,59 53,59" fill="#f43f5e" />
        <line x1="24" y1="60" x2="14" y2="58" stroke="#8b5cf6" strokeWidth="1.5" />
        <line x1="24" y1="64" x2="14" y2="66" stroke="#8b5cf6" strokeWidth="1.5" />
        <line x1="76" y1="60" x2="86" y2="58" stroke="#8b5cf6" strokeWidth="1.5" />
        <line x1="76" y1="64" x2="86" y2="66" stroke="#8b5cf6" strokeWidth="1.5" />
      </svg>
    )
  },

  // 8. Supernova Elation (Cosmic Aha Burst)
  {
    id: 'sticker_aha_supernova',
    name: 'Supernova Aha',
    category: 'aha',
    render: (size) => (
      <svg width={size} height={size} viewBox="0 0 100 100" fill="none" className="drop-shadow-2xl">
        <defs>
          <radialGradient id="supernovaGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="30%" stopColor="#fde047" />
            <stop offset="70%" stopColor="#e11d48" />
            <stop offset="100%" stopColor="#3b0764" />
          </radialGradient>
        </defs>
        {/* Radiating Energy spikes */}
        <polygon points="50,2 54,42 98,50 54,58 50,98 46,58 2,50 46,42" fill="url(#supernovaGrad)" />
        <polygon points="50,15 53,44 85,50 53,56 50,85 47,56 15,50 47,44" fill="#ffffff" opacity="0.6" transform="rotate(45 50 50)" />
        <circle cx="50" cy="50" r="14" fill="#ffe4e6" stroke="#e11d48" strokeWidth="2" />
        <text x="44" y="55" fill="#be123c" fontSize="13" fontWeight="900">✦</text>
      </svg>
    )
  }
];

export const SvgSticker: React.FC<{
  stickerId: string;
  size?: number;
  className?: string;
}> = ({ stickerId, size = 64, className = '' }) => {
  const item = SVG_STICKERS.find(s => s.id === stickerId) || SVG_STICKERS[0];
  return (
    <div className={`inline-flex items-center justify-center select-none ${className}`}>
      {item.render(size)}
    </div>
  );
};
