// cues (form-onboarding v1): required constraints are read-only; personal cues can be kept, rejected, reordered
// and marked for new wording. No wording generator or voice-command interpreter exists (cues.voice-review deferred).
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Reanimated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { AppMode, Cue, CuePreferences } from '../../api/domain';
import type { FormResources } from '../../api/resources';
import { guardedSave, useBusy } from '../shared/commands';
import { COPY, errorCopy } from '../shared/copy';
import { UNCONFIRMED, useEdits } from '../shared/edits';
import { Icon } from '../shared/icons';
import { L, t } from '../shared/tokens';
import { Gutter, Nav, Notice, PlainAction, PrimaryAction, Screen, Section, Sheet, Spinner, Subtitle, Title, Txt, selectionHaptic } from '../shared/ui';
import { useTextScale } from '../../variants/a/theme';

type Fields = Pick<CuePreferences, 'kept' | 'rejected' | 'order' | 'replacementRequested'> & { primary: string[] };
/** Moving or hiding a cue changes several lists at once, so they are saved as one answer. The stars are another. */
type Answers = { lists: Pick<Fields, 'order' | 'rejected' | 'replacementRequested'>; primary: string[] };
const NOT_LOADED: CuePreferences = { exerciseId: '', revision: 0, requiredConstraints: [], availableCues: [], kept: [], rejected: [], order: [], replacementRequested: [] };
/** The API enforces the same limit. */
const MAX_STARS = 2;
const NARROW_WIDTH = 375;
/** settings-training v2 copy.md cues.basic_footnote (Basic is read-only text; DGR-002). */
const CUES_BASIC_FOOTNOTE = 'To reorder or hide cues, switch to Advanced in Settings.';
type Banner = { kind: 'error' | 'info'; text: string; retry?: () => void } | null;

/** Unclassified available cues join "Your cues" locally; nothing is saved until Done. */
export function normalizeCues(prefs: CuePreferences): Fields {
  const rejected = prefs.rejected.filter((id) => !prefs.kept.includes(id));
  const order = prefs.order.filter((id) => prefs.kept.includes(id));
  for (const id of prefs.kept) if (!order.includes(id)) order.push(id);
  for (const cue of prefs.availableCues) if (!order.includes(cue.id) && !rejected.includes(cue.id)) order.push(cue.id);
  return { kept: [...order], order, rejected, replacementRequested: prefs.replacementRequested.filter((id) => order.includes(id)),
    primary: (prefs.primary ?? []).filter((id) => order.includes(id)) };
}

const answers = (prefs: CuePreferences): Answers => {
  const { order, rejected, replacementRequested, primary } = normalizeCues(prefs);
  return { lists: { order, rejected, replacementRequested }, primary };
};
// Another device may have hidden a cue that was starred here.
const keptStars = ({ lists, primary }: Answers) => primary.filter((id) => lists.order.includes(id));

export function CuesScreen({ resources, exerciseId, exerciseName, backLabel, appMode, onBack, onUnauthenticated, onSaveAttempted }: {
  resources: FormResources; exerciseId: string; exerciseName: string; backLabel: string; appMode: AppMode;
  onBack: () => void; onUnauthenticated: () => void;
  /** Runs after every save that reached a result, including one that could not be confirmed. */
  onSaveAttempted?: () => void;
}) {
  const [current, setCurrent] = useState<CuePreferences | null>(null);
  const edits = useEdits<CuePreferences, Answers>({
    saved: current ?? NOT_LOADED, view: answers, clean: (value) => ({ ...value, primary: keptStars(value) }),
    // Stars are sent only when they changed. The server keeps the others, and an older one would refuse the field.
    save: (changes, saved) => {
      const { lists, primary } = { lists: answers(saved).lists, ...changes };
      const body = { ...lists, kept: [...lists.order], ...(primary ? { primary } : {}) };
      return guardedSave(() => resources.saveCues(saved, body), () => resources.cues(exerciseId));
    },
    // The screen shows what is saved now. Keeping the old lists would undo the other device's change on the next Done.
    staleShowsLatest: true,
  });
  const { lists } = edits.value, primary = keptStars(edits.value);
  const { busy, run: single } = useBusy();
  const [banner, setBanner] = useState<Banner>(null);
  const [leaving, setLeaving] = useState(false);
  const [starLimit, setStarLimit] = useState(false);
  const advanced = appMode === 'advanced';

  const load = async () => {
    setBanner(null);
    try {
      setCurrent(await resources.cues(exerciseId));
      edits.reset();
    } catch (error) {
      if ((error as { status?: number }).status === 401) onUnauthenticated();
      else setBanner({ kind: 'error', text: errorCopy(error), retry: () => void load() });
    }
  };
  useEffect(() => { void load(); /* once per movement */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exerciseId]);

  const byId = useMemo(() => new Map<string, Cue>((current?.availableCues ?? []).map((c) => [c.id, c])), [current]);
  const unconfirmed = edits.unconfirmed();
  const dirty = unconfirmed || edits.hasUnsaved();
  const back = () => { if (dirty) setLeaving(true); else onBack(); };

  const save = () => single(async () => {
    setBanner(null);
    const result = await edits.commit();
    onSaveAttempted?.();
    setLeaving(false); // any problem is explained on the screen underneath
    switch (result.status) {
      case 'saved': if (!edits.hasUnsaved()) onBack(); return;
      case 'stale': setBanner({ kind: 'info', text: COPY.stale }); return;
      case 'unknown': setBanner({ kind: 'error', text: UNCONFIRMED, retry: () => void save() }); return;
      case 'failed':
        if (result.error.status === 401) onUnauthenticated();
        else setBanner({ kind: 'error', text: errorCopy(result.error) });
    }
  });

  const edit = (next: Partial<Answers['lists']>) => { setStarLimit(false); edits.change({ lists: { ...lists, ...next } }); };
  const editStars = (next: string[]) => { setStarLimit(false); edits.change({ primary: next }); };
  const reject = (id: string) => {
    edit({ order: lists.order.filter((x) => x !== id), rejected: [...lists.rejected, id],
      replacementRequested: lists.replacementRequested.filter((x) => x !== id) });
    if (primary.includes(id)) editStars(primary.filter((x) => x !== id));
  };
  const star = (id: string) => {
    if (!current?.primary) return;
    if (!primary.includes(id) && primary.length >= MAX_STARS) { setStarLimit(true); return; }
    selectionHaptic();
    editStars(primary.includes(id) ? primary.filter((x) => x !== id) : [...primary, id]);
  };
  const restore = (id: string) => edit({ rejected: lists.rejected.filter((x) => x !== id), order: [...lists.order, id] });
  const requestNew = (id: string) => {
    if (!lists.replacementRequested.includes(id)) edit({ replacementRequested: [...lists.replacementRequested, id] });
  };
  const cancelNew = (id: string) => edit({ replacementRequested: lists.replacementRequested.filter((x) => x !== id) });
  const move = (from: number, to: number) => {
    const order = [...lists.order];
    const target = Math.max(0, Math.min(order.length - 1, to));
    if (target === from) return;
    const [id] = order.splice(from, 1);
    order.splice(target, 0, id);
    selectionHaptic();
    edit({ order });
  };

  return (
    <Screen testID="screen-cues"
      nav={<Nav back={backLabel} onBack={back} trailing={dirty
        ? <PlainAction label="Done" captureId="a-cues-done" chevron={null} placement="trailing" disabled={busy} onPress={() => void save()} />
        : <PlainAction label="Done" captureId="a-cues-done" chevron={null} placement="trailing" onPress={onBack} />} />}>
      <Gutter>
        <Title text={`${exerciseName} cues`} testID="a-cues-title" />
        <Subtitle text="Keep the cues that help." />
      </Gutter>
      {banner ? (
        <Section tight><Notice kind={banner.kind} text={banner.text} announce action={banner.retry ? { label: 'Try again', onPress: banner.retry } : null} /></Section>
      ) : null}
      {!current ? <Section><Spinner label="Loading cues" /></Section> : (
        <>
          <Section style={s.first}>
            <View style={s.label}>
              <Txt role="bodyStrong">Always shown</Txt>
              <Txt role="meta" tone="secondary">These cues stay.</Txt>
            </View>
            <View testID="a-cues-locked" accessibilityRole="list">
              {current.requiredConstraints.map((c, i, list) => (
                <View key={c.id} style={[s.row, i === list.length - 1 && s.rowLast]}>
                  <View style={s.lock} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                    <Icon name="lock" size={L.icon.notice} color={t.color.ink} />
                  </View>
                  <Txt role="body" style={s.text}>{c.text}</Txt>
                </View>
              ))}
            </View>
          </Section>
          <Section>
            <View style={s.label}>
              <Txt role="bodyStrong">Your cues</Txt>
              <Txt role="meta" tone="secondary" testID="a-cues-star-help">{current.primary ? COPY.starHelp : COPY.starUnavailable}</Txt>
            </View>
            {starLimit ? <Notice kind="info" text={COPY.starLimit} announce /> : null}
            <View testID="a-cues-mine" accessibilityRole="list">
              {lists.order.map((id, i) => {
                const cue = byId.get(id);
                if (!cue) return null;
                const requested = lists.replacementRequested.includes(id);
                return (
                  <View key={id}>
                    <CueRow cue={cue} index={i} count={lists.order.length} advanced={advanced} requested={requested}
                      last={i === lists.order.length - 1 && !requested}
                      starred={primary.includes(id)} onStar={current.primary ? () => star(id) : null}
                      onMove={(to) => move(i, to)} onReject={() => reject(id)} onReplace={() => requestNew(id)} />
                    {requested ? (
                      <View testID="a-cue-proposal" style={s.proposal}>
                        <Txt role="bodyStrong">New wording requested</Txt>
                        <Txt role="meta" tone="secondary">This cue stays as it is until another way to say it is ready.</Txt>
                        {advanced ? <PlainAction label="Cancel request" captureId="a-cue-cancel-request" chevron={null} lead="undo-2" onPress={() => cancelNew(id)} /> : null}
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>
            {advanced ? <Txt role="meta" tone="secondary">Drag to change the order. Swipe left to remove, right for new wording.</Txt>
              : <Txt role="meta" tone="secondary" testID="a-cues-basic-footnote">{CUES_BASIC_FOOTNOTE}</Txt>}
          </Section>
          {advanced && lists.rejected.length ? (
            <Section style={s.bottom}>
              <Txt role="bodyStrong">Not for me</Txt>
              {lists.rejected.map((id, i) => {
                const cue = byId.get(id);
                if (!cue) return null;
                return (
                  <View key={id} style={[s.row, i === lists.rejected.length - 1 && s.rowLast]}>
                    <RemovedRow text={cue.text} onRestore={() => restore(id)} />
                  </View>
                );
              })}
            </Section>
          ) : null}
        </>
      )}
      <Sheet visible={leaving} title="Save your cue changes?" onClose={() => setLeaving(false)} testID="a-cues-leave" closeTestID="a-cues-leave-close"
        actions={<>
          <PrimaryAction label="Save" captureId="a-cues-leave-save" loading={busy} onPress={() => void save()} />
          <PlainAction label="Discard" captureId="a-cues-leave-discard" tone="ink" chevron={null} placement="centered" disabled={busy} onPress={onBack} />
          <PlainAction label="Keep editing" captureId="a-cues-leave-keep" chevron={null} placement="centered" onPress={() => setLeaving(false)} />
        </>}>
        <Txt role="body" tone="secondary">{unconfirmed
          ? 'Your last save couldn’t be confirmed, so some changes may already be saved.'
          : `You changed your cues for ${exerciseName} and haven’t saved them.`}</Txt>
      </Sheet>
    </Screen>
  );
}

/** OB-09 CueRow (mine): grip + order + text + visible Replace. Basic presentation shows the text only (DGR-002). */
function CueRow({ cue, index, count, advanced, requested, last, starred, onStar, onMove, onReject, onReplace }: {
  cue: Cue; index: number; count: number; advanced: boolean; requested: boolean; last: boolean; starred: boolean; onStar: (() => void) | null;
  onMove: (to: number) => void; onReject: () => void; onReplace: () => void;
}) {
  const { large } = useTextScale();
  // Beside the star, a small phone has no room for the text and Replace on one line.
  const narrow = useWindowDimensions().width < NARROW_WIDTH;
  const stacked = large || (advanced && narrow);
  const dragY = useSharedValue(0);
  const swipeX = useSharedValue(0);
  const lifted = useSharedValue(0);
  const step = L.cue.minHeight;
  const swipeThreshold = L.cue.minHeight + t.space.s16;

  const drag = Gesture.Pan().activateAfterLongPress(t.motion.sheet)
    .onStart(() => { lifted.value = 1; })
    .onUpdate((e) => { dragY.value = e.translationY; })
    .onEnd((e) => { runOnJS(onMove)(index + Math.round(e.translationY / step)); })
    .onFinalize(() => { dragY.value = withTiming(0, { duration: t.motion.press }); lifted.value = 0; });
  const swipe = Gesture.Pan().activeOffsetX([-t.space.s20, t.space.s20]).failOffsetY([-t.space.s12, t.space.s12])
    .onUpdate((e) => { swipeX.value = e.translationX; })
    .onEnd((e) => {
      if (e.translationX <= -swipeThreshold) runOnJS(onReject)();
      else if (e.translationX >= swipeThreshold) runOnJS(onReplace)();
    })
    .onFinalize(() => { swipeX.value = withTiming(0, { duration: t.motion.press }); });

  const rowStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: dragY.value }, { translateX: swipeX.value }],
    zIndex: lifted.value ? 1 : 0,
    backgroundColor: lifted.value ? t.color.selection : t.color.canvas,
  }));

  const actions = [
    ...(index > 0 ? [{ name: 'moveUp', label: 'Move up' }] : []),
    ...(index < count - 1 ? [{ name: 'moveDown', label: 'Move down' }] : []),
    { name: 'remove', label: 'Remove' },
    ...(requested ? [] : [{ name: 'replace', label: 'Ask for new wording' }]),
  ];

  const content = (
    <Reanimated.View style={[s.row, (last || requested) && s.rowLast, advanced && rowStyle]}>
      <View testID={`a-cue-${index + 1}`} accessible accessibilityLabel={advanced ? `${index + 1}. ${cue.text}` : cue.text}
        accessibilityActions={advanced ? actions : []}
        onAccessibilityAction={(e) => {
          switch (e.nativeEvent.actionName) {
            case 'moveUp': onMove(index - 1); break;
            case 'moveDown': onMove(index + 1); break;
            case 'remove': onReject(); break;
            case 'replace': onReplace(); break;
          }
        }}
        style={s.cue}>
        {advanced ? (
          <GestureDetector gesture={drag}>
            <View style={[s.grip, large && s.topAligned]} accessibilityLabel="Reorder" accessibilityRole="button">
              <Icon name="grip-vertical" size={L.icon.standard} color={t.color.secondary} />
            </View>
          </GestureDetector>
        ) : null}
        {advanced ? <Txt role="sectionTitle" style={[s.ord, large && s.ordLarge]} accessibilityElementsHidden importantForAccessibility="no">{String(index + 1)}</Txt> : null}
        <View style={[s.main, stacked && s.mainLarge]}>
          <Txt role="body" style={[s.text, stacked && s.textLarge]}>{cue.text}</Txt>
          {advanced && !requested ? (
            <PlainAction label="Replace" captureId={`a-cue-replace-${index + 1}`} chevron={null} onPress={onReplace}
              accessibilityLabel={`Replace: ask for new wording of “${cue.text}”`} style={stacked ? s.replaceLarge : s.replace} />
          ) : null}
        </View>
      </View>
      {/* Outside the row's own accessible element, so a screen reader can reach it. */}
      <Pressable testID={`a-cue-star-${index + 1}`} accessibilityRole="button" accessibilityLabel={`Star “${cue.text}”`}
        accessibilityState={{ selected: starred, disabled: !onStar }} disabled={!onStar} onPress={onStar ?? undefined}
        style={[s.star, large && s.topAligned]}>
        <Icon name="star" filled={starred} color={!onStar ? t.color.line : starred ? t.color.action : t.color.secondary} />
      </Pressable>
    </Reanimated.View>
  );
  return advanced ? <GestureDetector gesture={swipe}>{content}</GestureDetector> : content;
}

function RemovedRow({ text, onRestore }: { text: string; onRestore: () => void }) {
  const { large } = useTextScale();
  return (
    <View style={[s.main, large && s.mainLarge]}>
      <Txt role="body" tone="secondary" style={[s.text, large && s.textLarge]}>{text}</Txt>
      <PlainAction label="Restore" captureId="a-cue-restore" chevron={null} lead="undo-2" onPress={onRestore}
        accessibilityLabel={`Restore “${text}”`} style={large ? s.replaceLarge : s.replace} />
    </View>
  );
}

const s = StyleSheet.create({
  first: { marginTop: t.space.s24 },
  bottom: { marginBottom: t.space.s24 },
  label: { gap: t.space.s8 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: t.space.s8, minHeight: L.cue.minHeight,
    borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line,
  },
  cue: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: t.space.s8 },
  star: { width: L.cue.handleTarget, height: L.cue.handleTarget, alignItems: 'center', justifyContent: 'center', marginRight: -t.space.s12 },
  rowLast: { borderBottomWidth: 0 },
  lock: { width: L.cue.handleTarget, height: L.cue.handleTarget, alignItems: 'center', justifyContent: 'center', marginLeft: -t.space.s12 },
  grip: { width: L.cue.handleTarget, height: L.cue.handleTarget, alignItems: 'center', justifyContent: 'center', marginLeft: -t.space.s12 },
  topAligned: { alignSelf: 'flex-start', marginTop: t.space.s8 },
  ord: { minWidth: t.type.sectionTitle.fontSize * L.movementRow.ordinalColumn },
  ordLarge: { alignSelf: 'flex-start', marginTop: t.space.s12 },
  main: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: t.space.s8 },
  mainLarge: { flexDirection: 'column', alignItems: 'flex-start', paddingBottom: t.space.s8 },
  text: { flex: 1, minWidth: 0, paddingVertical: t.space.s12 },
  textLarge: { flex: 0, paddingBottom: t.space.s0 },
  replace: { alignSelf: 'center', paddingLeft: L.plainAction.paddingX, paddingRight: t.space.s0 },
  replaceLarge: { alignSelf: 'flex-start', paddingLeft: t.space.s0 },
  proposal: {
    backgroundColor: t.color.selection, borderRadius: t.radius.message, paddingVertical: t.space.s16,
    paddingHorizontal: t.page.coach.proposalPadding, gap: t.space.s8, marginBottom: t.space.s12,
  },
});
