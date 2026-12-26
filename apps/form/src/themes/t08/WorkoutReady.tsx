// Before a workout: the page for the day, every movement in it drawn along a dotted trail. Nothing starts until Start.
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { dateOf, longDate } from '../core/history';
import { EXERCISES } from '../core/library';
import { useThemeText } from '../core/useFormApp';
import { doneOn, itemSummary, readyWorkout, workoutMinutes, workoutSets, type PlannedWorkout } from '../core/model';
import { areaPaint, Blot, BrushButton, c, jitter, Page, PageTurn, paint, PencilCircle, Reveal, size, Sketch, sketchHeight, smooth, sp, Tap, Txt, useBox, useMotion, useShell, type Point, type ScreenProps } from './kit';
import { countWord } from './words';
import { useWide } from './WorkoutParts';

export default function WorkoutReady({ app }: ScreenProps) {
  const { state, act } = app;
  const workout = readyWorkout(state);
  const days = [...state.plan].sort((a, b) => a.day - b.day);
  const { height } = useWindowDimensions();
  const { large } = useThemeText();
  const { top, bottom } = useShell();
  const [head, onHead] = useBox();
  const was = useRef({ id: workout.id, day: workout.day, way: 1 as 1 | -1 });
  if (was.current.id !== workout.id) was.current = { id: workout.id, day: workout.day, way: workout.day >= was.current.day ? 1 : -1 };
  const again = workout.day === 0 && doneOn(state, 0).some((entry) => entry.kind === 'workout' && entry.title === workout.title);
  // At larger text only Start stays pinned, so the words above it keep their room.
  const notNow = <BrushButton variant="quiet" label="Not now" onPress={() => act({ type: 'tab', to: 'today' })} />;
  return (
    <Page name="workout" style={styles.page} footer={(
      <View style={styles.footer}>
        <BrushButton label="Start workout" icon={large ? undefined : 'play'} accessibilityHint={`Starts ${workout.title.toLowerCase()}`} onPress={() => act({ type: 'start', now: Date.now() })} style={styles.start} />
        {large ? null : notNow}
      </View>
    )}>
      <View accessibilityRole="radiogroup" accessibilityLabel="Pick a planned workout" style={styles.days}>
        {days.map((other, i) => {
          const here = other.id === workout.id;
          const date = dateOf(other.day);
          return (
            <Tap key={other.id} accessibilityRole="radio" accessibilityLabel={`${other.day === 0 ? 'Today' : longDate(other.day)}, ${other.title}`} accessibilityState={{ selected: here, checked: here }} onPress={() => act({ type: 'ready', id: other.id })} style={styles.day}>
              <PencilCircle on={here} seed={i + 3} spread={1} width={2.2} color={paint.coral.deep}>
                <Txt role="label" color={here ? c.ink : c.pencil} style={styles.dayWords}>{other.day === 0 ? 'Today' : `${date.weekdayShort} ${date.date}`}</Txt>
              </PencilCircle>
            </Tap>
          );
        })}
      </View>
      <PageTurn id={workout.id} direction={was.current.way}>
        <View>
          <View onLayout={onHead}>
            <Txt role="title" heading>{workout.title}</Txt>
            <Txt color={c.inkSoft}>{countWord(workout.items.length, true)} {workout.items.length === 1 ? 'movement' : 'movements'}, {workoutSets(workout.items)} sets, about {workoutMinutes(workout.items)} minutes.</Txt>
            <Txt role="handSmall" color={c.pencil}>{again ? 'You did this one today. Once is plenty.' : workout.note}</Txt>
          </View>
          <Movements workout={workout} room={height - top - bottom - (head.h || size.nav) - AROUND} />
        </View>
      </PageTurn>
      <BrushButton variant="quiet" icon="pencil" iconSize={20} label="Change this page" accessibilityHint="Opens this day in your plan" onPress={() => { act({ type: 'select-day', day: workout.day }); act({ type: 'tab', to: 'plan' }); }} style={styles.change} />
      {large ? notNow : null}
    </Page>
  );
}

/** The days above the page's title and the buttons under it, with the space between them. */
const AROUND = sp[48] + sp[72] + sp[28];
/** How far the first figure rises above its row, and the last one's feet fall below. */
const LEAN = sp[36];
/** The figures stand left and right of a dotted path, and take turns to show their movement. */
function Movements({ workout, room }: { workout: PlannedWorkout; /** Height left above the buttons. */ room: number }) {
  const { items } = workout;
  const wide = useWide();
  const { large } = useThemeText();
  const { reduceMotion } = useMotion();
  const [box, onLayout] = useBox();
  const [turn, setTurn] = useState(0);
  const showing = items[turn % items.length];
  const lasts = EXERCISES[showing.exerciseId].clip.cycleMs;
  useEffect(() => {
    if (reduceMotion) return undefined;
    const next = setTimeout(() => setTurn((value) => value + 1), Math.max(2400, lasts));
    return () => clearTimeout(next);
  }, [turn, lasts, reduceMotion]);
  // Everything in the workout is in view above the buttons, however short the phone; a long list scrolls.
  const row = Math.max(sp[60], Math.min(sp[112], (room - LEAN) / items.length));
  // Neighbours stand on opposite sides, so a figure can be taller than its own row.
  const art = large ? sp[96] : Math.round(Math.min(row * 1.38, sp[140]));
  const trail = useMemo(() => {
    if (!box.h || large) return '';
    const step = box.h / items.length;
    return smooth(items.flatMap((_, i): Point[] => {
      const left = i % 2 === 0;
      const x = left ? art * 0.6 : wide - art * 0.6;
      return [[x + (left ? 14 : -14), step * (i + 0.42) + jitter(i, 2) * 6], [x + (left ? 4 : -4), step * (i + 0.92)]];
    }));
  }, [box.h, large, items, art, wide]);
  return (
    <View onLayout={onLayout} style={[styles.movements, { marginTop: Math.max(sp[4], (art - row) / 2) }]}>
      {trail ? <Svg pointerEvents="none" width={wide} height={box.h} style={styles.trail}><Path d={trail} fill="none" stroke={c.pencilPale} strokeWidth={2.4} strokeLinecap="round" strokeDasharray="1 9" /></Svg> : null}
      {items.map((item, i) => {
        const left = large || i % 2 === 0;
        const { exerciseId } = item;
        const wash = Math.max(art * 0.52, Math.min(art * 0.84, sketchHeight(exerciseId, art) * 0.9));
        return (
          <Reveal key={item.key} index={i} tilt={left ? -3 : 3}>
            <View accessible accessibilityLabel={`${EXERCISES[exerciseId].name}, ${itemSummary(item)}`} style={[styles.stop, left ? null : styles.flip, { minHeight: row }]}>
              <View style={{ width: art, marginVertical: large ? 0 : (row - art) / 2 }}>
                <Blot w={art * 1.04} h={wash} tone={areaPaint(exerciseId)} seed={i * 3 + 4} rough={0.14} splash={false} delay={i * 70} style={[styles.wash, { bottom: art * 0.06 }]} />
                <Sketch exerciseId={exerciseId} size={art} square playing={item === showing} />
              </View>
              <View style={styles.words}>
                <Txt role="bodyStrong">{EXERCISES[exerciseId].name}</Txt>
                <Txt role="small" color={c.inkSoft}>{itemSummary(item)}</Txt>
              </View>
            </View>
          </Reveal>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: sp[6] },
  footer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: sp[8], paddingHorizontal: size.page, paddingTop: sp[6], paddingBottom: sp[10], backgroundColor: c.paper },
  start: { flexGrow: 1 },
  days: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -sp[10], columnGap: sp[4] },
  day: { alignItems: 'center', justifyContent: 'center' },
  dayWords: { paddingHorizontal: sp[12], paddingVertical: sp[6] },
  movements: { position: 'relative' },
  trail: { position: 'absolute', left: 0, top: 0 },
  stop: { flexDirection: 'row', alignItems: 'center', gap: sp[14] },
  flip: { flexDirection: 'row-reverse' },
  wash: { position: 'absolute' },
  words: { flexShrink: 1, backgroundColor: c.paper, borderRadius: sp[12], paddingVertical: sp[4] },
  change: { alignSelf: 'flex-start', marginLeft: -sp[8], marginTop: sp[24] },
});
