import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, RefreshCw, Search, Terminal } from 'lucide-react';
import { api } from '../services/api';

const LEVEL_OPTIONS = ['ALL', 'INFO', 'WARNING', 'ERROR'];
const TAIL_OPTIONS = [100, 200, 500, 1000];

const LEVEL_BADGE = {
  ERROR: 'bg-rose-500/20 text-rose-300',
  WARNING: 'bg-amber-500/20 text-amber-300',
  DEBUG: 'bg-slate-600/30 text-slate-300',
  INFO: 'bg-sky-500/15 text-sky-300',
};

export default function LogsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialContainer = searchParams.get('container') || '';

  const [selectedId, setSelectedId] = useState(initialContainer);
  const [tail, setTail] = useState(200);
  const [level, setLevel] = useState('ALL');
  const [search, setSearch] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(true);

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
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-100">Application Logs</h2>
          <p className="text-sm text-slate-400">
            On-demand stdout and stderr log viewer with search and level filtering
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#1f2a40] bg-[#111827] px-3 py-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="rounded border-slate-600 bg-slate-800 text-sky-500 focus:ring-sky-500"
            />
            Auto-refresh (5s)
          </label>
          <button
            type="button"
            onClick={() => logsQuery.refetch()}
            disabled={!selectedId}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1f2a40] bg-[#111827] px-3 py-2 text-xs font-medium text-slate-300 hover:border-slate-600 hover:text-white disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${logsQuery.isFetching ? 'animate-spin text-sky-400' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card grid grid-cols-1 gap-3 p-4 md:grid-cols-12">
        <div className="md:col-span-4">
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Container
          </label>
          <select
            value={selectedId}
            onChange={(e) => handleContainerChange(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 outline-none focus:border-sky-500"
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
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Search
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter log text..."
              className="w-full rounded-lg border border-slate-700 bg-slate-900 py-2 pl-9 pr-3 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-sky-500"
            />
          </div>
        </div>

        <div className="md:col-span-2">
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Level
          </label>
          <select
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 outline-none focus:border-sky-500"
          >
            {LEVEL_OPTIONS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Lines (max 1000)
          </label>
          <select
            value={tail}
            onChange={(e) => setTail(Number(e.target.value))}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 outline-none focus:border-sky-500"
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
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#1f2a40] bg-slate-900/60 px-4 py-2.5 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <Terminal className="h-3.5 w-3.5 text-sky-400" />
            <span>{logData?.container_name || selectedId || 'No container selected'}</span>
            {logData?.logging_driver && (
              <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                driver: {logData.logging_driver}
              </span>
            )}
          </div>
          <span>{logData?.total_lines ?? 0} lines</span>
        </div>

        <div className="max-h-[65vh] min-h-[360px] overflow-auto bg-[#06090e] p-4 font-mono text-xs leading-relaxed">
          {!selectedId ? (
            <p className="text-slate-500">Select a container to view logs.</p>
          ) : logsQuery.isLoading ? (
            <p className="text-slate-400">Fetching logs from Docker Engine...</p>
          ) : logsQuery.isError ? (
            <div className="flex items-center gap-2 text-rose-400">
              <AlertTriangle className="h-4 w-4" />
              <span>{logsQuery.error?.message}</span>
            </div>
          ) : logData && !logData.supported ? (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>{logData.message}</span>
            </div>
          ) : (logData?.logs || []).length === 0 ? (
            <p className="text-slate-500">No matching log lines found.</p>
          ) : (
            logData.logs.map((entry, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2.5 border-b border-slate-900/60 py-1 hover:bg-slate-900/40"
              >
                {entry.timestamp && (
                  <span className="shrink-0 text-slate-500 select-none">{entry.timestamp}</span>
                )}
                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                    LEVEL_BADGE[entry.level] || LEVEL_BADGE.INFO
                  }`}
                >
                  {entry.level}
                </span>
                <span
                  className={`shrink-0 text-[10px] uppercase ${
                    entry.stream === 'stderr' ? 'text-amber-400' : 'text-slate-500'
                  }`}
                >
                  {entry.stream}
                </span>
                <span className="whitespace-pre-wrap break-all text-slate-200">{entry.message}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
