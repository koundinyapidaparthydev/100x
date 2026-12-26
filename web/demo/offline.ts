export async function enrichFromConnections(connections: unknown[]) {
  if (connections.length) throw Error("External connections disabled in demo");
  return { servers: [], calls: [], snippets: [] };
}
import {unavailable} from './hash'
export const FEDERATED_PROVIDERS = []
export const getPersistenceKind=()=>'memory'
export const scheduleSave=()=>{}
export const listProviderOAuthStatuses=()=>[]
export const getAtlassianMcpOAuthStatus=()=>({enabled:false,authorizeReady:false,hasAccessToken:false,note:'Demo only'})
export const credentialsStatus=()=>({atlassian:{hasAccessToken:false},github:{hasToken:false},tokens:{},oauth:{},iam:{}})
export const allowlistEntriesFromConnections=()=>[]
export {unavailable as buildAtlassianAuthorizeUrl, unavailable as completeAtlassianOAuthCallback,
 unavailable as isIamService, unavailable as precheckConnect, unavailable as setAtlassianCredentials,
 unavailable as setGithubCredentials, unavailable as setIamCredentials, unavailable as setProviderOAuthCredentials,
 unavailable as setServiceToken, unavailable as buildProviderAuthorizeUrl, unavailable as completeProviderOAuthCallback,
 unavailable as getProviderOAuthStatus, unavailable as isProviderOAuthFamily, unavailable as allProvidersStatus,
 unavailable as buildAuthorizeUrl, unavailable as clientCallbackUrl, unavailable as completeCallback,
 unavailable as consumeExchange, unavailable as isFederatedProvider, unavailable as loginErrorRedirect,
 unavailable as providerStatus, unavailable as callToolAsync, unavailable as createConnection}
