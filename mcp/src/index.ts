import { OAuthProvider } from '@cloudflare/workers-oauth-provider';
import { createMcpHandler } from 'agents/mcp/server';
import { env as config } from 'cloudflare:workers';
import { signIn } from './github';
import { hackerproofServer } from './hackerproof';
import { hundredxServer } from './hundredx';
import type { Env, UserProps } from './types';

export { Workspace } from './workspace';

const HACKERPROOF = '/hackerproof/mcp';
const HUNDREDX = '/100x/mcp';
const PUBLIC_URL = (config as unknown as Env).PUBLIC_URL;

const oauth = new OAuthProvider<Env>({
  apiRoute: HUNDREDX,
  apiHandler: {
    fetch(request: Request, env: Env, ctx: ExecutionContext) {
      const user = (ctx as ExecutionContext & { props: UserProps }).props;
      return createMcpHandler(() => hundredxServer(env, user), { route: HUNDREDX })(request, env, ctx);
    },
  },
  defaultHandler: {
    async fetch(request: Request, env: Env, ctx: ExecutionContext) {
      const { pathname } = new URL(request.url);
      if (pathname === HACKERPROOF) {
        return createMcpHandler(() => hackerproofServer(env.REVIEWS), { route: HACKERPROOF })(request, env, ctx);
      }
      if (pathname === '/authorize' || pathname === '/callback') return signIn(request, env);
      if (pathname === '/') {
        return Response.json({ connectors: { hackerproof: PUBLIC_URL + HACKERPROOF, '100x': PUBLIC_URL + HUNDREDX } });
      }
      return new Response('Not found', { status: 404 });
    },
  },
  authorizeEndpoint: '/authorize',
  tokenEndpoint: '/oauth/token',
  clientRegistrationEndpoint: '/oauth/register',
  clientIdMetadataDocumentEnabled: true,
  scopesSupported: ['workspace', 'offline_access'],
  requiredScopes: ['workspace'],
  resourceMetadata: { resource: PUBLIC_URL + HUNDREDX, authorization_servers: [PUBLIC_URL] },
  accessTokenTTL: 8 * 60 * 60,
});

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === '/oauth/register' || pathname === '/authorize') {
      const { success } = await env.LOGIN_LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'unknown' });
      if (!success) return new Response('Too many sign-in attempts. Try again in a minute.', { status: 429, headers: { 'Retry-After': '60' } });
    }
    return oauth.fetch(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
