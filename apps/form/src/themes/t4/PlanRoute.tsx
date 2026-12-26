// The day's route on the map: one winding trail with a landmark for each exercise, left and right along the way. A stop
// opens in place, one at a time, and the trail makes room for it.
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { StyleSheet, View, type ScrollView } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useDemo, useRoom } from '../t3t4-core/app';
import { smooth, type P } from '../t3t4-core/draw';
import { doneSetsOf, exerciseOf, grouped, itemSummary, plural, totalKg, totalSets, type Day, type Workout } from '../t3t4-core/model';
import { logOf, reached, setsIn } from './HistoryDay';
import { contourPaths, Icon, pinePath, Press, Rise, Txt } from './kit';
import { DrawnPath, Scene } from './land';
import { PlanStop } from './PlanStop';
import { Cairn, Stop } from './TodayMarks';
import { c, size, sp } from './tokens';

type Place = { h: number; head: number };
/** Space above the first stop. */
const START = 14;
/** How far each stop stands from its side of the map, and how big it is, so the walk never looks measured out. */
const SWAY = [10, 2, 22, 6, 16, 0, 12, 4];
const GIRTH = [84, 76, 72, 86, 78, 74, 84, 80];
/** Tall pines beside some stops, on the side the landmark leaves free. */
const PINES = [0, 64, 46, 0, 58];
/** Where the trail ends: the cairn at the viewpoint, from the left and from the top of its row. */
const END_X = 0.26;
const END_Y = 54;

export function PlanRoute({ day, workout, scroller }: { day: Day; workout: Workout; scroller: RefObject<ScrollView | null> }) {
  const { state, reduceMotion } = useDemo();
  const { width, fontScale } = useRoom();
  const [openUid, setOpenUid] = useState<string | null>(null);
  const [places, setPlaces] = useState<Record<string, Place>>({});
  const top = useRef(0);
  // Stops are stacked, so their heights say where each one starts. Only a change of size is reported on every platform.
  const ready = workout.items.every((row) => places[row.uid]?.head);
  const { tops, end } = useMemo(() => {
    let y = START;
    const starts: Record<string, number> = {};
    if (ready) for (const row of workout.items) { starts[row.uid] = y; y += places[row.uid].h; }
    return { tops: starts, end: ready ? y : 0 };
  }, [places, workout.items, ready]);
  const latest = useRef(tops);
  latest.current = tops;
  // An opened stop is brought up to the top of the page once the trail has made room for it.
  useEffect(() => {
    if (!openUid) return undefined;
    const timer = setTimeout(() => { const at = latest.current[openUid]; if (at !== undefined) scroller.current?.scrollTo({ y: top.current + at - sp[8], animated: !reduceMotion }); }, 80);
    return () => clearTimeout(timer);
  }, [openUid, reduceMotion, scroller]);
  const note = (uid: string, part: Partial<Place>) => setPlaces((was) => { const old = was[uid] ?? { h: 0, head: 0 }; const next = { ...old, ...part }; return old.h === next.h && old.head === next.head ? was : { ...was, [uid]: next }; });
  const live = state.session && state.session.phase !== 'finished' && state.session.workoutId === workout.id ? state.session : null;
  const { entry } = logOf(state, day);
  const logged = useMemo(() => (entry ? setsIn(entry, workout) : null), [entry, workout]);
  const locked = !!entry || day.past;
  // The trail is coloured as far as they got, or as far as they are.
  const far = live ? live.item + 1 : logged ? reached(logged) : 0;
  const { points, covered } = useMemo<{ points: P[]; covered: P[] }>(() => {
    if (!end) return { points: [], covered: [] };
    const xOf = (i: number) => { const inset = size.gutter + SWAY[i % 8] + GIRTH[i % 8] / 2; return i % 2 ? width - inset : inset; };
    // Larger text fills the row, so there the trail comes straight down to the first stop.
    const line: P[] = fontScale > 1.4 ? [[xOf(0), -30]] : [[width * 0.62, -30], [xOf(0) + 40, START + places[workout.items[0].uid].head / 2 - 52]];
    let upTo = 0;
    workout.items.forEach((row, i) => {
      const at = { ...places[row.uid], y: tops[row.uid] };
      const across = i + 1 < workout.items.length ? xOf(i + 1) : width * END_X;
      const foot = at.y + at.h;
      const lean = Math.sign(across - xOf(i)) * 30;
      line.push([xOf(i), at.y + at.head / 2]);
      if (i < far) upTo = line.length;
      if (row.uid === openUid) line.push([xOf(i), at.y + at.head], [across, foot - 24]);
      else if (i + 1 === workout.items.length) line.push([(xOf(i) + across) / 2, foot]);
      else line.push([xOf(i) + lean, foot - 9], [(xOf(i) + across) / 2, foot], [across - lean, foot + 9]);
    });
    line.push([width * END_X, end + END_Y]);
    return { points: line, covered: far === workout.items.length && !live ? line : line.slice(0, upTo) };
  }, [places, tops, workout.items, openUid, end, width, far, live, fontScale]);
  const contours = useMemo(() => [...contourPaths(3, width * 0.95, 190, 5, 22, 1.4), ...contourPaths(8, width * 0.06, 430, 4, 24, 1.3), ...contourPaths(14, width * 0.8, 660, 4, 22, 1.8)], [width]);
  return (
    <View style={s.map} onLayout={(event) => { top.current = event.nativeEvent.layout.y; }}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width={width} height={end + 80}>
          {contours.map((d, i) => <Path key={i} d={d} stroke={c.sage} strokeWidth={1.6} fill="none" />)}
          {fontScale > 1.4 ? null : workout.items.map((row, i) => { const at = places[row.uid]; const tall = PINES[i % 5]; return end && tall ? <Path key={row.uid} d={pinePath(i % 2 ? 15 : width - 17, tops[row.uid] + at.head * 0.86, tall)} fill={i % 5 === 1 ? c.fern : c.moss} /> : null; })}
          {points.length ? <><Path d={smooth(points, false)} stroke={c.day} strokeWidth={17} strokeLinecap="round" fill="none" /><DrawnPath points={points} color={c.ochreDeep} width={5} />{covered.length > 1 ? <DrawnPath points={covered} color={c.clay} width={6} delay={200} /> : null}</> : null}
        </Svg>
      </View>
      {workout.items.map((row, i) => {
        const exercise = exerciseOf(row.exerciseId);
        const did = logged?.[i] ?? [];
        // A finished day shows what was lifted, set by set, then any sets that were left.
        const shown = logged ? { ...row, sets: [...did, ...row.sets.slice(did.length)] } : row;
        const words = itemSummary(logged && did.length ? { ...row, sets: did } : row);
        const sets = logged && did.length < row.sets.length ? (did.length ? `${did.length} of ${plural(row.sets.length, 'set')}` : 'Not done this time') : words.sets;
        const opened = openUid === row.uid;
        const done = live ? doneSetsOf(live, row) : shown.sets.map((_, k) => k < did.length);
        const complete = logged ? did.length > 0 : done.every(Boolean);
        const facts = logged && !did.length ? sets : `${sets}, ${words.reps}`;
        const right = i % 2 === 1;
        const here = live?.item === i;
        const side = size.gutter + SWAY[i % 8];
        return (
          <View key={row.uid} onLayout={(event) => note(row.uid, { h: event.nativeEvent.layout.height })}>
            <View onLayout={(event) => note(row.uid, { head: event.nativeEvent.layout.height })}>
              <Press expanded={opened} label={`${exercise.name}. ${facts}, ${words.load}${complete ? '. Done' : here ? '. You are here' : ''}`} hint={opened ? 'Closes the details' : 'Shows how to do it and every set'} onPress={() => setOpenUid(opened ? null : row.uid)}>
                <Rise from={24}>
                  <View style={[s.stop, right ? [s.stopRight, { paddingRight: side }] : { paddingLeft: side }]}>
                    <Stop index={i} size={GIRTH[i % 8]} done={complete} here={here} />
                    <View style={[s.words, right && s.wordsRight]}>
                      <Txt role="heading" style={right && s.textRight}>{exercise.name}</Txt>
                      <Txt style={right && s.textRight}>{facts}</Txt>
                      <View style={[s.load, right && s.loadRight]}><Txt style={right && s.textRight}>{words.load}</Txt><View style={s.mark}><Icon name={opened ? 'chevron-up' : 'chevron-down'} size={20} color={c.ink} /></View></View>
                    </View>
                  </View>
                </Rise>
              </Press>
            </View>
            {opened ? <PlanStop workout={workout} row={shown} done={done} locked={locked} /> : null}
          </View>
        );
      })}
      <View>
        <View style={s.arrive}>
          <View style={[s.cairn, { marginLeft: width * END_X - 34 }]}><Cairn size={68} flag={!!entry && entry.sets >= totalSets(workout)} /></View>
          <View accessible style={s.words}>
            <Txt role="heading">{entry ? (entry.sets >= totalSets(workout) ? 'All done' : 'Good work') : 'The viewpoint'}</Txt>
            <Txt>{entry ? `${plural(entry.sets, 'set')}${entry.kg ? `, ${grouped(entry.kg)} kg` : ''} done` : `${plural(totalSets(workout), 'set')}${totalKg(workout) ? `, ${grouped(totalKg(workout))} kg` : ''}`}</Txt>
          </View>
        </View>
        <Scene width={width} height={fontScale > 1.4 ? 200 : 158} seed={12} sun={0.7} mood="dusk">
          <Svg pointerEvents="none" width={width} height={24} style={s.brow}><Path d={`M0 0 L${width} 0 L${width} 9 C${width * 0.82} 24 ${width * 0.66} 4 ${width * 0.48} 12 C${width * 0.3} 20 ${width * 0.16} 6 0 16 Z`} fill={c.mist} /></Svg>
        </Scene>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  map: { paddingTop: START },
  stop: { flexDirection: 'row', alignItems: 'center', gap: sp[14], minHeight: sp[72] + sp[48], paddingVertical: sp[12], paddingHorizontal: size.gutter }, stopRight: { flexDirection: 'row-reverse' },
  words: { flex: 1, gap: sp[2] }, wordsRight: { alignItems: 'flex-end' }, textRight: { textAlign: 'right' }, mark: { flexShrink: 0 }, load: { flexDirection: 'row', alignItems: 'center', gap: sp[6] }, loadRight: { flexDirection: 'row-reverse' },
  arrive: { flexDirection: 'row', alignItems: 'center', gap: sp[14], paddingRight: size.gutter, paddingTop: sp[14], paddingBottom: sp[10] }, cairn: { alignSelf: 'flex-start' }, brow: { position: 'absolute', left: 0, top: 0 },
});
