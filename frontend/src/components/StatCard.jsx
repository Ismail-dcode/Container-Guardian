import React from 'react';

export function StatCard({ title, value, subtitle, icon: Icon, progress = null }) {
  const pct =
    progress !== null && progress !== undefined
      ? Math.min(100, Math.max(0, Number(progress) || 0))
      : null;

  return (
    <div data-gsap="stagger" className="card-hover p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-500">
            {title}
          </p>
          <p className="mt-2.5 text-[28px] font-semibold leading-none tracking-tight text-white tabular-nums">
            {value}
          </p>
          {subtitle && <p className="mt-2 truncate text-xs text-zinc-400">{subtitle}</p>}
        </div>
        {Icon && (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-zinc-300">
            <Icon className="h-[17px] w-[17px]" strokeWidth={1.6} />
          </div>
        )}
      </div>

      {pct !== null && (
        <div className="mt-4 h-[3px] w-full overflow-hidden rounded-full bg-white/[0.08]">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              pct >= 90 ? 'bg-red-500' : 'bg-white'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
      )}
    </div>
  );
}
