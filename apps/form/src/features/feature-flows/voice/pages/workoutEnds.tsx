// Either end of the workout. Before: what is in it, down one line, and nothing starts by itself. After: the sun
// comes up behind the figure and opens one ray for every set, while the numbers grow in place. Stopping early is
// met more quietly, since it may follow a hard moment: the same slow sunrise, without the rays.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Line, Path } from 'react-native-svg';
import { PaperFigure } from '../../../shared/illustration';
import { haptic, motionEasing, timingConfig } from '../../../shared/motion';
import { AnimatedNumber } from '../../../shared/motionPrimitives';
import { useReduceMotion } from '../../../shared/motionProvider';
import { LinkAction, T, useFlowEnv, useTextPoints } from '../../kit';
import { Target, useStage, type PageProps } from '../contract';
import { currentSet, loadWords, MOVES, setTotals, targets, type AppState } from '../model';
import { Deal, Turn } from '../turn';
import { unlogSet } from './workoutActive';
import { amountWords, HeldFigure } from './workoutFigure';
import { carryOn, useRun, workedMinutes } from './workoutRest';
import { workout as w } from './workout.tokens';

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, pointerEvents: 'none' as const };

/* ---------------- ready ---------------- */

export function ReadyWorkout({ app }: PageProps) {
  const reduce = useReduceMotion();
  const { compact, large } = useFlowEnv();
  const r = w.ready;
  const stone = compact ? r.stoneCompact : r.stone;
  const { blocks, title, minutes } = app.workout;
  const [heights, setHeights] = useState<Readonly<Record<string, number>>>({});
  const hero = compact ? r.heroCompact : r.hero;
  const first = MOVES[blocks[0]?.move ?? 'goblet-squat'].movement;
  // The line runs from the middle of the first mark to the middle of the last.
  const inset = (index: number) => (heights[blocks[index]?.id ?? ''] ?? stone) / 2;
  return (
    <View testID="voice-ready" style={{ gap: compact ? w.gap.page : w.gap.wide }}>
      <View style={s.readyHead}>
        <View style={s.readyWords}>
          <T role="meta" tone="secondary">Today, about {minutes} minutes</T>
          <T role={compact ? 'exerciseTitle' : 'pageTitle'} accessibilityRole="header">{title}</T>
          <T>Here’s what’s in it. Start whenever you’re ready.</T>
        </View>
        {large ? null : (
          <View style={[s.hero, { width: hero, height: hero }]}>
            <Svg {...hidden} width={hero} height={hero} viewBox={`0 0 ${w.stage.box} ${w.stage.box}`} style={StyleSheet.absoluteFill}><Path d={w.stage.blobs.hinge} fill={w.color.blob} /></Svg>
            {reduce ? <HeldFigure movement={first} size={hero * r.heroFigure} /> : <PaperFigure decorative movement={first} state="demo" size={hero * r.heroFigure} />}
          </View>
        )}
      </View>
      <View style={{ gap: compact ? w.gap.pageCompact : w.gap.page }}>
        <View {...hidden} style={[s.line, { left: (stone - r.stroke) / 2, top: inset(0), bottom: inset(blocks.length - 1) }]} />
        {blocks.map((block, index) => {
          const move = MOVES[block.move];
          const [one] = block.sets;
          const even = block.sets.every((set) => set.reps === one.reps && set.kg === one.kg && set.move === one.move);
          const sets = even ? `${block.sets.length} sets of ${one.reps}` : `${block.sets.length} sets, ${block.sets.map((set) => set.reps).join(', ')} reps`;
          return (
            <Deal key={block.id} index={index}>
              <View onLayout={({ nativeEvent }) => { const { height } = nativeEvent.layout; setHeights((now) => (now[block.id] === height ? now : { ...now, [block.id]: height })); }}>
                <Target id={targets.block(block.id)}>
                  <Turn face={`${block.move}|${sets}|${one.kg}`}>
                    <View accessible accessibilityLabel={`${move.name}, ${sets}, ${loadWords(one.kg)}`} style={s.readyRow}>
                      <View style={[s.stone, { width: stone, height: stone }, index ? s.stoneNext : s.stoneFirst]}>
                        <HeldFigure movement={move.movement} size={stone * r.figure} />
                      </View>
                      <View style={s.readyWords}>
                        <T role="bodyStrong">{move.name}</T>
                        <T role="meta" tone="secondary">{amountWords(sets, one.kg, large)}</T>
                      </View>
                    </View>
                  </Turn>
                </Target>
              </View>
            </Deal>
          );
        })}
      </View>
    </View>
  );
}

/* ---------------- finished ---------------- */

const AnimatedLine = Animated.createAnimatedComponent(Line);

/** One set's ray. It is drawn outward from the sun once, in its turn, and stays. */
function Ray({ clock, index, count, size, width }: { clock: SharedValue<number>; index: number; count: number; size: number; width: number }) {
  const r = w.finish.rays;
  const angle = ((count > 1 ? (index / (count - 1)) * 2 - 1 : 0) * r.spread * Math.PI) / 180;
  const at = (share: number) => ({ x: size / 2 + Math.sin(angle) * size * share, y: size / 2 - Math.cos(angle) * size * share });
  const from = at(r.from);
  const to = at(r.from + r.long);
  const long = size * r.long;
  const drawn = useAnimatedProps(() => {
    const p = Math.min(1, Math.max(0, (clock.value - index * r.step) / r.draw));
    const out = 1 - Math.pow(1 - p, 3);
    return { strokeDashoffset: long * (1 - out), strokeOpacity: Math.min(1, p * 6) };
  });
  return <AnimatedLine x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke={w.color.ray} strokeWidth={width} strokeLinecap="round" strokeDasharray={[long, long + width * 2]} animatedProps={drawn} />;
}

/** The sun rises behind a paper hill, with the figure standing tall in front of it. `rays` is one for each set. */
function Sunrise({ height, rays, label }: { height: number; rays: number; label: string }) {
  const reduce = useReduceMotion();
  const { compact } = useFlowEnv();
  const d = w.finish.dawn;
  const r = w.finish.rays;
  const up = useSharedValue(reduce ? 1 : 0);
  const all = rays * r.step + r.draw;
  const clock = useSharedValue(reduce ? all : 0);
  /** Once the last ray is out, the light swells a little and settles. */
  const bloom = useSharedValue(0);
  useEffect(() => {
    if (reduce) { up.value = 1; clock.value = all; return; }
    up.value = withTiming(1, timingConfig(d.rise, false, motionEasing.inOut));
    clock.value = withDelay(r.after, withTiming(all, timingConfig(all, false, motionEasing.linear)));
    if (rays) bloom.value = withDelay(r.after + all - r.draw, withSequence(withTiming(1, timingConfig(r.bloomIn, false)), withTiming(0, timingConfig(r.bloomOut, false, motionEasing.inOut))));
    // Plays once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const middle = height * d.middle;
  const sun = height * (rays ? d.sunRayed : d.sun);
  const glow = height * d.glow;
  const low = height * d.low;
  const risen = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * low }] }));
  const lit = useAnimatedStyle(() => ({ opacity: up.value, transform: [{ translateY: (1 - up.value) * low }, { scale: d.from + (1 - d.from) * up.value + bloom.value * r.bloom }] }));
  const ground = height * d.horizon;
  return (
    <View style={[s.sunrise, { width: height * d.wide, height }]}>
      <View {...hidden} style={[s.sky, { height: ground }]}>
        <Animated.View style={[s.disc, s.discSoft, { width: glow, height: glow, top: middle - glow / 2 }, lit]} />
        <Animated.View style={[s.disc, s.discWarm, { width: sun, height: sun, top: middle - sun / 2 }, risen]} />
        {rays ? (
          <Animated.View style={[s.disc, { top: middle - height / 2 }, risen]}>
            <Svg width={height} height={height}>
              {Array.from({ length: rays }, (_unused, index) => <Ray key={index} clock={clock} index={index} count={rays} size={height} width={compact ? r.widthCompact : r.width} />)}
            </Svg>
          </Animated.View>
        ) : null}
      </View>
      <Svg {...hidden} width="100%" height={height * d.hill} viewBox={`0 0 ${d.box[0]} ${d.box[1]}`} preserveAspectRatio="none" style={[s.hill, { top: ground - height * d.hill * d.crest }]}>
        <Path d={d.ground} fill={w.color.stoneGreen} />
      </Svg>
      <View style={[s.figure, { bottom: height - ground - height * d.sink }]}>
        <PaperFigure movement="stand" state="still" size={height * w.finish.figure} label={label} />
      </View>
    </View>
  );
}

/** One number of the three. It comes up into place while it counts. */
function Tally({ index, value, unit, tone, format }: { index: number; value: number; unit: string; tone: string; format?: (n: number) => string }) {
  const reduce = useReduceMotion();
  const { compact, large } = useFlowEnv();
  const k = w.finish.tally;
  const role = index > 0 ? 'exerciseTitle' : 'pageTitle';
  const points = useTextPoints(role);
  const p = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { p.value = reduce ? 1 : withDelay(k.after + index * k.step, withSpring(1, w.motion.glide)); }, [p, reduce, index, k]);
  const landed = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, p.value * 1.6)), transform: [{ translateY: (1 - p.value) * k.rise }] }));
  // With large text the weight has a row to itself.
  const room = large && !index ? s.tallyRow : { flexGrow: index ? 1 : k.wide, flexBasis: 0 };
  return (
    <Animated.View accessible accessibilityLabel={`${format ? format(value) : value} ${unit}`} style={[s.tally, room, { minHeight: compact ? k.minHeightCompact : k.minHeight, backgroundColor: tone }, landed]}>
      <AnimatedNumber value={value} from={0} durationMs={w.finish.count} role={role} format={format} style={points} />
      <T role="meta" style={s.middle}>{unit}</T>
    </Animated.View>
  );
}

const thousands = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const words = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

const lifted = (app: AppState) => app.workout.blocks.flatMap((block) => block.sets).filter((set) => set.done).reduce((sum, set) => ({ kg: sum.kg + set.reps * (set.kg ?? 0), reps: sum.reps + set.reps }), { kg: 0, reps: 0 });

export function FinishedWorkout({ app, update }: PageProps) {
  const run = useRun();
  const { changed, undo } = useStage();
  const { compact, large, height: tall } = useFlowEnv();
  const f = w.finish;
  const { done } = setTotals(app);
  const early = currentSet(app) !== null;
  const { kg, reps } = lifted(app);
  const minutes = workedMinutes();
  useEffect(() => {
    haptic(early ? 'light' : 'success');
    // Once, on arriving here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const upcoming = app.week.slice(app.week.findIndex((day) => day.today) + 1).find((day) => day.item);
  const count = words[done] ?? String(done);
  const title = !early ? 'You did every set.' : done ? 'That’s a good day’s work.' : 'You turned up. That counts.';
  const line = !early ? `${done} sets done, with a ray for each one.` : done ? `${count} ${done === 1 ? 'set' : 'sets'} done, and every one counts. Rest up.` : 'Rest up. Your workout will be here when you want it.';
  const numbers = [
    kg > 0 ? { value: kg, unit: 'kg lifted', tone: w.color.stoneWarm, format: thousands } : { value: reps, unit: 'reps', tone: w.color.stoneWarm, format: thousands },
    { value: done, unit: done === 1 ? 'set' : 'sets', tone: w.color.stoneAqua, format: undefined },
    { value: minutes, unit: minutes === 1 ? 'minute' : 'minutes', tone: w.color.stoneGreen, format: undefined },
  ];
  const { lastLogged } = run;
  return (
    <View testID="voice-finished" style={{ gap: compact ? w.gap.page : w.gap.wide }}>
      <Target id={targets.finish}>
        <View style={{ gap: w.gap.page }}>
          <Sunrise height={tall < w.shortBelow ? f.stageShort : compact || large ? f.stageCompact : f.stage} rays={early ? 0 : done}
            label={early ? 'The paper figure stands at ease as the sun comes up' : `The paper figure stands tall in front of the sun, with ${done} rays around it`} />
          <View style={s.finishWords}>
            <T role={compact ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header" style={s.middle}>{title}</T>
            <T style={s.middle}>{line}</T>
          </View>
          {done ? <View style={s.numbers}>{numbers.map((item, index) => <Tally key={item.unit} index={index} {...item} />)}</View> : null}
        </View>
      </Target>
      <View style={s.finishWords}>
        {early || lastLogged ? (
          <LinkAction testID="voice-finish-back" label={early ? 'Go back to my workout' : 'Undo that last set'} icon="undo-2" tone="secondary" style={s.middleLink}
            onPress={() => {
              // When the coach wrapped it up, its own undo also clears its note.
              if (early && changed) undo();
              else update((now) => (early || !lastLogged ? { ...now, workout: { ...now.workout, status: 'active' } } : unlogSet(now, lastLogged)));
              carryOn();
            }} />
        ) : null}
        {upcoming?.item ? <T role="meta" tone="secondary" style={s.middle}>Next up: {upcoming.item.title}, {upcoming.long}</T> : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  readyHead: { flexDirection: 'row', alignItems: 'center', gap: w.gap.tight },
  readyWords: { flex: 1, gap: w.gap.hair },
  hero: { alignItems: 'center', justifyContent: 'center' },
  readyRow: { flexDirection: 'row', alignItems: 'center', gap: w.ready.gap },
  line: { position: 'absolute', width: w.ready.stroke, borderRadius: w.capsule, backgroundColor: w.color.path },
  stone: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderRadius: w.capsule },
  stoneFirst: { backgroundColor: w.color.sun },
  stoneNext: { backgroundColor: w.color.blob },
  sunrise: { alignSelf: 'center' },
  sky: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', overflow: 'hidden' },
  disc: { position: 'absolute', borderRadius: w.capsule },
  discSoft: { backgroundColor: w.color.sunSoft },
  discWarm: { backgroundColor: w.color.sun },
  hill: { position: 'absolute', left: 0 },
  figure: { position: 'absolute', alignSelf: 'center' },
  finishWords: { alignItems: 'center', gap: w.gap.hair },
  middle: { textAlign: 'center' },
  middleLink: { alignSelf: 'center' },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', gap: w.gap.tight },
  tally: { padding: w.gap.tight, borderRadius: w.finish.tally.radius, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  tallyRow: { flexBasis: '100%' },
});
