// plans + plan-edit (form-onboarding v1). Multiple account plans; edits are revision-guarded, creation is keyed.
// Past workouts keep their own plan snapshot on the server, so edits never rewrite history.
// The editor keeps a draft (name, length, movements) and sends it only on Done. Presentation, motion and gestures live
// in PlanParts and the movement pickers; the harness that executes this file for real replaces those with stand-ins, so
// this file reaches React only through useState, useRef, useMemo, useCallback and useEffect.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { ApiError, commandKey } from '../../api/client';
import type { AppMode, Exercise, Plan, PlanItem } from '../../api/domain';
import type { FormResources } from '../../api/resources';
import type { SaveResult } from '../contract';
import { guardedSave, useCommandKey } from '../shared/commands';
import { COPY, errorCopy, loadText, movementWord, repsText, setWord } from '../shared/copy';
import { KG_PER_LB } from '../onboarding/model';
import { L, t } from '../shared/tokens';
import {
  AccountRow, Fields, Gutter, MetaLine, Nav, Notice, Panel, PlainAction, PrimaryAction, Screen, Section, Sheet,
  StepperField, Subtitle, Title, Txt,
} from '../shared/ui';
import { MovementDetailBody, type CueLoader } from '../movements/MovementDetail';
import { MovementPicker } from '../movements/MovementPicker';
import { MC } from '../movements/copy';
import { DiscardSheet, PlanItemRow, PlanLengthField, PlanNameField, PlanReorderList, SheetStep, type DiscardReason } from './PlanParts';
import { PLAN_COPY } from './planCopy';
import {
  NEW_PLAN_NAME, createFields, draftChanges, draftFrom, isDirty, moveItem, nameError, planPatch, restoreItem, swapItem, type PlanDraft,
} from './planDraft';

/** `retry` repeats an unconfirmed write; `latest` offers to drop the draft for the version saved elsewhere. */
type Banner = { kind: 'error' | 'info'; text: string; retry?: () => void; latest?: boolean } | null;
/** The last movement removed, where it was, so one Undo can put it back. */
type Removed = { item: PlanItem; index: number; name: string };
/** The movement sheet's subject: a movement being added, one in the plan, or the replacement chosen for one (`swapOf`). */
type Editing = { item: PlanItem; isNew: boolean; swapOf?: string };
type Picker = { mode: 'add' } | { mode: 'swap'; item: PlanItem };
type PlanCommand = { kind: 'create' | 'edit'; retry: () => Promise<SaveResult<Plan>>; wasUnknown: boolean };

export function PlansScreen({ plans, activePlanId, backLabel, onBack, onOpen, onCreate, error, onRetry }: {
  plans: Plan[]; activePlanId: string | null; backLabel: string; onBack: () => void;
  onOpen: (planId: string) => void; onCreate: () => void; error: string | null; onRetry: () => void;
}) {
  const active = plans.find((p) => p.id === activePlanId) ?? null;
  const others = plans.filter((p) => p.id !== active?.id);
  return (
    <Screen testID="screen-plans" nav={<Nav back={backLabel} onBack={onBack} />}>
      <Gutter>
        <Title text="Your plans" testID="a-plans-title" />
        <Subtitle text="Switch plans anytime. Your history stays with each workout." />
      </Gutter>
      <Section>
        {error ? <Notice kind="error" text={error} action={{ label: 'Try again', onPress: onRetry }} /> : null}
        {active ? (
          <Panel testID="a-plan-active">
            <Txt role="meta" tone="secondary">Active</Txt>
            <Txt role="sectionTitle">{active.name}</Txt>
            <MetaLine items={[`${active.minutes} minutes`, movementWord(active.items.length)]} />
            <View style={s.panelAction}><PlainAction label="Edit plan" captureId="a-plan-edit" onPress={() => onOpen(active.id)} /></View>
          </Panel>
        ) : null}
        {others.length ? (
          <View style={s.rows}>
            {others.map((p, i) => (
              <AccountRow key={p.id} label={p.name} detail={`${p.minutes} minutes, ${movementWord(p.items.length)}`}
                testID={`a-plan-${i + 2}`} last={i === others.length - 1} onPress={() => onOpen(p.id)} />
            ))}
          </View>
        ) : null}
      </Section>
      <Section style={s.bottom}>
        <PrimaryAction label="Create a plan" icon="plus" captureId="a-plan-create" onPress={onCreate} />
      </Section>
    </Screen>
  );
}

/** DGR-004 defaults for a newly added movement; confirmed in the movement sheet before it joins the plan. */
const NEW_ITEM = { setTarget: 3, repMin: 8, repMax: 10, targetKg: 0 } as const;

export function PlanEditScreen({
  resources, plan, exercises, appMode, loadUnit, defaultMinutes, backLabel = 'Plans', loadCues, catalogError, onRetryCatalog,
  onBack, onSaved, onUnauthenticated,
}: {
  resources: FormResources;
  /** null creates a new plan (DGR-004). */
  plan: Plan | null;
  exercises: Exercise[];
  appMode: AppMode;
  loadUnit: 'kg' | 'lb';
  defaultMinutes: number;
  /** The screen this one returns to; defaults to Plans. */
  backLabel?: string;
  /** Reads a movement's cues for "Demo and cues". Absent: that page shows no cues. */
  loadCues?: CueLoader;
  /** The movement catalogue could not be loaded; the picker says so and offers a retry. */
  catalogError?: string | null;
  onRetryCatalog?: () => void;
  onBack: () => void;
  onSaved: (plan: Plan) => void;
  onUnauthenticated: () => void;
}) {
  // `current` is the latest revision known (what a save is made against); `baseline` is what the draft started from,
  // so a save sends only what the person changed. A stale answer moves `current` and leaves `baseline` where it was.
  const [current, setCurrent] = useState<Plan | null>(plan);
  const [baseline, setBaseline] = useState<Plan | null>(plan);
  const [draft, setDraft] = useState<PlanDraft>(() => draftFrom(plan, defaultMinutes));
  const [nameProblem, setNameProblem] = useState<'name_missing' | null>(null);
  const [shake, setShake] = useState(0);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [picker, setPicker] = useState<Picker | null>(() => (plan === null ? { mode: 'add' } : null));
  const [reordering, setReordering] = useState(false);
  const [confirming, setConfirming] = useState<DiscardReason | null>(null);
  const [removed, setRemoved] = useState<Removed | null>(null);
  const [flashes, setFlashes] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const pending = useRef<PlanCommand | null>(null);
  const alive = useRef(true);
  const [banner, setBanner] = useState<Banner>(null);
  const create = useCommandKey();
  const currentResources = useRef(resources);
  currentResources.current = resources;
  const originalAuth = useMemo(() => resources.api.captureAuthContext(), [resources]);
  // The picker keeps showing what it last showed while it slides away, so its title does not flip mid-exit.
  const lastPicker = useRef<Picker>({ mode: 'add' });
  if (picker) lastPicker.current = picker;
  const shownPicker = picker ?? lastPicker.current;
  // The confirmation keeps its words while it slides away.
  const lastReason = useRef<DiscardReason>('leave');
  const lastChanges = useRef<string[]>([]);
  if (confirming) {
    lastReason.current = confirming;
    lastChanges.current = PLAN_COPY.changes(draftChanges(baseline, draft));
  }
  // One sheet at a time: on iOS the next sheet opens only after the last has finished leaving.
  const queued = useRef<(() => void) | null>(null);
  const pendingFlash = useRef<string | null>(null);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  const items = draft.items;
  const names = useMemo(() => new Map(exercises.map((e) => [e.id, e.name])), [exercises]);
  const original = useMemo(() => new Map((current?.items ?? []).map((i) => [i.id, i])), [current]);
  const planIds = useMemo(() => new Set(items.map((item) => item.exerciseId)), [items]);
  const dirty = isDirty(baseline, draft);
  const blocked = busy || pending.current !== null;
  const canEdit = () => alive.current && !sending.current && pending.current === null;
  const reorderOn = reordering && items.length > 1;
  const nameOf = (exerciseId: string) => names.get(exerciseId) ?? exerciseId;

  // A committed movement gets one success wash, after the render that put it in the list.
  useEffect(() => {
    const id = pendingFlash.current;
    if (!id) return;
    pendingFlash.current = null;
    setFlashes((counts) => ({ ...counts, [id]: (counts[id] ?? 0) + 1 }));
  }, [items]);

  const afterDismiss = (next: () => void) => {
    if (Platform.OS === 'ios') queued.current = next;
    else next();
  };
  const dismissed = () => {
    const next = queued.current;
    queued.current = null;
    if (alive.current) next?.();
  };

  const leave = () => {
    if (!canEdit()) return;
    if (dirty) { setConfirming('leave'); return; }
    onBack();
  };

  /** After a conflict: drop the draft and show the version saved on another device. */
  const takeLatest = () => {
    if (!canEdit() || !current) return;
    setDraft(draftFrom(current, defaultMinutes));
    setBaseline(current);
    setBanner(null);
    setRemoved(null);
    setNameProblem(null);
    setReordering(false);
  };

  const reload = async (): Promise<Plan> => {
    const originalResources = resources, planId = current?.id;
    const assertCurrent = () => {
      if (!alive.current || currentResources.current !== originalResources || !originalAuth.isCurrent()) {
        throw new ApiError(409, 'session_changed', 'The original plan session is no longer available.');
      }
    };
    assertCurrent();
    const training = await originalResources.sourceTraining();
    assertCurrent();
    const plans = await training.plans();
    assertCurrent();
    const matches = plans.items.filter(p => p.id === planId);
    const latest = matches.length === 1 ? matches[0] : undefined;
    if (!latest || latest.archived || 'schema' in latest) throw new ApiError(404, 'not_found', 'This plan is no longer available.');
    return latest;
  };

  const release = (command: PlanCommand) => {
    pending.current = null;
    if (command.kind === 'create') create.settle();
  };

  const showUnknown = (command: PlanCommand) => {
    setBanner({ kind: 'error', text: PLAN_COPY.unconfirmed, retry: () => void perform(command) });
  };

  const settle = (result: SaveResult<Plan>, command: PlanCommand) => {
    switch (result.status) {
      case 'saved': release(command); setCurrent(result.value); setBaseline(result.value); onSaved(result.value); return;
      case 'stale':
        if (command.kind === 'create' && command.wasUnknown) { showUnknown(command); return; }
        release(command);
        setCurrent(result.latest); // the draft stays as edited; the next Done saves against the latest revision
        setBanner(command.kind === 'edit' ? { kind: 'info', text: PLAN_COPY.stale, latest: true } : { kind: 'info', text: COPY.stale });
        return;
      case 'unknown':
        command.wasUnknown = true;
        command.retry = result.retry;
        showUnknown(command);
        return;
      default:
        if (result.error.status === 401) { release(command); onUnauthenticated(); return; }
        // A later rejection cannot settle an earlier unknown write; only retry or successful readback can.
        if (command.wasUnknown) { showUnknown(command); return; }
        release(command);
        setBanner({ kind: 'error', text: errorCopy(result.error) });
    }
  };

  const perform = async (command: PlanCommand) => {
    // Refs guard callbacks retained from older renders as well as repeated taps before the next render.
    if (!alive.current || sending.current || pending.current !== command) return;
    sending.current = true;
    setBusy(true);
    setBanner(null);
    try {
      const result = await command.retry();
      if (alive.current && pending.current === command) settle(result, command);
    } finally {
      sending.current = false;
      if (alive.current) setBusy(false);
    }
  };

  const done = () => {
    if (!canEdit()) return;
    if (!dirty) { leave(); return; }
    // An empty name is the one thing a person can fix before anything is sent.
    const problem = nameError(draft.name);
    if (problem) { setNameProblem(problem); setShake((n) => n + 1); return; }
    let command: PlanCommand;
    if (current) {
      const base = { ...current, items: current.items.map((item) => ({ ...item })) };
      const body = planPatch(baseline ?? current, draft);
      command = { kind: 'edit', wasUnknown: false, retry: () => guardedSave(() => resources.editPlan(base, body), reload) };
    } else {
      const fields = createFields(draft);
      const key = create.keyFor({ op: 'create-plan', fields });
      command = { kind: 'create', wasUnknown: false, retry: () => guardedSave(() => resources.createPlan(fields, key),
        () => Promise.reject(new ApiError(409, 'conflict', 'Plan creation conflicted.'))) };
    }
    pending.current = command;
    setRemoved(null);
    void perform(command);
  };

  const moveRow = (from: number, to: number) => {
    if (!canEdit()) return;
    setDraft((d) => ({ ...d, items: moveItem(d.items, from, to) }));
  };

  /** Removes a movement from the draft (from its row or its sheet) and offers one Undo that puts it back in place. */
  const removeItem = (id: string) => {
    if (!canEdit()) return;
    const index = items.findIndex((x) => x.id === id);
    if (index < 0) return;
    const item = items[index];
    setDraft((d) => ({ ...d, items: d.items.filter((x) => x.id !== id) }));
    setRemoved({ item, index, name: nameOf(item.exerciseId) });
  };
  const undoRemove = () => {
    if (!canEdit() || !removed) return;
    const { item, index } = removed;
    pendingFlash.current = item.id;
    setDraft((d) => ({ ...d, items: restoreItem(d.items, item, index) }));
    setRemoved(null);
  };

  /** A chosen movement: closes the picker and, once it has gone, opens the movement sheet to confirm it. */
  const picked = (exercise: Exercise) => {
    if (!canEdit() || !picker) return;
    const from = picker;
    const id = `item-${commandKey()}`;
    setPicker(null);
    afterDismiss(() => setEditing(from.mode === 'swap'
      ? { isNew: false, swapOf: from.item.id, item: swapItem([from.item], from.item.id, exercise.id, id)[0] }
      : { isNew: true, item: { id, exerciseId: exercise.id, ...NEW_ITEM } }));
  };

  /** Swap: closes the movement sheet and, once it has gone, opens the picker for a replacement. */
  const swap = (item: PlanItem) => {
    if (!canEdit()) return;
    setEditing(null);
    afterDismiss(() => setPicker({ mode: 'swap', item }));
  };

  return (
    <>
      <Screen testID="screen-plan-edit"
        nav={<Nav back={backLabel} onBack={leave} trailing={<PlainAction label="Done" captureId="a-plan-done" chevron={null} placement="trailing"
          disabled={blocked || items.length === 0} onPress={done} />} />}>
        <Gutter>
          <PlanNameField value={draft.name} editable={!blocked} shakeKey={shake} error={nameProblem ? PLAN_COPY.nameMissing : null}
            onChange={(name) => { if (!canEdit()) return; setDraft((d) => ({ ...d, name })); setNameProblem(null); }} />
          <Subtitle text="Edits apply to your next workout. Past workouts keep what you did." />
        </Gutter>
        <Section>
          {banner ? (
            <Notice kind={banner.kind} text={banner.text} announce
              action={banner.retry ? { label: PLAN_COPY.tryAgain, captureId: 'a-plan-retry-save', onPress: banner.retry }
                : banner.latest && current ? { label: PLAN_COPY.useLatest, captureId: 'a-plan-use-latest',
                  onPress: () => { if (canEdit()) setConfirming('latest'); } }
                : null} />
          ) : null}
          {catalogError ? (
            <Notice kind="warning" captureId="a-plan-catalog" text={PLAN_COPY.catalogue}
              action={onRetryCatalog ? { label: PLAN_COPY.tryAgain, captureId: 'a-plan-catalog-retry', onPress: onRetryCatalog } : null} />
          ) : null}
          <PlanLengthField minutes={draft.minutes} disabled={blocked}
            onChange={(minutes) => { if (canEdit()) setDraft((d) => ({ ...d, minutes })); }} />
          <View style={s.listHead}>
            <Txt role="sectionTitle" accessibilityRole="header">{PLAN_COPY.movements}</Txt>
            {items.length > 1 ? (
              <PlainAction label={reorderOn ? PLAN_COPY.reorderDone : PLAN_COPY.reorder} captureId="a-plan-reorder" chevron={null}
                accessibilityLabel={reorderOn ? PLAN_COPY.reorderDoneA11y : PLAN_COPY.reorderA11y} expanded={reorderOn}
                disabled={blocked} onPress={() => { if (canEdit()) setReordering(!reorderOn); }} />
            ) : null}
          </View>
          <PlanReorderList ids={items.map((item) => item.id)} reordering={reorderOn}>
            {items.map((item, i) => (
              <PlanItemRow key={item.id} testID={`a-plan-move-${i + 1}`} item={item} index={i} count={items.length}
                name={nameOf(item.exerciseId)} meta={itemMeta(item, appMode, loadUnit)} reordering={reorderOn} disabled={blocked}
                highlightKey={flashes[item.id] ?? 0}
                onPress={() => { if (canEdit()) setEditing({ item, isNew: false }); }} onMove={(to) => moveRow(i, to)}
                onRemove={() => removeItem(item.id)} />
            ))}
          </PlanReorderList>
          {items.length === 0 ? <Txt role="meta" tone="secondary" testID="a-plan-needs-movement">{PLAN_COPY.needsMovement}</Txt> : null}
          {removed ? (
            <Notice kind="info" captureId="a-plan-removed" text={PLAN_COPY.removed(removed.name)} announce
              action={{ label: PLAN_COPY.undo, captureId: 'a-plan-undo', onPress: undoRemove, icon: 'undo-2' }} />
          ) : null}
          <PlainAction label="Add a movement" captureId="a-plan-add" chevron={null} lead="plus" disabled={blocked}
            onPress={() => { if (canEdit()) setPicker({ mode: 'add' }); }} />
        </Section>
      </Screen>
      <MovementSheet
        editing={editing}
        name={editing ? nameOf(editing.item.exerciseId) : ''}
        exercise={editing ? exercises.find((e) => e.id === editing.item.exerciseId) ?? null : null}
        previousKg={editing && !editing.isNew ? original.get(editing.item.id)?.targetKg ?? null : null}
        loadUnit={loadUnit}
        appMode={appMode}
        loadCues={loadCues}
        onUnauthenticated={onUnauthenticated}
        onClose={() => setEditing(null)}
        onDismissed={dismissed}
        onSave={(next) => {
          if (!canEdit()) return;
          const saved = { ...next };
          const target = editing;
          pendingFlash.current = saved.id;
          setDraft((d) => ({
            ...d,
            items: target?.swapOf ? d.items.map((x) => (x.id === target.swapOf ? saved : x))
              : target?.isNew ? [...d.items, saved] : d.items.map((x) => (x.id === saved.id ? saved : x)),
          }));
          setEditing(null);
        }}
        onRemove={(id) => { if (!canEdit()) return; removeItem(id); setEditing(null); }}
        onSwap={swap}
      />
      <MovementPicker
        visible={picker !== null}
        mode={shownPicker.mode}
        exercises={exercises}
        planExerciseIds={planIds}
        currentExerciseId={shownPicker.mode === 'swap' ? shownPicker.item.exerciseId : null}
        swapName={shownPicker.mode === 'swap' ? nameOf(shownPicker.item.exerciseId) : undefined}
        loadCues={loadCues}
        appMode={appMode}
        catalogError={catalogError}
        onRetryCatalog={onRetryCatalog}
        onUnauthenticated={onUnauthenticated}
        onPick={picked}
        onClose={() => { setPicker(null); if (!current && items.length === 0) leave(); }}
        onDismissed={dismissed}
      />
      <DiscardSheet visible={confirming !== null} reason={lastReason.current}
        planName={baseline?.name ?? (draft.name.trim() || NEW_PLAN_NAME)}
        changes={lastChanges.current}
        onKeep={() => setConfirming(null)}
        onDiscard={() => {
          const reason = confirming;
          setConfirming(null);
          if (reason === 'latest') takeLatest();
          else if (canEdit()) onBack();
        }} />
    </>
  );
}

/** DGR-002: Advanced shows sets, rep range and target weight; Basic leaves out the target weight. Data is unchanged. */
export function itemMeta(item: PlanItem, mode: AppMode, unit: 'kg' | 'lb'): string[] {
  const base = [setWord(item.setTarget), repsText(item.repMin, item.repMax)];
  return mode === 'advanced' ? [...base, loadText(item.targetKg, unit)] : base;
}

function MovementSheet({
  editing, name, exercise, previousKg, loadUnit, appMode, loadCues, onUnauthenticated, onClose, onDismissed, onSave, onRemove, onSwap,
}: {
  editing: Editing | null; name: string; exercise: Exercise | null; previousKg: number | null; loadUnit: 'kg' | 'lb';
  appMode: AppMode; loadCues?: CueLoader; onUnauthenticated: () => void;
  onClose: () => void; onDismissed: () => void; onSave: (item: PlanItem) => void; onRemove: (id: string) => void;
  onSwap: (item: PlanItem) => void;
}) {
  const [draft, setDraft] = useState<PlanItem | null>(null);
  // The sheet has two pages: the fields, and "Demo and cues". `seq` counts openings so the demo replays each time.
  const [page, setPage] = useState<{ id: string; about: boolean; seq: number } | null>(null);
  const direction = useRef<'forward' | 'back'>('forward');
  const item = draft && editing && draft.id === editing.item.id ? draft : editing?.item ?? null;
  if (!editing || !item) return <Sheet visible={false} title="" onClose={onClose} onDismissed={onDismissed}>{null}</Sheet>;
  const about = page !== null && page.id === item.id && page.about && exercise !== null;
  const reset = () => { setDraft(null); setPage(null); };
  const update = (next: Partial<PlanItem>) => setDraft({ ...item, ...next });
  const kgStep = (d: -1 | 1) => (loadUnit === 'kg'
    ? Math.round((item.targetKg + d * 0.5) * 2) / 2 // 0.5 kg client convention
    : Math.round((Math.round(item.targetKg / KG_PER_LB) + d) * KG_PER_LB * 100) / 100);
  const weight = loadUnit === 'kg' ? String(item.targetKg) : String(Math.round(item.targetKg / KG_PER_LB));
  const openAbout = () => { direction.current = 'forward'; setPage({ id: item.id, about: true, seq: (page?.seq ?? 0) + 1 }); };
  const closeAbout = () => { direction.current = 'back'; setPage({ id: item.id, about: false, seq: page?.seq ?? 0 }); };
  const replacing = editing.swapOf !== undefined;
  return (
    <Sheet visible title={about ? MC.about(name) : name} onClose={() => { reset(); onClose(); }} onDismissed={onDismissed}
      closeTestID="a-move-close" testID="a-move-sheet"
      actions={about ? (
        <PrimaryAction label={PLAN_COPY.aboutBack} captureId="a-move-about-back" onPress={closeAbout} />
      ) : (
        <>
          <PrimaryAction label={editing.isNew ? PLAN_COPY.addToPlan : replacing ? PLAN_COPY.swapIn : PLAN_COPY.saveChanges} captureId="a-move-save"
            onPress={() => { reset(); onSave(item); }} />
          {editing.isNew || replacing ? null : (
            <View style={s.center}><RemoveAction onPress={() => { reset(); onRemove(item.id); }} /></View>
          )}
        </>
      )}>
      <SheetStep stepKey={about ? 'about' : 'edit'} direction={direction.current}>
        {about && exercise ? (
          <MovementDetailBody exercise={exercise} presented arrivalSeq={page?.seq ?? 0} appMode={appMode} loadCues={loadCues}
            onUnauthenticated={onUnauthenticated} />
        ) : (
          <>
            <Fields>
              <StepperField label={loadUnit === 'kg' ? 'Weight, kg' : 'Weight, lb'} value={weight} testID="a-move-weight" focused full
                onStep={(d) => update({ targetKg: Math.min(500, Math.max(0, kgStep(d))) })} />
            </Fields>
            <Fields>
              <StepperField label="Reps from" value={String(item.repMin)} testID="a-move-rep-min"
                onStep={(d) => { const repMin = Math.min(100, Math.max(1, item.repMin + d)); update({ repMin, repMax: Math.max(repMin, item.repMax) }); }} />
              <StepperField label="Reps to" value={String(item.repMax)} testID="a-move-rep-max"
                onStep={(d) => { const repMax = Math.min(100, Math.max(1, item.repMax + d)); update({ repMax, repMin: Math.min(repMax, item.repMin) }); }} />
            </Fields>
            <Fields>
              <StepperField label="Sets" value={String(item.setTarget)} testID="a-move-sets"
                onStep={(d) => update({ setTarget: Math.min(20, Math.max(1, item.setTarget + d)) })} />
            </Fields>
            {previousKg !== null && previousKg !== item.targetKg ? <Txt role="meta" tone="secondary">{`Was ${loadText(previousKg, loadUnit)}.`}</Txt> : null}
            <View style={s.sheetLinks}>
              {exercise ? (
                <PlainAction label={PLAN_COPY.about} captureId="a-move-about" chevron="chevron-right" onPress={openAbout} />
              ) : null}
              {editing.isNew || replacing ? null : (
                <PlainAction label={PLAN_COPY.swap} captureId="a-move-swap" chevron={null}
                  onPress={() => { const chosen = item; reset(); onSwap(chosen); }} />
              )}
            </View>
          </>
        )}
      </SheetStep>
    </Sheet>
  );
}

function RemoveAction({ onPress }: { onPress: () => void }) {
  return (
    <Pressable testID="a-move-remove" accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.remove, pressed && s.pressed]}>
      <Txt role="bodyStrong" tone="error">{PLAN_COPY.remove}</Txt>
    </Pressable>
  );
}

const s = StyleSheet.create({
  panelAction: { marginTop: t.space.s4 },
  rows: { marginTop: t.space.s8 },
  bottom: { marginBottom: t.space.s24 },
  listHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: t.space.s16 },
  sheetLinks: { marginTop: t.space.s8 },
  pressed: { backgroundColor: t.color.selection },
  center: { alignItems: 'center' },
  remove: { minHeight: L.plainAction.minHeight, justifyContent: 'center', paddingHorizontal: L.plainAction.paddingX, borderRadius: t.radius.small },
});
