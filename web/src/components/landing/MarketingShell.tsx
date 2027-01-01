import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { BrandLogo } from '../BrandLogo';
import { Button } from '../ui';
import { Aurora, ScrollProgress } from '../fx';
import { MarketingFooter } from './MarketingFooter';
import { MarketingWidth } from './MarketingWidth';

const NAV = [
  { to: '/how-it-works', label: 'How it works' },
  { to: '/features', label: 'Features' },
  { to: '/platforms', label: 'Platforms' },
  { to: '/connect-ai', label: 'Use with your AI' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/blog', label: 'Blog' },
  { to: '/architecture', label: 'Architecture' },
] as const;

function navClass(isActive: boolean) {
  return `rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
    isActive
      ? 'bg-primary-container text-on-primary-container'
      : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
  }`;
}

export function MarketingShell({
  children,
  testId,
}: {
  children: ReactNode;
  testId?: string;
}) {
  return (
    <div
      className="relative isolate flex min-h-screen flex-col bg-background text-on-surface"
      data-testid={testId}
    >
      <Aurora />
      <ScrollProgress />
      <MarketingWidth
        as="nav"
        className="relative z-10 flex items-center justify-between gap-4 py-4"
      >
        <Link to="/" className="inline-flex items-center" aria-label="100x home">
          <BrandLogo size={28} withWordmark wordmarkClassName="font-serif text-lg font-normal tracking-tight" />
        </Link>
        <div className="flex min-w-0 items-center justify-end gap-1 sm:gap-2">
          <div className="hidden items-center gap-0.5 xl:flex">
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} className={({ isActive }) => navClass(isActive)}>
                {item.label}
              </NavLink>
            ))}
          </div>
          <Link to={import.meta.env.VITE_PUBLIC_DEMO ? "/projects/MVP" : "/login"} className="hidden sm:inline-flex">
            <Button variant="quiet">{import.meta.env.VITE_PUBLIC_DEMO ? "Sample project" : "Log in"}</Button>
          </Link>
          <Link to={import.meta.env.VITE_PUBLIC_DEMO ? "/demo" : "/signup"}>
            <Button variant="primary">{import.meta.env.VITE_PUBLIC_DEMO ? "Try demo" : "Sign up"}</Button>
          </Link>
        </div>
      </MarketingWidth>

      <MarketingWidth className="relative z-10 flex shrink-0 gap-1 overflow-x-auto pb-2 xl:hidden">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `shrink-0 ${navClass(isActive)} py-1.5`}
          >
            {item.label}
          </NavLink>
        ))}
        <Link to={import.meta.env.VITE_PUBLIC_DEMO ? "/projects/MVP" : "/login"} className={`shrink-0 ${navClass(false)} py-1.5 sm:hidden`}>
          {import.meta.env.VITE_PUBLIC_DEMO ? "Sample project" : "Log in"}
        </Link>
      </MarketingWidth>

      <div className="relative z-10 flex-1">{children}</div>
      <div className="relative z-10">
        <MarketingFooter />
      </div>
    </div>
  );
}
