import type { AuthContext } from 'better-auth';
import { symmetricDecrypt, symmetricEncrypt } from 'better-auth/crypto';
import type { Sqlite } from '../../storage.js';
import { verifiedSubject } from '../deletion-proof.js';
import { suppressionAuthority } from '../guards.js';
import { revokeApple } from './apple.js';
import type { AppleResponse, BoundedAppleTransport } from './types.js';

// A native sign-in supplies an ID token, not necessarily a revocable token. Exchange only the fresh
// authorization code, never an access/refresh token submitted by a client or found in an old identity row.
export const appleDeletionSql = `CREATE TABLE IF NOT EXISTS account_deletion_apple(
  request_id TEXT PRIMARY KEY REFERENCES account_deletion_requests(id) ON DELETE CASCADE,
  sealed TEXT, expires_at_ms INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0,
  next_at_ms INTEGER NOT NULL DEFAULT 0, outcome TEXT NOT NULL)`;
type Job = { request_id: string; sealed: string; attempts: number; expires_at_ms: number; account_id: string; auth_user_id: string };
type Material = { user: string; row: string; sub: string; client: string; nonce: string; code?: string; token?: string };
type Provider = AuthContext['socialProviders'][number];

async function post(url: string, body: string, signal: AbortSignal, limit: number): Promise<AppleResponse> {
  const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body, redirect: 'error', credentials: 'omit', signal });
  const reader = response.body?.getReader(), chunks: Uint8Array[] = [];
  let size = 0;
  if (reader) try {
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > limit) return { status: response.status, body: new Uint8Array(), truncated: true };
      chunks.push(part.value);
    }
  } finally { await reader.cancel(); reader.releaseLock(); }
  return { status: response.status, body: Buffer.concat(chunks), truncated: false };
}
const transport: BoundedAppleTransport = {
  contract: 'bounded-apple-revoke-v1',
  post(request, budget) {
    const abort = new AbortController();
    const settled = post(request.url, request.body, AbortSignal.any([abort.signal, budget.signal]), budget.maxResponseBytes);
    return { settled, cancel: async () => { abort.abort(); await settled.catch(() => {}); } };
  },
};

export class AppleDeletionQueue {
  private running = false;
  private readonly stop = new AbortController();
  readonly enabled: boolean;
  constructor(private db: Sqlite, private secret: string, private provider: Provider | undefined) {
    // Leave password-only databases readable by older deletion executors, which hold any unknown table.
    this.enabled = !!provider || !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='account_deletion_apple'").get()
      || !!db.prepare("SELECT 1 FROM account WHERE providerId='apple' LIMIT 1").get();
    if (this.enabled) db.exec(appleDeletionSql);
  }
  private get client() {
    const config = this.provider?.idToken;
    if (config && 'audience' in config && typeof config.audience === 'string') return config.audience;
    return undefined;
  }
  private key(id: string) { return `form-deletion-apple-v1:${id}:${this.secret}`; }
  async seal(id: string, user: string, row: string, sub: string, nonce: string, code: string) {
    if (!this.client) return;
    return symmetricEncrypt({ key: this.key(id), data: JSON.stringify({ user, row, sub, client: this.client, nonce, code }) });
  }
  // Staged alongside the grant, before suppression can survive a main database rollback.
  stage(id: string, sealed?: string) {
    this.db.prepare(`INSERT OR REPLACE INTO account_deletion_apple(request_id,sealed,expires_at_ms,outcome)
      VALUES(?,?,?,?)`).run(id, sealed ?? null, Date.now() + 300_000, sealed ? 'queued' : 'material_missing');
  }
  status(id: string) {
    if (!this.enabled) return;
    const row = this.db.prepare('SELECT outcome,sealed IS NOT NULL AS pending FROM account_deletion_apple WHERE request_id=?')
      .get(id) as { outcome: string; pending: number } | undefined;
    if (!row) return;
    return row.outcome === 'apple_ack' ? 'acknowledged' : row.pending ? 'pending' : 'unavailable';
  }
  close() { this.stop.abort(); }
  // Resume after a crash or transport failure. Claims expire, successful acknowledgments never run twice.
  async resume() {
    if (!this.enabled || this.running || this.stop.signal.aborted) return;
    this.running = true;
    try {
      const now = Date.now();
      this.db.prepare(`UPDATE account_deletion_apple SET sealed=NULL, outcome='expired'
        WHERE sealed IS NOT NULL AND (expires_at_ms<=? OR (attempts>=3 AND next_at_ms<=?))`).run(now, now);
      const jobs = this.db.prepare(`SELECT a.*, r.account_id, f.auth_user_id FROM account_deletion_apple a
        JOIN account_deletion_requests r ON r.id=a.request_id JOIN form_accounts f ON f.id=r.account_id
        WHERE r.disabled_at_ms IS NOT NULL AND a.sealed IS NOT NULL AND a.next_at_ms<=? AND a.attempts<3
        ORDER BY a.next_at_ms LIMIT 16`).all(now) as Job[];
      for (const job of jobs) {
        if (this.stop.signal.aborted) return;
        const id = job.request_id, entry = suppressionAuthority(this.db).lookup(job.account_id);
        if (entry?.requestId !== id || entry.authUserId !== job.auth_user_id || entry.accountId !== job.account_id) continue;
        if (!this.db.prepare(`UPDATE account_deletion_apple SET attempts=attempts+1,next_at_ms=?,outcome='in_flight'
          WHERE request_id=? AND attempts=? AND sealed=? AND expires_at_ms>?`).run(Date.now() + 30_000, id, job.attempts, job.sealed, Date.now()).changes) continue;
        const outcome = await this.attempt(job).catch(() => 'transport_unknown');
        if (this.stop.signal.aborted) return;
        this.db.prepare(`UPDATE account_deletion_apple SET outcome=?,sealed=CASE WHEN ? THEN NULL ELSE sealed END
          WHERE request_id=? AND attempts=?`).run(outcome, Number(outcome === 'apple_ack' || job.attempts >= 2), id, job.attempts + 1);
      }
    } finally { this.running = false; }
  }
  private async attempt(job: Job) {
    const key = this.key(job.request_id), deadlineAtMs = Math.min(Date.now() + 10_000, job.expires_at_ms);
    const signal = AbortSignal.any([this.stop.signal, AbortSignal.timeout(Math.max(0, deadlineAtMs - Date.now() - 500))]);
    const m: Material = JSON.parse(await symmetricDecrypt({ key, data: job.sealed }));
    const clientSecret = this.provider?.options?.clientSecret;
    if (!this.provider || !this.client || this.client !== m.client || m.user !== job.auth_user_id ||
        typeof clientSecret !== 'string' || !clientSecret) return 'client_unavailable';
    if (m.code) {
      const reply = await post('https://appleid.apple.com/auth/token', new URLSearchParams({ client_id: m.client,
        client_secret: clientSecret, grant_type: 'authorization_code', code: m.code }).toString(), signal, 32768);
      if (reply.status !== 200 || reply.truncated) return 'exchange_failed';
      const result = JSON.parse(Buffer.from(reply.body).toString('utf8'));
      if (typeof result.id_token !== 'string' || typeof result.refresh_token !== 'string' || !result.refresh_token ||
        result.refresh_token.length > 16384 || await verifiedSubject(this.provider, result.id_token, m.nonce) !== m.sub) return 'identity_mismatch';
      delete m.code;
      m.token = result.refresh_token;
      // An authorization code can only be exchanged once. Persist the verified replacement before dispatch.
      const sealed = await symmetricEncrypt({ key, data: JSON.stringify(m) });
      if (signal.aborted || !this.db.prepare(`UPDATE account_deletion_apple SET sealed=? WHERE request_id=? AND attempts=? AND sealed=?`)
        .run(sealed, job.request_id, job.attempts + 1, job.sealed).changes) return 'interrupted';
    }
    if (!m.token || signal.aborted) return 'material_missing';
    return (await revokeApple({ clientSecret, material: { provider: 'apple', clientId: m.client, clientBindingId: m.client,
      rowId: m.row, authUserId: m.user, immutableSubject: m.sub, tokenKind: 'refresh_token', token: m.token,
      provenance: 'issuer-client-subject-token-v1' } }, transport, { signal, deadlineAtMs, maxResponseBytes: 4096 })).code;
  }
}
