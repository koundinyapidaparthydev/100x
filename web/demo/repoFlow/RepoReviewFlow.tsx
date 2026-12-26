import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { AlertTriangle, ArrowRight, Check, ChevronDown, Cloud, Code2, Github, LoaderCircle, LockKeyhole, ScanEye, ShieldCheck } from 'lucide-react';
import './repo-review-flow.css';

type SharePolicy = {
  excludePaths: string[];
  allowIssueText: boolean;
  allowSourceFiles: boolean;
};

type PreviewFile = { path: string; content: string };
type PreviewResponse = {
  previewId: string;
  issueTitle: string;
  sanitizedIssueText: string;
  sourceFiles: PreviewFile[];
  redactionCount: number;
  excludedFiles: string[];
  totalBytes: number;
};

type RunResult = {
  commitHash?: string;
  diff?: string;
  testSummary?: string;
  aiReview?: string;
};
type RunEvent = {
  stage: string;
  status: 'queued' | 'running' | 'done' | 'failed';
  summary: string;
  detail?: string;
  result?: RunResult;
};

type Props = { apiBase?: string };

function resultFiles(diff = ''): string[] {
  return [...diff.matchAll(/^diff --git a\/(.+?) b\/(.+?)$/gm)].map(([, oldPath, newPath]) => oldPath === newPath ? oldPath : newPath).filter((path): path is string => Boolean(path));
}

function reviewVerdict(review = ''): { label: string; note: string; tone: 'approve' | 'changes' | 'uncertain' | 'none' } {
  const separator = review.indexOf(':');
  const rawLabel = separator >= 0 ? review.slice(0, separator).trim() : '';
  const note = separator >= 0 ? review.slice(separator + 1).trim() : review.trim();
  const label = rawLabel === 'approve' ? 'Looks good' : rawLabel === 'changes_requested' ? 'Changes requested' : rawLabel === 'uncertain' ? 'Needs a closer look' : rawLabel || 'AI review';
  const tone = rawLabel === 'approve' ? 'approve' : rawLabel === 'changes_requested' ? 'changes' : rawLabel === 'uncertain' ? 'uncertain' : rawLabel ? 'uncertain' : 'none';
  return { label, note, tone };
}

const DEFAULT_EXCLUDES = '.env*\n**/*secret*\n**/*credential*\n**/*.pem\n**/*.key\n**/id_rsa';
type ReviewPhase = { key: string; label: string; description: string; events: readonly string[]; icon: typeof ScanEye };
const REVIEW_PHASES: readonly ReviewPhase[] = [
  { key: 'inspect', label: 'Inspect', description: 'Issue, repository and sharing rules', events: ['queued', 'checkout', 'guardrails', 'analysis'], icon: ScanEye },
  { key: 'build', label: 'Build', description: 'Proposed change, checks and local commit', events: ['patch', 'checks', 'commit'], icon: Code2 },
  { key: 'review', label: 'Review', description: 'Independent AI review', events: ['review'], icon: ShieldCheck },
] as const;

function CloudRunView({ events, busy, done, failed }: { events: RunEvent[]; busy: boolean; done: boolean; failed: boolean }) {
  const current = events.at(-1);
  const currentIndex = Math.max(0, REVIEW_PHASES.findIndex((phase) => phase.events.includes(current?.stage || '')));
  const status = failed ? 'stopped' : done ? 'complete' : busy ? 'live' : 'ready';
  const headline = failed ? 'Run paused' : done ? 'Review is ready' : busy ? `${REVIEW_PHASES[currentIndex].label} in progress` : 'Ready to run';
  const detail = failed ? current?.summary || 'The run stopped safely.' : done ? 'Your change is ready for a human review' : current?.summary || 'Waiting for the isolated runner';
  const completedCount = events.filter((event) => event.status === 'done').length;
  const runPercent = done ? 100 : failed ? Math.max(8, currentIndex * 50) : busy ? Math.min(94, Math.max(7, currentIndex * 34 + (current?.status === 'running' ? 12 : 28))) : 0;
  const phaseNumber = done ? 3 : busy || failed ? Math.min(currentIndex + 1, 3) : 0;

  return <div className={`rr-cloud-wrap rr-cloud-${status}`}>
    <div className="rr-cloud-scene" aria-label={`Cloud run ${status}: ${headline}. ${detail}`}>
      <div className="rr-console-head">
        <div className="rr-console-title"><span className="rr-cloud-symbol"><Cloud size={21} strokeWidth={1.8} /></span><div><span className="rr-console-kicker">ISOLATED REPOSITORY RUN</span><strong>{headline}</strong></div></div>
        <div className={`rr-console-status${failed ? ' is-failed' : done ? ' is-done' : ''}`}><i />{done ? 'COMPLETE' : failed ? 'PAUSED' : busy ? 'LIVE' : 'READY'}</div>
      </div>
      <div className="rr-live-summary"><span className="rr-summary-pulse" /><p>{detail}</p><span className="rr-event-count">{completedCount} {completedCount === 1 ? 'update' : 'updates'}</span></div>

      <div className="rr-system-map" aria-label="GitHub issue to Cloud Run sandbox to Vertex AI review">
        <div className={`rr-map-node${events.some((event) => ['checkout', 'guardrails'].includes(event.stage) && event.status === 'done') ? ' is-reached' : ''}`}>
          <span className="rr-map-glyph"><Github size={18} /></span><strong>GitHub</strong><small>Issue + files</small>
        </div>
        <div className={`rr-map-link${busy && currentIndex === 0 ? ' is-flowing' : ''}${currentIndex > 0 || done ? ' is-complete' : ''}`}><span /></div>
        <div className={`rr-map-node${currentIndex === 1 || currentIndex === 0 && current?.stage === 'analysis' ? ' is-active' : ''}${currentIndex > 1 || done ? ' is-reached' : ''}`}>
          <span className="rr-map-glyph"><Code2 size={18} /></span><strong>Cloud Run</strong><small>AI + sandbox</small>
        </div>
        <div className={`rr-map-link${busy && currentIndex === 2 ? ' is-flowing' : ''}${done ? ' is-complete' : ''}`}><span /></div>
        <div className={`rr-map-node${currentIndex === 2 && busy ? ' is-active' : ''}${done ? ' is-reached' : ''}`}>
          <span className="rr-map-glyph"><ShieldCheck size={18} /></span><strong>Vertex AI</strong><small>Diff review</small>
        </div>
      </div>

      <div className="rr-phase-heading"><span>RUN PROGRESS</span><span>{phaseNumber ? `PHASE ${phaseNumber} OF 3` : 'READY'}</span></div>
      <div className="rr-phase-grid">
        {REVIEW_PHASES.map(({ key, label, description, events: phaseEvents, icon: Icon }, index) => {
          const phaseUpdates = events.filter((item) => phaseEvents.includes(item.stage));
          const phaseFailed = failed && phaseUpdates.some((item) => item.status === 'failed');
          const passed = done || (!failed && index < currentIndex);
          const active = !done && !failed && busy && index === currentIndex;
          return <div key={key} className={`rr-phase${passed ? ' is-done' : ''}${active ? ' is-active' : ''}${phaseFailed ? ' is-failed' : ''}`}>
            <span className="rr-phase-icon">{passed ? <Check size={17} strokeWidth={2.3} /> : <Icon size={18} strokeWidth={1.8} />}</span>
            <span className="rr-phase-copy"><strong>{label}</strong><small>{phaseFailed ? 'Needs attention' : passed ? 'Complete' : active ? 'In progress' : description}</small></span>
            {active && <span className="rr-phase-live">LIVE</span>}
          </div>;
        })}
      </div>
      <div className="rr-progress-track" aria-hidden="true"><span style={{ '--rr-run-percent': `${runPercent}%` } as CSSProperties} /></div>
    </div>
    <div className="rr-cloud-caption"><span><LockKeyhole size={13} /> Temporary isolated workspace</span><span>Nothing is pushed to GitHub</span></div>
  </div>;
}

function readableError(error: unknown) {
  if (error instanceof Error && error.message) return error.message;
  return 'Could not reach the repository review service.';
}

function responseMessage(response: Response, body: unknown) {
  if (body && typeof body === 'object' && 'error' in body && typeof body.error === 'string') return body.error;
  if (response.status === 404 || response.status === 502 || response.status === 503) {
    return 'The live repository review service is not connected to this page yet.';
  }
  return `The review service returned an error (${response.status}).`;
}

export function RepoReviewFlow({ apiBase = '' }: Props) {
  const [sessionToken, setSessionToken] = useState(() => sessionStorage.getItem('100x-repo-session') || '');
  const [issueUrl, setIssueUrl] = useState('https://github.com/github/docs/issues/47462');
  const [excludeText, setExcludeText] = useState(DEFAULT_EXCLUDES);
  const [allowIssueText, setAllowIssueText] = useState(true);
  const [allowSourceFiles, setAllowSourceFiles] = useState(true);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [previewExpanded, setPreviewExpanded] = useState(false);
  const [approved, setApproved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [events, setEvents] = useState<RunEvent[]>([]);
  const [result, setResult] = useState<RunResult | null>(null);
  const streamRef = useRef<AbortController | null>(null);
  const progressRef = useRef<HTMLElement | null>(null);
  const autoFocusedRunRef = useRef(false);

  useEffect(() => () => {
    // Close the stream when the user leaves this screen.
    streamRef.current?.abort();
  }, []);

  useEffect(() => {
    const token = new URLSearchParams(window.location.hash.slice(1)).get('demo_session');
    if (!token) return;
    sessionStorage.setItem('100x-repo-session', token);
    setSessionToken(token);
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }, []);

  useEffect(() => {
    if (!busy || events.length === 0 || autoFocusedRunRef.current) return;
    autoFocusedRunRef.current = true;
    requestAnimationFrame(() => progressRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }, [busy, events.length]);

  function beginSession() {
    if (!apiBase) return;
    const returnUrl = window.location.origin + window.location.pathname + window.location.search;
    window.location.assign(`${apiBase}/session?return=${encodeURIComponent(returnUrl)}`);
  }


  function policy(): SharePolicy {
    return {
      excludePaths: excludeText.split('\n').map((path) => path.trim()).filter(Boolean).slice(0, 30),
      allowIssueText,
      allowSourceFiles,
    };
  }

  async function createPreview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!sessionToken) {
      beginSession();
      return;
    }
    setBusy(true);
    setError('');
    setPreview(null);
    setApproved(false);
    setResult(null);
    setEvents([]);
    try {
      const response = await fetch(`${apiBase}/api/repo-jobs/preview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionToken}` },
        body: JSON.stringify({ issueUrl, sharePolicy: policy() }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(responseMessage(response, body));
      if (!body || typeof body.previewId !== 'string' || !Array.isArray(body.sourceFiles)) {
        throw new Error('The service returned an incomplete sharing preview. Nothing was sent to AI.');
      }
      setPreview(body as PreviewResponse);
      setPreviewExpanded(false);
    } catch (cause) {
      setError(readableError(cause));
    } finally {
      setBusy(false);
    }
  }

  async function startRun() {
    if (!preview || !approved) return;
    if (!allowIssueText) {
      setError('Allow the issue title and description to generate a focused fix. The preview stays in this browser until you approve the run.');
      return;
    }
    setBusy(true);
    setError('');
    setPreviewExpanded(false);
    autoFocusedRunRef.current = false;
    setEvents([{ stage: 'queued', status: 'queued', summary: 'Submitting the approved review.' }]);
    const controller = new AbortController();
    streamRef.current = controller;
    try {
      const response = await fetch(`${apiBase}/api/repo-jobs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionToken}` },
        body: JSON.stringify({ issueUrl, previewId: preview.previewId, sharePolicy: policy(), approvedToShare: true }),
        signal: controller.signal,
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        if (response.status === 401) {
          sessionStorage.removeItem('100x-repo-session');
          setSessionToken('');
        }
        throw new Error(responseMessage(response, body));
      }
      if (!response.body) throw new Error('The service returned no live progress stream.');
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let terminal = false;
      const processFrame = (frame: string) => {
        const data = frame.split(/\r?\n/).filter((line) => line.startsWith('data:')).map((line) => line.slice(5).trim()).join('\n');
        if (!data || data === '[DONE]') return;
        const update = JSON.parse(data) as RunEvent;
        setEvents((current) => [...current.filter((item) => item.stage !== update.stage || item.status === 'done'), update]);
        if (update.result) setResult(update.result);
        // Stages report their own 'done'; only the final event (or a result) ends the run.
        if (update.status === 'failed' || (update.status === 'done' && (update.stage === 'done' || update.result))) {
          terminal = true;
          if (update.status === 'failed') setError(update.summary || 'The repository review stopped.');
        }
      };
      while (true) {
        const { value, done: streamDone } = await reader.read();
        buffer += decoder.decode(value, { stream: !streamDone });
        const frames = buffer.split(/\r?\n\r?\n/);
        buffer = frames.pop() || '';
        for (const frame of frames) processFrame(frame);
        if (streamDone) break;
      }
      if (buffer.trim()) processFrame(buffer);
      if (!terminal) {
        setError('The live progress stream ended before the review reported a result.');
      }
      streamRef.current = null;
      setBusy(false);
    } catch (cause) {
      if ((cause as Error)?.name !== 'AbortError') {
        setBusy(false);
        setError(readableError(cause));
      }
      streamRef.current = null;
    }
  }

  const last = events.at(-1);
  const done = last?.status === 'done' && (last.stage === 'done' || Boolean(last.result));
  const failed = events.at(-1)?.status === 'failed';

  return <main className="rr-flow">
    <header className="rr-header">
      <div className="rr-eyebrow"><Github size={15} /> REPOSITORY REVIEW</div>
      <h1>From issue to <span className="fx-ink">reviewed change.</span></h1>
      <p>Watch a public GitHub issue move through an isolated review. <a href="#walkthrough">See a sample run first</a>.</p>
      <ol className="rr-preflight" aria-label="Review steps">
        {['Preview', 'Approve', 'Run', 'Review'].map((label, index) => <li key={label} style={{ '--rr-i': index } as CSSProperties}><span>{index + 1}</span>{label}</li>)}
      </ol>
    </header>

    <form className="rr-card" onSubmit={createPreview}>
      <label className="rr-label" htmlFor="rr-issue-url">GitHub issue URL</label>
      <input id="rr-issue-url" className="rr-input" type="url" required value={issueUrl} onChange={(event) => { setIssueUrl(event.target.value); setPreview(null); setApproved(false); }} placeholder="https://github.com/owner/repo/issues/123" disabled={busy} />
      <p className="rr-help">Public GitHub issue links only.</p>

      <div className="rr-section-head"><div><h2>Sharing rules</h2></div><ShieldCheck size={20} /></div>
      <div className="rr-share-grid">
        <label className="rr-check"><input type="checkbox" checked={allowIssueText} disabled={busy} onChange={(event) => { setAllowIssueText(event.target.checked); setPreview(null); setApproved(false); }} /><span><strong>Issue text</strong><small>Title and description</small></span></label>
        <label className="rr-check"><input type="checkbox" checked={allowSourceFiles} disabled={busy} onChange={(event) => { setAllowSourceFiles(event.target.checked); setPreview(null); setApproved(false); }} /><span><strong>Source files</strong><small>Selected and filtered</small></span></label>
      </div>
      <details className="rr-advanced">
        <summary>Advanced exclusions <ChevronDown size={15} /></summary>
        <label className="rr-label rr-exclude-label" htmlFor="rr-excludes">Paths to exclude</label>
        <textarea id="rr-excludes" className="rr-input rr-excludes" value={excludeText} disabled={busy} onChange={(event) => { setExcludeText(event.target.value); setPreview(null); setApproved(false); }} spellCheck={false} />
        <p className="rr-help">Credentials and private keys are filtered by default.</p>
      </details>

      {!preview && <>
        <button className="rr-primary" type="submit" disabled={busy || !issueUrl.trim()}>{busy ? <><LoaderCircle className="rr-spin" size={16} /> Preparing preview…</> : sessionToken ? <>Preview what will be shared <ArrowRight size={16} /></> : <>Start secure session to preview <ArrowRight size={16} /></>}</button>
        {!sessionToken && <p className="rr-session-hint">A short-lived session unlocks the preview.</p>}
      </>}
    </form>

    {error && <div className="rr-error" role="alert"><AlertTriangle size={18} /><span>{error}</span></div>}

    {preview && <section className="rr-card rr-preview" aria-labelledby="rr-preview-title">
      <div className="rr-section-head"><div><h2 id="rr-preview-title">Preview to AI</h2></div><LockKeyhole size={20} /></div>
      <p className="rr-help">Filtered on the server. Sent only after approval.</p>
      <div className="rr-preview-stats"><span>{preview.sourceFiles.length} source files</span><span>{Math.max(0, preview.redactionCount)} redactions</span><span>{Math.max(0, preview.totalBytes).toLocaleString()} bytes</span></div>
      <button type="button" className="rr-preview-toggle" aria-expanded={previewExpanded} onClick={() => setPreviewExpanded((open) => !open)}>
        {previewExpanded ? 'Hide files' : 'Inspect included files'} <ChevronDown className={previewExpanded ? 'rr-rotated' : ''} size={16} />
      </button>
      {previewExpanded && <div className="rr-preview-body">
        {allowIssueText && <article><h3>Issue</h3><strong>{preview.issueTitle}</strong><pre>{preview.sanitizedIssueText}</pre></article>}
        {preview.sourceFiles.map((file) => <article key={file.path}><h3>{file.path}</h3><pre>{file.content}</pre></article>)}
        {preview.excludedFiles?.length > 0 && <p className="rr-excluded">Excluded: {preview.excludedFiles.join(', ')}</p>}
      </div>}
      <label className="rr-consent"><input type="checkbox" checked={approved} onChange={(event) => setApproved(event.target.checked)} disabled={busy} /><span>I approve this preview for AI.</span></label>
      <button className="rr-primary" type="button" onClick={() => void startRun()} disabled={!approved || !allowIssueText || busy}>{busy ? <><LoaderCircle className="rr-spin" size={16} /> Starting…</> : <>Run review <ArrowRight size={16} /></>}</button>
    </section>}

    {events.length > 0 && <section ref={progressRef} className="rr-card rr-progress" aria-live="polite" aria-labelledby="rr-progress-title">
      <div className="rr-section-head"><div><h2 id="rr-progress-title">Live review</h2></div><span className={`rr-live ${done ? 'rr-live-done' : failed ? 'rr-live-failed' : ''}`}><i />{done ? 'Complete' : failed ? 'Stopped' : 'Live'}</span></div>
      <CloudRunView events={events} busy={busy} done={done} failed={failed} />
      {result && <div className="rr-result">
        {(() => {
          const files = resultFiles(result.diff);
          const review = reviewVerdict(result.aiReview);
          return <>
            <div className="rr-result-head">
              <div><span className="rr-result-kicker">RUN OUTPUT</span><h3>Suggested change</h3><p>{result.commitHash ? 'Saved as a local commit for your review.' : 'The run returned a review without a local commit.'}</p></div>
              <span className={`rr-result-verdict tone-${review.tone}`}><i />{review.label}</span>
            </div>
            <div className="rr-result-grid">
              <section className="rr-result-tile rr-result-commit"><span>LOCAL COMMIT</span><strong>{result.commitHash || 'Not created'}</strong><small>Isolated snapshot</small></section>
              <section className="rr-result-tile rr-result-checks"><span>CHECKS</span><strong>{result.testSummary || 'No check summary returned.'}</strong></section>
            </div>
            {result.aiReview && <section className={`rr-result-review tone-${review.tone}`}><span>INDEPENDENT AI REVIEW</span><p>{review.note || 'The review returned no summary.'}</p></section>}
            {files.length > 0 && <section className="rr-result-files"><div className="rr-result-subhead"><strong>Changed files</strong><span>{files.length}</span></div><ul>{files.map((file) => <li key={file}><Code2 size={14} /><code>{file}</code></li>)}</ul></section>}
            {result.diff && <details className="rr-diff-details"><summary><span>View proposed diff</span><ChevronDown size={16} /></summary><pre>{result.diff}</pre></details>}
            <p className="rr-no-push"><LockKeyhole size={14} /> Local only · Nothing pushed to GitHub</p>
          </>;
        })()}
      </div>}
      <p className="rr-safety-note">Human review required before any repository change.</p>
    </section>}
  </main>;
}

export default RepoReviewFlow;
