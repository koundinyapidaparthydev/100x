import { useEffect, useRef, useState, type ReactNode } from 'react';
import { animate, motion, useInView, useReducedMotion, useScroll } from 'motion/react';

export function Aurora() {
  return <div className="fx-aurora" aria-hidden="true"><i /><i /><i /></div>;
}

export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  return <motion.div className="fx-progress" style={{ scaleX: scrollYProgress }} aria-hidden="true" />;
}

export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

/** Counts up once when scrolled into view. Screen readers get the final value. */
export function CountUp({ value, suffix = '', decimals = 0 }: { value: number; suffix?: string; decimals?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (!inView) return;
    if (reduced) {
      setShown(value);
      return;
    }
    const controls = animate(0, value, { duration: 1.3, ease: [0.22, 1, 0.36, 1], onUpdate: setShown });
    return () => controls.stop();
  }, [inView, reduced, value]);

  return (
    <span ref={ref}>
      <span aria-hidden="true">{shown.toFixed(decimals)}{suffix}</span>
      <span className="sr-only">{value.toFixed(decimals)}{suffix}</span>
    </span>
  );
}

export function Marquee({ items, label }: { items: { id: string; name: string; logo: string }[]; label: string }) {
  const list = (hidden: boolean) => (
    <ul aria-hidden={hidden || undefined} aria-label={hidden ? undefined : label}>
      {items.map((item) => (
        <li key={item.id} className="flex shrink-0 items-center gap-2 rounded-chip border border-outline-variant/70 bg-surface-container-lowest/90 px-3.5 py-2 text-sm font-semibold shadow-xs">
          <img src={item.logo} alt="" className="h-5 w-5 object-contain" />
          {item.name}
        </li>
      ))}
    </ul>
  );
  return <div className="fx-marquee py-1"><div>{list(false)}{list(true)}</div></div>;
}
