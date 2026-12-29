// One workout, from the first set to the entry in the history. The moving figure, the name and one cue stay in view while
// a set is logged. Nothing moves on by itself: a rest that is over waits.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../shared/icons';
import { FIGURE_CREDIT } from './body';
import { FEELS, figureOf, FIXED_PLAN, variant, type Feel, type PlanItem, type StartId, type VariantId } from './model';
import { eachSide, needOf, sideOf, unitOf } from './plan-logic';
import { LateFigure, useArrived } from './plan-figure';
import { Roll } from './plan-parts';
import { P, TIME, W } from './plan-tokens';
import { size as Z, space as S } from './tokens';
import { Button, Changed, Choices, IconButton, Info, T, Title, useUi } from './ui';
import { Finish, History } from './workout-finish';
import { Help } from './workout-help';
import { BreathingLight, useBreath } from './workout-light';
import { answerSet, begin, beside, clock, doneSets, lighter, loadWords, nextOpen, openIn, restore, sampleWork, setAt, setWords, summarize, swapFrom, type Change, type Spot, type WorkoutSummary } from './workout-logic';
import { Marks } from './workout-marks';
import { LookSwitch, SetNumber, weightUnit } from './workout-parts';
import { K } from './workout-tokens';

export type { DoneItem, DoneSet, NextTime, WorkoutSummary } from './workout-logic';
type Phase = 'set' | 'feel' | 'rest' | 'finish' | 'history' | /** Stopped because they felt unwell. */ 'stopped';

type Props = {
  items: readonly PlanItem[]; name: string; onLeave: () => void; /** Called once, as soon as a workout with at least one set is over. */ onFinished: (summary: WorkoutSummary) => void; initial?: string;
  /** Which versions the person has the equipment for. */ fits?: (id: VariantId) => boolean; /** Where the person starts, for the weights of a swap. Without it a swap starts at its lightest. */ start?: StartId | null; /** Workouts done before, the newest first. With `initial` "history" it opens there. */ past?: readonly WorkoutSummary[];
};
export function WorkoutScreen(props: Props) {
  if (props.initial === 'history' && props.past?.length) return <Over head={<><IconButton icon="arrow-left" label="Back to the plan" onPress={props.onLeave} testID="why-history-back" /><T role="strong">Your history</T></>} button={<Button label="Back to the plan" onPress={props.onLeave} testID="why-workout-done" style={s.fill} />}><History entries={props.past} /></Over>;
  return props.items.length ? <Session {...props} /> : <Nothing onLeave={props.onLeave} />;
}
/** Everything was left out of the plan, so there is no workout to open. */
function Nothing({ onLeave }: { onLeave: () => void }) { useEffect(() => { onLeave(); }, []); return null; }
/** A screen after the workout: a head with the look switch, what it shows, and one button. */
function Over({ head, button, children }: { head?: ReactNode; button: ReactNode; children: ReactNode }) {
  const insets = useSafeAreaInsets(), { height } = useWindowDimensions();
  return (
    <View style={[s.fill, { paddingTop: insets.top }]} testID="why-workout">
      <View style={s.head}>{head}<View style={s.fill} /><LookSwitch /></View>
      {children}
      <View style={[s.foot, s.lone, { paddingBottom: Math.max(insets.bottom, height < 700 ? S.m : S.l) }]}>{button}</View>
    </View>
  );
}

function Session({ items, name, onLeave, onFinished, initial, fits, start = null, past = [] }: Props) {
  const { scale, c, calm, stacked, openSheet, closeSheet } = useUi(), insets = useSafeAreaInsets(), { height } = useWindowDimensions(), short = height < 700;
  const [opened] = useState(() => (initial === 'rest' ? { ...sampleWork(items, 'rest'), phase: 'rest' as Phase } : initial === 'finish' || initial === 'history' ? { ...sampleWork(items, 'all'), phase: initial as Phase } : { work: begin(items), change: null, seconds: 0, phase: 'set' as Phase }));
  const [work, setWork] = useState(opened.work), [phase, setPhase] = useState<Phase>(opened.phase), [at, setSpot] = useState<Spot>({ i: 0, s: 0 }), [change, setChange] = useState<Change | null>(opened.change);
  const [seconds, setSeconds] = useState(opened.seconds), [left, setLeft] = useState<number>(TIME.rest), [paused, setPaused] = useState(false), [summary, setSummary] = useState<WorkoutSummary | null>(() => (opened.phase === 'finish' || opened.phase === 'history' ? summarize(name, opened.work, opened.seconds) : null));

  const running = !paused && (phase === 'set' || phase === 'feel' || phase === 'rest');
  useEffect(() => { if (!running) return undefined; const id = setInterval(() => { setSeconds((n) => n + 1); if (phase === 'rest') setLeft((n) => Math.max(0, n - 1)); }, 1000); return () => clearInterval(id); }, [running, phase]);
  const arrived = useArrived(), resting = phase === 'rest', over = resting && left === 0, inward = useBreath(resting && !paused && !over);

  const next = nextOpen(work, at), shown: Spot = resting && next ? next : at, item = work[shown.i], set = item.sets[shown.s], v = variant(set.variant), figure = figureOf(set.variant), unit = unitOf(set.variant), cue = v.cues[shown.s % v.cues.length];
  // The plan hears about it once, the moment it is over, however the person leaves after that.
  const told = useRef(false), conclude = (sum: WorkoutSummary) => { setSummary(sum); if (told.current || !sum.sets) return; told.current = true; onFinished(sum); };
  useEffect(() => { if (summary) conclude(summary); }, []);
  const [seen, setSeen] = useState(opened.phase === 'history');
  const finish = (from: typeof work) => { conclude(summarize(name, from, seconds)); setPhase('finish'); };
  const goTo = (spot: Spot) => { setSpot(spot); setPhase('set'); setChange((x) => (x?.item?.i === spot.i ? x : null)); };
  const log = () => { setWork(setAt(work, at, { done: true })); setChange(null); setPhase('feel'); };
  const after = (from: typeof work) => { if (nextOpen(from, at)) { setLeft(TIME.rest); setPhase('rest'); } else finish(from); };
  const feel = (f: Feel) => { const answer = answerSet(work, at, f), follow = item.sets[at.s + 1]; setWork(answer.work); setChange(change?.item && follow && follow.variant !== set.variant ? change : answer.change); after(answer.work); };
  const undoChange = () => { if (!change) return; if (change.item) setWork(restore(work, change.item)); else if (change.at && change.before) setWork(setAt(work, change.at, change.before)); else { setWork(setAt(work, at, { feel: null })); setPhase('feel'); } setChange(change.prior ?? null); };
  const back = () => { if (phase === 'feel') { setWork(setAt(work, at, { done: false, feel: null })); setPhase('set'); } else if (resting) { setPhase('set'); setChange(null); } else { const to = beside(work, at, -1); if (to) goTo(to); } };
  const forward = () => { if (phase === 'feel') { after(work); return; } if (resting && next) { goTo(next); return; } const to = beside(work, at, 1); if (to) goTo(to); };

  // Each step starts at its top, wherever the last one was scrolled to.
  const scroll = useRef<ScrollView | null>(null);
  useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: false }); }, [phase, at.i, at.s]);
  const alive = useRef(true); useEffect(() => () => { alive.current = false; }, []);
  const help = () => {
    setPaused(true);
    openSheet({ title: 'Paused', testID: 'why-help', body: (
      <Help item={work[shown.i]} done={doneSets(work)} fits={fits ?? ((id) => needOf(id) === null || items.some((x) => needOf(x.variant) === needOf(id)))} onClose={closeSheet} onGone={() => { if (alive.current) setPaused(false); }}
        onSwap={(id) => { const to = swapFrom(work, shown.i, id, start); setWork(to.work); setChange({ ...to.change, prior: change }); closeSheet(); }} onLighter={() => { const to = lighter(work, shown); setWork(to.work); setChange({ ...to.change, prior: change }); closeSheet(); }}
        onStop={() => { closeSheet(); if (doneSets(work)) conclude(summarize(name, work, seconds, true)); setPhase('stopped'); }} onFinish={() => { closeSheet(); finish(work); }} onLeave={() => { closeSheet(); onLeave(); }} />) });
  };
  const pad = { paddingTop: insets.top }, foot = { paddingBottom: Math.max(insets.bottom, short ? S.m : S.l) };

  if (phase === 'stopped') {
    return (
      <Over button={<Button label="Back to the plan" onPress={onLeave} testID="why-stopped-done" style={s.fill} />}>
        <View style={[s.fill, s.quiet]} testID="why-stopped"><Title>Stopped for today</Title><T>Sit down and take your time. If it doesn’t pass, call a clinician.</T><T role="strong">For chest pain or pressure, fainting, severe breathlessness or sudden weakness, call your local emergency number (911 in the US).</T>{doneSets(work) ? <T tone="soft">What you did is kept.</T> : null}</View>
      </Over>
    );
  }
  if (phase === 'finish' && summary) return <Over button={<Button label="See it in your history" onPress={() => { setSeen(true); setPhase('history'); }} testID="why-see-history" style={s.fill} />}><Finish summary={summary} seen={seen} first={!past.some((x) => x !== summary)} /></Over>;
  if (phase === 'history' && summary) return <Over head={<><IconButton icon="arrow-left" label="Back" onPress={() => setPhase('finish')} testID="why-history-back" /><T role="strong">Your history</T></>} button={<Button label="Back to the plan" onPress={onLeave} testID="why-workout-done" style={s.fill} />}><History entries={[summary, ...past.filter((x) => x !== summary)]} /></Over>;

  const isTime = unit === 'seconds', count = item.sets.length, where = `${count > 1 ? `Set ${shown.s + 1} of ${count}` : 'One set'}${eachSide(set.variant) ? `,${eachSide(set.variant)}` : ''}`, prior = change?.at && change.before ? change.before : null;
  const was = prior ? (prior.load !== set.load ? `was ${prior.load} lb` : prior.reps !== set.reps ? `was ${prior.reps}` : null) : null;
  const weight = weightUnit(set.variant), swapped = change?.item?.i === shown.i ? change : null, state = set.done ? `${where}, done. You can still correct it.` : `${where}${stacked || short || isTime || eachSide(set.variant) || item.sets.some((x) => x.done) ? '' : ', slow and easy'}`;
  return (
    <View style={[s.fill, pad]} testID="why-workout">
      <BreathingLight on={resting} inward={inward} full={over} />
      <View style={s.head}>
        <Pressable accessibilityRole="button" accessibilityLabel="Pause and help" onPress={help} testID="why-pause" style={({ pressed }) => [s.pause, pressed && s.pressed]}><Icon name="pause" size="standard" color={c.onField} /><T role="strong">Pause</T></Pressable>
        <View style={s.fill} />
        <T role="strong" tone="soft" accessibilityLabel={`${minutesSpoken(seconds)} so far`} style={s.clock}>{clock(seconds)}</T>
        <LookSwitch />
      </View>
      <Marks work={work} at={shown} onGo={(i) => goTo({ i, s: openIn(work[i]) })} />
      <ScrollView ref={scroll} style={s.fill} contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} testID="why-workout-scroll">
      <View pointerEvents="box-none" style={[s.words, s.over, short && s.wordsShort]}>
        {resting ? (
          <View style={s.restLine}>
            <T role="figure" style={s.timer} testID="why-rest-clock">{clock(left)}</T>
            <T role="heading" tone="light" style={s.fill} accessibilityLiveRegion="polite">{over ? 'Ready when you are' : calm ? 'Breathe slowly' : inward ? 'Breathe in' : 'Breathe out'}</T>
          </View>
        ) : (
          <>
            <View pointerEvents="box-none" style={s.nameLine}><Title style={s.shrink}>{v.name.split(',')[0]}</Title><Info title={v.name} testID="why-cues"><T>{`It trains ${v.trains.toLowerCase()}.`}</T>{v.cues.map((x) => <T key={x} role="strong">{`${x}.`}</T>)}{sideOf(set.variant) ? <T>{`Do every ${unit === 'seconds' ? 'second' : 'rep'} on one ${sideOf(set.variant)}, then change.`}</T> : null}{figure ? <T role="small" tone="soft">{`Drag the figure to see another side. ${FIGURE_CREDIT}`}</T> : null}</Info></View>
            <View pointerEvents="none"><T tone="light">{`${cue}.`}</T></View>
          </>
        )}
      </View>
      <View style={[s.stage, { minHeight: height * (stacked ? W.stageLarge : short ? W.stage - 0.04 : W.stage) }]}>
        {figure ? <View style={[s.figure, short && s.figureShort, stacked && s.figureStacked]} pointerEvents="box-none"><LateFigure live={arrived} move={figure} mode={paused ? 'still' : 'play'} calm={calm} label={`A person doing the ${v.name.toLowerCase()}`} testID="why-workout-figure" /></View>
          : <View style={s.noFigure}>{v.cues.map((x) => <T key={x} role="title" tone={x === cue ? 'light' : 'soft'}>{x}</T>)}<T role="small" tone="soft">No moving figure for this one yet.</T></View>}
      </View>
      <View pointerEvents="box-none" style={[s.panel, s.over, { minHeight: P.panel }]}>
        {phase === 'feel' ? (
          <>
            <View><T role="heading">How did that feel?</T><T tone="soft">{`Set ${at.s + 1}: ${setWords(set.variant, set)}.`}</T></View>
            {swapped ? <Changed text={swapped.say} onUndo={undoChange} /> : null}
            <Choices label="How did that feel?" testID="why-feel" options={FEELS} selected={set.feel ? [set.feel] : []} onPick={feel} fill={!stacked} />
          </>
        ) : resting ? (
          <>
            <View>
              <T role="small" tone="soft">{`Next, ${where.toLowerCase()}`}</T>
              <T role="heading">{v.name}</T>
              <View style={s.dose}>{scale > 1.3 ? <T role="strong" tone="light" style={s.shrink}>{`${set.reps} ${unit}, ${loadWords(set.variant, set.load)}`}</T> : <Roll value={set.reps * 1000 + (set.load ?? 0)} text={`${set.reps} ${unit}, ${loadWords(set.variant, set.load)}`} role="strong" tone="light" />}{was ? <T role="small" tone="soft">{was}</T> : null}</View>
            </View>
            {change ? <Changed text={change.say} onUndo={undoChange} /> : <T role="small" tone="soft">{`Remember: ${v.cues[0].replace(/^./, (x) => x.toLowerCase())}.`}</T>}
            {change?.at ? <T role="small" tone="soft" testID="why-rest-fixed">{`A fixed plan: ${FIXED_PLAN.sets} × ${FIXED_PLAN.reps} again, whatever you said.`}</T> : null}
          </>
        ) : (
          <>
            {swapped ? <Changed text={swapped.say} onUndo={undoChange} /> : null}
            {swapped && short ? null : <T role="strong" tone="soft">{state}</T>}
            <View style={[s.steppers, stacked && s.wrap, short && s.lifted]}>
              <SetNumber tight={short} value={set.reps} step={isTime ? 5 : 1} min={isTime ? 5 : 1} max={isTime ? 90 : 40} unit={unit} label={unit} onChange={(reps) => setWork(setAt(work, at, { reps }))} testID="why-reps" />
              {set.load ? <SetNumber tight={short} value={set.load} step={5} min={5} max={400} unit={weight.short} say={weight.full} label="weight" onChange={(load) => setWork(setAt(work, at, { load }))} testID="why-load" /> : <View style={s.body}><T role="heading" tone="soft">{set.load === null ? 'band' : 'bodyweight'}</T></View>}
            </View>
          </>
        )}
      </View>
      </ScrollView>
      <View style={[s.foot, foot]}>
        <IconButton icon="chevron-left" label="Back" disabled={phase === 'set' && !beside(work, at, -1)} onPress={back} testID="why-workout-back" />
        {phase === 'feel' ? <Button kind="second" label={stacked ? 'Skip' : 'Skip this question'} onPress={() => after(work)} testID="why-feel-skip" style={s.fill} />
          : resting ? <><Button kind="second" label={scale > 1.3 ? `+${TIME.restStep}` : `+${TIME.restStep} sec`} say={`${TIME.restStep} seconds more rest`} onPress={() => setLeft((n) => n + TIME.restStep)} testID="why-rest-more" style={s.more} /><Button label={over ? 'Start the set' : 'Skip rest'} onPress={forward} testID="why-rest-skip" style={s.fill} /></>
            : set.done ? <Button label={next ? 'Go on' : 'Finish'} onPress={() => (next ? goTo(next) : finish(work))} testID="why-go-on" style={s.fill} /> : <Button label="Log set" onPress={log} testID="why-log" style={s.fill} />}
        {resting && stacked ? null : <IconButton icon="chevron-right" label="Forward" disabled={phase === 'set' && !beside(work, at, 1)} onPress={forward} testID="why-workout-forward" />}
      </View>
    </View>
  );
}
const minutesSpoken = (n: number): string => `${Math.floor(n / 60)} minutes ${n % 60} seconds`;

const s = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexShrink: 1 }, head: { minHeight: Z.header, flexDirection: 'row', alignItems: 'center', paddingHorizontal: S.s }, pause: { minHeight: Z.target, flexDirection: 'row', alignItems: 'center', gap: S.s, paddingHorizontal: S.m }, pressed: { opacity: P.dim }, clock: { fontVariant: ['tabular-nums'] }, quiet: { paddingHorizontal: Z.gutter, paddingTop: S.xl, gap: S.l },
  scroll: { flexGrow: 1 }, /** The figure uses the air around these, so they lie over it and stay reachable. */ over: { zIndex: 1 }, words: { paddingHorizontal: Z.gutter, paddingTop: S.s, minHeight: P.words, gap: S.hair }, wordsShort: { paddingTop: 0 }, nameLine: { flexDirection: 'row', alignItems: 'center', gap: S.m }, restLine: { flexDirection: 'row', alignItems: 'center', gap: S.l }, timer: { minWidth: K.clock, fontVariant: ['tabular-nums'] },
  stage: { flex: 1 }, figure: { flex: 1, marginTop: -W.stageUp, marginBottom: -W.stageDown }, /** The feet stand above the numbers, not behind them. */ figureShort: { marginTop: -S.s, marginBottom: 0 }, figureStacked: { marginTop: 0, marginBottom: 0 }, noFigure: { flex: 1, justifyContent: 'center', gap: S.m, paddingHorizontal: Z.gutter },
  panel: { paddingHorizontal: Z.gutter, gap: S.s, justifyContent: 'flex-end' }, wrap: { flexWrap: 'wrap' }, lifted: { paddingBottom: S.s }, steppers: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: -S.m }, body: { flex: 1, alignItems: 'center' }, dose: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: S.s },
  foot: { flexDirection: 'row', alignItems: 'center', gap: S.xs, paddingHorizontal: S.s, paddingTop: S.m }, more: { paddingHorizontal: S.m }, lone: { paddingHorizontal: Z.gutter },
});
