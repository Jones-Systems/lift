import { z } from 'zod';
import { expectedRevision, resourceId } from '../schemas.js';

/** Stored as one revisioned `documents` row per account; no table or migration of its own. */
export const scheduleDocumentKind = 'schedule';
export const scheduleRangeMaxDays = 62;
export const scheduleMoveMaxDays = 62;
export const scheduleShiftMaxDays = 7;
export const scheduleChangesMax = 200;
/** How far ahead any date in a change or weekly save may be. */
export const scheduleHorizonDays = 366;
/** Weekly saves kept in one document. Past days are records, so saves that decide only those are dropped first. */
export const scheduleSavesMax = 200;
/** Sessions one read may hold: installed apps refuse a longer list. */
export const scheduleSessionsMax = 200;

export const civilDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const zoneName = z.string().min(1).max(100);
export const scheduleTime = z.union([
  z.object({ kind: z.enum(['any', 'morning', 'afternoon', 'evening']) }).strict(),
  z.object({ kind: z.literal('exact'), at: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/) }).strict(),
]);
export const templateEntry = z.object({
  weekday: z.number().int().min(1).max(7), planId: resourceId, time: scheduleTime.optional(),
}).strict();
export const scheduleTemplate = z.array(templateEntry).max(7)
  .refine(entries => new Set(entries.map(entry => entry.weekday)).size === entries.length, { message: 'One session per weekday' });

/**
 * Stable session id, unchanged by moves and re-reads: `t:<template date>:<planId>` for a template
 * session and `a:<add change id>` for a one-off. Days with two sessions are targeted by it.
 */
export const sessionId = z.string().regex(/^(?:t:\d{4}-\d{2}-\d{2}:[a-zA-Z0-9_-]{1,80}|a:[0-9a-f-]{36})$/);
// `sessionId` picks the session on `fromDate`; without it the date must hold only one.
// `time` on a move sets the moved session's time of day on its new date; the dedicated `time` kind changes it in place.
// Every later field is additive: documents stored before it existed lack it and decode and resolve unchanged.
const moveFields = { kind: z.literal('move'), fromDate: civilDate, toDate: civilDate, onConflict: z.enum(['swap', 'shift']).optional(),
  time: scheduleTime.optional(), sessionId: sessionId.optional() };
const skipFields = { kind: z.literal('skip'), fromDate: civilDate, sessionId: sessionId.optional() };
// `until` (inclusive) bounds a shift; without it every later session moves.
const shiftFields = { kind: z.literal('shift'), fromDate: civilDate, days: z.number().int().min(1).max(scheduleShiftMaxDays), until: civilDate.optional() };
const timeFields = { kind: z.literal('time'), fromDate: civilDate, time: scheduleTime, sessionId: sessionId.optional() };
// A one-off session on one date; the weekly template is unchanged. A day may hold more than one session.
const addFields = { kind: z.literal('add'), toDate: civilDate, planId: resourceId };
// Put back: the inverse of an earlier skip or one-off add, recorded as its own undoable change.
const putBackFields = { kind: z.literal('putBack'), changeId: z.uuid() };
const stored = { id: z.uuid(), createdAt: z.iso.datetime() };
export const scheduleChange = z.union([
  // New moves, skips and times record their session, whose id names its plan and original date; older ones lack it.
  z.object({ ...stored, ...moveFields }).strict(),
  z.object({ ...stored, ...skipFields }).strict(),
  z.object({ ...stored, ...shiftFields }).strict(),
  z.object({ ...stored, ...timeFields }).strict(),
  z.object({ ...stored, ...addFields }).strict(),
  // `fromDate` is the target session's date, recorded by the server for the past-date rule on undo.
  z.object({ ...stored, ...putBackFields, fromDate: civilDate }).strict(),
]);
/**
 * A weekly save, kept in order with the changes: `after` is the latest change made before it (null for none). It
 * plans the weeks from `effectiveFrom` and leaves every earlier day, and every session a change placed, as it was.
 */
export const scheduleSave = z.object({ template: scheduleTemplate, effectiveFrom: civilDate, after: z.uuid().nullable() }).strict();
/** A session as it stood when its day passed or its workout started. Nothing changes it afterwards. */
export const fixedSession = z.object({ date: civilDate, sessionId, planId: resourceId, skipped: z.literal(true).optional(), movedFrom: civilDate.optional(),
  time: scheduleTime.optional(), changeId: z.uuid().optional(), added: z.literal(true).optional(), workoutId: resourceId.optional() }).strict();
/**
 * Every day that has passed, written before each change to the schedule. The log decides only later days. `sessions`
 * holds each session from `from` through `through`, and any later one whose workout has started. Days before `from`
 * had no dated change: they follow the weekly plan `before`, with workouts dated in `zone`.
 */
export const fixedDays = z.object({ from: civilDate, through: civilDate, zone: zoneName, before: scheduleTemplate, sessions: z.array(fixedSession),
  /** Set by a time zone change: workouts completed earlier already have their day. */
  workoutsFrom: z.iso.datetime().optional() }).strict();
export const scheduleDocument = z.object({
  // `template` is the weekly plan before the first save. Documents stored before saves were kept have only this one.
  zone: zoneName, template: scheduleTemplate, changes: z.array(scheduleChange).max(scheduleChangesMax),
  saves: z.array(scheduleSave).max(scheduleSavesMax).optional(), fixed: fixedDays.optional(),
}).strict();

/** `effectiveFrom` defaults to today; "from next week" passes next Monday. See `putTemplate` for installed apps. */
export const templatePut = z.object({ expectedRevision, zone: zoneName, template: scheduleTemplate, effectiveFrom: civilDate.optional() }).strict();
// `zone` is used only when the account has no schedule yet; afterwards the document zone governs.
const createFields = { expectedRevision, zone: zoneName.optional() };
export const changeCreate = z.union([
  z.object({ ...createFields, ...moveFields }).strict(),
  z.object({ ...createFields, ...skipFields }).strict(),
  z.object({ ...createFields, ...shiftFields }).strict(),
  z.object({ ...createFields, ...timeFields }).strict(),
  z.object({ ...createFields, ...addFields }).strict(),
  // Put back names the change to reverse, or the session that change last touched.
  z.object({ ...createFields, kind: z.literal('putBack'), changeId: z.uuid() }).strict(),
  z.object({ ...createFields, kind: z.literal('putBack'), sessionId }).strict(),
]);
/**
 * Apps installed before session ids refuse an answer with any field they do not know, so every schedule answer keeps
 * their shape (see installed-app.ts) unless the request asks for the full one with `include=sessions`.
 */
const includeFields = { include: z.literal('sessions').optional() };
export const scheduleWriteQuery = z.object(includeFields).strict();
export const scheduleQuery = z.object({ from: civilDate, to: civilDate, zone: zoneName.optional(), ...includeFields }).strict();
export const changeDeleteQuery = z.object({ expectedRevision: z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER), ...includeFields }).strict();

export type ScheduleTime = z.infer<typeof scheduleTime>;
export type TemplateEntry = z.infer<typeof templateEntry>;
export type ScheduleChange = z.infer<typeof scheduleChange>;
export type FixedDays = z.infer<typeof fixedDays>;
export type ScheduleDocument = z.infer<typeof scheduleDocument>;
export type TemplatePut = z.infer<typeof templatePut>;
export type ChangeCreate = z.infer<typeof changeCreate>;
export type ScheduleDayStatus = 'planned' | 'done' | 'skipped';
export type ScheduleDay = {
  date: string; sessionId: string; planId: string; planName: string; status: ScheduleDayStatus;
  movedFrom?: string; time?: ScheduleTime; changeId?: string;
  /** Present on a one-off session added by an `add` change; it is not part of the weekly template. */
  added?: true;
};
export type ScheduleView = {
  /** `derived`: the week is the suggestion, with no weekly save or dated change in effect. */
  revision: number; derived: boolean; zone: string; today: string;
  template: TemplateEntry[]; effectiveFrom?: string; changes: ScheduleChange[]; days: ScheduleDay[];
};

// Exercise moves that apply every week change saved plans; "just today" stays on session create.
const placement = z.object({ planId: resourceId, itemId: resourceId }).strict();
export const expectedPlanRevisions = z.record(resourceId, expectedRevision);
export const itemMove = z.union([
  z.object({ kind: z.literal('move').optional(), fromPlanId: resourceId, itemId: resourceId, toPlanId: resourceId,
    position: z.number().int().min(0).max(49), expectedRevisions: expectedPlanRevisions }).strict(),
  z.object({ kind: z.literal('swap'), first: placement, second: placement, expectedRevisions: expectedPlanRevisions }).strict(),
]);
export const itemMoveUndo = z.object({ expectedRevisions: expectedPlanRevisions }).strict();
export type ItemMove = z.infer<typeof itemMove>;
export type ItemMoveUndo = z.infer<typeof itemMoveUndo>;
