import React from 'react';

/**
 * SharedLoader Component
 * Lightweight, zero-animation loader for fast rendering on lower-spec hardware.
 */
export default function SharedLoader() {
  return (
    <div className="min-h-[50vh] flex flex-col items-center justify-center p-6">
      <div className="relative bg-[var(--bg-secondary)] border border-[var(--border-primary)] p-6 rounded-2xl shadow-sm flex flex-col items-center gap-3 min-w-[240px]">
        <div className="text-center space-y-1">
          <h3 className="text-[11px] font-extrabold text-emerald-500 uppercase tracking-widest">
            Loading...
          </h3>
          <p className="text-[10px] font-medium text-[var(--text-tertiary)] opacity-60">
            Lead Sync System
          </p>
        </div>
      </div>
    </div>
  );
}
