# 100x public demo

[Open the public demo](https://kp-100x-demo.web.app)

1. Open the homepage and choose **Try demo**. No login is required.
2. From Console, open **Try a ticket**, send MVP-B to the sandbox, review the draft, then approve or reject.
3. Open the sample project, review another ticket, and check Audit for the decision.
4. Use **Reset demo** to restore the sample workspace. Decisions persist for the browser tab until reset.

## What stays disabled

The public build serves the original homepage and dashboard. Sample tickets run in the browser with the same seed, privacy firewall, job orchestrator, and sandbox runner. Live AI, Jira, OAuth, invites, billing, and other account changes stay disabled. Firebase Hosting is on Spark with billing off.

## Reproduce

Use Node 22 and the Firebase CLI. Run from the repository root.

    npm ci -w backend -w web -w shared
    npm run build:demo
    firebase deploy --only hosting --project kp-100x-demo
    node scripts/check-public-demo.mjs

The deploy hook rebuilds `web/demo/dist`. Only this directory is published. Pass an alternative URL to the last command to test a preview.
