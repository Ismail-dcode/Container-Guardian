import React from 'react';
import { ArrowUpRight, Github, Globe } from 'lucide-react';

export const PROJECT_LINKS = {
  repo: 'https://github.com/Ismail-dcode/Container-Guardian',
  github: 'https://github.com/Ismail-dcode',
  portfolio: 'https://www.ismailshaikh.in/#work',
};

export function OpenSourceFooter() {
  return (
    <footer className="mt-14 border-t border-white/[0.08] pt-6 pb-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-white">
            <span className="tracking-tight">Container-Guardian</span>
            <span className="rounded border border-white/15 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-zinc-300">
              Open Source
            </span>
          </div>
          <p className="max-w-xl text-xs leading-relaxed text-zinc-500">
            Lightweight, single-container Docker &amp; Linux observability for the self-hosting community.
            Engineered by{' '}
            <a
              href={PROJECT_LINKS.portfolio}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-zinc-200 underline decoration-zinc-700 underline-offset-4 transition-colors hover:text-white hover:decoration-white"
            >
              Ismail Shaikh
            </a>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={PROJECT_LINKS.repo}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-white/35 hover:bg-white hover:text-black"
          >
            <Github className="h-3.5 w-3.5" />
            GitHub Repo
            <ArrowUpRight className="h-3 w-3 opacity-70" />
          </a>
          <a
            href={PROJECT_LINKS.github}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] px-3 py-1.5 font-mono text-xs text-zinc-400 transition-colors hover:border-white/25 hover:text-white"
          >
            @Ismail-dcode
          </a>
          <a
            href={PROJECT_LINKS.portfolio}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] px-3 py-1.5 text-xs font-medium text-zinc-400 transition-colors hover:border-white/25 hover:text-white"
          >
            <Globe className="h-3.5 w-3.5" />
            Portfolio
          </a>
        </div>
      </div>
    </footer>
  );
}
