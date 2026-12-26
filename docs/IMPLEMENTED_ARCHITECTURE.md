# 100x implemented architecture

This document separates the public repository-review demo from the broader 100x product backend. The demo is a real bounded flow, but it does not currently route through the main `/api/v1` ticket orchestrator.

## Public repository-review demo

```mermaid
flowchart LR
  Person[Customer browser]
  Hosting[Firebase Hosting<br/>kp-100x-demo.web.app<br/>web/demo build]
  UI[RepoReviewFlow<br/>issue intake, share preview,<br/>progress and result]
  Worker[Cloudflare Worker<br/>kp-live-demo]
  Quota[Durable Object<br/>shared demo limits]
  Review[Google Cloud Run<br/>repository review service]
  GitHub[GitHub public REST API<br/>issue, repo tree and files]
  Vertex[Vertex AI Gemini<br/>patch proposal and diff review]
  Sandbox[Cloud Run sandbox<br/>temporary workspace, local commit]

  Person --> Hosting --> UI
  UI -->|preview and approved run, SSE| Worker
  Worker --> Quota
  Worker -->|authenticated service request| Review
  Review -->|bounded public reads| GitHub
  Review -->|approved issue and selected files| Vertex
  Review -->|validated patch and selected files| Sandbox
  Sandbox -->|commit hash and diff| Review
  Review -->|independent diff review| Vertex
  Review -->|progress events and result| Worker
  Worker -->|SSE / JSON| UI
```

### Components and boundaries

- **Firebase Hosting** serves the browser app from `web/demo`. Its CSP permits the live demo Worker origin. The form itself is in `web/demo/repoFlow/RepoReviewFlow.tsx`.
- **RepoReviewFlow** collects a public GitHub issue URL and sharing policy, requests an exact server-generated preview, and requires approval before starting a run. It renders the server-sent progress stream and final diff/commit/review.
- **Cloudflare Worker** validates requests and allowed origins, reserves/refunds/commits demo quota through a Durable Object, and proxies repository-review requests. Its service URL and quota settings live in the separate `work/live-demo-service` project.
- **Cloud Run review service** reads only public GitHub issue/repository data, filters selected files and secrets, verifies that the approved preview has not changed, asks Vertex AI for a bounded patch, validates patch paths against the approved file list, runs `git diff --check`, creates a local commit in a temporary sandbox, then asks Vertex AI for an independent diff review.
- **Sandbox boundary** is temporary and network-blocked for repository command execution. The demo returns a local commit hash and diff; it does not push to GitHub, open a pull request, or run project-specific test scripts.
- **Secrets** for the Worker-to-Cloud-Run request and Vertex AI are server-side. The browser receives progress and results, not those credentials.

## Main 100x product foundation

```mermaid
flowchart LR
  Web[React web control plane]
  Mobile[Expo / React Native manager app]
  API[Express API<br/>/api/v1]
  Auth[Session auth and route authorization]
  Orch[AI job orchestrator]
  PII[PII sanitizer and policy checks]
  MCP[MCP connection gateway<br/>optional enrichment]
  Model[ModelRunner<br/>sandbox default, configured provider optional]
  Board[BoardConnector<br/>sandbox default, Jira optional]
  Store[Store and persistence<br/>local JSON snapshot today]
  Audit[Audit events and artifacts]
  GCP[Staging infrastructure scaffold<br/>Cloud Run, Cloud SQL, GCS, Secret Manager]

  Web --> API
  Mobile --> API
  API --> Auth --> Orch
  Orch --> PII --> Model
  Orch -. optional .-> MCP
  Orch --> Board
  Orch --> Store
  Orch --> Audit
  GCP -. intended hosting/data boundary .-> API
  GCP -. provisions .-> Store
```

The main API and orchestrator are in `backend/src`; the web and mobile clients are separate packages. The orchestrator sanitizes before model calls, applies token budgets, emits audit transitions, and routes board access through an interface. The defaults are sandbox implementations. The README marks H1 partial: real Jira OAuth/webhooks and durable PostgreSQL cutover are not complete. Terraform and deployment instructions describe a GCP staging shape; they should not be read as proof that every main-product component is live.

## Deployment map

| Area | Current code boundary | Deployment/configuration evidence |
|---|---|---|
| Public 100x page | `web/demo` | `firebase.json` builds `web/demo/dist` and rewrites SPA routes to `index.html` for Hosting site `kp-100x-demo`. |
| Public review API | Separate `work/live-demo-service` Worker | `RepoReviewFlow` receives the Worker API base; Worker routes `/api/repo-jobs/preview` and `/api/repo-jobs` to the review service. |
| Repository review | Separate `work/live-demo-service/gcp-review` service | `wrangler.toml` points to the Cloud Run review service URL; the service uses Vertex AI and the sandbox executable. |
| Product API | `backend` | Express `/api/v1`, locally runnable and containerized; GCP staging is described in `docs/deployment/GCP_STAGING.md`. |
| Web/mobile product clients | `web`, `mobile` | Can target the main API; staging guide describes optional GCS/CDN paths `/web` and `/mobile`. |

The demo and product API have different contracts and deployment lifecycles. A future integration can bring repository jobs into the main product API, but the current public demo talks to the Worker-backed repository service directly.
