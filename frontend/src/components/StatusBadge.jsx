import React from 'react';

const STATUS_DOTS = {
  running: 'bg-emerald-400',
  exited: 'bg-zinc-600',
  stopped: 'bg-zinc-600',
  dead: 'bg-red-500',
  paused: 'bg-zinc-400',
  restarting: 'bg-white animate-pulse',
  created: 'bg-zinc-500',
};

const HEALTH_DOTS = {
  healthy: 'bg-emerald-400',
  unhealthy: 'bg-red-500',
  starting: 'bg-zinc-300 animate-pulse',
  none: 'bg-zinc-700',
};

export function StatusBadge({ status }) {
  const key = (status || 'unknown').toLowerCase();
  const dot = STATUS_DOTS[key] || 'bg-zinc-500';
  const isRunning = key === 'running';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[11px] capitalize ${
        isRunning
          ? 'border-white/20 bg-white/[0.06] text-white'
          : 'border-white/[0.08] bg-transparent text-zinc-400'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {key}
    </span>
  );
}

export function HealthBadge({ health }) {
  const key = (health || 'none').toLowerCase();
  const dot = HEALTH_DOTS[key] || HEALTH_DOTS.none;

  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.02] px-2 py-0.5 font-mono text-[11px] capitalize text-zinc-300">
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {key === 'none' ? 'N/A' : key}
    </span>
  );
}
