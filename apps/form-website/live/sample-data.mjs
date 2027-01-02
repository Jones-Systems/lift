import { open, realpath } from 'node:fs/promises';
import { dirname } from 'node:path';
import { claimFreshDev } from './dev.mjs';
import { createTransport } from './browser/transport.mjs';
import { createSession } from './browser/session.mjs';
import { createCustomizationSync } from './browser/customization.mjs';
import { newItem } from './browser/training/plans.mjs';
import { setCommand, acceptSet } from './browser/training/workouts.mjs';

const day = 86400000;

// No network client or arbitrary database path. Run with node live/dev.mjs --sample.
export async function seedSampleData(fixture, { signal } = {}) {
  claimFreshDev(fixture);
  const { env, email, password, source } = fixture;
  const baseURL = env.FORM_BASE_URL, dbPath = env.FORM_DATABASE_PATH;
  if (new URL(baseURL).hostname !== env.FORM_HOST || await realpath(dirname(dbPath)) !== dirname(dbPath))
    throw new Error('Expected a local database directory');
  signal?.throwIfAborted();
  await (await open(dbPath, 'wx', 0o600)).close();
  const module = name => import(new URL('../../../services/api/' +
    (source ? 'src/' + name + '.ts' : 'dist/src/' + name + '.js'), import.meta.url));
  const [{ createServer }, { openAccountDeletion }] = await Promise.all([module('server'), module('lifecycle/deletion-composition')]);
  const deletion = openAccountDeletion(JSON.parse(env.FORM_ACCOUNT_DELETION), dbPath);
  const end = Date.now();
  let now = end, server;
  try {
    server = await createServer({
      baseURL, dbPath, secret: env.BETTER_AUTH_SECRET, registration: JSON.parse(env.FORM_REGISTRATION),
      promos: JSON.parse(env.FORM_PROMOS), publicStagedLifecycleEnabled: JSON.parse(env.FORM_ACCOUNT_EXPORT),
      requireFormPlus: true, ...deletion.server, clock: () => now,
    });
    const cookies = new Map();
    const api = createTransport({ fetchImpl: async (path, init) => {
      signal?.throwIfAborted();
      const headers = new Headers(init.headers);
      headers.set('origin', baseURL);
      headers.set('cookie', [...cookies.values()].join('; '));
      const response = await server.handleRequest(new Request(baseURL + path, { ...init, headers, signal }), env.FORM_HOST);
      for (const cookie of response.headers.getSetCookie()) {
        const [pair] = cookie.split(';');
        cookies.set(pair.split('=')[0], pair);
      }
      return response;
    } });
    const { issueSignupCode } = await module('credentials/signup');
    const otp = await issueSignupCode(server.db, email, env.BETTER_AUTH_SECRET);
    await createSession(api).email({ name: 'Test Member', email, password, otp }, true);
    await api.post('/v1/promo-redemptions', { code: 'FORM30' });
    const sync = createCustomizationSync(api);
    await sync.load();
    await sync.patch({ appearance: { experience: 'friendly', figure: 'illustrated', lettering: 'formal' } });
    const custom = await api.post('/v1/me/custom-exercises', { name: 'Band pull-apart', defaultSets: 2 });
    const plan = await api.post('/v1/plans', { name: 'Full body', minutes: 35,
      items: ['goblet-squat', 'floor-press', 'calf-raise', custom.id].map((id, i) =>
        ({ ...newItem({ id }), setTarget: i < 2 ? 3 : 2, targetKg: [14, 8, 0, 0][i] })) });
    for (let week = 0; week < 16; week++) {
      if (week === 6) continue;
      const deload = week === 11;
      for (const offset of [0, 3]) {
        now = end - (109 - week * 7 - offset) * day;
        const { session } = await api.post('/v1/workout-sessions', {
          planId: plan.id, expectedPlanRevision: plan.revision, ifNoneActive: true,
        });
        for (const [i, occurrence] of session.occurrences.entries()) {
          const target = occurrence.target;
          const weightKg = target.targetKg ? (target.targetKg + Math.floor(week / 2) * (i ? 1 : 2)) * (deload ? 0.75 : 1) : 0;
          for (let set = 0; set < target.setTarget - Number(deload); set++) {
            now += 3 * 60000;
            const reps = (i < 2 ? 9 : 12) + week % 2 + Number(offset > 0) - Number(set === 2);
            const [path, , body, idempotencyKey] = setCommand(session, occurrence.id, { reps, weightKg });
            const receipt = await api.post(path, body, { idempotencyKey });
            if (!acceptSet(session, receipt)) throw new Error('Training session changed');
          }
        }
        now += 2 * 60000;
        await api.post('/v1/workout-sessions/' + session.id + '/complete', { expectedRevision: session.revision });
      }
    }
    now = end;
    await api.post('/api/auth/sign-out', {});
    return { plan, custom };
  } finally {
    try { await server?.close(); } finally { deletion.close(); }
  }
}
