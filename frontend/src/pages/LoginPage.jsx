import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, Github, Globe, Loader2, Lock, User } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useGsapReveal } from '../hooks/useGsapReveal';
import { LogoMark } from '../components/Logo';
import { PROJECT_LINKS } from '../components/OpenSourceFooter';

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const scopeRef = useGsapReveal(!user);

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
    <div ref={scopeRef} className="relative flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="relative w-full max-w-[390px]">
        <div data-gsap="fade" className="mb-8 flex flex-col items-center text-center">
          <LogoMark className="mb-4 h-12 w-12" />
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Container<span className="font-normal text-zinc-400">Guardian</span>
          </h1>
          <p className="mt-1.5 font-mono text-xs uppercase tracking-[0.14em] text-zinc-500">
            Docker &amp; Linux Telemetry
          </p>
        </div>

        <form data-gsap="stagger" onSubmit={handleSubmit} className="card p-6 sm:p-8">
          {error && (
            <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label
                htmlFor="username"
                className="mb-1.5 block font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-400"
              >
                Username
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  id="username"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-lg border border-white/[0.1] bg-black py-2.5 pl-10 pr-3 text-sm text-white placeholder-zinc-600 outline-none transition-colors focus:border-white/40"
                  placeholder="admin"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-400"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-white/[0.1] bg-black py-2.5 pl-10 pr-3 text-sm text-white placeholder-zinc-600 outline-none transition-colors focus:border-white/40"
                  placeholder="Enter password"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-black transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-60"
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

          <p className="mt-5 text-center text-[11px] leading-relaxed text-zinc-500">
            First-boot password is saved at{' '}
            <code className="rounded border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
              /data/.initial_admin_password
            </code>
          </p>
        </form>

        <div data-gsap="stagger" className="mt-6 flex flex-col items-center gap-2 text-center">
          <p className="text-[11px] text-zinc-500">
            Open-source project by{' '}
            <a
              href={PROJECT_LINKS.portfolio}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-zinc-300 underline decoration-zinc-700 underline-offset-4 transition-colors hover:text-white"
            >
              Ismail Shaikh
            </a>
          </p>
          <div className="flex items-center gap-3 font-mono text-[11px] text-zinc-500">
            <a
              href={PROJECT_LINKS.repo}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 transition-colors hover:text-white"
            >
              <Github className="h-3 w-3" />
              Container-Guardian
            </a>
            <span className="text-zinc-700">/</span>
            <a
              href={PROJECT_LINKS.portfolio}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 transition-colors hover:text-white"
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
