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
      {/* Monochrome hexagonal shield */}
      <path
        d="M20 3L34 9.5V20.5C34 28.4 28 34.4 20 37C12 34.4 6 28.4 6 20.5V9.5L20 3Z"
        fill="#09090b"
        stroke="#ffffff"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Isometric container cube */}
      <path
        d="M20 12.2L27.2 16.2V24.2L20 28.2L12.8 24.2V16.2L20 12.2Z"
        stroke="#ffffff"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M12.8 16.2L20 20.2L27.2 16.2M20 20.2V28.2"
        stroke="#a1a1aa"
        strokeWidth="1.35"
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
      <LogoMark className={`shrink-0 ${iconSize}`} />
      <div className="min-w-0 leading-tight">
        <div className={`${titleSize} font-semibold tracking-tight text-white`}>
          Container<span className="text-zinc-400 font-normal">Guardian</span>
        </div>
        {showSubtitle && (
          <div className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-500">
            HOST &amp; DOCKER TELEMETRY
          </div>
        )}
      </div>
    </div>
  );
}
