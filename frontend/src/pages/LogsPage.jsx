import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, RefreshCw, Search, Terminal } from 'lucide-react';
import { api } from '../services/api';
import { useGsapReveal } from '../hooks/useGsapReveal';

const LEVEL_OPTIONS = ['ALL', 'INFO', 'WARNING', 'ERROR'];
const TAIL_OPTIONS = [100, 200, 500, 1000];

const LEVEL_BADGE = {
  ERROR: 'border-red-500/30 bg-red-500/10 text-red-400',
  WARNING: 'border-white/25 bg-white/[0.08] text-white',
  DEBUG: 'border-white/10 bg-transparent text-zinc-500',
  INFO: 'border-white/10 bg-white/[0.03] text-zinc-300',
};

export default function LogsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialContainer = searchParams.get('container') || '';

  const [selectedId, setSelectedId] = useState(initialContainer);
  const [tail, setTail] = useState(200);
  const [level, setLevel] = useState('ALL');
  const [search, setSearch] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(true);

  const scopeRef = useGsapReveal(true);

  const containersQuery = useQuery({
    queryKey: ['containers-for-logs'],
    queryFn: () => api.containers(),
    refetchInterval: 10000,
  });

  useEffect(() => {
    if (!selectedId && containersQuery.data?.length > 0) {
      const firstId = containersQuery.data[0].short_id;
      setSelectedId(firstId);
      setSearchParams({ container: firstId }, { replace: true });
    }
  }, [containersQuery.data, selectedId, setSearchParams]);

  const logsQuery = useQuery({
    queryKey: ['container-logs', selectedId, tail, level, search],
    queryFn: () => api.containerLogs(selectedId, { tail, level, search }),
    enabled: Boolean(selectedId),
    refetchInterval: autoRefresh ? 5000 : false,
  });

  const handleContainerChange = (newId) => {
    setSelectedId(newId);
    setSearchParams(newId ? { container: newId } : {});
  };

  const logData = logsQuery.data;

  return (
    <div ref={scopeRef} className="space-y-6">
      <div data-gsap="fade" className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-white">Application Logs</h2>
          <p className="mt-1 text-sm text-zinc-400">
            On-demand stdout and stderr log viewer with search and level filtering
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/[0.08] bg-[#09090b] px-3 py-2 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="rounded border-zinc-600 bg-black text-white focus:ring-white"
            />
            Auto-refresh (5s)
          </label>
          <button
            type="button"
            onClick={() => logsQuery.refetch()}
            disabled={!selectedId}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#09090b] px-3 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-white/25 hover:text-white disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${logsQuery.isFetching ? 'animate-spin text-white' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Filters */}
      <div data-gsap="stagger" className="card grid grid-cols-1 gap-3 p-4 md:grid-cols-12">
        <div className="md:col-span-4">
          <label className="mb-1.5 block font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-500">
            Container
          </label>
          <select
            value={selectedId}
            onChange={(e) => handleContainerChange(e.target.value)}
            className="w-full rounded-lg border border-white/[0.1] bg-black px-3 py-2 text-sm text-white outline-none focus:border-white/40"
          >
            {(containersQuery.data || []).length === 0 ? (
              <option value="">No containers found</option>
            ) : (
              containersQuery.data.map((c) => (
                <option key={c.container_id} value={c.short_id}>
                  {c.name} ({c.status})
                </option>
              ))
            )}
          </select>
        </div>

        <div className="md:col-span-4">
          <label className="mb-1.5 block font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-500">
            Search
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter log text..."
              className="w-full rounded-lg border border-white/[0.1] bg-black py-2 pl-9 pr-3 text-sm text-white placeholder-zinc-600 outline-none focus:border-white/40"
            />
          </div>
        </div>

        <div className="md:col-span-2">
          <label className="mb-1.5 block font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-500">
            Level
          </label>
          <select
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            className="w-full rounded-lg border border-white/[0.1] bg-black px-3 py-2 text-sm text-white outline-none focus:border-white/40"
          >
            {LEVEL_OPTIONS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <label className="mb-1.5 block font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-500">
            Lines (max 1000)
          </label>
          <select
            value={tail}
            onChange={(e) => setTail(Number(e.target.value))}
            className="w-full rounded-lg border border-white/[0.1] bg-black px-3 py-2 text-sm text-white outline-none focus:border-white/40"
          >
            {TAIL_OPTIONS.map((n) => (
              <option key={n} value={n}>
                Last {n}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Log Output */}
      <div data-gsap="stagger" className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/[0.08] bg-white/[0.02] px-4 py-2.5 text-xs text-zinc-400">
          <div className="flex items-center gap-2">
            <Terminal className="h-3.5 w-3.5 text-white" />
            <span className="font-mono text-zinc-200">{logData?.container_name || selectedId || 'No container selected'}</span>
            {logData?.logging_driver && (
              <span className="rounded border border-white/10 bg-black px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                driver: {logData.logging_driver}
              </span>
            )}
          </div>
          <span className="font-mono text-[11px] tabular-nums">{logData?.total_lines ?? 0} lines</span>
        </div>

        <div className="max-h-[65vh] min-h-[360px] overflow-auto bg-black p-4 font-mono text-xs leading-relaxed">
          {!selectedId ? (
            <p className="text-zinc-500">Select a container to view logs.</p>
          ) : logsQuery.isLoading ? (
            <p className="text-zinc-400">Fetching logs from Docker Engine...</p>
          ) : logsQuery.isError ? (
            <div className="flex items-center gap-2 text-red-400">
              <AlertTriangle className="h-4 w-4" />
              <span>{logsQuery.error?.message}</span>
            </div>
          ) : logData && !logData.supported ? (
            <div className="flex items-start gap-2 rounded-lg border border-white/15 bg-white/[0.03] p-3 text-zinc-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-white" />
              <span>{logData.message}</span>
            </div>
          ) : (logData?.logs || []).length === 0 ? (
            <p className="text-zinc-600">No matching log lines found.</p>
          ) : (
            logData.logs.map((entry, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2.5 border-b border-white/[0.04] py-1 hover:bg-white/[0.025]"
              >
                {entry.timestamp && (
                  <span className="shrink-0 text-zinc-600 select-none">{entry.timestamp}</span>
                )}
                <span
                  className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                    LEVEL_BADGE[entry.level] || LEVEL_BADGE.INFO
                  }`}
                >
                  {entry.level}
                </span>
                <span
                  className={`shrink-0 text-[10px] uppercase ${
                    entry.stream === 'stderr' ? 'text-zinc-300' : 'text-zinc-600'
                  }`}
                >
                  {entry.stream}
                </span>
                <span className="whitespace-pre-wrap break-all text-zinc-200">{entry.message}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
