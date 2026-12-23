import React from 'react';

export function StatCard({ title, value, subtitle, icon: Icon, accent = 'sky', progress = null }) {
  const accentMap = {
    sky: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
    emerald: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    amber: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    rose: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
    violet: 'text-violet-400 bg-violet-500/10 border-violet-500/20',
  };

  const barMap = {
    sky: 'bg-sky-500',
    emerald: 'bg-emerald-500',
    amber: 'bg-amber-500',
    rose: 'bg-rose-500',
    violet: 'bg-violet-500',
  };

  return (
    <div className="card p-5 transition-colors hover:border-slate-600/80">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{title}</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-100">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-slate-400">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={`rounded-lg border p-2.5 ${accentMap[accent] || accentMap.sky}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
      {progress !== null && progress !== undefined && (
        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              progress >= 90 ? 'bg-rose-500' : progress >= 75 ? 'bg-amber-500' : barMap[accent] || 'bg-sky-500'
            }`}
            style={{ width: `${Math.min(100, Math.max(0, Number(progress) || 0))}%` }}
          />
        </div>
      )}
    </div>
  );
}
