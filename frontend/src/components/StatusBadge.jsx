import React from 'react';

const STATUS_STYLES = {
  running: 'bg-emerald-500/10 text-emerald-300 ring-emerald-500/20',
  exited: 'bg-slate-500/10 text-slate-400 ring-slate-500/20',
  stopped: 'bg-slate-500/10 text-slate-400 ring-slate-500/20',
  dead: 'bg-rose-500/10 text-rose-300 ring-rose-500/20',
  paused: 'bg-amber-500/10 text-amber-300 ring-amber-500/20',
  restarting: 'bg-sky-500/10 text-sky-300 ring-sky-500/20',
  created: 'bg-indigo-500/10 text-indigo-300 ring-indigo-500/20',
};

const HEALTH_STYLES = {
  healthy: 'bg-emerald-500/10 text-emerald-300 ring-emerald-500/20',
  unhealthy: 'bg-rose-500/10 text-rose-300 ring-rose-500/20',
  starting: 'bg-amber-500/10 text-amber-300 ring-amber-500/20',
  none: 'bg-white/[0.03] text-slate-500 ring-white/[0.08]',
};

export function StatusBadge({ status }) {
  const key = (status || 'unknown').toLowerCase();
  const style = STATUS_STYLES[key] || 'bg-slate-500/10 text-slate-300 ring-slate-500/20';
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize ring-1 ${style}`}>
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          key === 'running'
            ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]'
            : key === 'dead'
            ? 'bg-rose-400'
            : key === 'paused'
            ? 'bg-amber-400'
            : 'bg-slate-500'
        }`}
      />
      {key}
    </span>
  );
}

export function HealthBadge({ health }) {
  const key = (health || 'none').toLowerCase();
  const style = HEALTH_STYLES[key] || HEALTH_STYLES.none;
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ring-1 ${style}`}>
      {key === 'none' ? 'N/A' : key}
    </span>
  );
}
