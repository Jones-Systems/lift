// The guided minute. The cue is the biggest thing on the screen; the person, the stripe and the marker that rides on
// it all move at the pace to follow. Every finished repetition adds a band, a stripe on her top and a small cheer.
// Three ways out are always there: easier, pause, and "that's enough".
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import Reanimated, { cancelAnimation, ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { Icon } from '../../shared/icons';
import { UrgentHelp } from '../help';
import { beatAt, MINUTE_REPS, MINUTE_SECONDS, minuteScript, repsAt, type MinuteMove } from '../model';
import type { ScreenProps } from '../page';
import { Person } from '../person';
import { pointAt } from '../shapes/curve';
import { EARNED, MINUTE_REST, MINUTE_UP } from '../shapes/opening';
import { edge, round, size, sp, state, stripe, white } from '../tokens';
import { Button, softEase, Tap, Txt, useSheet, useUi } from '../ui';
import { Burst, disc, Hop, Out, Scene } from './openingScene';
import { card } from './opening.tokens';

const CHEERS = ['One!', 'Two!', 'Three!', 'One to go!', 'All five!'] as const;
const HOW: Record<MinuteMove, readonly string[]> = {
  stand: ['Sit near the front of the chair, feet flat and under your knees.', 'Lean forward until your nose is over your toes.', 'Push the floor away and stand up tall.', 'Reach back for the seat and sit down slowly. Use your hands on the chair if you like.'],
  reach: ['Sit tall with your feet flat.', 'Float both arms up in front of you, only as high as feels nice.', 'Let them come down slowly to your knees.'],
};

export function MinuteScreen({ answers, set, next, drive, setReps, setStage, scrollY }: ScreenProps) {
  const ui = useUi();
  const sheet = useSheet();
  const [seconds, setSeconds] = useState(0);
  const [paused, setPaused] = useState(false);
  const spent = useRef(0);
  const script = useMemo(() => minuteScript(answers.move), [answers.move]);
  const beat = beatAt(script, seconds);
  const reps = repsAt(seconds);

  useEffect(() => {
    if (paused) return undefined;
    let last = Date.now();
    const timer = setInterval(() => { const now = Date.now(); spent.current = Math.min(MINUTE_SECONDS, spent.current + (now - last) / 1000); last = now; setSeconds(spent.current); }, 200);
    return () => clearInterval(timer);
  }, [paused]);
  useEffect(() => { setReps(reps); }, [reps, setReps]);
  useEffect(() => () => setReps(0), [setReps]);
  useEffect(() => {
    if (paused) { cancelAnimation(drive); return; }
    const target = beat.up ? 1 : 0;
    drive.value = ui.reduce ? target : withTiming(target, { duration: beat.travel * 1000, easing: softEase, reduceMotion: ReduceMotion.Never });
  }, [beat, paused, drive, ui.reduce]);
  const finish = useCallback(() => {
    const s = spent.current;
    next({ minute: s >= MINUTE_SECONDS - 9 ? 'done' : 'some', reps: repsAt(s), seconds: Math.round(s) });
  }, [next]);
  useEffect(() => { if (seconds >= MINUTE_SECONDS) finish(); }, [seconds, finish]);
  const unwell = () => sheet({ title: 'Get help now', body: <UrgentHelp /> });
  const how = () => { setPaused(true); sheet({ title: 'How to do it', body: <>{HOW[answers.move].map((x, i) => <Txt key={x}>{`${i + 1}. ${x}`}</Txt>)}</> }); };

  const easier = answers.move === 'reach';
  const settling = beat.rep === 0;
  // The last three seconds of settling count in; a finished repetition is cheered until the next one is under way.
  const countIn = settling && !paused && seconds >= 4 ? Math.max(1, Math.ceil(7 - seconds)) : 0;
  const working = !settling && beat.rep <= MINUTE_REPS;
  return (
    <Scene setStage={setStage} scrollY={scrollY} fit={0.88} shift={-0.035}
      top={(
        <>
          <Txt role="hero" accessibilityRole="header" accessibilityLiveRegion="polite" testID="on4-cue">{paused ? 'Taking a break' : beat.cue}</Txt>
          <View style={s.row}>
            <Txt role="lead" style={s.fill}>{paused ? 'Breathe. We’ll wait as long as you like.' : beat.detail}</Txt>
            <View style={s.side}>
              <Clock seconds={seconds} />
              {/* With large words the buttons can sit below the fold, so pausing is also up here. */}
              {ui.large ? <Tap label={paused ? 'Carry on' : 'Pause'} onPress={() => setPaused(!paused)} testID="on4-pause-top" style={[s.quick, { backgroundColor: ui.action }]}><Icon name={paused ? 'play' : 'pause'} size={26} color={white} /></Tap> : null}
            </View>
          </View>
        </>
      )}
      figure={(px) => <Person move={answers.move} size={px} t={drive} reduce={ui.reduce} bands={reps} spots={settling} happy={beat.rep > MINUTE_REPS} />}
      over={(w, h) => (
        <>
          {reps > 0 ? <Burst key={`b${reps}`} x={w * 0.5} y={h * 0.36} reach={Math.min(w * 0.44, h * 0.5)} colors={EARNED} count={12 + reps * 2} reduce={ui.reduce} /> : null}
          {working && !paused ? <Pace drive={drive} up={beat.up} width={w} height={h} /> : null}
          {countIn ? <Hop key={countIn} style={[s.count, disc, { left: w * 0.5 - card.count / 2 }]}><Txt role="number" align="center">{String(countIn)}</Txt></Hop> : null}
          {reps > 0 && seconds < 7 + reps * 9 + 1.2 ? <Hop key={`c${reps}`} style={[s.cheer, { backgroundColor: ui.ink }]}><Txt role="heading" tone="white">{CHEERS[reps - 1]}</Txt></Hop> : null}
          {settling ? <View style={s.feet} pointerEvents="none"><Txt role="meta" style={s.tag}>Feet flat here</Txt></View> : null}
        </>
      )}>
      <View style={s.reps} accessible accessibilityLabel={`${reps} of ${MINUTE_REPS} done`}>
        {Array.from({ length: MINUTE_REPS }, (_, i) => <Mark key={i} n={i} done={i < reps} now={i === beat.rep - 1} />)}
      </View>
      {paused ? (
        <>
          <Button label="Carry on" icon="play" onPress={() => setPaused(false)} testID="on4-resume" />
          <View style={s.pair}>
            <View style={s.grow}><Out pill label="I don’t feel well" onPress={unwell} testID="on4-unwell" /></View>
            <View style={s.grow}><Out pill label="Not for me" onPress={finish} testID="on4-not-for-me" /></View>
          </View>
        </>
      ) : (
        <>
          <View style={s.pair}>
            <View style={s.grow}><Button kind="soft" label={easier ? 'Try standing' : 'Make it easier'} style={s.tight} onPress={() => set({ move: easier ? 'stand' : 'reach' })} testID="on4-make-easier" /></View>
            <View style={s.grow}><Button label="Pause" icon="pause" style={s.tight} onPress={() => setPaused(true)} testID="on4-pause" /></View>
          </View>
          <View style={s.outs}>
            <Out label="Show me how" onPress={how} testID="on4-how" />
            <Out label="That’s enough for me" onPress={finish} testID="on4-enough" />
          </View>
        </>
      )}
    </Scene>
  );
}

/** One repetition on the crest: it fills, jumps and wears the colour of the band it added. */
function Mark({ n, done, now }: { n: number; done: boolean; now: boolean }) {
  const ui = useUi();
  const v = useSharedValue(1);
  useEffect(() => {
    if (!done || ui.reduce) return;
    v.value = withSequence(withTiming(0.7, { duration: 90, reduceMotion: ReduceMotion.Never }), withSpring(1, { mass: 1, stiffness: 340, damping: 9, reduceMotion: ReduceMotion.Never }));
  }, [done, ui.reduce, v]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - v.value) * 20 }, { scale: v.value }] }));
  return (
    <Reanimated.View style={[s.mark, { marginTop: Math.abs(n - 2.3) * Math.abs(n - 2.3) * 3, backgroundColor: done ? ui.ink : now ? stripe.gold : white, borderColor: done ? stripe[EARNED[n]] : now ? ui.ink : state.line, borderWidth: done ? card.ring : now ? edge.bold : edge.thin }, motion]}>
      {done ? <Icon name="check" size={20} color={white} /> : <Txt role="strong">{String(n + 1)}</Txt>}
    </Reanimated.View>
  );
}

/** Rides the stripe up and down: which way to go now, and how fast. */
function Pace({ drive, up, width, height }: { drive: SharedValue<number>; up: boolean; width: number; height: number }) {
  const ui = useUi();
  const motion = useAnimatedStyle(() => {
    const a = pointAt(MINUTE_REST, 0.88), b = pointAt(MINUTE_UP, 0.88);
    const x = a[0] + (b[0] - a[0]) * drive.value, y = a[1] + (b[1] - a[1]) * drive.value;
    return { transform: [{ translateX: Math.min(width - card.dot - 6, x * width - card.dot / 2) }, { translateY: y * height - card.dot / 2 }] };
  });
  const turn = useSharedValue(up ? -90 : 90);
  useEffect(() => { turn.value = ui.reduce ? (up ? -90 : 90) : withSpring(up ? -90 : 90, { mass: 1, stiffness: 190, damping: 13, reduceMotion: ReduceMotion.Never }); }, [turn, up, ui.reduce]);
  const point = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  return <Reanimated.View pointerEvents="none" style={[s.pace, { backgroundColor: ui.ink }, motion]}><Reanimated.View style={point}><Icon name="arrow-right" size={24} color={white} /></Reanimated.View></Reanimated.View>;
}

function Clock({ seconds }: { seconds: number }) {
  const ui = useUi();
  const left = Math.max(0, Math.ceil(MINUTE_SECONDS - seconds));
  const r = 32, around = 2 * Math.PI * r;
  return (
    <View style={s.clock} accessible accessibilityLabel={`${left} seconds left`}>
      <Svg width={size.s76} height={size.s76} style={StyleSheet.absoluteFill}>
        <Circle cx={38} cy={38} r={r} stroke={ui.easier ? state.line : white} strokeWidth={9} fill={state.veil} />
        <Circle cx={38} cy={38} r={r} stroke={stripe.ember} strokeWidth={9} fill="none" strokeLinecap="round" strokeDasharray={[around, around]} strokeDashoffset={around * (1 - Math.max(0.004, seconds / MINUTE_SECONDS))} transform="rotate(-90 38 38)" />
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
  reps: { flexDirection: 'row', justifyContent: 'center', gap: sp.s12, marginBottom: sp.s4 },
  mark: { width: card.mark, height: card.mark, borderRadius: round.pill, alignItems: 'center', justifyContent: 'center' },
  pair: { flexDirection: 'row', gap: sp.s8, flexWrap: 'wrap' },
  grow: { flexGrow: 1 },
  tight: { paddingHorizontal: sp.s12 },
  outs: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' },
  count: { position: 'absolute', top: sp.s4, minWidth: card.count, minHeight: card.count, borderRadius: round.pill },
  cheer: { position: 'absolute', top: sp.s4, left: size.gutter, borderRadius: round.pill, paddingHorizontal: sp.s20, paddingVertical: sp.s10 },
  feet: { position: 'absolute', right: sp.s16, bottom: sp.s4, maxWidth: card.feet },
  tag: { textAlign: 'center' },
  pace: { position: 'absolute', left: 0, top: 0, width: card.dot, height: card.dot, borderRadius: card.dot / 2, alignItems: 'center', justifyContent: 'center' },
});
