// plans + plan-edit (form-onboarding v1). Multiple account plans; edits are revision-guarded, creation is keyed.
// Past workouts keep their own plan snapshot on the server, so edits never rewrite history.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ApiError, commandKey } from '../../api/client';
import type { AppMode, Exercise, Plan, PlanItem, StoredPlan } from '../../api/domain';
import type { FormResources } from '../../api/resources';
import type { SaveResult } from '../contract';
import { useAnnounce } from '../shared/announce';
import { guardedSave, suppliedMatches, useCommandKey } from '../shared/commands';
import { COPY, errorCopy, loadText, movementWord, newerItemsCopy, repsText, setWord, targetLoad } from '../shared/copy';
import { KG_PER_LB } from '../onboarding/model';
import { Icon } from '../shared/icons';
import { L, t } from '../shared/tokens';
import {
  AccountRow, Fields, Gutter, MetaLine, Nav, Notice, Panel, PlainAction, PrimaryAction, Screen, Section, Sheet,
  StepperField, Subtitle, TextAnswer, Title, Txt,
} from '../shared/ui';

type Banner = { kind: 'error' | 'info'; text: string; retry?: () => void } | null;
type PlanCommand = { kind: 'create' | 'edit'; retry: () => Promise<SaveResult<Plan>>; wasUnknown: boolean };

export function PlansScreen({ plans, newer = 0, activePlanId, backLabel, onBack, onOpen, onCreate, error, onRetry }: {
  /** `newer`: how many more plans only a newer app can show. */
  plans: Plan[]; newer?: number; activePlanId: string | null; backLabel: string; onBack: () => void;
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
        {error ? <Notice kind="error" text={error} announce action={{ label: 'Try again', onPress: onRetry }} /> : null}
        {active ? (
          <Panel testID="a-plan-active">
            <Txt role="meta" tone="secondary">Last changed</Txt>
            <Txt role="sectionTitle">{active.name}</Txt>
            <MetaLine items={[`${active.minutes} minutes`, movementWord(active.items.length)]} />
            <View style={s.panelAction}><PlainAction label="Edit plan" captureId="a-plan-edit" onPress={() => onOpen(active.id)} /></View>
          </Panel>
        ) : null}
        {others.length || newer ? (
          <View style={s.rows}>
            {others.map((p, i) => (
              <AccountRow key={p.id} label={p.name} detail={`${p.minutes} minutes, ${movementWord(p.items.length)}`}
                testID={`a-plan-${i + 2}`} last={!newer && i === others.length - 1} onPress={() => onOpen(p.id)} />
            ))}
            {newer ? <AccountRow label={newerItemsCopy(newer)} testID="a-plans-newer" last /> : null}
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

/** Another phone saved first: what this person changed, added or removed stays, and everything else is as last saved. */
function mergeItems(before: PlanItem[], mine: PlanItem[], latest: PlanItem[]): PlanItem[] {
  const old = new Map(before.map((i) => [i.id, i])), edited = new Map(mine.map((i) => [i.id, i])), saved = new Set(latest.map((i) => i.id));
  return [
    ...latest.filter((i) => edited.has(i.id) || !old.has(i.id)).map((theirs) => {
      const was = old.get(theirs.id), own = edited.get(theirs.id);
      if (!was || !own) return own ?? theirs;
      const reps = own.repMin === was.repMin && own.repMax === was.repMax ? theirs : own;
      return { ...theirs, repMin: reps.repMin, repMax: reps.repMax,
        setTarget: own.setTarget === was.setTarget ? theirs.setTarget : own.setTarget,
        targetKg: own.targetKg === was.targetKg ? theirs.targetKg : own.targetKg };
    }),
    ...mine.filter((i) => !saved.has(i.id) && JSON.stringify(i) !== JSON.stringify(old.get(i.id))),
  ];
}

type UnavailablePlan = 'newer' | 'missing';

export function PlanEditScreen({ resources, plan, accountId, unavailable, beginPlanRead, exercises, appMode, loadUnit, defaultMinutes,
  onBack, onSaved, onUnauthenticated }: {
  resources: FormResources;
  /** null creates a new plan (DGR-004). */
  plan: Plan | null;
  accountId?: string;
  unavailable?: UnavailablePlan;
  /** Order a stale edit's readback with other reads of the same account's plan list. */
  beginPlanRead?: () => (plans: { items: StoredPlan[]; newer?: string[] }) => void;
  exercises: Exercise[];
  appMode: AppMode;
  loadUnit: 'kg' | 'lb';
  defaultMinutes: number;
  /** `outdated`: the saved plan is, or may be, newer than the one this screen was given. */
  onBack: (outdated: boolean) => void;
  /** Only an accepted receipt settles the original write. */
  onSaved: (plan: Plan) => boolean;
  onUnauthenticated: () => void;
}) {
  const [current, setCurrent] = useState<Plan | null>(plan);
  const [items, setItems] = useState<PlanItem[]>(plan?.items ?? []);
  /** null until it is typed in, so a name changed on another device is kept. */
  const [typedName, setTypedName] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ item: PlanItem; isNew: boolean } | null>(null);
  const [picking, setPicking] = useState(plan === null);
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const [readbackIssue, setReadbackIssue] = useState<UnavailablePlan>();
  const issue = unavailable ?? readbackIssue;
  const saveUnavailable = useRef(!!issue);
  saveUnavailable.current = !!issue;
  const pending = useRef<PlanCommand | null>(null);
  const alive = useRef(true);
  const [banner, setBanner] = useState<Banner>(null);
  const create = useCommandKey();
  // Done and every row stop working until the save has an answer.
  useAnnounce(busy ? 'Saving your plan…' : null);
  const currentResources = useRef(resources);
  currentResources.current = resources;
  const originalAuth = useMemo(() => resources.api.captureAuthContext(), [resources]);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  const names = useMemo(() => new Map(exercises.map((e) => [e.id, e.name])), [exercises]);
  const original = useMemo(() => new Map((current?.items ?? []).map((i) => [i.id, i])), [current]);
  const savedName = current?.name ?? 'New plan';
  const title = typedName?.trim() || savedName;
  const itemsChanged = !current || JSON.stringify(current.items) !== JSON.stringify(items);
  const dirty = itemsChanged || title !== savedName;
  const blocked = busy || pending.current !== null;
  const canEdit = () => alive.current && !sending.current && pending.current === null;
  const leave = () => { if (alive.current) onBack(current !== plan || pending.current !== null); };
  // A new plan with no movements has nothing to lose.
  const unsaved = current ? dirty : items.length > 0;
  // A save that is running or unconfirmed may still go through, so leaving asks first and never waits for the network.
  const back = () => { if (unsaved || !canEdit()) setLeaving(true); else leave(); };

  const reload = async (): Promise<Plan> => {
    const originalResources = resources, planId = current?.id;
    const assertCurrent = () => {
      if (!alive.current || currentResources.current !== originalResources || !originalAuth.isCurrent()) {
        throw new ApiError(409, 'session_changed', 'The original plan session is no longer available.');
      }
    };
    assertCurrent();
    const publish = beginPlanRead?.();
    const training = await originalResources.sourceTraining();
    assertCurrent();
    const plans = await training.plans(accountId);
    assertCurrent();
    publish?.(plans);
    const matches = plans.items.filter(p => p.id === planId);
    const latest = matches.length === 1 ? matches[0] : undefined;
    if (!latest || latest.archived || 'schema' in latest) {
      const newer = planId && plans.newer?.includes(planId);
      saveUnavailable.current = true;
      setReadbackIssue(newer ? 'newer' : 'missing');
      throw newer ? new ApiError(409, 'newer_item', COPY.newerItem) : new ApiError(404, 'not_found', 'This plan is no longer available.');
    }
    return latest;
  };

  const release = (command: PlanCommand) => {
    pending.current = null;
    if (command.kind === 'create') create.settle();
  };

  const showUnknown = (command: PlanCommand) => {
    command.wasUnknown = true;
    setBanner({ kind: 'error', text: 'The result could not be confirmed. Retry this same action without changing it.',
      retry: () => void perform(command) });
  };

  const settle = (result: SaveResult<Plan>, command: PlanCommand) => {
    switch (result.status) {
      case 'saved':
        if (onSaved(result.value)) release(command);
        else showUnknown(command);
        return;
      case 'stale':
        if (command.kind === 'create' && command.wasUnknown) { showUnknown(command); return; }
        release(command);
        setCurrent(result.latest); // the next Done saves what is now shown against the latest revision
        setItems(mergeItems(current?.items ?? [], items, result.latest.items));
        setBanner({ kind: 'info', text: COPY.stale });
        return;
      case 'unknown':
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
    if (!alive.current || sending.current || saveUnavailable.current || pending.current !== command) return;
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
    if (!canEdit() || saveUnavailable.current) return;
    if (!dirty) { leave(); return; }
    const capturedItems = items.map((item) => ({ ...item }));
    let command: PlanCommand;
    if (current) {
      const base = { ...current, items: current.items.map((item) => ({ ...item })) };
      const body = { ...(itemsChanged ? { items: capturedItems } : {}), ...(title !== savedName ? { name: title } : {}) };
      // When only the reply was lost, the next try is refused as stale although the plan already holds this change.
      command = { kind: 'edit', wasUnknown: false, retry: () => guardedSave(async () => {
        const saved = await resources.editPlan(base, body);
        if (saved?.id !== base.id || saved.archived || 'schema' in saved) {
          throw new ApiError(502, 'invalid_response', 'The edit could not be confirmed.', true);
        }
        return saved;
      }, reload, latest => suppliedMatches(body, latest)) };
    } else {
      const fields = { name: title, minutes: defaultMinutes, items: capturedItems };
      const key = create.keyFor({ op: 'create-plan', fields });
      command = { kind: 'create', wasUnknown: false, retry: () => guardedSave(() => resources.createPlan(fields, key),
        () => Promise.reject(new ApiError(409, 'conflict', 'Plan creation conflicted.'))) };
    }
    pending.current = command;
    void perform(command);
  };

  const addMovement = (exercise: Exercise) => {
    if (!canEdit()) return;
    setPicking(false);
    setEditing({ isNew: true, item: { id: `item-${commandKey()}`, exerciseId: exercise.id, ...NEW_ITEM } });
  };

  return (
    <>
      <Screen testID="screen-plan-edit"
        nav={<Nav back="Plans" onBack={back} trailing={<PlainAction label="Done" captureId="a-plan-done" chevron={null} placement="trailing"
          disabled={!!issue || blocked || items.length === 0} onPress={done} />} />}>
        <Gutter>
          <Title text={title} testID="a-plan-title" />
          <Subtitle text="Edits apply to your next workout. Past workouts keep what you did." />
        </Gutter>
        <Section>
          {issue ? <Notice kind="info" text={issue === 'missing' ? 'This plan is no longer available. Your changes can’t be saved.'
            : readbackIssue ? COPY.newerItem : 'This plan changed. Update the app before saving changes.'} announce />
            : banner ? <Notice kind={banner.kind} text={banner.text} announce action={banner.retry ? { label: 'Try again', onPress: banner.retry } : null} /> : null}
          <TextAnswer label="Plan name" value={typedName ?? current?.name ?? ''} placeholder={savedName} testID="a-plan-name" maxLength={100}
            onChangeText={(name) => { if (canEdit()) setTypedName(name); }} />
          <View accessibilityRole="list">
            {items.map((item, i) => (
              <Pressable key={item.id} testID={`a-plan-move-${i + 1}`} accessibilityRole="button" disabled={blocked}
                onPress={() => { if (canEdit()) setEditing({ item, isNew: false }); }} style={({ pressed }) => [s.mrow, i === items.length - 1 && s.mrowLast, pressed && s.pressed]}>
                <Txt role="sectionTitle" style={s.ord} accessibilityElementsHidden importantForAccessibility="no">{String(i + 1)}</Txt>
                <View style={s.mtext}>
                  <Txt role="bodyStrong">{names.get(item.exerciseId) ?? item.exerciseId}</Txt>
                  <MetaLine items={itemMeta(item, appMode, loadUnit, exercises.find((e) => e.id === item.exerciseId)?.loadLabel)} />
                </View>
                <Icon name="chevron-right" size={L.icon.inline} color={t.color.secondary} />
              </Pressable>
            ))}
          </View>
          <PlainAction label="Add a movement" captureId="a-plan-add" chevron={null} lead="plus" disabled={blocked}
            onPress={() => { if (canEdit()) setPicking(true); }} />
        </Section>
      </Screen>
      <MovementSheet
        editing={editing}
        name={editing ? names.get(editing.item.exerciseId) ?? editing.item.exerciseId : ''}
        previousKg={editing && !editing.isNew ? original.get(editing.item.id)?.targetKg ?? null : null}
        loadUnit={loadUnit}
        onClose={() => setEditing(null)}
        onSave={(next) => {
          if (!canEdit()) return;
          const saved = { ...next };
          setItems((list) => (editing?.isNew ? [...list, saved] : list.map((x) => (x.id === saved.id ? saved : x))));
          setEditing(null);
        }}
        onRemove={(id) => { if (!canEdit()) return; setItems((list) => list.filter((x) => x.id !== id)); setEditing(null); }}
      />
      <Sheet visible={picking} large title="Add a movement" onClose={() => { setPicking(false); if (!current && items.length === 0) leave(); }}
        closeTestID="a-pick-close" testID="a-pick-sheet">
        {exercises.filter((e) => !e.retired).map((e, i, list) => (
          <AccountRow key={e.id} label={e.name} onPress={() => addMovement(e)} last={i === list.length - 1} />
        ))}
      </Sheet>
      <Sheet visible={leaving} title={current ? 'Save your plan changes?' : 'Save your new plan?'} onClose={() => setLeaving(false)}
        testID="a-plan-leave" closeTestID="a-plan-leave-close"
        actions={<>
          <PrimaryAction label="Save" captureId="a-plan-leave-save" disabled={!!issue || items.length === 0}
            onPress={() => { setLeaving(false); if (pending.current) void perform(pending.current); else done(); }} />
          <PlainAction label="Discard" captureId="a-plan-leave-discard" tone="ink" chevron={null} placement="centered" onPress={leave} />
          <PlainAction label="Keep editing" captureId="a-plan-leave-keep" chevron={null} placement="centered" onPress={() => setLeaving(false)} />
        </>}>
        <Txt role="body" tone="secondary">{blocked
          ? 'We couldn’t confirm your last save yet. If you discard now, it may still have gone through.'
          : current ? `You changed ${savedName} and haven’t saved it.` : 'You haven’t saved this plan yet.'}</Txt>
      </Sheet>
    </>
  );
}

/** DGR-002: Advanced shows sets, rep range and target weight; Basic leaves out the target weight. Data is unchanged. */
export function itemMeta(item: PlanItem, mode: AppMode, unit: 'kg' | 'lb', label?: string): string[] {
  const base = [setWord(item.setTarget), repsText(item.repMin, item.repMax)];
  return mode === 'advanced' ? [...base, targetLoad(item.targetKg, unit, label)] : base;
}

function MovementSheet({ editing, name, previousKg, loadUnit, onClose, onSave, onRemove }: {
  editing: { item: PlanItem; isNew: boolean } | null; name: string; previousKg: number | null; loadUnit: 'kg' | 'lb';
  onClose: () => void; onSave: (item: PlanItem) => void; onRemove: (id: string) => void;
}) {
  const [draft, setDraft] = useState<PlanItem | null>(null);
  const item = draft && editing && draft.id === editing.item.id ? draft : editing?.item ?? null;
  if (!editing || !item) return <Sheet visible={false} title="" onClose={onClose}>{null}</Sheet>;
  const update = (next: Partial<PlanItem>) => setDraft({ ...item, ...next });
  const kgStep = (d: -1 | 1) => (loadUnit === 'kg'
    ? Math.round((item.targetKg + d * 0.5) * 2) / 2 // 0.5 kg client convention
    : Math.round((Math.round(item.targetKg / KG_PER_LB) + d) * KG_PER_LB * 100) / 100);
  const weight = loadUnit === 'kg' ? String(item.targetKg) : String(Math.round(item.targetKg / KG_PER_LB));
  return (
    <Sheet visible title={name} onClose={() => { setDraft(null); onClose(); }} closeTestID="a-move-close" testID="a-move-sheet"
      actions={(
        <>
          <PrimaryAction label={editing.isNew ? 'Add to plan' : 'Save changes'} captureId="a-move-save"
            onPress={() => { setDraft(null); onSave(item); }} />
          {editing.isNew ? null : (
            <View style={s.center}><RemoveAction onPress={() => { setDraft(null); onRemove(item.id); }} /></View>
          )}
        </>
      )}>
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
      {previousKg !== null && previousKg > 0 && previousKg !== item.targetKg ? <Txt role="meta" tone="secondary">{`Was ${loadText(previousKg, loadUnit)}.`}</Txt> : null}
    </Sheet>
  );
}

function RemoveAction({ onPress }: { onPress: () => void }) {
  return (
    <Pressable testID="a-move-remove" accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.remove, pressed && s.pressed]}>
      <Txt role="bodyStrong" tone="error">Remove from plan</Txt>
    </Pressable>
  );
}

const s = StyleSheet.create({
  panelAction: { marginTop: t.space.s4 },
  rows: { marginTop: t.space.s8 },
  bottom: { marginBottom: t.space.s24 },
  mrow: {
    flexDirection: 'row', alignItems: 'center', gap: L.movementRow.gap, minHeight: L.movementRow.minHeight,
    paddingVertical: L.movementRow.paddingY, borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line,
  },
  mrowLast: { borderBottomWidth: 0 },
  ord: { minWidth: t.type.sectionTitle.fontSize * L.movementRow.ordinalColumn, alignSelf: 'flex-start' },
  mtext: { flex: 1, minWidth: 0, gap: L.movementRow.detailGap },
  pressed: { backgroundColor: t.color.selection },
  center: { alignItems: 'center' },
  remove: { minHeight: L.plainAction.minHeight, justifyContent: 'center', paddingHorizontal: L.plainAction.paddingX, borderRadius: t.radius.small },
});
