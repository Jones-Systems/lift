// The workout, finished: its flowers are placed in the vase one by one, then the picture is framed.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { useDemo, useRoom } from '../t3t4-core/app';
import { doneCount, elapsedSeconds, exerciseOf, grouped, lastTimeOf, loadText, plural, sessionTotals, sessionWorkout, totalSets, type Entry, type PlanItem, type Session, type State } from '../t3t4-core/model';
import { arrange, Bloom, flowerOf, openSets, Stems, Vase, vaseOf } from './flowers';
import { groundOf, itemsOf } from './HistoryArt';
import { Button, pebblePath, Txt } from './kit';
import { Page } from './stage';
import { c, gouache, motion, sp } from './tokens';
import { FittedFigure, REST_CLIPS } from './WorkoutFigure';
import { Easel, useBigText, useOnePress } from './WorkoutPaper';
import { minutesText, plainName } from './WorkoutWords';

/** Exercises that went up since last time, with today's best set. */
function gains(state: State, session: Session): { id: string; name: string; load: string; up: number }[] {
  return sessionWorkout(state).items.flatMap((row) => {
    const best = Math.max(0, ...row.sets.map((_, i) => session.done[`${row.uid}:${i}`]?.kg ?? 0));
    const before = lastTimeOf(state, row.exerciseId);
    return before && best > before.kg ? [{ id: row.exerciseId, name: plainName(row.exerciseId), load: loadText(exerciseOf(row.exerciseId), best), up: best - before.kg }] : [];
  });
}
/** Finished workouts whose picture has already been put together: coming back shows it on the wall. */
const framed = new Set<string>();

export function FinishView({ session }: { session: Session }) {
  const { state, act, go, reduceMotion } = useDemo();
  const { width, height, compact } = useRoom();
  const large = useBigText();
  const name = `${session.savedId}:${session.finishedAt}`;
  const [fresh] = useState(() => !framed.has(name));
  useEffect(() => { framed.add(name); }, [name]);
  const workout = sessionWorkout(state);
  const entry = state.history.find((saved) => saved.id === session.savedId);
  const totals = sessionTotals(state);
  const whole = doneCount(session) >= totalSets(workout);
  const time = minutesText(elapsedSeconds(session, session.finishedAt ?? 0));
  const ups = gains(state, session).slice(0, 2);
  const once = useOnePress(name);
  const leave = (then: () => void) => once(() => { then(); act({ type: 'leave' }); });
  const history = <Button label="See it in your history" testID="t3-history" onPress={leave(() => go('history', session.savedId ?? undefined))} />;
  const today = <Button label="Today" tone="quiet" hint="Back to Today" onPress={leave(() => go('today'))} />;
  const wide = width - sp[40];
  return (
    <Page id="workout-finished" footer={large ? history : <View style={s.ends}><View style={s.fill}>{history}</View>{today}</View>}>
      <View style={[s.body, large && s.bodyLarge]}>
        <View>
          <Txt role={compact ? 'title' : 'hero'} accessibilityRole="header">{whole ? 'Well done, Alex.' : 'Good work today.'}</Txt>
          <Txt role="aside" color={c.soft}>{whole ? `All ${totals.sets} sets, in ${time}.` : `${plural(totals.sets, 'set')} in ${time}, and all of it is saved.`}</Txt>
        </View>
        <Easel least={large ? 280 : 210} most={420} guess={height - (compact ? 360 : 430)}>
          {(tall) => (entry ? <Picture entry={entry} width={wide} height={tall} whole={whole} still={!fresh || reduceMotion} /> : null)}
        </Easel>
        <View style={s.sums}>
          {totals.kg > 0 ? <Sum value={totals.kg} unit="kg lifted" color={c.terracotta} /> : <Sum value={totals.sets} unit={totals.sets === 1 ? 'set done' : 'sets done'} color={c.terracotta} />}
          {ups.length ? (
            <View style={s.ups}>
              <Txt role="note" color={c.soft}>Up from last time</Txt>
              {ups.map((up) => <Txt key={up.id} role="strong" color={gouache[flowerOf(up.id)].ink}>{up.name}, {up.load}</Txt>)}
            </View>
          ) : null}
        </View>
        {large ? today : null}
      </View>
    </Page>
  );
}
function Sum({ value, unit, color }: { value: number; unit: string; color: string }) {
  return (
    <View accessible accessibilityLabel={`${grouped(value)} ${unit}`}>
      <Txt role="figure" color={color}>{grouped(value)}</Txt>
      <Txt role="note" style={s.tuck}>{unit}</Txt>
    </View>
  );
}

/* ---------------- the picture ---------------- */

const FRAME = 12;
/** Between one stem and the next, and before the first; the frame follows the last. */
const PACE = { first: 150, stem: 200, frame: 260, side: 90 } as const;
/**
 * The picture that hangs on Today, Progress and History from now on: the flowers that were earned, in this workout's
 * vase, on this entry's paper. `still` shows it finished straight away.
 */
function Picture({ entry, width, height, whole, still }: { entry: Entry; width: number; height: number; whole: boolean; still: boolean }) {
  const items = itemsOf(entry);
  const inside = { w: width - FRAME * 2, h: height - FRAME * 2 };
  const [w, h] = [inside.w * 0.7, inside.h - sp[8]];
  const bunch = arrange(items.length, w, h);
  const after = PACE.first + bunch.stems.length * PACE.stem + PACE.frame;
  return (
    <View pointerEvents="none" aria-hidden style={{ width, height }}>
      <View style={s.canvas}>
        <Svg width={inside.w} height={inside.h} style={StyleSheet.absoluteFill}>
          <Path d={`M0 0 H${inside.w} V${inside.h} H0 Z`} fill={groundOf(entry)} />
          <Path d={pebblePath(inside.w * 0.9, inside.h * 0.9, 12, 0.05, 9)} transform={`translate(${inside.w * 0.02} ${inside.h * 0.06})`} fill={c.paper} opacity={0.55} />
        </Svg>
        <View style={s.bunch}>
          {bunch.stems.map((stem, i) => <Stem key={items[i].uid} bunch={bunch} index={i} item={items[i]} width={w} height={h} still={still} />)}
          <Svg width={w} height={h}><Vase of={bunch} color={vaseOf(entry.title)} /></Svg>
        </View>
        <View style={s.model}><FittedFigure clip={whole ? undefined : REST_CLIPS[0].clip} state={whole ? 'celebrate' : 'demo'} width={inside.w * 0.34} height={inside.h * 0.82} mat={c.olive} /></View>
      </View>
      {sidesOf(width, height).map((side, i) => <Side key={side.id} side={side} wait={after + i * PACE.side} still={still} />)}
    </View>
  );
}
/** One flower on its stem: it comes in over the top edge of the picture and settles into the vase. */
function Stem({ bunch, index, item, width, height, still }: { bunch: ReturnType<typeof arrange>; index: number; item: PlanItem; width: number; height: number; still: boolean }) {
  const { x, y, dim } = bunch.stems[index];
  const lean = x / width - 0.5;
  const down = useSharedValue(still ? 1 : 0);
  useEffect(() => { down.value = still ? 1 : withDelay(PACE.first + index * PACE.stem, withSpring(1, motion.lay)); }, [down, index, still]);
  const moved = useAnimatedStyle(() => ({ transform: [{ translateY: (down.value - 1) * (height + 40) }, { translateX: (1 - down.value) * lean * width * 0.4 }, { rotate: `${(1 - down.value) * lean * 40}deg` }] }), [height, width, lean]);
  // Only this one is drawn, at its own place in the bunch.
  const alone: typeof bunch.stems = [];
  alone[index] = bunch.stems[index];
  return (
    <Reanimated.View style={[StyleSheet.absoluteFill, moved]}>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}><Stems of={{ ...bunch, stems: alone }} /></Svg>
      <View style={{ position: 'absolute', left: x - dim / 2, top: y - dim / 2 }}><Bloom index={flowerOf(item.exerciseId)} sets={openSets(item.sets.length)} size={dim} /></View>
    </Reanimated.View>
  );
}

type FrameSide = { id: string; left: number; top: number; w: number; h: number; dx: number; dy: number };
/** The four strips of the frame: top and bottom run full width, left and right sit between them. */
function sidesOf(width: number, height: number): FrameSide[] {
  return [
    { id: 'left', left: 0, top: 0, w: FRAME, h: height, dx: -1, dy: 0 }, { id: 'right', left: width - FRAME, top: 0, w: FRAME, h: height, dx: 1, dy: 0 },
    { id: 'top', left: -sp[4], top: 0, w: width + sp[8], h: FRAME, dx: 0, dy: -1 }, { id: 'bottom', left: -sp[4], top: height - FRAME, w: width + sp[8], h: FRAME, dx: 0, dy: 1 },
  ];
}
/** A strip of painted wood, cut a little uneven along its length. */
const strip = (w: number, h: number) => (w > h
  ? `M1 1 L${w * 0.4} 0 L${w} 1.5 L${w - 1} ${h - 0.5} L${w * 0.6} ${h} L0 ${h - 1.5} Z`
  : `M1 0 L${w - 1} 1 L${w} ${h * 0.5} L${w - 1.5} ${h} L0.5 ${h - 1} L0 ${h * 0.4} Z`);
function Side({ side, wait, still }: { side: FrameSide; wait: number; still: boolean }) {
  const on = useSharedValue(still ? 1 : 0);
  useEffect(() => { on.value = still ? 1 : withDelay(wait, withSpring(1, motion.lay)); }, [on, still, wait]);
  const moved = useAnimatedStyle(() => ({ opacity: Math.min(1, on.value * 3), transform: [{ translateX: (1 - on.value) * side.dx * 18 }, { translateY: (1 - on.value) * side.dy * 18 }] }), [side.dx, side.dy]);
  return (
    <Reanimated.View style={[{ position: 'absolute', left: side.left, top: side.top }, moved]}>
      <Svg width={side.w} height={side.h} style={s.spill}>
        <Path d={strip(side.w, side.h)} fill={c.shade} transform="translate(1 3)" />
        <Path d={strip(side.w, side.h)} fill={side.dx ? c.terracottaDeep : c.terracotta} />
      </Svg>
    </Reanimated.View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  body: { flex: 1, marginBottom: -sp[24], paddingTop: sp[8], gap: sp[14], justifyContent: 'space-between' },
  bodyLarge: { marginBottom: 0, gap: sp[16] },
  canvas: { position: 'absolute', left: FRAME, top: FRAME, right: FRAME, bottom: FRAME, overflow: 'hidden' },
  bunch: { position: 'absolute', left: 0, bottom: sp[4] },
  model: { position: 'absolute', right: sp[6], bottom: 0 },
  spill: { overflow: 'visible' },
  sums: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: sp[24], rowGap: sp[8] },
  ups: { flexShrink: 1 },
  tuck: { marginTop: -sp[6] },
  ends: { flexDirection: 'row', gap: sp[10] },
});
