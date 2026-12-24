import React, { useState } from 'react';
import { Link } from 'react-router-dom';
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
  ArrowRight,
  Box,
  Cpu,
  HardDrive,
  MemoryStick,
  PlayCircle,
  RefreshCw,
  StopCircle,
} from 'lucide-react';
import { api } from '../services/api';
import { useGsapReveal } from '../hooks/useGsapReveal';
import { StatCard } from '../components/StatCard';
import { HealthBadge, StatusBadge } from '../components/StatusBadge';
import { formatBytes, formatMb, formatPercent, formatTimeShort } from '../utils/format';

const RANGE_OPTIONS = [
  { label: '1h', value: 1 },
  { label: '6h', value: 6 },
  { label: '24h', value: 24 },
  { label: '7d', value: 168 },
];

export default function OverviewPage() {
  const [hours, setHours] = useState(1);

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['overview', hours],
    queryFn: () => api.overview(hours),
    refetchInterval: 5000,
  });

  const scopeRef = useGsapReveal(!isLoading && !isError);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 animate-pulse rounded-lg bg-white/[0.06]" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="card h-28 animate-pulse bg-white/[0.02]" />
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="card border-red-500/30 bg-red-500/10 p-6 text-red-200">
        <div className="flex items-center gap-2 font-medium">
          <AlertTriangle className="h-5 w-5" />
          Failed to load overview metrics
        </div>
        <p className="mt-1 text-sm text-red-300/80">{error?.message}</p>
      </div>
    );
  }

  const host = data?.host || {};
  const chartData = (data?.history || []).map((p) => ({
    time: formatTimeShort(p.timestamp),
    cpu: Number(p.cpu || 0),
    ram: Number(p.ram || 0),
    disk: Number(p.disk || 0),
  }));

  return (
    <div ref={scopeRef} className="space-y-8">
      {/* Header */}
      <div data-gsap="fade" className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-2xl font-semibold tracking-tight text-white">Overview</h2>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-zinc-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Live
            </span>
          </div>
          <p className="mt-1 text-sm text-zinc-400">
            Real-time Docker environment and Linux host telemetry
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-white/[0.08] bg-[#09090b] p-1">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setHours(opt.value)}
                className={`rounded-md px-2.5 py-1 font-mono text-xs transition-colors ${
                  hours === opt.value
                    ? 'bg-white text-black font-medium'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#09090b] px-3 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-white/25 hover:text-white"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin text-white' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Docker connection warning */}
      {!data?.docker_connected && (
        <div
          data-gsap="fade"
          className="flex items-start gap-3 rounded-xl border border-white/15 bg-white/[0.03] p-4 text-sm text-zinc-200"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-zinc-300" />
          <div>
            <p className="font-medium text-white">Docker Engine unavailable</p>
            <p className="mt-0.5 text-xs text-zinc-400">
              {data?.docker_error || 'Verify /var/run/docker.sock is mounted and readable by Container Guardian.'}
            </p>
          </div>
        </div>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          title="Total Containers"
          value={data?.total_containers ?? 0}
          subtitle={`${data?.unhealthy_containers ?? 0} unhealthy`}
          icon={Box}
        />
        <StatCard
          title="Running Containers"
          value={data?.running_containers ?? 0}
          subtitle="Actively serving workloads"
          icon={PlayCircle}
        />
        <StatCard
          title="Stopped Containers"
          value={data?.stopped_containers ?? 0}
          subtitle="Exited, paused, or dead"
          icon={StopCircle}
        />
        <StatCard
          title="Host CPU Usage"
          value={formatPercent(host.cpu_percent)}
          subtitle={`${host.cpu_count || 1} logical cores`}
          icon={Cpu}
          progress={host.cpu_percent}
        />
        <StatCard
          title="Host RAM Usage"
          value={formatPercent(host.ram_percent)}
          subtitle={`${formatBytes(host.ram_used_bytes)} / ${formatBytes(host.ram_total_bytes)}`}
          icon={MemoryStick}
          progress={host.ram_percent}
        />
        <StatCard
          title="Host Disk Usage"
          value={formatPercent(host.disk_percent)}
          subtitle={`${formatBytes(host.disk_used_bytes)} / ${formatBytes(host.disk_total_bytes)}`}
          icon={HardDrive}
          progress={host.disk_percent}
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div data-gsap="stagger" className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-medium text-zinc-200">Host CPU History</h3>
            <span className="font-mono text-xs text-white tabular-nums">{formatPercent(host.cpu_percent)}</span>
          </div>
          <div className="h-64">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="cpuMonoGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ffffff" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#ffffff" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#18181b" />
                  <XAxis dataKey="time" stroke="#52525b" tick={{ fontSize: 11, fill: '#71717a' }} minTickGap={30} />
                  <YAxis domain={[0, 100]} stroke="#52525b" tick={{ fontSize: 11, fill: '#71717a' }} unit="%" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#000000',
                      border: '1px solid #27272a',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#ffffff',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="cpu"
                    name="CPU %"
                    stroke="#ffffff"
                    strokeWidth={1.75}
                    fillOpacity={1}
                    fill="url(#cpuMonoGrad)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center font-mono text-xs text-zinc-600">
                Collecting initial CPU metrics...
              </div>
            )}
          </div>
        </div>

        <div data-gsap="stagger" className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-medium text-zinc-200">Host Memory History</h3>
            <span className="font-mono text-xs text-zinc-300 tabular-nums">{formatPercent(host.ram_percent)}</span>
          </div>
          <div className="h-64">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="ramMonoGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#a1a1aa" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#a1a1aa" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#18181b" />
                  <XAxis dataKey="time" stroke="#52525b" tick={{ fontSize: 11, fill: '#71717a' }} minTickGap={30} />
                  <YAxis domain={[0, 100]} stroke="#52525b" tick={{ fontSize: 11, fill: '#71717a' }} unit="%" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#000000',
                      border: '1px solid #27272a',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#ffffff',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="ram"
                    name="Memory %"
                    stroke="#d4d4d8"
                    strokeWidth={1.75}
                    fillOpacity={1}
                    fill="url(#ramMonoGrad)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center font-mono text-xs text-zinc-600">
                Collecting initial memory metrics...
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Container Activity */}
      <div data-gsap="stagger" className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
          <h3 className="text-sm font-medium text-white">Recent Container Activity</h3>
          <Link
            to="/containers"
            className="inline-flex items-center gap-1 text-xs font-medium text-zinc-300 transition-colors hover:text-white"
          >
            View all
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/[0.08] bg-white/[0.02] font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-500">
              <tr>
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">Image</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Health</th>
                <th className="px-5 py-3 text-right">CPU</th>
                <th className="px-5 py-3 text-right">Memory</th>
                <th className="px-5 py-3 text-right">Restarts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {(data?.recent_containers || []).length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-xs text-zinc-500">
                    No containers discovered yet.
                  </td>
                </tr>
              ) : (
                data.recent_containers.map((c) => (
                  <tr key={c.container_id} className="transition-colors hover:bg-white/[0.03]">
                    <td className="px-5 py-3.5 font-medium">
                      <Link
                        to={`/containers/${c.short_id}`}
                        className="text-white underline-offset-4 hover:underline"
                      >
                        {c.name}
                      </Link>
                      <div className="font-mono text-[11px] text-zinc-500">{c.short_id}</div>
                    </td>
                    <td className="px-5 py-3.5 max-w-[220px] truncate font-mono text-xs text-zinc-400">
                      {c.image}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={c.status} />
                    </td>
                    <td className="px-5 py-3.5">
                      <HealthBadge health={c.health} />
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs text-zinc-200 tabular-nums">
                      {formatPercent(c.cpu_percent)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs text-zinc-200 tabular-nums">
                      {formatMb(c.memory_mb)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs text-zinc-400 tabular-nums">
                      {c.restart_count}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
