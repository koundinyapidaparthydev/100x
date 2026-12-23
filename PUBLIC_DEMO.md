# 100x public demo

[Open the review queue](https://kp-100x-demo.web.app)

1. Run MVP-B. Compare the original email and phone with the sanitized input.
2. Reject the checklist, regenerate it, edit a step and approve. Expand the audit trail.
3. Run MVP-A to see a retry test plan. Route MVP-C directly to legal.
4. Reset the demo to clear decisions. Refreshing also clears all state.

## Audit and deployment decisions

The full app uses React, Vite, Express and TypeScript. Local Docker staging stores data on a volume and uses a demo account. It is unsuitable for anonymous shared writes. The public build imports the same seed, privacy firewall, job orchestrator, sandbox runner and sandbox board connector. It runs them in tab memory with a browser SHA-256 adapter. No remote tools, database, credentials or model calls are required. The hosting policy blocks outbound connections. The checklist is deterministic. Decisions and edits are local, with no durable audit log or live Jira sync.

The API previously exposed demo status and execution even with production demo login disabled. Both routes now follow the demo login gate. Keep AUTH_ALLOW_DEMO_LOGIN unset in production. The local Docker configuration opts in and should remain local.

The published demo uses Firebase Hosting on Spark, with billing disabled. Quota exhaustion can interrupt service. Check https://firebase.google.com/docs/hosting/usage-quotas-pricing before changing plans. The existing Cloud Run staging workflow is separate and runs on pushes to main.

## Reproduce

Use Node 22 and the Firebase CLI. Run from the repository root.

    npm ci -w backend -w web -w shared
    npm test -w backend
    npm run lint -w backend
    npm run lint -w web
    npx playwright install chromium --only-shell
    npm run test:e2e:demo-mvp
    npm run build:demo
    firebase deploy --only hosting --project kp-100x-demo
    node scripts/check-public-demo.mjs

The deploy hook rebuilds web/demo/dist. Only this directory is published. Pass an alternative URL to the last command to test a preview. Firebase Hosting release history provides rollback.
