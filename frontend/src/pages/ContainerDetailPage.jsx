import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowLeft,
  Cpu,
  MemoryStick,
  Network,
  RotateCcw,
  Terminal,
} from 'lucide-react';
import { api } from '../services/api';
import { useGsapReveal } from '../hooks/useGsapReveal';
import { StatCard } from '../components/StatCard';
import { HealthBadge, StatusBadge } from '../components/StatusBadge';
import { formatBytes, formatDateTime, formatMb, formatPercent, formatTimeShort } from '../utils/format';

export default function ContainerDetailPage() {
  const { id } = useParams();
  const [hours, setHours] = useState(1);

  const detailQuery = useQuery({
    queryKey: ['container-detail', id],
    queryFn: () => api.containerDetail(id),
    refetchInterval: 5000,
  });

  const statsQuery = useQuery({
    queryKey: ['container-stats', id, hours],
    queryFn: () => api.containerStats(id, hours),
    refetchInterval: 5000,
  });

  const logsQuery = useQuery({
    queryKey: ['container-logs-preview', id],
    queryFn: () => api.containerLogs(id, { tail: 50 }),
    refetchInterval: 10000,
  });

  const scopeRef = useGsapReveal(!detailQuery.isLoading && !detailQuery.isError);

  if (detailQuery.isLoading) {
    return <div className="card h-64 animate-pulse bg-white/[0.02]" />;
  }

  if (detailQuery.isError) {
    return (
      <div className="space-y-4">
        <Link to="/containers" className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Back to containers
        </Link>
        <div className="card border-red-500/30 bg-red-500/10 p-6 text-red-200">
          <div className="flex items-center gap-2 font-medium">
            <AlertTriangle className="h-5 w-5" />
            Container not found or unavailable
          </div>
          <p className="mt-1 text-sm text-red-300/80">{detailQuery.error?.message}</p>
        </div>
      </div>
    );
  }

  const c = detailQuery.data;
  const chartData = (statsQuery.data?.history || []).map((p) => ({
    time: formatTimeShort(p.timestamp),
    cpu: p.cpu !== null && p.cpu !== undefined ? Number(p.cpu) : 0,
    memory_mb: p.memory_mb !== null && p.memory_mb !== undefined ? Number(p.memory_mb) : 0,
  }));

  return (
    <div ref={scopeRef} className="space-y-6">
      <div data-gsap="fade" className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link to="/containers" className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-white">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to containers
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-semibold tracking-tight text-white">{c.name}</h2>
            <StatusBadge status={c.status} />
            <HealthBadge health={c.health} />
          </div>
          <p className="mt-1 font-mono text-xs text-zinc-500">{c.container_id}</p>
        </div>

        <Link
          to={`/logs?container=${encodeURIComponent(c.short_id)}`}
          className="inline-flex items-center gap-2 self-start rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-black transition-colors hover:bg-zinc-200"
        >
          <Terminal className="h-4 w-4" />
          Open Full Logs
        </Link>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="CPU Usage"
          value={formatPercent(c.cpu_percent)}
          subtitle={c.status === 'running' ? 'Live container share' : 'Container not running'}
          icon={Cpu}
        />
        <StatCard
          title="Memory Usage"
          value={formatMb(c.memory_mb)}
          subtitle={c.memory_limit_mb ? `Limit: ${formatMb(c.memory_limit_mb)} (${formatPercent(c.memory_percent)})` : 'No limit data'}
          icon={MemoryStick}
          progress={c.memory_percent}
        />
        <StatCard
          title="Network I/O"
          value={formatBytes(c.network_rx_bytes)}
          subtitle={`RX / TX: ${formatBytes(c.network_tx_bytes)}`}
          icon={Network}
        />
        <StatCard
          title="Restarts"
          value={c.restart_count}
          subtitle={`Policy: ${c.restart_policy || 'no'}`}
          icon={RotateCcw}
        />
      </div>

      {/* Graphs */}
      <div className="flex items-center justify-end gap-1">
        <div className="flex rounded-lg border border-white/[0.08] bg-[#09090b] p-1">
          {[1, 6, 24, 168].map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => setHours(h)}
              className={`rounded-md px-2.5 py-1 font-mono text-xs transition-colors ${
                hours === h
                  ? 'bg-white text-black font-medium'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {h === 168 ? '7d' : `${h}h`}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div data-gsap="stagger" className="card p-5">
          <h3 className="mb-4 text-sm font-medium text-zinc-200">CPU History (%)</h3>
          <div className="h-56">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#18181b" />
                  <XAxis dataKey="time" stroke="#52525b" tick={{ fontSize: 11, fill: '#71717a' }} minTickGap={30} />
                  <YAxis stroke="#52525b" tick={{ fontSize: 11, fill: '#71717a' }} unit="%" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#000000',
                      border: '1px solid #27272a',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#ffffff',
                    }}
                  />
                  <Area type="monotone" dataKey="cpu" name="CPU %" stroke="#ffffff" fill="#ffffff" fillOpacity={0.14} isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center font-mono text-xs text-zinc-600">No metric history yet.</div>
            )}
          </div>
        </div>

        <div data-gsap="stagger" className="card p-5">
          <h3 className="mb-4 text-sm font-medium text-zinc-200">Memory History (MB)</h3>
          <div className="h-56">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#18181b" />
                  <XAxis dataKey="time" stroke="#52525b" tick={{ fontSize: 11, fill: '#71717a' }} minTickGap={30} />
                  <YAxis stroke="#52525b" tick={{ fontSize: 11, fill: '#71717a' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#000000',
                      border: '1px solid #27272a',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#ffffff',
                    }}
                  />
                  <Area type="monotone" dataKey="memory_mb" name="Memory (MB)" stroke="#d4d4d8" fill="#d4d4d8" fillOpacity={0.14} isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center font-mono text-xs text-zinc-600">No metric history yet.</div>
            )}
          </div>
        </div>
      </div>

      {/* Metadata */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div data-gsap="stagger" className="card p-5 space-y-3">
          <h3 className="text-sm font-medium text-white">Container Configuration</h3>
          <dl className="divide-y divide-white/[0.06] text-xs">
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-zinc-500">Image</dt>
              <dd className="font-mono text-zinc-200 truncate">{c.image}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-zinc-500">Created</dt>
              <dd className="text-zinc-200">{formatDateTime(c.created_at)}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-zinc-500">Started</dt>
              <dd className="text-zinc-200">{formatDateTime(c.started_at)}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-zinc-500">Logging Driver</dt>
              <dd className="font-mono text-zinc-200">{c.logging_driver || 'default'}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-zinc-500">Networks</dt>
              <dd className="font-mono text-zinc-200">{c.networks?.join(', ') || 'none'}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-zinc-500">Exit Code</dt>
              <dd className="font-mono text-zinc-200">{c.exit_code ?? 'N/A'}</dd>
            </div>
          </dl>
        </div>

        <div data-gsap="stagger" className="card p-5 space-y-3">
          <h3 className="text-sm font-medium text-white">Ports &amp; Mounts</h3>
          <div className="text-xs">
            <p className="mb-1.5 text-zinc-500">Published Ports</p>
            {c.ports?.length ? (
              <div className="flex flex-wrap gap-1.5">
                {c.ports.map((p, idx) => (
                  <span key={idx} className="rounded border border-white/[0.08] bg-black px-2 py-1 font-mono text-zinc-200">{p}</span>
                ))}
              </div>
            ) : (
              <p className="text-zinc-600">No ports published</p>
            )}
          </div>
          <div className="pt-2 text-xs">
            <p className="mb-1.5 text-zinc-500">Mounts</p>
            {c.mounts?.length ? (
              <ul className="space-y-1 max-h-40 overflow-y-auto">
                {c.mounts.map((m, idx) => (
                  <li key={idx} className="rounded border border-white/[0.06] bg-black px-2 py-1 font-mono text-[11px] text-zinc-300 break-all">{m}</li>
                ))}
              </ul>
            ) : (
              <p className="text-zinc-600">No mounts configured</p>
            )}
          </div>
        </div>
      </div>

      {/* Recent Logs */}
      <div data-gsap="stagger" className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
          <h3 className="text-sm font-medium text-white">Recent Logs (last 50 lines)</h3>
          <Link
            to={`/logs?container=${encodeURIComponent(c.short_id)}`}
            className="text-xs font-medium text-zinc-300 hover:text-white"
          >
            View more
          </Link>
        </div>
        <div className="max-h-72 overflow-y-auto bg-black p-4 font-mono text-xs leading-relaxed">
          {logsQuery.data && !logsQuery.data.supported ? (
            <p className="text-zinc-400">{logsQuery.data.message}</p>
          ) : (logsQuery.data?.logs || []).length === 0 ? (
            <p className="text-zinc-600">No log lines available.</p>
          ) : (
            logsQuery.data.logs.map((entry, idx) => (
              <div key={idx} className="flex gap-2 whitespace-pre-wrap break-all py-0.5">
                {entry.timestamp && <span className="shrink-0 text-zinc-600">{entry.timestamp}</span>}
                <span
                  className={
                    entry.level === 'ERROR'
                      ? 'text-red-400'
                      : entry.level === 'WARNING'
                      ? 'text-zinc-300'
                      : 'text-zinc-200'
                  }
                >
                  {entry.message}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
