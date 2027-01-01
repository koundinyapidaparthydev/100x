import type { OAuthHelpers } from '@cloudflare/workers-oauth-provider';
import type { Workspace } from './workspace';

export interface Capture {
  quality: 'complete' | 'limited';
  reasons: string[];
  notes: string[];
}

export interface Frame {
  y: number;
  title: string;
  headings: { level: string; text: string }[];
  links: { text: string; href: string }[];
  images: number;
  missingAlt: number;
  text: string;
}

export interface Evidence {
  url: string;
  status: number;
  headers: Record<string, string | undefined>;
  screenshots: string[];
  frames: Frame[];
  capture: Capture;
  counts: Record<string, number>;
  blockedExternalHostCount: number;
  sourceReviewSignals: string[];
  inspectedSourceBytes: number;
  skippedSourceFiles: number;
  routeSignals: string[];
  formSignals: Record<string, number>;
  limitations: string;
}

export interface Quota {
  limit: number;
  remaining: number;
  available: boolean;
  resetAt: number | null;
}

/** Private entrypoint of the kp-live-demo Worker. */
export interface ReviewService {
  quota(): Promise<Quota>;
  review(
    url: string,
  ): Promise<
    { ok: true; evidence: Evidence; remaining: number } | { ok: false; error: string; resetAt?: number | null }
  >;
}

/** Stored with each sign-in. No GitHub token is kept. */
export interface UserProps extends Record<string, unknown> {
  id: string;
  login: string;
}

export interface Env {
  PUBLIC_URL: string;
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
  OAUTH_KV: KVNamespace;
  OAUTH_PROVIDER: OAuthHelpers;
  REVIEWS: ReviewService;
  WORKSPACES: DurableObjectNamespace<Workspace>;
  LOGIN_LIMIT: { limit(options: { key: string }): Promise<{ success: boolean }> };
}
