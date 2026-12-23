import React from 'react';

const STATUS_STYLES = {
  running: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  exited: 'bg-slate-500/15 text-slate-400 border-slate-500/30',
  stopped: 'bg-slate-500/15 text-slate-400 border-slate-500/30',
  dead: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
  paused: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  restarting: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
  created: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30',
};

const HEALTH_STYLES = {
  healthy: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  unhealthy: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
  starting: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  none: 'bg-slate-800/70 text-slate-500 border-slate-700/60',
};

export function StatusBadge({ status }) {
  const key = (status || 'unknown').toLowerCase();
  const style = STATUS_STYLES[key] || 'bg-slate-700/30 text-slate-300 border-slate-600/40';
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${style}`}>
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          key === 'running'
            ? 'bg-emerald-400 animate-pulse'
            : key === 'dead'
            ? 'bg-rose-400'
            : key === 'paused'
            ? 'bg-amber-400'
            : 'bg-slate-400'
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
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium capitalize ${style}`}>
      {key === 'none' ? 'N/A' : key}
    </span>
  );
}
