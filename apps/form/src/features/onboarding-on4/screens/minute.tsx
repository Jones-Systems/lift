// The guided minute. The cue is the biggest thing on the screen; the person, the stripe and the marker that rides on
// it all move at the pace to follow. Every finished repetition adds a band behind her and a line on her top.
// Easier, pause and "that's enough" are always within reach, and stopping because something is wrong is met with care.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { Icon } from '../../shared/icons';
import { UrgentHelp } from '../help';
import { beatAt, MINUTE_REPS, MINUTE_SECONDS, minuteMoves, minuteScript, repsAt, type MinuteMove } from '../model';
import type { ScreenProps } from '../page';
import { Person } from '../person';
import { pointAt } from '../shapes/curve';
import { EARNED, MINUTE_REST, MINUTE_UP, openingShape } from '../shapes/opening';
import { edge, round, size, sp, state, stripe, white } from '../tokens';
import { Button, softEase, Tap, Txt, useSheet, useUi } from '../ui';
import { Glint, Out, Scene, Settle } from './openingScene';
import { card } from './opening.tokens';

const HOW: Record<MinuteMove, readonly string[]> = {
  stand: ['Sit near the front of the chair, feet flat and under your knees.', 'Lean forward until your nose is over your toes.', 'Push the floor away and stand up tall.', 'Reach back for the seat and sit down slowly. Use your hands on the chair if you like.'],
  reach: ['Sit tall with your feet flat.', 'Float both arms up in front of you, only as high as feels nice.', 'Let them come down slowly to your knees.'],
};
/** What is said while changing from one movement to the other: never from the middle of a repetition. */
const TURN: Record<MinuteMove, readonly [string, string]> = {
  reach: ['Sit back down', 'No rush. We’ll carry on from the chair.'],
  stand: ['Arms down', 'Settle first. Then we’ll try standing.'],
};
/** Coming down all the way takes this long, and then there is a breath, in milliseconds. */
const DOWN = 3600, BREATH = 1000;

export function MinuteScreen({ answers, set, next, go, drive, setReps, setStage, scrollY }: ScreenProps) {
  const ui = useUi();
  const sheet = useSheet();
  const allowed = minuteMoves(answers);
  const move = allowed.includes(answers.move) || !allowed.length ? answers.move : allowed[0];
  const other: MinuteMove = move === 'stand' ? 'reach' : 'stand';
  const [seconds, setSeconds] = useState(0);
  const [paused, setPaused] = useState(false);
  const [turning, setTurning] = useState<MinuteMove | null>(null);
  const [stopped, setStopped] = useState(false);
  const spent = useRef(0);
  const made = useRef<Record<MinuteMove, number>>({ stand: 0, reach: 0 });
  const wait = useRef<ReturnType<typeof setTimeout> | null>(null);
  const script = useMemo(() => minuteScript(move), [move]);
  const beat = beatAt(script, seconds);
  const reps = repsAt(seconds);
  const running = !paused && !turning && !stopped;

  useEffect(() => {
    if (!running) return undefined;
    let last = Date.now();
    const timer = setInterval(() => { const now = Date.now(); spent.current = Math.min(MINUTE_SECONDS, spent.current + (now - last) / 1000); last = now; setSeconds(spent.current); }, 200);
    return () => clearInterval(timer);
  }, [running]);
  /** Counts each finished repetition under the movement it was really done with. */
  const count = useCallback((total: number) => { const m = made.current; m[move] += Math.max(0, total - m.stand - m.reach); }, [move]);
  useEffect(() => { count(reps); setReps(reps); }, [count, reps, setReps]);
  useEffect(() => () => { setReps(0); if (wait.current) clearTimeout(wait.current); }, [setReps]);
  useEffect(() => {
    if (turning || stopped) return;
    if (paused) { cancelAnimation(drive); return; }
    const target = beat.up ? 1 : 0;
    drive.value = ui.reduce ? target : withTiming(target, { duration: beat.travel * 1000, easing: softEase, reduceMotion: ReduceMotion.Never });
  }, [beat, paused, turning, stopped, drive, ui.reduce]);
  /** Brings her back to the seat first, from wherever she is. Returns how long that takes. */
  const comeDown = () => {
    const ms = Math.max(1200, drive.value * DOWN);
    drive.value = ui.reduce ? 0 : withTiming(0, { duration: ms, easing: softEase, reduceMotion: ReduceMotion.Never });
    return ms;
  };
  const turn = (to: MinuteMove) => {
    if (turning) return;
    if (drive.value < 0.06) { set({ move: to }); return; }
    setTurning(to);
    wait.current = setTimeout(() => {
      // A repetition that was cut short starts again in the new way, so it is never counted as something it was not.
      const again = script.find((b) => b.up && b.rep === beat.rep);
      if (again && repsAt(spent.current) < beat.rep) { spent.current = again.at; setSeconds(again.at); }
      set({ move: to });
      setTurning(null);
    }, comeDown() + BREATH);
  };
  const result = useCallback(() => {
    const total = repsAt(spent.current);
    count(total);
    return { move, minute: total >= MINUTE_REPS ? 'done' as const : 'some' as const, reps: total, reaches: made.current.reach, seconds: Math.round(spent.current), feel: null };
  }, [count, move]);
  const finish = useCallback(() => next(result()), [next, result]);
  useEffect(() => { if (seconds >= MINUTE_SECONDS) finish(); }, [seconds, finish]);
  const stop = () => { sheet(null); if (wait.current) clearTimeout(wait.current); comeDown(); set(result()); setTurning(null); setStopped(true); };

  const unwell = () => sheet({ title: 'Sit down and rest', body: (
    <>
      <Txt>There’s no need to finish. Sit until you feel steady.</Txt>
      <Button label="Stop for today" onPress={stop} testID="on4-stop-today" />
      <UrgentHelp />
    </>
  ) });
  const how = () => { setPaused(true); sheet({ title: 'How to do it', body: <>{HOW[move].map((x, i) => <Txt key={x}>{`${i + 1}. ${x}`}</Txt>)}</> }); };
  const seated = move === 'stand' && allowed.includes('reach');
  const stuck = () => sheet({ title: 'Let’s find what works', body: (
    <>
      {seated ? <Button kind="soft" label="Do it sitting down" onPress={() => { sheet(null); turn('reach'); }} testID="on4-stuck-easier" /> : null}
      <Button kind="soft" label="Show me how" onPress={how} testID="on4-stuck-how" />
      <Button kind="soft" label="Finish here" onPress={() => { sheet(null); finish(); }} testID="on4-stuck-finish" />
    </>
  ) });

  const settling = beat.rep === 0;
  // The last three seconds of settling count in.
  const left = script[0].length - seconds;
  const countIn = settling && running && left <= 3 ? Math.max(1, Math.ceil(left)) : 0;
  // How far through this repetition: from the start of the way up to the end of the way down.
  const from = script.find((b) => b.up && b.rep === beat.rep)?.at ?? 0;
  const through = beat.rest ? 0 : Math.min(1, (seconds - from) / 7.5);
  const following = running && !settling && !beat.rest;
  const finished = beat.rep > MINUTE_REPS;
  const shape = useMemo(() => openingShape('minute', answers, reps, ui), [answers, reps, ui]);
  const half = ui.large ? undefined : s.half;
  const [cue, detail] = stopped ? ['Let’s leave it there', 'Stay sitting for as long as you like. Nothing else needs doing today.']
    : turning ? TURN[turning] : paused ? ['Taking a break', 'The clock has stopped. Carry on when you like.'] : [beat.cue, beat.detail];
  return (
    <Scene setStage={setStage} scrollY={scrollY} fit={0.88} shift={-0.035}
      top={(
        <>
          <Txt role="hero" accessibilityRole="header" accessibilityLiveRegion="polite" testID="on4-cue">{cue}</Txt>
          <View style={s.row}>
            <Txt role="lead" style={s.fill}>{detail}</Txt>
            {stopped ? null : (
              <View style={s.side}>
                <Clock seconds={seconds} />
                {/* With large words the buttons can sit below the fold, so pausing is also up here. */}
                {ui.large ? <Tap label={paused ? 'Carry on' : 'Pause'} onPress={() => setPaused(!paused)} testID="on4-pause-top" style={[s.quick, { backgroundColor: ui.action }]}><Icon name={paused ? 'play' : 'pause'} size={26} color={white} /></Tap> : null}
              </View>
            )}
          </View>
        </>
      )}
      under={(w, h) => (shape && reps > 0 && running && !ui.reduce ? <Glint key={reps} shape={shape} band={reps} width={w} height={h} wait={320} /> : null)}
      figure={(px) => <Person move={move} size={px} t={drive} reduce={ui.reduce} bands={reps} spots={settling} happy={finished} />}
      over={(w, h) => (
        <>
          {following ? <Pace drive={drive} up={beat.up} width={w} height={h} /> : null}
          {countIn ? <Settle key={countIn} style={[s.count, { left: w * 0.62 }]}><Txt role="number" align="center">{String(countIn)}</Txt></Settle> : null}
          {settling && !stopped ? <View style={s.feet} pointerEvents="none"><Txt role="meta" style={s.tag}>Feet flat here</Txt></View> : null}
        </>
      )}>
      {stopped ? null : (
        <View style={s.reps} accessible accessibilityLabel={`${reps} of ${MINUTE_REPS} done`}>
          {Array.from({ length: MINUTE_REPS }, (_, i) => <Step key={i} n={i} done={i < reps} part={i === beat.rep - 1 ? through : 0} />)}
          <Txt role="meta" style={s.tally}>{`${reps} of ${MINUTE_REPS}`}</Txt>
        </View>
      )}
      {stopped ? (
        <>
          <Txt align="center">You can stop here and come back any day.</Txt>
          <Button kind="soft" label="When to get help" onPress={() => sheet({ title: 'When to get help', body: <UrgentHelp /> })} testID="on4-calm-help" />
          <Button label="Just the questions, no moving" onPress={() => go(answers.start ? 'plan' : 'want')} testID="on4-calm-next" />
        </>
      ) : paused ? (
        <>
          <Button label="Carry on" icon="play" onPress={() => setPaused(false)} testID="on4-resume" />
          <View style={[s.pair, ui.large && s.stack]}>
            <View style={half}><Button kind="soft" label="I don’t feel well" style={s.tight} onPress={unwell} testID="on4-unwell" /></View>
            <View style={half}><Button kind="soft" label={!ui.large && (ui.width < 350 || ui.easier) ? 'Not working for me' : 'This isn’t working for me'} style={s.tight} onPress={stuck} testID="on4-not-working" /></View>
          </View>
          <View style={ui.large ? s.outsTall : s.outs}>
            {allowed.includes(other) && !turning ? <Out label={seated ? 'Make it easier' : 'Try standing'} onPress={() => turn(other)} testID="on4-make-easier" /> : <View />}
            <Out label="That’s enough for me" onPress={finish} testID="on4-enough" />
          </View>
        </>
      ) : (
        <>
          <View style={s.pair}>
            {allowed.includes(other) && !turning ? <View style={s.grow}><Button kind="soft" label={seated ? 'Make it easier' : 'Try standing'} style={s.tight} onPress={() => turn(other)} testID="on4-make-easier" /></View> : null}
            <View style={s.grow}><Button label="Pause" icon="pause" style={s.tight} onPress={() => setPaused(true)} testID="on4-pause" /></View>
          </View>
          <View style={ui.large ? s.outsTall : s.outs}>
            <Out label="Show me how" onPress={how} testID="on4-how" />
            <Out label="That’s enough for me" onPress={finish} testID="on4-enough" />
          </View>
        </>
      )}
    </Scene>
  );
}

/** One repetition: a fine line that fills as it is done, then keeps the colour of the band it added. */
function Step({ n, done, part }: { n: number; done: boolean; part: number }) {
  const ui = useUi();
  const v = useSharedValue(done ? 1 : part);
  useEffect(() => { const to = done ? 1 : part; v.value = ui.reduce || to < v.value ? to : withTiming(to, { duration: 240, easing: Easing.linear, reduceMotion: ReduceMotion.Never }); }, [done, part, ui.reduce, v]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scaleX: v.value }] }));
  return <View style={[s.step, { backgroundColor: ui.easier ? white : state.line, borderColor: ui.ink, borderWidth: ui.easier ? edge.thin : 0 }]}><Reanimated.View style={[StyleSheet.absoluteFill, s.fillStep, { backgroundColor: done ? stripe[EARNED[n]] : ui.ink }, motion]} /></View>;
}

const RIDE = 0.84;
/** Rides the stripe up and down: which way to go now, and how fast. */
function Pace({ drive, up, width, height }: { drive: SharedValue<number>; up: boolean; width: number; height: number }) {
  const ui = useUi();
  const motion = useAnimatedStyle(() => {
    const a = pointAt(MINUTE_REST, RIDE), b = pointAt(MINUTE_UP, RIDE);
    const x = a[0] + (b[0] - a[0]) * drive.value, y = a[1] + (b[1] - a[1]) * drive.value;
    return { transform: [{ translateX: Math.min(width - card.dot - 6, x * width - card.dot / 2) }, { translateY: y * height - card.dot / 2 }] };
  });
  const turn = useSharedValue(up ? -90 : 90);
  useEffect(() => { turn.value = ui.reduce ? (up ? -90 : 90) : withSpring(up ? -90 : 90, { mass: 1, stiffness: 150, damping: 24, reduceMotion: ReduceMotion.Never }); }, [turn, up, ui.reduce]);
  const point = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  return <Reanimated.View pointerEvents="none" style={[s.pace, { backgroundColor: ui.ink }, motion]}><Reanimated.View style={point}><Icon name="arrow-right" size={24} color={white} /></Reanimated.View></Reanimated.View>;
}

function Clock({ seconds }: { seconds: number }) {
  const ui = useUi();
  const left = Math.max(0, Math.ceil(MINUTE_SECONDS - seconds));
  const r = 31, around = 2 * Math.PI * r;
  return (
    <View style={s.clock} accessible accessibilityLabel={`${left} seconds left`}>
      <Svg width={size.s76} height={size.s76} style={StyleSheet.absoluteFill}>
        <Circle cx={38} cy={38} r={r} stroke={state.line} strokeWidth={5} fill={state.veil} />
        <Circle cx={38} cy={38} r={r} stroke={ui.ink} strokeWidth={5} fill="none" strokeLinecap="round" strokeDasharray={[around, around]} strokeDashoffset={around * (1 - Math.max(0.004, seconds / MINUTE_SECONDS))} transform="rotate(-90 38 38)" />
      </Svg>
      <Txt role="heading" testID="on4-clock">{String(left)}</Txt>
    </View>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: sp.s8 },
  side: { alignItems: 'center', gap: sp.s8 },
  quick: { width: sp.s56, height: sp.s56, borderRadius: sp.s56 / 2, alignItems: 'center', justifyContent: 'center' },
  clock: { minWidth: size.s76, minHeight: size.s76, alignItems: 'center', justifyContent: 'center' },
  reps: { flexDirection: 'row', alignItems: 'center', gap: sp.s6, marginTop: sp.s8, marginBottom: sp.s4 },
  step: { flex: 1, height: card.step, borderRadius: round.pill, overflow: 'hidden' },
  fillStep: { transformOrigin: 'left' },
  tally: { marginLeft: sp.s6 },
  pair: { flexDirection: 'row', gap: sp.s8, flexWrap: 'wrap' },
  grow: { flexGrow: 1 },
  half: { flexGrow: 1, flexBasis: '44%' },
  stack: { flexDirection: 'column' },
  tight: { paddingHorizontal: sp.s12 },
  outs: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' },
  outsTall: { alignItems: 'flex-start' },
  count: { position: 'absolute', top: sp.s8, minWidth: sp.s56 },
  feet: { position: 'absolute', right: sp.s16, bottom: sp.s4, maxWidth: card.feet },
  tag: { textAlign: 'center' },
  pace: { position: 'absolute', left: 0, top: 0, width: card.dot, height: card.dot, borderRadius: card.dot / 2, alignItems: 'center', justifyContent: 'center' },
});
