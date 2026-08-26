import React from 'react';

interface StarfieldProps {
  lowPerfMode?: boolean;
}

export const Starfield: React.FC<StarfieldProps> = () => {
  return (
    <div className="fixed inset-0 -z-10 bg-[#0d0914] overflow-hidden pointer-events-none select-none">
      {/* Refined subtle clean grid overlay */}
      <div 
        className="absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage: `
            linear-gradient(to right, rgba(255, 255, 255, 0.4) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(255, 255, 255, 0.4) 1px, transparent 1px)
          `,
          backgroundSize: '3rem 3rem'
        }}
      />
    </div>
  );
};

