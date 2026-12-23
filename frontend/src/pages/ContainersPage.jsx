import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw, Search, Terminal } from 'lucide-react';
import { api } from '../services/api';
import { HealthBadge, StatusBadge } from '../components/StatusBadge';
import { formatMb, formatPercent } from '../utils/format';

const FILTERS = [
  { label: 'All', value: 'all' },
  { label: 'Running', value: 'running' },
  { label: 'Stopped', value: 'stopped' },
  { label: 'Unhealthy', value: 'unhealthy' },
];

export default function ContainersPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const { data: containers = [], isLoading, isFetching, refetch } = useQuery({
    queryKey: ['containers', statusFilter, search],
    queryFn: () => api.containers({ status: statusFilter, search }),
    refetchInterval: 5000,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-100">Containers</h2>
          <p className="text-sm text-slate-400">
            All discovered containers on the host Docker Engine ({containers.length})
          </p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-[#1f2a40] bg-[#111827] px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-slate-600 hover:text-white"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin text-sky-400' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Controls */}
      <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, ID, or image..."
            className="w-full rounded-lg border border-slate-700/80 bg-slate-900/70 py-2 pl-9 pr-3 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-sky-500"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setStatusFilter(f.value)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === f.value
                  ? 'border-sky-500/40 bg-sky-500/15 text-sky-400'
                  : 'border-slate-700/70 bg-slate-900/50 text-slate-400 hover:text-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/[0.06] bg-white/[0.02] text-[11px] font-medium uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Container</th>
                <th className="px-5 py-3">Image</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Health</th>
                <th className="px-5 py-3 text-right">CPU</th>
                <th className="px-5 py-3 text-right">Memory</th>
                <th className="px-5 py-3 text-right">Restarts</th>
                <th className="px-5 py-3 text-right">Logs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="px-5 py-8 text-center text-slate-500">
                    Loading containers...
                  </td>
                </tr>
              ) : containers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-slate-500">
                    No containers match the current filter.
                  </td>
                </tr>
              ) : (
                containers.map((c) => (
                  <tr key={c.container_id} className="transition-colors hover:bg-slate-800/40">
                    <td className="px-5 py-3">
                      <Link
                        to={`/containers/${c.short_id}`}
                        className="font-medium text-sky-400 hover:text-sky-300 hover:underline"
                      >
                        {c.name}
                      </Link>
                      <div className="font-mono text-[11px] text-slate-500">{c.short_id}</div>
                    </td>
                    <td className="px-5 py-3 max-w-[240px] truncate font-mono text-xs text-slate-300" title={c.image}>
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
                      <div>{formatMb(c.memory_mb)}</div>
                      {c.memory_percent !== null && c.memory_percent !== undefined && (
                        <div className="text-[11px] text-slate-500">{formatPercent(c.memory_percent)}</div>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-xs text-slate-300">
                      {c.restart_count}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Link
                        to={`/logs?container=${encodeURIComponent(c.short_id)}`}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-700/80 px-2 py-1 text-xs text-slate-300 hover:border-sky-500/40 hover:text-sky-400"
                      >
                        <Terminal className="h-3 w-3" />
                        Logs
                      </Link>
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
