/*
 * Public summary of docs/IMPLEMENTED_ARCHITECTURE.md, docs/ARCHITECTURE.md and docs/flows/FLOWS.md.
 * Curated by hand: this page is public, so service URLs, internal project paths and notes stay out.
 * Update it when those documents change.
 */
export type Status = 'live' | 'sandbox' | 'repo' | 'planned';

export const STATUS: Record<Status, { label: string; tone: string; meaning: string }> = {
  live: { label: 'Live', tone: 'surface-mint', meaning: 'Deployed and used by the public demo.' },
  sandbox: { label: 'Live sandbox', tone: 'surface-mint', meaning: 'Deployed, running on sample data in your browser.' },
  repo: { label: 'In the codebase', tone: 'surface-butter', meaning: 'Written and runnable locally. Parts are partial or sandboxed.' },
  planned: { label: 'Planned', tone: 'surface-blush', meaning: 'Designed or intended. Not built yet.' },
};
/** The legend shows three states; the browser sandbox is a flavour of "live". */
export const LEGEND: Status[] = ['live', 'repo', 'planned'];

export const DIAGRAMS = {
  live: {
    label: 'Public demo system',
    description: 'Browser to static hosting and edge service, then to the review service, which reads public GitHub data, calls Gemini on Vertex AI and commits inside a temporary sandbox. Credentials stay on the server side.',
    chart: `flowchart TB
  Person([Your browser]) --> Hosting[Firebase Hosting<br/>static web app]
  Hosting --> UI[Review screen<br/>intake, preview,<br/>progress, result]
  UI -->|preview and approved run| Edge[Cloudflare Worker<br/>origin and request checks]
  Edge --> Quota[(Durable Object<br/>shared demo limits)]
  Edge -->|authenticated request| Review[Cloud Run<br/>review service]
  Review -->|bounded public reads| GitHub[GitHub<br/>public API]
  Review -->|approved issue and files| Vertex[Vertex AI Gemini<br/>patch and diff review]
  Review -->|validated patch| Box[Temporary sandbox<br/>local commit only]
  Box -->|commit and diff| Review
  Review -->|progress events| Edge
  Edge -->|stream| UI`,
  },
  sequence: {
    label: 'Review run sequence',
    description: 'Preview, approval, run. The service checks the approved preview is unchanged, limits the patch to approved files, runs a whitespace and conflict check, commits locally and asks for a second review. It does not push, open a pull request or run the project’s own tests.',
    chart: `sequenceDiagram
  autonumber
  actor You
  participant UI as Review screen
  participant Edge as Edge service
  participant Svc as Review service
  participant GH as GitHub
  participant AI as Vertex AI
  You->>UI: Issue link and sharing rules
  UI->>Edge: Ask for a preview
  Edge->>Svc: Forward request
  Svc->>GH: Read issue and selected files
  Svc-->>UI: Filtered, redacted preview
  You->>UI: Approve this preview
  UI->>Edge: Start run
  Edge->>Edge: Reserve demo quota
  Edge->>Svc: Approved run
  Svc->>Svc: Verify preview unchanged
  Svc->>AI: Propose a bounded patch
  Svc->>Svc: Validate paths, git diff check, local commit
  Svc->>AI: Independent review of the diff
  Svc-->>UI: Progress stream and result
  Note over You,UI: A person decides what happens next`,
  },
  sandbox: {
    label: 'Browser sandbox',
    description: 'Screens call the same API routes as the product, but the router, store, sandbox model and sandbox board all run in the page.',
    chart: `flowchart LR
  Screens[Project screens] -->|API calls| Router[API routes<br/>running in the page]
  Router --> Orch[Job orchestrator]
  Orch --> PII[PII sanitizer]
  PII --> Model[Sandbox model]
  Orch --> Board[Sandbox board]
  Router --> Store[(Tab session storage)]
  Orch --> Audit[Audit events]`,
  },
  product: {
    label: 'Product foundation',
    description: 'Solid arrows are the main path in code. Dotted arrows are optional enrichment or a staging shape described by infrastructure files.',
    chart: `flowchart TB
  Web[React web<br/>control plane] --> API[Express API]
  Mobile[Expo manager app] --> API
  API --> Auth[Session auth and<br/>route authorization]
  Auth --> Orch[AI job<br/>orchestrator]
  Orch --> PII[PII sanitizer and<br/>policy checks]
  PII --> Model[Model runner<br/>sandbox default]
  Orch -. optional .-> MCP[MCP gateway]
  Orch --> Board[Board connector<br/>sandbox default, Jira optional]
  Orch --> Store[(Local JSON<br/>snapshot)]
  Orch --> Audit[Audit and artifacts]
  GCP[GCP staging<br/>scaffold] -. intended hosting .-> API`,
  },
  spine: {
    label: 'Client request path',
    description: 'Web and mobile share one typed client over REST and JSON. There are no client WebSockets. Triage with AI first is what starts the orchestrator.',
    chart: `flowchart LR
  UI[Client screen] --> Client[Typed API client] --> HTTP[REST /api/v1] --> Routes[Routes and auth] --> Data[(Store)]
  Routes -->|triage, AI first| Orch[Orchestrator] --> Runner[Model runner and MCP]`,
  },
};

export const COMPONENTS: { name: string; status: Status; text: string }[] = [
  { name: 'Web control plane', status: 'repo', text: 'Projects, policies, models, cloud settings, roles and audit screens. The public site shows it on sample data.' },
  { name: 'Manager mobile app', status: 'repo', text: 'Fast triage: swipe AI first or human first and check status.' },
  { name: 'Board connectors', status: 'repo', text: 'An interface with a sandbox default and an optional Jira token connection.' },
  { name: 'Policy and orchestrator', status: 'repo', text: 'Decides whether AI runs, applies token budgets and records each transition.' },
  { name: 'PII firewall', status: 'repo', text: 'Redacts or blocks text before a model prompt is built.' },
  { name: 'MCP context layer', status: 'repo', text: 'Optional enrichment through allowed tools only.' },
  { name: 'AI execution plane', status: 'planned', text: 'Running inside the customer’s own cloud or private environment.' },
  { name: 'Artifact and audit store', status: 'repo', text: 'Drafts and audit events, stored in a local snapshot today.' },
];

export const RULES = [
  'Boards stay the system of record for tickets and human workflow.',
  'Unsanitized personal data is not sent to models.',
  'Customer cloud credentials belong in a secrets vault, never in prompts.',
  'Local kit override is gated by policy and audited.',
  'Every AI action is attributable: who, what, when, tokens and cloud.',
  'Tenants are isolated; cross-tenant access is ruled out by design.',
];

export const PLANNED = [
  'Real Jira OAuth and webhooks.',
  'Durable PostgreSQL storage in place of the local snapshot.',
  'Customer-cloud and private execution environments.',
  'Enterprise sign-in (SAML or OIDC), MFA and complete role checks on every write.',
  'Hard tenant isolation across database, storage, queues and keys.',
  'Routing public-demo repository jobs through the main product API.',
];
