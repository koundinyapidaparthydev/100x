import { SELF } from 'cloudflare:test';
import { expect, it } from 'vitest';
import { authorizeUrl, BASE, call, codeFor, decide, exchange, openConsent, register, rpc } from './helpers';

const PATH = '/100x/mcp';

it('points a signed-out client at the sign-in service', async () => {
  const response = await rpc(PATH, 'tools/list');
  expect(response.status).toBe(401);
  const metadataUrl = /resource_metadata="([^"]+)"/.exec(response.headers.get('WWW-Authenticate')!)![1]!;
  const metadata: any = await (await SELF.fetch(metadataUrl)).json();
  expect(metadata).toMatchObject({ resource: BASE + PATH, authorization_servers: [BASE] });
  const server: any = await (await SELF.fetch(`${BASE}/.well-known/oauth-authorization-server`)).json();
  expect(server.registration_endpoint).toBe(`${BASE}/oauth/register`);
  expect(server.code_challenge_methods_supported).toEqual(['S256']);
});

it('rejects a made-up token', async () => {
  expect((await rpc(PATH, 'tools/list', {}, 'a:b:c')).status).toBe(401);
});

it('names the app and destination, escaped and not frameable', async () => {
  const { page, html } = await openConsent(await register());
  expect(html).toContain('client.example');
  expect(html).not.toContain('<b>Test</b>');
  expect(page.headers.get('Content-Security-Policy')).toContain("frame-ancestors 'none'");
});

it('refuses an unregistered redirect without following it', async () => {
  const response = await SELF.fetch(await authorizeUrl(await register(), 'https://evil.example/cb'), { redirect: 'manual' });
  expect(response.status).toBe(400);
  expect(response.headers.get('Location')).toBeNull();
});

it('refuses consent from another browser', async () => {
  const { handle } = await openConsent(await register());
  expect((await decide(handle, '', 'approve')).status).toBe(400);
});

it('returns to the client when the user cancels', async () => {
  const { handle, cookie } = await openConsent(await register());
  const target = new URL((await decide(handle, cookie, 'deny')).headers.get('Location')!);
  expect(target.host).toBe('client.example');
  expect(target.searchParams.get('error')).toBe('access_denied');
});

it('asks GitHub for no scopes and completes sign-in', async () => {
  const { clientId, github, target, code } = await codeFor(1);
  expect(github.origin).toBe('https://github.com');
  expect(github.searchParams.get('scope')).toBeNull();
  expect(github.searchParams.get('code_challenge_method')).toBe('S256');
  expect(target.searchParams.get('state')).toBe('client-state');
  const token: any = await (await exchange(clientId, code)).json();
  expect((await call(PATH, 'get_stats', {}, token.access_token)).value.tickets).toBe(3);
  // A code works once.
  expect((await exchange(clientId, code)).status).toBe(400);
});

it('rejects a code with the wrong verifier', async () => {
  const { clientId, code } = await codeFor(2);
  expect((await exchange(clientId, code, 'x'.repeat(64))).status).toBe(400);
});

it('rejects a replayed or stolen GitHub callback', async () => {
  const { callbackUrl, callbackCookie } = await codeFor(3);
  expect((await SELF.fetch(callbackUrl, { redirect: 'manual', headers: { Cookie: callbackCookie } })).status).toBe(400);
  expect((await SELF.fetch(callbackUrl, { redirect: 'manual' })).status).toBe(400);
});
