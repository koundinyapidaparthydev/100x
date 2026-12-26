import type { ReactNode } from 'react';
import { BrandLogo } from '../../src/components/BrandLogo';
import { Aurora, Reveal, ScrollProgress } from '../../src/components/fx';
import { Walkthrough } from '../../src/components/fx/Walkthrough';

/* Plain anchors: this entry is mounted outside the app router, so links reload the page. */
const LINKS = [
  { href: '/how-it-works', label: 'How it works' },
  { href: '/architecture', label: 'Architecture' },
  { href: '/projects/MVP', label: 'Sample project' },
];

export function DemoChrome({ children }: { children: ReactNode }) {
  return (
    <div className="rr-page">
      <Aurora />
      <ScrollProgress />
      <nav className="rr-nav" aria-label="Site">
        <a href="/" aria-label="100x home"><BrandLogo size={28} withWordmark wordmarkClassName="font-serif text-lg font-normal tracking-tight" /></a>
        <div>{LINKS.map((link) => <a key={link.href} className="rr-navlink" href={link.href}>{link.label}</a>)}</div>
      </nav>
      {children}
      <div className="rr-below">
        <Reveal><Walkthrough /></Reveal>
      </div>
      <footer className="rr-footer">
        <span>100x · Boards stay the system of record.</span>
        <span><a href="/">Home</a><a href="/architecture">Architecture</a><a href="/how-it-works">How it works</a></span>
      </footer>
    </div>
  );
}
