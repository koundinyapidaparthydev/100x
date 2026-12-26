import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react';
import { Check, Inbox, Pause, Play, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';

const STEPS = [
  { label: 'Triage', title: 'A ticket arrives and a person picks the path', icon: Inbox, chip: 'Send to AI', tone: 'surface-butter' },
  { label: 'Clear PII', title: 'Personal data is redacted before any model call', icon: ShieldCheck, chip: '2 values redacted', tone: 'surface-blush' },
  { label: 'Draft', title: 'A draft is prepared from the cleared text only', icon: Sparkles, chip: 'Draft ready', tone: 'surface-mint' },
  { label: 'Review', title: 'A person edits, approves or rejects', icon: UserCheck, chip: 'Approved by reviewer', tone: 'surface-mint' },
] as const;

function Secret({ masked, value, token }: { masked: boolean; value: string; token: string }) {
  return (
    <motion.span
      key={masked ? token : value}
      initial={{ opacity: 0, filter: 'blur(5px)' }}
      animate={{ opacity: 1, filter: 'blur(0px)' }}
      className={`rounded px-1.5 py-0.5 font-mono text-[0.85em] ${masked ? 'surface-mint' : 'surface-blush'}`}
    >
      {masked ? token : value}
    </motion.span>
  );
}

/** Looping, pausable illustration of one ticket moving through the governed path. */
export function TicketJourney() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.3 });
  const reduced = useReducedMotion();
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const running = playing && inView && !reduced;

  useEffect(() => {
    if (!running) return;
    const id = window.setTimeout(() => setStep((current) => (current + 1) % STEPS.length), 2800);
    return () => window.clearTimeout(id);
  }, [running, step]);

  const active = STEPS[step];
  const masked = step > 0;

  return (
    <div ref={ref} className="rounded-2xl border border-outline-variant/70 bg-surface/90 p-4 shadow-elevated sm:p-6" data-testid="ticket-journey">
      <div className="flex items-center justify-between gap-3">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-on-surface-variant">Follow one ticket · illustration</p>
        {!reduced && (
          <button type="button" onClick={() => setPlaying((v) => !v)} className="inline-flex min-h-9 items-center gap-1.5 rounded-chip border border-outline-variant px-3 text-xs font-semibold hover:bg-surface-container">
            {playing ? <Pause size={13} /> : <Play size={13} />} {playing ? 'Pause' : 'Play'}
          </button>
        )}
      </div>

      <ol className="mt-4 grid grid-cols-4 gap-1.5 sm:gap-3">
        {STEPS.map((item, index) => {
          const Icon = index < step ? Check : item.icon;
          return (
            <li key={item.label}>
              <button type="button" aria-current={index === step ? 'step' : undefined} onClick={() => { setStep(index); setPlaying(false); }} className="flex w-full flex-col items-center gap-2 rounded-xl py-2 text-center">
                <span className={`relative grid h-11 w-11 place-items-center rounded-full border transition-colors duration-300 ${index <= step ? 'border-primary bg-primary text-on-primary' : 'border-outline-variant bg-surface text-on-surface-variant'}`}>
                  {index === step && running && <motion.span className="absolute inset-0 rounded-full border-2 border-primary" animate={{ scale: [1, 1.45], opacity: [0.7, 0] }} transition={{ duration: 1.4, repeat: Infinity }} />}
                  <Icon size={19} />
                </span>
                <span className="text-xs font-semibold">{item.label}</span>
              </button>
              <span className="block h-1 overflow-hidden rounded-full bg-surface-container-high">
                <motion.span className="block h-full bg-primary" initial={false} animate={{ width: index <= step ? '100%' : '0%' }} transition={{ duration: 0.5 }} />
              </span>
            </li>
          );
        })}
      </ol>

      <div className="mt-5 min-h-[168px] rounded-xl border border-outline-variant/60 bg-surface-container-lowest p-4 text-left sm:min-h-[132px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono text-[11px] font-semibold text-on-surface-variant">PROJ-184 · Sample ticket</p>
          <AnimatePresence mode="wait">
            <motion.span key={step} initial={{ opacity: 0, y: -8, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.25 }} className={`rounded-chip px-2.5 py-1 text-[11px] font-semibold ${active.tone}`}>
              {active.chip}
            </motion.span>
          </AnimatePresence>
        </div>
        <p className="mt-2 text-base font-semibold">{active.title}</p>
        <p className="mt-2 text-sm leading-7 text-on-surface-variant">
          “Login expires too early for <Secret masked={masked} value="jordan@example.com" token="[EMAIL]" />, call back on{' '}
          <Secret masked={masked} value="415-555-0134" token="[PHONE]" />.”
        </p>
      </div>
    </div>
  );
}
