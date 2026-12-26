// Either end of the workout. Before: what is in it, on a winding path of stones, and nothing starts by itself.
// After: the paper figure cheers, paper pieces fly up and settle round its feet, and the numbers grow in place.
// Stopping early is met more quietly, since it may follow a hard moment: the figure stands at ease while the sun
// comes up slowly behind it.
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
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
  const { compact, large, width: column, gutter } = useFlowEnv();
  const r = w.ready;
  const stone = compact ? r.stoneCompact : r.stone;
  const { blocks, title, minutes } = app.workout;
  const [heights, setHeights] = useState<Readonly<Record<string, number>>>({});
  const weave = (index: number) => (index % 2 && !large ? (compact ? r.weaveCompact : r.weave) : 0);
  const gap = compact ? w.gap.pageCompact : w.gap.page;
  // The path runs from stone to stone, down the left-hand side.
  const path = useMemo(() => {
    let y = 0;
    const centers = blocks.map((block, index) => {
      const height = heights[block.id] ?? stone;
      const center = [weave(index) + stone / 2, y + height / 2] as const;
      y += height + gap;
      return center;
    });
    return centers.slice(1).reduce((line, [x, at], index) => {
      const [px, py] = centers[index];
      const half = (at - py) / 2;
      return `${line} C${px} ${py + half} ${x} ${at - half} ${x} ${at}`;
    }, centers.length ? `M${centers[0][0]} ${centers[0][1]}` : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocks, heights, stone, gap, large]);
  const hero = compact ? r.heroCompact : r.hero;
  const first = MOVES[blocks[0]?.move ?? 'goblet-squat'].movement;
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
      <View style={{ gap }}>
        <Svg width={column - gutter * 2} height="100%" style={StyleSheet.absoluteFill} {...hidden}><Path d={path} stroke={w.color.path} strokeWidth={r.stroke} strokeLinecap="round" fill="none" /></Svg>
        {blocks.map((block, index) => {
          const move = MOVES[block.move];
          const [topLeft, topRight, bottomRight, bottomLeft] = r.cuts[index % r.cuts.length];
          const first = block.sets[0];
          const even = block.sets.every((set) => set.reps === first.reps && set.kg === first.kg && set.move === first.move);
          const sets = even ? `${block.sets.length} sets of ${first.reps}` : `${block.sets.length} sets, ${block.sets.map((set) => set.reps).join(', ')} reps`;
          return (
            <Deal key={block.id} index={index}>
              <View onLayout={({ nativeEvent }) => { const { height } = nativeEvent.layout; setHeights((now) => (now[block.id] === height ? now : { ...now, [block.id]: height })); }} style={{ marginLeft: weave(index) }}>
                <Target id={targets.block(block.id)}>
                  <Turn face={`${block.move}|${sets}|${first.kg}`}>
                    <View accessible accessibilityLabel={`${move.name}, ${sets}, ${loadWords(first.kg)}`} style={s.readyRow}>
                      <View style={[s.stone, { width: stone, height: stone, borderTopLeftRadius: topLeft, borderTopRightRadius: topRight, borderBottomRightRadius: bottomRight, borderBottomLeftRadius: bottomLeft }, index % 2 ? s.stoneAqua : s.stoneWarm]}>
                        <HeldFigure movement={move.movement} size={stone * r.figure} />
                      </View>
                      <View style={s.readyWords}>
                        <T role="bodyStrong">{move.name}</T>
                        <T role="meta" tone="secondary">{amountWords(sets, first.kg, large)}</T>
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

/** The quiet ending: a sun rising behind a paper hill, and the figure at ease in front of it. */
function Dawn({ height, figure }: { height: number; figure: number }) {
  const reduce = useReduceMotion();
  const d = w.finish.dawn;
  const up = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { up.value = reduce ? 1 : withTiming(1, timingConfig(d.rise, false, motionEasing.inOut)); }, [reduce, up, d.rise]);
  const sun = height * d.sun;
  const glow = height * d.glow;
  const low = height * d.low;
  const risen = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * low }] }));
  const lit = useAnimatedStyle(() => ({ opacity: up.value, transform: [{ translateY: (1 - up.value) * low }, { scale: d.from + (1 - d.from) * up.value }] }));
  const ground = height * d.horizon;
  return (
    <View style={{ width: height * d.wide, height }}>
      <View {...hidden} style={[s.sky, { height: ground }]}>
        <Animated.View style={[s.disc, s.discSoft, { width: glow, height: glow, top: (height * d.middle) - glow / 2 }, lit]} />
        <Animated.View style={[s.disc, s.discWarm, { width: sun, height: sun, top: (height * d.middle) - sun / 2 }, risen]} />
      </View>
      <Svg {...hidden} width="100%" height={height * d.hill} viewBox={`0 0 ${d.box[0]} ${d.box[1]}`} preserveAspectRatio="none" style={[s.hill, { top: ground - height * d.hill * d.crest }]}>
        <Path d={d.ground} fill={w.color.stoneGreen} />
      </Svg>
      <View style={[s.atEase, { bottom: height - ground - height * d.sink }]}>
        <PaperFigure movement="stand" state="still" size={figure} label="The paper figure stands at ease as the sun comes up" />
      </View>
    </View>
  );
}

/** Fixed scatter, so the pieces always land in the same friendly heap (and stay put under Reduce Motion). */
const SCATTER = Array.from({ length: w.finish.pieces }, (_unused, index) => {
  // Each piece gets a slot across the floor and is nudged off it, so the heap is even but never in rows.
  const chance = (salt: number) => { const wide = Math.sin((index + 1) * salt) * 43758.5453; return wide - Math.floor(wide); };
  const across = (index + 0.5 + (chance(12.9898) - 0.5) * 1.6) / w.finish.pieces;
  return {
    x: across * 2 - 1, up: 0.35 + chance(78.233) * 0.65, rest: chance(37.719), spin: (across < 0.5 ? -1 : 1) * (160 + chance(4.581) * 380),
    tone: Math.floor(chance(9.151) * w.color.paper.length), shape: Math.floor(chance(26.37) * 3), late: chance(53.17) * 0.2, tumble: 380 + chance(61.73) * 700,
  };
});

function Piece({ p, piece, width, height }: { p: SharedValue<number>; piece: (typeof SCATTER)[number]; width: number; height: number }) {
  const f = w.finish;
  const far = piece.x * width * f.spread;
  const high = piece.up * height * f.rise;
  const floor = height * (f.floor - piece.rest * f.band);
  const flown = useAnimatedStyle(() => {
    const at = Math.min(1, Math.max(0, (p.value - piece.late) / (1 - piece.late)));
    const out = 1 - Math.pow(1 - at, 3);
    // Up fast in the first third, then a slower, fluttering fall to its own spot by the figure's feet.
    const rising = Math.min(1, at / 0.3);
    const fall = Math.max(0, (at - 0.3) / 0.7);
    const eased = fall * fall * (3 - 2 * fall);
    const y = -high * (1 - (1 - rising) * (1 - rising)) + (high + floor) * eased;
    const flutter = Math.sin(at * Math.PI * 6 + piece.x * 4) * (1 - at) * 12;
    return {
      opacity: Math.min(1, at * 12),
      transform: [
        { translateX: far * out + flutter },
        { translateY: y },
        { rotate: `${piece.spin * at}deg` },
        { rotateX: `${(1 - at) * piece.tumble}deg` },
      ],
    };
  });
  return <Animated.View style={[s.piece, piece.shape === 1 ? s.pieceRound : piece.shape === 2 ? s.pieceStrip : null, { backgroundColor: w.color.paper[piece.tone] }, flown]} />;
}

function Stone({ index, value, unit, size, drop, tone, format }: { index: number; value: number; unit: string; size: number; drop: number; tone: string; format?: (n: number) => string }) {
  const reduce = useReduceMotion();
  const { fontScale, compact } = useFlowEnv();
  const role = index > 0 ? 'sectionTitle' : compact ? 'exerciseTitle' : 'pageTitle';
  const points = useTextPoints(role);
  const grow = 1 + Math.max(0, fontScale - 1) * w.finish.growWithText;
  const p = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { p.value = reduce ? 1 : withDelay(w.finish.stonePause + index * w.finish.stoneStep, withSpring(1, w.motion.turn)); }, [p, reduce, index]);
  const landed = useAnimatedStyle(() => ({ transform: [{ scale: p.value }, { rotate: `${(1 - p.value) * (index % 2 ? 24 : -24)}deg` }] }));
  return (
    <Animated.View accessible accessibilityLabel={`${format ? format(value) : value} ${unit}`} style={[s.number, { minWidth: size * grow, minHeight: size * grow, marginTop: drop, backgroundColor: tone }, landed]}>
      <AnimatedNumber value={value} from={0} durationMs={w.finish.count} role={role} format={format} style={points} />
      <T role="meta">{unit}</T>
    </Animated.View>
  );
}

const thousands = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const words = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

const lifted = (app: AppState) => app.workout.blocks.flatMap((block) => block.sets).filter((set) => set.done).reduce((sum, set) => ({ kg: sum.kg + set.reps * (set.kg ?? 0), reps: sum.reps + set.reps }), { kg: 0, reps: 0 });

export function FinishedWorkout({ app, update }: PageProps) {
  const reduce = useReduceMotion();
  const run = useRun();
  const { changed, undo } = useStage();
  const { compact, large, width: column, height: tall, gutter } = useFlowEnv();
  const small = compact || large;
  const f = w.finish;
  const { done } = setTotals(app);
  const early = currentSet(app) !== null;
  const { kg, reps } = lifted(app);
  const minutes = workedMinutes();
  const p = useSharedValue(reduce ? 1 : 0);
  const sun = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    haptic(early ? 'light' : 'success');
    if (reduce || early) { p.value = 1; sun.value = 1; return; }
    p.value = withTiming(1, timingConfig(f.flight, false, motionEasing.linear));
    sun.value = withSpring(1, w.motion.hop);
    // The celebration plays once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const risen = useAnimatedStyle(() => ({ transform: [{ scale: 0.5 + sun.value * 0.5 }] }));
  const sunSize = small ? f.sunCompact : f.sun;
  const stage = small ? f.stageCompact : f.stage;
  const calm = tall < w.shortBelow ? f.dawn.shareShort : f.dawn.share;
  const stones = compact ? f.stonesCompact : f.stones;
  const upcoming = app.week.slice(app.week.findIndex((day) => day.today) + 1).find((day) => day.item);
  const count = words[done] ?? String(done);
  const title = !early ? 'You did the whole thing!' : done ? 'That’s a good day’s work.' : 'You turned up. That counts.';
  const line = !early ? 'Every set, start to finish. Enjoy how that feels.' : done ? `${count} ${done === 1 ? 'set' : 'sets'} done, and every one counts. Rest up.` : 'Rest up. Your workout will be here when you want it.';
  const numbers = [
    kg > 0 ? { value: kg, unit: 'kg lifted', tone: w.color.stoneWarm, format: thousands } : { value: reps, unit: 'reps', tone: w.color.stoneWarm, format: thousands },
    { value: done, unit: done === 1 ? 'set' : 'sets', tone: w.color.stoneAqua, format: undefined },
    { value: minutes, unit: minutes === 1 ? 'minute' : 'minutes', tone: w.color.stoneGreen, format: undefined },
  ];
  const lastLogged = run.lastLogged;
  // Half the pieces fly behind the figure and half in front.
  const pieces = SCATTER.map((piece, index) => <Piece key={index} p={p} piece={piece} width={column - gutter} height={stage} />);
  return (
    <View testID="voice-finished" style={{ gap: compact ? w.gap.page : w.gap.wide }}>
      <Target id={targets.finish}>
        <View style={{ gap: compact ? w.gap.tight : w.gap.page }}>
          {early ? <View style={s.party}><Dawn height={stage * calm} figure={(small ? f.figureCompact : f.figure) * calm} /></View> : <View style={[s.party, { height: stage }]}>
            <Animated.View {...hidden} style={[s.partySun, { width: sunSize, height: sunSize }, risen]} />
            <View {...hidden} style={s.burst}>{pieces.filter((_piece, index) => index % 2)}</View>
            <PaperFigure movement="stand" state="celebrate" size={small ? f.figureCompact : f.figure} label="The paper figure cheers with both arms up" />
            <View {...hidden} style={s.burst}>{pieces.filter((_piece, index) => !(index % 2))}</View>
          </View>}
          <View style={s.finishWords}>
            <T role={compact ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header" style={s.middle}>{title}</T>
            <T style={s.middle}>{line}</T>
          </View>
          {done ? (
            <View style={s.numbers}>
              {numbers.map((item, index) => <Stone key={item.unit} index={index} {...item} {...stones[index]} />)}
            </View>
          ) : null}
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
  stone: { alignItems: 'center', justifyContent: 'center', boxShadow: w.shadow.round },
  stoneWarm: { backgroundColor: w.color.sun },
  stoneAqua: { backgroundColor: w.color.blob },
  party: { alignItems: 'center', justifyContent: 'center' },
  partySun: { position: 'absolute', borderRadius: w.capsule, backgroundColor: w.color.sun },
  sky: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', overflow: 'hidden' },
  disc: { position: 'absolute', borderRadius: w.capsule },
  discSoft: { backgroundColor: w.color.sunSoft },
  discWarm: { backgroundColor: w.color.sun },
  hill: { position: 'absolute', left: 0 },
  atEase: { position: 'absolute', alignSelf: 'center' },
  burst: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  piece: { position: 'absolute', width: w.finish.piece, height: w.finish.piece, borderRadius: w.gap.tiny },
  pieceRound: { borderRadius: w.capsule },
  pieceStrip: { height: w.finish.piece / 2 },
  finishWords: { alignItems: 'center', gap: w.gap.hair },
  middle: { textAlign: 'center' },
  middleLink: { alignSelf: 'center' },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'flex-start', gap: w.gap.hair },
  number: { padding: w.gap.tight, borderRadius: w.capsule, alignItems: 'center', justifyContent: 'center' },
});
