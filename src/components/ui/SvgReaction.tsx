import React from 'react';

export type ReactionType = 
  | 'heart' | 'love' | '❤️'
  | 'flame' | 'fire' | '🔥'
  | 'like' | 'thumbs_up' | '👍'
  | 'laugh' | 'joy' | '😂'
  | 'shock' | 'wow' | '😮' | '😱'
  | 'rocket' | 'launch' | '🚀'
  | 'star' | 'sparkle' | '✨' | '⭐'
  | 'celebrate' | 'party' | '🎉'
  | 'crown' | 'king' | '👑'
  | 'skull' | 'dead' | '💀'
  | 'eyes' | 'look' | '👀'
  | 'pray' | 'thanks' | '🙏'
  | 'hundred' | 'top' | '💯'
  | 'think' | 'idea' | '🤔'
  | 'zap' | 'energy' | '⚡'
  | 'robot' | 'bot' | '🤖';

interface SvgReactionProps {
  type: string;
  size?: number;
  className?: string;
  animate?: boolean;
}

export const SvgReaction: React.FC<SvgReactionProps> = ({
  type,
  size = 18,
  className = '',
  animate = false
}) => {
  const norm = type.trim();

  // 1. Heart / Love
  if (norm === '❤️' || norm === 'heart' || norm === 'love') {
    return (
      <svg 
        width={size} 
        height={size} 
        viewBox="0 0 24 24" 
        fill="none" 
        className={`${className} ${animate ? 'hover:scale-110 active:scale-95' : ''} transition-transform duration-200`}
      >
        <defs>
          <linearGradient id="heartGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ff4b60" />
            <stop offset="100%" stopColor="#e02444" />
          </linearGradient>
          <filter id="heartShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="2" stdDeviation="1.5" floodColor="#e02444" floodOpacity="0.4" />
          </filter>
        </defs>
        <path 
          d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" 
          fill="url(#heartGrad)" 
          filter="url(#heartShadow)"
        />
        <path 
          d="M7.5 4.5C5.2 4.5 3.5 6.3 3.5 8.5c0 1.2.5 2.4 1.5 3.5.5-1.5 2-2.5 3.8-2.5.5 0 1 .1 1.4.3C9.4 6.7 8.5 4.5 7.5 4.5z" 
          fill="white" 
          fillOpacity="0.25" 
        />
      </svg>
    );
  }

  // 2. Flame / Fire
  if (norm === '🔥' || norm === 'fire' || norm === 'flame') {
    return (
      <svg 
        width={size} 
        height={size} 
        viewBox="0 0 24 24" 
        fill="none" 
        className={`${className} ${animate ? 'hover:scale-110 active:scale-95' : ''} transition-transform duration-200`}
      >
        <defs>
          <linearGradient id="fireOuter" x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#e63946" />
            <stop offset="50%" stopColor="#f77f00" />
            <stop offset="100%" stopColor="#fcbf49" />
          </linearGradient>
          <linearGradient id="fireInner" x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#f39c12" />
            <stop offset="100%" stopColor="#fef08a" />
          </linearGradient>
        </defs>
        {/* Outer flame */}
        <path 
          d="M12 2c-0.5 3-3 5-3 8 0 1.5.8 2.8 2 3.5-1.5-.5-2.5-1.8-2.5-3.5 0-3 2.5-5.5 3.5-8zm4.5 7c.5 1.5.5 3 0 4.5-.5-1-1.2-1.8-2-2.5.8 4-1.5 7-4.5 8.5 4 0 7.5-3 7.5-7 0-1.5-.4-2.8-1-3.5zM12 22c5 0 9-4 9-9 0-3.5-2-6-3.5-8-.3.8-.7 1.6-1.2 2.2 0-3-2.3-5.2-4.3-7.2-.5 2.5-2 4.5-4 6-2 1.5-3 3.5-3 6 0 5.5 4 10 7 10z" 
          fill="url(#fireOuter)"
        />
        {/* Inner flame core */}
        <path 
          d="M12 21c2.5 0 4.5-2 4.5-4.5 0-2-1.5-3.5-2.5-4.5-.3 1-.8 1.8-1.5 2.2-.2-1.5-1-2.7-2-3.7-.3 1.5-.5 3-.5 4.5 0 3.3 2.7 6 2 6z" 
          fill="url(#fireInner)"
        />
      </svg>
    );
  }

  // 3. Thumbs Up / Like
  if (norm === '👍' || norm === 'like' || norm === 'thumbs_up') {
    return (
      <svg 
        width={size} 
        height={size} 
        viewBox="0 0 24 24" 
        fill="none" 
        className={`${className} ${animate ? 'hover:scale-110 active:scale-95' : ''} transition-transform duration-200`}
      >
        <defs>
          <linearGradient id="likeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#2563eb" />
          </linearGradient>
        </defs>
        <path 
          d="M2 20h4V9H2v11zm20-9c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L13.17 2 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z" 
          fill="url(#likeGrad)"
        />
      </svg>
    );
  }

  // 4. Laugh / Joy
  if (norm === '😂' || norm === 'laugh' || norm === 'joy') {
    return (
      <svg 
        width={size} 
        height={size} 
        viewBox="0 0 24 24" 
        fill="none" 
        className={`${className} ${animate ? 'hover:scale-110 active:scale-95' : ''} transition-transform duration-200`}
      >
        <defs>
          <linearGradient id="joyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor="#f59e0b" />
          </linearGradient>
          <linearGradient id="tearGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#60a5fa" />
            <stop offset="100%" stopColor="#3b82f6" />
          </linearGradient>
        </defs>
        {/* Face */}
        <circle cx="12" cy="12" r="10" fill="url(#joyGrad)" />
        {/* Closed happy eyes */}
        <path d="M7 9c.7-1 2-1 2.7 0M14.3 9c.7-1 2-1 2.7 0" stroke="#78350f" strokeWidth="1.8" strokeLinecap="round" />
        {/* Big laughing mouth */}
        <path d="M7 13.5c1 3.5 9 3.5 10 0H7z" fill="#78350f" />
        <path d="M8.5 14c.8 1.8 6.2 1.8 7 0" fill="#f87171" />
        {/* Tears */}
        <path d="M4.5 11c-1 1.5-1.5 2.5-1.5 3.5 0 1.1.9 2 2 2s2-.9 2-2c0-1-.5-2-1.5-3.5h-1z" fill="url(#tearGrad)" />
        <path d="M19.5 11c-1 1.5-1.5 2.5-1.5 3.5 0 1.1.9 2 2 2s2-.9 2-2c0-1-.5-2-1.5-3.5h-1z" fill="url(#tearGrad)" />
      </svg>
    );
  }

  // 5. Shock / Wow / Scream
  if (norm === '😮' || norm === '😱' || norm === 'shock' || norm === 'wow') {
    return (
      <svg 
        width={size} 
        height={size} 
        viewBox="0 0 24 24" 
        fill="none" 
        className={`${className} ${animate ? 'hover:scale-110 active:scale-95' : ''} transition-transform duration-200`}
      >
        <defs>
          <linearGradient id="shockGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fde047" />
            <stop offset="100%" stopColor="#f59e0b" />
          </linearGradient>
        </defs>
        <circle cx="12" cy="12" r="10" fill="url(#shockGrad)" />
        <circle cx="8" cy="9.5" r="1.8" fill="#78350f" />
        <circle cx="16" cy="9.5" r="1.8" fill="#78350f" />
        <ellipse cx="12" cy="15.5" rx="2.5" ry="3.5" fill="#78350f" />
      </svg>
    );
  }

  // 6. Rocket / Launch
  if (norm === '🚀' || norm === 'rocket' || norm === 'launch') {
    return (
      <svg 
        width={size} 
        height={size} 
        viewBox="0 0 24 24" 
        fill="none" 
        className={`${className} ${animate ? 'hover:scale-110 active:scale-95' : ''} transition-transform duration-200`}
      >
        <defs>
          <linearGradient id="rocketBody" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f8fafc" />
            <stop offset="100%" stopColor="#cbd5e1" />
          </linearGradient>
          <linearGradient id="rocketWing" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#e11d48" />
            <stop offset="100%" stopColor="#be123c" />
          </linearGradient>
          <linearGradient id="rocketThrust" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#facc15" />
            <stop offset="100%" stopColor="#ea580c" />
          </linearGradient>
        </defs>
        {/* Thrust fire */}
        <path d="M5 19l2-4 3 3-5 1z" fill="url(#rocketThrust)" />
        {/* Wings */}
        <path d="M6 13l-3 4 5 1-2-5zM13 6l4-3 1 5-5-2z" fill="url(#rocketWing)" />
        {/* Body */}
        <path d="M9 15l6-6c2.5-2.5 4-5.5 5-7-1.5 1-4.5 2.5-7 5l-6 6 2 2z" fill="url(#rocketBody)" />
        {/* Porthole */}
        <circle cx="14" cy="10" r="1.5" fill="#0284c7" />
      </svg>
    );
  }

  // 7. Sparkle / Star / Jade
  if (norm === '✨' || norm === '⭐' || norm === 'star' || norm === 'sparkle' || norm === 'jade') {
    return (
      <svg 
        width={size} 
        height={size} 
        viewBox="0 0 24 24" 
        fill="none" 
        className={`${className} ${animate ? 'hover:scale-110 active:scale-95' : ''} transition-transform duration-200`}
      >
        <defs>
          <linearGradient id="starGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="50%" stopColor="#facc15" />
            <stop offset="100%" stopColor="#ca8a04" />
          </linearGradient>
        </defs>
        {/* Main 4-point Diamond Star */}
        <path 
          d="M12 2c.5 4 4 7.5 8 8-4 .5-7.5 4-8 8-.5-4-4-7.5-8-8 4-.5 7.5-4 8-8z" 
          fill="url(#starGrad)" 
        />
        {/* Small auxiliary sparkle */}
        <path 
          d="M19 16c.2 1.5 1.5 2.8 3 3-1.5.2-2.8 1.5-3 3-.2-1.5-1.5-2.8-3-3 1.5-.2 2.8-1.5 3-3z" 
          fill="#fef08a" 
        />
      </svg>
    );
  }

  // 8. Party / Celebrate / Confetti
  if (norm === '🎉' || norm === 'party' || norm === 'celebrate') {
    return (
      <svg 
        width={size} 
        height={size} 
        viewBox="0 0 24 24" 
        fill="none" 
        className={`${className} ${animate ? 'hover:scale-110 active:scale-95' : ''} transition-transform duration-200`}
      >
        <defs>
          <linearGradient id="partyPopper" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#ef4444" />
          </linearGradient>
        </defs>
        {/* Cone */}
        <path d="M3 21l8-14 6 6-14 8z" fill="url(#partyPopper)" />
        <path d="M3 21l3-1 2 2-5-1z" fill="#dc2626" />
        {/* Confetti particles */}
        <circle cx="16" cy="4" r="1.2" fill="#38bdf8" />
        <circle cx="21" cy="7" r="1.5" fill="#facc15" />
        <circle cx="19" cy="12" r="1.2" fill="#a855f7" />
        <circle cx="13" cy="3" r="1" fill="#ec4899" />
        <path d="M17 2l2 2M21 15l-2 1M11 2l1 2" stroke="#facc15" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }

  // 9. Crown / King / Champion
  if (norm === '👑' || norm === 'crown' || norm === 'king') {
    return (
      <svg 
        width={size} 
        height={size} 
        viewBox="0 0 24 24" 
        fill="none" 
        className={`${className} ${animate ? 'hover:scale-110 active:scale-95' : ''} transition-transform duration-200`}
      >
        <defs>
          <linearGradient id="crownGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fde047" />
            <stop offset="50%" stopColor="#eab308" />
            <stop offset="100%" stopColor="#ca8a04" />
          </linearGradient>
        </defs>
        <path 
          d="M3 18h18v2H3v-2zm1.5-10l3.5 5 4-7 4 7 3.5-5 1.5 8H3l1.5-8z" 
          fill="url(#crownGrad)" 
        />
        <circle cx="4.5" cy="7" r="1.2" fill="#ef4444" />
        <circle cx="12" cy="5" r="1.5" fill="#38bdf8" />
        <circle cx="19.5" cy="7" r="1.2" fill="#ef4444" />
      </svg>
    );
  }

  // 10. Skull / Cyber Dead
  if (norm === '💀' || norm === 'skull' || norm === 'dead') {
    return (
      <svg 
        width={size} 
        height={size} 
        viewBox="0 0 24 24" 
        fill="none" 
        className={`${className} ${animate ? 'hover:scale-110 active:scale-95' : ''} transition-transform duration-200`}
      >
        <path 
          d="M12 2C6.5 2 4 6 4 11c0 3.5 2 6 4 7.5V21h8v-2.5c2-1.5 4-4 4-7.5 0-5-2.5-9-8-9z" 
          fill="#e2e8f0" 
        />
        <circle cx="8.5" cy="11.5" r="2" fill="#1e1b4b" />
        <circle cx="15.5" cy="11.5" r="2" fill="#1e1b4b" />
        <path d="M12 14.5l-1 2h2l-1-2z" fill="#1e1b4b" />
        <path d="M9 19.5h1.5v2H9v-2zm2.25 0h1.5v2h-1.5v-2zm2.25 0H15v2h-1.5v-2z" fill="#64748b" />
      </svg>
    );
  }

  // 11. Eyes / Look
  if (norm === '👀' || norm === 'eyes' || norm === 'look') {
    return (
      <svg 
        width={size} 
        height={size} 
        viewBox="0 0 24 24" 
        fill="none" 
        className={`${className} ${animate ? 'hover:scale-110 active:scale-95' : ''} transition-transform duration-200`}
      >
        <circle cx="7.5" cy="12" r="5.5" fill="#f8fafc" />
        <circle cx="16.5" cy="12" r="5.5" fill="#f8fafc" />
        <circle cx="9" cy="12" r="2.5" fill="#0f172a" />
        <circle cx="18" cy="12" r="2.5" fill="#0f172a" />
        <circle cx="9.8" cy="11.2" r="0.8" fill="#ffffff" />
        <circle cx="18.8" cy="11.2" r="0.8" fill="#ffffff" />
      </svg>
    );
  }

  // 12. Pray / Thanks
  if (norm === '🙏' || norm === 'pray' || norm === 'thanks') {
    return (
      <svg 
        width={size} 
        height={size} 
        viewBox="0 0 24 24" 
        fill="none" 
        className={`${className} ${animate ? 'hover:scale-110 active:scale-95' : ''} transition-transform duration-200`}
      >
        <defs>
          <linearGradient id="prayLeft" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#0284c7" />
          </linearGradient>
          <linearGradient id="prayRight" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#60a5fa" />
            <stop offset="100%" stopColor="#2563eb" />
          </linearGradient>
        </defs>
        {/* Left hand */}
        <path d="M11 2h-1c-.5 0-1 .5-1 1v11l-2-2.5c-.4-.5-1.1-.5-1.5 0-.4.4-.4 1.1 0 1.5l3.5 4.5c.6.8 1.5 1.5 2.5 1.5h-.5V2z" fill="url(#prayLeft)" />
        {/* Right hand */}
        <path d="M13 2h1c.5 0 1 .5 1 1v11l2-2.5c.4-.5 1.1-.5 1.5 0 .4.4.4 1.1 0 1.5l-3.5 4.5c-.6.8-1.5 1.5-2.5 1.5h.5V2z" fill="url(#prayRight)" />
      </svg>
    );
  }

  // 13. 100 / Top / Hundred
  if (norm === '💯' || norm === '100' || norm === 'hundred') {
    return (
      <svg 
        width={size} 
        height={size} 
        viewBox="0 0 24 24" 
        fill="none" 
        className={`${className} ${animate ? 'hover:scale-110 active:scale-95' : ''} transition-transform duration-200`}
      >
        <defs>
          <linearGradient id="top100" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ef4444" />
            <stop offset="100%" stopColor="#b91c1c" />
          </linearGradient>
        </defs>
        <text x="0" y="16" fill="url(#top100)" fontSize="15" fontWeight="900" fontStyle="italic" letterSpacing="-1">100</text>
        <path d="M2 19h20M4 22h16" stroke="url(#top100)" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }

  // 14. Thinking / Idea
  if (norm === '🤔' || norm === 'think' || norm === 'idea') {
    return (
      <svg 
        width={size} 
        height={size} 
        viewBox="0 0 24 24" 
        fill="none" 
        className={`${className} ${animate ? 'hover:scale-110 active:scale-95' : ''} transition-transform duration-200`}
      >
        <defs>
          <linearGradient id="thinkGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fde047" />
            <stop offset="100%" stopColor="#eab308" />
          </linearGradient>
        </defs>
        <circle cx="12" cy="11" r="9" fill="url(#thinkGrad)" />
        {/* Eyebrow furrow */}
        <path d="M7 8l3-1M14 7l3 1" stroke="#78350f" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="9" cy="10" r="1.2" fill="#78350f" />
        <circle cx="15" cy="10" r="1.2" fill="#78350f" />
        {/* Puzzled mouth */}
        <path d="M10 14c1-.5 3-.5 4 0" stroke="#78350f" strokeWidth="1.5" strokeLinecap="round" />
        {/* Hand on chin */}
        <path d="M6 18c1-1 3-2 5-2h2c1 0 2 .5 2.5 1.5" stroke="#ca8a04" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }

  // 15. Zap / Lightning
  if (norm === '⚡' || norm === 'zap' || norm === 'energy') {
    return (
      <svg 
        width={size} 
        height={size} 
        viewBox="0 0 24 24" 
        fill="none" 
        className={`${className} ${animate ? 'hover:scale-110 active:scale-95' : ''} transition-transform duration-200`}
      >
        <defs>
          <linearGradient id="zapGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="100%" stopColor="#eab308" />
          </linearGradient>
        </defs>
        <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" fill="url(#zapGrad)" />
      </svg>
    );
  }

  // Fallback / default: Return custom styled vector badge
  return (
    <span className={`inline-flex items-center justify-center font-mono font-bold text-xs ${className}`}>
      {type}
    </span>
  );
};
