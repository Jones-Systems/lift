// The day's route on the map: one winding trail with a landmark for each exercise, left and right along the way. A stop
// opens in place, one at a time, and the trail makes room for it.
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { StyleSheet, View, type ScrollView } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useDemo, useRoom } from '../t3t4-core/app';
import { smooth, type P } from '../t3t4-core/draw';
import { doneSetsOf, exerciseOf, grouped, isSaved, itemSummary, plural, totalKg, totalSets, type Day, type Workout } from '../t3t4-core/model';
import { contourPaths, Icon, pinePath, Press, Rise, Txt } from './kit';
import { DrawnPath, Landmark, Scene } from './land';
import { PlanStop } from './PlanStop';
import { Hiker } from './TodayHiker';
import { c, size, sp } from './tokens';

type Place = { y: number; h: number; head: number };
/** How far each stop stands from its side of the map, and how big it is, so the walk never looks measured out. */
const SWAY = [10, 2, 22, 6, 16, 0, 12, 4];
const GIRTH = [84, 76, 72, 86, 78, 74, 84, 80];

export function PlanRoute({ day, workout, scroller }: { day: Day; workout: Workout; scroller: RefObject<ScrollView | null> }) {
  const { state, reduceMotion } = useDemo();
  const { width, fontScale } = useRoom();
  const [openUid, setOpenUid] = useState<string | null>(null);
  const [places, setPlaces] = useState<Record<string, Place>>({});
  const [end, setEnd] = useState(0);
  const top = useRef(0);
  const latest = useRef(places);
  latest.current = places;
  // An opened stop is walked up to the top of the page once the trail has made room for it.
  useEffect(() => {
    if (!openUid) return undefined;
    const timer = setTimeout(() => { const at = latest.current[openUid]; if (at) scroller.current?.scrollTo({ y: top.current + at.y - sp[8], animated: !reduceMotion }); }, 80);
    return () => clearTimeout(timer);
  }, [openUid, reduceMotion, scroller]);
  const note = (uid: string, part: Partial<Place>) => setPlaces((was) => { const old = was[uid] ?? { y: 0, h: 0, head: 0 }; const next = { ...old, ...part }; return old.y === next.y && old.h === next.h && old.head === next.head ? was : { ...was, [uid]: next }; });
  const live = state.session && state.session.phase !== 'finished' && state.session.workoutId === workout.id ? state.session : null;
  const walked = day.kind === 'done' || (day.kind === 'today' && isSaved(state));
  const points = useMemo<P[]>(() => {
    if (!end || !workout.items.every((row) => places[row.uid]?.head)) return [];
    const xOf = (i: number) => { const inset = size.gutter + SWAY[i % 8] + GIRTH[i % 8] / 2; return i % 2 ? width - inset : inset; };
    const start = places[workout.items[0].uid];
    const line: P[] = [[width * 0.62, -30], [xOf(0) + 40, start.y + start.head / 2 - 52]];
    workout.items.forEach((row, i) => {
      const at = places[row.uid];
      const across = i + 1 < workout.items.length ? xOf(i + 1) : width * 0.42;
      const foot = at.y + at.h;
      const lean = Math.sign(across - xOf(i)) * 30;
      line.push([xOf(i), at.y + at.head / 2]);
      if (row.uid === openUid) line.push([xOf(i), at.y + at.head], [across, foot - 24]);
      else if (i + 1 === workout.items.length) line.push([(xOf(i) + across) / 2, foot]);
      else line.push([xOf(i) + lean, foot - 9], [(xOf(i) + across) / 2, foot], [across - lean, foot + 9]);
    });
    line.push([width * 0.5, end + 60]);
    return line;
  }, [places, workout.items, openUid, end, width]);
  const contours = useMemo(() => [...contourPaths(3, width * 0.95, 190, 5, 22, 1.4), ...contourPaths(8, width * 0.06, 430, 4, 24, 1.3), ...contourPaths(14, width * 0.8, 660, 4, 22, 1.8)], [width]);
  return (
    <View style={s.map} onLayout={(event) => { top.current = event.nativeEvent.layout.y; }}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width={width} height={end + 60}>
          {contours.map((d, i) => <Path key={i} d={d} stroke={c.sage} strokeWidth={1.6} fill="none" />)}
          {workout.items.map((row, i) => { const at = places[row.uid]; const x = i % 2 ? width - 16 : 15; return at ? <Path key={row.uid} d={`${pinePath(x, at.y + at.h + 14, 26)} ${pinePath(x + (i % 2 ? -13 : 14), at.y + at.h + 20, 19)}`} fill={c.moss} /> : null; })}
          {points.length ? <><Path d={smooth(points, false)} stroke={c.day} strokeWidth={17} strokeLinecap="round" fill="none" /><DrawnPath points={points} color={walked ? c.clay : c.ochreDeep} width={5} /></> : null}
        </Svg>
      </View>
      {workout.items.map((row, i) => {
        const exercise = exerciseOf(row.exerciseId);
        const words = itemSummary(row);
        const opened = openUid === row.uid;
        const done = live ? doneSetsOf(live, row) : row.sets.map(() => walked);
        const right = i % 2 === 1;
        const here = live?.item === i;
        const side = size.gutter + SWAY[i % 8];
        return (
          <View key={row.uid} onLayout={(event) => note(row.uid, { y: event.nativeEvent.layout.y, h: event.nativeEvent.layout.height })}>
            <View onLayout={(event) => note(row.uid, { head: event.nativeEvent.layout.height })}>
              <Press expanded={opened} label={`${exercise.name}. ${words.sets}, ${words.reps}, ${words.load}${done.every(Boolean) ? '. Done' : here ? '. You are here' : ''}`} hint={opened ? 'Closes the details' : 'Shows how to do it and every set'} onPress={() => setOpenUid(opened ? null : row.uid)}>
                <Rise from={24}>
                  <View style={[s.stop, right ? [s.stopRight, { paddingRight: side }] : { paddingLeft: side }]}>
                    <View><Landmark index={i} size={GIRTH[i % 8]} done={done.every(Boolean)} />{here ? <View style={s.here}><Hiker height={52} /></View> : null}</View>
                    <View style={[s.words, right && s.wordsRight]}>
                      <Txt role="heading" style={right && s.textRight}>{exercise.name}</Txt>
                      <Txt role="note" style={right && s.textRight}>{`${words.sets}, ${words.reps}`}</Txt>
                      <View style={[s.load, right && s.loadRight]}><Txt role="note" style={right && s.textRight}>{words.load}</Txt><Icon name={opened ? 'chevron-up' : 'chevron-down'} size={18} color={c.ink} /></View>
                    </View>
                  </View>
                </Rise>
              </Press>
            </View>
            {opened ? <PlanStop workout={workout} row={row} done={done} locked={walked} /> : null}
          </View>
        );
      })}
      <View onLayout={(event) => setEnd(event.nativeEvent.layout.y)} style={s.view}>
        <Scene width={width} height={fontScale > 1.4 ? 280 : 210} seed={12} sun={0.14} mood="dusk">
          <Svg pointerEvents="none" width={width} height={24} style={s.brow}><Path d={`M0 0 L${width} 0 L${width} 9 C${width * 0.82} 24 ${width * 0.66} 4 ${width * 0.48} 12 C${width * 0.3} 20 ${width * 0.16} 6 0 16 Z`} fill={c.mist} /></Svg>
          <View accessible style={s.top}>
            <Txt role="heading">{walked ? 'You made it here' : 'The viewpoint'}</Txt>
            <Txt role="note" style={s.textRight}>{`${plural(totalSets(workout), 'set')}${totalKg(workout) ? ` and ${grouped(totalKg(workout))} kg` : ''} along the way`}</Txt>
          </View>
        </Scene>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  map: { paddingTop: sp[14] },
  stop: { flexDirection: 'row', alignItems: 'center', gap: sp[14], minHeight: sp[72] + sp[48], paddingVertical: sp[12], paddingHorizontal: size.gutter }, stopRight: { flexDirection: 'row-reverse' },
  words: { flex: 1, gap: sp[2] }, wordsRight: { alignItems: 'flex-end' }, textRight: { textAlign: 'right' }, load: { flexDirection: 'row', alignItems: 'center', gap: sp[6] }, loadRight: { flexDirection: 'row-reverse' },
  here: { position: 'absolute', left: -sp[4], top: -sp[16] },
  view: { marginTop: sp[10] }, top: { alignItems: 'flex-end', paddingHorizontal: size.gutter, paddingTop: sp[24] }, brow: { position: 'absolute', left: 0, top: 0 },
});
