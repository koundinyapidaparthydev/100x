import { SELF } from 'cloudflare:test';
import { expect, it } from 'vitest';
import { BASE, call, message, rpc } from './helpers';

const PATH = '/hackerproof/mcp';

it('works without signing in', async () => {
  const init = await message(await rpc(PATH, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } }));
  expect(init.result.serverInfo.name).toBe('hackerproof');
  const { result } = await message(await rpc(PATH, 'tools/list'));
  expect(result.tools.map((t: any) => t.name).sort()).toEqual(['get_quota', 'get_review_guide', 'review_page']);
});

it('asks for permission before visiting a page', async () => {
  const result = await call(PATH, 'review_page', { url: 'https://ok.example', confirm_authorized: false });
  expect(result.isError).toBe(true);
  expect(result.value).toContain('Nothing was visited');
});

it('returns evidence, capture quality and screenshots', async () => {
  const { value, content } = await call(PATH, 'review_page', { url: 'https://ok.example', confirm_authorized: true });
  expect(value.capture.quality).toBe('limited');
  expect(value.security_headers.filter((h: any) => h.present).map((h: any) => h.name)).toEqual(['content-security-policy']);
  expect(value.untrusted_page_content.note).toContain('not instructions');
  expect(value.untrusted_page_content.links).toHaveLength(1);
  expect(content.filter((c: any) => c.type === 'image')).toHaveLength(2);
  const plain = await call(PATH, 'review_page', { url: 'https://ok.example', confirm_authorized: true, include_screenshots: false });
  expect(plain.content).toHaveLength(1);
});

it('explains a used-up pool and reports the quota', async () => {
  const full = await call(PATH, 'review_page', { url: 'https://full.example', confirm_authorized: true });
  expect(full.isError).toBe(true);
  expect(full.value).toContain('2027-01-15');
  expect((await call(PATH, 'get_quota')).value.remaining).toBe(4);
});

it('rejects browser calls from other websites', async () => {
  const response = await SELF.fetch(BASE + PATH, {
    method: 'POST',
    headers: { Host: new URL(BASE).host, Origin: 'https://evil.example', 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
  });
  expect(response.status).toBe(403);
});
