import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { chmodSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer, type FormServer, type ServerConfig } from '../src/server.js';
import { addCalendarDays, localDate } from '../src/activity/index.js';
import { createManualMeasurements } from '../src/body/measurements.js';
import { formatManualRetentionHeader } from '../src/body/manual-retention-contract.js';
import { allFalse } from '../src/community/index.js';
import { createFeatureBoardRoutes } from '../src/community/board/routes.js';
import { createCommunityExtensionRoutes } from '../src/community/extension-routes.js';
import { createCommunityRoutes } from '../src/community/routes.js';
import { openAccountDeletion, setUpAccountDeletion } from '../src/lifecycle/deletion-composition.js';
import { lifecyclePolicy } from '../src/lifecycle/service.js';
import type { Sqlite } from '../src/storage.js';
import { createStandardTurnUsageBinding } from '../src/integration/standard-coaching/usage-binding.js';
import type { StandardCoachingConfiguration } from '../src/integration/standard-coaching/composition.js';
import { createStandardWireCodec } from '../src/voice-coaching/standard/wire-codec.js';
import { nutritionWireSchema } from '../src/integration/nutrition-conversation/wire.js';
import { usageSettings } from './usage-limits/policy-fixture.js';
import type { SuppressionLedger } from '../src/lifecycle/types.js';
import { RuntimeOwner } from '../src/runtime-modules/admission.js';
import { deployment, provision } from './runtime-modules/fixture.js';
import { personalFields, unknownLoad } from './activity/fixture.js';
import { manualRetentionAttempt, manualRetentionGrant } from './body/manual-retention-fixture.js';
import { moduleMigrations, suppressionLedger } from './integration/account-modules/fixture.js';

// Made-up accounts on temporary databases. Every route is called with the owner's real identifiers by people who must not reach them.
const origin = 'http://127.0.0.1:47841';
const secret = 'synthetic-access-matrix-secret-over-32-characters';
const password = 'synthetic-access-matrix-password-1';
const people = ['owner', 'member', 'left', 'stranger', 'ended', 'closing', 'second', 'third'] as const;
type Name = typeof people[number];
const address = (name: Name) => `${name}@synthetic.invalid`;
/** Text only the owner may ever read, and text the owner shares with the group. */
const own = 'Owner-private-text', shared = 'Owner-group-text';
const zone = 'America/New_York', today = localDate(new Date().toISOString(), zone);

type Person = { token: string; accountId: string; authUserId: string };
type Reply = { status: number; text: string; value: any };
type World = Record<string, any>;
type Row = {
  /** As the server registers it. */
  route: string;
  path?: (w: World) => string;
  body?: (w: World) => unknown;
  headers?: (w: World) => Record<string, string>;
  key?: string;
  /** What the owner gets. It shows that the refused calls were refused for who sent them. */
  owner: number;
  save?: (w: World, value: any, db: Sqlite) => void;
  /** Called by the owner only after everybody else has tried, because it ends or changes the thing it names. */
  last?: true;
  /** What a member of the same group, or somebody who has left it, gets where that is more than a stranger does. */
  member?: number;
  left?: number;
  /** What anybody gets who sends this. */
  anyone?: number;
};

const planItem = (w: World, id: string) => ({ id, exerciseId: w.exerciseId, setTarget: 3, repMin: 8, repMax: 12, targetKg: 43.21 });
const activityItems = (w: World) => [{ id: 'personal-item', exercise: { source: 'personal', id: w.activityExerciseId, revision: 1 }, load: unknownLoad }];
const activityEntry = (w: World) => ({ date: { localDate: today, timeZone: zone, calendar: 'iso8601', source: 'selected', capturedAt: w.now,
  referenceLocalDate: today, confirmed: true }, kind: 'workout', items: activityItems(w), performedConfirmed: true, source: 'manual', draftId: 'draft-1', acknowledgedIssues: [] });
const board = (title: string) => ({ title, description: 'Please offer larger labels for exercise selection.', category: 'accessibility',
  policyVersion: 'form_feature_board_v1', policyAccepted: true, audienceAccepted: true });
const matching = { alias: shared, intent: 'accountability', language: 'en', goals: ['strength'], region: 'US-NE', location: 'anywhere', priorities: ['location', 'goals'],
  relax: { broaderRegion: true, mixedGoals: true }, willingHost: false, fillExistingGroups: true, membershipDisclosureAccepted: true, policyVersion: 'community-v1' };

const limits = { maxAudioBytes: 128, maxEnvelopeBytes: 4096, maxTextCharacters: 128 }, codec = createStandardWireCodec(limits);
const question = { schema: nutritionWireSchema, requestId: '6f1f1c1e-1d1b-4c1a-8b1a-1a1a1a1a1a1c' };
/** What the made-up speech service hears. */
let heard = own;
const spoken = { audio: new Uint8Array([1, 2, 3]), mediaType: 'audio/wav' as const };
// Structural fake: the real grounded host needs a private projection that Lift does not carry.
const coaching: StandardCoachingConfiguration = { limits, deadlineMs: 5000, accounting: 'server_ledger', forTurn: (_scope, turn, ledger) => ({
  assertCurrent() {}, grounding: { host: { configured: true, answer: () => ({ status: 'informative' }) } as never,
    request: { retrieval: { query: 'FLE-S01', topic: 'EXU-B5', access: 'full', limit: 1 }, context: { revision: 'synthetic:1', facts: [], supersedesRevision: null } },
    maxTextCharacters: 32_000, maxProviderTextBytes: 200_000, assertAuthorized() {}, assertDisclosureAllowed() {} },
  provider: { enabled: true, transcribe: async () => ({ kind: 'succeeded', value: heard }), complete: async () => ({ kind: 'succeeded', value: heard }), synthesize: async () => ({ kind: 'succeeded', value: spoken }) },
  ...createStandardTurnUsageBinding({ ledger: ledger!, turn, subjectId: 'synthetic-subject' }) }) };
const range = (value: number, low: number, high: number) => ({ value, low, high });
const scan = { schema: 'form.body-scan/v1', method: 'projected_2d_v1', confidence: 'medium', minimumConfidence: 0.8, disagreement: 0.03,
  ranges: { torsoToLeg: range(0.615, 0.55, 0.68), shoulderToHip: range(1.5, 1.31, 1.69), upperArmToForearm: range(1.1, 0.96, 1.24), armSpanToHeight: range(1.01, 0.88, 1.14) },
  femurToTibiaRatio: 1.02, capture: { motion: 'measured', maxTiltDeg: 1.2, shortEdgePx: 3024, lensType: 'rear_wide', zoomFactor: 1, visionRevision: 1 },
  consentedAt: '2026-12-15T10:00:00.000Z' };
const rep = (repIndex: number) => ({ repIndex, bottomKneeAngleDeg: 78, bottomThighAngleDeg: -4, torsoLeanDeg: 38, eccentricSec: 2.1, pauseSec: 0.3,
  concentricSec: 1.1, horizontalDriftPct: 2.4, horizontalDriftCm: 3.1, meanVelocityMs: 0.52, status: 'pass' });
const formCheck = { schemaVersion: 1, exerciseKind: 'squat', exerciseLabel: own, exerciseOccurrenceId: 'occurrence-1', setRevision: 1, captureMode: 'post_clip',
  captureProtocol: { cameraView: 'side', fps: 30, trackerMode: 'pose_and_plate', plateCalibrated: true, plateDiameterMm: 450, protocolFingerprint: 'side-30-plate-450-v1' },
  summary: { repCount: 2, validFrameRatio: 0.96, avgBottomKneeAngleDeg: 78, avgBottomThighAngleDeg: -4, avgTorsoLeanDeg: 38, avgEccentricSec: 2.1,
    avgConcentricSec: 1.1, maxHorizontalDriftPct: 3.2, maxHorizontalDriftCm: 4.1, meanConcentricVelocityMs: 0.52, velocityLossPct: 6 },
  reps: [rep(1), rep(2)], barPathSummary: [{ x: 0.5, y: 0.1, phase: 'eccentric', repIndex: 1 }, { x: 0.51, y: 0.8, phase: 'eccentric', repIndex: 1 },
    { x: 0.5, y: 0.1, phase: 'concentric', repIndex: 1 }],
  critique: { strengths: ['Consistent depth'], issues: [], proportionAdjusted: true },
  capability: { depthConsistency: 80, tempoControl: 70, barPathEfficiency: 75, romScore: 88, overallScore: 72 } };

const everyday: Row[] = [
  { route: 'GET /v1/me', owner: 200 },
  { route: 'GET /v1/me/settings', owner: 200 },
  { route: 'GET /v1/me/plus-preview', owner: 200, save: (w, v) => { w.previewAccountId = v.accountId; } },
  { route: 'POST /v1/me/plus-preview', body: w => ({ accountId: w.previewAccountId }), owner: 403 },
  { route: 'GET /v1/me/profile', owner: 200, save: (w, v) => { w.profileRevision = v.revision; } },
  { route: 'PATCH /v1/me/profile', body: w => ({ expectedRevision: w.profileRevision, name: own }), owner: 200 },
  { route: 'GET /v1/me/preferences', owner: 200, save: (w, v) => { w.preferencesRevision = v.revision; } },
  { route: 'PATCH /v1/me/preferences', body: w => ({ expectedRevision: w.preferencesRevision, trainingDaysPerWeek: 4 }), owner: 200 },
  { route: 'GET /v1/me/ui-customization', owner: 200, save: (w, v) => { w.uiConfig = v.config; } },
  { route: 'PUT /v1/me/ui-customization', body: w => ({ expectedRevision: 0, config: w.uiConfig }), owner: 200 },
  { route: 'PATCH /v1/me/ui-customization', body: w => ({ expectedRevision: 1, coach: { ...w.uiConfig.coach, showQuickChips: true } }), owner: 200 },
  { route: 'POST /v1/me/ui-customization/reset', body: () => ({ expectedRevision: 2 }), owner: 200, last: true },
  { route: 'GET /v1/me/onboarding', owner: 200, save: (w, v) => { w.onboardingRevision = v.revision; } },
  { route: 'PATCH /v1/me/onboarding', body: w => ({ expectedRevision: w.onboardingRevision, step: 'review', answers: { name: own, age: 30, goals: ['Synthetic goal'], trainingBackground: 'new', injuryHistory: '' } }), owner: 200, last: true },
  { route: 'POST /v1/me/onboarding/complete', body: w => ({ expectedRevision: w.onboardingRevision + 1 }), owner: 200, last: true },
  { route: 'GET /v1/exercises', owner: 200, save: (w, v) => { w.exerciseId = v.items[0].id; } },
  { route: 'PUT /v1/me/progress-favorites', body: w => ({ expectedRevision: 0, order: [w.exerciseId] }), owner: 200 },
  { route: 'GET /v1/exercises/:exerciseId', path: w => `/v1/exercises/${w.exerciseId}`, owner: 200 },
  { route: 'GET /v1/exercises/:exerciseId/cue-preferences', path: w => `/v1/exercises/${w.exerciseId}/cue-preferences`, owner: 200 },
  { route: 'PATCH /v1/exercises/:exerciseId/cue-preferences', path: w => `/v1/exercises/${w.exerciseId}/cue-preferences`,
    body: () => ({ expectedRevision: 0, kept: [], rejected: [], order: [], replacementRequested: [] }), owner: 200 },
  { route: 'GET /v1/me/custom-exercises', owner: 200 },
  { route: 'POST /v1/me/custom-exercises', body: () => ({ name: own }), owner: 201, save: (w, v) => { w.customExerciseId = v.id; } },
  { route: 'GET /v1/me/custom-exercises/:exerciseId', path: w => `/v1/me/custom-exercises/${w.customExerciseId}`, owner: 200 },
  { route: 'PATCH /v1/me/custom-exercises/:exerciseId', path: w => `/v1/me/custom-exercises/${w.customExerciseId}`,
    body: () => ({ expectedRevision: 1, loadLabel: own }), owner: 200 },
  { route: 'POST /v1/me/custom-exercises/:exerciseId/retire', path: w => `/v1/me/custom-exercises/${w.customExerciseId}/retire`,
    body: () => ({ expectedRevision: 2 }), owner: 200, last: true },
  { route: 'POST /v1/plans', body: w => ({ name: own, minutes: 30, items: [planItem(w, 'item-1'), planItem(w, 'item-2')] }), owner: 201,
    save: (w, v) => { w.planId = v.id; w.planRevision = v.revision; } },
  { route: 'POST /v1/plans', key: 'second-plan', body: w => ({ name: `${own} two`, minutes: 30, items: [planItem(w, 'item-3'), planItem(w, 'item-4')] }), owner: 201,
    save: (w, v) => { w.secondPlanId = v.id; } },
  { route: 'POST /v1/plans', key: 'coach-plan', body: w => ({ name: own, minutes: 30, items: [planItem(w, 'item-5')] }), owner: 201,
    save: (w, v) => { w.coachPlanId = v.id; } },
  { route: 'POST /v1/coach/turn', body: w => ({ planId: w.coachPlanId, message: 'Shorten today to 20 minutes' }), owner: 200,
    save: (w, v) => { w.proposalId = v.proposal.proposalId; w.operations = v.proposal.operations; } },
  { route: 'GET /v1/coach/history', owner: 200 },
  { route: 'POST /v1/plans/:planId/edits', path: w => `/v1/plans/${w.coachPlanId}/edits`,
    body: w => ({ expectedRevision: 1, proposalId: w.proposalId, operations: w.operations }), owner: 200,
    save: (w, v) => { w.coachChangeId = v.changeId; } },
  { route: 'POST /v1/plans/:planId/edits/:changeId/undo', path: w => `/v1/plans/${w.coachPlanId}/edits/${w.coachChangeId}/undo`,
    body: () => ({ expectedRevision: 2 }), owner: 200 },
  { route: 'POST /v1/plans/first', body: w => ({ profileRevision: w.profileRevision, preferencesRevision: w.preferencesRevision }), owner: 409, last: true },
  { route: 'GET /v1/plans', owner: 200 },
  { route: 'GET /v1/plans/:planId', path: w => `/v1/plans/${w.planId}`, owner: 200 },
  { route: 'POST /v1/plans/item-moves', body: w => ({ fromPlanId: w.planId, itemId: 'item-2', toPlanId: w.secondPlanId, position: 0,
    expectedRevisions: { [w.planId]: 1, [w.secondPlanId]: 1 } }), owner: 200, save: (w, v) => { w.moveId = v.moveId; } },
  { route: 'POST /v1/plans/item-moves/:moveId/undo', path: w => `/v1/plans/item-moves/${w.moveId}/undo`,
    body: w => ({ expectedRevisions: { [w.planId]: 2, [w.secondPlanId]: 2 } }), owner: 200, last: true },
  { route: 'PATCH /v1/plans/:planId', path: w => `/v1/plans/${w.planId}`, body: w => ({ expectedRevision: 3, name: own, minutes: 35, items: [planItem(w, 'item-1')] }), owner: 200, last: true },
  { route: 'POST /v1/workout-sessions', body: w => ({ planId: w.planId, expectedPlanRevision: 2 }), owner: 201,
    save: (w, v) => { w.sessionId = v.id; w.occurrenceId = v.occurrences[0].id; } },
  { route: 'POST /v1/workout-sessions/:sessionId/sets', path: w => `/v1/workout-sessions/${w.sessionId}/sets`,
    body: w => ({ occurrenceId: w.occurrenceId, setNumber: 1, expectedRevision: 1, reps: 8, weightKg: 43.21, status: 'confirmed' }), owner: 201,
    save: (w, v) => { w.setId = v.set.id; } },
  { route: 'GET /v1/workout-sessions/active', owner: 200 },
  { route: 'GET /v1/workout-sessions/:sessionId', path: w => `/v1/workout-sessions/${w.sessionId}`, owner: 200, save: (w, v) => { w.sessionRevision = v.revision; } },
  { route: 'PATCH /v1/workout-sessions/:sessionId/sets/:setId', path: w => `/v1/workout-sessions/${w.sessionId}/sets/${w.setId}`,
    body: () => ({ expectedRevision: 1, reps: 9, weightKg: 43.21, status: 'confirmed' }), owner: 200, last: true },
  { route: 'POST /v1/workout-sessions/:sessionId/complete', path: w => `/v1/workout-sessions/${w.sessionId}/complete`, body: w => ({ expectedRevision: w.sessionRevision + 1 }), owner: 200, last: true },
  { route: 'POST /v1/workout-sessions/:sessionId/sets/:setId/void', path: w => `/v1/workout-sessions/${w.sessionId}/sets/${w.setId}/void`,
    body: () => ({ expectedRevision: 2 }), owner: 200, last: true },
  { route: 'PUT /v1/schedule/template', body: w => ({ expectedRevision: 0, zone, template: [1, 2, 3, 4, 5, 6, 7].map(weekday => ({ weekday, planId: w.secondPlanId })) }), owner: 200,
    save: (w, v) => { w.scheduleRevision = v.revision; } },
  { route: 'POST /v1/schedule/changes', body: w => ({ expectedRevision: w.scheduleRevision, kind: 'skip', fromDate: addCalendarDays(today, 2) }), owner: 201,
    save: (w, v) => { w.changeId = v.change.id; w.scheduleRevision = v.revision; } },
  { route: 'GET /v1/schedule', path: () => `/v1/schedule?from=${today}&to=${addCalendarDays(today, 6)}`, owner: 200 },
  { route: 'DELETE /v1/schedule/changes/:changeId', path: w => `/v1/schedule/changes/${w.changeId}?expectedRevision=${w.scheduleRevision}`, owner: 200, last: true },
  // Archiving may also revise the schedule when this plan supplied the original suggestion.
  { route: 'POST /v1/plans/:planId/archive', path: w => `/v1/plans/${w.planId}/archive`, body: () => ({ expectedRevision: 4 }), owner: 200, last: true },
  { route: 'GET /v1/history', owner: 200 },
  { route: 'GET /v1/stats', owner: 200 },
  { route: 'GET /v1/stats/trends', path: () => `/v1/stats/trends?zone=${zone}`, owner: 200 },
  { route: 'GET /v1/entitlements', owner: 200 },
  { route: 'POST /v1/promo-redemptions', body: () => ({ code: 'SYNTHETIC' }), owner: 201 },
];

const inside = (kind: 'groupId' | 'matchedId') => (rest: string) => (w: World) => `/v1/community/groups/${w[kind]}${rest.replace(/:(\w+)/g, (_, id: string) => w[id])}`;
/** A group somebody made, and one the matching job made, where members decide together. */
const group = inside('groupId'), matched = inside('matchedId');
const community: Row[] = [
  { route: 'POST /v1/community/groups', body: () => ({ name: shared, alias: shared, membershipDisclosureAccepted: true }), owner: 201, save: (w, v) => { w.groupId = v.id; w.memberId = v.memberId; } },
  { route: 'POST /v1/community/groups/:groupId/invitations', path: group('/invitations'), body: () => ({}), key: 'invite-member', owner: 201, save: (w, v) => { w.usedToken = v.token; } },
  { route: 'POST /v1/community/groups/:groupId/invitations', path: group('/invitations'), body: () => ({}), key: 'invite-left', owner: 201, save: (w, v) => { w.leftToken = v.token; } },
  { route: 'POST /v1/community/groups/:groupId/invitations', path: group('/invitations'), body: () => ({}), key: 'invite-third', owner: 201, save: (w, v) => { w.thirdToken = v.token; } },
  { route: 'POST /v1/community/groups/:groupId/invitations', path: group('/invitations'), body: () => ({}), key: 'invite-open', owner: 201, save: (w, v) => { w.inviteId = v.id; w.openToken = v.token; } },
  { route: 'POST /v1/community/groups/:groupId/invitations', path: group('/invitations'), body: () => ({}), key: 'invite-spare', owner: 201, save: (w, v) => { w.spareInviteId = v.id; } },
  { route: 'POST /v1/community/groups', key: 'matched-group', body: () => ({ name: shared, alias: shared, membershipDisclosureAccepted: true }), owner: 201, save: (w, v) => { w.matchedId = v.id; w.matchedMemberId = v.memberId; } },
  ...['member', 'second', 'third', 'left'].map((name): Row => ({ route: 'POST /v1/community/groups/:groupId/invitations', path: matched('/invitations'), body: () => ({}), key: `matched-${name}`, owner: 201, member: 404,
    save: (w, v) => { w[`${name}MatchedToken`] = v.token; } })),
  { route: 'POST /v1/community/me/matching/enroll', body: () => ({ expectedRevision: 0, preferences: matching }), owner: 200, member: 409 },
  { route: 'PATCH /v1/community/me/matching', body: () => ({ expectedRevision: 1, preferences: matching }), owner: 200, member: 409 },
];
const communityUse: Row[] = [
  { route: 'GET /v1/community/groups', owner: 200, member: 200 },
  { route: 'GET /v1/community/groups/:groupId', path: group(''), owner: 200, member: 200, save: (w, v) => { w.groupRevision = v.revision; w.group = v; } },
  { route: 'PATCH /v1/community/groups/:groupId', path: group(''), body: w => ({ name: shared, expectedRevision: w.groupRevision }), owner: 200, last: true },
  { route: 'GET /v1/community/groups/:groupId/invitations', path: group('/invitations'), owner: 200 },
  { route: 'POST /v1/community/groups/:groupId/invitations/:inviteId/replace', path: group('/invitations/:inviteId/replace'), body: () => ({ expectedRevision: 1 }), owner: 201, last: true },
  { route: 'POST /v1/community/groups/:groupId/invitations/:inviteId/revoke', path: group('/invitations/:spareInviteId/revoke'), body: () => ({ expectedRevision: 1 }), owner: 200, last: true },
  { route: 'POST /v1/community/groups/:groupId/reservations/:reservationId/invitations', path: matched('/reservations/:reservationId/invitations'), body: () => ({}), owner: 201, last: true },
  { route: 'GET /v1/community/groups/:groupId/me/sharing', path: group('/me/sharing'), owner: 200, member: 200 },
  { route: 'PATCH /v1/community/groups/:groupId/me/sharing', path: group('/me/sharing'), body: () => ({ expectedRevision: 1, flags: { ...allFalse(), workout: true } }), owner: 200, member: 200 },
  { route: 'POST /v1/community/groups/:groupId/me/withdraw', path: group('/me/withdraw'), body: () => ({}), owner: 200, member: 200, left: 200, last: true },
  { route: 'PATCH /v1/community/groups/:groupId/me', path: group('/me'), body: () => ({ alias: shared, expectedRevision: 1 }), owner: 200, member: 200, last: true },
  { route: 'GET /v1/community/groups/:groupId/summary', path: group(`/summary?from=${today}&to=${today}`), owner: 200, member: 200 },
  { route: 'GET /v1/community/me/removed-memberships', owner: 200 },
    { route: 'GET /v1/community/me/matching', owner: 200, save: (w, v) => { w.matching = v; } },
    { route: 'POST /v1/community/me/matching/cancel', body: () => ({ expectedRevision: 2 }), owner: 200, last: true },
  { route: 'GET /v1/community/groups/:groupId/policy', path: matched('/policy'), owner: 200, member: 200 },
  { route: 'PATCH /v1/community/groups/:groupId/me/profile-sharing', path: group('/me/profile-sharing'), body: () => ({ expectedRevision: 0,
    flags: { age: false, sex: false, region: true, avatar: false, adherence: false, ranking: false }, sexDescription: own, region: 'US-NE', avatar: 'leaf', audiencePreviewAccepted: true }), owner: 200, member: 200 },
  { route: 'GET /v1/community/groups/:groupId/me/profile-sharing', path: group('/me/profile-sharing'), owner: 200, member: 200 },
  { route: 'GET /v1/community/groups/:groupId/profiles', path: group('/profiles'), owner: 200, member: 200 },
  { route: 'POST /v1/community/groups/:groupId/posts', path: group('/posts'), body: () => ({ kind: 'win', text: shared, policyVersion: 'community-v1', audiencePreviewAccepted: true }), owner: 201, member: 201,
    save: (w, v, db) => { w.postId = v.id; db.prepare("UPDATE community_posts SET state='published' WHERE id=?").run(v.id); } },
  { route: 'GET /v1/community/groups/:groupId/posts', path: group('/posts'), owner: 200, member: 200 },
  { route: 'POST /v1/community/groups/:groupId/posts/:postId/react', path: group('/posts/:postId/react'), body: () => ({ active: true, reaction: 'cheer', expectedRevision: 0 }), owner: 200, member: 200 },
  { route: 'POST /v1/community/groups/:groupId/posts/:postId/hide', path: group('/posts/:postId/hide'), body: () => ({ expectedRevision: 1 }), owner: 200, last: true },
  { route: 'POST /v1/community/groups/:groupId/motions', path: matched('/motions'), body: () => ({ kind: 'growth', places: 1, expectedRevision: 1 }), owner: 201, member: 201, save: (w, v) => { w.motionId = v.id; w.motion = v; } },
  { route: 'GET /v1/community/groups/:groupId/motions', path: matched('/motions'), owner: 200, member: 200 },
  { route: 'GET /v1/community/groups/:groupId/removal-targets', path: matched('/removal-targets'), owner: 200, member: 200 },
  { route: 'POST /v1/community/groups/:groupId/motions/:motionId/ballot', path: matched('/motions/:motionId/ballot'), body: () => ({ choice: 'yes', expectedRevision: 0 }), owner: 200, member: 200 },
  { route: 'POST /v1/community/groups/:groupId/motions/:motionId/finalize', path: matched('/motions/:motionId/finalize'), body: () => ({}), owner: 409, member: 409 },
  { route: 'GET /v1/community/groups/:groupId/me/friend-reservations', path: matched('/me/friend-reservations'), owner: 200, member: 200 },
  { route: 'GET /v1/community/groups/:groupId/me/friend-reservations/:reservationId/invitation', path: matched('/me/friend-reservations/:reservationId/invitation'), owner: 404 },
  { route: 'POST /v1/community/groups/:groupId/safety-references', path: group('/safety-references'), body: w => ({ kind: 'post', resourceId: w.postId }), owner: 201, member: 201, save: (w, v) => { w.referenceId = v.id; w.reference = v; } },
  { route: 'POST /v1/community/reports', body: w => ({ category: 'other', text: own, safetyReference: w.referenceId }), owner: 201 },
  { route: 'GET /v1/community/me/reports', owner: 200 },
  { route: 'GET /v1/community/me/safety-notices', owner: 200 },
  { route: 'POST /v1/community/me/safety-notices/:noticeId/appeal', path: w => `/v1/community/me/safety-notices/${w.noticeId}/appeal`, body: () => ({ text: own, expectedRevision: 1 }), owner: 201 },
  { route: 'GET /v1/community/me/appeals', owner: 200 },
  { route: 'GET /v1/community/groups/:groupId/rankings', path: group('/rankings?metric=current_streak'), owner: 200, member: 200 },
  { route: 'GET /v1/community/me/blocks', owner: 200 },
  { route: 'POST /v1/community/groups/:groupId/members/:memberId/block', path: matched('/members/:secondMemberId/block'), body: () => ({}), owner: 200, member: 200, last: true },
  { route: 'POST /v1/community/me/blocks/:blockId/unblock', path: w => `/v1/community/me/blocks/${w.blockId}/unblock`, body: () => ({ expectedRevision: 1 }), owner: 200, last: true },
  { route: 'PATCH /v1/community/groups/:groupId/members/:memberId/role', path: group('/members/:otherMemberId/role'), body: () => ({ role: 'admin', expectedRevision: 1 }), owner: 200, last: true },
  { route: 'POST /v1/community/groups/:groupId/members/:memberId/remove', path: group('/members/:otherMemberId/remove'), body: () => ({ expectedRevision: 2 }), owner: 200, last: true },
  { route: 'POST /v1/community/groups/:groupId/members/:memberId/allow-reinvite', path: group('/members/:otherMemberId/allow-reinvite'), body: () => ({ expectedRevision: 3 }), owner: 200, last: true },
  { route: 'POST /v1/community/groups/:groupId/close', path: group('/close'), body: () => ({ expectedRevision: 2 }), owner: 200, last: true },
  { route: 'POST /v1/community/groups/:groupId/leave', path: group('/leave'), body: () => ({}), owner: 409, member: 200, left: 200 },
  { route: 'POST /v1/community/invitations/preview', body: w => ({ token: w.openToken }), owner: 200, anyone: 200 },
  { route: 'POST /v1/community/invitations/join', body: w => ({ token: w.usedToken, alias: shared, membershipDisclosureAccepted: true }), owner: 404 },
  { route: 'GET /v1/community/board/capabilities', owner: 200 },
  { route: 'POST /v1/community/board/features', body: () => board(own), owner: 201, save: (w, v) => { w.submissionId = v.id; w.featureId = v.featureId; w.submission = v; } },
  { route: 'GET /v1/community/board/features', owner: 200 },
  { route: 'GET /v1/community/board/features/:id', path: w => `/v1/community/board/features/${w.featureId}`, owner: 200 },
  { route: 'POST /v1/community/board/features/:id/vote', path: w => `/v1/community/board/features/${w.featureId}/vote`, body: () => ({ active: true, expectedRevision: 1 }), owner: 200 },
  { route: 'POST /v1/community/board/features/:id/report', path: w => `/v1/community/board/features/${w.featureId}/report`, body: () => ({ reason: 'other' }), owner: 202 },
  { route: 'GET /v1/community/board/me/submissions', owner: 200 },
  { route: 'GET /v1/community/board/me/votes', owner: 200 },
  { route: 'POST /v1/community/board/submissions/:id/correct', path: w => `/v1/community/board/submissions/${w.submissionId}/correct`,
    body: w => ({ ...board(`${own} again`), expectedRevision: 1, expectedCanonicalFeatureId: w.featureId }), owner: 201, last: true,
    save: (w, v) => { w.submissionId = v.successor.id; } },
  { route: 'POST /v1/community/board/submissions/:id/withdraw', path: w => `/v1/community/board/submissions/${w.submissionId}/withdraw`, body: () => ({ expectedRevision: 1 }), owner: 200, last: true },
];
const activity: Row[] = [
  { route: 'GET /v1/activity/capabilities', owner: 200 },
  { route: 'POST /v1/activity/calendar', body: () => ({ timeZone: zone, confirmed: true }), owner: 201 },
  { route: 'GET /v1/activity/calendar', owner: 200 },
  { route: 'POST /v1/activity/exercises', body: () => ({ ...personalFields, name: own }), owner: 201, save: (w, v) => { w.activityExerciseId = v.id; } },
  { route: 'GET /v1/activity/catalog', owner: 200 },
  { route: 'GET /v1/activity/exercises', owner: 200 },
  { route: 'GET /v1/activity/exercises/:id', path: w => `/v1/activity/exercises/${w.activityExerciseId}`, owner: 200 },
  { route: 'POST /v1/activity/plans', body: w => ({ name: own, items: [{ id: 'personal-item', exercise: { source: 'personal', id: w.activityExerciseId, revision: 1 }, target: { load: unknownLoad } }] }), owner: 201,
    save: (w, v) => { w.activityPlanId = v.id; } },
  { route: 'POST /v1/activity/plans/import-legacy', body: w => ({ planId: w.planId, revision: 2 }), owner: 503 },
  { route: 'GET /v1/activity/plans', owner: 200 },
  { route: 'GET /v1/activity/plans/:id', path: w => `/v1/activity/plans/${w.activityPlanId}`, owner: 200 },
  { route: 'POST /v1/activity/schedule', body: w => ({ expectedRevision: 0, effectiveFrom: today, week: [1, 2, 3, 4, 5, 6, 7].map(isoWeekday => ({ isoWeekday, expectation: 'workout', plan: { id: w.activityPlanId, revision: 1 } })) }), owner: 201 },
  { route: 'GET /v1/activity/schedule', owner: 200 },
  { route: 'POST /v1/activity/schedule/days/:date/correct', path: () => `/v1/activity/schedule/days/${today}/correct`,
    body: w => ({ expectedRevision: 1, expectation: 'workout', plan: { id: w.activityPlanId, revision: 1 }, reason: 'scheduleWasIncorrect', confirmed: true }), owner: 200 },
  { route: 'POST /v1/activity/entries', body: activityEntry, owner: 201, save: (w, v) => { w.entryId = v.id; } },
  { route: 'GET /v1/activity/entries', path: () => `/v1/activity/entries?from=${today}&to=${today}`, owner: 200 },
  { route: 'GET /v1/activity/entries/:id', path: w => `/v1/activity/entries/${w.entryId}`, owner: 200 },
  { route: 'GET /v1/activity/adherence', path: () => `/v1/activity/adherence?from=${today}&to=${today}`, owner: 200 },
  { route: 'PATCH /v1/activity/entries/:id', path: w => `/v1/activity/entries/${w.entryId}`, body: w => ({ ...activityEntry(w), expectedRevision: 1 }), owner: 200, last: true },
  { route: 'POST /v1/activity/entries/:id/void', path: w => `/v1/activity/entries/${w.entryId}/void`, body: () => ({ expectedRevision: 2 }), owner: 200, last: true },
  { route: 'PATCH /v1/activity/plans/:id', path: w => `/v1/activity/plans/${w.activityPlanId}`, body: w => ({ expectedRevision: 1, name: own, items: [{ id: 'personal-item', exercise: { source: 'personal', id: w.activityExerciseId, revision: 1 }, target: { load: unknownLoad } }] }), owner: 200, last: true },
  { route: 'POST /v1/activity/plans/:id/archive', path: w => `/v1/activity/plans/${w.activityPlanId}/archive`, body: () => ({ expectedRevision: 2 }), owner: 200, last: true },
  { route: 'PATCH /v1/activity/exercises/:id', path: w => `/v1/activity/exercises/${w.activityExerciseId}`, body: () => ({ ...personalFields, name: own, expectedRevision: 1 }), owner: 200, last: true },
  { route: 'POST /v1/activity/exercises/:id/retire', path: w => `/v1/activity/exercises/${w.activityExerciseId}/retire`, body: () => ({ expectedRevision: 2 }), owner: 200, last: true },
];
const modules: Row[] = [
  { route: 'POST /v1/bug-reports', body: () => ({ title: own, description: 'Synthetic report text without external authority.' }), owner: 201, save: (w, v) => { w.reportId = v.report?.id ?? v.id; } },
  { route: 'GET /v1/bug-reports', owner: 200 },
  { route: 'GET /v1/bug-reports', path: w => `/v1/bug-reports?after=${w.reportId}`, owner: 200 },
  { route: 'GET /v1/bug-reports/:id', path: w => `/v1/bug-reports/${w.reportId}`, owner: 200 },
  { route: 'GET /v1/body/capabilities', owner: 200 },
  { route: 'POST /v1/body/manual-retention', body: w => w.retentionGrant, key: 'grant', owner: 200 },
  { route: 'GET /v1/body/manual-retention/:decisionId', path: w => `/v1/body/manual-retention/${w.decisionId}`, owner: 200 },
  { route: 'POST /v1/body/measurements', body: () => ({ kind: 'waist', value: 31, unit: 'in', measuredOn: '2026-10-10', note: own }),
    headers: w => ({ 'x-form-manual-retention': formatManualRetentionHeader(manualRetentionAttempt(w.decisionId))! }), owner: 201, save: (w, v) => { w.measurementId = v.record?.id ?? v.measurement?.id ?? v.id; } },
  { route: 'GET /v1/body/measurements', owner: 200 },
  { route: 'POST /v1/body/measurements/:id/delete', path: w => `/v1/body/measurements/${w.measurementId}/delete`, body: () => ({}), owner: 200, last: true },
  { route: 'POST /v1/body/manual-retention/:decisionId/revoke', path: w => `/v1/body/manual-retention/${w.decisionId}/revoke`, body: () => ({}), owner: 200, last: true, anyone: 200 },
  { route: 'ALL /v1/body/operations/:operation', path: () => '/v1/body/operations/save_assessment', owner: 501 },
  { route: 'ALL /v1/body/*', path: () => '/v1/body/anything', owner: 501 },
  { route: 'GET /v1/training-feedback', owner: 200, save: (w, v) => { w.feedback = v; } },
  { route: 'POST /v1/training-feedback/witness', body: w => ({ scope: { kind: 'context', contextId: w.feedback.analysis.contextId }, selection: null }), owner: 200, save: (w, v) => { w.witness = v.result; } },
  { route: 'POST /v1/training-feedback/events', body: w => ({ expectedLedgerRevision: w.feedback.result.ledgerRevision, expectedWitness: w.witness, selection: null,
    event: { recordId: 'feedback-1', eventId: 'event-1', expectedRevision: 0, kind: 'record', content: { scope: { kind: 'context', contextId: w.feedback.analysis.contextId },
      sourceRefs: [{ sourceId: 'self-report', revision: '1', locator: 'synthetic', qualification: 'User report only' }], qualifications: [own],
      payload: { kind: 'feedback', signals: [{ dimension: 'effort', state: 'reported', value: 4, unit: null, scale: null }] } } } }), owner: 200 },
  { route: 'POST /v1/adaptive/propose', body: w => ({ planId: w.planId, expectedRevision: 2, turns: [] }), owner: 200 },
  { route: 'POST /v1/adaptive/decide', body: w => ({ request: { planId: w.planId, expectedRevision: 2, turns: [] }, decision: { choice: 'decline', proposalId: 'proposal' } }), owner: 200 },
  { route: 'POST /v1/adaptive/apply', key: '6f1f1c1e-1d1b-4c1a-8b1a-1a1a1a1a1a1a', body: w => ({ request: { planId: w.planId, expectedRevision: 2, turns: [] }, decision: { choice: 'select', proposalId: 'proposal', optionId: 'option' } }), owner: 409 },
  { route: 'POST /v1/adaptive/undo', key: '6f1f1c1e-1d1b-4c1a-8b1a-1a1a1a1a1a1b', body: w => ({ changeId: '6f1f1c1e-1d1b-4c1a-8b1a-1a1a1a1a1a1a', planId: w.planId, expectedRevision: 2 }), owner: 409 },
  { route: 'POST /v1/coaching/standard/turn', body: () => JSON.parse(codec.encodeRequest(spoken)), owner: 200 },
  { route: 'GET /v1/usage', owner: 200 },
  { route: 'POST /v1/purchases/apple/verify', body: () => ({ transactionId: '10001', productId: 'form.plus.month', jwsRepresentation: 'a.b.c', idempotencyKey: 'purchase-1' }), key: 'purchase-1', owner: 501 },
  // These answer `unavailable` without knowledge files that this repository does not carry.
  { route: 'POST /v1/grounded-answers', body: () => ({}), owner: 501 },
  { route: 'POST /v1/nutrition/conversations/reset-fresh-empty', body: () => question, owner: 200 },
  ...([['submit', { choice: 'ask', previousTurnId: null, job: 'protein', question: own, userContext: [], correction: null }], ['select-citation', { parentTurnId: 1, statementId: 'statement' }],
    ['snapshot'], ['dispose']] as const).map(([name, input]): Row => ({ route: `POST /v1/nutrition/conversations/:id/${name}`, path: w => `/v1/nutrition/conversations/${w.planId}/${name}`,
    body: () => ({ ...question, ...(input ? { input } : {}) }), owner: 200 })),
  { route: 'POST /v1/transcriptions', owner: 201, save: (w, v) => { w.attemptId = v.id; } },
  { route: 'GET /v1/transcriptions/:attemptId', path: w => `/v1/transcriptions/${w.attemptId}`, owner: 200 },
];

// Staged servers have no challenge provider. On a deletion server these accounts use passwords.
const deletionChallenge = (owner: 501 | 403): Row => ({
  route: 'POST /v1/me/deletion-requests/:requestId/challenge', path: w => `/v1/me/deletion-requests/${w.requestId}/challenge`,
  body: () => ({ method: 'google' }), owner,
});
const lifecycle: Row[] = [
  { route: 'POST /v1/me/account-action-grants', body: () => ({ purpose: 'account_delete', password }), owner: 201, save: (w, v) => { w.grantToken = v.grant; } },
  { route: 'POST /v1/me/deletion-requests', body: w => ({ requestId: w.requestId, policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account', statusSecret: w.statusToken }), owner: 201, anyone: 409 },
  { route: 'POST /v1/me/deletion-requests/:requestId/confirm', path: w => `/v1/me/deletion-requests/${w.requestId}/confirm`,
    body: w => ({ grant: w.grantToken, policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account' }), owner: 200, last: true },
];
const exporting: Row[] = [
  { route: 'POST /v1/me/account-action-grants', key: 'export', body: () => ({ purpose: 'account_export', password }), owner: 201, save: (w, v) => { w.exportToken = v.grant; } },
  { route: 'POST /v1/me/account-export', body: w => ({ grant: w.exportToken }), owner: 200, last: true },
];
const results: Row[] = [
  { route: 'POST /v1/body/scans', body: () => scan, owner: 201, save: (w, v) => { w.scanId = v.id; } },
  { route: 'GET /v1/body/scans', owner: 200 },
  { route: 'GET /v1/body/scans/latest', owner: 200 },
  { route: 'POST /v1/movement-assessments', body: w => ({ ...formCheck, workoutSessionId: w.sessionId, setId: w.setId, bodyScanId: w.scanId }), owner: 201, anyone: 201, save: (w, v) => { w.checkId = v.id; } },
  { route: 'GET /v1/movement-assessments', owner: 200 },
  { route: 'GET /v1/movement-assessments', path: w => `/v1/movement-assessments?workoutSessionId=${w.sessionId}`, owner: 200 },
  { route: 'GET /v1/movement-assessments/capabilities', owner: 200 },
  { route: 'GET /v1/movement-assessments/:id', path: w => `/v1/movement-assessments/${w.checkId}`, owner: 200 },
  { route: 'DELETE /v1/body/scans/:id', path: w => `/v1/body/scans/${w.scanId}`, owner: 200, last: true },
  { route: 'DELETE /v1/movement-assessments/:id', path: w => `/v1/movement-assessments/${w.checkId}`, owner: 200, last: true },
];

const attempt = (id: string) => (w: World) => ({ productId: 'form.plus.month', requestId: w[id] }), marker = '6f1f1c1e-1d1b-4c1a-8b1a-1a1a1a1a1a1d';
const receipt = () => ({ transactionId: '10001', productId: 'form.plus.month', jwsRepresentation: 'synthetic.original.signature', idempotencyKey: 'purchase-1' });
const purchases: Row[] = [
  { route: 'GET /v1/purchases/apple/eligibility', owner: 200 },
  // Somebody else's request IDs start purchases of their own.
  { route: 'POST /v1/purchases/apple/reserve', key: 'first', body: attempt('firstId'), owner: 200, anyone: 200 },
  { route: 'POST /v1/purchases/apple/cancel', body: attempt('firstId'), owner: 200, anyone: 200 },
  { route: 'POST /v1/purchases/apple/reserve', key: 'second', body: attempt('secondId'), owner: 200, anyone: 200 },
  { route: 'POST /v1/purchases/apple/dispatch', key: marker, body: attempt('secondId'), owner: 200, anyone: 200 },
  { route: 'POST /v1/purchases/apple/recover', key: marker, body: attempt('secondId'), owner: 200, anyone: 200 },
  { route: 'POST /v1/purchases/apple/restore', body: () => ({}), owner: 200 },
  { route: 'POST /v1/purchases/apple/acknowledge', key: 'purchase-1', body: receipt, owner: 200, anyone: 200 },
  { route: 'POST /v1/purchases/apple/verify', key: 'purchase-1', body: receipt, owner: 200, anyone: 200 },
  // The shop itself is made up and never answers here.
  { route: 'GET /v1/purchases/web/catalog', owner: 503 },
  { route: 'POST /v1/purchases/web/checkout', body: () => ({ plan: 'monthly', intent: 'a'.repeat(64) }), owner: 409 },
];

function speech() {
  const bytes = 320, result = Buffer.alloc(44 + bytes);
  result.write('RIFF', 0); result.writeUInt32LE(36 + bytes, 4); result.write('WAVEfmt ', 8); result.writeUInt32LE(16, 16); result.writeUInt16LE(1, 20); result.writeUInt16LE(1, 22);
  result.writeUInt32LE(16000, 24); result.writeUInt32LE(32000, 28); result.writeUInt16LE(2, 32); result.writeUInt16LE(16, 34); result.write('data', 36); result.writeUInt32LE(bytes, 40);
  return new Uint8Array(result);
}
/** The key every caller sends for this row, so that a receipt kept for one person would show up for the next. */
const keyOf = (row: Row) => row.key ?? row.route.replace(/[^a-zA-Z0-9]+/g, '-').slice(-60);

async function open(t: TestContext, config: Partial<ServerConfig>, dbPath?: string) {
  const root = mkdtempSync(join(tmpdir(), 'form-access-')); chmodSync(root, 0o700);
  const server: FormServer = await createServer({ dbPath: dbPath ?? join(root, 'main.sqlite'), baseURL: origin, secret, registration: { mode: 'allowlist', emails: people.map(address) }, ...config });
  t.after(async () => { if (server.db.open) await server.close(); rmSync(root, { recursive: true, force: true }); });
  const send = async (method: string, path: string, who?: Person, body?: unknown, headers: Record<string, string> = {}): Promise<Reply> => {
    const raw = body instanceof Uint8Array, response = await server.handleRequest(new Request(origin + path, { method, headers: { origin, ...(who ? { authorization: `Bearer ${who.token}` } : {}),
      ...(body === undefined ? {} : { 'content-type': raw ? 'audio/wav' : 'application/json' }), ...headers }, ...(body === undefined ? {} : { body: raw ? body as BodyInit : JSON.stringify(body) }) }), '192.0.2.41');
    const text = await response.text();
    let value: unknown = null; try { value = JSON.parse(text); } catch { /* Not every answer is JSON. */ }
    return { status: response.status, text, value };
  };
  const ok = async (...request: Parameters<typeof send>) => { const reply = await send(...request); assert.ok(reply.status < 300, `${request[1]} ${reply.status} ${reply.text}`); return reply.value; };
  const enter = async (name: Name): Promise<Person> => {
    const response = await server.handleRequest(new Request(`${origin}/api/auth/sign-up/email`, { method: 'POST', headers: { origin, 'content-type': 'application/json' },
      body: JSON.stringify({ name: `${name} name`, email: address(name), password }) }), '192.0.2.41');
    const token = response.headers.get('set-auth-token'); assert.ok(token, `${name}: ${response.status}`);
    const person = { token, accountId: '', authUserId: '' };
    person.accountId = (await ok('GET', '/v1/me', person)).accountId;
    person.authUserId = (server.db.prepare('SELECT auth_user_id id FROM form_accounts WHERE id=?').get(person.accountId) as { id: string }).id;
    await ok('PATCH', '/v1/me/profile', person, { expectedRevision: (await ok('GET', '/v1/me/profile', person)).revision, age: 30 });
    return person;
  };
  const crowd = {} as Record<Name, Person>;
  for (const name of people) crowd[name] = await enter(name);
  const w: World = { now: new Date().toISOString(), exerciseId: 'calf-raise' };
  const call = (row: Row, world: World, who?: Person, key = keyOf(row)) => {
    const [verb, pattern] = row.route.split(' ') as [string, string], method = verb === 'ALL' ? 'POST' : verb;
    const path = row.path?.(world) ?? pattern, body = row.route === 'POST /v1/transcriptions' ? speech() : row.body?.(world);
    return { asked: path + JSON.stringify(body ?? ''), reply: send(method, path, who, body, { ...(method === 'GET' ? {} : { 'idempotency-key': key }), ...row.headers?.(world) }) };
  };
  const wrong: string[] = [];
  /** The owner's own calls. Each one that a stranger is refused below is shown here to be a call that works. */
  const owner = async (rows: readonly Row[]) => {
    for (const row of rows) {
      const reply = await call(row, w, crowd.owner).reply;
      if (reply.status !== row.owner) wrong.push(`owner ${row.route}: ${reply.status} ${reply.text.slice(0, 200)}`);
      else if (reply.status < 300) row.save?.(w, reply.value, server.db);
    }
  };
  return { server, send, ok, crowd, w, call, owner, wrong };
}
type Setting = Awaited<ReturnType<typeof open>>;

/** Every route the server answers, with the ones inside Community, which it hands on. */
function answered({ server }: Setting): string[] {
  const context = () => { throw new Error('Only the route list is read'); };
  const inner = [['/v1/community/board', createFeatureBoardRoutes({ context, serviceFor: context })], ['/v1/community', createCommunityRoutes({ context, serviceFor: context })],
    ['/v1/community', createCommunityExtensionRoutes({ context, serviceFor: context })]] as const;
  const all = [...server.app.routes.map(({ method, path }) => ({ method, path })), ...inner.flatMap(([prefix, app]) => app.routes.map(({ method, path }) => ({ method, path: prefix + (path === '/' ? '' : path) })))];
  // `ALL` marks a check that runs before the route itself, except for the two body refusals.
  return [...new Set(all.map(({ method, path }) => `${method} ${path}`))].filter(route => !route.startsWith('ALL ') || route.startsWith('ALL /v1/body/operations') || route === 'ALL /v1/body/*').sort();
}
/** Answered without an account: public articles, what this server is, signing in, and a receipt that is its own secret. */
const open_ = ['GET /health', 'GET /v1/library/articles', 'GET /v1/library/articles/:slug', 'GET /v1/capabilities', 'GET /api/auth/*', 'POST /api/auth/*', 'POST /v1/account-deletion/status'];
function complete(f: Setting, rows: readonly Row[]) {
  const table = new Set(rows.map(row => row.route));
  assert.deepEqual(answered(f).filter(route => !table.has(route) && !open_.includes(route)), [], 'add every new route to the table');
}

/** Everything stored for the owner: rows that name the owner or anything made by the owner, and nobody else. */
function stored({ server: { db }, crowd, w }: Setting) {
  const mine = [crowd.owner.accountId, crowd.owner.authUserId, ...named(w).map(key => w[key] as string)];
  const theirs = people.filter(name => name !== 'owner').flatMap(name => [crowd[name].accountId, crowd[name].authUserId]);
  const found: Record<string, unknown[]> = {};
  for (const { name } of db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT GLOB 'sqlite_*' ORDER BY name").all() as { name: string }[])
    found[name] = (db.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all() as Record<string, unknown>[]).filter(row => {
      const text = JSON.stringify(row);
      return mine.some(id => text.includes(id)) && !theirs.some(id => text.includes(id));
    });
  return found;
}
/** Names of the owner's identifiers and secrets. The exercise is from the shared catalogue. */
const named = (w: World) => Object.keys(w).filter(key => /(?:Id|Token)$/.test(key) && key !== 'exerciseId');
/** The same calls, naming things that do not exist. */
function invented(w: World): World {
  const world: World = { ...w };
  for (const key of named(w)) world[key] = key.endsWith('Token') ? randomBytes(32).toString('base64url') : /^[0-9a-f-]{36}$/.test(w[key]) ? randomUUID() : `x${w[key].slice(1)}`;
  if (w.retentionGrant) world.retentionGrant = { ...w.retentionGrant, decisionId: world.decisionId };
  return world;
}

/** What an account with nothing in it is shown: its lists, its counts and its settings. Nothing the owner does may change that. */
async function shown(f: Setting, rows: readonly Row[], who: Person) {
  const answers: Record<string, string> = {}, world = { ...f.w };
  for (const row of rows.filter(item => item.route.startsWith('GET ') && !item.member)) {
    const { asked, reply } = f.call(row, world, who), { status, text } = await reply;
    // The clock moves on between the two.
    if (!named(f.w).some(id => asked.includes(f.w[id] as string)) && !asked.includes('undefined')) answers[asked] = `${status} ${text.replaceAll(/\d{4}-\d\d-\d\dT[\d:.]+Z|(?<="serverTimeMs":)\d+/g, 'time')}`;
  }
  return answers;
}

/** Everybody else makes every call with the owner's identifiers and idempotency keys. */
async function others(f: Setting, rows: readonly Row[], names: readonly Name[]) {
  const { w, crowd, call, wrong } = f, ids = named(w);
  const blank = (text: string, from: World) => ids.reduce((value, key) => value.replaceAll(from[key], `<${key}>`), text);
  const before = stored(f);
  heard = 'Somebody else speaking';
  // Reads come first, while nobody else has anything of their own.
  const ordered = [...rows.filter(row => row.route.startsWith('GET')), ...rows.filter(row => !row.route.startsWith('GET'))];
  for (const name of names) {
    let said = '';
    for (const row of ordered) {
      const world = invented(w), key = row.key && /^[0-9a-f-]{36}$/.test(row.key) ? randomUUID() : `${keyOf(row).slice(-50)}-new`;
      const real = call(row, w, crowd[name]), reply = await real.reply, made = call(row, world, crowd[name], key), other = await made.reply;
      const allowed = row.anyone ?? (name === 'member' ? row.member : name === 'left' ? row.left : undefined);
      said += real.asked;
      // Nobody is told anything of the owner's that they did not send themselves.
      for (const text of [own, address('owner'), crowd.owner.accountId, crowd.owner.authUserId, ...(allowed ? [] : [shared, ...ids.map(id => w[id] as string)])])
        if (reply.text.includes(text) && !said.includes(text)) wrong.push(`${name} ${row.route}: reveals ${text}`);
      if (/idempotency_(?:mismatch|conflict)/.test(reply.text)) wrong.push(`${name} ${row.route}: meets the owner's idempotency key`);
      if (allowed) { if (reply.status !== allowed) wrong.push(`${name} ${row.route}: ${reply.status}, not ${allowed} ${reply.text.slice(0, 200)}`); }
      // A call that names something of the owner's is answered exactly as if that thing did not exist.
      else if (real.asked !== made.asked && (reply.status !== other.status || blank(reply.text, w) !== blank(other.text, world)))
        wrong.push(`${name} ${row.route}: ${reply.status} ${reply.text.slice(0, 200)}, but ${other.status} ${other.text.slice(0, 200)} for something that does not exist`);
    }
  }
  const after = stored(f);
  // A vote that a member opens lists the owner among the voters.
  for (const table of Object.keys(before)) if (table !== 'community_motion_electorate' && JSON.stringify(before[table]) !== JSON.stringify(after[table])) wrong.push(`${table}: the owner's rows changed`);
}

async function refused({ w, call, wrong }: Setting, rows: readonly Row[], name: string, who: Person | undefined, status: number, code: string) {
  for (const row of rows) {
    const reply = await call(row, w, who).reply;
    if (reply.status !== status || reply.value?.error?.code !== code) wrong.push(`${name} ${row.route}: ${reply.status} ${reply.text.slice(0, 200)}`);
  }
}

/** Nobody, a session that was ended and a closed account get one answer, whatever they ask. */
async function shutOut(f: Setting, rows: readonly Row[], ledger?: Pick<SuppressionLedger, 'recordDisable'>) {
  await refused(f, rows, 'nobody', undefined, 401, 'unauthenticated');
  await f.ok('POST', '/api/auth/sign-out', f.crowd.ended, {});
  await refused(f, rows, 'ended', f.crowd.ended, 401, 'unauthenticated');
  if (!ledger) return;
  // A closing is written down apart from the database first. Until the database follows, the session is still there.
  const { accountId, authUserId } = f.crowd.left;
  ledger.recordDisable({ accountId, authUserId, requestId: randomUUID(), epoch: 1, disabledAtMs: Date.now() });
  await refused(f, rows, 'closed, still signed in', f.crowd.left, 403, 'account_disabled');
}

/** Somebody deletes their account. That ends their access at once and touches nothing of the owner's, nor do the jobs that finish it. */
async function deleting(f: Setting, rows: readonly Row[]) {
  const { crowd: { closing }, ok, send, server } = f, before = stored(f), requestId = randomUUID(), intent = { policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account' };
  await ok('POST', '/v1/me/deletion-requests', closing, { ...intent, requestId, statusSecret: randomBytes(32).toString('base64url') }, { 'idempotency-key': 'close' });
  const { grant } = await ok('POST', '/v1/me/account-action-grants', closing, { purpose: 'account_delete', password });
  await ok('POST', `/v1/me/deletion-requests/${requestId}/confirm`, closing, { ...intent, grant });
  await refused(f, rows, 'closing', closing, 401, 'unauthenticated');
  server.lifecycle!.reconcileRestore(); server.accountDeletion?.resume();
  assert.deepEqual(stored(f), before, 'the owner keeps everything');
  const status = (id: string, receipt: string) => send('POST', '/v1/account-deletion/status', undefined, { requestId: id }, { authorization: `DeletionReceipt ${receipt}` });
  const guess = randomBytes(32).toString('base64url'), known = await status(requestId, guess), unknown = await status(randomUUID(), guess);
  assert.deepEqual([known.status, known.text], [unknown.status, unknown.text], 'a wrong deletion receipt says nothing about the request');
}

test('nobody else reaches one account through any route, not even in the same group', async t => {
  const { ledger } = suppressionLedger();
  const f = await open(t, { lifecycle: { ledger }, moduleMigrations,
    sourceRequestFactories: { mode: 'source-only', activityCommands: 'owner-input', activityProjection: 'read-only', communityModules: 'b2-b4-b5', assertCommunityRateLimit: () => {},
      communityExtension: { textModeration: { policyVersion: 'community-v1', checkText: () => 'allowed' }, assertRateLimit: () => {}, accountCreatedAt: () => '2026-01-01T00:00:00.000Z',
        support: { qualified: true }, retention: { qualified: true }, moderation: { withReviewWrite: <T>(effect: () => T) => effect(), assertReview: () => {} } },
      communityBoard: { safety: { report: () => ({ receiptId: 'synthetic-receipt', status: 'pending' as const }) } } },
    sourceAccountModules: { mode: 'source-only', modules: 'usage-bug-training-feedback-source-prescription-and-board-correction' },
    sourceTraining: { registrationWithinWrite: () => ({ derivations: [], derivationAuthorityWithinWrite: () => false, comparisonBindingFor: () => null }), retentionAllowedWithinWrite: () => true },
    sourceBodyMeasurements: createManualMeasurements, sourceManualRetention: 'selected-migration-23', sourceReportedLoad: 'selected-migration-22',
    sourceAdaptive: { readCurrent: () => null }, adaptiveChanges: true, usageLimits: usageSettings(), sourceStandardCoaching: coaching,
    publicStagedLifecycleEnabled: true, starterFirstPlan: true, grok: { apiKey: 'synthetic-not-a-provider-key', allowCloudRequests: true, fetch: async () => Response.json({ text: heard }) },
    promos: [{ code: 'SYNTHETIC', entitlement: 'form_plus', days: 7, maxRedemptions: 50, expiresAt: '2099-01-01T00:00:00Z' }] });
  const { server: { db }, crowd, w, ok, owner } = f, grant = manualRetentionGrant();
  heard = own;
  Object.assign(w, { decisionId: grant.decisionId, retentionGrant: grant, reservationId: randomUUID(), noticeId: randomUUID(), blockId: randomUUID(), requestId: randomUUID(), statusToken: randomBytes(32).toString('base64url') });
  const rows = [...community, ...everyday, ...communityUse, ...activity, ...modules, ...lifecycle, deletionChallenge(501), ...exporting];
  complete(f, [...rows, ...results]);
  assert.deepEqual(await ok('GET', '/v1/library/articles'), { schemaVersion: 1, articles: [] });
  assert.equal((await f.send('GET', '/v1/library/articles/missing')).status, 404);
  const empty = await shown(f, rows, crowd.stranger);
  await owner(community);
  const enter = (name: Name, token: string) => ok('POST', '/v1/community/invitations/join', crowd[name], { token, alias: `${name} alias`, membershipDisclosureAccepted: true }, { 'idempotency-key': token.slice(0, 20) });
  await enter('member', w.usedToken);
  w.otherMemberId = (await enter('third', w.thirdToken)).memberId;
  await enter('left', w.leftToken);
  w.secondMemberId = (await enter('second', w.secondMatchedToken)).memberId;
  for (const name of ['member', 'third', 'left'] as const) await enter(name, w[`${name}MatchedToken`]);
  for (const id of [w.groupId, w.matchedId]) await ok('POST', `/v1/community/groups/${id}/leave`, crowd.left, {}, { 'idempotency-key': 'leave' });
  // No route makes these: a matched group with members of a month, a place for a friend, a reviewer's notice, and a block of somebody the owner no longer meets.
  const at = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString(), passed = randomUUID();
  db.prepare("INSERT INTO community_group_policy VALUES(?,'matched','accountability',12,1,'community-v1',NULL)").run(w.matchedId);
  db.prepare('UPDATE community_members SET joined_at=? WHERE group_id=?').run(at(-30), w.matchedId);
  db.prepare("INSERT INTO community_motions VALUES(?,?,1,?,1,'friend',NULL,NULL,1,1,3,3,'passed',?,?,NULL)").run(passed, w.matchedId, crowd.owner.accountId, at(-10), at(1));
  db.prepare("INSERT INTO community_seat_reservations VALUES(?,?,?,1,?,1,1,0,'available',?,NULL,NULL)").run(w.reservationId, passed, w.matchedId, crowd.owner.accountId, at(1));
  db.prepare("INSERT INTO community_safety_notices VALUES(?,?,?,?,'rule',1,'active',?,?,?,'synthetic-binding')").run(w.noticeId, crowd.owner.accountId, w.groupId, own, w.now, at(1), at(1));
  db.prepare('INSERT INTO community_blocks(id,owner_account_id,subject_account_id,revision,active,created_at) VALUES(?,?,?,1,1,?)').run(w.blockId, crowd.owner.accountId, crowd.ended.accountId, w.now);

  await owner(rows.filter(row => !row.last && !community.includes(row)));
  assert.deepEqual(await shown(f, rows, crowd.stranger), empty, 'the owner changes nothing for a stranger');
  await others(f, rows, ['stranger', 'left', 'member']);
  // What a member of the same group takes home is the member's alone.
  const { grant: exportGrant } = await ok('POST', '/v1/me/account-action-grants', crowd.member, { purpose: 'account_export', password });
  const taken = JSON.stringify(await ok('POST', '/v1/me/account-export', crowd.member, { grant: exportGrant }));
  assert.ok(taken.includes(address('member')) || taken.includes(crowd.member.accountId));
  assert.deepEqual([address('owner'), crowd.owner.accountId, crowd.owner.authUserId, w.memberId].filter(text => taken.includes(text)), []);
  await shutOut(f, rows, ledger);
  await deleting(f, rows);
  await owner(rows.filter(row => row.last && row.route !== 'POST /v1/me/account-export'));
  assert.deepEqual(f.wrong, []);
});

test('scans, form checks and everything else stay with their account on a server that deletes accounts', async t => {
  const root = mkdtempSync(join(tmpdir(), 'form-access-deletion-')); chmodSync(root, 0o700);
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const name of ['data', 'ledger']) mkdirSync(join(root, name), { mode: 0o700 });
  const dbPath = join(root, 'data', 'main.sqlite'), ledgerPath = join(root, 'ledger', 'closed-accounts.sqlite');
  setUpAccountDeletion({ ledgerPath }, dbPath, 'first-time');
  const composed = openAccountDeletion({ ledgerPath, acceptRequests: true }, dbPath); t.after(() => composed.close());
  const f = await open(t, { ...composed.server, starterFirstPlan: true, promos: [{ code: 'SYNTHETIC', entitlement: 'form_plus', days: 7, maxRedemptions: 50, expiresAt: '2099-01-01T00:00:00Z' }] }, dbPath);
  Object.assign(f.w, { requestId: randomUUID(), statusToken: randomBytes(32).toString('base64url') });
  const rows = [...everyday, ...results, ...lifecycle, deletionChallenge(403)], empty = await shown(f, rows, f.crowd.stranger);
  await f.owner(rows.filter(row => !row.last));
  assert.deepEqual(await shown(f, rows, f.crowd.stranger), empty, 'the owner changes nothing for a stranger');
  await others(f, rows, ['stranger']);
  await shutOut(f, rows);
  await deleting(f, rows);
  await f.owner(rows.filter(row => row.last));
  assert.deepEqual(f.wrong, []);
});

test('nobody else reaches one account through the purchase routes', async t => {
  const place = await deployment(t); await provision(place);
  const runtimeOwner = new RuntimeOwner(place.configuration, place.path);
  const f = await open(t, { runtimeOwner, testCommerce: { mode: 'disposable-test',
    configuration: { apple: { bundleId: 'org.example.form', environment: 'Sandbox', products: [{ productId: 'form.plus.month', type: 'Auto-Renewable Subscription', entitlement: 'form_plus' }] },
      stripe: { enabled: true, livemode: false, stripeAccount: 'acct_synthetic', prices: { weekly: 'price_week', monthly: 'price_month', yearly: 'price_year' }, apiKeyEnv: 'TEST_KEY', webhookSecretEnvs: ['TEST_SIGNATURE'],
        successUrl: 'https://example.invalid/return', cancelUrl: 'https://example.invalid/cancel' } },
    stripe: { secret: name => name === 'TEST_KEY' ? `sk_test_${'0'.repeat(48)}` : `whsec_${'0'.repeat(48)}`, fetch: async () => new Response(null, { status: 503 }) } } }, place.path);
  try {
    Object.assign(f.w, { firstId: randomUUID(), secondId: randomUUID() });
    const empty = await shown(f, purchases, f.crowd.stranger);
    await f.owner(purchases);
    assert.deepEqual(await shown(f, purchases, f.crowd.stranger), empty, 'the owner changes nothing for a stranger');
    await others(f, purchases, ['stranger']);
    await shutOut(f, purchases, runtimeOwner.ledger);
    assert.deepEqual(f.wrong, []);
  } finally { await f.server.close(false); }
});
