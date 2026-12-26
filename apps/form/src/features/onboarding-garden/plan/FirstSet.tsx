// The guided first set. One big flower, one petal per rep. The figure and the current cue stay in view the whole time,
// nobody is hurried, and the last petal opens the whole flower. Always bodyweight: no one has warmed up yet.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, Easing, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../../shared/icons';
import { BloomFlower } from '../garden/BloomFlower';
import type { Move } from '../model';
import type { StepProps, StepView } from '../steps/types';
import { layout as L, palettes, space, type FlowerKind } from '../tokens';
import { ActButton, QuietButton, RoundButton, Txt, useGardenUi } from '../ui';
import { Arch } from './Arch';
import { figureFor } from './figures';
import { MoveFigure } from './MoveFigure';
import { corners } from './parts';
import { plan as P, planMotion as M } from './plantokens';
import { dayOf, easySet, flowerOf, trialFor, type EasySet } from './words';

/** Kept outside the screen so leaving and coming back never loses the time, just as the flow keeps the reps. */
const clock: { from: number | null; to: number | null; shown: boolean } = { from: null, to: null, shown: true };

type Current = Readonly<{ move: Move; set: EasySet; flower: FlowerKind; day: string }>;
function current(props: Pick<StepProps, 'answers'>): Current | null {
  const trial = trialFor(props.answers);
  if (!trial) return null;
  return { move: trial.move, set: easySet(trial.move), flower: flowerOf(props.answers, trial.index), day: dayOf(trial.workout) };
}

/* ---------------- sky: name, cue, quiet timer ---------------- */

function Sky(props: StepProps) {
  const now = current(props);
  const { reps } = props.session;
  if (!now) return <Txt role="title" accessibilityRole="header">On hold until checked</Txt>;
  if (reps >= now.set.total) {
    return (
      <View style={s.sky}>
        <Txt role="title" accessibilityRole="header" testID="garden-set-done">First set done</Txt>
        <Txt accessibilityLiveRegion="polite">{`Well done. That was one easy set of ${now.move.name.toLowerCase()}${took()}.`}</Txt>
      </View>
    );
  }
  const cue = now.move.cues[reps % now.move.cues.length];
  return (
    <View style={s.sky}>
      <View style={s.titleRow}>
        <Txt role="title" accessibilityRole="header" style={s.fill}>{now.move.name}</Txt>
        <Timer running={reps > 0} />
      </View>
      <Txt role="strong" accessibilityLiveRegion="polite" testID="garden-cue">{cue}</Txt>
    </View>
  );
}

/** Quiet and optional: it only begins with the first rep, and a tap puts it away. */
function Timer({ running }: { running: boolean }) {
  const { color } = useGardenUi();
  const [shown, setShown] = useState(clock.shown);
  const [, tick] = useState(0);
  if (!running) { clock.from = null; clock.to = null; }
  if (running && clock.from === null) clock.from = Date.now();
  useEffect(() => {
    if (!running || !shown) return undefined;
    const id = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [running, shown]);
  if (!running) return null;
  const seconds = Math.floor(((clock.to ?? Date.now()) - (clock.from ?? Date.now())) / 1000);
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  return (
    <Pressable testID="garden-timer" accessibilityRole="button" accessibilityLabel={shown ? `Time so far, ${time}. Tap to hide` : 'Show the time'} onPress={() => { clock.shown = !shown; setShown(!shown); }} style={s.timer}>
      <Icon name="timer" size="inline" color={color.ink} />
      {shown ? <Txt role="label">{time}</Txt> : null}
    </Pressable>
  );
}

/* ---------------- on the ground: the figure ---------------- */

function Over(props: StepProps) {
  const { reduceMotion, clear, color } = useGardenUi();
  const now = current(props);
  const { width, windowHeight } = props.size;
  if (!now || props.session.reps >= now.set.total) return null;
  const figure = figureFor(now.move, props.answers);
  // The rig's floor line sits a little above its own bottom edge; let that edge sink into the ground.
  const size = Math.min(width * 0.68, windowHeight * 0.96);
  const show = (across: number, hold?: 'start' | 'finish') => (
    <View key={hold ?? 'moving'} style={s.under}>
      <View style={[s.arch, { bottom: -across * 0.012 }]}><Arch width={across * 1.12} outside={figure.outside} clear={clear} /></View>
      {hold ? <View style={[s.pose, corners([12, 8, 14, 9]), { top: -across * P.set1.poseLabel, backgroundColor: color.paper, borderColor: clear ? color.ink : color.seedEdge }]}><Txt role="label" align="center">{hold === 'start' ? 'Start' : 'Finish'}</Txt></View> : null}
      <View style={{ marginBottom: -across * 0.055 }}>
        <MoveFigure bare playing={!hold} hold={hold} figure={figure} size={across} label={`${now.move.name}, ${hold ?? 'shown moving'}`} />
      </View>
    </View>
  );
  const still = Math.min(size, width * 0.41);
  return (
    <View style={s.stage} pointerEvents="none" testID="garden-figure">
      {reduceMotion ? <View style={s.poses}>{show(still, 'start')}{show(still, 'finish')}</View> : show(size)}
    </View>
  );
}

/* ---------------- in the earth: the flower ---------------- */

function Earth(props: StepProps) {
  const { clear, reduceMotion, large } = useGardenUi();
  const now = current(props);
  const { session, size, updateSession } = props;
  const done = !!now && session.reps >= now.set.total;
  const nod = useSharedValue(0);
  const party = useSharedValue(0);
  const proud = useSharedValue(0);
  const breath = useSharedValue(0);
  const seen = useRef(session.reps);
  useEffect(() => {
    const before = seen.current;
    seen.current = session.reps;
    if (reduceMotion || session.reps <= before) return;
    nod.value = withSequence(withTiming(1, { duration: 70, reduceMotion: ReduceMotion.Never }), withSpring(0, { ...M.nod, reduceMotion: ReduceMotion.Never }));
    if (done) {
      const slow = { duration: M.proud.breathe, easing: Easing.inOut(Easing.sin), reduceMotion: ReduceMotion.Never };
      proud.value = 1;
      proud.value = withSpring(0, { damping: 15, stiffness: 40, mass: 1.2, reduceMotion: ReduceMotion.Never });
      breath.value = withDelay(M.proud.breathe / 2, withRepeat(withTiming(1, slow), -1, true));
      party.value = 0; party.value = withDelay(120, withTiming(1, { duration: P.set1.away, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never }));
    }
  }, [breath, done, nod, party, proud, reduceMotion, session.reps]);
  useEffect(() => { if (!done) { cancelAnimation(breath); breath.value = 0; } }, [breath, done]);
  const bow = useAnimatedStyle(() => ({ transform: [
    { scale: 1 - nod.value * (1 - P.set1.bow) + breath.value * M.proud.swell },
    { rotate: `${nod.value * -2.5 - proud.value * M.proud.turn + breath.value * M.proud.sway}deg` },
  ] }));
  if (!now) return <Txt tone="earth">There’s nothing to start today. Save your plan and it will be here when you’re ready.</Txt>;
  const { set, flower } = now;
  const across = Math.round(Math.min(size.width * (large ? P.set1.flowerShareLarge : P.set1.flowerShare), size.height >= L.window.tallFrom ? P.set1.flowerTall : size.height >= L.window.mediumFrom ? P.set1.flowerMedium : P.set1.flowerShort));
  const bloom = <BloomFlower kind={flower} size={across} petals={session.reps} total={set.total} clear={clear} reduceMotion={reduceMotion} />;
  return (
    <View style={s.earth}>
      <View style={s.flowerRow}>
        {done ? null : (
          <View style={s.beside} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${session.reps} of ${set.total} ${set.unit}`} testID="garden-count">
            <Txt role="count" tone="earth" align="center">{String(session.reps)}</Txt>
            <Txt role="small" tone="earth" align="center">{`of ${set.total}`}</Txt>
          </View>
        )}
        <Pressable disabled={done} accessibilityRole="button" accessibilityLabel={`${set.act}. Opens the next petal`} testID="garden-flower" onPress={() => rep(props, now)}>
          <Reanimated.View style={bow}>{bloom}</Reanimated.View>
          {reduceMotion ? null : <Petals at={party} size={across} kind={flower} clear={clear} />}
        </Pressable>
        {done ? null : (
          <View style={s.beside}>
            {session.reps > 0 ? <RoundButton label="Take one back" onPress={() => updateSession({ reps: session.reps - 1 })} testID="garden-undo"><Icon name="undo-2" size="nav" color={palettes[clear ? 'clear' : 'standard'].ink} /></RoundButton> : null}
            {session.reps > 0 ? <Txt role="small" tone="earth" accessibilityElementsHidden importantForAccessibility="no">Undo</Txt> : null}
          </View>
        )}
      </View>
      {done ? (
        <Txt tone="earth" align="center">{`${now.day}’s flower has begun to open. Finish the workout and it opens fully, and every set is kept in your history.`}</Txt>
      ) : <Txt role="small" tone="earth" align="center">{session.reps ? 'Go at your own pace.' : `Bodyweight only, as you haven’t warmed up yet. ${set.lead}`}</Txt>}
    </View>
  );
}

/** The time is only worth saying once it is a real set, not a few quick taps to see what happens. */
function took(): string {
  const ms = clock.from && clock.to ? clock.to - clock.from : 0;
  return ms >= P.set1.timed ? `, in ${spoken(ms)}` : '';
}

function spoken(ms: number): string {
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds} seconds`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes} min ${seconds % 60} s`;
}

function rep({ session, updateSession, breeze }: StepProps, now: Current) {
  const reps = Math.min(now.set.total, session.reps + 1);
  if (reps === session.reps) return;
  const done = reps >= now.set.total;
  if (done) clock.to = Date.now();
  updateSession(done ? { reps, bloomed: true } : { reps });
  if (done || reps % 3 === 0) breeze();
}

const LOOSE = Array.from({ length: 5 }, (_, i) => ({ angle: Math.PI * (0.96 + (i / 4) * 1.08), far: 0.62 + ((i * 37) % 10) / 26, spin: ((i * 53) % 7) * 22 - 66 }));

/** Five loose petals let go by the finished flower. They leave from its top and sides, clear of the words, and nothing waits for them. */
function Petals({ at, size, kind, clear }: { at: SharedValue<number>; size: number; kind: FlowerKind; clear: boolean }) {
  return <View pointerEvents="none" style={[s.petals, { left: size / 2, top: size / 2 }]}>{LOOSE.map((one, i) => <Loose key={i} at={at} size={size} color={palettes[clear ? 'clear' : 'standard'].flower[kind][i % 2]} {...one} />)}</View>;
}

function Loose({ at, size, color, angle, far, spin }: { at: SharedValue<number>; size: number; color: string; angle: number; far: number; spin: number }) {
  const petal = size * 0.14;
  const moved = useAnimatedStyle(() => {
    const p = at.value;
    const out = size * (0.34 + far * p * 0.3);
    return {
      opacity: p <= 0.01 || p >= 0.99 ? 0 : Math.min(1, (1 - p) * 3),
      transform: [{ translateX: Math.cos(angle) * out - petal / 2 }, { translateY: Math.sin(angle) * out + p * size * 0.26 - petal / 2 }, { rotate: `${spin * p + (angle * 180) / Math.PI}deg` }],
    };
  });
  return (
    <Reanimated.View style={[s.loose, moved]}>
      <Svg width={petal} height={petal} viewBox="0 0 20 20"><Path d="M1 10 C5 3 11 3.4 19 9.4 C12 16.6 5 16.8 1 10 Z" fill={color} /></Svg>
    </Reanimated.View>
  );
}

/* ---------------- footer ---------------- */

function Footer(props: StepProps) {
  const { session, updateSession, go } = props;
  const { large } = useGardenUi();
  const now = current(props);
  if (!now) return <ActButton label="Save my plan for later" icon="bookmark" onPress={() => go('save')} testID="garden-keep" />;
  if (session.reps >= now.set.total) {
    return (
      <View style={large ? s.footStack : s.foot}>
        <ActButton label="Save my plan" onPress={() => go('save')} testID="garden-keep" />
        <QuietButton label="Do it again" onPress={() => { clock.from = null; clock.to = null; updateSession({ reps: 0 }); }} testID="garden-again" />
      </View>
    );
  }
  return (
    <View style={large ? s.footStack : s.foot}>
      <ActButton label={now.set.act} onPress={() => rep(props, now)} style={s.big} testID="garden-rep" />
      <QuietButton label="Stop here" hint="Keeps what you’ve done" onPress={() => go('save')} testID="garden-stop" />
    </View>
  );
}

export const firstSet: StepView = { Sky, Over, Earth, Footer };

const s = StyleSheet.create({
  fill: { flex: 1 },
  sky: { gap: space.s4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  timer: { minHeight: L.target, minWidth: L.target, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: space.s6 },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  under: { alignItems: 'center' },
  poses: { flexDirection: 'row', gap: space.s20 },
  pose: { position: 'absolute', zIndex: 1, borderWidth: P.hair, paddingHorizontal: P.stake.padX, paddingVertical: P.stake.padY },
  arch: { position: 'absolute', alignSelf: 'center' },
  earth: { alignItems: 'center', gap: space.s8 },
  flowerRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', justifyContent: 'center' },
  beside: { flex: 1, minWidth: L.target, alignItems: 'center', justifyContent: 'center' },
  petals: { position: 'absolute' },
  loose: { position: 'absolute', left: 0, top: 0 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: space.s10 },
  footStack: { gap: space.s8 },
  big: { minHeight: P.set1.act },
});
