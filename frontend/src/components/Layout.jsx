import React, { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  Box,
  Github,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Server,
  Terminal,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { Logo } from './Logo';
import { OpenSourceFooter, PROJECT_LINKS } from './OpenSourceFooter';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/containers', label: 'Containers', icon: Box },
  { to: '/logs', label: 'Logs', icon: Terminal },
  { to: '/system', label: 'System', icon: Server },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navContent = (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-5">
        <Logo size="md" showSubtitle />
      </div>

      {/* Navigation */}
      <div className="flex-1 px-3 py-5">
        <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-600">
          Monitor
        </p>
        <nav className="space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all duration-150 ${
                  isActive
                    ? 'bg-sky-500/10 text-sky-300 ring-1 ring-sky-500/20'
                    : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`h-4 w-4 transition-colors ${
                      isActive ? 'text-sky-400' : 'text-slate-500 group-hover:text-slate-300'
                    }`}
                    strokeWidth={1.75}
                  />
                  <span>{label}</span>
                  {isActive && (
                    <span className="ml-auto h-1.5 w-1.5 rounded-full bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.8)]" />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Open source quick card */}
        <div className="mt-8 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-300">Open Source</span>
            <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-400">
              v1.0
            </span>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
            Crafted by <span className="text-slate-300">Ismail Shaikh</span>. Self-hosted, single-container monitoring.
          </p>
          <div className="mt-3 flex items-center gap-1.5">
            <a
              href={PROJECT_LINKS.repo}
              target="_blank"
              rel="noreferrer"
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.02] py-1.5 text-[11px] font-medium text-slate-300 transition-colors hover:border-sky-500/30 hover:text-sky-300"
            >
              <Github className="h-3 w-3" />
              GitHub
            </a>
            <a
              href={PROJECT_LINKS.portfolio}
              target="_blank"
              rel="noreferrer"
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.02] py-1.5 text-[11px] font-medium text-slate-300 transition-colors hover:border-white/[0.18] hover:text-white"
            >
              <Globe className="h-3 w-3" />
              Portfolio
            </a>
          </div>
        </div>
      </div>

      {/* User & Sign out */}
      <div className="border-t border-white/[0.06] p-4">
        <div className="mb-3 flex items-center gap-2.5 px-1">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-sky-500/25 to-indigo-500/25 text-xs font-semibold uppercase text-sky-300 ring-1 ring-white/10">
            {(user?.username || 'A')[0]}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-slate-200">{user?.username || 'admin'}</p>
            <p className="text-[10px] text-slate-500">Administrator</p>
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-xs font-medium text-slate-400 transition-all hover:border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-300"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen text-slate-100 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-white/[0.06] lg:bg-[#0b0e14]/95 lg:backdrop-blur-xl">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col border-r border-white/[0.06] bg-[#0b0e14]">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-slate-100"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
            {navContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/[0.06] bg-[#090b10]/85 px-4 py-3 backdrop-blur-xl lg:hidden">
          <Logo size="sm" />
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg border border-white/[0.08] p-1.5 text-slate-300 hover:bg-white/[0.06]"
            aria-label="Open navigation"
          >
            <Menu className="h-4 w-4" />
          </button>
        </header>

        <main className="mx-auto flex w-full max-w-[1480px] flex-1 flex-col px-4 py-7 sm:px-6 lg:px-10">
          <div className="flex-1">
            <Outlet />
          </div>
          <OpenSourceFooter />
        </main>
      </div>
    </div>
  );
}
