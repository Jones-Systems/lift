// Lane FPL-15: Activity calendar views. Pure view models, each view in normal and Reduce Motion, and the screen
// driving a real ActivityEntryConsumer + DraftController + ActivityResources over a synthetic request port (an
// unconfirmed save is retried with the same command key and body, then every read refreshes from the server).
// The last block applies the check:tokens literal rule to activity/screens and checks the colour pairs these
// views use in the core theme and all ten numbered variants.
import React, { type ReactElement } from 'react';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import * as ts from 'typescript';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type {
  ActivityCalendar, ActivityEntry, ActivityWrite, Adherence, AdherenceDay, DayExpectation, ExerciseSnapshot, Load, PlanDaySnapshot,
} from '../../src/activity/contracts';
import { DraftController, type DraftState } from '../../src/activity/drafts/controller';
import { confirmStructuredReview, freezeCaptureContext, manualActivityDraft, setDraftLoad } from '../../src/activity/drafts/model';
import { ActivityEntryConsumer } from '../../src/activity/entryConsumer';
import { ActivityResources, type ActivityApi } from '../../src/activity/resources';
import {
  ActivityCalendarScreen, ActivityCalendarSetup, ActivityCalendarView, DayDetail, DayStrip, DraftBanner, DraftReviewCard, StreakHeader,
} from '../../src/activity/screens';
import { ACTIVITY_COPY, streakPresentation } from '../../src/activity/screens/model';
import {
  ACTIVITY_UI_COPY, dayDetail, draftBanner, draftReview, entriesForDay, itemDetails, saveGate, selectionDirection, stripDays,
  type DraftBannerPresentation,
} from '../../src/activity/screens/presentation';
import { contrastRatio } from '../../src/features/shared/contrast';
import * as motion from '../../src/features/shared/motion';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { resolveTheme, t } from '../../src/features/shared/tokens';
import { TextScaleOverride } from '../../src/variants/a/theme';

afterEach(async () => { await cleanup(); });

/* ---------------- fixtures ---------------- */

const GENERATION = 'account-generation-1';
const ZONE = 'America/New_York';
const TODAY = '2026-10-09';
/** Noon on Friday 9 October in New York. */
const NOW = Date.parse('2026-10-09T16:00:00Z');
const MOTION_MODES = [false, true] as const;

const chest: ExerciseSnapshot = {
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
const WEEK: AdherenceDay[] = [
  day('2026-10-03', 'activityRecorded'),
  day('2026-10-04', 'plannedRest', 'rest'),
  day('2026-10-05', 'protectedMiss'),
  day('2026-10-06', 'missed'),
  day('2026-10-07', 'unknownPlan', null),
  day('2026-10-08', 'activityRecorded'),
  day('2026-10-09', 'pending'),
];
function adherence(overrides: Partial<Adherence> = {}): Adherence {
  return {
    policyVersion: 'activity-adherence-v1', asOf: '2026-10-09T16:00:00Z', timeZone: ZONE, coverageStart: '2026-10-01',
    throughDate: '2026-10-08', currentPlanDays: 3, longestPlanDays: 5, satisfiedDaysInCurrentStreak: 2, protectedDaysInCurrentStreak: 1,
    monthlyAllowance: { month: '2026-10', protectedDate: '2026-10-05', remaining: 0 }, days: WEEK,
    sourceGeneration: { activity: 1, projectionRevision: 1, legacyAvailable: false, legacy: [] }, ...overrides,
  };
}

const KG40: Load = { state: 'knownValue', value: 40, unit: 'kg', basis: 'total' };
function savedEntry(id: string, localDate: string, overrides: Partial<ActivityEntry> = {}): ActivityEntry {
  return {
    id, revision: 1, status: 'recorded', performedConfirmed: true, draftId: `draft_${id}`, acknowledgedIssues: [],
    date: {
      localDate, timeZone: ZONE, calendar: 'iso8601', source: 'selected', capturedAt: '2026-10-09T15:00:00Z',
      referenceLocalDate: TODAY, confirmed: true,
    },
    kind: 'workout', source: 'manual',
    items: [{
      id: `${id}_item_0`, exercise: chest.ref, load: KG40, snapshot: chest,
      sets: [8, 8, 6].map((repetitions, index) => ({ id: `${id}_set_${index}`, repetitions, load: KG40 })),
    }],
    createdAt: '2026-10-09T15:00:00Z', updatedAt: '2026-10-09T15:00:00Z', ...overrides,
  };
}
const context = (selectedDate: string | null = '2026-10-08') => freezeCaptureContext({
  accountGeneration: GENERATION, draftId: 'draft-1', capturedAt: '2026-10-09T15:00:00Z', timeZone: ZONE, selectedDate,
});

type Call = { path: string; method: string; body: unknown; key: string | undefined };
/** A real consumer stack over a synthetic request port; `respond` decides every server answer. */
function activityStack(respond: (call: Call, calls: readonly Call[]) => unknown, options: { current?: () => boolean } = {}) {
  const calls: Call[] = [];
  const request = async (path: string, method = 'GET', body?: unknown, key?: string): Promise<unknown> => {
    const call = { path, method, body, key };
    calls.push(call);
    return respond(call, calls);
  };
  const resources = new ActivityResources({ request: request as ActivityApi['request'] });
  let keys = 0;
  const newSecureKey = () => `command-key-${String(++keys).padStart(4, '0')}`;
  const controller = new DraftController(GENERATION, resources, newSecureKey);
  const consumer = new ActivityEntryConsumer({
    isCurrentSession: options.current ?? (() => true),
    activity: { resources, controller, newSecureKey, sessionGeneration: GENERATION },
  });
  return { calls, resources, controller, consumer };
}
const unknownEffect = () => ({ status: 0, effectUnknown: true });
const recorded = (write: ActivityWrite, id: string): ActivityEntry => ({
  ...write, id, revision: 1, status: 'recorded', createdAt: '2026-10-09T15:01:00Z', updatedAt: '2026-10-09T15:01:00Z',
  items: write.items.map(item => ({ ...item, snapshot: chest })),
});

/** A manual draft taken to a save attempt whose server answer is `failure`; returns the controller state after it. */
async function draftAfterSave(failure: unknown): Promise<DraftState> {
  const resources = new ActivityResources({ request: (async () => { throw failure; }) as ActivityApi['request'] });
  const controller = new DraftController(GENERATION, resources, () => 'command-key-0001');
  controller.beginManual(context(), chest);
  const started = controller.getState().result;
  if (!started) throw new Error('manual draft missing');
  controller.edit(confirmStructuredReview(setDraftLoad(started, started.candidate.items[0]!.id, { state: 'unknown', confirmed: true })));
  await controller.save();
  return controller.getState();
}

function mount(ui: ReactElement, options: { reduceMotion?: boolean; fontScale?: number } = {}) {
  return render(
    <MotionProvider reduceMotion={options.reduceMotion ?? false}>
      <TextScaleOverride fontScale={options.fontScale ?? 1}>{ui}</TextScaleOverride>
    </MotionProvider>,
  );
}
const quietHaptic = () => jest.spyOn(motion, 'haptic').mockImplementation(() => undefined);
const quietAnnounce = () => {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  announce.mockClear();
  return announce.mockImplementation(() => undefined);
};
const flat = (testID: string) => (StyleSheet.flatten(screen.getByTestId(testID).props.style) ?? {}) as { backgroundColor?: string };
function deferred<T = void>() {
  let resolve: (value: T) => void = () => undefined;
  let reject: (reason: unknown) => void = () => undefined;
  const promise = new Promise<T>((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
}

/* ---------------- view models ---------------- */

describe('activity presentation', () => {
  test('the strip lists the span oldest first with only what Adherence reported for each day', () => {
    const days = stripDays({ endDate: TODAY, adherence: adherence(), today: TODAY, zone: ZONE, selected: '2026-10-08' });
    expect(days.map(item => item.date)).toEqual(WEEK.map(item => item.localDate));
    expect(days.map(item => item.status?.glyph)).toEqual(['check', 'none', 'shield-check', 'minus', 'circle-question-mark', 'check', 'ring']);
    expect(days.filter(item => item.selected).map(item => item.date)).toEqual(['2026-10-08']);
    expect(days.at(-1)).toMatchObject({ isToday: true, isFuture: false, weekday: 'Fri', dayNumber: '9' });
    expect(days.at(-1)?.accessibilityLabel.startsWith('Today, ')).toBe(true);
    // A protected miss names the allowance of its own month.
    expect(days[2]?.status?.words).toContain('October’s allowance');
    expect(stripDays({ endDate: 'not-a-date', adherence: null, today: TODAY, zone: ZONE, selected: null })).toEqual([]);
    expect(stripDays({ endDate: TODAY, span: 40, adherence: null, today: TODAY, zone: ZONE, selected: null })).toHaveLength(14);
  });

  test('a day Adherence did not report has no status and says so, never a guessed one', () => {
    const partial = adherence({ days: WEEK.filter(item => item.localDate !== '2026-10-07') });
    const [missing] = stripDays({ endDate: '2026-10-07', span: 1, adherence: partial, today: TODAY, zone: ZONE, selected: null });
    expect(missing?.status).toBeNull();
    expect(missing?.accessibilityLabel.endsWith(ACTIVITY_UI_COPY.statusNotLoadedA11y)).toBe(true);
    expect(dayDetail({ date: '2026-10-07', today: TODAY, zone: ZONE, adherence: partial, entries: [] }).statusWords)
      .toBe(ACTIVITY_UI_COPY.statusNotLoaded);
  });

  test('the selected day carries the copy note for its state and never reads unloaded entries as empty', () => {
    const read = (date: string, entries: ActivityEntry[] | null = []) => dayDetail({ date, today: TODAY, zone: ZONE, adherence: adherence(), entries });
    expect(read('2026-10-10')).toMatchObject({ isFuture: true, note: ACTIVITY_COPY.dayFuture, emptyText: null });
    expect(read('2026-10-04')).toMatchObject({ note: ACTIVITY_COPY.dayRestExtra, emptyText: ACTIVITY_UI_COPY.nothingLogged });
    expect(read('2026-10-06')).toMatchObject({ note: ACTIVITY_COPY.dayMissed, emptyText: null });
    expect(read('2026-10-07')).toMatchObject({ note: ACTIVITY_COPY.dayUnknown });
    expect(read(TODAY)).toMatchObject({ title: 'Today, Fri Oct 9', note: null, emptyText: ACTIVITY_UI_COPY.nothingLogged });
    expect(read(TODAY, null).emptyText).toBeNull();
    expect(read('2026-10-08', [savedEntry('entry-1', '2026-10-08')]).entries).toHaveLength(1);
  });

  test('entries read exactly as entered, recorded before removed', () => {
    const voided = savedEntry('entry-2', '2026-10-08', { status: 'voided' });
    const [first, second] = entriesForDay([voided, savedEntry('entry-1', '2026-10-08'), savedEntry('entry-3', '2026-10-07')], '2026-10-08');
    expect(first).toMatchObject({ id: 'entry-1', voided: false, kindWord: ACTIVITY_UI_COPY.workout, sourceWord: ACTIVITY_UI_COPY.byHand });
    expect(first?.items[0]?.details).toEqual(['3 sets: 8, 8, 6 reps', '40 kg']);
    expect(second).toMatchObject({ id: 'entry-2', voided: true });
    expect(second?.accessibilityLabel.startsWith(ACTIVITY_UI_COPY.removedEntry)).toBe(true);
    expect(itemDetails({ load: { state: 'missing' }, reportedSetCount: 1 })).toEqual(['1 set']);
    expect(itemDetails({ load: { state: 'missing' } })).toEqual([]);
  });

  test('selection direction follows the calendar', () => {
    expect(selectionDirection(null, TODAY)).toBe(0);
    expect(selectionDirection(TODAY, TODAY)).toBe(0);
    expect(selectionDirection('2026-10-05', TODAY)).toBe(1);
    expect(selectionDirection(TODAY, '2026-10-05')).toBe(-1);
  });

  test('Save is enabled exactly when save() would accept the draft, with one stated reason otherwise', () => {
    const draft = manualActivityDraft(context(), chest);
    const itemId = draft.candidate.items[0]!.id;
    expect(saveGate(draft)).toEqual({ enabled: false, reason: ACTIVITY_UI_COPY.saveNeedsConfirm });
    expect(saveGate(confirmStructuredReview(draft))).toEqual({ enabled: false, reason: ACTIVITY_UI_COPY.saveNeedsCheck });
    const ready = confirmStructuredReview(setDraftLoad(draft, itemId, { state: 'unknown', confirmed: true }));
    expect(saveGate(ready)).toEqual({ enabled: true, reason: null });
    expect(saveGate(confirmStructuredReview(manualActivityDraft(context())))).toEqual({ enabled: false, reason: ACTIVITY_UI_COPY.saveNeedsExercise });
    const review = draftReview(draft, TODAY);
    expect(review).toMatchObject({ dateLabel: 'Yesterday, Thu Oct 8', dateConfirmed: false, performedConfirmed: false });
    expect(review.items[0]).toMatchObject({ name: 'Chest press', prompt: null });
    expect(review.items[0]?.loadQuestion).toBeTruthy();
    expect(draftReview(manualActivityDraft(context()), TODAY).items[0]).toMatchObject({ name: null, prompt: ACTIVITY_UI_COPY.pickExercise });
  });

  test('the banner shows nothing for idle drafts and offers only the actions each phase allows', async () => {
    const { controller } = activityStack(() => null);
    expect(draftBanner(controller.getState(), TODAY)).toBeNull();
    controller.beginManual(context(), chest);
    expect(draftBanner(controller.getState(), TODAY)).toMatchObject({
      phase: 'structuredReview', tone: 'info', actions: ['review', 'discard'], detail: 'Yesterday, Thu Oct 8', urgent: false,
    });

    const unknown = await draftAfterSave(unknownEffect());
    expect(unknown.phase).toBe('unknown');
    expect(draftBanner(unknown, TODAY)).toMatchObject({
      tone: 'warning', title: ACTIVITY_UI_COPY.unknownTitle, actions: ['retry'], detail: ACTIVITY_UI_COPY.saveRetryNote, urgent: true,
    });

    expect(draftBanner(await draftAfterSave({ status: 401, code: 'unauthorized' }), TODAY))
      .toMatchObject({ tone: 'error', title: ACTIVITY_UI_COPY.sessionTitle, text: ACTIVITY_UI_COPY.sessionClosed, actions: [], urgent: true });
    expect(draftBanner({ ...unknown, phase: 'rejected', error: { status: 401, code: 'session_changed', originalEffectUnknown: true } }, TODAY))
      .toMatchObject({ text: ACTIVITY_UI_COPY.sessionUnknown, actions: [] });

    const duplicate = await draftAfterSave({ status: 409, code: 'idempotency_mismatch' });
    expect(['stale', 'rejected']).toContain(duplicate.phase);
    expect(draftBanner(duplicate, TODAY)).toMatchObject({ actions: ['reload', 'review', 'discard'], urgent: true });

    const future = await draftAfterSave({ status: 422, code: 'future_activity_date' });
    expect(draftBanner(future, TODAY)?.actions).toEqual(['editPlan', 'review', 'discard']);
  });
});

/* ---------------- day strip ---------------- */

const week = (selected: string | null = TODAY) => stripDays({ endDate: TODAY, adherence: adherence(), today: TODAY, zone: ZONE, selected });

describe.each(MOTION_MODES)('DayStrip (reduceMotion=%s)', (reduceMotion) => {
  test('a radio group of days with a glyph each, a today marker, and selection that fires once', async () => {
    const haptic = quietHaptic();
    const onSelect = jest.fn<(date: string) => void>();
    await mount(<DayStrip days={week()} onSelect={onSelect} />, { reduceMotion });
    expect(screen.getByTestId('activity-strip').props.accessibilityRole).toBe('radiogroup');
    expect(screen.getAllByRole('radio')).toHaveLength(7);
    expect(screen.getByTestId(`activity-strip-${TODAY}`).props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByTestId('activity-strip-2026-10-08').props.accessibilityState).toMatchObject({ checked: false });
    expect(screen.getByTestId('activity-strip-today')).toBeTruthy();
    expect(screen.getByTestId(`activity-strip-${TODAY}`).props.accessibilityLabel.startsWith('Today, ')).toBe(true);
    for (const item of WEEK) expect(screen.getByTestId(`activity-strip-${item.localDate}-glyph`)).toBeTruthy();

    await fireEvent.press(screen.getByTestId('activity-strip-2026-10-05'));
    expect(onSelect).toHaveBeenCalledWith('2026-10-05');
    expect(haptic).toHaveBeenCalledWith('selection');
    onSelect.mockClear();
    haptic.mockClear();
    await fireEvent.press(screen.getByTestId(`activity-strip-${TODAY}`));
    expect(onSelect).not.toHaveBeenCalled();
    expect(haptic).not.toHaveBeenCalled();
  });

  test('the selected cell carries its own highlight until every cell is measured, then the pill takes over', async () => {
    const view = await mount(<DayStrip days={week('2026-10-06')} onSelect={() => undefined} />, { reduceMotion });
    expect(flat('activity-strip-2026-10-06').backgroundColor).toBe(t.color.selection);
    expect(screen.getByTestId('activity-strip-pill', { includeHiddenElements: true })).toBeTruthy();
    for (const [index, item] of WEEK.entries()) {
      await fireEvent(screen.getByTestId(`activity-strip-${item.localDate}`), 'layout',
        { nativeEvent: { layout: { x: index * 48, y: 0, width: 44, height: 72 } } });
    }
    expect(flat('activity-strip-2026-10-06').backgroundColor).toBeUndefined();
    // Moving the selection keeps the measured layout: no cell falls back to the static highlight.
    await view.rerender(
      <MotionProvider reduceMotion={reduceMotion}>
        <TextScaleOverride fontScale={1}><DayStrip days={week('2026-10-03')} onSelect={() => undefined} /></TextScaleOverride>
      </MotionProvider>,
    );
    expect(flat('activity-strip-2026-10-03').backgroundColor).toBeUndefined();
    expect(screen.getByTestId('activity-strip-2026-10-03').props.accessibilityState).toMatchObject({ checked: true });
  });

  test('large text stacks the days as a list with the status in words and no sliding pill', async () => {
    const onSelect = jest.fn<(date: string) => void>();
    await mount(<DayStrip days={week()} onSelect={onSelect} />, { reduceMotion, fontScale: 2 });
    expect(screen.getAllByRole('radio')).toHaveLength(7);
    expect(screen.queryByTestId('activity-strip-pill', { includeHiddenElements: true })).toBeNull();
    expect(screen.getByText('Not logged')).toBeTruthy();
    expect(screen.getByText(ACTIVITY_UI_COPY.today)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('activity-strip-2026-10-04'));
    expect(onSelect).toHaveBeenCalledWith('2026-10-04');
  });
});

describe('DayStrip gives every day a full target or becomes a list', () => {
  const strip = () => screen.getByTestId('activity-strip');
  const stripStyle = () => StyleSheet.flatten(strip().props.style) as { flexDirection?: string; gap?: number };
  const layOut = (width: number) => fireEvent(strip(), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width, height: 72 } } });
  const { targetWidth, gap: designGap } = t.layout.dayPicker;

  test('the gaps give way on a 390 pt phone so the last day stays inside the gutter', async () => {
    await mount(<DayStrip days={week()} onSelect={() => undefined} />);
    await layOut(t.layout.frame.contentWidth);
    expect(stripStyle()).toMatchObject({ flexDirection: 'row', gap: designGap });
    const narrower = 390 - 2 * t.layout.frame.gutter;
    await layOut(narrower);
    const { flexDirection, gap } = stripStyle();
    expect(flexDirection).toBe('row');
    expect(7 * targetWidth + 6 * (gap as number)).toBeLessThanOrEqual(narrower);
    expect(screen.getByTestId('activity-strip-pill', { includeHiddenElements: true })).toBeTruthy();
  });

  test('a 320 pt phone lists the days: seven 44 pt targets do not fit', async () => {
    const onSelect = jest.fn<(date: string) => void>();
    await mount(<DayStrip days={week()} onSelect={onSelect} />);
    await layOut(320 - 2 * t.layout.frame.gutter);
    expect(stripStyle().flexDirection).toBeUndefined();
    expect(screen.queryByTestId('activity-strip-pill', { includeHiddenElements: true })).toBeNull();
    expect(screen.getAllByRole('radio')).toHaveLength(7);
    await fireEvent.press(screen.getByTestId('activity-strip-2026-10-04'));
    expect(onSelect).toHaveBeenCalledWith('2026-10-04');
  });

  test('an accessibility text size below the Large layouts lists the days too', async () => {
    await mount(<DayStrip days={week()} onSelect={() => undefined} />, { fontScale: 1.94 });
    await layOut(t.layout.frame.contentWidth);
    expect(stripStyle().flexDirection).toBeUndefined();
    expect(screen.getByText('Not logged')).toBeTruthy();
  });
});

/* ---------------- streak ---------------- */

describe.each(MOTION_MODES)('StreakHeader (reduceMotion=%s)', (reduceMotion) => {
  test('a count shows its value, unit and the allowance; Advanced adds the breakdown and longest', async () => {
    const shown = streakPresentation(adherence(), TODAY);
    if (shown.kind !== 'counting') throw new Error('expected a counting streak');
    const view = await mount(<StreakHeader adherence={adherence()} today={TODAY} appMode="basic" />, { reduceMotion });
    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.getByTestId('activity-streak-through').props.children).toBe(shown.through);
    expect(screen.getByTestId('activity-streak-allowance').props.accessibilityLabel).toBe(`Monthly allowance. ${shown.allowance}`);
    expect(screen.queryByTestId('activity-streak-breakdown')).toBeNull();
    expect(screen.queryByTestId('activity-streak-longest')).toBeNull();
    await view.rerender(
      <MotionProvider reduceMotion={reduceMotion}>
        <TextScaleOverride fontScale={1}><StreakHeader adherence={adherence()} today={TODAY} appMode="advanced" /></TextScaleOverride>
      </MotionProvider>,
    );
    expect(screen.getByTestId('activity-streak-breakdown').props.children).toBe(shown.breakdown);
    expect(screen.getByTestId('activity-streak-longest').props.children).toBe(shown.longest);
  });

  test('a reset states the next step and never a large zero', async () => {
    await mount(<StreakHeader adherence={adherence({ currentPlanDays: 0 })} today={TODAY} appMode="advanced" />, { reduceMotion });
    expect(screen.getByTestId('activity-streak-restart')).toBeTruthy();
    expect(screen.queryByTestId('activity-streak-count')).toBeNull();
    expect(screen.queryByText('0')).toBeNull();
    expect(screen.getByTestId('activity-streak-allowance')).toBeTruthy();
  });

  test('before coverage starts it explains how counting begins', async () => {
    await mount(<StreakHeader adherence={adherence({ coverageStart: null })} today={TODAY} appMode="basic" />, { reduceMotion });
    expect(screen.getByText(ACTIVITY_COPY.streakStarting)).toBeTruthy();
    expect(screen.queryByTestId('activity-streak-allowance')).toBeNull();
  });
});

/* ---------------- selected day ---------------- */

const detailFor = (date: string, entries: ActivityEntry[] | null = []) => dayDetail({ date, today: TODAY, zone: ZONE, adherence: adherence(), entries });

describe.each(MOTION_MODES)('DayDetail (reduceMotion=%s)', (reduceMotion) => {
  test('a day with entries lists them as entered and opens one on press', async () => {
    const haptic = quietHaptic();
    const onOpen = jest.fn<(id: string) => void>();
    const voided = savedEntry('entry-2', '2026-10-08', { status: 'voided' });
    await mount(<DayDetail detail={detailFor('2026-10-08', [voided, savedEntry('entry-1', '2026-10-08')])} direction={-1}
      entriesLoad="ready" onOpenEntry={onOpen} onLog={() => undefined} />, { reduceMotion });
    expect(screen.getByTestId('activity-day-title').props.children).toBe('Yesterday, Thu Oct 8');
    expect(screen.getByTestId('activity-day-status').props.children).toBe('Done: activity logged');
    expect(screen.getAllByText('3 sets: 8, 8, 6 reps · 40 kg')).toHaveLength(2);
    expect(screen.getByText(ACTIVITY_UI_COPY.removedEntry)).toBeTruthy();
    expect(screen.queryByTestId('activity-day-empty')).toBeNull();
    await fireEvent.press(screen.getByTestId('activity-day-entry-entry-1'));
    expect(onOpen).toHaveBeenCalledWith('entry-1');
    expect(haptic).toHaveBeenCalledWith('selection');
  });

  test('a future day keeps Log activity in place, unavailable with its reason', async () => {
    const onLog = jest.fn<(date: string) => void>();
    await mount(<DayDetail detail={detailFor('2026-10-10')} direction={1} entriesLoad="ready" onLog={onLog} />, { reduceMotion });
    expect(screen.getByTestId('activity-day-note').props.children).toBe(ACTIVITY_COPY.dayFuture);
    const log = screen.getByTestId('activity-day-log');
    expect(log.props.accessibilityState).toMatchObject({ disabled: true });
    expect(log.props.accessibilityHint).toBe(ACTIVITY_COPY.futureDate);
    expect(screen.getByTestId('activity-day-log-reason', { includeHiddenElements: true }).props.children).toBe(ACTIVITY_COPY.futureDate);
    await fireEvent.press(log);
    expect(onLog).not.toHaveBeenCalled();
  });

  test('today logs for its own date; unloaded entries show loading or Try again, never nothing logged', async () => {
    const onLog = jest.fn<(date: string) => void>();
    const onRetry = jest.fn(() => Promise.resolve());
    const view = await mount(<DayDetail detail={detailFor(TODAY, null)} direction={0} entriesLoad="loading" onLog={onLog} />, { reduceMotion });
    expect(screen.getByTestId('activity-day-loading')).toBeTruthy();
    expect(screen.queryByTestId('activity-day-empty')).toBeNull();
    await fireEvent.press(screen.getByTestId('activity-day-log'));
    expect(onLog).toHaveBeenCalledWith(TODAY);
    await view.rerender(
      <MotionProvider reduceMotion={reduceMotion}>
        <TextScaleOverride fontScale={1}>
          <DayDetail detail={detailFor(TODAY, null)} direction={0} entriesLoad="unavailable" onRetryEntries={onRetry} />
        </TextScaleOverride>
      </MotionProvider>,
    );
    expect(screen.getByText(ACTIVITY_COPY.listError)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('activity-day-error-retry'));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('activity-day-empty')).toBeNull();
  });
});

/* ---------------- draft banner ---------------- */

const bannerFor = (overrides: Partial<DraftBannerPresentation>): DraftBannerPresentation => ({
  phase: 'structuredReview', tone: 'info', title: ACTIVITY_UI_COPY.unsavedTitle, text: ACTIVITY_COPY.voiceNothingSaved,
  detail: 'Yesterday, Thu Oct 8', actions: ['review', 'discard'], urgent: false, ...overrides,
});

describe.each(MOTION_MODES)('DraftBanner (reduceMotion=%s)', (reduceMotion) => {
  test('an unconfirmed save offers only Try again, states it cannot save twice, and is announced', async () => {
    const announce = quietAnnounce();
    const banner = draftBanner(await draftAfterSave(unknownEffect()), TODAY);
    if (!banner) throw new Error('expected a banner');
    await mount(<DraftBanner banner={banner} onAction={() => undefined} />, { reduceMotion });
    expect(screen.getByTestId('activity-draft-banner-title').props.children).toBe(ACTIVITY_UI_COPY.unknownTitle);
    expect(screen.getByTestId('activity-draft-banner-detail').props.children).toBe(ACTIVITY_UI_COPY.saveRetryNote);
    expect(screen.getByTestId('activity-draft-banner-retry')).toBeTruthy();
    expect(screen.queryByTestId('activity-draft-banner-discard')).toBeNull();
    expect(screen.queryByTestId('activity-draft-banner-review')).toBeNull();
    expect(announce).toHaveBeenCalledWith(`${ACTIVITY_UI_COPY.unknownTitle}. ${ACTIVITY_COPY.unknownSave}`);
  });

  test('an action in flight is busy on its own button and blocks the others until it settles', async () => {
    const announce = quietAnnounce();
    const pending = deferred();
    const onAction = jest.fn((action: string) => (action === 'review' ? pending.promise : undefined));
    await mount(<DraftBanner banner={bannerFor({})} onAction={onAction} />, { reduceMotion });
    expect(announce).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('activity-draft-banner-review'));
    expect(screen.getByTestId('activity-draft-banner-review').props.accessibilityState).toMatchObject({ busy: true, disabled: true });
    expect(screen.getByTestId('activity-draft-banner-discard').props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(screen.getByTestId('activity-draft-banner-discard'));
    expect(onAction).toHaveBeenCalledTimes(1);
    await act(async () => { pending.resolve(); await pending.promise; });
    expect(screen.getByTestId('activity-draft-banner-review').props.accessibilityState).toMatchObject({ busy: false });
    await fireEvent.press(screen.getByTestId('activity-draft-banner-discard'));
    expect(onAction).toHaveBeenLastCalledWith('discard');
  });

  test('a failed action clears busy so it can be tried again', async () => {
    const failing = deferred();
    const onAction = jest.fn(() => failing.promise);
    await mount(<DraftBanner banner={bannerFor({ phase: 'unknown', tone: 'warning', actions: ['retry'], urgent: true })} onAction={onAction} />,
      { reduceMotion });
    quietAnnounce();
    await fireEvent.press(screen.getByTestId('activity-draft-banner-retry'));
    await act(async () => { failing.reject(new Error('offline')); await failing.promise.catch(() => undefined); });
    expect(screen.getByTestId('activity-draft-banner-retry').props.accessibilityState).toMatchObject({ busy: false });
    await fireEvent.press(screen.getByTestId('activity-draft-banner-retry'));
    expect(onAction).toHaveBeenCalledTimes(2);
  });

  test('a busy phase shows progress instead of an icon and offers no actions', async () => {
    await mount(<DraftBanner banner={bannerFor({ phase: 'saving', tone: 'busy', title: ACTIVITY_UI_COPY.savingTitle, actions: [], detail: null })}
      onAction={() => undefined} />, { reduceMotion });
    expect(screen.getByTestId('activity-draft-banner-busy', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
});

/* ---------------- structured review ---------------- */

describe.each(MOTION_MODES)('DraftReviewCard (reduceMotion=%s)', (reduceMotion) => {
  test('Save stays in place with its reason until the draft passes, and the confirmation is explicit', async () => {
    const draft = manualActivityDraft(context(), chest);
    const onConfirm = jest.fn();
    const onSave = jest.fn();
    const view = await mount(<DraftReviewCard review={draftReview(draft, TODAY)} saving={false} onConfirm={onConfirm} onSave={onSave} />,
      { reduceMotion });
    expect(screen.getByTestId('activity-review-date').props.children).toBe('Yesterday, Thu Oct 8');
    expect(screen.getByTestId(`activity-review-load-${draft.candidate.items[0]!.id}`)).toBeTruthy();
    expect(screen.getByTestId('activity-review-save-reason', { includeHiddenElements: true }).props.children).toBe(ACTIVITY_UI_COPY.saveNeedsConfirm);
    await fireEvent.press(screen.getByTestId('activity-review-save'));
    expect(onSave).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('activity-review-confirm'));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    const ready = confirmStructuredReview(setDraftLoad(draft, draft.candidate.items[0]!.id, { state: 'unknown', confirmed: true }));
    const rerender = (saving: boolean) => view.rerender(
      <MotionProvider reduceMotion={reduceMotion}>
        <TextScaleOverride fontScale={1}>
          <DraftReviewCard review={draftReview(ready, TODAY)} saving={saving} onConfirm={onConfirm} onSave={onSave} />
        </TextScaleOverride>
      </MotionProvider>,
    );
    await rerender(false);
    expect(screen.queryByTestId('activity-review-save-reason', { includeHiddenElements: true })).toBeNull();
    expect(screen.getByTestId('activity-review-confirm').props.accessibilityState).toMatchObject({ checked: true, disabled: true });
    await fireEvent.press(screen.getByTestId('activity-review-save'));
    expect(onSave).toHaveBeenCalledTimes(1);
    await rerender(true);
    expect(screen.getByTestId('activity-review-save').props.accessibilityState).toMatchObject({ busy: true, disabled: true });
  });
});

/* ---------------- composite and screen ---------------- */

describe.each(MOTION_MODES)('ActivityCalendarScreen with a real consumer (reduceMotion=%s)', (reduceMotion) => {
  test('loads the window, selects a day, retries an unconfirmed save with the same key, then refreshes from the server', async () => {
    quietHaptic();
    const announce = quietAnnounce();
    const entries: ActivityEntry[] = [savedEntry('entry-1', '2026-10-08')];
    let posts = 0;
    const { calls, consumer } = activityStack((call) => {
      if (call.path === '/v1/activity/calendar') return calendar;
      if (call.path.startsWith('/v1/activity/adherence?')) return adherence();
      if (call.path.startsWith('/v1/activity/entries?')) return { items: [...entries], nextCursor: null };
      if (call.path === '/v1/activity/entries' && call.method === 'POST') {
        if (++posts === 1) throw unknownEffect();
        const saved = recorded(call.body as ActivityWrite, 'entry-9');
        entries.push(saved);
        return saved;
      }
      throw new Error(`Unexpected synthetic request: ${call.method} ${call.path}`);
    });
    await mount(<ActivityCalendarScreen consumer={consumer} appMode="basic" now={() => NOW} />, { reduceMotion });

    await waitFor(() => expect(screen.getByTestId('activity-calendar-streak')).toBeTruthy());
    await waitFor(() => expect(screen.queryByTestId('activity-calendar-day-loading')).toBeNull());
    expect(calls.map(call => call.path)).toEqual(expect.arrayContaining([
      '/v1/activity/calendar', '/v1/activity/adherence?from=2026-10-03&to=2026-10-09', '/v1/activity/entries?from=2026-10-03&to=2026-10-09',
    ]));
    expect(screen.getByTestId('activity-calendar-streak-count').props.accessibilityLabel).toBe('3');
    expect(screen.getByTestId('activity-calendar-day-title').props.children).toBe('Today, Fri Oct 9');
    expect(screen.getByTestId('activity-calendar-day-empty')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('activity-calendar-strip-2026-10-08'));
    expect(screen.getByTestId('activity-calendar-day-title').props.children).toBe('Yesterday, Thu Oct 8');
    expect(screen.getByTestId('activity-calendar-day-entry-entry-1')).toBeTruthy();
    expect(screen.getByTestId('activity-calendar-strip-2026-10-08').props.accessibilityState).toMatchObject({ checked: true });

    // A draft started elsewhere (the log flow) restores here as an unsaved banner.
    await act(async () => {
      consumer.beginManual({ capturedAt: '2026-10-09T15:00:00Z', timeZone: ZONE, selectedDate: '2026-10-08' }, chest);
      const draft = consumer.getState().draft.result;
      if (!draft) throw new Error('draft missing');
      consumer.edit(setDraftLoad(draft, draft.candidate.items[0]!.id, { state: 'unknown', confirmed: true }));
    });
    expect(screen.getByTestId('activity-calendar-banner-title').props.children).toBe(ACTIVITY_UI_COPY.unsavedTitle);
    await fireEvent.press(screen.getByTestId('activity-calendar-banner-review'));
    expect(screen.queryByTestId('activity-calendar-banner')).toBeNull();
    expect(screen.getByTestId('activity-calendar-review-save-reason', { includeHiddenElements: true }).props.children).toBe(ACTIVITY_UI_COPY.saveNeedsConfirm);
    await fireEvent.press(screen.getByTestId('activity-calendar-review-confirm'));
    expect(screen.queryByTestId('activity-calendar-review-save-reason', { includeHiddenElements: true })).toBeNull();

    await fireEvent.press(screen.getByTestId('activity-calendar-review-save'));
    await waitFor(() => expect(screen.getByTestId('activity-calendar-banner-title').props.children).toBe(ACTIVITY_UI_COPY.unknownTitle));
    expect(screen.queryByTestId('activity-calendar-review')).toBeNull();
    expect(screen.queryByTestId('activity-calendar-banner-discard')).toBeNull();
    expect(announce).toHaveBeenCalledWith(`${ACTIVITY_UI_COPY.unknownTitle}. ${ACTIVITY_COPY.unknownSave}`);

    const readsBefore = calls.filter(call => call.method === 'GET' && call.path !== '/v1/activity/calendar').length;
    await fireEvent.press(screen.getByTestId('activity-calendar-banner-retry'));
    await waitFor(() => expect(screen.getByTestId('activity-calendar-banner-title').props.children).toBe(ACTIVITY_UI_COPY.savedTitle));
    const writes = calls.filter(call => call.method === 'POST');
    expect(writes).toHaveLength(2);
    expect(writes[1]?.key).toBe(writes[0]?.key);
    expect(writes[1]?.body).toEqual(writes[0]?.body);

    // The streak and the day refresh from the server, never from local arithmetic.
    await waitFor(() => expect(screen.getByTestId('activity-calendar-day-entry-entry-9')).toBeTruthy());
    expect(calls.filter(call => call.method === 'GET' && call.path !== '/v1/activity/calendar').length).toBeGreaterThanOrEqual(readsBefore + 2);
    expect(screen.queryByTestId('activity-calendar-action-error')).toBeNull();
    await act(async () => { await consumer.dispose(); });
  });

  test('a calendar that is not set up shows the explicit setup state, and a failed load offers Try again', async () => {
    const onSetUp = jest.fn();
    let failing = true;
    const { consumer } = activityStack((call) => {
      if (call.path !== '/v1/activity/calendar') throw new Error(`Unexpected synthetic request: ${call.path}`);
      if (failing) throw { status: 503, code: 'offline' };
      return null;
    });
    await mount(<ActivityCalendarScreen consumer={consumer} appMode="basic" now={() => NOW} onSetUpCalendar={onSetUp} />, { reduceMotion });
    await waitFor(() => expect(screen.getByTestId('activity-calendar-calendar-error')).toBeTruthy());
    expect(screen.queryByTestId('activity-calendar-setup')).toBeNull();
    failing = false;
    await fireEvent.press(screen.getByTestId('activity-calendar-calendar-error-retry'));
    await waitFor(() => expect(screen.getByTestId('activity-calendar-setup')).toBeTruthy());
    expect(screen.getByText(ACTIVITY_COPY.noSchedule)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('activity-calendar-setup-start'));
    expect(onSetUp).toHaveBeenCalledTimes(1);
    await act(async () => { await consumer.dispose(); });
  });

  test('a failed Adherence read shows Try again in place of the streak, never a zero', async () => {
    let adherenceFails = true;
    const { consumer } = activityStack((call) => {
      if (call.path === '/v1/activity/calendar') return calendar;
      if (call.path.startsWith('/v1/activity/adherence?')) { if (adherenceFails) throw { status: 503, code: 'offline' }; return adherence(); }
      if (call.path.startsWith('/v1/activity/entries?')) return { items: [], nextCursor: null };
      throw new Error(`Unexpected synthetic request: ${call.path}`);
    });
    await mount(<ActivityCalendarScreen consumer={consumer} appMode="basic" now={() => NOW} />, { reduceMotion });
    await waitFor(() => expect(screen.getByTestId('activity-calendar-adherence-error')).toBeTruthy());
    expect(screen.queryByTestId('activity-calendar-streak')).toBeNull();
    expect(screen.getAllByRole('radio')).toHaveLength(7);
    adherenceFails = false;
    await fireEvent.press(screen.getByTestId('activity-calendar-adherence-error-retry'));
    await waitFor(() => expect(screen.getByTestId('activity-calendar-streak')).toBeTruthy());
    await act(async () => { await consumer.dispose(); });
  });

  test('a closed session closes the view and setup renders without its action when none is given', async () => {
    const { consumer } = activityStack(() => null);
    const state = { ...consumer.getState(), available: false };
    await mount(<ActivityCalendarView state={state} today={TODAY} zone={ZONE} appMode="basic" selectedDate={TODAY} previousDate={null}
      onSelectDate={() => undefined} onDraftAction={() => undefined} />, { reduceMotion });
    expect(screen.getByText(ACTIVITY_UI_COPY.viewClosed)).toBeTruthy();
    expect(screen.queryByTestId('activity-calendar-strip')).toBeNull();
    await cleanup();
    await mount(<ActivityCalendarSetup />, { reduceMotion });
    expect(screen.getByText(ACTIVITY_COPY.noSchedule)).toBeTruthy();
    expect(screen.queryByTestId('activity-calendar-setup-start')).toBeNull();
    await act(async () => { await consumer.dispose(); });
  });
});

/* ---------------- token discipline ---------------- */

const VISUAL_KEY = /^(?:color|backgroundColor|border.*Color|fontFamily|fontSize|lineHeight|letterSpacing|padding.*|margin.*|gap|rowGap|columnGap|width|height|minWidth|minHeight|maxWidth|maxHeight|top|right|bottom|left|border.*Width|border.*Radius|shadowRadius|shadowColor|shadowOpacity|opacity|elevation)$/;
const COLOUR_LITERAL = /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/i;

/** The check:tokens rule (scripts/check-token-styles.cjs), applied to a lane directory outside src/variants. */
function visualLiterals(dir: string): string[] {
  const files = readdirSync(dir, { withFileTypes: true }).filter(entry => entry.isFile() && /\.tsx?$/.test(entry.name));
  const issues: string[] = [];
  for (const { name } of files) {
    const file = join(dir, name);
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
    const inspect = (node: ts.Node) => {
      if (ts.isPropertyAssignment(node)) {
        const key = node.name.getText(source).replace(/^['"]|['"]$/g, '');
        const value = node.initializer;
        const literal = ts.isNumericLiteral(value) || ts.isStringLiteral(value)
          || (ts.isPrefixUnaryExpression(value) && ts.isNumericLiteral(value.operand));
        if (VISUAL_KEY.test(key) && literal) {
          const text = value.getText(source).replace(/^['"]|['"]$/g, '');
          const intrinsic = text === '0' || text === '100%' || text === 'auto' || (key === 'opacity' && text === '1');
          if (!intrinsic) issues.push(`${relative(dir, file)}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1} ${key}`);
        }
      }
      if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && COLOUR_LITERAL.test(node.text)) {
        issues.push(`${relative(dir, file)}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1} colour literal`);
      }
      ts.forEachChild(node, inspect);
    };
    inspect(source);
  }
  return issues;
}

describe('activity token discipline', () => {
  test('activity/screens styles use tokens only', () => {
    const dir = join(__dirname, '../../src/activity/screens');
    expect(readdirSync(dir).filter(name => name.endsWith('.tsx')).length).toBeGreaterThanOrEqual(7);
    expect(visualLiterals(dir)).toEqual([]);
  });

  const THEMES = [undefined, '01', '02', '03', '04', '05', '06', '07', '08', '09', '10'];
  test.each(THEMES)('the colours these views pair meet contrast in theme %s', (id) => {
    const { t: theme, variant } = resolveTheme(id);
    const c = theme.color;
    const action = variant?.color.actionText ?? c.action;
    const text: [string, string, string][] = [
      ['ink on selection (day pill, banners)', c.ink, c.selection],
      ['secondary on selection (banner detail)', c.secondary, c.selection],
      ['ink on surface', c.ink, c.surface],
      ['secondary on surface', c.secondary, c.surface],
      ['action on surface (plain action, today)', action, c.surface],
      ['action on canvas (today date)', action, c.canvas],
      ['on action (primary)', c.onAction, c.action],
      ['secondary on disabled (unavailable action)', c.secondary, c.disabledSurface],
      ['success on its surface', c.success, c.successSurface],
      ['warning on its surface', c.warning, c.warningSurface],
      ['error on its surface', c.error, c.errorSurface],
    ];
    const graphics: [string, string, string][] = [
      ['selected cell edge', c.ink, c.canvas],
      ['ring glyph', c.controlBorder, c.surface],
      ['today bar', action, c.canvas],
    ];
    const failing = [
      ...text.filter(([, fg, bg]) => contrastRatio(fg, bg, c.canvas) < t.accessibility.minimumTextContrast),
      ...graphics.filter(([, fg, bg]) => contrastRatio(fg, bg, c.canvas) < t.accessibility.minimumControlContrast),
    ].map(([label, fg, bg]) => `${label}: ${contrastRatio(fg, bg, c.canvas).toFixed(2)}`);
    expect(failing).toEqual([]);
  });
});
