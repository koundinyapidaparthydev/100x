import { useEffect, useId, useRef, useState } from 'react';
import { useInView } from 'motion/react';

/** Mermaid is bundled and loaded only when a diagram nears the viewport. */
let loader: Promise<typeof import('mermaid')['default']> | null = null;
function loadMermaid() {
  loader ??= import('mermaid').then(async ({ default: mermaid }) => {
    await document.fonts?.ready;
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: 'base',
      fontFamily: "'Hanken Grotesk', ui-sans-serif, system-ui, sans-serif",
      themeVariables: {
        fontSize: '15px',
        background: '#fffef9',
        primaryColor: '#e5e8f7',
        primaryBorderColor: '#4f63b6',
        primaryTextColor: '#262522',
        secondaryColor: '#d8efe4',
        tertiaryColor: '#f5ecc4',
        lineColor: '#4f63b6',
        textColor: '#262522',
        actorBkg: '#e5e8f7',
        actorBorder: '#4f63b6',
        noteBkgColor: '#f5ecc4',
        noteBorderColor: '#9a7420',
        edgeLabelBackground: '#fffef9',
      },
    });
    return mermaid;
  });
  return loader;
}

export function MermaidDiagram({ chart, label, description }: { chart: string; label: string; description: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const near = useInView(ref, { once: true, margin: '300px' });
  const id = `mmd-${useId().replace(/[^a-z0-9]/gi, '')}`;
  const [svg, setSvg] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!near) return;
    let cancelled = false;
    loadMermaid()
      .then((mermaid) => mermaid.render(id, chart))
      .then((result) => { if (!cancelled) setSvg(result.svg); })
      .catch((error) => { console.warn('Diagram failed to render', error); if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [near, chart, id]);

  return (
    <figure className="mt-4">
      <div ref={ref} className="arch-diagram" tabIndex={0} role="group" aria-label={`${label} diagram, scrollable`} data-rendered={svg ? 'true' : 'false'}>
        {svg ? <div dangerouslySetInnerHTML={{ __html: svg }} /> : <p className="py-16 text-center text-sm text-on-surface-variant">{failed ? 'The diagram could not be drawn. The description below covers it.' : 'Drawing diagram…'}</p>}
      </div>
      <figcaption className="mt-2 text-sm leading-6 text-on-surface-variant">{description}</figcaption>
    </figure>
  );
}
