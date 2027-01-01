/** Approve or reject a finished draft. Shared by the public demo and the MCP connector. */

import type { AuditActor } from '../../shared/types';
import { emitAudit, type Store } from './store';

export interface DraftReview {
  jobId: unknown;
  decision: unknown;
  text: unknown;
}

/** Returns false, and changes nothing, when the draft is not open for review. */
export function reviewDraft(
  store: Store,
  { jobId, decision, text }: DraftReview,
  actor: AuditActor,
  metadata: Record<string, unknown> = {},
): boolean {
  const job = store.jobs.find((j) => j.id === jobId);
  const ticket = store.workItems.find((w) => w.lastAiJobId === jobId);
  if (!ticket || !job || job.state !== 'ready_for_human' || job.review) return false;
  if (decision !== 'approved' && decision !== 'rejected') return false;
  if (typeof text !== 'string' || !text.trim()) return false;

  job.review = { decision, text };
  ticket.aiStatus = 'none';
  ticket.status = decision === 'approved' ? 'Approved' : 'Changes requested';
  ticket.updatedAt = new Date().toISOString();
  if (decision === 'rejected') ticket.lastTriageDecision = null;
  emitAudit(
    store,
    actor,
    `draft.${decision}`,
    { type: 'work_item', id: ticket.id },
    { jobId: job.id, workItemId: ticket.id, ...metadata },
  );
  return true;
}
