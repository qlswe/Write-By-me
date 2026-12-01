import React from 'react';

interface StarfieldProps {
  lowPerfMode?: boolean;
}

export const Starfield: React.FC<StarfieldProps> = ({ lowPerfMode }) => {
  return (
    <div
      className="fixed inset-0 -z-10 bg-[#0b0c12] overflow-hidden pointer-events-none select-none"
      aria-hidden="true"
    >
      {!lowPerfMode && (
        <>
          <div
            className="absolute -top-32 -left-32 w-[520px] h-[520px] rounded-full opacity-55"
            style={{
              background:
                'radial-gradient(circle, rgba(99, 102, 241, 0.18) 0%, rgba(99, 102, 241, 0.04) 50%, transparent 72%)',
            }}
          />
          <div
            className="absolute top-1/3 -right-40 w-[560px] h-[560px] rounded-full opacity-50"
            style={{
              background:
                'radial-gradient(circle, rgba(var(--primary-accent-rgb, 255, 77, 77), 0.14) 0%, rgba(var(--primary-accent-rgb, 255, 77, 77), 0.03) 50%, transparent 72%)',
            }}
          />
          <div
            className="absolute -bottom-40 left-1/4 w-[480px] h-[480px] rounded-full opacity-45"
            style={{
              background:
                'radial-gradient(circle, rgba(56, 189, 248, 0.12) 0%, rgba(56, 189, 248, 0.02) 50%, transparent 72%)',
            }}
          />
        </>
      )}
    </div>
  );
};
