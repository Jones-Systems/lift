// Synthetic stores for the feature preview pages (`FeaturePreviewPages.tsx`, gallery only). Each one is the real
// consumer or controller a screen expects, over ports that answer from memory: no network, no account, no device API.
// Every name, date, count and identifier here is invented. Nothing is read, sent or kept.
import type {
  ActivityCalendar, ActivityEntry, Adherence, AdherenceDay, DayExpectation, ExerciseSnapshot, Load, PlanDaySnapshot,
} from '../activity/contracts';
import { DraftController } from '../activity/drafts/controller';
import { ActivityEntryConsumer } from '../activity/entryConsumer';
import { ActivityResources, type ActivityApi } from '../activity/resources';
import { CommunityResources } from '../api/community';
import type { FeatureSubmission, FeatureView } from '../api/featureBoard';
import { FormResources } from '../api/resources';
import { ApiError, FormTransport } from '../api/transport';
import type { FeatureBoardControllerOptions } from '../features/feature-board/controller';
import { createMembershipConsumer, type MembershipConsumer } from '../membership/membershipConsumer';
import { HealthConnectionController } from '../wearables/connection';

const GENERATION = 'gallery-generation';
let keys = 0;
/** Command keys for the preview: a counter, so no page needs a secure random source. */
export const galleryKey = (): string => `gallery-key-${String(++keys).padStart(4, '0')}`;

/* ---------------- a signed-in transport that never leaves the page ---------------- */

const ORIGIN = 'https://form.gallery.invalid';
type Respond = (method: string, path: string, body: Record<string, unknown> | undefined) => unknown;

/**
 * The real transport with a stored synthetic session and a `fetch` that answers from `respond`. An unanswered path
 * reads as a 404, so a screen shows its own unavailable state instead of reaching a server.
 */
async function galleryTransport(respond: Respond): Promise<FormTransport> {
  const envelope = JSON.stringify({ version: 1, baseURL: ORIGIN, token: 'gallery-session' });
  const answer = async (url: unknown, init?: { method?: string; body?: unknown }) => {
    const path = new URL(String(url)).pathname;
    const raw = typeof init?.body === 'string' ? init.body : undefined;
    const value = path === '/v1/me' ? {} : respond(String(init?.method ?? 'GET'), path, raw ? JSON.parse(raw) as Record<string, unknown> : undefined);
    const found = value !== undefined;
    const text = JSON.stringify(found ? value : { error: { code: 'not_found', message: 'Gallery: not part of this preview.' } });
    return { ok: found, status: found ? 200 : 404, headers: { get: () => null }, json: async () => JSON.parse(text) as unknown };
  };
  const api = new FormTransport(ORIGIN, {
    async load() { return envelope; },
    async save() { /* nothing is stored */ },
    async clear() { /* nothing is stored */ },
  }, answer as unknown as typeof fetch);
  await api.restore();
  return api;
}

/* ---------------- Activity calendar ---------------- */

const ZONE = 'America/New_York';
export const ACTIVITY_TODAY = '2026-10-09';
/** Noon on Friday 9 October 2026 in the fixture's zone: the page's fixed "now". */
export const ACTIVITY_NOW = Date.parse('2026-10-09T16:00:00Z');

const press: ExerciseSnapshot = {
  ref: { source: 'global', id: 'chest-press' }, name: 'Chest press', description: '', movement: null, measurementType: 'repetitions',
  kind: 'resistance', loadApplicability: 'applicable', loadLabel: 'Weight', guidance: 'globalReference', cueStatus: 'globalReference',
  safetyAssessment: 'notEstablished',
};
const calendar: ActivityCalendar = {
  timeZone: ZONE, activationDate: '2026-10-01', revision: 1, calendarPolicy: 'activity-calendar-intl-v1', createdAt: '2026-10-01T04:00:00Z',
};
function planDay(localDate: string, expectation: DayExpectation): PlanDaySnapshot {
  return {
    localDate, revision: 1, timeZone: ZONE, dayStartAt: `${localDate}T04:00:00Z`, dayEndAt: `${localDate}T04:00:00Z`,
    calendarPolicy: 'activity-calendar-intl-v1', scheduleId: 'schedule-1', scheduleRevision: 1, expectation, planSnapshot: null,
    origin: 'acceptedSchedule', supersedesRevision: null,
  };
}
function day(localDate: string, state: AdherenceDay['state'], expectation: DayExpectation | null = 'workout'): AdherenceDay {
  const actual: AdherenceDay['actual'] = state === 'activityRecorded' ? 'met' : state === 'pending' ? 'pending'
    : state === 'missed' || state === 'protectedMiss' ? 'not_met' : 'unknown';
  return {
    actual, currentPlanDays: 3, longestPlanDays: 5, localDate, state, dayStartAt: `${localDate}T04:00:00Z`,
    dayEndAt: `${localDate}T04:00:00Z`, timeZone: ZONE, revision: 1, planDay: expectation ? planDay(localDate, expectation) : null,
  };
}
const adherence: Adherence = {
  policyVersion: 'activity-adherence-v1', asOf: '2026-10-09T16:00:00Z', timeZone: ZONE, coverageStart: '2026-10-01',
  throughDate: '2026-10-08', currentPlanDays: 3, longestPlanDays: 5, satisfiedDaysInCurrentStreak: 2, protectedDaysInCurrentStreak: 1,
  monthlyAllowance: { month: '2026-10', protectedDate: '2026-10-05', remaining: 0 },
  days: [
    day('2026-10-03', 'activityRecorded'), day('2026-10-04', 'plannedRest', 'rest'), day('2026-10-05', 'protectedMiss'),
    day('2026-10-06', 'missed'), day('2026-10-07', 'unknownPlan', null), day('2026-10-08', 'activityRecorded'),
    day(ACTIVITY_TODAY, 'pending'),
  ],
  sourceGeneration: { activity: 1, projectionRevision: 1, legacyAvailable: false, legacy: [] },
};
const KG40: Load = { state: 'knownValue', value: 40, unit: 'kg', basis: 'total' };
function entry(id: string, localDate: string): ActivityEntry {
  return {
    id, revision: 1, status: 'recorded', performedConfirmed: true, draftId: `draft_${id}`, acknowledgedIssues: [],
    date: {
      localDate, timeZone: ZONE, calendar: 'iso8601', source: 'selected', capturedAt: '2026-10-09T15:00:00Z',
      referenceLocalDate: ACTIVITY_TODAY, confirmed: true,
    },
    kind: 'workout', source: 'manual',
    items: [{
      id: `${id}_item_0`, exercise: press.ref, load: KG40, snapshot: press,
      sets: [8, 8, 6].map((repetitions, index) => ({ id: `${id}_set_${index}`, repetitions, load: KG40 })),
    }],
    createdAt: '2026-10-09T15:00:00Z', updatedAt: '2026-10-09T15:00:00Z',
  };
}

/** The real entry consumer over a request port that only answers the three calendar reads. */
export function galleryActivity(): ActivityEntryConsumer {
  const entries = [entry('entry-1', '2026-10-08'), entry('entry-2', '2026-10-03')];
  const request = async (path: string): Promise<unknown> => {
    if (path === '/v1/activity/calendar') return calendar;
    if (path.startsWith('/v1/activity/adherence?')) return adherence;
    if (path.startsWith('/v1/activity/entries?')) return { items: entries, nextCursor: null };
    throw new ApiError(404, 'not_found', 'Gallery: not part of this preview.');
  };
  const resources = new ActivityResources({ request: request as ActivityApi['request'] });
  const controller = new DraftController(GENERATION, resources, galleryKey);
  return new ActivityEntryConsumer({
    isCurrentSession: () => true,
    activity: { resources, controller, newSecureKey: galleryKey, sessionGeneration: GENERATION },
  });
}

/* ---------------- Apple Health connection ---------------- */

const HEALTH_NOW = Date.UTC(2026, 11, 11, 12);
export const galleryHealthNow = (): number => HEALTH_NOW;

/**
 * The real connection controller over a stand-in native port. `connected` has already asked for access and imported
 * once; otherwise Health is available and nothing has been asked. Import results are page counts only, never values.
 */
export async function galleryHealth(connected: boolean): Promise<HealthConnectionController> {
  const connection = { connectionId: 'gallery-connection', generation: 1 };
  const controller = new HealthConnectionController({
    native: { availability: async () => 'available', requestRead: async () => 'prompted', cancelAll: async () => undefined },
    types: ['workouts', 'steps', 'sleep'], connection,
    importer: {
      refresh: async () => ({ status: 'complete', pages: 1 }),
      retryUnknown: async () => ({ status: 'complete', pages: 1 }),
      disconnect: async () => ({ disconnected: true, purged: true }),
    },
    importInput: type => ({ ...connection, type, from: '2026-11-11', to: '2026-12-11', cursor: null }),
    accessRequested: connected, lastSyncedAt: connected ? HEALTH_NOW - 5 * 60 * 1000 : null,
    newKey: galleryKey, now: galleryHealthNow, isCurrentSession: () => true,
  });
  await controller.load();
  if (connected) await controller.sync();
  return controller;
}

/* ---------------- Membership ---------------- */

export const GALLERY_MEMBER = { accountId: 'gallery-member', appAccountToken: '11111111-1111-4111-8111-111111111111' };

/**
 * The real membership consumer over a stand-in store. One invented plan with a placeholder price; choosing it reads as
 * cancelled, so the page never claims a purchase. `member` starts with an active sample entitlement instead.
 */
export async function galleryMembership(member: boolean): Promise<MembershipConsumer> {
  const active = member ? ['form_plus'] : [];
  const session = {
    account: GALLERY_MEMBER, generation: GENERATION, isCurrent: () => true, redeem: async () => ({}),
    readEntitlements: async () => ({
      ...GALLERY_MEMBER, active,
      grants: active.map(id => ({ id: `grant-${id}`, entitlement: id, source: 'apple' as const, sourceId: '100',
        grantedAt: '2026-11-01T00:00:00Z', expiresAt: '2027-11-01T00:00:00Z', environment: 'Sandbox' as const, active: true })),
      purchases: { status: 'unconfigured' as const, environment: 'Sandbox' as const, chargesEnabled: false as const,
        verification: 'apple_jws_offline' as const, onlineCertificateRevocation: false as const },
    }),
    deliver: async () => ({ status: 'unknown' as const, code: 'gallery' }),
  };
  const consumer = createMembershipConsumer({
    scope: { accountId: GALLERY_MEMBER.accountId, generation: GENERATION, isCurrent: () => true },
    membership: {
      captureSession: () => session, configuration: () => ({ purchases: 'configured', promos: false }),
      native: {
        products: async () => ({
          products: [{ id: 'gallery.sample.yearly', displayName: 'Sample yearly plan', description: 'A placeholder plan for this preview.',
            displayPrice: 'Sample price', price: '1.00', currencyCode: 'USD', type: 'autoRenewable' }],
          missingProductIds: [],
        }),
        purchase: async productId => ({ status: 'cancelled', productId }),
        restore: async () => ({ transactions: [], truncated: false }),
        currentEntitlements: async () => ({ transactions: [], truncated: false }),
      },
      newIdempotencyKey: galleryKey, openManageSubscriptions: async () => undefined,
    },
  });
  await consumer.load();
  return consumer;
}

/* ---------------- Feature board ---------------- */

const AT = '2026-12-01T10:00:00.000Z';
const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const C = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const S = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const request = (id: string, over: Partial<FeatureView>): FeatureView => ({
  id, title: 'Rest timer presets', description: 'Save the rest lengths I use most so each set starts faster.', category: 'workouts',
  status: 'planned', statusReason: null, revision: 1, createdAt: AT, visibility: 'published', authorLabel: 'Form member', voteCount: 4,
  supported: false, ...over,
});

/** Three invented requests held in memory; support and a new request change only this page's copy. */
export function galleryBoard(): FeatureBoardControllerOptions['resources'] {
  const features = new Map<string, FeatureView>([
    [A, request(A, {})],
    [B, request(B, { title: 'Plate math helper', description: 'Show which plates to load for the bar weight.', status: 'in_progress', category: 'plans', voteCount: 9 })],
    [C, request(C, { title: 'Bigger timer digits', description: 'Make the rest countdown readable from across the room.', status: 'released', category: 'accessibility', voteCount: 21 })],
  ]);
  const submissions: FeatureSubmission[] = [];
  const missing = () => new ApiError(404, 'board_not_found', 'This request is unavailable.');
  const unused = () => Promise.reject(new ApiError(404, 'not_found', 'Gallery: not part of this preview.'));
  return {
    browse: async (query = {}) => ({
      features: [...features.values()].filter(feature => !query.status || feature.status === query.status), page: 1, pageSize: 20, hasMore: false,
    }),
    detail: async (id) => {
      const feature = features.get(id);
      if (!feature) throw missing();
      return { requestedId: id, canonicalId: id, combined: false, feature };
    },
    setVote: async (id, active) => {
      const feature = features.get(id);
      if (!feature) throw missing();
      const next = { ...feature, supported: active, voteCount: feature.voteCount + (active === feature.supported ? 0 : active ? 1 : -1), revision: feature.revision + 1 };
      features.set(id, next);
      return { featureId: id, active, revision: next.revision };
    },
    ownSubmissions: async () => ({ submissions }),
    withdraw: unused,
    capabilities: unused,
    submit: async (input) => {
      const submission: FeatureSubmission = { id: S, featureId: S, canonicalFeatureId: S, title: input.title, description: input.description,
        category: input.category, revision: 1, visibility: 'pending', createdAt: AT };
      submissions.push(submission);
      return submission;
    },
    report: async () => ({ receiptId: 'gallery-receipt', status: 'pending' }),
    ownVotes: async () => ({ votes: [] }),
    correct: unused,
  };
}

/* ---------------- Community ---------------- */

const G = '11111111-1111-4111-8111-111111111111';
const M = '22222222-2222-4222-8222-222222222222';
const O = '55555555-5555-4555-8555-555555555555';
const P = '44444444-4444-4444-8444-444444444444';
const Q = '66666666-6666-4666-8666-666666666666';
const POSTED = '2026-12-09T12:00:00.000Z';
const EXPIRES = '2026-12-16T12:00:00.000Z';
const SHARING = ['participation', 'workout', 'exerciseSnack', 'planAdherence', 'workoutMinutes', 'exerciseCount', 'streakDays'] as const;
type Sharing = Record<typeof SHARING[number], boolean>;

/** One invented group with two aliases and one check-in; the transport is disposed with the returned resources. */
export async function galleryCommunity(): Promise<CommunityResources> {
  const group = { id: G, memberId: M, name: 'Morning movers', role: 'member', revision: 1 };
  const members = [{ memberId: M, alias: 'Leaf', role: 'member', revision: 1 }, { memberId: O, alias: 'Oak', role: 'owner', revision: 1 }];
  const sharing = { revision: 1, flags: Object.fromEntries(SHARING.map(field => [field, false])) as Sharing };
  const sharingWire = () => ({ revision: sharing.revision, flags: sharing.flags,
    enabledAt: Object.fromEntries(SHARING.filter(field => sharing.flags[field]).map(field => [field, POSTED])) });
  const api = await galleryTransport((method, full, body) => {
    const path = full.replace('/v1/community', '');
    switch (`${method} ${path}`) {
      case 'GET /groups': return [group];
      case 'GET /me/removed-memberships': return [];
      case `GET /groups/${G}`: return { ...group, members };
      case `GET /groups/${G}/me/sharing`: return sharingWire();
      case `PATCH /groups/${G}/me/sharing`:
        sharing.revision += 1; sharing.flags = { ...(body?.flags as Sharing) };
        return sharingWire();
      case 'GET /me/matching': return { revision: 0, generation: 0, state: 'cancelled', assignedGroupId: null, preferences: null,
        queuedAt: null, cooldownUntil: null, missedBatches: 0, relaxation: [] };
      case `GET /groups/${G}/posts`: return { posts: [{ id: Q, revision: 1, kind: 'check_in', state: 'published', createdAt: POSTED,
        expiresAt: EXPIRES, template: 'checking_in', memberId: O, alias: 'Oak' }], nextCursor: null };
      case `POST /groups/${G}/posts`: return { id: P, revision: 1, kind: 'check_in', state: 'pending', createdAt: POSTED, expiresAt: EXPIRES,
        template: body?.template, memberId: M, alias: 'Leaf' };
      default: return undefined;
    }
  });
  return new CommunityResources(api);
}

/* ---------------- Bug report ---------------- */

const R = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

/** Resources whose only answers are an empty report list and a received report; a sent report stays on this page. */
export async function galleryBugReports(): Promise<FormResources> {
  const api = await galleryTransport((method, path, body) => {
    if (path !== '/v1/bug-reports') return undefined;
    if (method === 'GET') return { reports: [] };
    if (method === 'POST') return { report: { ...body, id: R, state: 'received', createdAt: POSTED }, replayed: false, duplicate: false };
    return undefined;
  });
  return new FormResources(api);
}

export const GALLERY_GENERATION = GENERATION;
