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

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 animate-pulse rounded bg-slate-800" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="card h-28 animate-pulse bg-slate-900/60" />
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="card border-rose-500/30 bg-rose-500/10 p-6 text-rose-200">
        <div className="flex items-center gap-2 font-medium">
          <AlertTriangle className="h-5 w-5" />
          Failed to load overview metrics
        </div>
        <p className="mt-1 text-sm text-rose-300/80">{error?.message}</p>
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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-100">Overview</h2>
          <p className="text-sm text-slate-400">
            Real-time Docker environment and Linux host telemetry
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-[#1f2a40] bg-[#111827] p-1">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setHours(opt.value)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  hours === opt.value
                    ? 'bg-sky-500/20 text-sky-400'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1f2a40] bg-[#111827] px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-slate-600 hover:text-white"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin text-sky-400' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Docker connection warning */}
      {!data?.docker_connected && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <p className="font-medium">Docker Engine unavailable</p>
            <p className="text-xs text-amber-300/80">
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
          accent="sky"
        />
        <StatCard
          title="Running Containers"
          value={data?.running_containers ?? 0}
          subtitle="Actively serving workloads"
          icon={PlayCircle}
          accent="emerald"
        />
        <StatCard
          title="Stopped Containers"
          value={data?.stopped_containers ?? 0}
          subtitle="Exited, paused, or dead"
          icon={StopCircle}
          accent="amber"
        />
        <StatCard
          title="Host CPU Usage"
          value={formatPercent(host.cpu_percent)}
          subtitle={`${host.cpu_count || 1} logical cores`}
          icon={Cpu}
          accent="sky"
          progress={host.cpu_percent}
        />
        <StatCard
          title="Host RAM Usage"
          value={formatPercent(host.ram_percent)}
          subtitle={`${formatBytes(host.ram_used_bytes)} / ${formatBytes(host.ram_total_bytes)}`}
          icon={MemoryStick}
          accent="violet"
          progress={host.ram_percent}
        />
        <StatCard
          title="Host Disk Usage"
          value={formatPercent(host.disk_percent)}
          subtitle={`${formatBytes(host.disk_used_bytes)} / ${formatBytes(host.disk_total_bytes)}`}
          icon={HardDrive}
          accent="emerald"
          progress={host.disk_percent}
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-200">Host CPU History (%)</h3>
            <span className="text-xs text-sky-400 font-mono">{formatPercent(host.cpu_percent)}</span>
          </div>
          <div className="h-64">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="cpuGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f2a40" />
                  <XAxis dataKey="time" stroke="#64748b" tick={{ fontSize: 11 }} minTickGap={30} />
                  <YAxis domain={[0, 100]} stroke="#64748b" tick={{ fontSize: 11 }} unit="%" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="cpu"
                    name="CPU %"
                    stroke="#38bdf8"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#cpuGrad)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                Collecting initial CPU metrics...
              </div>
            )}
          </div>
        </div>

        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-200">Host Memory History (%)</h3>
            <span className="text-xs text-violet-400 font-mono">{formatPercent(host.ram_percent)}</span>
          </div>
          <div className="h-64">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="ramGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#a78bfa" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#a78bfa" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f2a40" />
                  <XAxis dataKey="time" stroke="#64748b" tick={{ fontSize: 11 }} minTickGap={30} />
                  <YAxis domain={[0, 100]} stroke="#64748b" tick={{ fontSize: 11 }} unit="%" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="ram"
                    name="Memory %"
                    stroke="#a78bfa"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#ramGrad)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                Collecting initial memory metrics...
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Container Activity */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#1f2a40] px-5 py-4">
          <h3 className="text-sm font-semibold text-slate-200">Recent Container Activity</h3>
          <Link
            to="/containers"
            className="inline-flex items-center gap-1 text-xs font-medium text-sky-400 hover:text-sky-300"
          >
            View all containers
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#1f2a40] bg-slate-900/50 text-xs uppercase tracking-wider text-slate-400">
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
            <tbody className="divide-y divide-[#1f2a40]/70">
              {(data?.recent_containers || []).length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-500">
                    No containers discovered yet.
                  </td>
                </tr>
              ) : (
                data.recent_containers.map((c) => (
                  <tr key={c.container_id} className="transition-colors hover:bg-slate-800/40">
                    <td className="px-5 py-3 font-medium">
                      <Link
                        to={`/containers/${c.short_id}`}
                        className="text-sky-400 hover:text-sky-300 hover:underline"
                      >
                        {c.name}
                      </Link>
                      <div className="font-mono text-[11px] text-slate-500">{c.short_id}</div>
                    </td>
                    <td className="px-5 py-3 max-w-[220px] truncate font-mono text-xs text-slate-300">
                      {c.image}
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge status={c.status} />
                    </td>
                    <td className="px-5 py-3">
                      <HealthBadge health={c.health} />
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-xs text-slate-200">
                      {formatPercent(c.cpu_percent)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-xs text-slate-200">
                      {formatMb(c.memory_mb)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-xs text-slate-300">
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
