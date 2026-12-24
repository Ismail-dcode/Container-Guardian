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
      <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-5">
        <Logo size="md" showSubtitle />
      </div>

      {/* Navigation */}
      <div className="flex-1 px-3 py-5">
        <p className="mb-2.5 px-3 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-zinc-600">
          Navigation
        </p>
        <nav className="space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors duration-150 ${
                  isActive
                    ? 'bg-white text-black'
                    : 'text-zinc-400 hover:bg-white/[0.05] hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`h-4 w-4 transition-colors ${
                      isActive ? 'text-black' : 'text-zinc-500 group-hover:text-white'
                    }`}
                    strokeWidth={1.75}
                  />
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Open source quick card */}
        <div className="mt-8 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-tight text-white">Open Source</span>
            <span className="rounded border border-white/15 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
              v1.0
            </span>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500">
            By <span className="text-zinc-200">Ismail Shaikh</span>. Single-container observability.
          </p>
          <div className="mt-3 flex items-center gap-1.5">
            <a
              href={PROJECT_LINKS.repo}
              target="_blank"
              rel="noreferrer"
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.02] py-1.5 text-[11px] font-medium text-zinc-300 transition-colors hover:border-white/30 hover:text-white"
            >
              <Github className="h-3 w-3" />
              GitHub
            </a>
            <a
              href={PROJECT_LINKS.portfolio}
              target="_blank"
              rel="noreferrer"
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.02] py-1.5 text-[11px] font-medium text-zinc-300 transition-colors hover:border-white/30 hover:text-white"
            >
              <Globe className="h-3 w-3" />
              Portfolio
            </a>
          </div>
        </div>
      </div>

      {/* User & Sign out */}
      <div className="border-t border-white/[0.08] p-4">
        <div className="mb-3 flex items-center gap-2.5 px-1">
          <div className="flex h-7 w-7 items-center justify-center rounded-full border border-white/20 bg-white text-xs font-semibold uppercase text-black">
            {(user?.username || 'A')[0]}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-white">{user?.username || 'admin'}</p>
            <p className="font-mono text-[10px] text-zinc-500">Administrator</p>
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/[0.08] bg-transparent px-3 py-2 text-xs font-medium text-zinc-400 transition-colors hover:border-white/25 hover:bg-white/[0.04] hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen text-zinc-100 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-white/[0.08] lg:bg-black">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col border-r border-white/[0.08] bg-black">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-white"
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
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/[0.08] bg-black/90 px-4 py-3 backdrop-blur-md lg:hidden">
          <Logo size="sm" />
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg border border-white/[0.1] p-1.5 text-zinc-300 hover:bg-white/[0.06]"
            aria-label="Open navigation"
          >
            <Menu className="h-4 w-4" />
          </button>
        </header>

        <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col px-4 py-8 sm:px-6 lg:px-10">
          <div className="flex-1">
            <Outlet />
          </div>
          <OpenSourceFooter />
        </main>
      </div>
    </div>
  );
}
