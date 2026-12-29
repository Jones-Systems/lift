// The plan, the way into the first workout, and the workout itself once someone has opened it on purpose.
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../shared/icons';
import { countOf, DAY_NAMES, doseText, holdFirst, loadText, planMoves, planRules, spokenDays, upcoming, weekMinutes, type Edits, type Move, type Part, type SetPlan } from './model';
import { Notice, StopSigns, type StepProps } from './questions';
import { R, S, SIZE } from './tokens';
import { Button, Chip, Heading, Label, Open, PageMark, Settle, SourceLink, Tabs, Txt, UndoLine, useLook } from './ui';

type View3 = 'moves' | 'rules' | 'ahead';
export type PlanProps = StepProps & { view?: View3 };
type Change = { part: Part; text: string; before: Edits };

export function PlanStep({ a, edits, setEdits, view: first = 'moves' }: PlanProps) {
  const [view, setView] = useState<View3>(first), [open, setOpen] = useState<Part | null>(null), [change, setChange] = useState<Change | null>(null), moves = planMoves(a, edits), next = upcoming(a, new Date());
  const edit = (part: Part, text: string, patch: Edits[Part]) => { setChange((c) => ({ part, text, before: c && c.part === part && c.text === text ? c.before : edits })); setEdits({ ...edits, [part]: { ...edits[part], ...patch } }); };
  const undo = () => { if (change) setEdits(change.before); setChange(null); };
  return (
    <>
      <Heading title="Your plan, with its reasons" lead={`${spokenDays(a.days)} · ${a.minutes} minutes · ${countOf(moves.length, 'movement')}`} />
      <Tabs label="Part of the plan" testID="sources-plan" value={view} options={[{ id: 'moves', title: 'Movements' }, { id: 'rules', title: 'Reasons' }, { id: 'ahead', title: 'Next up' }]} onChange={setView} />
      {view === 'moves' ? <View>{moves.map((m) => <MoveRow key={m.part} move={m} open={open === m.part} onToggle={() => setOpen((x) => (x === m.part ? null : m.part))} change={change?.part === m.part ? change : null} onUndo={undo} onEdit={(text, patch) => edit(m.part, text, patch)} />)}</View> : null}
      {view === 'rules' ? <View style={s.rules}>{planRules(a).map((rule, i) => (
        <Settle key={rule.id} order={i}><View style={s.ruleHead}><Txt role="figureSmall">{rule.value}</Txt><Txt tone="soft" style={s.ruleTitle}>{rule.title}</Txt></View><Txt>{rule.why}</Txt>{rule.source ? <SourceLink id={rule.source} testID={`sources-rule-${rule.id}`} /> : <View style={s.own}><Txt role="metaStrong" tone="soft">Our judgment, no study</Txt></View>}</Settle>
      ))}</View> : null}
      {view === 'ahead' ? (
        <View style={s.ahead}>
          {next.map((n, i) => <Settle key={n.label} order={i} style={s.session}><Txt role="heading">{n.label}</Txt><Txt tone="soft">{`Full body · ${a.minutes} minutes · ${i === 0 ? 'learn the movements' : i === 1 ? 'the same, a little steadier' : 'add a rep where it felt easy'}`}</Txt></Settle>)}
          {a.snacks ? <View><Txt role="strong">Between sessions: five minutes, if you like</Txt><SourceLink id="snacks" /></View> : null}
          <View><Txt>If a day does not work out, move it. Missing one did not set people back.</Txt><SourceLink id="habit" /></View>
        </View>
      ) : null}
    </>
  );
}

function MoveRow({ move, open, onToggle, change, onUndo, onEdit }: { move: Move; open: boolean; onToggle: () => void; change: Change | null; onUndo: () => void; onEdit: (text: string, patch: Edits[Part]) => void }) {
  const { palette: c } = useLook();
  const setAt = (i: number, patch: Partial<SetPlan>, text: string) => onEdit(text, { sets: move.sets.map((x, n) => (n === i ? { ...x, ...patch } : x)) });
  return (
    <View style={[s.move, open && { backgroundColor: c.raised }]}>
      <Pressable testID={`sources-move-${move.part}`} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${move.name}. ${doseText(move)}`} onPress={onToggle} style={s.moveHead}>
        <View style={s.fill}><Txt role="heading">{move.name}</Txt><Txt role="metaStrong" tone="accent">{doseText(move)}</Txt>{open ? null : <Txt role="meta" tone="soft">{move.life}</Txt>}</View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size="standard" color={c.soft} />
      </Pressable>
      {change ? <View style={s.moveChange}><UndoLine text={change.text} onUndo={onUndo} testID={`sources-undo-${move.part}`} /></View> : null}
      <Open open={open}>
        <View style={s.moveBody}>
          <View style={s.gap4}><Txt role="metaStrong" tone="soft">Why it is here</Txt><Txt>{move.life} {move.why}</Txt>{move.care ? <Txt>{move.care}</Txt> : null}<SourceLink id={move.source} testID={`sources-why-${move.part}`} /></View>
          <View style={s.gap4}><Txt role="metaStrong" tone="soft">How to do it</Txt>{move.cues.map((cue, i) => <View key={cue} style={s.cue}><Txt role="strong" tone="accent" style={s.cueNumber}>{i + 1}</Txt><Txt style={s.fill}>{cue}</Txt></View>)}{move.note ? <Txt role="meta" tone="soft">{move.note}</Txt> : null}</View>
          <View style={s.gap4}>
            <Txt role="metaStrong" tone="soft">Sets</Txt>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.sets}>
              {move.sets.map((x, i) => (
                <View key={i} style={[s.set, { backgroundColor: c.page }]}>
                  <Txt role="metaStrong" tone="soft">{`Set ${i + 1}`}</Txt>
                  <Stepper label={`reps in set ${i + 1}`} value={`${x.reps}`} unit={move.unit} onLess={() => setAt(i, { reps: Math.max(1, x.reps - 1) }, 'Reps changed.')} onMore={() => setAt(i, { reps: x.reps + 1 }, 'Reps changed.')} testID={`sources-reps-${move.part}-${i}`} />
                  {move.load === 'weight' || move.load === 'machine' ? <Stepper label={`weight in set ${i + 1}`} value={loadText(move, x)} onLess={() => setAt(i, { load: x.load === null || x.load <= 5 ? null : x.load - 5 }, 'Weight changed.')} onMore={() => setAt(i, { load: (x.load ?? 0) + 5 }, 'Weight changed.')} testID={`sources-load-${move.part}-${i}`} /> : <Txt role="meta">{loadText(move, x)}</Txt>}
                </View>
              ))}
            </ScrollView>
            {move.load === 'weight' || move.load === 'machine' ? <Txt role="meta" tone="soft">Light means a weight you could lift about twelve times. The first session finds yours.</Txt> : null}
          </View>
          {move.swaps.length ? <View style={s.gap4}><Txt role="metaStrong" tone="soft">Prefer something else?</Txt><View style={s.swaps}>{move.swaps.map((name) => <Chip key={name} title={name} role="radio" on={false} onPress={() => onEdit(`Changed to ${name.toLowerCase()}.`, { name })} testID={`sources-swap-${move.part}-${name}`} />)}</View><SourceLink id="gjestvang" testID={`sources-enjoy-${move.part}`} /></View> : null}
        </View>
      </Open>
    </View>
  );
}
function Stepper({ label, value, unit, onLess, onMore, testID }: { label: string; value: string; unit?: string; onLess: () => void; onMore: () => void; testID: string }) {
  const { palette: c } = useLook();
  return (
    <View style={s.stepper}>
      <Pressable testID={`${testID}-less`} accessibilityRole="button" accessibilityLabel={`Less ${label}`} onPress={onLess} style={[s.step, { backgroundColor: c.raised }]}><Icon name="minus" size="inline" color={c.ink} /></Pressable>
      <View style={s.stepValue}><Txt role="strong" center>{value}</Txt>{unit ? <Txt role="small" tone="soft" center>{unit}</Txt> : null}</View>
      <Pressable testID={`${testID}-more`} accessibilityRole="button" accessibilityLabel={`More ${label}`} onPress={onMore} style={[s.step, { backgroundColor: c.raised }]}><Icon name="plus" size="inline" color={c.ink} /></Pressable>
    </View>
  );
}

export function BeginStep({ a, set, edits, agreed, setAgreed, cleared, setCleared }: StepProps & { agreed: boolean; setAgreed: (x: boolean) => void; cleared: boolean; setCleared: (x: boolean) => void }) {
  const { palette: c } = useLook(), [signs, setSigns] = useState(false), hold = holdFirst(a), moves = planMoves(a, edits), first = upcoming(a, new Date(), 1)[0];
  return (
    <>
      <Heading title={hold ? 'Your plan is ready to wait' : 'Your first workout is ready'} lead={hold ? 'Check with a clinician first. Everything you chose is kept.' : `Planned for ${first?.label ?? 'your first day'}. Nothing starts until you say so.`} />
      <View style={[s.card, { backgroundColor: c.wash }]}><Txt role="heading">Full body, first session</Txt><Txt tone="soft">{`About ${a.minutes} minutes · ${countOf(moves.length, 'movement')}`}</Txt><Txt style={s.names}>{moves.map((m) => m.name).join(', ')}</Txt></View>
      {hold ? <><Notice text="One of your answers suggests getting advice before you begin. Form cannot assess it." /><Check on={cleared} onPress={() => setCleared(!cleared)} text="A clinician has told me I can start" testID="sources-cleared" /></> : null}
      <Check on={agreed} onPress={() => setAgreed(!agreed)} text="I understand that Form gives general exercise guidance, not medical care" testID="sources-agree" />
      <Pressable testID="sources-begin-signs" accessibilityRole="button" accessibilityState={{ expanded: signs }} onPress={() => setSigns((x) => !x)} style={s.disclose}><Txt role="strong" style={s.fill}>When to stop and get help</Txt><Icon name={signs ? 'chevron-up' : 'chevron-down'} size="standard" color={c.ink} /></Pressable>
      <Open open={signs}><StopSigns /></Open>
      <View style={s.gap8}><Txt role="metaStrong" tone="soft">A reminder on training days</Txt><Tabs label="Reminder" testID="sources-reminder" value={a.reminder} options={[{ id: 'none', title: 'None' }, { id: 'morning', title: 'Morning' }, { id: 'evening', title: 'Evening' }]} onChange={(reminder) => set({ reminder })} /></View>
    </>
  );
}
function Check({ on, onPress, text, testID }: { on: boolean; onPress: () => void; text: string; testID: string }) {
  const { palette: c } = useLook();
  return <Pressable testID={testID} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={text} onPress={onPress} style={s.check}><View style={[s.box, { borderColor: on ? c.mark : c.ring, backgroundColor: on ? c.mark : 'transparent' }]}>{on ? <Icon name="check" size="inline" color={c.page} /> : null}</View><Txt style={s.fill}>{text}</Txt></Pressable>;
}

/** Names the workout and lists what is in it. The only way into the first workout. */
export function ConfirmStart({ a, edits, onStart, onClose, bottom }: Pick<StepProps, 'a' | 'edits'> & { onStart: () => void; onClose: () => void; bottom: number }) {
  const { palette: c } = useLook(), moves = planMoves(a, edits);
  return (
    <View style={[s.confirm, { backgroundColor: c.page, paddingBottom: bottom + S.s20 }]} accessibilityViewIsModal testID="sources-confirm">
      <Txt role="title" accessibilityRole="header">Open the first workout?</Txt>
      <Txt tone="soft">{`Full body, about ${a.minutes} minutes. The clock waits until you press start.`}</Txt>
      <ScrollView style={s.confirmList}>{moves.map((m) => <View key={m.part} style={s.confirmRow}><Txt role="strong" style={s.fill}>{m.name}</Txt><Txt role="meta" tone="soft">{countOf(m.sets.length, 'set')}</Txt></View>)}</ScrollView>
      <Button label="Open workout" icon="arrow-right" onPress={onStart} testID="sources-confirm-start" />
      <Button label="Not now" kind="plain" onPress={onClose} testID="sources-confirm-close" />
    </View>
  );
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
export function Workout({ a, edits, onClose, top, bottom }: Pick<StepProps, 'a' | 'edits'> & { onClose: () => void; top: number; bottom: number }) {
  const { palette: c } = useLook(), moves = planMoves(a, edits), [index, setIndex] = useState(0), [done, setDone] = useState<Record<string, number>>({}), [running, setRunning] = useState(false), [seconds, setSeconds] = useState(0), [last, setLast] = useState<Part | null>(null);
  const move = moves[index], logged = done[move.part] ?? 0, total = moves.reduce((n, m) => n + m.sets.length, 0), sum = moves.reduce((n, m) => n + (done[m.part] ?? 0), 0), finished = sum === total, timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => { if (!running || finished) return undefined; timer.current = setInterval(() => setSeconds((x) => x + 1), 1000); return () => { if (timer.current) clearInterval(timer.current); }; }, [running, finished]);
  const log = () => { setDone((d) => ({ ...d, [move.part]: logged + 1 })); setLast(move.part); };
  const undo = () => { if (last) setDone((d) => ({ ...d, [last]: Math.max(0, (d[last] ?? 0) - 1) })); setLast(null); };
  return (
    <View style={[s.workout, { paddingTop: top, paddingBottom: bottom + S.s16 }]} testID="sources-workout">
      <View style={s.workoutBar}>
        <Pressable testID="sources-workout-close" accessibilityRole="button" accessibilityLabel="Close workout" onPress={onClose} style={s.icon}><Icon name="x" size="standard" color={c.ink} /></Pressable>
        <Txt role="heading" accessibilityLabel={`Time ${clock(seconds)}`}>{clock(seconds)}</Txt>
        {running && !finished ? <Pressable testID="sources-workout-pause" accessibilityRole="button" accessibilityLabel="Pause" onPress={() => setRunning(false)} style={s.icon}><Icon name="pause" size="standard" color={c.ink} /></Pressable> : <View style={s.icon} />}
      </View>
      <View style={s.track}>{moves.map((m, i) => (
        <Pressable key={m.part} testID={`sources-track-${m.part}`} accessibilityRole="button" accessibilityLabel={`${m.name}, ${done[m.part] ?? 0} of ${m.sets.length} sets`} onPress={() => setIndex(i)} style={s.trackPart}>
          <View style={[s.trackMark, { backgroundColor: i === index ? c.mark : (done[m.part] ?? 0) >= m.sets.length ? c.mark : c.ghost, height: i === index ? S.s12 : S.s6 }]} />
          <View style={s.trackSets}>{m.sets.map((_, n) => <View key={n} style={[s.trackSet, { backgroundColor: n < (done[m.part] ?? 0) ? c.mark : c.ghost }]} />)}</View>
        </Pressable>
      ))}</View>
      <ScrollView style={s.fill} contentContainerStyle={s.workoutBody} showsVerticalScrollIndicator={false}>
        {finished ? (
          <View style={s.gap8}><Txt role="hero" accessibilityRole="header">First workout done</Txt><Txt role="lead" tone="soft">{`${countOf(total, 'set')} across ${countOf(moves.length, 'movement')}, in ${clock(seconds)}. A day or two of mild soreness is common.`}</Txt><SourceLink id="niemeijer" /></View>
        ) : (
          <View key={move.part} style={s.gap8}>
            <Settle><Txt role="title" accessibilityRole="header">{move.name}</Txt></Settle>
            {move.cues.map((cue, i) => <Settle key={cue} order={i + 1} style={s.cue}><Txt role="strong" tone="mark" style={s.cueNumber}>{i + 1}</Txt><Txt style={s.fill}>{cue}</Txt></Settle>)}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.sets}>{move.sets.map((x, i) => (
              <View key={i} style={[s.set, { backgroundColor: i < logged ? c.pick : c.raised, borderColor: i === logged ? c.mark : 'transparent', borderWidth: SIZE.stroke }]}>
                <Label role="metaStrong" color={i < logged ? c.onPick : c.soft}>{i < logged ? 'Done' : `Set ${i + 1}`}</Label><Label role="figureSmall" color={i < logged ? c.onPick : c.ink}>{`${x.reps}`}</Label><Label role="meta" color={i < logged ? c.onPickSoft : c.soft}>{`${move.unit} · ${loadText(move, x)}`}</Label>
              </View>
            ))}</ScrollView>
            {last ? <UndoLine text="Set logged." onUndo={undo} testID="sources-workout-undo" /> : <Txt role="meta" tone="soft">Finish each set feeling you could do one or two more.</Txt>}
            <SourceLink id="refalo" />
          </View>
        )}
      </ScrollView>
      {finished ? <Button label="Back to my plan" onPress={onClose} testID="sources-workout-done" />
        : !running ? <Button label={seconds ? 'Continue' : 'Start the clock'} icon="play" onPress={() => setRunning(true)} testID="sources-workout-start" />
          : logged < move.sets.length ? <Button label={`Log set ${logged + 1}`} icon="check" onPress={log} testID="sources-workout-log" />
            : <Button label={`Next: ${moves[moves.findIndex((m) => (done[m.part] ?? 0) < m.sets.length)]?.name ?? ''}`} icon="arrow-right" onPress={() => { setLast(null); setIndex(moves.findIndex((m) => (done[m.part] ?? 0) < m.sets.length)); }} testID="sources-workout-next" />}
    </View>
  );
}
export { DAY_NAMES, PageMark, weekMinutes };

const s = StyleSheet.create({
  fill: { flex: 1 }, gap4: { gap: S.s4 }, gap8: { gap: S.s8 },
  rules: { gap: S.s20 }, ruleHead: { flexDirection: 'row', alignItems: 'baseline', gap: S.s8, flexWrap: 'wrap' }, ruleTitle: { flexShrink: 1 }, own: { minHeight: SIZE.target, justifyContent: 'center' },
  ahead: { gap: S.s20 }, session: { gap: S.s2 },
  move: { marginHorizontal: -S.s16, paddingHorizontal: S.s16, borderRadius: R.block }, moveHead: { minHeight: SIZE.day, paddingVertical: S.s10, flexDirection: 'row', alignItems: 'center', gap: S.s12 }, moveChange: { paddingBottom: S.s8 }, moveBody: { gap: S.s20, paddingTop: S.s8, paddingBottom: S.s12 },
  cue: { flexDirection: 'row', gap: S.s12 }, cueNumber: { width: S.s16 }, sets: { gap: S.s8 }, set: { width: SIZE.setCard, borderRadius: R.field, padding: S.s12, gap: S.s8 }, stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, step: { width: SIZE.target, height: SIZE.target, borderRadius: R.full, alignItems: 'center', justifyContent: 'center' }, stepValue: { flex: 1 },
  swaps: { flexDirection: 'row', flexWrap: 'wrap', gap: S.s8 }, card: { borderRadius: R.block, padding: S.s20, gap: S.s4 }, names: { marginTop: S.s8 }, check: { minHeight: SIZE.target, flexDirection: 'row', alignItems: 'center', gap: S.s14 }, box: { width: S.s28, height: S.s28, borderRadius: S.s8, borderWidth: SIZE.stroke, alignItems: 'center', justifyContent: 'center' },
  disclose: { minHeight: SIZE.target, flexDirection: 'row', alignItems: 'center' },
  confirm: { borderTopLeftRadius: R.sheet, borderTopRightRadius: R.sheet, paddingHorizontal: S.s24, paddingTop: S.s28, gap: S.s10 }, confirmList: { flexGrow: 0, flexShrink: 1 }, confirmRow: { minHeight: S.s40, flexDirection: 'row', alignItems: 'center', gap: S.s12 },
  workout: { flex: 1, paddingHorizontal: S.s24 }, workoutBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: -S.s12 }, icon: { width: SIZE.target, height: SIZE.target, alignItems: 'center', justifyContent: 'center' },
  track: { flexDirection: 'row', gap: S.s6, paddingBottom: S.s8 }, trackPart: { flex: 1, minHeight: SIZE.target, justifyContent: 'center', gap: S.s6 }, trackMark: { borderRadius: R.full }, trackSets: { flexDirection: 'row', gap: S.s4 }, trackSet: { flex: 1, height: S.s4, borderRadius: R.full }, workoutBody: { paddingVertical: S.s12 },
});
