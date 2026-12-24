import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  Cpu,
  HardDrive,
  MemoryStick,
  Network,
  Server,
} from 'lucide-react';
import { api } from '../services/api';
import { useGsapReveal } from '../hooks/useGsapReveal';
import { StatCard } from '../components/StatCard';
import { formatBytes, formatDateTime, formatPercent, formatUptime } from '../utils/format';

export default function SystemPage() {
  const infoQuery = useQuery({
    queryKey: ['system-info'],
    queryFn: api.systemInfo,
    refetchInterval: 30000,
  });

  const hostQuery = useQuery({
    queryKey: ['host-metrics'],
    queryFn: api.host,
    refetchInterval: 5000,
  });

  const ready = !infoQuery.isLoading && !hostQuery.isLoading;
  const scopeRef = useGsapReveal(ready);

  if (!ready) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-52 animate-pulse rounded-lg bg-white/[0.06]" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="card h-28 animate-pulse bg-white/[0.02]" />
          ))}
        </div>
      </div>
    );
  }

  const info = infoQuery.data || {};
  const host = hostQuery.data || {};

  return (
    <div ref={scopeRef} className="space-y-6">
      <div data-gsap="fade">
        <h2 className="text-2xl font-semibold tracking-tight text-white">System Monitoring</h2>
        <p className="mt-1 text-sm text-zinc-400">
          Host hardware, operating system, disk mounts, and network counters
        </p>
      </div>

      {/* Resource cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Host CPU"
          value={formatPercent(host.cpu_percent)}
          subtitle={`${info.cpu_count_logical || host.cpu_count || 1} logical cores`}
          icon={Cpu}
          progress={host.cpu_percent}
        />
        <StatCard
          title="Host RAM"
          value={formatPercent(host.ram_percent)}
          subtitle={`${formatBytes(host.ram_used_bytes)} / ${formatBytes(host.ram_total_bytes)}`}
          icon={MemoryStick}
          progress={host.ram_percent}
        />
        <StatCard
          title="Primary Disk"
          value={formatPercent(host.disk_percent)}
          subtitle={`${formatBytes(host.disk_used_bytes)} / ${formatBytes(host.disk_total_bytes)}`}
          icon={HardDrive}
          progress={host.disk_percent}
        />
        <StatCard
          title="Network Traffic"
          value={formatBytes(host.network_rx_bytes)}
          subtitle={`RX / TX: ${formatBytes(host.network_tx_bytes)}`}
          icon={Network}
        />
      </div>

      {/* System info */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div data-gsap="stagger" className="card p-5">
          <div className="mb-4 flex items-center gap-2">
            <Server className="h-4 w-4 text-white" />
            <h3 className="text-sm font-medium text-white">Host Identity</h3>
          </div>
          <dl className="divide-y divide-white/[0.06] text-sm">
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-zinc-500">Hostname</dt>
              <dd className="font-mono text-white">{info.hostname}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-zinc-500">Operating System</dt>
              <dd className="text-right text-zinc-200">{info.os_name}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-zinc-500">Kernel Version</dt>
              <dd className="font-mono text-xs text-zinc-200">{info.kernel_version}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-zinc-500">Architecture</dt>
              <dd className="font-mono text-zinc-200">{info.architecture}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-zinc-500">Docker Engine</dt>
              <dd className="font-mono text-zinc-200">
                {info.docker_available ? info.docker_version || 'Connected' : 'Unavailable'}
              </dd>
            </div>
          </dl>
        </div>

        <div data-gsap="stagger" className="card p-5">
          <div className="mb-4 flex items-center gap-2">
            <Clock className="h-4 w-4 text-white" />
            <h3 className="text-sm font-medium text-white">Uptime &amp; Monitoring Sources</h3>
          </div>
          <dl className="divide-y divide-white/[0.06] text-sm">
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-zinc-500">System Uptime</dt>
              <dd className="font-mono text-white">{formatUptime(info.uptime_seconds)}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-zinc-500">Boot Time</dt>
              <dd className="text-zinc-200">{formatDateTime(info.boot_time)}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-zinc-500">CPU Cores</dt>
              <dd className="font-mono text-zinc-200">
                {info.cpu_count_physical || 'N/A'} physical / {info.cpu_count_logical} logical
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-zinc-500">Host procfs mount</dt>
              <dd className={`inline-flex items-center gap-1.5 font-mono text-xs ${info.using_host_proc ? 'text-white' : 'text-zinc-500'}`}>
                <CheckCircle2 className="h-3.5 w-3.5" />
                {info.using_host_proc ? '/host/proc active' : 'Local fallback'}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-zinc-500">Host rootfs mount</dt>
              <dd className={`inline-flex items-center gap-1.5 font-mono text-xs ${info.using_host_root ? 'text-white' : 'text-zinc-500'}`}>
                <CheckCircle2 className="h-3.5 w-3.5" />
                {info.using_host_root ? '/host/root active' : 'Local fallback'}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Disk Partitions Table */}
      <div data-gsap="stagger" className="card overflow-hidden">
        <div className="border-b border-white/[0.08] px-5 py-4">
          <h3 className="text-sm font-medium text-white">Discovered Disk Mount Points</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/[0.08] bg-white/[0.02] font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-500">
              <tr>
                <th className="px-5 py-3">Device</th>
                <th className="px-5 py-3">Mount Point</th>
                <th className="px-5 py-3">FS Type</th>
                <th className="px-5 py-3 text-right">Used</th>
                <th className="px-5 py-3 text-right">Free</th>
                <th className="px-5 py-3 text-right">Total</th>
                <th className="px-5 py-3 text-right">Usage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {(host.disks || []).length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-xs text-zinc-500">
                    No host disk partitions discovered.
                  </td>
                </tr>
              ) : (
                host.disks.map((d, idx) => (
                  <tr key={idx} className="transition-colors hover:bg-white/[0.03]">
                    <td className="px-5 py-3.5 font-mono text-xs text-zinc-300">{d.device}</td>
                    <td className="px-5 py-3.5 font-mono text-xs text-white">{d.mountpoint}</td>
                    <td className="px-5 py-3.5 font-mono text-xs text-zinc-500">{d.fstype}</td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs text-zinc-200 tabular-nums">{formatBytes(d.used_bytes)}</td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs text-zinc-200 tabular-nums">{formatBytes(d.free_bytes)}</td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs text-zinc-200 tabular-nums">{formatBytes(d.total_bytes)}</td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <div className="h-[3px] w-16 overflow-hidden rounded-full bg-white/[0.08]">
                          <div
                            className={`h-full rounded-full ${
                              d.percent >= 90 ? 'bg-red-500' : 'bg-white'
                            }`}
                            style={{ width: `${Math.min(100, Math.max(0, d.percent))}%` }}
                          />
                        </div>
                        <span className="font-mono text-xs text-zinc-200 tabular-nums">{formatPercent(d.percent)}</span>
                      </div>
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
