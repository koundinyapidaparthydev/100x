# 100x public demo

[Open the public demo](https://kp-100x-demo.web.app/demo)

1. The demo loads recent public GitHub issues from `github/docs`. Enter `owner/repo` or paste one public GitHub issue URL to load it directly.
2. Select an issue, then choose **Create sample draft**.
3. Edit the local sample and approve it or request changes. Decisions stay in this browser session; nothing is posted to GitHub.
5. Use **Reset** to clear local decisions, or load another repository to start a fresh queue.

## What stays disabled

The public `/demo` route reads public issues from the GitHub REST API and runs them through a deterministic browser sandbox. It requires no GitHub token. This is a sample draft only: it does not call an AI provider, clone a repository, run tests, charge credits, or write to GitHub. Linear, file uploads, private connections, OAuth, and real patch execution are not connected. Firebase Hosting is on Spark with billing off.

## Reproduce

Use Node 22 and the Firebase CLI. Run from the repository root.

    npm ci -w backend -w web -w shared
    npm run build:demo
    firebase deploy --only hosting --project kp-100x-demo
    node scripts/check-public-demo.mjs

The deploy hook rebuilds `web/demo/dist`. Only this directory is published. Pass an alternative URL to the last command to test a preview.
