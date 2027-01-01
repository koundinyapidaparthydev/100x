import { DurableObject } from 'cloudflare:workers';
import type { Store } from '../../backend/src/store';
import * as engine from './engine';
import type { Env } from './types';

const DAILY_CALLS = 200;

export type Outcome = { ok: true; value: unknown } | { ok: false; error: string };

/** One person's private 100x workspace. The object name is their GitHub ID. */
export class Workspace extends DurableObject<Env> {
  private store: Store | null = null;
  /** What storage holds now, so a save writes only what changed. */
  private saved = new Map<string, string>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.createTables();
  }

  private createTables(): void {
    this.ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS parts (key TEXT PRIMARY KEY, position INTEGER, value TEXT)');
    this.ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS usage (day TEXT PRIMARY KEY, calls INTEGER)');
  }

  /** Large lists use one row per entry. SQLite rows are limited to 2 MB. */
  private split(store: Store): Map<string, string> {
    const parts = new Map<string, string>();
    for (const [key, value] of Object.entries(store)) {
      if (value === undefined) continue;
      if (key === 'jobs' || key === 'workItems') {
        parts.set(key, '[]');
        for (const entry of value as { id: string }[]) parts.set(`${key}/${entry.id}`, JSON.stringify(entry));
      } else parts.set(key, JSON.stringify(value));
    }
    return parts;
  }

  private load(): Store {
    if (this.store) return this.store;
    const rows = this.ctx.storage.sql.exec<{ key: string; value: string }>('SELECT key, value FROM parts ORDER BY position').toArray();
    this.saved = new Map(rows.map((row) => [row.key, row.value]));
    if (rows.length === 0) return (this.store = engine.createWorkspace());
    const store: Record<string, unknown> = {};
    for (const row of rows) if (!row.key.includes('/')) store[row.key] = JSON.parse(row.value);
    for (const row of rows) {
      const slash = row.key.indexOf('/');
      if (slash > 0) (store[row.key.slice(0, slash)] as unknown[]).push(JSON.parse(row.value));
    }
    return (this.store = store as unknown as Store);
  }

  private save(store: Store): void {
    engine.trim(store);
    const parts = this.split(store);
    const sql = this.ctx.storage.sql;
    this.ctx.storage.transactionSync(() => {
      for (const key of this.saved.keys()) if (!parts.has(key)) sql.exec('DELETE FROM parts WHERE key = ?', key);
      let next = sql.exec<{ n: number }>('SELECT coalesce(max(position), 0) AS n FROM parts').one().n;
      for (const [key, value] of parts) {
        if (this.saved.get(key) === value) continue;
        sql.exec('INSERT INTO parts VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, ++next, value);
      }
    });
    this.saved = parts;
  }

  private countCall(): void {
    const day = new Date().toISOString().slice(0, 10);
    const sql = this.ctx.storage.sql;
    sql.exec('DELETE FROM usage WHERE day <> ?', day);
    const calls = sql.exec<{ calls: number }>('SELECT calls FROM usage WHERE day = ?', day).toArray()[0]?.calls ?? 0;
    if (calls >= DAILY_CALLS) throw new engine.UserError(`Daily limit reached (${DAILY_CALLS} calls). It resets at midnight UTC.`);
    sql.exec('INSERT INTO usage VALUES (?, 1) ON CONFLICT(day) DO UPDATE SET calls = calls + 1', day);
  }

  private async run(work: (store: Store) => unknown): Promise<Outcome> {
    try {
      this.countCall();
      const store = this.load();
      const value = await work(store);
      this.save(store);
      return { ok: true, value };
    } catch (error) {
      // Forget half-made changes. The next call reloads the last saved state.
      this.store = null;
      if (error instanceof engine.UserError) return { ok: false, error: error.message };
      console.error('workspace call failed', error instanceof Error ? error.message : 'unknown error');
      return { ok: false, error: 'Something went wrong in the workspace. Nothing was changed.' };
    }
  }

  listTickets(state?: string) {
    return this.run((store) => engine.listTickets(store, state));
  }
  getTicket(id: string) {
    return this.run((store) => engine.getTicket(store, id));
  }
  saveTicket(input: engine.TicketInput) {
    return this.run((store) => engine.saveTicket(store, input));
  }
  startDraft(id: string) {
    return this.run((store) => engine.startDraft(store, id));
  }
  submitDraft(input: Parameters<typeof engine.submitDraft>[1]) {
    return this.run((store) => engine.submitDraft(store, input));
  }
  sendToHuman(id: string) {
    return this.run((store) => engine.sendToHuman(store, id));
  }
  listDrafts(waitingOnly: boolean) {
    return this.run((store) => engine.listDrafts(store, waitingOnly));
  }
  decideDraft(input: Parameters<typeof engine.decideDraft>[1]) {
    return this.run((store) => engine.decideDraft(store, input));
  }
  getPolicy() {
    return this.run((store) => engine.getPolicy(store));
  }
  updatePolicy(change: engine.PolicyChange) {
    return this.run((store) => engine.updatePolicy(store, change));
  }
  auditLog(limit: number) {
    return this.run((store) => engine.auditLog(store, limit));
  }
  stats() {
    return this.run((store) => engine.stats(store));
  }

  async reset(): Promise<Outcome> {
    return this.run((store) => {
      const fresh = engine.createWorkspace();
      for (const key of Object.keys(store)) delete (store as unknown as Record<string, unknown>)[key];
      Object.assign(store, fresh);
      return { reset: true, tickets: store.workItems.length };
    });
  }

  /** Removes all workspace data. Only today's call count stays, so deleting can't reset the limit. */
  async erase(): Promise<Outcome> {
    try {
      this.countCall();
    } catch (error) {
      if (!(error instanceof engine.UserError)) throw error;
      // Deleting your own data is always allowed.
    }
    const usage = this.ctx.storage.sql.exec<{ day: string; calls: number }>('SELECT day, calls FROM usage').toArray();
    await this.ctx.storage.deleteAll();
    this.store = null;
    this.saved = new Map();
    this.createTables();
    for (const row of usage) this.ctx.storage.sql.exec('INSERT INTO usage VALUES (?, ?)', row.day, row.calls);
    return { ok: true, value: { deleted: true, note: 'All tickets, drafts, rules and audit records are gone. Using a 100x tool again starts a new sample workspace.' } };
  }
}
