import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, Github, Globe, Loader2, Lock, User } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { LogoMark } from '../components/Logo';
import { PROJECT_LINKS } from '../components/OpenSourceFooter';

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(username, password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err?.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 py-12">
      {/* Subtle ambient glow */}
      <div className="pointer-events-none absolute top-1/4 left-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky-500/10 blur-[100px]" />

      <div className="relative w-full max-w-[400px]">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="relative mb-4">
            <div className="absolute inset-0 rounded-full bg-sky-500/20 blur-xl" />
            <LogoMark className="relative h-14 w-14" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
            Container<span className="text-sky-400">Guardian</span>
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Minimalist Docker &amp; Linux host monitoring
          </p>
        </div>

        <form onSubmit={handleSubmit} className="card p-6 sm:p-8 shadow-2xl shadow-black/40">
          {error && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label htmlFor="username" className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Username
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  id="username"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] py-2.5 pl-10 pr-3 text-sm text-slate-100 placeholder-slate-600 outline-none transition-all focus:border-sky-500/50 focus:bg-white/[0.05] focus:ring-2 focus:ring-sky-500/15"
                  placeholder="admin"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] py-2.5 pl-10 pr-3 text-sm text-slate-100 placeholder-slate-600 outline-none transition-all focus:border-sky-500/50 focus:bg-white/[0.05] focus:ring-2 focus:ring-sky-500/15"
                  placeholder="Enter password"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-400 px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-sky-500/20 transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Signing in...
              </>
            ) : (
              'Sign In'
            )}
          </button>

          <p className="mt-5 text-center text-[11px] leading-relaxed text-slate-500">
            First-boot credentials are stored in{' '}
            <code className="rounded bg-white/[0.05] px-1 py-0.5 text-slate-300">
              /data/.initial_admin_password
            </code>
          </p>
        </form>

        {/* Minimal Open Source attribution */}
        <div className="mt-6 flex flex-col items-center gap-2 text-center">
          <p className="text-[11px] text-slate-500">
            Open-source project by{' '}
            <a
              href={PROJECT_LINKS.portfolio}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-slate-300 transition-colors hover:text-sky-400"
            >
              Ismail Shaikh
            </a>
          </p>
          <div className="flex items-center gap-3 text-[11px] text-slate-500">
            <a
              href={PROJECT_LINKS.repo}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 transition-colors hover:text-sky-400"
            >
              <Github className="h-3 w-3" />
              Container-Guardian
            </a>
            <span className="text-slate-700">•</span>
            <a
              href={PROJECT_LINKS.portfolio}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 transition-colors hover:text-sky-400"
            >
              <Globe className="h-3 w-3" />
              Portfolio
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
