import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw, Search, Terminal } from 'lucide-react';
import { api } from '../services/api';
import { useGsapReveal } from '../hooks/useGsapReveal';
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

  const scopeRef = useGsapReveal(true);

  return (
    <div ref={scopeRef} className="space-y-6">
      <div data-gsap="fade" className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-white">Containers</h2>
          <p className="mt-1 text-sm text-zinc-400">
            All discovered containers on the host Docker Engine ({containers.length})
          </p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-white/[0.08] bg-[#09090b] px-3 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-white/25 hover:text-white"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin text-white' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Controls */}
      <div
        data-gsap="stagger"
        className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, ID, or image..."
            className="w-full rounded-lg border border-white/[0.1] bg-black py-2 pl-9 pr-3 text-sm text-white placeholder-zinc-600 outline-none transition-colors focus:border-white/40"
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
                  ? 'border-white bg-white text-black'
                  : 'border-white/[0.08] bg-transparent text-zinc-400 hover:border-white/20 hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div data-gsap="stagger" className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/[0.08] bg-white/[0.02] font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-500">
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
            <tbody className="divide-y divide-white/[0.06]">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-xs text-zinc-500">
                    Loading containers...
                  </td>
                </tr>
              ) : containers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-xs text-zinc-500">
                    No containers match the current filter.
                  </td>
                </tr>
              ) : (
                containers.map((c) => (
                  <tr key={c.container_id} className="transition-colors hover:bg-white/[0.03]">
                    <td className="px-5 py-3.5">
                      <Link
                        to={`/containers/${c.short_id}`}
                        className="font-medium text-white underline-offset-4 hover:underline"
                      >
                        {c.name}
                      </Link>
                      <div className="font-mono text-[11px] text-zinc-500">{c.short_id}</div>
                    </td>
                    <td className="px-5 py-3.5 max-w-[240px] truncate font-mono text-xs text-zinc-400" title={c.image}>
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
                      <div>{formatMb(c.memory_mb)}</div>
                      {c.memory_percent !== null && c.memory_percent !== undefined && (
                        <div className="text-[11px] text-zinc-500">{formatPercent(c.memory_percent)}</div>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs text-zinc-400 tabular-nums">
                      {c.restart_count}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        to={`/logs?container=${encodeURIComponent(c.short_id)}`}
                        className="inline-flex items-center gap-1 rounded-md border border-white/[0.1] px-2.5 py-1 text-xs text-zinc-300 transition-colors hover:border-white hover:bg-white hover:text-black"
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
