// Best-effort Sign in with Apple / Google token revocation for whole-account deletion.
// Revocation never blocks local deletion: every failure is reduced to a closed, non-PII outcome code.
// This path is separate from the source-only provider-revocation outbox cohort and is used only by
// the account-deletion executor when an explicit configuration selects it.

export type RevocationProvider = 'apple' | 'google';
export type RevocationOutcome = 'revoked' | 'not_linked' | 'not_configured' | 'no_token' | 'provider_error' | 'network_error' | 'timeout';
export type RevocationToken = Readonly<{ provider: RevocationProvider; tokenKind: 'refresh_token' | 'access_token'; token: string }>;
// The transport seam lets tests and hosts inject a bounded fetch; it receives no account identifiers.
export type RevocationFetch = (url: string, init: Readonly<{ method: 'POST'; headers: Record<string, string>; body: string;
  redirect: 'error'; signal: AbortSignal }>) => Promise<Readonly<{ status: number }>>;
export type DirectRevocationConfiguration = Readonly<{
  apple?: Readonly<{ clientId: string; clientSecret: string }> | undefined;
  google?: Readonly<{ enabled: true }> | undefined;
}>;

export const appleRevokeUrl = 'https://appleid.apple.com/auth/revoke';
export const googleRevokeUrl = 'https://oauth2.googleapis.com/revoke';
const maxToken = 16384;

function usable(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && Buffer.byteLength(value, 'utf8') <= maxToken && !/[\u0000-\u001f\u007f]/.test(value);
}

// Prefer a refresh token: Apple and Google both invalidate the whole grant when it is revoked.
export function selectRevocationToken(provider: RevocationProvider, row: Readonly<{ refreshToken: string | null; accessToken: string | null }>): RevocationToken | null {
  if (usable(row.refreshToken)) return Object.freeze({ provider, tokenKind: 'refresh_token', token: row.refreshToken });
  if (usable(row.accessToken)) return Object.freeze({ provider, tokenKind: 'access_token', token: row.accessToken });
  return null;
}

export async function revokeProviderToken(token: RevocationToken, configuration: DirectRevocationConfiguration | undefined,
  transport: RevocationFetch, timeoutMs = 5000): Promise<RevocationOutcome> {
  let url: string, body: string;
  if (token.provider === 'apple') {
    const apple = configuration?.apple;
    if (!apple) return 'not_configured';
    url = appleRevokeUrl;
    body = new URLSearchParams({ client_id: apple.clientId, client_secret: apple.clientSecret, token: token.token, token_type_hint: token.tokenKind }).toString();
  } else {
    if (configuration?.google?.enabled !== true) return 'not_configured';
    url = googleRevokeUrl;
    body = new URLSearchParams({ token: token.token }).toString();
  }
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  // The deadline is enforced here as well as by abort, so a transport that ignores its signal cannot hold deletion.
  const deadline = new Promise<'timeout'>(resolve => { timer = setTimeout(() => { controller.abort(); resolve('timeout'); }, timeoutMs); });
  const attempt = (async (): Promise<RevocationOutcome> => {
    try {
      const response = await transport(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body, redirect: 'error', signal: controller.signal });
      // Apple answers 200 with an empty body; Google answers 200. Any other status is a provider refusal.
      return response?.status === 200 ? 'revoked' : 'provider_error';
    } catch { return controller.signal.aborted ? 'timeout' : 'network_error'; }
  })();
  try { return await Promise.race([attempt, deadline]); }
  finally { clearTimeout(timer); }
}

export const fetchRevocationTransport: RevocationFetch = async (url, init) => {
  const response = await fetch(url, { ...init, credentials: 'omit' });
  // Drain without retaining the body; it carries no data the deletion record needs.
  try { await response.body?.cancel(); } catch { /* Body disposal failure does not change the observed status. */ }
  return { status: response.status };
};
