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
import { shownLoad } from '../weight';
import { displayNumber } from '../wheel/model';
import { Credit } from './Credit';
import { Figure } from './Figure';
import { OnLight } from './Ground';
import { Icon } from './Icon';
import { Arrive, Squeeze } from './motion';
import { Fields, Steps, stepLoad } from './Movement';
import { useScreenName } from './report';
import { Sheet } from './Sheet';
import { k, snackShape } from './snack.tokens';
import { eachSide, needsWeight, pace, snackMove, type SnackPlan } from './SnackModel';
import { chosen, Land, Quiet } from './SnackParts';
import { hasWork, loadOf, markAt, minutesOfRun, openAfter, orderOf, repsNow, useSnackRun, type Mode, type Run, type SnackAct } from './SnackRun';
import { loadText, useExtras } from './store';
import { color, deep, s } from './tokens';
import { Action, CircleButton, T, useLayout } from './ui';

// The figure is heavy to draw again, and the clock beats every second.
const Person = React.memo(function Person({ movement, name, playing }: { movement: Movement; name: string; playing: boolean }) {
  return <Figure movement={movement} name={name} playing={playing} style={k.figure} />;
});

/** Follow the time, or count reps. The place in the snack is kept either way. */
function Modes({ mode, choose }: { mode: Mode; choose(mode: Mode): void }) {
  return <View style={k.modes} accessibilityRole="radiogroup" accessibilityLabel="How to follow this snack">
    {([['time', 'Follow the time'], ['count', 'Count reps']] as const).map(([id, label]) => <Squeeze key={id} accessibilityRole="button" accessibilityLabel={label}
      {...chosen(mode === id)} onPress={() => choose(id)} style={[k.mode, mode === id && k.modeOn]}>
      <T kind="small" style={[s.centered, mode !== id && s.soft]}>{label}</T>
    </Squeeze>)}
  </View>;
}

/** One stretch for each turn of the snack. The one being done fills with its own time. */
function RailPart({ run, index, still }: { run: Run; index: number; still: boolean }) {
  const quiet = useReduceMotion();
  const spot = orderOf(run)[index], now = orderOf(run).findIndex(item => item.at === run.spot.at && item.n === run.spot.n);
  const live = index === now && run.phase === 'work';
  const whole = index < now || run.phase === 'over' || !!markAt(run, spot);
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
    onPress={() => { haptic('selection'); change(kgFromDisplay(stepLoad(shown, by, unit), unit)); }}><Icon name={by < 0 ? 'minus' : 'plus'} size={20} tint={deep.ink} /></Squeeze>;
  return <View style={k.weight}>
    {key(-1)}
    <T kind="label" accessibilityLiveRegion="polite" style={k.weightText}>{displayNumber(shown)} {unit}<T kind="detail" style={s.soft}>{basis}</T></T>
    {key(1)}
  </View>;
}

function Keys({ act, previous, next, children, short, light }: { act: SnackAct; previous: string; next: string; children: React.ReactNode; short: boolean; light?: boolean }) {
  return <View style={[k.keys, short && k.keysShort]}>
    <Squeeze accessibilityRole="button" accessibilityLabel={previous} onPress={() => act({ type: 'back' })} style={[k.key, light && k.keyLight]}><Icon name="back" size={24} tint={light ? color.action : deep.ink} /></Squeeze>
    <View style={k.main}>{children}</View>
    <Squeeze accessibilityRole="button" accessibilityLabel={next} onPress={() => act({ type: 'next' })} style={[k.key, light && k.keyLight]}><Icon name="next" size={24} tint={light ? color.action : deep.ink} /></Squeeze>
  </View>;
}

function TimeFoot({ run, act, names, still, short }: { run: Run; act: SnackAct; names: string[]; still: boolean; short: boolean }) {
  const { phase, spot, left, paused } = run;
  const seconds = Math.max(0, Math.ceil(left / 1000)), changing = phase === 'change';
  const after = openAfter(run), order = orderOf(run);
  const before = order[order.findIndex(item => item.at === spot.at && item.n === spot.n) - 1];
  return <View>
    <View style={k.clock}>
      <View accessible accessibilityRole="timer" accessibilityLabel={`${seconds} seconds ${changing ? 'to get ready' : 'left'}`}>
        <T kind="giant" style={[s.tabular, changing && s.honey]}>{clockText(seconds)}</T>
      </View>
      <View style={k.clockNote}>
        {changing && before && markAt(run, before) ? <>
          <Land style={s.inline}><Icon name="check" size={16} tint={deep.honey} /><T kind="small" style={s.honey}>Done</T></Land>
          <T kind="label" numberOfLines={1}>{names[before.at]}</T>
        </> : <>
          <T kind="small" style={s.soft}>{after ? 'Then' : 'Last one'}</T>
          <T kind="label" numberOfLines={1}>{after ? names[after.at] : 'Nearly there'}</T>
        </>}
      </View>
    </View>
    <View style={k.rail} accessible accessibilityRole="progressbar" accessibilityLabel="Snack progress" accessibilityValue={{ min: 0, max: order.length, now: run.marks.length }}>
      {order.map((item, i) => <RailPart key={item.at + '/' + item.n} run={run} index={i} still={still} />)}
    </View>
    <Keys act={act} short={short} previous={before ? `Back to ${names[before.at]}` : `Start ${names[spot.at]} again`}
      next={changing ? 'Start now' : after ? `Skip to ${names[after.at]}` : 'Finish'}>
      {changing && !paused ? <Action label="Start now" icon="play" onPress={() => act({ type: 'next' })} />
        : <Action testID="primary" label={paused ? 'Resume' : 'Pause'} icon={paused ? 'play' : 'pause'} onPress={() => act({ type: paused ? 'resume' : 'pause' })} />}
    </Keys>
  </View>;
}

/** The sets of one movement, side by side. Tap one to log it, change it or take it out. */
function SetRow({ j, run, act }: { j: Journey; run: Run; act: SnackAct }) {
  const { spot, targets, marks } = run, { unit } = j.data.prefs;
  const load = run.loads[spot.at];
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} style={k.sets} contentContainerStyle={k.setRow}>
    {Array.from({ length: targets[spot.at] }, (_, i) => {
      const n = i + 1, mark = markAt(run, { at: spot.at, n }), now = spot.n === n && run.phase !== 'over';
      const text = !mark ? `${repsNow({ ...run, spot: { at: spot.at, n }, draft: now ? run.draft : {} })} reps`
        : mark.reps === null ? `${mark.seconds} sec` : `${mark.reps} reps`;
      const weight = load === null ? '' : loadText(mark ? mark.kg : now ? loadOf(run) : load, unit);
      return <Squeeze key={n} accessibilityRole="button" accessibilityLabel={`Set ${n}, ${mark ? 'logged' : 'to do'}, ${text}${weight && ', ' + weight}`} {...chosen(now)}
        accessibilityHint={mark ? 'Change or remove this set.' : undefined} onPress={() => act({ type: 'choose', spot: { at: spot.at, n } })}
        style={[k.set, !!mark && k.setDone, now && k.setNow]}>
        <View style={k.setHead}>
          {!!mark && <Land><Icon name="check" size={16} tint={color.limeInk} /></Land>}
          <T kind="small" style={mark ? k.setInk : s.muted}>Set {n}</T>
        </View>
        <T kind="label" numberOfLines={1}>{text}{!!weight && <T kind="small" style={mark ? k.setInk : s.muted}>{'  ' + weight}</T>}</T>
      </Squeeze>;
    })}
    {marks.length > 0 && targets[spot.at] < 10 && <Squeeze accessibilityRole="button" accessibilityLabel="Add a set" onPress={() => act({ type: 'add' })} style={[k.set, k.setAdd]}>
      <Icon name="plus" size={18} tint={color.action} /><T kind="small" style={s.accent}>Add</T>
    </Squeeze>}
  </ScrollView>;
}

/** Reps and weight, on the same light panel the workout uses for its numbers. */
function CountFoot({ j, run, act, names, short, finish, bottom }: { j: Journey; run: Run; act: SnackAct; names: string[]; short: boolean; bottom: number; finish(): void }) {
  const { spot, plan, targets, note } = run, { unit } = j.data.prefs;
  const move = snackMove(plan.moves[spot.at], targets[spot.at], loadOf(run));
  const mark = markAt(run, spot), over = run.phase === 'over', kg = loadOf(run);
  const at = (by: number) => names[(spot.at + by + names.length) % names.length];
  return <OnLight><View style={[k.panel, short && k.panelShort, { paddingBottom: bottom }]}>
    <SetRow j={j} run={run} act={act} />
    {!over && <View style={k.fields}>
      <Fields move={move} unit={unit} weight={kg === null ? null : shownLoad(kg, unit)} reps={repsNow(run)}
        changeLoad={value => act({ type: 'load', value: kgFromDisplay(value, unit) })} changeReps={value => act({ type: 'reps', value })} />
    </View>}
    <View style={k.note} accessibilityLiveRegion="polite">
      <T kind="small" style={[s.shrink, note ? null : s.muted]}>{note ? note.text : over ? 'Every set is done.' : mark ? mark.reps === null ? 'You followed the time. Add your reps.' : 'Change this set, or take it out.'
        : 'No hurry between sets.'}</T>
      {note ? <Quiet label="Undo" icon="replay" onPress={() => act({ type: 'undo' })} />
        : mark && !over ? <Quiet label="Remove" icon="trash" onPress={() => act({ type: 'remove' })} />
          : run.marks.length > 0 && !over ? <Quiet label="Finish here" onPress={finish} /> : null}
    </View>
    <Keys light act={act} short previous={`Back to ${at(-1)}`} next={`Go to ${at(1)}`}>
      {over ? <Action testID="primary" label="Finish" icon="check" onPress={finish} />
        : <Action testID="primary" label={mark ? 'Save change' : `Log set ${spot.n}`} icon="check" onPress={() => { haptic('medium'); act({ type: 'log' }); }} />}
    </Keys>
  </View></OnLight>;
}

/** Five minutes, already moving. */
export function SnackPlayer({ j, plan, leave, finish }: { j: Journey; plan: SnackPlan; leave(): void; finish(run: Run): void }) {
  const extras = useExtras();
  const insets = useSafeAreaInsets();
  const quiet = useReduceMotion();
  const { height } = useWindowDimensions();
  const { scale } = useLayout();
  const short = height < snackShape.short;
  const [guide, setGuide] = useState(false), [asking, ask] = useState(false);
  const [run, act] = useSnackRun(j, plan, extras.views.snackMode === 'count' ? 'count' : 'time', guide || asking);
  const { prefs } = j.data;
  const { play, stop } = useCuePlayer(prefs.rate, j.notify);
  useScreenName('snack', 1);

  const { mode, phase, spot, left, paused } = run;
  const id = plan.moves[spot.at], move = snackMove(id, run.targets[spot.at], loadOf(run));
  const names = plan.moves.map(item => snackMove(item, 1, null).name);
  const changing = phase === 'change', still = paused || guide || asking;
  const half = mode === 'time' && phase === 'work' && eachSide(id) && left <= pace.work * 500;
  const cues = j.data.primary[id] ? [j.data.primary[id]] : move.cues;
  const line = mode === 'time' && paused ? 'Paused. Take the time you need.'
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

  const end = useCallback(() => { haptic('success'); finish(run); }, [finish, run]);
  const ended = useRef(false);
  useEffect(() => { if (run.finished && !ended.current) { ended.current = true; end(); } }, [end, run.finished]);
  const close = useCallback(() => { if (hasWork(run)) ask(true); else leave(); }, [leave, run]);
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => { close(); return true; });
    return () => back.remove();
  }, [close]);

  const turns = orderOf(run), here = turns.findIndex(item => item.at === spot.at && item.n === spot.n);
  const total = left + (changing ? pace.work * 1000 : 0) + (turns.length - here - 1) * (pace.work + pace.change) * 1000;
  const minutes = minutesOfRun(run);
  const crowded = mode === 'count' && (short || scale > 1);
  return <View style={[k.screen, { paddingTop: insets.top, paddingBottom: mode === 'count' ? 0 : Math.max(12, insets.bottom) }]} testID="tempo-snack">
    <View style={k.bar}>
      <CircleButton icon="close" label="Leave this snack" onPress={close} />
      <View style={k.barText}>
        <T kind="label" numberOfLines={1} testID="heading" accessibilityRole="header">{plan.name}</T>
        <T kind="caption" style={s.soft}>{mode === 'time' ? `${clockText(Math.ceil(total / 1000))} to go` : `${run.marks.length} of ${count(run.targets.reduce((sum, sets) => sum + sets, 0), 'set')} done`}</T>
      </View>
      <CircleButton icon="info" label={`How to do ${move.name}`} onPress={() => setGuide(true)} />
    </View>
    <Modes mode={mode} choose={next => { act({ type: 'mode', mode: next }); extras.setView('snackMode', next); }} />
    <Arrive key={id} style={[k.how, short && k.howShort]}>
      <T kind={short ? 'title' : 'page'} accessibilityRole="header">{move.name}</T>
      <T kind={half || changing ? 'label' : 'body'} numberOfLines={crowded ? 1 : 2} style={half || changing ? s.honey : s.soft}>{line}</T>
    </Arrive>
    <Person movement={id} name={move.name} playing={!still} />
    {mode === 'time' && needsWeight(id) && <Weight j={j} kg={run.loads[spot.at] ?? 0} basis={/each/i.test(move.loadLabel) ? ' in each hand' : ' dumbbell'}
      change={value => act({ type: 'load', value })} />}
    {mode === 'time' ? <TimeFoot run={run} act={act} names={names} still={still || quiet} short={short} />
      : <CountFoot j={j} run={run} act={act} names={names} short={short} finish={end} bottom={Math.max(12, insets.bottom)} />}
    <OnLight>
      <Sheet open={guide} onClose={() => setGuide(false)} name="" title={move.name} footer={<Action label="Back to the snack" onPress={() => setGuide(false)} />}>
        <Steps steps={move.steps} />
        {move.constraints.map(text => <T key={text} style={[s.muted, s.top8]}>{text}</T>)}
        <Credit />
      </Sheet>
      <Sheet open={asking} onClose={() => ask(false)} name="" title="Leave now?" footer={<View style={k.leave}>
        <Action label={`Count ${count(minutes, 'minute')}`} icon="check" onPress={end} />
        <Action kind="secondary" label="Leave without counting" onPress={leave} />
        <Action kind="link" label="Keep going" onPress={() => ask(false)} />
      </View>}>
        <T style={s.muted}>{`You’ve done ${count(minutes, 'minute')}${run.marks.length ? ` and ${count(run.marks.length, 'set')}` : ''}. A short one is worth keeping.`}</T>
      </Sheet>
    </OnLight>
  </View>;
}
