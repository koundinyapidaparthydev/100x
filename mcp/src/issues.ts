import { UserError, type TicketInput } from './engine';
import type { Env } from './types';

const MAX_BYTES = 300_000;

export function parseIssueUrl(value: string) {
  const match = /^https:\/\/github\.com\/([A-Za-z0-9-]+)\/([A-Za-z0-9_.-]+)\/issues\/(\d{1,10})\/?(?:[?#].*)?$/.exec(value.trim());
  if (!match || match[2] === '.' || match[2] === '..') {
    throw new UserError('Use a public GitHub issue address, such as https://github.com/owner/repo/issues/123.');
  }
  return { owner: match[1]!, repo: match[2]!, number: match[3]! };
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  const reader = response.body!.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel();
      throw new UserError('That issue is too large to import.');
    }
    chunks.push(value);
  }
  return JSON.parse(await new Blob(chunks).text());
}

/** Uses the app's own GitHub identity, which can only read public data. */
export async function importIssue(url: string, env: Env): Promise<TicketInput> {
  const { owner, repo, number } = parseIssueUrl(url);
  const headers: Record<string, string> = { Accept: 'application/vnd.github+json', 'User-Agent': '100x-mcp' };
  if (env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET) {
    headers.Authorization = `Basic ${btoa(`${env.GITHUB_CLIENT_ID}:${env.GITHUB_CLIENT_SECRET}`)}`;
  }
  const response = await fetch(`https://api.github.com/repos/${owner}/${repo}/issues/${number}`, {
    headers,
    signal: AbortSignal.timeout(10_000),
  });
  if (response.status === 404 || response.status === 410) throw new UserError('GitHub has no public issue at that address.');
  if (response.status === 403 || response.status === 429) throw new UserError('GitHub is limiting requests. Try again later.');
  if (!response.ok) throw new UserError(`GitHub returned an error (HTTP ${response.status}).`);
  const issue = await readJson(response);
  if (issue.pull_request) throw new UserError('That address is a pull request. Use an issue.');
  const labels = Array.isArray(issue.labels) ? issue.labels : [];
  const project = `${owner}/${repo}`.toLowerCase();
  return {
    title: String(issue.title ?? '').slice(0, 300),
    description: String(issue.body ?? '').slice(0, 15_000),
    labels: labels.map((label) => String((typeof label === 'string' ? label : label?.name) ?? '')).filter(Boolean),
    source: { project, key: `${project}#${number}`, issueId: String(issue.id ?? number) },
  };
}
