import React from 'react';

/**
 * Simple static background for auth pages (no animations or heavy blurs).
 */
export default function CosmicSpaceBackground({ children, className = '' }) {
  return (
    <div className={`fixed inset-0 overflow-hidden pointer-events-none z-0 bg-gradient-to-b from-[#060812] via-[#0d1a2e] to-[#040810] ${className}`}>
      {children}
    </div>
  );
}
