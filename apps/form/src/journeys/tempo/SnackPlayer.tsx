import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, BackHandler, ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptic } from '../../features/shared/motion';
import { useReduceMotion } from '../../features/shared/motionProvider';
import type { Movement } from '../athlete/contract';
import { kgFromDisplay } from '../../features/training/model';
import { clockText } from '../dates';
import type { Journey } from '../model';
import { count } from '../progress/records';
import { useCuePlayer } from '../shared/speech';
import { shownLoad } from './load';
import { displayNumber } from '../wheel/model';
import { Credit } from './Credit';
import { Figure } from './Figure';
import { OnPaper } from './Ground';
import { Icon } from './Icon';
import { Arrive, Squeeze } from './motion';
import { Fields, Steps, stepLoad } from './Movement';
import { useScreenName } from './report';
import { Sheet } from './Sheet';
import { k, snackShape } from './snack.tokens';
import { eachSide, needsWeight, pace, snackMove, whole, type SnackPlan } from './SnackModel';
import { chosen, Land, Quiet } from './SnackParts';
import { hasWork, isBrief, leftOf, loadOf, markAt, minutesOfRun, openAfter, orderOf, repsNow, useSnackRun, type Mode, type Run, type SnackAct } from './SnackRun';
import { loadText, useExtras } from './store';
import { color, mist, s } from './tokens';
import { Action, CircleButton, T, useLayout } from './ui';

// The figure is heavy to draw again, and the clock beats every second.
const Person = React.memo(function Person({ movement, name, playing }: { movement: Movement; name: string; playing: boolean }) {
  return <Figure movement={movement} name={name} playing={playing} style={k.figure} />;
});

/** Follow the time, or count reps. The place in the snack is kept either way. */
function Modes({ mode, choose, tight }: { mode: Mode; choose(mode: Mode): void; /** Shares the top line, on small phones and with larger text. */ tight: boolean }) {
  return <View style={[k.modes, tight && k.modesTight]} accessibilityRole="radiogroup" accessibilityLabel="How to follow this snack">
    {([['time', 'Follow the time', 'Time'], ['count', 'Count reps', 'Reps']] as const).map(([id, label, brief]) => <Squeeze key={id} accessibilityRole="button" accessibilityLabel={label}
      {...chosen(mode === id)} onPress={() => choose(id)} style={[k.mode, mode === id && k.modeOn]}>
      <T kind="small" style={[s.centered, mode !== id && s.soft]}>{tight ? brief : label}</T>
    </Squeeze>)}
  </View>;
}

/** One stretch for each turn of the snack. The one being done fills with its own time. */
function RailPart({ run, index, still }: { run: Run; index: number; still: boolean }) {
  const quiet = useReduceMotion();
  const spot = orderOf(run)[index], now = orderOf(run).findIndex(item => item.at === run.spot.at && item.n === run.spot.n);
  const live = index === now && run.phase === 'work';
  const whole = !!markAt(run, spot);
  const share = live ? 1 - run.left / (pace.work * 1000) : whole ? 1 : 0;
  const at = useSharedValue(share);
  const { left } = run, fresh = left >= pace.work * 1000;
  useEffect(() => {
    cancelAnimation(at);
    if (quiet || !live) { at.value = share; return; }
    if (still) { at.value = withTiming(share, { duration: 160 }); return; }
    at.value = share;
    at.value = withTiming(1, { duration: left, easing: Easing.linear });
    // Only a new turn or a pause sets the pace again; the seconds in between are one smooth fill.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, fresh, live, quiet, still, whole, quiet ? share : 0]);
  const wide = useAnimatedStyle(() => ({ width: `${Math.max(0, Math.min(1, at.value)) * 100}%` }));
  return <View style={k.railPart}><Animated.View style={[k.railFill, wide]} /></View>;
}

function Weight({ j, kg, basis, change }: { j: Journey; kg: number; basis: string; change(kg: number): void }) {
  const { unit } = j.data.prefs, shown = shownLoad(kg, unit);
  const key = (by: -1 | 1) => <Squeeze accessibilityRole="button" accessibilityLabel={by < 0 ? 'Lighter' : 'Heavier'} style={k.weightKey}
    onPress={() => { haptic('selection'); change(kgFromDisplay(stepLoad(shown, by, unit), unit)); }}><Icon name={by < 0 ? 'minus' : 'plus'} size={22} tint={mist.ink} /></Squeeze>;
  return <View style={k.weight}>
    {key(-1)}
    <T kind="label" accessibilityLiveRegion="polite" style={k.weightText}>{displayNumber(shown)} {unit}<T kind="detail" style={s.soft}>{basis}</T></T>
    {key(1)}
  </View>;
}

function Keys({ act, previous, next, children, short, light }: { act: SnackAct; previous: string; next: string; children: React.ReactNode; short: boolean; light?: boolean }) {
  return <View style={[k.keys, short && k.keysShort]}>
    <Squeeze accessibilityRole="button" accessibilityLabel={previous} onPress={() => act({ type: 'back' })} style={[k.key, light && k.keyLight]}><Icon name="back" size={24} tint={light ? color.action : mist.ink} /></Squeeze>
    <View style={k.main}>{children}</View>
    <Squeeze accessibilityRole="button" accessibilityLabel={next} onPress={() => act({ type: 'next' })} style={[k.key, light && k.keyLight]}><Icon name="next" size={24} tint={light ? color.action : mist.ink} /></Squeeze>
  </View>;
}

function TimeFoot({ run, act, names, still, short, finish }: { run: Run; act: SnackAct; names: string[]; still: boolean; short: boolean; finish(): void }) {
  const { phase, spot, left, paused, note } = run;
  const seconds = Math.max(0, Math.ceil(left / 1000)), changing = phase === 'change', over = phase === 'over';
  const after = openAfter(run), order = orderOf(run);
  const before = order[order.findIndex(item => item.at === spot.at && item.n === spot.n) - 1];
  const rail = <View style={k.rail} accessible accessibilityRole="progressbar" accessibilityLabel="Snack progress" accessibilityValue={{ min: 0, max: order.length, now: run.marks.length }}>
    {order.map((item, i) => <RailPart key={item.at + '/' + item.n} run={run} index={i} still={still} />)}
  </View>;
  if (over) return <View>
    <View style={k.over} accessibilityLiveRegion="polite">
      <T kind="title">Every set is done</T>
      <T style={s.soft}>Finish here, or count reps to change a set.</T>
    </View>
    {rail}
    <View style={[k.keys, short && k.keysShort]}><View style={k.main}><Action testID="primary" label="Finish" icon="check" onPress={finish} /></View></View>
  </View>;
  return <View>
    <View style={k.clock}>
      <View accessible accessibilityRole="timer" accessibilityLabel={`${seconds} seconds ${changing ? 'to get ready' : 'left'}`}>
        <T kind="giant" style={[s.tabular, changing && s.accent]}>{clockText(seconds)}</T>
      </View>
      {note ? <View style={[k.clockNote, k.clockUndo]} accessibilityLiveRegion="polite">
        <T kind="small" style={[k.right, k.clockUndoText]}>{whole(note.text)}</T>
        <Quiet label="Undo" icon="replay" onPress={() => act({ type: 'undo' })} />
      </View> : <View style={k.clockNote}>
        {changing && before && markAt(run, before) ? <>
          <Land style={s.inline}><Icon name="check" size={16} tint={mist.accent} /><T kind="small" style={s.accent}>Done</T></Land>
          <T kind="label" numberOfLines={2} style={k.right}>{whole(names[before.at])}</T>
        </> : <>
          <T kind="small" style={s.soft}>{after ? 'Then' : 'Last one'}</T>
          <T kind="label" numberOfLines={2} style={k.right}>{after ? whole(names[after.at]) : 'Nearly there'}</T>
        </>}
      </View>}
    </View>
    {rail}
    <Keys act={act} short={short} previous={before ? `Back to ${names[before.at]}` : `Start ${names[spot.at]} again`}
      next={!after ? 'Finish' : changing ? `Skip ${names[spot.at]}` : `Skip to ${names[after.at]}`}>
      {changing && !paused ? <Action testID="primary" label="Start now" icon="play" onPress={() => act({ type: 'start' })} />
        : <Action testID="primary" label={paused ? 'Resume' : 'Pause'} icon={paused ? 'play' : 'pause'} onPress={() => act({ type: paused ? 'resume' : 'pause' })} />}
    </Keys>
  </View>;
}

/** The sets of one movement, side by side. Tap one to log it, change it or take it out. */
function SetRow({ j, run, act }: { j: Journey; run: Run; act: SnackAct }) {
  const { spot, targets, marks } = run, { unit } = j.data.prefs;
  const quiet = useReduceMotion();
  const load = run.loads[spot.at], sets = targets[spot.at];
  // The set being done, and everything after it down to Add, stays in view.
  const row = useRef<ScrollView>(null), places = useRef<Record<number, number>>({}), wide = useRef({ all: 0, seen: 0 });
  const reach = useCallback(() => {
    const { all, seen } = wide.current;
    if (all && seen) row.current?.scrollTo({ x: Math.max(0, Math.min(all - seen, (places.current[spot.n] ?? 0) - snackShape.edge)), animated: !quiet });
  }, [quiet, spot.n]);
  useEffect(reach, [reach, sets, spot.at]);
  return <ScrollView ref={row} horizontal showsHorizontalScrollIndicator={false} style={k.sets} contentContainerStyle={k.setRow}
    onLayout={event => { wide.current.seen = event.nativeEvent.layout.width; reach(); }} onContentSizeChange={all => { wide.current.all = all; reach(); }}>
    {Array.from({ length: sets }, (_, i) => {
      const n = i + 1, mark = markAt(run, { at: spot.at, n }), now = spot.n === n && run.phase !== 'over';
      const text = !mark ? `${repsNow({ ...run, spot: { at: spot.at, n }, draft: now ? run.draft : {} })} reps`
        : mark.reps === null ? `${mark.seconds} sec` : `${mark.reps} reps`;
      const weight = load === null ? '' : loadText(mark ? mark.kg : now ? loadOf(run) : load, unit);
      return <Squeeze key={n} accessibilityRole="button" accessibilityLabel={`Set ${n}, ${mark ? 'logged' : 'to do'}, ${text}${weight && ', ' + weight}`} {...chosen(now)}
        accessibilityHint={mark ? 'Change or remove this set.' : undefined} onPress={() => act({ type: 'choose', spot: { at: spot.at, n } })}
        onLayout={event => { places.current[n] = event.nativeEvent.layout.x; }} style={[k.set, !!mark && k.setDone, now && k.setNow]}>
        <View style={k.setHead}>
          {!!mark && <Land><Icon name="check" size={16} tint={color.doneInk} /></Land>}
          <T kind="small" style={mark ? k.setInk : s.muted}>Set {n}</T>
        </View>
        <T kind="label" numberOfLines={1}>{text}</T>
      </Squeeze>;
    })}
    {marks.length > 0 && sets < 10 && <Squeeze accessibilityRole="button" accessibilityLabel="Add a set" onPress={() => act({ type: 'add' })} style={[k.set, k.setAdd]}>
      <Icon name="plus" size={18} tint={color.action} /><T kind="small" style={s.accent}>Add</T>
    </Squeeze>}
  </ScrollView>;
}

/** Reps and weight, on the same light panel the workout uses for its numbers. */
function CountFoot({ j, run, act, names, short, finish, bottom, place }: { j: Journey; run: Run; act: SnackAct; names: string[]; short: boolean; place: string; bottom: number; finish(): void }) {
  const { spot, plan, targets, note } = run, { unit } = j.data.prefs;
  const move = snackMove(plan.moves[spot.at], targets[spot.at], loadOf(run));
  const mark = markAt(run, spot), over = run.phase === 'over', kg = loadOf(run);
  const { large } = useLayout(), editing = !!mark && !over, clear = targets[spot.at] > plan.rounds ? 'Remove' : 'Clear';
  const at = (by: number) => names[(spot.at + by + names.length) % names.length];
  return <OnPaper><View style={[k.panel, short && k.panelShort, { paddingBottom: bottom }]}>
    <SetRow j={j} run={run} act={act} />
    {!over && <View style={k.fields}>
      <Fields move={move} unit={unit} weight={kg === null ? null : shownLoad(kg, unit)} reps={repsNow(run)}
        changeLoad={value => act({ type: 'load', value: kgFromDisplay(value, unit) })} changeReps={value => act({ type: 'reps', value })} />
    </View>}
    {/* Taking a change back and stopping here are both always in reach. */}
    <View style={[k.note, !note && editing && k.noteKeys]}>
      {note ? <View style={k.noteChange} accessibilityLiveRegion="polite">
        <T kind="small" style={s.shrink}>{whole(large ? note.brief ?? note.text : note.text)}</T>
        <Quiet label="Undo" icon={large ? undefined : 'replay'} onPress={() => act({ type: 'undo' })} />
      </View> : editing ? <Quiet label={large ? clear : `${clear} set ${spot.n}`} icon="trash" hint={`Takes set ${spot.n} out of this snack.`} onPress={() => act({ type: 'remove' })} />
        : <T kind="small" style={[s.shrink, s.muted]}>{over ? 'Every set is done.' : large ? place : 'No hurry between sets.'}</T>}
      {run.marks.length > 0 && !over && <Quiet label="Finish here" onPress={finish} />}
    </View>
    <Keys light act={act} short previous={`Back to ${at(-1)}`} next={`Go to ${at(1)}`}>
      {over ? <Action testID="primary" label="Finish" icon="check" onPress={finish} />
        : <Action testID="primary" label={!mark ? `Log set ${spot.n}` : large ? 'Save' : mark.reps === null ? 'Save reps' : 'Save change'} icon="check" onPress={() => { haptic('medium'); act({ type: 'log' }); }} />}
    </Keys>
  </View></OnPaper>;
}

/** Five minutes, already moving. */
export function SnackPlayer({ j, plan, leave, finish }: { j: Journey; plan: SnackPlan; leave(): void; finish(run: Run): void }) {
  const extras = useExtras();
  const insets = useSafeAreaInsets();
  const quiet = useReduceMotion();
  const { height } = useWindowDimensions();
  const { large } = useLayout();
  const short = height < snackShape.short, tight = short || large;
  const [guide, setGuide] = useState(false), [asking, ask] = useState(false);
  const [run, act] = useSnackRun(j, plan, extras.views.snackMode === 'count' ? 'count' : 'time', guide || asking);
  const { prefs } = j.data;
  const { play, stop } = useCuePlayer(prefs.rate, j.notify);
  useScreenName('snack', 1);

  const { mode, phase, spot, left, paused } = run;
  const id = plan.moves[spot.at], move = snackMove(id, run.targets[spot.at], loadOf(run));
  const names = plan.moves.map(item => snackMove(item, 1, null).name);
  const changing = phase === 'change', over = phase === 'over', still = paused || guide || asking || over;
  const half = mode === 'time' && phase === 'work' && eachSide(id) && left <= pace.work * 500;
  const cues = j.data.primary[id] ? [j.data.primary[id]] : move.cues;
  const line = over && mode === 'time' ? 'That was the last one.' : mode === 'time' && paused ? 'Paused. Take the time you need.'
    : changing ? (needsWeight(id) ? 'Pick up your dumbbells and get set.' : 'Get in place. It starts by itself.')
      : half ? 'Now the other side.' : cues[(spot.n - 1) % cues.length];

  // Said and announced once for each turn.
  const turn = mode === 'time' ? `${spot.at}/${spot.n}/${changing ? 'change' : half ? 'half' : 'work'}` : `${spot.at}`;
  const words = useRef('');
  words.current = changing ? `Next, ${move.name}.` : half ? 'Now the other side.' : `${move.name}. ${line}`;
  const speak = prefs.speak && !still;
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility?.(words.current);
    if (speak) play([words.current]); else stop();
  }, [play, speak, stop, turn]);
  useEffect(() => { if (mode === 'time' && changing) haptic('medium'); }, [changing, mode]);

  // Nothing done is nothing to keep, so the snack just closes.
  const end = useCallback(() => { if (!hasWork(run)) { leave(); return; } haptic('success'); finish(run); }, [finish, leave, run]);
  const ended = useRef(false), begun = useRef(false);
  useEffect(() => { begun.current = true; }, []);
  useEffect(() => { if (run.finished && !ended.current) { ended.current = true; end(); } }, [end, run.finished]);
  const close = useCallback(() => { if (hasWork(run)) ask(true); else leave(); }, [leave, run]);
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => { close(); return true; });
    return () => back.remove();
  }, [close]);

  // A change can be taken back for a few seconds; then the line goes back to what can be done next.
  const { note } = run;
  useEffect(() => {
    if (!note) return;
    const away = setTimeout(() => act({ type: 'hush' }), pace.note * 1000);
    return () => clearTimeout(away);
  }, [act, note]);

  const spent = isBrief(run) ? 'less than a minute' : count(minutesOfRun(run), 'minute');
  const sets = run.targets.reduce((sum, own) => sum + own, 0);
  const place = mode === 'time' && !over ? `${clockText(Math.ceil(leftOf(run) / 1000))} to go` : `${run.marks.length} of ${count(sets, 'set')} done`;
  const modes = <Modes mode={mode} tight={tight} choose={next => { act({ type: 'mode', mode: next }); extras.setView('snackMode', next); }} />;
  return <View style={[k.screen, { paddingTop: insets.top, paddingBottom: mode === 'count' ? 0 : Math.max(12, insets.bottom) }]} testID="tempo-snack">
    <View style={k.bar}>
      <CircleButton icon="close" label="Leave this snack" onPress={close} />
      {tight ? modes : <View style={k.barText}>
        <T kind="label" numberOfLines={1} testID="heading" accessibilityRole="header">{whole(plan.name)}</T>
        <T kind="caption" style={s.soft}>{place}</T>
      </View>}
      <CircleButton icon="info" label={`How to do ${move.name}`} onPress={() => setGuide(true)} />
    </View>
    {!tight && modes}
    {/* The page itself is already arriving with the first exercise; later ones come along from the right. */}
    <Arrive key={id} from={begun.current ? 'right' : 'below'} style={[k.how, short && k.howShort]}>
      {tight && !(large && mode === 'count') && <T kind="caption" numberOfLines={1} testID="heading" accessibilityRole="header" style={s.soft}>{large ? place : `${whole(plan.name)} · ${place}`}</T>}
      <T kind={short ? 'title' : 'page'} accessibilityRole="header" {...(tight && large && mode === 'count' ? { testID: 'heading' } : {})}>{whole(move.name)}</T>
      <T kind={half || changing ? 'label' : 'body'} numberOfLines={2} style={half || changing ? s.accent : s.soft}>{line}</T>
    </Arrive>
    <Person movement={id} name={move.name} playing={!still} />
    {mode === 'time' && !over && needsWeight(id) && <Weight j={j} kg={run.loads[spot.at] ?? 0} basis={/each/i.test(move.loadLabel) ? ' in each hand' : ' dumbbell'}
      change={value => act({ type: 'load', value })} />}
    {mode === 'time' ? <TimeFoot run={run} act={act} names={names} still={still || quiet} short={short} finish={end} />
      : <CountFoot j={j} run={run} act={act} names={names} short={short} place={place} finish={end} bottom={Math.max(12, insets.bottom)} />}
    <OnPaper>
      <Sheet open={guide} onClose={() => setGuide(false)} name="" title={move.name} footer={<Action label="Back to the snack" onPress={() => setGuide(false)} />}>
        <Steps steps={move.steps} />
        {move.constraints.map(text => <T key={text} style={[s.muted, s.top8]}>{text}</T>)}
        <Credit />
      </Sheet>
      <Sheet open={asking} onClose={() => ask(false)} name="" title="Leave now?" footer={<View style={k.leave}>
        <Action label={isBrief(run) ? 'Keep what I did' : `Keep ${spent}`} icon="check" onPress={end} />
        <Action kind="secondary" label="Leave without saving" onPress={leave} />
        <Action kind="link" label="Keep going" onPress={() => ask(false)} />
      </View>}>
        <T style={s.muted}>{`You’ve done ${spent}${run.marks.length ? ` and ${count(run.marks.length, 'set')}` : ''}. A short one is worth keeping.`}</T>
      </Sheet>
    </OnPaper>
  </View>;
}
