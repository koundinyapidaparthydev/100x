import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '../components/ui';
import { MarketingShell, MarketingWidth } from '../components/landing';
import { HUNDREDX_MCP_URL, HUNDREDX_SIGN_IN_READY } from '../lib/connectors';

const CLAUDE_CODE = `claude mcp add --transport http 100x ${HUNDREDX_MCP_URL}`;

const PROMPTS = [
  'Show my open 100x tickets and suggest which one AI should start.',
  'Import this public GitHub issue into 100x, write a draft and show it to me: <issue link>',
  'Show the drafts waiting for my review. I will tell you which to approve.',
];

function CopyField({ value, label }: { value: string; label: string }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setStatus('copied');
    } catch {
      setStatus('failed');
    }
  }
  return (
    <div className="mt-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <code className="min-w-0 flex-1 break-all rounded-lg border border-outline-variant bg-surface px-3 py-2.5 text-sm">{value}</code>
        <Button variant="secondary" onClick={copy} aria-label={`Copy ${label}`}>
          {status === 'copied' ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
          {status === 'copied' ? 'Copied' : 'Copy'}
        </Button>
      </div>
      <p role="status" className="mt-1 text-sm text-on-surface-variant">
        {status === 'failed' ? 'Could not copy. Select the text and copy it.' : ''}
      </p>
    </div>
  );
}

const heading = 'font-serif text-2xl tracking-tight text-on-surface';
const body = 'mt-3 text-base leading-7 text-on-surface-variant';

export default function ConnectAi() {
  return (
    <MarketingShell testId="connect-ai-page">
      <MarketingWidth as="main">
        <div className="mx-auto max-w-2xl py-10 sm:py-14">
          <h1 className="font-serif text-4xl tracking-tight text-on-surface sm:text-5xl">Use 100x from your own AI</h1>
          <p className="mt-4 text-lg leading-8 text-on-surface-variant">
            Your AI writes the draft. 100x masks personal data first, applies your rules and records each decision. You approve or reject.
          </p>

          {!HUNDREDX_SIGN_IN_READY && (
            <p role="status" className="mt-6 rounded-lg border border-butter/30 bg-butter-container px-4 py-3 text-base text-on-butter-container">
              Coming soon: GitHub sign-in isn't open yet, so connecting won't work today.
            </p>
          )}

          <section className="mt-10" aria-labelledby="connect-address">
            <h2 id="connect-address" className={heading}>Connector address</h2>
            <CopyField value={HUNDREDX_MCP_URL} label="connector address" />
          </section>

          <section className="mt-10" aria-labelledby="connect-claude">
            <h2 id="connect-claude" className={heading}>Claude</h2>
            <ol className={`${body} list-decimal space-y-1 pl-5`}>
              <li>Open Settings, then Connectors.</li>
              <li>Choose Add custom connector and paste the address.</li>
              <li>Select Connect and sign in with GitHub.</li>
            </ol>
          </section>

          <section className="mt-10" aria-labelledby="connect-code">
            <h2 id="connect-code" className={heading}>Claude Code</h2>
            <CopyField value={CLAUDE_CODE} label="Claude Code command" />
            <p className={body}>Then run <code>/mcp</code> in Claude Code and sign in with GitHub.</p>
          </section>

          <section className="mt-10" aria-labelledby="connect-try">
            <h2 id="connect-try" className={heading}>Try asking</h2>
            <ul className={`${body} space-y-3`}>
              {PROMPTS.map((prompt) => (
                <li key={prompt} className="rounded-lg bg-surface-container px-4 py-3">{prompt}</li>
              ))}
            </ul>
          </section>

          <section className="mt-10" aria-labelledby="connect-data">
            <h2 id="connect-data" className={heading}>Your data</h2>
            <ul className={`${body} list-disc space-y-2 pl-5`}>
              <li>Your workspace is private to your GitHub account and starts with three sample tickets.</li>
              <li>GitHub shares your public profile only. 100x gets no access to your repositories.</li>
              <li>Tickets, drafts and the activity record are stored on Cloudflare until you ask your AI to delete the workspace.</li>
              <li>100x masks emails, phone numbers and customer names you list. It stops AI work when it finds a Social Security or card number. Pattern matching can miss things, so leave out secrets.</li>
              <li>Text you type into your AI app goes to that app before 100x sees it.</li>
              <li>This connector doesn't write to Jira or GitHub.</li>
            </ul>
          </section>
        </div>
      </MarketingWidth>
    </MarketingShell>
  );
}
