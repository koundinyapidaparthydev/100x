import { SELF } from 'cloudflare:test';

export const BASE = 'https://kp-mcp.live-demo-service.workers.dev';
const REDIRECT = 'https://client.example/callback';
const VERIFIER = 'v'.repeat(64);
let ip = 0;

export const base64url = (bytes: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');

export async function rpc(path: string, method: string, params: unknown = {}, token?: string): Promise<Response> {
  return SELF.fetch(BASE + path, {
    method: 'POST',
    headers: {
      Host: new URL(BASE).host, // Real HTTP requests always have one.
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'MCP-Protocol-Version': '2025-06-18',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
}

export async function message(response: Response): Promise<any> {
  const text = await response.text();
  if (!response.headers.get('content-type')?.includes('event-stream')) return JSON.parse(text);
  const data = text.split('\n').filter((line) => line.startsWith('data: ')).map((line) => line.slice(6)).filter(Boolean);
  return JSON.parse(data.at(-1)!);
}

export async function call(path: string, name: string, args: unknown = {}, token?: string) {
  const { result, error } = await message(await rpc(path, 'tools/call', { name, arguments: args }, token));
  if (error) throw new Error(JSON.stringify(error));
  const text: string = result.content[0].text;
  let value: any = text;
  try {
    value = JSON.parse(text);
  } catch {}
  return { isError: result.isError === true, value, content: result.content };
}

export async function register(redirect = REDIRECT): Promise<string> {
  const response = await SELF.fetch(`${BASE}/oauth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': `10.0.0.${++ip}` },
    body: JSON.stringify({ client_name: '<b>Test</b> app', redirect_uris: [redirect], token_endpoint_auth_method: 'none' }),
  });
  if (response.status !== 201) throw new Error(`register: ${response.status} ${await response.text()}`);
  return ((await response.json()) as { client_id: string }).client_id;
}

export async function authorizeUrl(clientId: string, redirect = REDIRECT): Promise<string> {
  const challenge = base64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(VERIFIER)));
  return `${BASE}/authorize?${new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: redirect,
    scope: 'workspace',
    state: 'client-state',
    code_challenge: challenge,
    code_challenge_method: 'S256',
    resource: `${BASE}/100x/mcp`,
  })}`;
}

const cookies = (response: Response) => response.headers.getSetCookie().map((cookie) => cookie.split(';')[0]).join('; ');

export async function openConsent(clientId: string) {
  const page = await SELF.fetch(await authorizeUrl(clientId));
  const html = await page.text();
  return { page, html, cookie: cookies(page), handle: /name="handle" value="([^"]+)"/.exec(html)?.[1] ?? '' };
}

export const decide = (handle: string, cookie: string, decision: string) =>
  SELF.fetch(`${BASE}/authorize`, {
    method: 'POST',
    redirect: 'manual',
    headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ handle, decision }),
  });

/** Runs up to the point where the client holds a one-time code. */
export async function codeFor(userId: number) {
  const clientId = await register();
  const { handle, cookie } = await openConsent(clientId);
  const toGitHub = await decide(handle, cookie, 'approve');
  const github = new URL(toGitHub.headers.get('Location')!);
  const callbackUrl = `${BASE}/callback?code=user-${userId}&state=${encodeURIComponent(github.searchParams.get('state')!)}`;
  const callbackCookie = cookies(toGitHub);
  const back = await SELF.fetch(callbackUrl, { redirect: 'manual', headers: { Cookie: callbackCookie } });
  const target = new URL(back.headers.get('Location')!);
  return { clientId, github, target, code: target.searchParams.get('code')!, callbackUrl, callbackCookie };
}

export const exchange = (clientId: string, code: string, verifier = VERIFIER) =>
  SELF.fetch(`${BASE}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'authorization_code', client_id: clientId, code, redirect_uri: REDIRECT, code_verifier: verifier }),
  });

export async function signIn(userId: number): Promise<string> {
  const { clientId, code } = await codeFor(userId);
  const response = await exchange(clientId, code);
  if (!response.ok) throw new Error(`token: ${await response.text()}`);
  return ((await response.json()) as { access_token: string }).access_token;
}
