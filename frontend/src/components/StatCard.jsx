import React from 'react';

export function StatCard({ title, value, subtitle, icon: Icon, accent = 'sky', progress = null }) {
  const iconTone = {
    sky: 'text-sky-400 bg-sky-500/10 ring-sky-500/20',
    emerald: 'text-emerald-400 bg-emerald-500/10 ring-emerald-500/20',
    amber: 'text-amber-400 bg-amber-500/10 ring-amber-500/20',
    rose: 'text-rose-400 bg-rose-500/10 ring-rose-500/20',
    violet: 'text-indigo-400 bg-indigo-500/10 ring-indigo-500/20',
  };

  const barTone = {
    sky: 'from-sky-500 to-cyan-400',
    emerald: 'from-emerald-500 to-teal-400',
    amber: 'from-amber-500 to-yellow-400',
    rose: 'from-rose-500 to-pink-400',
    violet: 'from-indigo-500 to-violet-400',
  };

  const pct = progress !== null && progress !== undefined ? Math.min(100, Math.max(0, Number(progress) || 0)) : null;

  return (
    <div className="card-hover p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-slate-500">{title}</p>
          <p className="mt-2.5 text-[28px] font-semibold leading-none tracking-tight text-slate-50 tabular-nums">
            {value}
          </p>
          {subtitle && <p className="mt-2 truncate text-xs text-slate-400">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ${iconTone[accent] || iconTone.sky}`}>
            <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </div>
        )}
      </div>

      {pct !== null && (
        <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-white/[0.06]">
          <div
            className={`h-full rounded-full bg-gradient-to-r transition-all duration-500 ${
              pct >= 90 ? 'from-rose-500 to-orange-400' : pct >= 75 ? 'from-amber-500 to-yellow-400' : barTone[accent] || barTone.sky
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
      )}
    </div>
  );
}
