// The guided first set. The figure and the current cue stay in view the whole time, and one large flower opens a little
// with each repetition. Nobody is hurried. Always bodyweight, because no one has warmed up yet.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { Icon } from '../../shared/icons';
import { BloomFlower } from '../garden/BloomFlower';
import type { Move } from '../model';
import type { StepProps, StepView } from '../steps/types';
import { layout as L, palettes, space, type FlowerKind } from '../tokens';
import { ActButton, QuietButton, RoundButton, Txt, useGardenUi } from '../ui';
import { Arch } from './Arch';
import { figureFor } from './figures';
import { MoveFigure } from './MoveFigure';
import { Steady } from './parts';
import { plan as P, planMotion as M } from './plantokens';
import { dayOf, doneLine, easySet, flowerOf, trialFor, type EasySet } from './words';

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
        <Txt accessibilityLiveRegion="polite">{`${doneLine(now.move)}${took()}`}</Txt>
      </View>
    );
  }
  return (
    <View style={s.sky}>
      <View style={s.titleRow}>
        <Txt role="title" accessibilityRole="header" style={s.fill}>{now.move.name}</Txt>
        <Timer running={reps > 0} />
      </View>
      <Steady role="strong" lines={now.move.cues} shown={reps % now.move.cues.length} testID="garden-cue" />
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
      {hold ? <View style={[s.pose, { top: -across * P.set1.poseLabel, backgroundColor: color.paper, borderColor: clear ? color.ink : color.seedEdge }]}><Txt role="label" align="center">{hold === 'start' ? 'Start' : 'Finish'}</Txt></View> : null}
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
  const { clear, color, reduceMotion, large } = useGardenUi();
  const now = current(props);
  const { session, size, updateSession } = props;
  const done = !!now && session.reps >= now.set.total;
  const press = useSharedValue(0);
  const warm = useSharedValue(done ? 1 : 0);
  const seen = useRef(session.reps);
  useEffect(() => {
    const before = seen.current;
    seen.current = session.reps;
    const never = { reduceMotion: ReduceMotion.Never };
    warm.value = reduceMotion ? (done ? 1 : 0) : withTiming(done ? 1 : 0, { duration: M.warm, easing: Easing.inOut(Easing.quad), ...never });
    if (reduceMotion || session.reps <= before) return;
    press.value = withSequence(withTiming(1, { duration: M.press.down, ...never }), withTiming(0, { duration: M.press.up, easing: Easing.out(Easing.cubic), ...never }));
  }, [done, press, reduceMotion, session.reps, warm]);
  const dip = useAnimatedStyle(() => ({ transform: [{ scale: 1 - press.value * (1 - P.set1.press) }] }));
  const light = useAnimatedStyle(() => ({ opacity: warm.value }));
  if (!now) return <Txt tone="earth">There’s nothing to start today. Save your plan and it will be here when you’re ready.</Txt>;
  const { set, flower } = now;
  const across = Math.round(Math.min(size.width * (large ? P.set1.flowerShareLarge : P.set1.flowerShare), size.height >= L.window.tallFrom ? P.set1.flowerTall : size.height >= L.window.mediumFrom ? P.set1.flowerMedium : P.set1.flowerShort));
  const glow = across * P.set1.glow;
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
        <Pressable disabled={done} accessibilityRole="button" accessibilityLabel={`${set.act}. Counts one`} testID="garden-flower" onPress={() => rep(props, now)}>
          <Reanimated.View pointerEvents="none" style={[s.light, { left: (across - glow) / 2, top: (across - glow) / 2 }, light]}><Light size={glow} color={color.sunHalo} /></Reanimated.View>
          <Reanimated.View style={[s.bloom, dip]}>{bloom}</Reanimated.View>
        </Pressable>
        {done ? null : (
          <View style={s.beside}>
            {session.reps > 0 ? <RoundButton label="Take one back" onPress={() => updateSession({ reps: session.reps - 1 })} testID="garden-undo"><Icon name="undo-2" size="nav" color={palettes[clear ? 'clear' : 'standard'].ink} /></RoundButton> : null}
            {session.reps > 0 ? <Txt role="small" tone="earth" accessibilityElementsHidden importantForAccessibility="no">Undo</Txt> : null}
          </View>
        )}
      </View>
      {done ? (
        <Txt tone="earth" align="center">{`The full workout is planned for ${now.day}. Finish it and ${now.day}’s flower opens fully. Every set is kept in your history.`}</Txt>
      ) : <Steady role="small" tone="earth" align="center" lines={[`Bodyweight only, because you haven’t warmed up. ${set.lead}`, 'Go at your own pace.']} shown={session.reps ? 1 : 0} />}
    </View>
  );
}

/** The time is only worth saying once it is a real set, not a few quick taps to see what happens. */
function took(): string {
  const ms = clock.from && clock.to ? clock.to - clock.from : 0;
  return ms >= P.set1.timed ? ` It took ${spoken(ms)}.` : '';
}

function spoken(ms: number): string {
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds} seconds`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes} min ${seconds % 60} s`;
}

function rep({ session, updateSession }: StepProps, now: Current) {
  const reps = Math.min(now.set.total, session.reps + 1);
  if (reps === session.reps) return;
  const done = reps >= now.set.total;
  if (done) clock.to = Date.now();
  updateSession(done ? { reps, bloomed: true } : { reps });
}

/** Soft light behind the finished flower. */
function Light({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <RadialGradient id="garden-set-light" cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">
          <Stop offset="0.3" stopColor={color} stopOpacity={1} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={50} cy={50} rx={50} ry={50} fill="url(#garden-set-light)" />
    </Svg>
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
        <QuietButton label="Repeat it" onPress={() => { clock.from = null; clock.to = null; updateSession({ reps: 0 }); }} testID="garden-again" />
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
  /** Always as tall as the timer, so the picture keeps still when it appears. */
  titleRow: { minHeight: L.target, marginTop: -space.s6, marginBottom: -space.s6, flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  timer: { minHeight: L.target, minWidth: L.target, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: space.s6 },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  under: { alignItems: 'center' },
  poses: { flexDirection: 'row', gap: space.s20 },
  pose: { position: 'absolute', zIndex: 1, borderWidth: P.hair, borderRadius: P.stake.radius, paddingHorizontal: P.stake.padX, paddingVertical: P.stake.padY },
  arch: { position: 'absolute', alignSelf: 'center' },
  earth: { alignItems: 'center', gap: space.s8 },
  flowerRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', justifyContent: 'center' },
  beside: { flex: 1, minWidth: L.target, alignItems: 'center', justifyContent: 'center' },
  light: { position: 'absolute' },
  /** The stem goes down into the earth here, before it reaches the words. */
  bloom: { overflow: 'hidden' },
  foot: { flexDirection: 'row', alignItems: 'center', gap: space.s10 },
  footStack: { gap: space.s8 },
  big: { minHeight: P.set1.act },
});
