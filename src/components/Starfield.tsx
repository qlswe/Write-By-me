import React from 'react';

interface StarfieldProps {
  lowPerfMode?: boolean;
}

export const Starfield: React.FC<StarfieldProps> = ({ lowPerfMode }) => {
  if (lowPerfMode) {
    return (
      <div className="fixed inset-0 -z-10 bg-[#0f091c] overflow-hidden pointer-events-none">
        {/* Static vibrant background for low performance mode */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(120,50,180,0.25),rgba(255,255,255,0))]" />
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-[#ff4d4d]/15 rounded-full blur-[90px]" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-[#8b5cf6]/20 rounded-full blur-[100px]" />
      </div>
    );
  }

  return (
    <div className="fixed inset-0 -z-10 bg-[#0a0614] overflow-hidden pointer-events-none select-none">
      {/* Animated deep liquid background mesh */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(120,50,180,0.3),rgba(255,255,255,0))]" />
      
      {/* Liquid Organic Floating Orbs */}
      <div className="liquid-orb liquid-orb-1" />
      <div className="liquid-orb liquid-orb-2" />
      <div className="liquid-orb liquid-orb-3" />
      <div className="liquid-orb liquid-orb-4" />
      <div className="liquid-orb liquid-orb-5" />

      {/* Subtle refractive cosmic grid overlay */}
      <div 
        className="absolute inset-0 opacity-15"
        style={{
          backgroundImage: `
            linear-gradient(to right, rgba(255, 255, 255, 0.1) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(255, 255, 255, 0.1) 1px, transparent 1px)
          `,
          backgroundSize: '4rem 4rem',
          maskImage: 'radial-gradient(ellipse 100% 100% at 50% 50%, #000 40%, transparent 100%)',
          WebkitMaskImage: 'radial-gradient(ellipse 100% 100% at 50% 50%, #000 40%, transparent 100%)'
        }}
      />
    </div>
  );
};

