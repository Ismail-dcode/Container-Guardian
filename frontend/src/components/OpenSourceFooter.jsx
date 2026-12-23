import React from 'react';
import { ExternalLink, Github, Globe, Heart } from 'lucide-react';

export const PROJECT_LINKS = {
  repo: 'https://github.com/Ismail-dcode/Container-Guardian',
  github: 'https://github.com/Ismail-dcode',
  portfolio: 'https://www.ismailshaikh.in/#work',
};

export function OpenSourceFooter() {
  return (
    <footer className="mt-12 border-t border-white/[0.06] pt-6 pb-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
            <span>Container-Guardian</span>
            <span className="rounded-full border border-sky-500/25 bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-sky-300">
              Open Source
            </span>
          </div>
          <p className="max-w-xl text-xs leading-relaxed text-slate-500">
            Built for the self-hosting and DevOps community — lightweight, transparent, single-container
            Docker &amp; Linux observability. Developed with{' '}
            <Heart className="inline h-3 w-3 text-rose-400/90 align-[-1px]" /> by{' '}
            <a
              href={PROJECT_LINKS.portfolio}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-slate-300 transition-colors hover:text-sky-400"
            >
              Ismail Shaikh
            </a>
            . Contributions, issues, and stars are welcome on GitHub.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={PROJECT_LINKS.repo}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-1.5 text-xs font-medium text-slate-300 transition-all hover:border-sky-500/35 hover:bg-sky-500/10 hover:text-sky-300"
          >
            <Github className="h-3.5 w-3.5" />
            Source Repo
            <ExternalLink className="h-3 w-3 opacity-60" />
          </a>
          <a
            href={PROJECT_LINKS.github}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-1.5 text-xs font-medium text-slate-400 transition-all hover:border-white/[0.18] hover:text-slate-200"
          >
            @Ismail-dcode
          </a>
          <a
            href={PROJECT_LINKS.portfolio}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-1.5 text-xs font-medium text-slate-400 transition-all hover:border-white/[0.18] hover:text-slate-200"
          >
            <Globe className="h-3.5 w-3.5" />
            Portfolio
          </a>
        </div>
      </div>
    </footer>
  );
}
