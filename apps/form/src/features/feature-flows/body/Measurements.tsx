// Body measurements. Measure: choose a part, and the camera and the tape go to it; slide the rule to your number, or type it,
// and save. A part opens on the last number saved for it, and says so; nothing can be saved as today's until the person has
// set it or said that it is the same.
// The first time, saving is off until the person turns it on. What was saved is said right there, with Undo beside it.
// Trend: the saved numbers as one line on a plainly labelled scale, and every entry under it, each with its own delete that
// asks first and can be taken back.
// The words describe numbers only: no targets, no judgement, no colour for direction.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import Reanimated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { useFlowEnv } from '../kit';
import { createDial, useDialReady, useDialValue, type Dial } from './measureDial';
import { MeasureConsent, SaveButton } from './MeasureConsent';
import { MeasureRule } from './MeasureRule';
import { Guide, MeasureStage, PartChoices, SavedLink, useFollow } from './MeasureStage';
import { MeasureTrend } from './MeasureTrend';
import {
  compareWithPrior, formatDay, formatValue, fromCm, kindLabel, ofKind, opensOn, PART_GUIDE, priorTo, SAMPLE_HISTORY, SAMPLE_TODAY, toCm, withEntry,
  type Drafts, type LengthUnit, type MeasureKind, type MeasureMemory, type SavedEntry,
} from './measureModel';
import { measure } from './measure.tokens';
import { tone } from './tone.tokens';
import { Num } from './MeasureNumber';
import { Button, Changed, Ground, Over, W } from './ui';

export type MeasureStart = 'measure' | 'first-entry' | 'trend' | 'delete';
/** What was just saved, and what Undo needs to take it back. */
type Saved = { entry: SavedEntry; before: readonly SavedEntry[]; text: string };

const byDay = (entries: readonly SavedEntry[]) => [...entries].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));

export function MeasurementsScreen({ tabs, start, testID, onView, memory }: {
  tabs: ReactNode; start: MeasureStart; testID: string; onView?: (view: 'measure' | 'first-entry' | 'trend') => void;
  /** Where the numbers are kept while the person is in the other view. */ memory?: RefObject<MeasureMemory | null>;
}) {
  // What was kept from an earlier visit wins over how the screen was first opened.
  const kept = useRef(memory?.current ?? null).current, firstTime = !kept && start === 'first-entry';
  const [entries, setEntries] = useState<readonly SavedEntry[]>(kept?.entries ?? (firstTime ? [] : SAMPLE_HISTORY));
  const [view, setView] = useState<'entry' | 'trend'>(kept?.view ?? (start === 'trend' || start === 'delete' ? 'trend' : 'entry'));
  const [kind, setKind] = useState<MeasureKind>(kept?.kind ?? 'waist');
  const [unit, setUnit] = useState<LengthUnit>(kept?.unit ?? 'cm');
  const [savingOn, setSavingOn] = useState(kept?.savingOn ?? !firstTime);
  const [notice, setNotice] = useState<Saved | null>(null);
  // Entries deleted on this visit to the trend. Each can be put back until the person leaves it.
  const [gone, setGone] = useState<readonly SavedEntry[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(!kept && start === 'delete' ? SAMPLE_HISTORY[SAMPLE_HISTORY.length - 1].id : null);

  // The numbers the person has set, in centimetres, so that looking at another part never loses what was set on this one.
  const drafts = useRef<Drafts>({ ...kept?.drafts });
  const first = useRef(opensOn(kind, drafts.current, entries)).current;
  const dial = useMemo(() => createDial(fromCm(first.cm, kept?.unit ?? 'cm'), first.ready), [first, kept]);
  /** The exact centimetres behind the number the dial was last put on, so that inches and back never round it twice. */ const exact = useRef<{ cm: number; unit: LengthUnit; value: number }>({ cm: first.cm, unit, value: dial.value() });
  const put = useCallback((cm: number, inUnit: LengthUnit, ready: boolean) => { exact.current = { cm, unit: inUnit, value: fromCm(cm, inUnit) }; dial.put(exact.current.value, ready); }, [dial]);
  const cmNow = useCallback(() => (exact.current.unit === unit && exact.current.value === dial.value() ? exact.current.cm : toCm(dial.value(), unit)), [dial, unit]);
  const saves = useRef(SAMPLE_HISTORY.length + entries.length);
  const setHere = useCallback((): Drafts => (dial.ready() ? { ...drafts.current, [kind]: cmNow() } : drafts.current), [cmNow, dial, kind]);
  const keepAll = useRef(() => {}); keepAll.current = () => { if (memory) memory.current = { entries, unit, savingOn, kind, view, drafts: setHere() }; };
  useEffect(() => { keepAll.current(); });
  useEffect(() => () => keepAll.current(), []);

  const go = useCallback((next: 'entry' | 'trend') => {
    // The last number may have been deleted on the trend: a part that is not set yet opens on the one that is last now.
    const at = opensOn(kind, setHere(), entries); if (!dial.ready()) put(at.cm, unit, at.ready);
    setNotice(null); setGone([]); setView(next); onView?.(next === 'trend' ? 'trend' : entries.length ? 'measure' : 'first-entry');
  }, [dial, entries, kind, onView, put, setHere, unit]);
  const changeKind = useCallback((next: MeasureKind) => {
    if (next === kind) return;
    drafts.current = setHere();
    const at = opensOn(next, drafts.current, entries);
    setKind(next); setSelectedId(null); setNotice(null); put(at.cm, unit, at.ready);
  }, [entries, kind, put, setHere, unit]);
  const changeUnit = useCallback((next: LengthUnit) => {
    if (next === unit) return;
    setUnit(next); put(cmNow(), next, dial.ready());
  }, [cmNow, dial, put, unit]);

  const save = useCallback(() => {
    const keep = dial.value(), cm = cmNow(), earlier = entries.find((entry) => entry.kind === kind && entry.day === SAMPLE_TODAY);
    saves.current += 1;
    const entry: SavedEntry = { id: `m-${saves.current}-${kind}`, kind, cm, day: SAMPLE_TODAY };
    haptic('success');
    drafts.current = { ...drafts.current, [kind]: cm };
    setEntries(byDay(withEntry(entries, entry))); setSelectedId(null); onView?.('measure');
    setNotice({ entry, before: entries, text: `${kindLabel(kind)} ${formatValue(keep)}\u00a0${unit} saved${earlier ? `, in place of ${formatValue(fromCm(earlier.cm, unit))}` : ''}` });
  }, [cmNow, dial, entries, kind, onView, unit]);
  const remove = useCallback((id: string) => {
    const entry = entries.find((other) => other.id === id); setConfirmId(null); if (!entry) return;
    setEntries(entries.filter((other) => other.id !== id)); setGone((all) => [...all, entry]);
    // Today's own number is gone from the page too, and not offered again.
    if (entry.day === SAMPLE_TODAY) { const { [entry.kind]: _gone, ...rest } = drafts.current; drafts.current = rest; dial.put(dial.value(), false); }
    if (selectedId === id) setSelectedId(null);
  }, [dial, entries, selectedId]);
  const undo = useCallback(() => {
    if (!notice) return;
    setEntries(notice.before); if (!notice.before.length) onView?.('first-entry');
    haptic('light'); setNotice(null);
  }, [notice, onView]);
  const putBack = useCallback((id: string) => {
    const entry = gone.find((other) => other.id === id); if (!entry) return;
    setEntries(byDay([...entries, entry])); setGone(gone.filter((other) => other.id !== id)); setSelectedId(id); haptic('light');
  }, [entries, gone]);

  const mine = useMemo(() => ofKind(entries, kind), [entries, kind]), mineGone = useMemo(() => ofKind(gone, kind), [gone, kind]);
  const confirming = confirmId ? entries.find((entry) => entry.id === confirmId) ?? null : null;
  return (
    <View testID={testID} style={s.screen}>
      <Ground x={view === 'trend' ? 0.5 : 0.24} y={view === 'trend' ? 0.24 : 0.36} strength={view === 'trend' ? 0.4 : 0.76} />
      {view === 'trend' ? (
        <MeasureTrend testID={testID} tabs={tabs} kind={kind} onKind={changeKind} unit={unit} onUnit={changeUnit} entries={mine} selectedId={selectedId} onSelect={setSelectedId} onDelete={setConfirmId}
          gone={mineGone} onUndo={putBack} startAtList={start === 'delete' && !kept} onAdd={() => go('entry')} />
      ) : (
        <Entry testID={testID} tabs={tabs} kind={kind} onKind={changeKind} unit={unit} onUnit={changeUnit} dial={dial} entries={mine} asking={entries.length === 0} savingOn={savingOn} onSavingOn={setSavingOn}
          onSave={save} notice={notice} onUndo={undo} onTrend={() => go('trend')} />
      )}
      {confirming ? <DeleteQuestion entry={confirming} unit={unit} onDelete={() => remove(confirming.id)} onKeep={() => setConfirmId(null)} /> : null}
    </View>
  );
}

function Entry({ testID, tabs, kind, onKind, unit, onUnit, dial, entries, asking, savingOn, onSavingOn, onSave, notice, onUndo, onTrend }: {
  testID: string; tabs: ReactNode; kind: MeasureKind; onKind: (kind: MeasureKind) => void; unit: LengthUnit; onUnit: (unit: LengthUnit) => void; dial: Dial; entries: readonly SavedEntry[];
  /** Nothing is saved yet: the choice to save stands on the screen. */ asking: boolean; savingOn: boolean; onSavingOn: (on: boolean) => void;
  onSave: () => void; notice: Saved | null; onUndo: () => void; onTrend: () => void;
}) {
  const { height, large, gutter } = useFlowEnv(), { bottom } = useSafeAreaInsets(), name = kindLabel(kind), guide = PART_GUIDE[kind];
  const today = entries.find((entry) => entry.day === SAMPLE_TODAY) ?? null, prior = priorTo(entries, SAMPLE_TODAY);
  const [typing, setTyping] = useState(false), [typed, setTyped] = useState(0);
  useEffect(() => { setTyping(false); }, [kind, unit]);
  const close = useCallback(() => setTyping(false), []);
  const onTyped = useCallback((value: number) => { haptic('light'); dial.set(value); setTyping(false); setTyped((count) => count + 1); }, [dial]);
  // The first save takes the question away: the words and controls move to their new places instead of jumping there.
  const reduce = useReduceMotion(), moves = !!notice && !notice.before.length && !reduce, [top, setTop] = useState<number | null>(null), follow = useFollow(top, moves);
  const priorMark = useMemo(() => (prior ? { value: fromCm(prior.cm, unit), day: prior.day } : null), [prior, unit]);
  return (
    <ScrollView testID={`${testID}-scroll`} style={s.fill} contentContainerStyle={[s.page, { minHeight: height }]} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <View style={{ paddingHorizontal: gutter }}>{tabs}</View>
      <PartChoices kind={kind} onKind={onKind} />
      <MeasureStage kind={kind} dial={dial} unit={unit} onUnit={onUnit} lastDay={prior?.day ?? null} settle={notice?.entry.id ?? null} least={large ? measure.stage.leastLarge : measure.stage.least} moves={moves}
        typing={typing} onTyping={setTyping} onTyped={onTyped}
        link={entries.length ? <SavedLink count={entries.length} settle={notice?.entry.id ?? null} onPress={onTrend} testID="measure-open-trend" /> : null} />
      <Reanimated.View onLayout={(event) => setTop(event.nativeEvent.layout.y)} style={[s.controls, { paddingHorizontal: gutter }, follow]}>
        <MeasureRule testID="measure-tape" dial={dial} label={name} unit={unit} prior={priorMark} saved={today ? fromCm(today.cm, unit) : null} rollKey={`${kind}-${unit}-${typed}`} onTouch={close} />
        {asking ? null : (
          <>
            <View style={s.slot}>
              {typing ? <W kind="small" cap={1.5} center testID="measure-save-reason">Tap Done to use this number.</W>
                : notice ? <Kept dial={dial} unit={unit} notice={notice} prior={prior} onUndo={onUndo} />
                  : <Say dial={dial} prior={prior} unit={unit} name={name} onType={() => setTyping(true)} />}
            </View>
            <Next dial={dial} unit={unit} today={today} typing={typing} onSave={onSave} onTrend={onTrend} />
            <W kind="small" ink="soft" center cap={1.5} style={{ paddingBottom: measure.space.s12 + bottom }} testID="measure-saving-on">Only you can see your measurements.</W>
          </>
        )}
        {large && !asking ? <View style={s.guide}><Guide place={guide.place} hold={guide.hold} /></View> : null}
      </Reanimated.View>
      {asking ? <MeasureConsent on={savingOn} onChange={onSavingOn} dial={dial} unit={unit} typing={typing} onSave={onSave} /> : null}
    </ScrollView>
  );
}

/** Until today's number is set: what to do, which is also why Save is waiting, and the short way beside it. After that: how the number compares with the last one. */
function Say({ dial, prior, unit, name, onType }: { dial: Dial; prior: SavedEntry | null; unit: LengthUnit; name: string; onType: () => void }) {
  const ready = useDialReady(dial), { large } = useFlowEnv();
  if (ready) return <Compare dial={dial} prior={prior} unit={unit} name={name} />;
  return (
    <View style={s.say}>
      <W kind="small" cap={1.5} testID="measure-save-reason" style={s.sayWords}>{prior ? (large ? `From ${formatDay(prior.day).replace(' ', '\u00a0')}.` : 'Slide to today\u2019s number.') : large ? 'No number yet.' : 'You can save once your number is set.'}</W>
      {prior ? <Button small kind="quiet" label={large ? 'Still the same' : 'Same as last time'} testID="measure-same" accessibilityHint="Uses the last number for today. You can still change it before you save." onPress={() => dial.set(dial.value())} />
        : <Button small kind="quiet" icon="pencil" label="Type it" testID="measure-type-it" onPress={onType} />}
    </View>
  );
}

/** What the number is against the last one, or, for a part with nothing saved, that it is the first. */
function Compare({ dial, prior, unit, name }: { dial: Dial; prior: SavedEntry | null; unit: LengthUnit; name: string }) {
  const value = useDialValue(dial);
  return <W kind="body" ink="cream" cap={1.3} center style={s.compare} testID={prior ? 'measure-compare' : 'measure-prior'}>{prior ? compareWithPrior(value, prior, unit) : `The first number for your ${name.toLowerCase()}`}</W>;
}

/** That it was saved, for as long as the number on the rule is still the one that was saved. */
function Kept({ dial, unit, notice, prior, onUndo }: { dial: Dial; unit: LengthUnit; notice: Saved; prior: SavedEntry | null; onUndo: () => void }) {
  const value = useDialValue(dial), { large } = useFlowEnv();
  if (toCm(value, unit) !== notice.entry.cm && value !== fromCm(notice.entry.cm, unit)) return <Compare dial={dial} prior={prior} unit={unit} name={kindLabel(notice.entry.kind)} />;
  return <View testID="measure-saved"><Changed text={large ? notice.text.slice(notice.text.search(/\d/)) : notice.text} onUndo={onUndo} testID="measure-undo" /></View>;
}

/** Save, always with the number it keeps. Once today's number is saved and unchanged, the same place leads to the trend. */
function Next({ dial, unit, today, typing, onSave, onTrend }: { dial: Dial; unit: LengthUnit; today: SavedEntry | null; typing: boolean; onSave: () => void; onTrend: () => void }) {
  const value = useDialValue(dial), at = useRef(0), done = !!today && fromCm(today.cm, unit) === value;
  if (!done || typing) return <SaveButton dial={dial} unit={unit} disabled={typing} onSave={() => { at.current = Date.now(); onSave(); }} />;
  // A second tap that was meant for Save does not open the trend.
  return <Button label="See your trend" testID="measure-see-trend" onPress={() => { if (Date.now() - at.current > measure.motion.guardMs) onTrend(); }} />;
}

function DeleteQuestion({ entry, unit, onDelete, onKeep }: { entry: SavedEntry; unit: LengthUnit; onDelete: () => void; onKeep: () => void }) {
  return (
    <Over testID="measure-delete" title="Delete this entry?" closeLabel="Keep entry" onClose={onKeep}>
      <W kind="title" ink="ink" accessibilityRole="header">Delete this entry?</W>
      <View style={s.what}>
        <Num kind="number" ink="ink" value={formatValue(fromCm(entry.cm, unit))} unit={unit} />
        <W kind="body" ink="inkSoft" cap={1.4}>{`${kindLabel(entry.kind)}, ${formatDay(entry.day)}`}</W>
      </View>
      <W kind="body" ink="ink" cap={1.4}>It will be removed from your list and from the trend. You can undo this until you leave the page.</W>
      <View style={s.answers}>
        <Button kind="danger" on="sheet" label="Delete entry" testID="measure-delete-confirm" onPress={onDelete} />
        <Button kind="quiet" on="sheet" label="Keep entry" testID="measure-delete-cancel" onPress={onKeep} />
      </View>
    </Over>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: measure.color.mid }, fill: { flex: 1 },
  page: { flexGrow: 1, paddingTop: measure.space.s8 } as ViewStyle,
  controls: { gap: measure.space.s4 }, slot: { minHeight: measure.slot.height, justifyContent: 'center' },
  compare: { fontFamily: tone.font.number }, say: { flexDirection: 'row', alignItems: 'center', gap: measure.space.s12 }, sayWords: { flex: 1, minWidth: 0 }, guide: { paddingBottom: measure.space.s20 },
  what: { gap: measure.space.s2 }, answers: { gap: measure.space.s10, marginTop: measure.space.s8 },
});
