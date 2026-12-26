// Body measurements. Entry: choose a part (the tape on the paper figure travels to it), slide the big tape to your
// number, and save. The first time, saving is off until the person turns it on. Save hands the number to the trend: it
// travels in along a thread and becomes the newest point, with Undo beside the confirmation. Trend: the saved values as
// one thread on a plainly labelled scale, and every entry on demand, each with its own delete that always asks first.
// Copy describes numbers only: no targets, no judgement, no colour for direction.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Pressable, StyleSheet, View, type ScrollView } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { Icon } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { ActionButton, ConfirmSheet, LinkAction, T, useFlowEnv, useGlyph, useLineGlyph } from '../kit';
import { t } from '../tokens';
import { BodyPage, Gutter } from './BodyPage';
import { createDial, useDialShown, useDialValue, type Dial } from './measureDial';
import { MeasureConsent } from './MeasureConsent';
import { MeasureEntries } from './MeasureEntries';
import { MeasureFigure } from './MeasureFigure';
import { PartRow, SavedChip, UnitChoice } from './MeasureParts';
import {
  chartScale, compareWithPrior, describeScale, describeTrend, formatDay, formatValue, fromCm, kindLabel, ofKind, PART_GUIDE, SAMPLE_HISTORY,
  SAMPLE_START_CM, SAMPLE_TODAY, toCm, unitName, type LengthUnit, type MeasureKind, type MeasureMemory, type SavedEntry,
} from './measureModel';
import { measure } from './measure.tokens';
import { TapeScrubber, tapeShape, type TapeHandle } from './TapeScrubber';
import { TrendChart, type Arrival } from './TrendChart';

export type MeasureStart = 'measure' | 'first-entry' | 'trend' | 'delete';
type Notice = { kind: 'saved'; id: string; text: string } | { kind: 'deleted' } | null;

export function MeasurementsScreen({ tabs, start, testID, onView }: {
  tabs: ReactNode; start: MeasureStart; testID: string; onView?: (view: 'measure' | 'first-entry' | 'trend') => void;
  /** Where to keep the entries while the person is in the other view. Accepted but not used yet. */
  memory?: RefObject<MeasureMemory | null>;
}) {
  const reduce = useReduceMotion();
  const firstTime = start === 'first-entry';
  const [entries, setEntries] = useState<readonly SavedEntry[]>(firstTime ? [] : SAMPLE_HISTORY);
  const [view, setView] = useState<'entry' | 'trend'>(start === 'trend' || start === 'delete' ? 'trend' : 'entry');
  const [kind, setKind] = useState<MeasureKind>('waist');
  const [unit, setUnit] = useState<LengthUnit>('cm');
  const [savingOn, setSavingOn] = useState(!firstTime);
  const [notice, setNotice] = useState<Notice>(null);
  const [selectedId, setSelectedId] = useState<string | null>(SAMPLE_HISTORY[SAMPLE_HISTORY.length - 1].id);
  const [confirmId, setConfirmId] = useState<string | null>(start === 'delete' ? SAMPLE_HISTORY[SAMPLE_HISTORY.length - 1].id : null);
  const [arrival, setArrival] = useState<Arrival | null>(null);

  // One number per part, in centimetres, so that looking at another part never loses what was set on this one.
  const drafts = useRef<Record<MeasureKind, number>>({ ...SAMPLE_START_CM });
  const dial = useMemo(() => createDial(SAMPLE_START_CM.waist), []);
  const saves = useRef(SAMPLE_HISTORY.length);
  const number = useRef<View>(null);

  const go = useCallback((next: 'entry' | 'trend') => {
    setView(next);
    onView?.(next === 'trend' ? 'trend' : entries.length || !firstTime ? 'measure' : 'first-entry');
  }, [entries.length, firstTime, onView]);

  const changeKind = useCallback((next: MeasureKind) => {
    if (next === kind) return;
    drafts.current[kind] = toCm(dial.value(), unit);
    setKind(next);
    const target = fromCm(drafts.current[next], unit);
    // The tape rolls over to it on the entry view; elsewhere there is nothing to roll.
    if (view === 'entry') dial.aim(target); else dial.set(target);
    const last = ofKind(entries, next).at(-1);
    setSelectedId(last?.id ?? null);
    setNotice(null);
    setArrival(null);
  }, [dial, entries, kind, unit, view]);

  const changeUnit = useCallback((next: LengthUnit) => {
    if (next === unit) return;
    const target = fromCm(toCm(dial.value(), unit), next);
    setUnit(next);
    if (view === 'entry') dial.aim(target); else dial.set(target);
  }, [dial, unit, view]);

  const save = useCallback(() => {
    const keep = dial.value();
    let done = false;
    const commit = (from: Arrival['from']) => {
      if (done) return;
      done = true;
      saves.current += 1;
      const entry: SavedEntry = { id: `m-${saves.current}-${kind}`, kind, cm: toCm(keep, unit), day: SAMPLE_TODAY };
      drafts.current[kind] = entry.cm;
      dial.set(keep);
      setEntries((all) => [...all, entry]);
      setSelectedId(entry.id);
      setNotice({ kind: 'saved', id: entry.id, text: `Saved ${formatValue(keep)}\u00a0${unit} for today.` });
      setArrival(reduce ? null : { id: entry.id, from });
      setView('trend');
      onView?.('trend');
    };
    haptic('success');
    // Where the number is on the screen now, so that it can travel from there. The save never waits for the answer.
    if (reduce || !number.current?.measureInWindow) { commit(null); return; }
    number.current.measureInWindow((x, y, width, height) => commit(Number.isFinite(x) && width > 0 ? { x, y, width, height } : null));
    setTimeout(() => commit(null), measure.roll.waitMs);
  }, [dial, kind, onView, reduce, unit]);

  const undo = useCallback((id: string) => {
    setEntries((all) => all.filter((entry) => entry.id !== id));
    setNotice(null);
    setArrival(null);
    setView('entry');
    onView?.(entries.length > 1 || !firstTime ? 'measure' : 'first-entry');
  }, [entries.length, firstTime, onView]);

  const remove = useCallback((id: string) => {
    const left = ofKind(entries, kind).filter((entry) => entry.id !== id);
    setEntries((all) => all.filter((entry) => entry.id !== id));
    setConfirmId(null);
    setSelectedId(left.at(-1)?.id ?? null);
    setNotice({ kind: 'deleted' });
    setArrival(null);
  }, [entries, kind]);

  const mine = useMemo(() => ofKind(entries, kind), [entries, kind]);
  const confirming = confirmId ? entries.find((entry) => entry.id === confirmId) ?? null : null;
  const overlay = confirming ? (
    <ConfirmSheet testID="measure-delete" title="Delete this entry?" confirmLabel="Delete entry" cancelLabel="Keep entry"
      text="It is removed from your account and from your trend. This can’t be undone."
      summary={(
        <>
          <T role="caption" tone="secondary">{`${kindLabel(confirming.kind)} · ${formatDay(confirming.day)}`}</T>
          <T role="value">{`${formatValue(fromCm(confirming.cm, unit))} ${unit}`}</T>
        </>
      )}
      onConfirm={() => remove(confirming.id)} onCancel={() => setConfirmId(null)} />
  ) : null;

  if (view === 'trend') {
    return (
      <Trend testID={testID} tabs={tabs} overlay={overlay} kind={kind} onKind={changeKind} unit={unit} onUnit={changeUnit} entries={mine}
        selectedId={selectedId} onSelect={setSelectedId} onDelete={setConfirmId} notice={notice} onUndo={undo} arrival={arrival}
        startOpen={start === 'delete'} onAdd={() => { setNotice(null); setArrival(null); go('entry'); }} />
    );
  }
  return (
    <Entry testID={testID} tabs={tabs} overlay={overlay} kind={kind} onKind={changeKind} unit={unit} onUnit={changeUnit} dial={dial} entries={mine}
      anySaved={entries.length > 0} number={number} choice={firstTime ? { on: savingOn, onChange: setSavingOn } : null} onSave={save}
      onTrend={() => { setNotice(null); setArrival(null); go('trend'); }} />
  );
}

/* ---------------- entry ---------------- */

/** Shares out the first screen: whatever is left after the fixed rows goes to the figure. */
function useSceneLayout(choice: 'none' | 'closed' | 'open') {
  const { width, height, compact, large } = useFlowEnv();
  return useMemo(() => {
    const { screen, scene, steps } = measure;
    const tape = tapeShape(width, compact);
    const fixed = screen.tabs + screen.gap + (large ? screen.partsLarge : screen.parts) + tape.height + steps.button - steps.tuck + steps.gap + (choice === 'none' ? screen.dock : choice === 'open' ? screen.dockChoiceOpen : large ? screen.dockChoiceLarge : screen.dockChoice);
    const room = height - fixed - (height >= screen.tallFrom && choice === 'none' ? screen.privacy : 0);
    const chip = choice === 'none' ? scene.columnUnderChip : 0;
    // While the choice is in the dock, large text leaves a short screen less: the figure gives way so the tape stays in view.
    const least = !large ? screen.heroMin : choice === 'none' ? screen.heroMinLarge : screen.heroMinLargeChoice;
    const most = large ? screen.heroMaxLarge : screen.heroMax;
    const hero = Math.round(Math.min(most, Math.max(least, room)));
    const figureHeight = hero - scene.padTop - scene.padBottom;
    return {
      width, compact, large, hero, tape,
      figureHeight, centreX: Math.round(width * (compact ? scene.centreCompact : hero > scene.tallScene ? scene.centre : scene.centreShort)),
      height: hero + tape.height,
      column: { left: Math.round(width * (compact ? scene.columnCompact : large ? scene.columnLarge : scene.column)), top: Math.max(chip, hero > scene.tallScene ? Math.round(hero * scene.columnTop) : 0) },
      tail: { at: [tape.left.at[0], tape.left.at[1] + hero] as const, way: tape.left.way, width: tape.left.width },
    };
  }, [choice, compact, height, large, width]);
}

function Entry({ testID, tabs, overlay, kind, onKind, unit, onUnit, dial, entries, anySaved, number, choice, onSave, onTrend }: {
  testID: string; tabs: ReactNode; overlay: ReactNode; kind: MeasureKind; onKind: (kind: MeasureKind) => void; unit: LengthUnit; onUnit: (unit: LengthUnit) => void;
  dial: Dial; entries: readonly SavedEntry[]; anySaved: boolean; number: { current: View | null };
  choice: { on: boolean; onChange: (on: boolean) => void } | null; onSave: () => void; onTrend: () => void;
}) {
  const { large, gutter } = useFlowEnv();
  const { height } = useFlowEnv();
  // On a tall screen the four sentences and the tape both fit, so they start open; on a short one they are a tap away.
  const roomy = height >= measure.screen.tallFrom && !large;
  const [explained, setExplained] = useState(roomy);
  const layout = useSceneLayout(!choice ? 'none' : explained && roomy ? 'open' : 'closed');
  const at = useSharedValue(dial.value() * 10);
  const lock = useLineGlyph('inline', 'meta');
  const handle = useRef<TapeHandle | null>(null);
  const prior = entries.length ? entries[entries.length - 1] : null;
  const name = kindLabel(kind);
  const guide = PART_GUIDE[kind];
  const compare = (
    <View style={s.compare}>
      {prior ? <Compare dial={dial} prior={prior} unit={unit} /> : <T role="meta" tone="secondary" style={s.centre} testID="measure-prior">Nothing saved yet</T>}
    </View>
  );
  return (
    <BodyPage testID={testID} top={tabs} overlay={overlay}
      dock={(
        <View style={s.dock}>
          {choice ? <MeasureConsent on={choice.on} onChange={choice.onChange} open={explained} onOpen={setExplained} /> : null}
          <SaveButton dial={dial} unit={unit} disabled={!!choice && !choice.on} onSave={onSave} />
        </View>
      )}>
      <View>
        <PartRow kind={kind} onChange={onKind} testID="measure-kinds" />
        <View style={{ height: layout.height }} testID="measure-entry-card">
          <View style={s.scene}>
            <MeasureFigure kind={kind} width={layout.width} height={layout.height} centreX={layout.centreX} top={measure.scene.padTop} figureHeight={layout.figureHeight}
              tail={layout.tail} at={at} onPick={onKind} testID="measure-figure" />
          </View>
          {anySaved ? <View style={[s.chip, { right: gutter }]}><SavedChip entries={entries} onPress={onTrend} testID="measure-open-trend" /></View> : null}
          <View style={[s.column, { left: layout.column.left, right: gutter, top: layout.column.top, height: layout.hero - layout.column.top }]}>
            {large ? <T role="caption" tone="secondary" accessibilityRole="header" testID="measure-title">{name}</T> : null}
            <View style={s.numberRow}>
              <View>
                {large ? null : <T role="caption" tone="secondary" accessibilityRole="header" testID="measure-title">{`${name} today`}</T>}
                <View ref={number} collapsable={false}><BigNumber dial={dial} unit={unit} name={name} /></View>
              </View>
              <UnitChoice unit={unit} onChange={onUnit} testID="measure-unit" />
            </View>
            {large ? null : <Guide place={guide.place} hold={guide.hold} />}
          </View>
          <View style={[s.tape, { top: layout.hero }]}>
            <TapeScrubber testID="measure-tape" at={at} dial={dial} label={name} unit={unit} prior={prior ? fromCm(prior.cm, unit) : null} width={layout.width}
              compact={layout.compact} handle={handle} rollKey={`${kind}-${unit}`} />
          </View>
        </View>
        <View style={[s.steps, { paddingHorizontal: gutter, marginTop: -measure.steps.tuck }]}>
          <StepButton icon="minus" label={`Decrease ${name} by 0.1`} testID="measure-tape-minus" onStep={(quiet) => handle.current?.nudge(-1, quiet)} />
          {large ? <View style={s.flex} /> : compare}
          <StepButton icon="plus" label={`Increase ${name} by 0.1`} testID="measure-tape-plus" onStep={(quiet) => handle.current?.nudge(1, quiet)} />
        </View>
      </View>
      <Gutter gap="tight">
        {large ? <>{compare}<Guide place={guide.place} hold={guide.hold} /></> : null}
        {choice ? null : (
          <View style={s.privacy} testID="measure-saving-on">
            <View style={{ marginTop: lock.top }}><Icon name="lock-keyhole" size={lock.size} color={t.color.secondary} /></View>
            <T role="meta" tone="secondary" style={s.flex}>Saved to your account. Only you can see it, and you can delete it any time.</T>
          </View>
        )}
      </Gutter>
    </BodyPage>
  );
}

function Guide({ place, hold }: { place: string; hold: string }) {
  return (
    <View testID="measure-guide" accessibilityLiveRegion="polite" style={s.guide}>
      <T role="bodyStrong">{place}</T>
      <T role="meta" tone="secondary">{hold}</T>
    </View>
  );
}

/** Reads the dial itself, so that a slide redraws these few characters and not the screen. */
function BigNumber({ dial, unit, name }: { dial: Dial; unit: LengthUnit; name: string }) {
  const { compact } = useFlowEnv();
  const shown = useDialShown(dial);
  const N = measure.number;
  const size = shown >= 100 ? (compact ? N.longCompact : N.long) : compact ? N.sizeCompact : N.size;
  const line = compact ? measure.number.lineCompact : measure.number.line;
  return (
    <T role="stat" fixed numberOfLines={1} testID="measure-value" accessibilityLabel={`${name}, ${formatValue(shown)} ${unitName(unit)}`}
      style={[s.number, { fontSize: size, lineHeight: line }]}>{formatValue(shown)}</T>
  );
}

function Compare({ dial, prior, unit }: { dial: Dial; prior: SavedEntry; unit: LengthUnit }) {
  const value = useDialValue(dial);
  return (
    <>
      <T role="meta" style={s.centre} testID="measure-compare">{compareWithPrior(value, prior, unit)}</T>
      <T role="caption" tone="secondary" style={s.centre} testID="measure-prior">{`Last saved ${formatValue(fromCm(prior.cm, unit))}\u00a0${unit}`}</T>
    </>
  );
}

function SaveButton({ dial, unit, disabled, onSave }: { dial: Dial; unit: LengthUnit; disabled: boolean; onSave: () => void }) {
  const value = useDialValue(dial);
  const { large } = useFlowEnv();
  const label = `Save ${formatValue(value)} ${unit}`;
  // Why Save is off is always written under it, at every text size; large text gets the same thing in fewer words.
  return <ActionButton label={label} testID="measure-save" disabled={disabled} reason={large ? 'Turn on saving first.' : 'Turn on saving to keep this one.'} onPress={onSave} />;
}

/** One 0.1 step a press; holding it down keeps stepping until you let go. */
function StepButton({ icon, label, onStep, testID }: { icon: 'minus' | 'plus'; label: string; onStep: (quiet?: boolean) => void; testID: string }) {
  const repeat = useRef<ReturnType<typeof setInterval> | null>(null);
  const step = useRef(onStep);
  step.current = onStep;
  const stop = () => { if (repeat.current) clearInterval(repeat.current); repeat.current = null; };
  useEffect(() => stop, []);
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={() => step.current()} delayLongPress={measure.steps.repeatDelay}
      onLongPress={() => {
        let count = 0;
        stop();
        repeat.current = setInterval(() => { count += 1; step.current(count > measure.steps.hapticRepeats); }, measure.steps.repeatEvery);
      }}
      onPressOut={stop} style={({ pressed }) => [s.step, pressed && s.stepPressed]}>
      <Icon name={icon} color={t.color.ink} />
    </Pressable>
  );
}

/* ---------------- trend ---------------- */

function Trend({ testID, tabs, overlay, kind, onKind, unit, onUnit, entries, selectedId, onSelect, onDelete, notice, onUndo, arrival, startOpen, onAdd }: {
  testID: string; tabs: ReactNode; overlay: ReactNode; kind: MeasureKind; onKind: (kind: MeasureKind) => void; unit: LengthUnit; onUnit: (unit: LengthUnit) => void;
  entries: readonly SavedEntry[]; selectedId: string | null; onSelect: (id: string) => void; onDelete: (id: string) => void;
  notice: Notice; onUndo: (id: string) => void; arrival: Arrival | null; startOpen: boolean; onAdd: () => void;
}) {
  const { width, height, compact, large, gutter } = useFlowEnv();
  const reduce = useReduceMotion();
  const [listOpen, setListOpen] = useState(startOpen);
  const scroller = useRef<ScrollView>(null);
  const listTop = useRef(0);
  const name = kindLabel(kind);
  const selected = entries.find((entry) => entry.id === selectedId) ?? entries[entries.length - 1] ?? null;
  const show = useCallback((id: string) => { onSelect(id); scroller.current?.scrollTo({ y: 0, animated: !reduce }); }, [onSelect, reduce]);
  // Large text on a short screen: start just past the tabs, so that a newly saved point and its date clear the dock.
  const makeRoom = large && height < measure.screen.tallFrom && notice?.kind === 'saved';
  useLayoutEffect(() => { if (makeRoom) scroller.current?.scrollTo({ y: measure.screen.tabs, animated: false }); }, [makeRoom]);
  const toggle = () => {
    haptic('selection');
    setListOpen(!listOpen);
    // The list opens under the chart; bring it up so that opening it shows something.
    if (!listOpen) setTimeout(() => scroller.current?.scrollTo({ y: Math.max(0, listTop.current - measure.space.small), animated: !reduce }), 0);
  };
  const C = measure.chart;
  const chartHeight = Math.round(Math.min(C.heightMax, Math.max(C.heightMin, height - measure.screen.tabs - measure.screen.parts - measure.screen.dock - C.around)));
  const E = measure.empty;
  const emptyHeight = Math.round(Math.min(E.heightMax, Math.max(E.heightMin, height - measure.screen.tabs - measure.screen.parts - measure.screen.dock - E.around)));
  const scale = entries.length ? chartScale(entries.map((entry) => fromCm(entry.cm, unit)), unit) : null;
  return (
    <BodyPage testID={testID} top={tabs} overlay={overlay} scrollRef={scroller}
      dock={(
        <View style={s.dock}>
          {notice ? <Strip notice={notice} onUndo={onUndo} /> : null}
          <ActionButton label={large ? 'Add a number' : entries.length ? 'Add a measurement' : `Measure your ${name.toLowerCase()}`} icon="plus" testID="measure-add" onPress={onAdd} />
        </View>
      )}>
      <PartRow kind={kind} onChange={onKind} testID="measure-kinds" />
      {selected && scale ? (
        <>
          <View testID="measure-trend-card">
            <View style={[s.reading, { paddingHorizontal: gutter }]}>
              <View testID="measure-selected" accessible accessibilityLiveRegion="polite"
                accessibilityLabel={`${name}, ${formatDay(selected.day)}, ${formatValue(fromCm(selected.cm, unit))} ${unitName(unit)}`} style={s.readingText}>
                <T role="caption" tone="secondary" testID="measure-trend-title">{`${name} · ${formatDay(selected.day)}`}</T>
                <T role="stat" fixed={!large} style={[s.number, compact ? s.numberCompact : null]}>{formatValue(fromCm(selected.cm, unit))}</T>
              </View>
              <UnitChoice unit={unit} onChange={onUnit} testID="measure-trend-unit" />
            </View>
            <TrendChart testID="measure-chart" entries={entries} unit={unit} selectedId={selected.id} onSelect={onSelect} width={width} height={chartHeight} compact={compact} arrival={arrival} />
          </View>
          <Gutter gap="tight">
            <T role="body" testID="measure-trend-summary">{describeTrend(entries, unit)}</T>
            <T role="meta" tone="secondary" testID="measure-scale-note">{describeScale(scale, unit)}</T>
          </Gutter>
          <View onLayout={(event) => { listTop.current = event.nativeEvent.layout.y; }} style={{ paddingHorizontal: gutter }}>
            <LinkAction label={entries.length === 1 ? 'See your entry' : `All ${entries.length} entries`} trailing={listOpen ? 'chevron-up' : 'chevron-down'} tone="ink" expanded={listOpen}
              testID="measure-entries-toggle" onPress={toggle} />
            {listOpen ? <MeasureEntries testID="measure-history" entries={entries} unit={unit} selectedId={selected.id} onShow={show} onDelete={onDelete} /> : null}
          </View>
        </>
      ) : (
        <View testID="measure-trend-empty">
          <MeasureFigure kind={kind} width={width} height={emptyHeight + measure.scene.padBottom * 2} centreX={width / 2} top={measure.scene.padTop} figureHeight={emptyHeight} />
          <Gutter gap="tight">
            <T role="sectionTitle" accessibilityRole="header" style={s.centre}>{`Nothing saved for your ${name.toLowerCase()}`}</T>
            <T tone="secondary" style={s.centre}>Your first number starts the line on this chart.</T>
          </Gutter>
        </View>
      )}
    </BodyPage>
  );
}

/** What just happened, beside the action it can lead to. Undo only where undoing is really possible. */
function Strip({ notice, onUndo }: { notice: NonNullable<Notice>; onUndo: (id: string) => void }) {
  const glyph = useGlyph('notice');
  const saved = notice.kind === 'saved';
  return (
    <View testID={saved ? 'measure-saved' : 'measure-deleted'} style={s.strip}>
      <View accessible accessibilityRole="text" accessibilityLiveRegion="polite" style={s.stripText}>
        <Icon name={saved ? 'circle-check' : 'info'} size={glyph} color={saved ? t.color.success : t.color.secondary} />
        <T role="meta" style={s.flex}>{saved ? notice.text : 'Entry deleted. Your other entries are unchanged.'}</T>
      </View>
      {saved ? <LinkAction label="Undo" testID="measure-undo" onPress={() => { haptic('light'); onUndo(notice.id); }} style={s.undo} /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  centre: { textAlign: 'center' },
  dock: { gap: measure.space.small },
  scene: { position: 'absolute', left: 0, top: 0 },
  chip: { position: 'absolute', top: measure.scene.chipTop },
  column: { position: 'absolute', justifyContent: 'center', gap: measure.space.hair, pointerEvents: 'box-none' },
  numberRow: { flexDirection: 'row', alignItems: 'center', gap: measure.space.normal, pointerEvents: 'box-none' },
  number: { fontSize: measure.number.size, lineHeight: measure.number.line, letterSpacing: measure.number.letterSpacing, fontVariant: ['tabular-nums'] },
  numberCompact: { fontSize: measure.number.sizeCompact, lineHeight: measure.number.lineCompact },
  guide: { marginTop: measure.space.tight },
  tape: { position: 'absolute', left: 0, right: 0 },
  steps: { flexDirection: 'row', alignItems: 'flex-end', gap: measure.steps.gap },
  compare: { flex: 1, minWidth: 0, alignItems: 'center' },
  step: {
    width: measure.steps.button, height: measure.steps.button, borderRadius: measure.radius.pill, alignItems: 'center', justifyContent: 'center',
    backgroundColor: t.color.surface, boxShadow: measure.shadow.knob,
  },
  stepPressed: { backgroundColor: t.color.selection },
  privacy: { flexDirection: 'row', alignItems: 'flex-start', gap: measure.space.small },
  reading: { flexDirection: 'row', alignItems: 'center', gap: measure.space.wide },
  readingText: { flexShrink: 1 },
  strip: { flexDirection: 'row', alignItems: 'center', gap: measure.strip.gap, minHeight: measure.strip.minHeight },
  stripText: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: measure.strip.gap },
  undo: { alignSelf: 'center', paddingHorizontal: measure.space.normal },
});
