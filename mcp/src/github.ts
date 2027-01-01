import { AuthorizationError, authorizationErrorRedirect, CimdFetchError, type ConsentDescription } from '@cloudflare/workers-oauth-provider';
import type { Env, UserProps } from './types';

const escape = (value: string) => value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');

function page(title: string, body: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>body{font:16px/1.5 system-ui,sans-serif;background:#f8f7ff;color:#1d1d2b;margin:0;padding:24px}main{max-width:460px;margin:6vh auto;background:#fff;border:1px solid #dddbea;border-radius:12px;padding:28px}h1{font-size:22px;line-height:1.3;margin:0 0 12px}ul{padding-left:20px}.warn{background:#fff4dc;border-radius:8px;padding:12px}button{font:inherit;font-weight:600;padding:10px 18px;border-radius:8px;border:1px solid #5063b6;background:#fff;color:#3b4b97;cursor:pointer}button.main{background:#5063b6;color:#fff}button:focus-visible{outline:3px solid #b9c3f2}.row{display:flex;gap:10px;margin-top:20px;flex-wrap:wrap}</style></head><body><main>${body}</main></body></html>`;
}

export function consentPage(details: ConsentDescription, handle: string): string {
  const name = escape(details.clientName);
  const origin = details.clientDomain
    ? `Published by <strong>${escape(details.clientDomain)}</strong>.`
    : 'This app registered itself, so its name is not verified.';
  return page(
    'Connect to 100x',
    `<h1>Connect ${name} to your 100x workspace?</h1>
<p>${origin} Access goes to <strong>${escape(details.redirectHost)}</strong>.</p>
${details.redirectIsLoopback ? '<p class="warn"><strong>This sends access to an app on your computer.</strong> Continue only if you just started connecting from it.</p>' : ''}
<p>The app will be able to:</p>
<ul><li>Read and change tickets, drafts and rules in your workspace</li><li>Record your approvals</li><li>Reset or delete the workspace</li></ul>
<p>Next, GitHub confirms who you are. 100x asks for your public profile only and gets no access to your repositories.</p>
<form method="post"><input type="hidden" name="handle" value="${escape(handle)}">
<div class="row"><button class="main" name="decision" value="approve">Continue with GitHub</button><button name="decision" value="deny">Cancel</button></div></form>`,
  );
}

function problem(message: string, status = 400): Response {
  return new Response(page('Could not connect', `<h1>Could not connect</h1><p>${escape(message)}</p><p>Go back to your AI app and start again.</p>`), {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
    },
  });
}

async function githubUser(code: string, verifier: string, env: Env): Promise<UserProps> {
  const exchange = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': '100x-mcp' },
    body: JSON.stringify({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: `${env.PUBLIC_URL}/callback`,
      code_verifier: verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  const token = (await exchange.json().catch(() => null)) as { access_token?: unknown } | null;
  if (!exchange.ok || typeof token?.access_token !== 'string') throw new Error('GitHub did not accept the sign-in.');
  const profile = await fetch('https://api.github.com/user', {
    headers: { Authorization: `Bearer ${token.access_token}`, Accept: 'application/vnd.github+json', 'User-Agent': '100x-mcp' },
    signal: AbortSignal.timeout(10_000),
  });
  const user = (await profile.json().catch(() => null)) as { id?: unknown; login?: unknown } | null;
  if (!profile.ok || !Number.isSafeInteger(user?.id) || typeof user?.login !== 'string') throw new Error('GitHub did not return a profile.');
  // The GitHub token is dropped here. Only the identity is kept.
  return { id: String(user.id), login: user.login };
}

async function authorize(request: Request, env: Env): Promise<Response> {
  const oauth = env.OAUTH_PROVIDER;
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) return problem('GitHub sign-in is not set up yet.', 503);
  if (request.method === 'GET') {
    const parsed = await oauth.parseAuthRequest(request);
    const details = await oauth.describeConsent(parsed);
    const consent = await oauth.beginConsent(parsed);
    consent.headers.set('Content-Type', 'text/html; charset=utf-8');
    return new Response(consentPage(details, consent.handle), { headers: consent.headers });
  }
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, POST' } });

  const form = await request.formData();
  const handle = String(form.get('handle') ?? '');
  if (form.get('decision') !== 'approve') {
    const denied = await oauth.denyConsent(request, handle);
    return new Response(null, { status: 302, headers: denied.headers });
  }
  const approved = await oauth.approveConsent(request, handle);
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  const { state, headers } = await oauth.beginUpstream(approved.request, { data: { verifier }, headers: approved.headers });
  const target = new URL('https://github.com/login/oauth/authorize');
  target.search = new URLSearchParams({
    client_id: env.GITHUB_CLIENT_ID,
    redirect_uri: `${env.PUBLIC_URL}/callback`,
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  }).toString();
  headers.set('Location', target.href);
  return new Response(null, { status: 302, headers });
}

async function callback(request: Request, env: Env): Promise<Response> {
  const oauth = env.OAUTH_PROVIDER;
  const { request: original, data, headers } = await oauth.finishUpstream<{ verifier: string }>(request);
  const params = new URL(request.url).searchParams;
  const code = params.get('code');
  if (params.get('error') || !code) {
    headers.set('Location', authorizationErrorRedirect(original, 'access_denied'));
    return new Response(null, { status: 302, headers });
  }
  let user: UserProps;
  try {
    user = await githubUser(code, data.verifier, env);
  } catch {
    headers.set('Location', authorizationErrorRedirect(original, 'server_error'));
    return new Response(null, { status: 302, headers });
  }
  const { redirectTo } = await oauth.completeAuthorization({
    request: original,
    userId: user.id,
    metadata: {},
    scope: original.scope,
    props: user,
  });
  headers.set('Location', redirectTo);
  return new Response(null, { status: 302, headers });
}

export async function signIn(request: Request, env: Env): Promise<Response> {
  try {
    return new URL(request.url).pathname === '/callback' ? await callback(request, env) : await authorize(request, env);
  } catch (error) {
    if (error instanceof AuthorizationError && error.redirectTo) return Response.redirect(error.redirectTo, 302);
    if (error instanceof AuthorizationError) return problem(error.description ?? 'The sign-in request is not valid or has expired.');
    if (error instanceof CimdFetchError) return problem('This app could not be verified.');
    throw error;
  }
}
