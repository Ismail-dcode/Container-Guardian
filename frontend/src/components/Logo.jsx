import React from 'react';

export function LogoMark({ className = 'h-8 w-8' }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="cg-shield-grad" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#6366f1" />
        </linearGradient>
        <linearGradient id="cg-fill-grad" x1="6" y1="6" x2="34" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#6366f1" stopOpacity="0.06" />
        </linearGradient>
      </defs>
      {/* Minimal hexagonal shield */}
      <path
        d="M20 3L34 9.5V20.5C34 28.4 28 34.4 20 37C12 34.4 6 28.4 6 20.5V9.5L20 3Z"
        fill="url(#cg-fill-grad)"
        stroke="url(#cg-shield-grad)"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      {/* Isometric container cube inside shield */}
      <path
        d="M20 12.2L27.2 16.2V24.2L20 28.2L12.8 24.2V16.2L20 12.2Z"
        stroke="#e2e8f0"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M12.8 16.2L20 20.2L27.2 16.2M20 20.2V28.2"
        stroke="#38bdf8"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo({ size = 'md', showSubtitle = false }) {
  const iconSize = size === 'lg' ? 'h-12 w-12' : size === 'sm' ? 'h-7 w-7' : 'h-8 w-8';
  const titleSize = size === 'lg' ? 'text-xl' : size === 'sm' ? 'text-sm' : 'text-[15px]';

  return (
    <div className="flex items-center gap-3">
      <div className="relative flex shrink-0 items-center justify-center">
        <div className="absolute inset-0 rounded-full bg-sky-500/15 blur-lg" />
        <LogoMark className={`relative ${iconSize}`} />
      </div>
      <div className="min-w-0 leading-tight">
        <div className={`${titleSize} font-semibold tracking-tight text-slate-100`}>
          Container<span className="text-sky-400">Guardian</span>
        </div>
        {showSubtitle && (
          <div className="mt-0.5 text-[11px] font-medium tracking-wide text-slate-500">
            DOCKER &amp; HOST TELEMETRY
          </div>
        )}
      </div>
    </div>
  );
}
