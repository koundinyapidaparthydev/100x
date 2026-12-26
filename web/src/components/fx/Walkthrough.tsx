import { useRef } from 'react';
import { Play } from 'lucide-react';

/** Chapter times match the recorded video (seconds). */
const CHAPTERS = [
  { at: 0, title: 'Pick a public issue', text: 'Open Try demo, paste a public GitHub issue link and set what may be shared.' },
  { at: 8, title: 'Inspect what will be shared', text: 'A filtered preview lists the issue text and files. Nothing runs until you approve it.' },
  { at: 16, title: 'Watch the isolated run', text: 'Progress moves through inspect, build and review.' },
  { at: 26, title: 'Read the result', text: 'See the proposed diff, the check summary and the independent AI review. Nothing is pushed.' },
  { at: 34, title: 'Triage in the sample project', text: 'In the browser sandbox, send a ticket to AI, edit the draft and approve it.' },
];

export function Walkthrough({ headingLevel = 2 }: { headingLevel?: 2 | 3 }) {
  const video = useRef<HTMLVideoElement>(null);
  const Heading = headingLevel === 2 ? 'h2' : 'h3';

  function jump(at: number) {
    const el = video.current;
    if (!el) return;
    const seek = () => { el.currentTime = at; };
    if (el.readyState) seek();
    else { el.addEventListener('loadedmetadata', seek, { once: true }); el.load(); }
    void el.play().catch(() => undefined);
  }

  return (
    <section id="walkthrough" className="rounded-2xl border border-outline-variant/70 bg-surface p-4 text-left text-on-surface shadow-card sm:p-6" aria-labelledby="walkthrough-title">
      <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">Under a minute · no sound</p>
      <Heading id="walkthrough-title" className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">How it works</Heading>
      <p className="mt-1 text-sm text-on-surface-variant">Recorded from this app. The repository review shown is a sample run with prepared data, not a live model call.</p>
      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <video ref={video} className="aspect-video w-full self-start rounded-xl border border-outline-variant bg-surface-container" controls muted playsInline preload="none" poster="/media/100x-how-it-works.jpg" aria-label="How 100x works, captioned walkthrough">
          <source src="/media/100x-how-it-works.webm" type="video/webm" />
          <source src="/media/100x-how-it-works.mp4" type="video/mp4" />
          <a href="/media/100x-how-it-works.mp4">Download the walkthrough video</a>
        </video>
        <ol className="flex flex-col gap-1.5" aria-label="Text walkthrough">
          {CHAPTERS.map((chapter, index) => (
            <li key={chapter.title}>
              <button type="button" onClick={() => jump(chapter.at)} className="group flex w-full gap-3 rounded-xl border border-outline-variant/60 bg-surface-container-lowest p-3 text-left transition-colors hover:border-primary hover:bg-primary-container/40">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary-container text-xs font-semibold text-on-primary-container">{index + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2 text-sm font-semibold">{chapter.title}<span className="inline-flex items-center gap-1 font-mono text-[11px] text-on-surface-variant"><Play size={10} />0:{String(chapter.at).padStart(2, '0')}</span></span>
                  <span className="mt-0.5 block text-xs leading-5 text-on-surface-variant">{chapter.text}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
