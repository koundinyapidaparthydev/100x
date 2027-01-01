# MCP connectors

One Cloudflare Worker, two remote MCP servers:

| Address | Sign-in | What it does |
|---|---|---|
| `/hackerproof/mcp` | None | Reviews one public page and returns evidence. 10 reviews a day, shared by everyone. |
| `/100x/mcp` | GitHub | A private 100x workspace: tickets, masked briefs, drafts, reviews, rules and an audit log. |

The user's own AI writes every report and draft. This service makes no model calls.

## How it fits together

- `src/index.ts` routes requests. Only `/100x/mcp` needs a token.
- `src/hackerproof.ts` calls the `McpReviews` entrypoint of the `kp-live-demo` Worker through a private service binding.
- `src/github.ts` shows consent and confirms the GitHub identity. It requests no scopes and keeps no GitHub token.
- `src/workspace.ts` is a Durable Object. Each GitHub user ID has its own, so workspaces share no storage.
- `src/engine.ts` holds the rules. It runs the real 100x pipeline from `backend/src` with the user's draft in place of a model call.

Privacy rules can be made stricter through the connector, never looser. The server can't prove that a person clicked approve, so the audit log marks each action `via: mcp`.

## Develop

```sh
npm ci
npm run check && npm test
```

The tests use a stand-in for GitHub and for the page browser.

## Deploy

1. Deploy the `kp-live-demo` Worker first. It must export `McpReviews`.
2. Create a GitHub OAuth app with the callback `https://kp-mcp.live-demo-service.workers.dev/callback`. Put its client ID in `wrangler.toml`.
3. Run `npx wrangler deploy`, then `npx wrangler secret put GITHUB_CLIENT_SECRET`.
