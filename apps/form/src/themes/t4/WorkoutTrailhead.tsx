// Before a workout: the board at the trailhead. It names the walk and maps every stop; nothing starts until you press the
// sign. Once today's workout is saved it says so and shows the next one.
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { ClipPath, Defs, G, Path } from 'react-native-svg';
import { useDemo } from '../t3t4-core/app';
import type { P } from '../t3t4-core/draw';
import { exerciseOf, grouped, isSaved, itemSummary, plural, TODAY, todayWorkout, totalSets, weekdayOf, workoutOn, DAYS, type PlanItem, type Workout } from '../t3t4-core/model';
import { TrailFigure } from './Figure';
import { contourPaths, Hill, Press, RoundButton, SignButton, Txt } from './kit';
import { DrawnPath, Footprint, Landmark, LANDMARKS, Scene } from './land';
import { EditSheet } from './PlanSheets';
import { StatusBand, useSheet } from './stage';
import { c, motion, size, sp } from './tokens';
import { useOutdoors } from './WorkoutLive';
import { stretchClip } from './WorkoutPoses';
import { StopSheet } from './WorkoutSheets';

export function WorkoutTrailhead() {
  const { state, act, go } = useDemo();
  const out = useOutdoors();
  const saved = isSaved(state);
  const ahead = DAYS.filter((day) => day.ms > TODAY).flatMap((day) => { const workout = workoutOn(state, day.id); return workout ? [{ workout, day }] : []; })[0];
  const next = saved && ahead ? ahead : null;
  const workout = next ? next.workout : todayWorkout(state);
  const walk = saved ? state.history.find((entry) => entry.ms === TODAY && entry.kind === 'workout') : undefined;
  const { open } = useSheet();
  // The open ground between the board and the sign. The walker stands there when a short workout leaves enough of it.
  const [view, setView] = useState({ room: 0, board: 0 });
  const clear = Math.max(0, view.room - view.board);
  const dim = Math.min(clear * 1.02, 196);
  const roomy = !out.large && clear >= 120;
  return (
    <View testID="t4-workout" style={s.fill}>
      <StatusBand color={c.lakePale} />
      <View pointerEvents="none" style={s.scene}><Scene width={out.width} height={out.body * 0.66} seed={9} sun={0.82} mood="day" pines={false} /></View>
      <ScrollView style={s.fill} contentContainerStyle={[s.page, out.compact && s.pageTight]} showsVerticalScrollIndicator={false} onLayout={(event) => { const room = event.nativeEvent.layout.height; setView((was) => ({ ...was, room })); }}>
        {walk ? (
          <Press onPress={() => go('history', walk.id)} label={`Today’s workout is done. ${walk.sets} sets, ${walk.minutes} minutes. See it in History`} style={s.saved}>
            <Txt role="title">Done for today.</Txt>
            <Txt>{plural(walk.sets, 'set')}{walk.kg ? `, ${grouped(walk.kg)} kg` : ''}, {walk.minutes} min. <Txt role="strong" style={s.link}>See it</Txt></Txt>
          </Press>
        ) : null}
        <Board workout={workout} above={next ? `Next, on ${weekdayOf(next.day.ms)}` : null} compact={out.compact} clear={clear} onEnd={(board) => setView((was) => ({ ...was, board }))} onEdit={() => open('Edit workout', <EditSheet workoutId={workout.id} />)} />
      </ScrollView>
      {roomy ? <View pointerEvents="none" style={s.walker}><View style={{ marginBottom: -dim * 0.09 - sp[14] }}><TrailFigure clip={stretchClip} size={dim} /></View></View> : null}
      <Hill color={c.moss} seed={5} crest={out.compact ? 16 : 22} flush style={s.foot}>
        <SignButton label={saved ? 'Start this one now' : 'Start workout'} onPress={() => act({ type: 'start', workoutId: workout.id, now: Date.now() })} testID="t4-start" />
      </Hill>
    </View>
  );
}

/** A roofed board on two posts. The map on it is the workout: one bend in the trail for every exercise. */
function Board({ workout, above, compact, clear, onEnd, onEdit }: { workout: Workout; above: string | null; compact: boolean; /** Open ground below, for the posts to stand on. */ clear: number; onEnd: (y: number) => void; onEdit: () => void }) {
  const [box, setBox] = useState({ w: 0, h: 0, plank: 0 });
  const [rows, setRows] = useState<Record<string, number>>({});
  const { large } = useOutdoors();
  const pitch = compact ? 60 : 70;
  const inMap = (i: number, uid: string): number => rows[uid] ?? pitch * (i + 0.5);
  const bend = (i: number) => (compact ? (i % 2 ? 56 : 36) : i % 2 ? 62 : 38);
  const points: P[] = [[22, -6], ...workout.items.map((row, i): P => [bend(i), inMap(i, row.uid)]), [large ? 24 : bend(workout.items.length) + 6, inMap(workout.items.length - 1, workout.items[workout.items.length - 1].uid) + pitch * (large ? 1.05 : 0.66)]];
  const end = points[points.length - 1];
  const art = useMemo(() => (box.w ? boardArt(box.w, box.h, box.plank, Math.max(clear, sp[24])) : null), [box, clear]);
  const mapH = Math.max(0, box.h - box.plank);
  return (
    <View onLayout={(event) => { const { width, height, y } = event.nativeEvent.layout; setBox((was) => ({ ...was, w: width, h: height })); onEnd(y + height); }} style={s.board}>
      {art ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width={box.w} height={box.h} style={s.over}>
            <Path d={art.posts} stroke={c.bark} strokeWidth={14} strokeLinecap="round" />
            <Path d={art.paper} fill={c.day} />
            <Defs><ClipPath id="wkmap"><Path d={art.paper} /></ClipPath></Defs>
            <G clipPath="url(#wkmap)">{art.rings.map((d, i) => <Path key={i} d={d} stroke={c.sage} strokeWidth={1.6} fill="none" opacity={0.7} />)}</G>
            <Path d={art.plank} fill={c.bark} /><Path d={art.grain} stroke={c.ochreDeep} strokeWidth={1.6} strokeLinecap="round" fill="none" opacity={0.35} />
            <Path d={art.roof} fill={c.pine} /><Path d={art.tiles} stroke={c.fern} strokeWidth={2.4} strokeLinecap="round" fill="none" />
          </Svg>
        </View>
      ) : null}
      <View onLayout={(event) => { const { y, height } = event.nativeEvent.layout; setBox((was) => ({ ...was, plank: y + height })); }} style={[s.plank, compact && s.plankTight]}>
        <View style={s.fill}>
          {above ? <Txt role="strong" color={c.sun}>{above}</Txt> : null}
          <Txt role="title" color={c.onForest} accessibilityRole="header">{workout.title}</Txt>
          <Txt color={c.onForest}>About {workout.minutes} minutes, {plural(totalSets(workout), 'set')}</Txt>
        </View>
        <RoundButton icon="pencil" label="Edit workout" color={c.clear} ink={c.onForest} onPress={onEdit} />
      </View>
      <View style={s.map}>
        {box.w ? <View pointerEvents="none" style={StyleSheet.absoluteFill}><Svg width={box.w} height={mapH}><DrawnPath points={points} color={c.dayDeep} width={20} delay={motion.step} /><DrawnPath points={points} color={c.ochre} width={5} delay={motion.step} /><Path d={`M${end[0]} ${end[1]} l0 -22`} stroke={c.bark} strokeWidth={3} strokeLinecap="round" /><Path d={`M${end[0]} ${end[1] - 23} l15 5 l-15 6 Z`} fill={c.clay} /></Svg></View> : null}
        {workout.items.map((row, i) => <Stop key={row.uid} workout={workout} row={row} index={i} indent={bend(i)} compact={compact} pitch={pitch} onMiddle={(y) => setRows((was) => (Math.abs((was[row.uid] ?? -1) - y) < 1 ? was : { ...was, [row.uid]: y }))} />)}
      </View>
    </View>
  );
}
function boardArt(w: number, h: number, plank: number, legs: number) {
  const mid = w / 2;
  return {
    posts: `M20 40 L18 ${h + legs} M${w - 20} 40 L${w - 18} ${h + legs}`,
    paper: `M10 ${plank - 12} L${w - 10} ${plank - 12} L${w - 7} ${h - 20} Q${w - 8} ${h - 3} ${w - 24} ${h - 2} C${w * 0.7} ${h - 7} ${w * 0.4} ${h + 3} 24 ${h - 3} Q8 ${h - 4} 8 ${h - 20} Z`,
    plank: `M2 34 L${w - 2} 34 L${w - 3} ${plank - 9} Q${w - 4} ${plank - 1} ${w - 12} ${plank - 2} C${w * 0.6} ${plank + 3} ${w * 0.3} ${plank - 5} 12 ${plank - 1} Q3 ${plank - 2} 3 ${plank - 10} Z`,
    grain: `M24 ${plank - 14} C${w * 0.3} ${plank - 19} ${w * 0.5} ${plank - 10} ${w * 0.72} ${plank - 14} M${w * 0.5} 60 C${w * 0.62} 56 ${w * 0.7} 63 ${w * 0.8} 60`,
    roof: `M-8 42 Q-10 36 -3 33 L${mid - 14} 5 Q${mid} -1 ${mid + 14} 5 L${w + 3} 33 Q${w + 10} 36 ${w + 8} 42 Q${w + 6} 48 ${w - 2} 47 L2 47 Q-6 48 -8 42 Z`,
    tiles: `M${mid * 0.5} 34 l14 0 M${mid * 0.82} 24 l16 0 M${mid * 1.1} 33 l14 0 M${mid * 1.02} 16 l12 0 M${mid * 1.42} 36 l12 0 M${mid * 0.24} 41 l12 0`,
    rings: contourPaths(6, w * 0.86, plank + (h - plank) * 0.62, 5, 17, 1.5).concat(contourPaths(3, w * 0.52, h - 14, 3, 14, 2.2)),
  };
}
function Stop({ workout, row, index, indent, compact, pitch, onMiddle }: { workout: Workout; row: PlanItem; index: number; indent: number; compact: boolean; pitch: number; onMiddle: (y: number) => void }) {
  const { open } = useSheet();
  const { large } = useOutdoors();
  const exercise = exerciseOf(row.exerciseId);
  const { sets, reps, load } = itemSummary(row);
  const mark = compact ? 44 : 50;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${exercise.name}, at the ${LANDMARKS[index % LANDMARKS.length]}. ${sets}, ${reps}, ${load}. Open for how to do it`}
      onLayout={(event) => onMiddle(event.nativeEvent.layout.y + event.nativeEvent.layout.height / 2)} onPress={() => open(exercise.name, <StopSheet workoutId={workout.id} uid={row.uid} />)}
      style={({ pressed }) => [s.stop, { minHeight: pitch, paddingLeft: indent - mark / 2 }, pressed && s.pressed]}>
      <Landmark index={index} size={mark} />
      <View style={s.fill}><Txt role="strong">{exercise.name}</Txt><Txt role={compact && !large ? 'note' : 'body'} color={c.soft}>{large ? `${sets}, ` : ''}{reps}, {load.replace('B', 'b')}</Txt></View>
      {large ? null : <View style={s.count}><View style={s.prints}>{row.sets.map((_, i) => <Footprint key={i} size={18} color={c.clay} angle={i % 2 ? 14 : -10} />)}</View><Txt role="note" color={c.soft}>{sets}</Txt></View>}
    </Pressable>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, over: { overflow: 'visible' }, scene: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'flex-end', backgroundColor: c.lakePale }, link: { textDecorationLine: 'underline' },
  page: { paddingHorizontal: sp[12], paddingTop: sp[32], paddingBottom: sp[24] }, pageTight: { paddingTop: sp[10], paddingBottom: sp[14] }, saved: { paddingHorizontal: sp[6], paddingBottom: sp[14] },
  board: { paddingTop: sp[48] }, plank: { flexDirection: 'row', alignItems: 'center', paddingLeft: sp[20], paddingRight: sp[8], paddingTop: sp[6], paddingBottom: sp[18] }, plankTight: { paddingTop: sp[2], paddingBottom: sp[14] },
  map: { paddingBottom: sp[24] }, stop: { flexDirection: 'row', alignItems: 'center', gap: sp[10], paddingRight: sp[16] }, pressed: { opacity: size.dim + size.dim }, count: { alignItems: 'flex-end' }, prints: { flexDirection: 'row' },
  foot: { paddingHorizontal: size.gutter, paddingTop: sp[24], paddingBottom: sp[24], marginBottom: -sp[14], marginTop: -sp[12] }, walker: { height: 0, justifyContent: 'flex-end', alignItems: 'center' },
});
