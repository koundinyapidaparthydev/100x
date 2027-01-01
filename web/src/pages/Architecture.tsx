import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Pause, Play } from 'lucide-react';
import { MarketingShell, MarketingWidth } from '../components/landing';
import { Reveal } from '../components/fx';
import { MermaidDiagram } from '../components/architecture/MermaidDiagram';
import { COMPONENTS, DIAGRAMS, LEGEND, PLANNED, RULES, STATUS, type Status } from '../lib/architectureContent';
import '../components/architecture/architecture.css';
import hld from '../../../docs/HLD.md?raw';
import lld from '../../../docs/LLD.md?raw';

/** Each `## title` in a design document, with its first diagram. */
const designs = (source: string) => [...source.matchAll(/^## (.+)\n((?:(?!^## )[\s\S])*?)```mermaid\n([\s\S]*?)```/gm)]
  .map(([, title, text, chart]) => ({ title, text: text.trim(), chart }));
const HLD = designs(hld);
const LLD = designs(lld);

const SECTIONS = [
  ['walkthrough', 'Video'],
  ['hld', 'HLD'],
  ['lld', 'LLD'],
  ['live', 'Live demo'],
  ['flow', 'Review flow'],
  ['sandbox', 'Sample workspace'],
  ['product', 'Product foundation'],
  ['design', 'Design'],
  ['planned', 'Planned'],
] as const;

function Badge({ status }: { status: Status }) {
  return <span className={`inline-flex shrink-0 items-center rounded-chip px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] ${STATUS[status].tone}`}>{STATUS[status].label}</span>;
}

function Section({ id, status, title, intro, children }: { id: string; status: Status; title: string; intro: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-6 border-t border-outline-variant/60 py-12">
      <Reveal>
        <Badge status={status} />
        <h2 id={`${id}-title`} className="mt-3 font-serif text-3xl tracking-tight sm:text-4xl">{title}</h2>
        <p className="mt-2 max-w-3xl text-base leading-7 text-on-surface-variant">{intro}</p>
      </Reveal>
      <Reveal delay={0.1}>{children}</Reveal>
    </section>
  );
}

export default function Architecture() {
  const [moving, setMoving] = useState(true);

  return (
    <MarketingShell testId="architecture-page">
      <MarketingWidth as="main" className={moving ? '' : 'arch-still'}>
        <header className="py-10 text-center sm:py-14">
          <Reveal>
            <p className="text-sm font-semibold tracking-tight text-primary">Architecture</p>
            <h1 className="mt-2 font-serif text-4xl tracking-tight sm:text-5xl">How 100x is put together. <span className="fx-ink">And how far it is.</span></h1>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-on-surface-variant sm:text-lg sm:leading-8">
              The public repository-review demo is a real, bounded flow. It does not yet go through the broader product backend. Each part below says which is which.
            </p>
          </Reveal>
          <ul className="mx-auto mt-8 grid max-w-4xl gap-3 text-left sm:grid-cols-3">
            {LEGEND.map((key, i) => (
              <li key={key}>
                <Reveal delay={0.1 + i * 0.08} className="h-full rounded-2xl border border-outline-variant/70 bg-surface-container-lowest p-4">
                  <Badge status={key} />
                  <p className="mt-2 text-sm leading-6 text-on-surface-variant">{STATUS[key].meaning}</p>
                </Reveal>
              </li>
            ))}
          </ul>
          <nav aria-label="On this page" className="mt-6 flex flex-wrap justify-center gap-2">
            {SECTIONS.map(([id, label]) => (
              <a key={id} href={`#${id}`} className="rounded-chip border border-outline-variant bg-surface px-3.5 py-2 text-sm font-semibold hover:border-primary">{label}</a>
            ))}
            <button type="button" aria-pressed={!moving} onClick={() => setMoving((v) => !v)} className="inline-flex items-center gap-1.5 rounded-chip border border-outline-variant bg-surface px-3.5 py-2 text-sm font-semibold motion-reduce:hidden">
              {moving ? <Pause size={14} /> : <Play size={14} />} {moving ? 'Pause motion' : 'Play motion'}
            </button>
          </nav>
        </header>

        <Section id="walkthrough" status="repo" title="Watch how it works" intro="A narrated walkthrough of the high-level and low-level design below.">
          <video controls preload="none" playsInline poster="/media/100x-architecture.jpg" aria-label="Narrated design walkthrough" className="mt-6 aspect-video w-full rounded-2xl border border-outline-variant bg-black">
            <source src="/media/100x-architecture.webm" type="video/webm" />
            <source src="/media/100x-architecture.mp4" type="video/mp4" />
            <track kind="captions" src="/media/100x-architecture.vtt" srcLang="en" label="English" />
          </video>
        </Section>

        {([['hld', 'High-level design', HLD], ['lld', 'Low-level design', LLD]] as const).map(([id, title, parts]) => (
          <Section key={id} id={id} status="repo" title={title} intro="Drawn from the code. The MCP connector is deployed; the broader product backend runs locally.">
            {parts.map((part) => (
              <div key={part.title}>
                <h3 className="mt-10 text-xl font-semibold">{part.title}</h3>
                {part.text && <p className="mt-1 max-w-3xl text-sm leading-6 text-on-surface-variant">{part.text}</p>}
                <MermaidDiagram chart={part.chart} label={part.title} description={part.text || `${part.title} diagram`} />
              </div>
            ))}
          </Section>
        ))}

        <Section id="live" status="live" title="Public repository-review demo" intro="The Try demo page. A browser app on static hosting talks to a small edge service, which forwards approved work to an isolated review service.">
          <MermaidDiagram {...DIAGRAMS.live} />
        </Section>

        <Section id="flow" status="live" title="One review, step by step" intro="The order matters: you see the exact filtered content first, and nothing is sent to a model until you approve it.">
          <MermaidDiagram {...DIAGRAMS.sequence} />
        </Section>

        <Section id="sandbox" status="sandbox" title="Sample workspace in your browser" intro="The sample project runs the product’s own API routes inside the page, against sample data held in this browser tab. No server, model or board is contacted.">
          <MermaidDiagram {...DIAGRAMS.sandbox} />
          <Link to="/projects/MVP" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">Open the sample project <ArrowRight size={15} /></Link>
        </Section>

        <Section id="product" status="repo" title="Product foundation" intro="API, orchestrator and web and mobile clients exist in the codebase and run locally. Model and board access default to sandbox implementations. This is not proof that a hosted product is running.">
          <MermaidDiagram {...DIAGRAMS.product} />
          <h3 className="mt-10 text-xl font-semibold">Shared request path</h3>
          <MermaidDiagram {...DIAGRAMS.spine} />
        </Section>

        <Section id="design" status="repo" title="Components and design rules" intro="The target design has eight parts. The badge shows how much of each one exists today.">
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {COMPONENTS.map((item) => (
              <li key={item.name} className="fx-lift flex flex-col gap-2 rounded-2xl border border-outline-variant/70 bg-surface-container-lowest p-4">
                <Badge status={item.status} />
                <h3 className="text-base font-semibold">{item.name}</h3>
                <p className="text-sm leading-6 text-on-surface-variant">{item.text}</p>
              </li>
            ))}
          </ul>
          <h3 className="mt-10 text-xl font-semibold">Design rules</h3>
          <p className="mt-1 text-sm text-on-surface-variant">These are intentions the design holds itself to, not audited guarantees.</p>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {RULES.map((rule) => <li key={rule} className="rounded-xl border border-outline-variant/60 bg-surface px-4 py-3 text-sm">{rule}</li>)}
          </ul>
        </Section>

        <Section id="planned" status="planned" title="Not built yet" intro="Listed so the diagrams above are not read as more than they are.">
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {PLANNED.map((item) => <li key={item} className="rounded-2xl border border-dashed border-outline bg-surface/70 p-4 text-sm leading-6">{item}</li>)}
          </ul>
        </Section>
      </MarketingWidth>
    </MarketingShell>
  );
}
