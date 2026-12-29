import { withSignupCode } from '../signup-fixture.js';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createServer, type FormServer } from '../../src/server.js';

const baseURL = 'http://127.0.0.1:47851';
export const emails = ['schedule-one@synthetic.invalid', 'schedule-two@synthetic.invalid'];
export const password = 'Synthetic-schedule-password-1234';
type Reply = { status: number; headers: Headers; body: any };

export async function httpFixture(run: (f: { backend: FormServer; member: (email?: string) => Promise<string>; request: (path: string, init?: { token?: string; method?: string; body?: unknown; key?: string; headers?: Record<string, string> }) => Promise<Reply> }) => Promise<void>) {
  const parent = resolve('.scratch'); mkdirSync(parent, { recursive: true });
  const root = mkdtempSync(join(parent, 'schedule-http-'));
  let backend: FormServer | undefined;
  const cleanup = () => { try { if (backend?.db.open) backend.close(); } finally { rmSync(root, { recursive: true, force: true }); } };
  const interrupted = () => { cleanup(); process.exit(130); };
  const terminated = () => { cleanup(); process.exit(143); };
  process.once('SIGINT', interrupted); process.once('SIGTERM', terminated);
  try {
    backend = await createServer({ dbPath: join(root, 'synthetic.sqlite'), baseURL,
      secret: 'synthetic-schedule-secret-more-than-32-characters', registration: { mode: 'allowlist', emails } });
    const server = backend;
    const request = async (path: string, init: { token?: string; method?: string; body?: unknown; key?: string; headers?: Record<string, string> } = {}) => {
      const response = await server.handleRequest(new Request(baseURL + path, {
        method: init.method ?? (init.body === undefined ? 'GET' : 'POST'),
        headers: { origin: baseURL, ...(init.body === undefined ? {} : { 'content-type': 'application/json' }),
          ...(init.key ? { 'idempotency-key': init.key } : {}), ...(init.token ? { authorization: `Bearer ${init.token}` } : {}), ...init.headers },
        ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
      }), '192.0.2.40');
      const text = await response.text();
      return { status: response.status, headers: response.headers, body: text ? JSON.parse(text) : null };
    };
    const member = async (email: string = emails[0]!) => {
      const signup = await request('/api/auth/sign-up/email', { body: await withSignupCode(server, { name: 'Synthetic member', email, password }) });
      const token = signup.headers.get('set-auth-token');
      assert.ok(signup.status === 200 && token);
      assert.equal((await request('/v1/me', { token })).status, 200);
      return token;
    };
    await run({ backend, member, request });
  } finally {
    process.removeListener('SIGINT', interrupted); process.removeListener('SIGTERM', terminated);
    cleanup(); assert.equal(existsSync(root), false);
  }
}
