import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createServer } from '../../src/server.js';
import { planTemplates } from '../../src/plan-templates/index.js';
import { movementProblems } from './movements.js';

const scratchParent = resolve('.scratch');
const base = 'http://127.0.0.1:4317';
const emails = ['first@synthetic.invalid', 'second@synthetic.invalid'];
const password = 'synthetic-password-only-123456';

async function fixture(run: (f: {
  call: (path: string, token?: string, method?: string, input?: unknown, key?: string) => Promise<{ status: number; body: any }>;
  signUp: (index: number) => Promise<string>;
}) => Promise<void>): Promise<void> {
  mkdirSync(scratchParent, { recursive: true });
  const root = mkdtempSync(join(scratchParent, 'plan-templates-'));
  const backend = await createServer({
    dbPath: join(root, 'durable.sqlite'), baseURL: base, secret: 'synthetic-only-form-auth-secret-longer-than-32-chars',
    registration: { mode: 'allowlist', emails },
  });
  try {
    const call = async (path: string, token?: string, method = 'GET', input?: unknown, key?: string) => {
      const headers: Record<string, string> = { origin: base };
      if (token) headers.authorization = `Bearer ${token}`;
      if (input !== undefined) headers['content-type'] = 'application/json';
      if (key) headers['idempotency-key'] = key;
      const response = await backend.handleRequest(new Request(`${base}${path}`, { method, headers,
        ...(input !== undefined ? { body: JSON.stringify(input) } : {}) }), '127.0.0.1');
      const text = await response.text();
      return { status: response.status, body: text ? JSON.parse(text) : null };
    };
    const signUp = async (index: number) => {
      const response = await backend.handleRequest(new Request(`${base}/api/auth/sign-up/email`, {
        method: 'POST', headers: { origin: base, 'content-type': 'application/json' },
        body: JSON.stringify({ name: `Synthetic ${index}`, email: emails[index], password }),
      }), '127.0.0.1');
      assert.equal(response.status, 200, await response.text());
      return response.headers.get('set-auth-token')!;
    };
    await run({ call, signUp });
  } finally {
    backend.close();
    rmSync(root, { recursive: true, force: true });
  }
}

test('GET /v1/plan-templates needs a session and gives every account the same list', () => fixture(async ({ call, signUp }) => {
  assert.equal((await call('/v1/plan-templates')).status, 401);
  assert.equal((await call('/v1/plan-templates', 'not-a-session-token')).status, 401);
  const first = await signUp(0), second = await signUp(1);
  const one = await call('/v1/plan-templates', first), two = await call('/v1/plan-templates', second);
  assert.equal(one.status, 200); assert.equal(two.status, 200);
  assert.deepEqual(one.body, two.body);
  assert.deepEqual(one.body, JSON.parse(JSON.stringify({ items: planTemplates })));
  assert.deepEqual(Object.keys(one.body), ['items']);
  assert.equal(one.body.items.length, 3);
  const [template] = one.body.items;
  assert.deepEqual(Object.keys(template).sort(), ['daysPerWeek', 'equipment', 'id', 'level', 'minutes', 'name', 'sessions']);
  assert.deepEqual(Object.keys(template.sessions[0]).sort(), ['items', 'name']);
  assert.deepEqual(Object.keys(template.sessions[0].items[0]).sort(), ['exerciseId', 'repMax', 'repMin', 'setTarget']);
}));

test('the served catalog still contains every movement a template names', () => fixture(async ({ call, signUp }) => {
  const token = await signUp(0);
  const catalog = await call('/v1/exercises', token);
  assert.equal(catalog.status, 200);
  const templates = await call('/v1/plan-templates', token);
  assert.deepEqual(movementProblems(templates.body.items, catalog.body.items), []);
}));

test('each template session creates a plan through the existing keyed plan create route', () => fixture(async ({ call, signUp }) => {
  const token = await signUp(0);
  const { body } = await call('/v1/plan-templates', token);
  for (const template of body.items) for (const session of template.sessions) {
    const created = await call('/v1/plans', token, 'POST', {
      name: session.name, minutes: template.minutes,
      items: session.items.map((item: object, index: number) => ({ id: `item-${index + 1}`, ...item, targetKg: 0 })),
    }, `template-${template.id}-${session.name}`.replace(/\s+/g, '-'));
    assert.equal(created.status, 201, JSON.stringify(created.body));
  }
}));

test('there is no write route for plan templates', () => fixture(async ({ call, signUp }) => {
  const token = await signUp(0);
  const before = (await call('/v1/plan-templates', token)).body;
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    for (const path of ['/v1/plan-templates', '/v1/plan-templates/steady-start']) {
      const result = await call(path, token, method, method === 'DELETE' ? undefined : { name: 'Changed' }, 'template-write');
      assert.ok(result.status >= 400 && result.status < 500, `${method} ${path} -> ${result.status}`);
    }
  }
  assert.deepEqual((await call('/v1/plan-templates', token)).body, before);
}));
