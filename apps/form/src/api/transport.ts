import type { ManualRetentionAttemptAuthority } from '../body/manualRetentionContract';

// Metro and the standalone CommonJS transport both resolve literal requires synchronously.
declare function require(name: './abort'): typeof import('./abort');

export type ManualMeasurementAttemptContext = Readonly<{ manualRetention: ManualRetentionAttemptAuthority | null }>;
export type FormRequestAttemptContext = ManualMeasurementAttemptContext & Readonly<{ assertCurrent(): void }>;

/** Detach before awaits; the actual protocol module validates authority before dispatch. Null requests receipt reconciliation. */
export function captureManualMeasurementAttemptContext(value: unknown): ManualMeasurementAttemptContext | undefined {
  if (value === undefined) return undefined;
  try {
    if (!value || typeof value !== 'object' || Array.isArray(value)
      || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) throw new Error();
    const keys = Reflect.ownKeys(value), descriptor = Object.getOwnPropertyDescriptor(value, 'manualRetention');
    if (keys.length !== 1 || keys[0] !== 'manualRetention' || !descriptor?.enumerable || !('value' in descriptor)) throw new Error();
    if (descriptor.value === null) return Object.freeze({ manualRetention: null });
    const authority = descriptor.value;
    if (!authority || typeof authority !== 'object' || Array.isArray(authority)
      || ![Object.prototype, null].includes(Object.getPrototypeOf(authority))) throw new Error();
    const fields = ['protocol', 'decisionId', 'revision', 'statementSha256'], captured: Record<string, unknown> = {};
    const authorityKeys = Reflect.ownKeys(authority);
    if (authorityKeys.length !== fields.length) throw new Error();
    for (const key of authorityKeys) {
      if (typeof key !== 'string' || !fields.includes(key)) throw new Error();
      const field = Object.getOwnPropertyDescriptor(authority, key);
      if (!field?.enumerable || !('value' in field) || !['string', 'number'].includes(typeof field.value)) throw new Error();
      captured[key] = field.value;
    }
    return Object.freeze({ manualRetention: Object.freeze(captured) as ManualRetentionAttemptAuthority });
  } catch { throw new ApiError(400, 'invalid_attempt_context', 'Manual measurement attempt context is invalid.'); }
}

/** The dispatch fence is captured separately from retained command authority and must remain synchronous. */
export function captureFormRequestAttemptContext(value: unknown): FormRequestAttemptContext | undefined {
  if (value === undefined) return undefined;
  try {
    if (!value || typeof value !== 'object' || Array.isArray(value)
      || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) throw new Error();
    const keys = Reflect.ownKeys(value);
    if (keys.length !== 2 || !keys.includes('manualRetention') || !keys.includes('assertCurrent')) throw new Error();
    const authority = Object.getOwnPropertyDescriptor(value, 'manualRetention');
    const guard = Object.getOwnPropertyDescriptor(value, 'assertCurrent');
    if (!authority?.enumerable || !('value' in authority) || !guard?.enumerable || !('value' in guard)
      || typeof guard.value !== 'function') throw new Error();
    const captured = captureManualMeasurementAttemptContext({ manualRetention: authority.value })!;
    return Object.freeze({ ...captured, assertCurrent: guard.value });
  } catch { throw new ApiError(400, 'invalid_attempt_context', 'Manual measurement dispatch context is invalid.'); }
}

export class ApiError extends Error {
  /** `final`: the server says nothing was saved under this request's key and nothing will be. */
  constructor(public status: number, public code: string, message: string, public effectUnknown = false,
    public originalEffectUnknown = false, public final = false) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface SessionStorage {
  load(): Promise<string | null>;
  save(token: string): Promise<void>;
  clear(): Promise<void>;
}

export type AuthAttemptGuard = { isCurrent(): boolean; validateResult?(data: unknown): boolean };

const providerNames = { google: 'Google', facebook: 'Facebook' } as const;
type ChallengeProvider = keyof typeof providerNames;
export type IdentityProvider = 'apple' | ChallengeProvider;

type NativeAuthentication = {
  apple?: { status: string };
} & Partial<Record<ChallengeProvider, { status: string; nativeChallenge?: string }>>;

export function nativeSignInConfigured(provider: ChallengeProvider, authentication?: NativeAuthentication): boolean {
  const enabled = (status?: string) => status === 'configured_unverified' || status === 'verified';
  const capability = authentication?.[provider];
  return capability?.nativeChallenge === 'nonce-v1' && enabled(capability.status) && enabled(authentication?.apple?.status);
}

export async function signInWithNativeChallenge(provider: ChallengeProvider, api: FormTransport, ports: {
  available(): boolean;
  capabilities(): Promise<{ authentication?: NativeAuthentication }>;
  appleAvailable(): Promise<boolean>;
  requestIdentity(nonce: string): Promise<{ token: string } | null>;
}, guard?: AuthAttemptGuard) {
  const name = providerNames[provider];
  const context = api.captureAuthContext();
  const assertCurrent = () => {
    if (!context.isCurrent() || (guard && !guard.isCurrent()))
      throw new ApiError(409, 'session_changed', 'This sign-in attempt ended.');
  };
  const unavailable = () => new ApiError(501, `${provider}_unavailable`, `${name} sign-in is unavailable on this device.`);
  assertCurrent();
  if (!api.usesHttps || !ports.available()) throw unavailable();

  const capabilities = await ports.capabilities();
  assertCurrent();
  if (!nativeSignInConfigured(provider, capabilities?.authentication))
    throw new ApiError(501, `${provider}_unconfigured`, `${name} sign-in is not connected yet.`);
  const appleAvailable = await ports.appleAvailable().catch(() => false);
  assertCurrent();
  if (!appleAvailable) throw unavailable();

  const { nonce } = await (provider === 'google' ? api.googleChallenge(guard) : api.facebookChallenge(guard));
  assertCurrent();
  const identity = await ports.requestIdentity(nonce).catch(error => {
    assertCurrent();
    if (error?.code === `${provider}_interrupted`)
      throw new ApiError(409, `${provider}_interrupted`, `${name} sign-in was interrupted.`);
    throw new ApiError(401, `invalid_${provider}_response`, `${name} sign-in could not be verified.`);
  });
  assertCurrent();
  if (identity === null) throw new ApiError(0, 'ERR_REQUEST_CANCELED', `${name} sign-in was canceled.`);

  // authenticate advances the transport generation itself. Keep the original route guard through storage.
  return api.signInIdentity(provider, { token: identity.token, nonce }, guard);
}

// A 32-byte, unpadded base64url challenge has two zero pad bits in its last character.
function isIdentityNonce(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(value);
}

function isDevelopmentOrigin(baseURL: string, hostname: string): boolean {
  // URL parsing can rewrite shorthand or zero-padded addresses before validation.
  const host = /^http:\/\/([^/:]+)(?::\d+)?\/?$/i.exec(baseURL)?.[1].toLowerCase();
  if (!host || host !== hostname) return false;
  if (host === 'localhost' || host === '127.0.0.1' || /\.ts\.net$/.test(host)) return true;
  const octets = host.split('.');
  return octets.length === 4 && octets[0] === '100' && Number(octets[1]) >= 64 && Number(octets[1]) <= 127 &&
    octets.every(part => /^(?:0|[1-9]\d{0,2})$/.test(part) && Number(part) <= 255);
}

export type SessionLifetimeEvidence = Readonly<{ kind: 'session_unavailable' }>;
export type RawExchangeLimits = Readonly<{ maxEnvelopeBytes: number; deadlineMs: number }>;

export class FormTransport {
  private token: string | null = null;
  private sessionGeneration = 0;
  private authGeneration = 0;
  private storageTail: Promise<void> = Promise.resolve();
  private revokingAll = false;
  private storageUncertain = false;
  private readonly authObservers = new Set<(source?: AuthAttemptGuard) => void>();

  subscribeAuthChanges(observer: (source?: AuthAttemptGuard) => void): { remove(): void } {
    this.authObservers.add(observer);
    return { remove: () => { this.authObservers.delete(observer); } };
  }

  private beginAuth(source?: AuthAttemptGuard): number {
    this.authGeneration++;
    for (const observer of this.authObservers) observer(source);
    return this.authGeneration;
  }

  /** Memory-only guard; invalidated by every auth intent, restore, logout or session replacement. */
  captureAuthContext(): AuthAttemptGuard {
    const auth = this.authGeneration, session = this.sessionGeneration;
    return { isCurrent: () => auth === this.authGeneration && session === this.sessionGeneration };
  }

  private serializedStorage<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.storageTail.then(operation);
    this.storageTail = result.then(() => undefined, () => undefined);
    return result;
  }

  private changed(originalEffectUnknown = false): ApiError {
    return new ApiError(409, 'session_changed',
      'The account session changed. Check the original account before repeating a change.', false, originalEffectUnknown);
  }

  private envelope(token: string): string {
    return JSON.stringify({ version: 1, baseURL: this.baseURL, token });
  }

  private async repairStorage(): Promise<void> {
    // Called only inside the storage queue: no later write can be erased by this repair.
    try {
      if (this.token) await this.storage.save(this.envelope(this.token));
      else await this.storage.clear();
      this.storageUncertain = false;
    } catch {
      this.storageUncertain = true;
      throw new ApiError(0, 'secure_storage_failed', 'Secure session storage could not be reconciled.', false, true);
    }
  }
  private setToken(token: string | null, source?: AuthAttemptGuard): void {
    this.token = token;
    this.sessionGeneration++;
    for (const observer of this.authObservers) observer(source);
  }
  constructor(public readonly baseURL: string, private readonly storage: SessionStorage, private readonly fetcher: typeof fetch = (input, init) => fetch(input, init)) {
    const url = new URL(baseURL);
    if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
      throw new Error('Form API configuration must be an exact origin.');
    }
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isDevelopmentOrigin(baseURL, url.hostname))) {
      throw new Error('Form requires HTTPS or its private Tailscale development endpoint.');
    }
  }

  get usesHttps(): boolean { return new URL(this.baseURL).protocol === 'https:'; }

  /** One authenticated attempt. A lost start may already be billing and must never be repeated. */
  exchangeLiveVoice(request: string, signal: AbortSignal, deadlineMs: number): Promise<string> {
    return this.boundedAuthenticatedText('/v1/coaching/live/session', request, signal, { maxEnvelopeBytes: 96 * 1024, deadlineMs });
  }

  /** Carries encoded wire bytes unchanged; identity, cancellation and bounds cover the entire body read. */
  async exchangeStandardWire(request: string, signal: AbortSignal, limits: RawExchangeLimits,
    options?: Readonly<{ idempotencyKey: string }>): Promise<string> {
    if (options !== undefined && !(typeof options.idempotencyKey === 'string' && /^[A-Za-z0-9_.:-]{8,128}$/.test(options.idempotencyKey)))
      throw new ApiError(400, 'invalid_idempotency_key', 'A valid turn key is required.');
    return this.boundedAuthenticatedText('/v1/coaching/standard/turn', request, signal, limits, options?.idempotencyKey,
      // Without this the server answers as it does for earlier apps, which cannot read `delivered`.
      'application/json;accounting=delivered');
  }

  private async boundedAuthenticatedText(path: string, body: string | undefined, signal: AbortSignal,
    limits: RawExchangeLimits, idempotencyKey?: string, accept = 'application/json'): Promise<string> {
    if (!Number.isSafeInteger(limits.maxEnvelopeBytes) || limits.maxEnvelopeBytes <= 0 || limits.maxEnvelopeBytes > 100_000_000 ||
      !Number.isSafeInteger(limits.deadlineMs) || limits.deadlineMs <= 0 || limits.deadlineMs > 2_147_483_647)
      throw new ApiError(400, 'invalid_transport_limits', 'Explicit transport limits are required.');
    const { throwIfAborted } = require('./abort');
    const bound = limits.maxEnvelopeBytes, deadline = limits.deadlineMs;
    if (body !== undefined && new TextEncoder().encode(body).byteLength > bound)
      throw new ApiError(413, 'wire_size', 'The encoded turn exceeds its transport bound.');
    const token = this.token, session = this.sessionGeneration, auth = this.authGeneration;
    if (!token) throw new ApiError(401, 'unauthenticated', 'Sign in before continuing.');
    const controller = new AbortController();
    let dispatched = false;
    const current = () => {
      if (this.token !== token || session !== this.sessionGeneration || auth !== this.authGeneration) throw this.changed(dispatched);
      throwIfAborted(signal); throwIfAborted(controller.signal);
    };
    const abort = () => controller.abort();
    const subscription = this.subscribeAuthChanges(abort);
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) abort();
    const timer = setTimeout(abort, deadline);
    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
    const interrupted = new Promise<never>((_, reject) => {
      controller.signal.addEventListener('abort', () => {
        if (reader) void reader.cancel().catch(() => {});
        reject(new ApiError(0, 'transport_interrupted', 'The result could not be confirmed.', dispatched));
      }, { once: true });
    });
    // A rejected cancellation promise is observed even if currentness prevents the first request.
    void interrupted.catch(() => {});
    const wait = async <T>(work: Promise<T>): Promise<T> => {
      current(); const value = await Promise.race([work, interrupted]); current(); return value;
    };
    try {
      current(); dispatched = true;
      const response = await wait(this.fetcher(this.baseURL.replace(/\/$/, '') + path, {
        method: body === undefined ? 'GET' : 'POST', headers: { Accept: accept,
          Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...(idempotencyKey === undefined ? {} : { 'Idempotency-Key': idempotencyKey }) },
        ...(body === undefined ? {} : { body }), signal: controller.signal, redirect: 'error', credentials: 'omit',
      }).then(response => {
        if (controller.signal.aborted) void response.body?.cancel().catch(() => {});
        return response;
      }));
      if (response.redirected || response.status >= 300 && response.status < 400 || !response.ok) {
        void response.body?.cancel().catch(() => {});
        if (!response.redirected && response.status === 401 && path === '/v1/coaching/standard/turn' && body !== undefined) {
          current();
          await this.clearSession(session, auth);
          current();
        }
        throw new ApiError(response.status, 'wire_response_rejected', 'The server result could not be confirmed.', body !== undefined);
      }
      if (!response.body) throw new ApiError(502, 'invalid_response', 'The server result could not be confirmed.', body !== undefined);
      reader = response.body.getReader();
      const chunks: Uint8Array[] = []; let length = 0;
      while (true) {
        const part = await wait(reader.read());
        if (part.done) break;
        length += part.value.byteLength;
        if (length > bound) throw new ApiError(502, 'wire_size', 'The server result exceeds its transport bound.', body !== undefined);
        chunks.push(part.value);
      }
      current();
      const bytes = new Uint8Array(length); let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
      const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      current(); return text;
    } catch (error) {
      if (this.token !== token || session !== this.sessionGeneration || auth !== this.authGeneration) throw this.changed(dispatched);
      if (error instanceof ApiError) throw error;
      if (controller.signal.aborted)
        throw new ApiError(0, 'transport_interrupted', 'The result could not be confirmed.', dispatched && body !== undefined);
      throw new ApiError(0, 'wire_result_unknown', 'The server result could not be confirmed.', dispatched && body !== undefined);
    } finally {
      clearTimeout(timer); subscription.remove(); signal.removeEventListener('abort', abort);
      if (reader) { void reader.cancel().catch(() => {}); }
    }
  }

  /** The auth proxy may renew sessions. Its returned date schedules revalidation, never offline expiry or keepalive polling. */
  observeSessionLifetime(observer: (evidence: SessionLifetimeEvidence) => void): { remove(): void; refresh(): Promise<void> } {
    const token = this.token, generation = this.sessionGeneration, auth = this.authGeneration;
    const controller = new AbortController();
    let active = token !== null, delivered = false, pending: Promise<void> | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const current = () => active && token === this.token && generation === this.sessionGeneration && auth === this.authGeneration;
    const remove = () => { active = false; clearTimeout(timer); controller.abort(); subscription.remove(); };
    const subscription = this.subscribeAuthChanges(remove);
    const refresh = (): Promise<void> => {
      if (!current()) return Promise.resolve();
      if (pending) return pending;
      clearTimeout(timer);
      pending = (async () => {
        try {
          const text = await this.boundedAuthenticatedText('/api/auth/get-session', undefined, controller.signal,
            { maxEnvelopeBytes: 65_536, deadlineMs: 15_000 });
          if (!current()) return;
          const data: unknown = JSON.parse(text);
          if (!current()) return;
          if (data === null) {
            if (delivered) return;
            delivered = true;
            // Claim the original shell while its auth guard still holds, before storage or native cleanup awaits.
            try { observer(Object.freeze({ kind: 'session_unavailable' })); } catch { /* Local observation cannot prevent fencing. */ }
            if (current()) await this.clearSession(generation, auth);
            remove(); return;
          }
          if (!data || typeof data !== 'object' || Array.isArray(data)) return;
          const session = (data as { session?: unknown }).session, user = (data as { user?: unknown }).user;
          if (!session || typeof session !== 'object' || Array.isArray(session) || !user || typeof user !== 'object' || Array.isArray(user)) return;
          const row = session as { id?: unknown; token?: unknown; userId?: unknown; expiresAt?: unknown };
          const userId = (user as { id?: unknown }).id;
          const identity = (value: unknown, max: number): value is string => typeof value === 'string' && value.length > 0 &&
            value.length <= max && !/\s/.test(value);
          if (!identity(row.id, 512) || !identity(row.token, 8192) || !identity(row.userId, 512) || !identity(userId, 512) || row.userId !== userId) return;
          if (!identity(token, 16_384)) return;
          // BetterAuth's bearer header carries the URI-encoded signed cookie; session.token is its raw token component.
          const bearer = decodeURIComponent(token), parts = bearer.split('.');
          if (parts.length > 2 || parts.length === 2 && !parts[1] || row.token !== parts[0]) return;
          const expiry = row.expiresAt;
          if (typeof expiry !== 'string' || expiry.length > 64) return;
          const deadline = Date.parse(expiry), remaining = deadline - Date.now();
          if (!Number.isFinite(deadline) || remaining <= 0 || !current()) return;
          timer = setTimeout(() => { if (current()) void refresh(); }, Math.min(remaining, 2_147_483_647));
        } catch { /* Network, rejection and malformed observations establish no expiry. */ }
        finally { pending = undefined; }
      })();
      return pending;
    };
    if (active) void refresh(); else remove();
    return Object.freeze({ remove, refresh });
  }

  async restore(): Promise<boolean> {
    if (this.revokingAll) throw new ApiError(409, 'revocation_in_progress', 'Wait for session revocation to finish.');
    const auth = this.beginAuth();
    const current = () => auth === this.authGeneration;
    const restored = await this.serializedStorage(async () => {
      if (!current()) throw this.changed();
      let saved: string | null;
      try { saved = await this.storage.load(); }
      catch {
        if (!current()) throw this.changed();
        throw new ApiError(0, 'secure_storage_failed', 'Secure session storage is unavailable.');
      }
      if (!current()) throw this.changed();
      if (this.storageUncertain) throw new ApiError(0, 'secure_storage_failed', 'Secure session storage needs reconciliation.', false, true);
      if (!saved) return false;
      let token: string | null = null;
      try {
        const session = JSON.parse(saved) as { version?: number; baseURL?: string; token?: unknown };
        if (session.version === 1 && session.baseURL === this.baseURL && typeof session.token === 'string' && session.token.length)
          token = session.token;
      } catch { /* Invalid stored envelopes cannot establish a session. */ }
      if (!token) {
        try { await this.storage.clear(); }
        catch { this.storageUncertain = true; throw new ApiError(0, 'secure_storage_failed', 'Secure session storage needs reconciliation.', false, true); }
        if (!current()) throw this.changed();
        return false;
      }
      this.setToken(token);
      return true;
    });
    if (!current()) throw this.changed();
    if (!restored) return false;
    const generation = this.sessionGeneration;
    try {
      await this.request('/v1/me');
      if (!current()) throw this.changed();
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return false;
      // Suppression can commit before the main database removes the session.
      // Release only the bearer checked by this restore so receipt lookup is reachable.
      if (error instanceof ApiError && error.status === 403 && error.code === 'account_disabled') {
        await this.clearSession(generation, auth);
        return false;
      }
      throw error;
    }
  }

  async signIn(email: string, password: string, guard?: AuthAttemptGuard) {
    return this.authenticate('/api/auth/sign-in/email', { email, password }, undefined, guard);
  }
  async signUp(name: string, email: string, password: string, guard?: AuthAttemptGuard, otp?: string) {
    return this.authenticate('/api/auth/sign-up/email', { name, email, password, otp }, undefined, guard);
  }

  async anonymousAuthCommand<T>(path: '/api/auth/email-otp/request-password-reset' | '/api/auth/email-otp/reset-password', body: unknown): Promise<T> {
    if (path !== '/api/auth/email-otp/request-password-reset' && path !== '/api/auth/email-otp/reset-password')
      throw new ApiError(400, 'invalid_auth_command', 'Unsupported password recovery action.');
    const context = this.captureAuthContext();
    try {
      const result = await this.perform(path, 'POST', body, undefined, false);
      if (!context.isCurrent()) throw this.changed(true);
      return result.data as T;
    } catch (error) {
      if (!context.isCurrent()) throw this.changed(true);
      throw error;
    }
  }

  async replaceSession<T>(path: '/api/auth/change-password', body: unknown, guard: AuthAttemptGuard): Promise<T> {
    if (path !== '/api/auth/change-password')
      throw new ApiError(400, 'invalid_auth_command', 'Unsupported session replacement action.');
    if (!this.token) throw new ApiError(401, 'unauthenticated', 'Sign in before changing your password.');
    return await this.authenticate(path, body, undefined, guard, true) as T;
  }

  googleChallenge(guard?: AuthAttemptGuard) {
    return this.identityChallenge('google', guard);
  }

  facebookChallenge(guard?: AuthAttemptGuard) {
    return this.identityChallenge('facebook', guard);
  }

  private async identityChallenge(provider: ChallengeProvider, guard?: AuthAttemptGuard): Promise<{ nonce: string }> {
    const context = this.captureAuthContext();
    const current = () => context.isCurrent() && (guard?.isCurrent() ?? true);
    if (!current()) throw this.changed();
    if (!this.usesHttps)
      throw new ApiError(501, `${provider}_unavailable`, `${providerNames[provider]} sign-in requires a secure connection.`);
    try {
      const { data, response } = await this.perform(`/api/auth/${provider}/challenge`, 'POST', {}, undefined, false, true);
      if (!current()) throw this.changed(true);
      // The rule in replyFields.ts, written out because this file loads no other: new fields are fine, a finished sign-in's are not.
      if (!data || typeof data !== 'object' || Array.isArray(data) || ['token', 'user', 'session'].some(name => Object.hasOwn(data, name))
        || !isIdentityNonce(data.nonce) || response.headers.has('set-auth-token'))
        throw new ApiError(502, `invalid_${provider}_challenge`, `${providerNames[provider]} sign-in could not be started.`, true);
      return { nonce: data.nonce };
    } catch (error) {
      if (!current()) throw this.changed(true);
      throw error;
    }
  }

  async signInIdentity(provider: IdentityProvider, proof: {
    token: string; nonce?: string;
    user?: { name?: { firstName?: string; lastName?: string }; email?: string };
  }, guard?: AuthAttemptGuard) {
    const token = proof?.token;
    if (typeof token !== 'string' || !token || token.length > 16000 || /\s/.test(token))
      throw new ApiError(400, 'invalid_identity_proof', 'A provider identity proof is required.');
    if (provider === 'google' || provider === 'facebook') {
      const nonce = proof.nonce;
      if (!isIdentityNonce(nonce)) throw new ApiError(400, 'invalid_identity_proof', `A ${providerNames[provider]} sign-in challenge is required.`);
      if (!this.usesHttps)
        throw new ApiError(501, `${provider}_unavailable`, `${providerNames[provider]} sign-in requires a secure connection.`);
      return this.authenticate('/api/auth/sign-in/social', { provider, idToken: { token, nonce } }, undefined, guard);
    }
    // The server's pinned provider verifies signature, issuer, audience and nonce.
    return this.authenticate('/api/auth/sign-in/social', { provider, idToken: proof }, undefined, guard);
  }

  async signInPhone(proof: { phoneNumber: string; binding: string; challengeId: string; code: string }, key: string, guard?: AuthAttemptGuard) {
    if (typeof proof.phoneNumber !== 'string' || typeof proof.binding !== 'string' || typeof proof.challengeId !== 'string'
      || typeof proof.code !== 'string' || typeof key !== 'string' || !/^\+[1-9][0-9]{7,14}$/.test(proof.phoneNumber)
      || !/^[A-Za-z0-9_-]{43,128}$/.test(proof.binding)
      || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(proof.challengeId)
      || !/^[0-9]{4,10}$/.test(proof.code)
      || !/^[A-Za-z0-9_.:-]{16,128}$/.test(key)) {
      throw new ApiError(422, 'invalid_phone_proof', 'Check the phone verification fields.');
    }
    return this.authenticate('/api/auth/phone-number/verify', {
      phoneNumber: proof.phoneNumber, binding: proof.binding, challengeId: proof.challengeId, code: proof.code,
    }, key, guard);
  }

  async phoneChallenge(body: { phoneNumber: string; binding: string }, key: string, guard?: AuthAttemptGuard): Promise<unknown> {
    return this.phoneCommand('/api/auth/phone-number/challenge', { phoneNumber: body.phoneNumber, binding: body.binding }, key, guard);
  }

  async resendPhoneChallenge(body: { phoneNumber: string; binding: string; challengeId: string }, key: string, guard?: AuthAttemptGuard): Promise<unknown> {
    return this.phoneCommand('/api/auth/phone-number/resend', { phoneNumber: body.phoneNumber, binding: body.binding, challengeId: body.challengeId }, key, guard);
  }

  private async phoneCommand(path: string, body: { phoneNumber: string; binding: string; challengeId?: string }, key: string, guard?: AuthAttemptGuard) {
    if (typeof body.phoneNumber !== 'string' || typeof body.binding !== 'string' || typeof key !== 'string'
      || (body.challengeId !== undefined && typeof body.challengeId !== 'string') || !/^\+[1-9][0-9]{7,14}$/.test(body.phoneNumber) || !/^[A-Za-z0-9_-]{43}$/.test(body.binding)
      || !/^[A-Za-z0-9_.:-]{16,128}$/.test(key) || (body.challengeId !== undefined && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.challengeId)))
      throw new ApiError(422, 'invalid_phone_proof', 'Check the phone verification fields.');
    const context = this.captureAuthContext();
    const current = () => context.isCurrent() && (guard?.isCurrent() ?? true);
    if (!current()) throw this.changed();
    try {
      const result = await this.perform(path, 'POST', body, key, false, true);
      if (!current()) throw this.changed(true);
      const row = result.data;
      if (!row || typeof row !== 'object' || Array.isArray(row)
        || typeof row.challengeId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(row.challengeId)
        || (body.challengeId !== undefined && row.challengeId !== body.challengeId)
        || row.phoneNumber !== body.phoneNumber || row.status !== 'pending'
        || typeof row.expiresAt !== 'string' || !Number.isFinite(Date.parse(row.expiresAt))
        || typeof row.resendAfter !== 'string' || !Number.isFinite(Date.parse(row.resendAfter)))
        throw new ApiError(502, 'invalid_phone_challenge', 'The phone challenge could not be confirmed.', true);
      return row;
    } catch (error) {
      if (!current()) throw this.changed(true);
      throw error;
    }
  }

  private async authenticate(path: string, body: unknown, key?: string, guard?: AuthAttemptGuard, authenticated = false) {
    if (this.revokingAll) throw new ApiError(409, 'revocation_in_progress', 'Wait for session revocation to finish.');
    if (this.storageUncertain) throw new ApiError(0, 'secure_storage_failed', 'Secure session storage needs reconciliation.', false, true);
    if (guard && !guard.isCurrent()) throw this.changed();
    const auth = this.beginAuth(guard), session = this.sessionGeneration;
    const current = () => auth === this.authGeneration && session === this.sessionGeneration && (guard?.isCurrent() ?? true);
    let result: Awaited<ReturnType<FormTransport['perform']>>;
    try { result = await this.perform(path, 'POST', body, key, authenticated, true); }
    catch (error) { if (!current()) throw this.changed(true); throw error; }
    const { data, response } = result;
    const token = response.headers.get('set-auth-token');
    if (!token) {
      if (!current()) throw this.changed(true);
      // Requesting a sign-up code does not issue a session or change secure storage.
      if (path === '/api/auth/sign-up/email' && data?.status === 'check_email') return data;
      throw new ApiError(502, 'missing_session', 'The server did not return a usable Form session.', false, true);
    }
    let failure: unknown;
    if (!current()) failure = this.changed(true);
    else if (data === null || typeof data !== 'object' || Array.isArray(data) ||
      (path === '/api/auth/phone-number/verify' && data.status !== true) || (guard?.validateResult && !guard.validateResult(data)))
      failure = new ApiError(502, 'invalid_response', 'We couldn’t confirm your sign-in. Try again.', false, true);
    else {
      try {
        await this.serializedStorage(async () => {
          if (!current()) throw this.changed(true);
          try { await this.storage.save(this.envelope(token)); }
          catch {
            try { await this.repairStorage(); } catch { /* Failed repair marks the storage boundary uncertain. */ }
            if (!current()) throw this.changed(true);
            throw new ApiError(0, 'secure_storage_failed', 'Secure session storage is unavailable.', false, true);
          }
          if (!current()) {
            await this.repairStorage();
            throw this.changed(true);
          }
          this.storageUncertain = false;
          this.setToken(token, guard);
        });
      } catch (error) { failure = error; }
    }
    if (!failure && (auth !== this.authGeneration || session + 1 !== this.sessionGeneration || !(guard?.isCurrent() ?? true))) {
      failure = this.changed(true);
      try {
        await this.serializedStorage(async () => {
          if (this.token === token && this.sessionGeneration === session + 1) {
            this.setToken(null);
            await this.repairStorage();
          }
        });
      } catch { /* The failure remains unknown; cleanup still targets only the issued remote token. */ }
    }
    if (failure) {
      // Revoke the issued token explicitly, never temporarily adopting it or borrowing a later session.
      let cleanupUnknown = false;
      try { await this.cleanupIssuedSession(token); } catch { cleanupUnknown = true; }
      if (failure instanceof ApiError) {
        failure.originalEffectUnknown = failure.originalEffectUnknown || cleanupUnknown;
        throw failure;
      }
      throw new ApiError(0, 'secure_storage_failed', 'Secure session storage is unavailable.', false, true);
    }
    return data;
  }

  private async cleanupIssuedSession(token: string): Promise<void> {
    if (this.token === token) throw new ApiError(409, 'session_cleanup_unknown',
      'The issued token matches the current session; cleanup needs reconciliation.', false, true);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await this.fetcher(this.baseURL.replace(/\/$/, '') + '/api/auth/sign-out', {
        method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: '{}', signal: controller.signal, redirect: 'error', credentials: 'omit',
      });
      const data = await response.json();
      if (!response.ok || data?.success !== true) throw new Error('Session cleanup unconfirmed');
    } finally { clearTimeout(timeout); }
  }

  /** Captures only this local session; a confirmed disabled-account receipt is required by the host before use. */
  captureRevokedSessionClear(source: AuthAttemptGuard = this.captureAuthContext()): () => Promise<void> {
    const generation = this.sessionGeneration, originalAuth = this.authGeneration;
    let result: Promise<void> | undefined;
    return () => {
      result ??= Promise.resolve().then(async () => {
        if (generation !== this.sessionGeneration || originalAuth !== this.authGeneration) throw this.changed();
        const auth = this.beginAuth(source);
        if (auth !== originalAuth + 1) throw this.changed();
        await this.clearSession(generation, auth, source);
      });
      return result;
    };
  }

  async signOut(): Promise<void> {
    // Until the server confirms, this account is still signed in and its screens keep working; a confirmed clear ends them.
    const auth = this.authGeneration, generation = this.sessionGeneration;
    // Keep the original token if remote revocation is uncertain; never wipe a later account.
    const result = await this.request<{ success?: unknown }>('/api/auth/sign-out', 'POST', {});
    if (result.success !== true) throw new ApiError(502, 'revocation_unconfirmed', 'Sign-out could not be confirmed. Retry this same action.', true);
    await this.clearSession(generation, auth);
  }

  async revokeOtherSessions(): Promise<void> {
    await this.revokeSessions('/api/auth/revoke-other-sessions');
  }

  async revokeAllSessions(): Promise<void> {
    if (this.revokingAll) throw new ApiError(409, 'revocation_in_progress', 'Wait for session revocation to finish.');
    this.revokingAll = true;
    const auth = this.authGeneration, generation = this.sessionGeneration;
    try {
      await this.revokeSessions('/api/auth/revoke-sessions');
      await this.clearSession(generation, auth);
    } finally { this.revokingAll = false; }
  }

  private async clearSession(generation: number, auth: number, source?: AuthAttemptGuard): Promise<void> {
    if (generation !== this.sessionGeneration || auth !== this.authGeneration) throw this.changed(true);
    // Fence and notify synchronously. A queued repair writes the then-current token, never an old session's clear.
    this.setToken(null, source);
    const cleared = this.sessionGeneration;
    await this.serializedStorage(async () => { await this.repairStorage(); });
    if (cleared !== this.sessionGeneration || auth !== this.authGeneration) throw this.changed(true);
  }

  private async revokeSessions(path: string): Promise<void> {
    const result = await this.request<{ status?: unknown }>(path, 'POST', {});
    if (result.status !== true) throw new ApiError(502, 'revocation_unconfirmed',
      'Session revocation could not be confirmed. Retry this same action.', true);
  }

  async request<T = unknown>(path: string, method = 'GET', body?: unknown, key?: string,
    attemptContext?: FormRequestAttemptContext): Promise<T> {
    if (attemptContext === undefined) return (await this.perform(path, method, body, key)).data as T;
    const auth = this.captureAuthContext();
    const captured = captureFormRequestAttemptContext(attemptContext);
    if (!captured || path !== '/v1/body/measurements' || method !== 'POST')
      throw new ApiError(400, 'invalid_attempt_context', 'Manual measurement context requires the exact create operation.');
    const assertDispatch = () => {
      if (!auth.isCurrent()) throw this.changed();
      const result: unknown = captured.assertCurrent();
      if (result !== undefined && result !== true) {
        if (result && (typeof result === 'object' || typeof result === 'function')) void Promise.resolve(result).catch(() => {});
        throw new ApiError(409, 'attempt_not_current', 'The original manual measurement attempt is no longer current.');
      }
      if (!auth.isCurrent()) throw this.changed();
    };
    assertDispatch();
    const { formatManualRetentionHeader, MANUAL_RETENTION_HEADER } = await import('../body/manualRetentionContract');
    assertDispatch();
    const retentionHeader = captured.manualRetention === null ? undefined : formatManualRetentionHeader(captured.manualRetention);
    if (retentionHeader === null) throw new ApiError(400, 'invalid_attempt_context', 'Manual measurement authority is invalid.');
    return (await this.perform(path, method, body, key, true, false,
      retentionHeader === undefined ? undefined : { name: MANUAL_RETENTION_HEADER, value: retentionHeader }, assertDispatch)).data as T;
  }

  private async perform(path: string, method: string, body?: unknown, key?: string, authenticated = true, authResponse = false,
    retentionHeader?: Readonly<{ name: typeof import('../body/manualRetentionContract').MANUAL_RETENTION_HEADER; value: string }>,
    assertDispatch?: () => void) {
    if (!path.startsWith('/') || path.startsWith('//')) throw new Error('Invalid API path');
    const generation = this.sessionGeneration;
    const auth = this.authGeneration;
    const assertCurrentSession = (issuedSessionResponse = false) => {
      if (authenticated && generation !== this.sessionGeneration && !issuedSessionResponse) {
        throw new ApiError(409, 'session_changed',
          'The account session changed. Check the original account before repeating a change.', false, method !== 'GET');
      }
    };
    const unreachable = () => new ApiError(0, 'network_unavailable', method === 'GET'
      ? 'Cannot reach Form. Check your private connection and try again.'
      : 'The result could not be confirmed. Retry this same action without changing it.', method !== 'GET');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    let response: Response;
    let dispatched = false, stalled = false, validJSON = true;
    let data: Record<string, unknown> | null;
    try {
      try {
        const init: RequestInit = {
          method,
          headers: {
            Accept: 'application/json',
            ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
            ...(authenticated && this.token ? { Authorization: `Bearer ${this.token}` } : {}),
            ...(key ? { 'Idempotency-Key': key } : {}),
            ...(retentionHeader ? { [retentionHeader.name]: retentionHeader.value } : {}),
          },
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
          redirect: 'error', credentials: 'omit',
        };
        assertDispatch?.();
        dispatched = true;
        response = await this.fetcher(this.baseURL.replace(/\/$/, '') + path, init);
      } catch (error) {
        if (!dispatched && assertDispatch) throw error;
        assertCurrentSession();
        throw unreachable();
      }
      assertCurrentSession(authResponse && response.ok);
      // The same deadline covers the body: headers can arrive and the rest never follow.
      data = await Promise.race([response.json(), new Promise<never>((_, reject) => {
        controller.signal.addEventListener('abort', () => { stalled = true; reject(new Error('Response body timed out')); }, { once: true });
      })]).catch(() => { validJSON = false; return null; }) as Record<string, unknown> | null;
    } finally { clearTimeout(timeout); }
    assertCurrentSession(authResponse && response.ok);
    // A refusal is known from its status alone, and a sign-in's issued token still needs its caller's cleanup.
    if (stalled && response.ok && !authResponse) throw unreachable();
    if (!response.ok) {
      if (response.status === 401 && authenticated) {
        await this.clearSession(generation, auth);
      }
      const error = data?.error && typeof data.error === 'object'
        ? data.error as { code?: unknown; message?: unknown; final?: unknown } : data;
      const code = typeof error?.code === 'string' ? error.code : 'request_failed', final = error?.final === true;
      throw new ApiError(response.status, code,
        typeof error?.message === 'string' ? error.message : authResponse ? 'Sign-in didn’t go through. Try again.' : 'Form could not save this change.',
        // An uncertain phone operation is a 409 that only its body explains.
        method !== 'GET' && !final && (code === 'phone_outcome_unknown' || response.status >= 500 || (stalled && response.status === 409)), false, final);
    }
    const nullableRead = method === 'GET' && (path === '/v1/activity/calendar' || path === '/v1/activity/schedule');
    if (!authResponse && (!validJSON || (data === null && !nullableRead))) throw new ApiError(502, 'invalid_response',
      'The server result could not be confirmed. Refresh before changing this action.', method !== 'GET');
    return { data, response };
  }
}
