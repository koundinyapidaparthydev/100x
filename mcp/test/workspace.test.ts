import { env, evictDurableObject, runInDurableObject } from 'cloudflare:test';
import { expect, it } from 'vitest';
import type { Env } from '../src/types';
import { call as rawCall, message, rpc, signIn } from './helpers';

const PATH = '/100x/mcp';
const bindings = env as unknown as Env;
const stubFor = (id: number) => bindings.WORKSPACES.get(bindings.WORKSPACES.idFromName(`github:${id}`));
async function user(id: number) {
  const token = await signIn(id);
  return (name: string, args: unknown = {}) => rawCall(PATH, name, args, token);
}

it('lists every tool with safety hints', async () => {
  const { result } = await message(await rpc(PATH, 'tools/list', {}, await signIn(100)));
  expect(result.tools).toHaveLength(15);
  const hints = Object.fromEntries(result.tools.map((t: any) => [t.name, t.annotations.destructiveHint === true]));
  expect(hints).toMatchObject({ review_draft: true, delete_workspace: true, reset_workspace: true, submit_draft: false });
});

it('takes an imported issue through draft, review and audit', async () => {
  const call = await user(101);
  const imported = await call('import_github_issue', { url: 'https://github.com/Acme/App/issues/7' });
  expect(imported.value.key).toBe('acme/app#7');
  expect(imported.value.description).not.toContain('kim@example.com');

  const brief = (await call('start_draft', { ticket: 'acme/app#7' })).value;
  expect(brief).toMatchObject({ status: 'ready', values_masked: 1 });
  expect(JSON.stringify(brief)).not.toContain('kim@example.com');

  const draft = (await call('submit_draft', { ticket: 'acme/app#7', draft_token: brief.draft_token, draft: '# Plan\nReproduce, then email lee@example.com.', model: 'test-model' })).value;
  expect(draft).toMatchObject({ state: 'waiting_for_review', model: 'test-model' });
  expect(draft.text).toContain('# Plan');
  expect(draft.text).not.toContain('lee@example.com');

  expect((await call('list_drafts', { waiting_only: true })).value.drafts).toHaveLength(1);
  const approved = await call('review_draft', { draft_id: draft.draft_id, decision: 'approved', edited_text: '# Final plan' });
  expect(approved.value).toMatchObject({ state: 'approved', text: '# Final plan' });
  expect((await call('review_draft', { draft_id: draft.draft_id, decision: 'rejected' })).isError).toBe(true);

  const events = (await call('get_audit_log', { limit: 100 })).value.events;
  expect(events.map((e: any) => e.action)).toEqual(expect.arrayContaining(['ticket.imported', 'triage.ai_first', 'pii_redacted', 'draft.approved']));
  expect(events[0].details).toMatchObject({ via: 'mcp', edited: true });
  expect(JSON.stringify(events)).not.toContain('example.com');
});

it('blocks restricted data and records it', async () => {
  const call = await user(102);
  const ticket = (await call('create_ticket', { title: 'Refund', description: 'Customer SSN is 536-22-1845.' })).value;
  expect(JSON.stringify(ticket)).not.toContain('536-22-1845');
  const result = (await call('start_draft', { ticket: ticket.key })).value;
  expect(result).toMatchObject({ status: 'blocked', blocked_data: ['ssn'] });
  expect(result.draft_token).toBeUndefined();
  expect((await call('get_ticket', { ticket: ticket.key })).value.state).toBe('blocked_by_privacy_rules');
  expect((await call('get_stats')).value.drafts_blocked).toBe(1);
});

it('rejects stale tokens, secrets and human-only tickets', async () => {
  const call = await user(103);
  const { draft_token } = (await call('start_draft', { ticket: 'MVP-A' })).value;
  await call('update_policy', { privacy: { email: 'block' } });
  expect((await call('submit_draft', { ticket: 'MVP-A', draft_token, draft: 'x' })).value).toContain('Call start_draft again');
  expect((await call('start_draft', { ticket: 'MVP-C' })).value).toContain('assigned to a person');
  await call('send_to_human', { ticket: 'MVP-A' });
  expect((await call('start_draft', { ticket: 'MVP-A' })).isError).toBe(true);
  const secret = await call('create_ticket', { title: 'Key', description: 'ghp_' + 'a'.repeat(36) });
  expect(secret.value).toContain('Nothing was saved');
  expect((await call('list_tickets')).value.tickets).toHaveLength(3);
});

it('only lets rules get stricter', async () => {
  const call = await user(104);
  const refused = await call('update_policy', { target_completion_percent: 50, privacy: { ssn: 'redact' } });
  expect(refused.value).toContain("can't be loosened");
  expect((await call('get_policy')).value).toMatchObject({ target_completion_percent: 20, privacy: { ssn: 'block' } });
  const updated = await call('update_policy', { target_completion_percent: 50, privacy: { email: 'block' }, add_customer_names: ['Dana Reyes'] });
  expect(updated.value).toMatchObject({ target_completion_percent: 50, privacy: { email: 'block' } });
  expect(JSON.stringify(updated.value)).not.toContain('Dana');
  const ticket = await call('create_ticket', { title: 'Call Dana Reyes', description: 'About billing' });
  expect(ticket.value.title).not.toContain('Dana');
});

it('imports public issues only', async () => {
  const call = await user(105);
  expect((await call('import_github_issue', { url: 'https://github.com/acme/app/issues/8' })).value).toContain('pull request');
  expect((await call('import_github_issue', { url: 'https://github.com/acme/app/issues/9' })).value).toContain('no public issue');
  expect((await call('import_github_issue', { url: 'https://evil.example/acme/app/issues/7' })).isError).toBe(true);
});

it('keeps each person separate', async () => {
  const [a, b] = [await user(106), await user(107)];
  const ticket = (await a('create_ticket', { title: 'Only for A', description: 'private' })).value;
  expect((await b('get_ticket', { ticket: ticket.id })).isError).toBe(true);
  expect(JSON.stringify((await b('list_tickets')).value)).not.toContain('Only for A');
  await b('delete_workspace', { confirm: true });
  expect((await a('get_ticket', { ticket: ticket.id })).value.title).toBe('Only for A');
});

it('survives a restart with order and content intact', async () => {
  const call = await user(108);
  await call('create_ticket', { title: 'Saved', description: 'Keep me' });
  const { draft_token } = (await call('start_draft', { ticket: 'TASK-1' })).value;
  await call('submit_draft', { ticket: 'TASK-1', draft_token, draft: 'Draft text' });
  const before = (await call('list_tickets')).value;
  await evictDurableObject(stubFor(108));
  expect((await call('list_tickets')).value).toEqual(before);
  expect((await call('get_ticket', { ticket: 'TASK-1' })).value.latest_draft.text).toBe('Draft text');
});

it('resets and deletes only when confirmed', async () => {
  const call = await user(109);
  await call('create_ticket', { title: 'Temporary', description: 'x' });
  expect((await call('reset_workspace', { confirm: false })).isError).toBe(true);
  expect((await call('get_stats')).value.tickets).toBe(4);
  await call('reset_workspace', { confirm: true });
  expect((await call('get_stats')).value.tickets).toBe(3);
  await call('create_ticket', { title: 'Temporary', description: 'x' });
  await call('delete_workspace', { confirm: true });
  const rows = await runInDurableObject(stubFor(109), (_, state) => state.storage.sql.exec('SELECT count(*) AS n FROM parts').one().n);
  expect(rows).toBe(0);
});

it('stops at the daily limit but still allows deletion', async () => {
  const call = await user(110);
  await call('get_stats');
  await runInDurableObject(stubFor(110), (_, state) => state.storage.sql.exec('UPDATE usage SET calls = 200'));
  expect((await call('get_stats')).value).toContain('Daily limit');
  expect((await call('delete_workspace', { confirm: true })).value.deleted).toBe(true);
  expect((await call('get_stats')).value).toContain('Daily limit');
});
