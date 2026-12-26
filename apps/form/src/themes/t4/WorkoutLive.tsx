// A workout that is under way: logging a set, resting and pausing all happen in the same place, so the land, the trail and
// the light carry on between them.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Ellipse, Path, Rect } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDemo, useNow, useRoom } from '../t3t4-core/app';
import { clock, doneCount, elapsedSeconds, exerciseOf, lastTimeOf, loadText, nextOpen, plural, repsText, restLeft, sessionTotals, sessionWorkout, setKey, stepFrom, totalSets, type Exercise, type Session, type SetPlan, type Workout } from '../t3t4-core/model';
import { TrailFigure } from './Figure';
import { breeze, Icon, Press, RoundButton, signPath, SignButton, Txt, type IconName } from './kit';
import { useSheet, useTopInset } from './stage';
import { c, motion, size, sp, type } from './tokens';
import { sitClip, stretchClip, walkClip } from './WorkoutPoses';
import { EndSheet, StopSheet, SwapFor } from './WorkoutSheets';
import { Ripples, TrailStrip, useTrail } from './WorkoutTrail';
import { Birds, Clearing, DaySky, HILLS, Land, LAND, Mist, Passing, useDay, type SunArc, type Weather } from './WorkoutWorld';

/** The space this screen really has, how far the sky reaches up behind the status bar, and whether big text needs the page to scroll. */
export function useOutdoors() {
  const room = useRoom();
  const insets = useSafeAreaInsets();
  const top = useTopInset();
  const bottom = Platform.OS === 'web' ? (room.tall ? size.bottomTall : size.bottomShort) : insets.bottom;
  return { ...room, large: room.fontScale > 1.25, top, body: room.height - top - size.tabBar - bottom };
}

const LINES = ['Strong and steady.', 'That set counts.', 'Nicely controlled.', 'Lovely work.', 'Steady progress.', 'Well done.', 'Good work.'];
const KIND = ['Let your shoulders drop.', 'Shake out your hands.', 'A sip of water would be good.', 'Slow breath in, longer breath out.', 'Look up at the hills for a moment.'];
/** What to say about the set just logged. The end of an exercise and the halfway point get their own words. */
function warmLine(session: Session, workout: Workout): string {
  const item = workout.items.findIndex((row) => row.sets.some((_, i) => setKey(row, i) === session.lastLogged));
  if (item >= 0 && workout.items[item].sets.every((_, i) => session.done[setKey(workout.items[item], i)])) return `${exerciseOf(workout.items[item].exerciseId).short} done.`;
  if (doneCount(session) === Math.ceil(totalSets(workout) / 2)) return 'Halfway there.';
  return LINES[(session.beat - 1 + LINES.length) % LINES.length];
}
/** The one line that stays with the main sign when big text makes the page scroll. */
function setLine(session: Session, workout: Workout, next: boolean): string {
  const row = workout.items[session.item];
  const exercise = exerciseOf(row.exerciseId);
  if (!next && !nextOpen(workout, session.done, session)) return 'Every set done';
  const set = session.done[setKey(row, session.set)] ?? row.sets[session.set];
  return `${next ? 'Next: set' : 'Set'} ${session.set + 1} of ${row.sets.length}, ${repsText(exercise, set.reps)}, ${loadText(exercise, set.kg).replace('B', 'b')}`;
}

/** Runs one press and ignores another right after it, so a double tap never presses the sign that has just taken this one's place. */
type Once = (go: () => void) => () => void;
function useOnce(): Once {
  const last = useRef(0);
  return (go) => () => { const now = Date.now(); if (now - last.current < 700) return; last.current = now; go(); };
}
/** Movements done on the ground: they leave the whole width above them free. */
const LOW = /^(press|push|plank|deadbug|bridge)$/;

export function WorkoutLive() {
  const { state, reduceMotion } = useDemo();
  const out = useOutdoors();
  const session = state.session!;
  const workout = sessionWorkout(state);
  const weather: Weather = session.pausedAt !== null ? 'mist' : session.phase === 'resting' ? 'rest' : 'walk';
  const row = workout.items[session.item];
  const doing = exerciseOf(row.exerciseId);
  const [steps, setSteps] = useState<string | null>(null);
  const reading = !out.compact && !out.large && weather === 'walk' && steps === row.uid;
  const day = useDay(session, workout, out.compact || reading);
  const once = useOnce();
  const strip = out.compact ? 78 : 92;
  const map = useTrail(workout, out.width, strip);
  const [measured, setMeasured] = useState(out.body);
  const body = out.large ? out.body : measured;
  const grown = Math.max(0, out.fontScale - 1) * 170;
  const panel = grown + (weather === 'mist' ? (out.compact ? 336 : 346) : weather === 'rest' ? strip + (out.compact ? 164 : 178) : strip + (out.compact ? 244 : 300));
  const edge = weather === 'mist' ? CREST : strip;
  const scene = out.large ? body * 0.5 : body - panel;
  const ground = useSharedValue(scene);
  useEffect(() => { ground.value = reduceMotion ? scene : withTiming(scene, { duration: motion.rise + 120, easing: breeze }); }, [scene, reduceMotion, ground]);
  const lifted = useAnimatedStyle(() => ({ transform: [{ translateY: ground.value }] }));
  const scroll = useSharedValue(0);
  const [opened] = useState(session.beat);
  const fresh = session.beat > opened;
  const printX = lastPrint(session, workout, map);
  const low = LOW.test(doing.movement);
  // Arms overhead need room under the Finish sign; on a short phone, lying down needs room beside the words.
  const reaching = !out.large && weather === 'walk' && doing.movement === 'overhead';
  const figure = Math.min(out.compact ? (out.large ? 128 : 204) : out.large ? 176 : 268, out.width * 0.68) * (reaching ? (out.compact ? 0.86 : 0.87) : 1);
  const at = { session, workout };
  const nudge = out.compact && weather === 'walk' && /^(press|deadbug)$/.test(doing.movement) ? -figure * 0.12 : 0;
  const arc = useMemo((): SunArc => {
    const y = scene - HILLS;
    if (out.large) return { x: out.width * 0.82, rx: out.width * 0.1, y, ry: Math.max(40, y - 132), from: Math.PI / 2 };
    return out.compact ? { x: out.width * 0.75, rx: out.width * 0.17, y, ry: y - 122, from: 1.62 } : { x: out.width * 0.71, rx: out.width * 0.24, y, ry: y - 130, from: 1.8 };
  }, [scene, out.compact, out.large, out.width]);
  const land = (
    <Land width={out.width} day={day} stops={workout.items.length} reach={out.compact ? 0.5 : 0.8} weather={weather}>
      <Clearing width={out.width} height={out.compact ? 190 : 270} here={weather === 'rest'} />
      {fresh ? <Birds key={session.beat} x={out.width * 0.5} y={LAND - 110} to={[out.width * 0.5, -230]} /> : null}
      <View style={[s.walker, weather === 'mist' && s.sitting, { width: figure, height: figure, marginRight: nudge }]}><Aside away={reading} by={/^(press|deadbug)$/.test(doing.movement) ? 0.74 : 0.82} size={figure}><Walker weather={weather} exercise={doing} size={figure} item={session.item} /></Aside></View>
      {weather === 'mist' ? <Mist width={out.width} height={LAND - 60} /> : null}
    </Land>
  );
  const trail = weather === 'mist' ? <Crest width={out.width} /> : <TrailStrip session={session} workout={workout} map={map} room={out.width} scroll={scroll} />;
  const main = weather === 'mist' ? <KeepGoing /> : weather === 'rest' ? <Ready once={once} /> : <LogSign {...at} once={once} />;

  // Big text: the page scrolls under one pinned sign, with the walker straight below the name and the words on the ground.
  if (out.large) {
    return (
      <View testID="t4-workout" style={s.fill}>
        <DaySky width={out.width} height={body} top={out.top} ground={ground} day={day} arc={arc} aside={weather === 'mist' || (reading && low)} />
        <ScrollView style={s.fill} contentContainerStyle={s.grow} showsVerticalScrollIndicator={false}>
          <View style={s.wordsLarge}>{weather === 'mist' ? <PausedWords session={session} /> : weather === 'rest' ? <RestWords {...at} /> : <SetName {...at} />}</View>
          <View pointerEvents="none" style={[s.landLarge, { height: figure + sp[40] + sp[72] }]}><View style={s.landIn}>{land}</View></View>
          {trail}
          <View style={s.groundLarge}>{weather === 'mist' ? <Help {...at} /> : weather === 'rest' ? <><RestKind session={session} color={c.onForest} /><RestNext {...at} /><MoreRest /></> : <><SetCue {...at} ink={c.onForest} /><SetPanel {...at} stacked wide /></>}</View>
        </ScrollView>
        <View style={s.footLarge}>{weather === 'mist' ? null : <Txt role="noteStrong" color={c.onForest}>{setLine(session, workout, weather === 'rest')}</Txt>}{main}</View>
      </View>
    );
  }
  return (
    <View testID="t4-workout" style={s.fill} onLayout={(event) => setMeasured(event.nativeEvent.layout.height)}>
      <DaySky width={out.width} height={body} top={out.top} ground={ground} day={day} arc={arc} aside={weather === 'mist' || (reading && low)}>{weather === 'rest' ? <Passing width={out.width} y={out.top + sp[72] * 2} /> : null}</DaySky>
      {/* Dark ground below everything, so nothing shows through while the panel changes height. */}
      <View pointerEvents="none" style={s.under}><Reanimated.View style={[s.backing, { top: edge, height: body }, lifted]} /></View>
      <Reanimated.View style={[s.ground, lifted]}>
        {/* Cut off at the screen's edges, or the browser could scroll the whole app sideways into it. */}
        <View pointerEvents="none" style={[s.land, { height: LAND * 3 }]}>{land}</View>
        {trail}
        <View style={[s.panel, weather === 'mist' && s.panelMist, { minHeight: panel - edge }]}>
          {weather === 'mist' ? <>{main}<Help {...at} /></> : weather === 'rest' ? <RestNext {...at} /> : <SetPanel {...at} stacked={!out.compact} />}
        </View>
        {fresh && printX !== null && weather !== 'mist' ? <View pointerEvents="none" style={[s.scene, { top: -LAND, height: LAND + map.height }]}><Ripples key={session.beat} x={printX} y={LAND + map.top} scroll={scroll} /></View> : null}
      </Reanimated.View>
      {weather === 'mist' ? null : <View style={s.foot}>{weather === 'rest' ? <MoreRest /> : null}<View style={s.fill}>{main}</View></View>}
      <View pointerEvents="box-none" style={s.words}>
        {weather === 'mist' ? <PausedWords session={session} /> : weather === 'rest' ? <><RestWords {...at} /><RestKind session={session} /></> : <><SetName {...at} wide={reading} /><SetCue {...at} wide={reading && low} shown={reading} onShow={out.compact ? undefined : (on) => setSteps(on ? row.uid : null)} /></>}
      </View>
    </View>
  );
}
type At = { session: Session; workout: Workout };
function lastPrint(session: Session, workout: Workout, map: ReturnType<typeof useTrail>): number | null {
  const item = workout.items.findIndex((row) => row.sets.some((_, i) => setKey(row, i) === session.lastLogged));
  if (item < 0) return null;
  return map.stops[item].prints[workout.items[item].sets.findIndex((_, i) => setKey(workout.items[item], i) === session.lastLogged)];
}
function Crest({ width }: { width: number }) {
  return <Svg width={width} height={CREST}><Path d={`M0 14 C${width * 0.2} 2 ${width * 0.4} 4 ${width * 0.56} 13 C${width * 0.72} 22 ${width * 0.88} 8 ${width} 6 L${width} ${CREST} L0 ${CREST} Z`} fill={c.pine} /></Svg>;
}
const CREST = 28;

/** Does the exercise while you log it, walks on once a set is in, then stretches; on a pause, sits down on the bench. */
function Walker({ weather, exercise, size: dim, item }: { weather: Weather; exercise: Exercise; size: number; item: number }) {
  const { reduceMotion } = useDemo();
  const from = useRef(item);
  const [walking, setWalking] = useState(false);
  useEffect(() => {
    if (weather !== 'rest' || reduceMotion) { setWalking(false); from.current = item; return undefined; }
    setWalking(true);
    const timer = setTimeout(() => setWalking(false), from.current === item ? 1040 : 2080);
    from.current = item;
    return () => clearTimeout(timer);
  }, [weather, item, reduceMotion]);
  if (weather === 'walk') return <><View style={StyleSheet.absoluteFill}><Support exercise={exercise} size={dim} /></View><TrailFigure exercise={exercise} size={dim} /></>;
  if (weather === 'mist') return <><View style={StyleSheet.absoluteFill}><Bench size={dim} /></View><TrailFigure clip={sitClip} size={dim} /></>;
  return <TrailFigure key={walking ? 'walk' : 'stretch'} clip={walking ? walkClip : stretchClip} size={dim} />;
}
/** Steps back a little while the instructions are open, with both feet on the same ground. */
function Aside({ away, by, size: dim, children }: { away: boolean; by: number; size: number; children: ReactNode }) {
  const { reduceMotion } = useDemo();
  const near = useSharedValue(away ? by : 1);
  const to = away ? by : 1;
  useEffect(() => { near.value = reduceMotion ? to : withTiming(to, { duration: motion.rise, easing: breeze }); }, [to, reduceMotion, near]);
  const placed = useAnimatedStyle(() => { const gap = (1 - near.value) * dim; return { transform: [{ translateX: gap * 0.44 }, { translateY: gap * FEET }, { scale: near.value }] }; }, [dim]);
  return <Reanimated.View style={placed}>{children}</Reanimated.View>;
}
/** How far below its middle the figure's feet are, as a share of its size. */
const FEET = 0.442;
/** Some movements lean on something or sit down to it. Out here that is a standing stone and a tree stump. */
function Support({ exercise, size: dim }: { exercise: Exercise; size: number }) {
  const wall = exercise.movement === 'wallpush';
  if (!wall && exercise.id !== 'chair-squat') return null;
  return (
    <Svg width={dim} height={dim} viewBox="0 0 240 240">
      {wall ? <><Path d="M181 228 L183 66 C184 48 198 40 214 44 C232 48 240 64 241 84 L246 228 Z" fill={c.stone} /><Path d="M206 58 C198 60 194 66 194 78 L193 118" stroke={c.dayDeep} strokeWidth={4} strokeLinecap="round" fill="none" opacity={0.6} /></>
        : <><Path d="M36 176 L84 176 L87 218 C90 224 94 226 98 228 L22 228 C28 226 32 222 33 216 Z" fill={c.bark} /><Path d="M36 176 C36 169 84 169 84 176 C84 183 36 183 36 176 Z" fill={c.ochreDeep} /></>}
    </Svg>
  );
}
function Bench({ size: dim }: { size: number }) {
  return (
    <Svg width={dim} height={dim} viewBox="0 0 240 240">
      <Path d="M32 226 L38 190 M118 226 L112 190 M36 190 L28 128" stroke={c.bark} strokeWidth={8} strokeLinecap="round" />
      <Rect x={20} y={186} width={108} height={11} rx={4} fill={c.bark} /><Rect x={24} y={132} width={13} height={40} rx={4} fill={c.bark} />
    </Svg>
  );
}

/* ---------------- logging a set ---------------- */

function Elapsed({ session }: { session: Session }) {
  const now = useNow(session.pausedAt === null, 500);
  const seconds = elapsedSeconds(session, now);
  return <Txt role="number" numberOfLines={1} accessibilityLabel={`${Math.floor(seconds / 60)} minutes ${seconds % 60} seconds so far`}>{clock(seconds)}</Txt>;
}
function SkyRow({ session }: { session: Session }) {
  const { state, act } = useDemo();
  const { open } = useSheet();
  const { large } = useOutdoors();
  const { sets, ofSets } = sessionTotals(state);
  const finish = () => { if (sets === ofSets) act({ type: 'finish', now: Date.now() }); else open(sets ? 'Finish here?' : 'Leave this workout?', <EndSheet />); };
  return (
    <View style={s.sky}>
      <RoundButton icon="pause" label="Pause" color={c.day} onPress={() => act({ type: 'pause', now: Date.now() })} />
      <View style={s.fill}><Elapsed session={session} /></View>
      {large ? <RoundButton icon="flag" label="Finish" color={c.day} onPress={finish} /> : <SignButton small tone="clear" label="Finish" onPress={finish} />}
    </View>
  );
}

function SetName({ session, workout, wide }: At & { wide?: boolean }) {
  const over = !nextOpen(workout, session.done, session);
  const { large } = useOutdoors();
  return <><SkyRow session={session} /><Txt role="title" accessibilityRole="header" style={large || wide ? null : s.column}>{over ? 'Every set done' : exerciseOf(workout.items[session.item].exerciseId).name}</Txt></>;
}
/** The one-line cue. With `onShow` the three steps unfold here beside the walker; otherwise they open over the page. */
function SetCue({ session, workout, shown, wide, onShow, ink = c.ink }: At & { shown?: boolean; wide?: boolean; onShow?: (on: boolean) => void; ink?: string }) {
  const { open } = useSheet();
  const row = workout.items[session.item];
  const exercise = exerciseOf(row.exerciseId);
  const column = ink === c.ink && !wide ? s.column : null;
  if (!nextOpen(workout, session.done, session)) return <Txt color={ink} style={column}>You’ve reached the top. Take in the view.</Txt>;
  const how = () => { if (onShow) onShow(!shown); else open(exercise.name, <StopSheet workoutId={workout.id} uid={row.uid} />); };
  return (
    <Press onPress={how} expanded={onShow ? !!shown : undefined} label={`${shown ? exercise.steps.join(' ') : exercise.cue} ${shown ? 'Hide the steps' : 'Show how to do it'}`} style={column}>
      {shown ? exercise.steps.map((step, i) => <View key={step} style={s.step}><Txt role="heading" color={c.clay}>{i + 1}</Txt><Txt style={s.fill}>{step}</Txt></View>) : <Txt color={ink}>{exercise.cue}</Txt>}
      <View style={s.how}><Txt role="strong" color={ink} style={s.link}>{shown ? 'Hide steps' : 'How to do it'}</Txt><Icon name={shown ? 'chevron-up' : 'chevron-down'} size={20} color={ink} /></View>
    </Press>
  );
}

function SetPanel({ session, workout, stacked, wide }: At & { stacked?: boolean; wide?: boolean }) {
  const { act } = useDemo();
  const { open } = useSheet();
  const row = workout.items[session.item];
  const exercise = exerciseOf(row.exerciseId);
  const plan = row.sets[session.set];
  const key = setKey(row, session.set);
  const logged = session.done[key];
  const back = stepFrom(workout, session, -1);
  const on = stepFrom(workout, session, 1);
  const edit = (change: Partial<SetPlan>) => act({ type: 'edit-set', workoutId: workout.id, uid: row.uid, set: session.set, ...change });
  const step = exercise.timed ? 5 : 1;
  return (
    <View style={s.set}>
      <View style={s.setHead}>
        <RoundButton icon="chevron-left" label="Back one set" color={c.forest} ink={c.onForest} disabled={!back} onPress={() => back && act({ type: 'goto', ...back })} />
        <Txt role="heading" color={c.onForest} center accessibilityRole="header" style={s.setName}>Set {session.set + 1} of {row.sets.length}</Txt>
        <RoundButton icon="chevron-right" label="On one set" color={c.forest} ink={c.onForest} disabled={!on} onPress={() => on && act({ type: 'goto', ...on })} />
        <View style={s.fill} />
        <Press label={`Swap ${exercise.name} for something else`} onPress={() => open('Swap this exercise', <SwapFor workoutId={workout.id} uid={row.uid} />)}><View style={s.swap}><Icon name="repeat" size={20} color={c.onForest} /><Txt role="strong" color={c.onForest}>Swap</Txt></View></Press>
      </View>
      {logged ? (
        <View style={stacked ? s.loggedTall : s.logged}>
          {stacked ? (
            <View accessible accessibilityLabel={`${repsText(exercise, logged.reps)}, ${loadText(exercise, logged.kg)}`} style={s.done}>
              <View style={s.value}><Txt role="figure" color={c.sun}>{logged.reps}</Txt><Txt role="strong" color={c.onForestSoft}>{exercise.timed ? 'seconds' : logged.reps === 1 ? 'rep' : 'reps'}</Txt></View>
              {logged.kg > 0 ? <View style={s.value}><Txt role="figure" color={c.sun}>{logged.kg}</Txt><Txt role="strong" color={c.onForestSoft}>{exercise.each ? 'kg each' : 'kg'}</Txt></View> : <Txt role="heading" color={c.onForest}>Bodyweight</Txt>}
            </View>
          ) : null}
          <View style={s.loggedRow}>
            <View style={s.fill}>{stacked ? null : <Txt role="heading" color={c.onForest}>{repsText(exercise, logged.reps)}, {loadText(exercise, logged.kg).replace('B', 'b')}</Txt>}<Txt color={c.onForestSoft}>This set is done.</Txt></View>
            <Press label={`Undo set ${session.set + 1}`} onPress={() => act({ type: 'unlog', key })}><View style={s.swap}><Icon name="undo-2" size={20} color={c.onForest} /><Txt role="strong" color={c.onForest}>Undo</Txt></View></Press>
          </View>
        </View>
      ) : (
        <View style={[s.numbers, wide && s.numbersWide]}>
          <Stepper value={plan.reps} unit={exercise.timed ? 'seconds' : plan.reps === 1 ? 'rep' : 'reps'} name={exercise.timed ? 'time' : 'reps'} stacked={stacked} onChange={(by) => edit({ reps: plan.reps + by * step })} />
          {exercise.kg > 0 ? <Stepper value={plan.kg} unit={exercise.each ? 'kg each' : 'kg'} name="weight" stacked={stacked} none={plan.kg <= 0 ? 'Bodyweight' : undefined} onChange={(by) => edit({ kg: plan.kg + by })} />
            : <View style={s.body}><Txt role="heading" color={c.onForest} center>Bodyweight</Txt><Txt role="note" color={c.onForestSoft} center>No weights needed</Txt></View>}
        </View>
      )}
      <Aim session={session} exercise={exercise} small={!stacked} />
    </View>
  );
}
/** A quiet line under the numbers: the rest that is still running if you stepped away from it, or what you did last time. */
function Aim({ session, exercise, small }: { session: Session; exercise: Exercise; small: boolean }) {
  const { state } = useDemo();
  const left = restLeft(session, useNow(session.restEndsAt !== null, 1000));
  const last = lastTimeOf(state, exercise.id);
  const words = left ? `${clock(left)} of rest left` : last ? `Last time: ${repsText(exercise, last.reps)}${last.kg ? ` at ${loadText(exercise, last.kg)}` : ''}` : 'First time with this one. Start light.';
  return <Txt role={small ? 'note' : 'body'} color={c.onForestSoft} center>{words}</Txt>;
}

const STONE_H = 48;
/** A flat stepping stone to press: more on the right, less on the left. */
function Stone({ sign, label, onPress, dim }: { sign: 1 | -1; label: string; onPress: () => void; dim: number }) {
  return (
    <Press label={label} onPress={onPress}>
      <View style={[s.stone, { width: dim, height: STONE_H }]}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}><Svg width={dim} height={STONE_H}><Ellipse cx={dim / 2} cy={STONE_H / 2} rx={dim / 2} ry={Math.min(dim / 2, 22)} fill={c.sage} /></Svg></View>
        <View><Icon name={sign === 1 ? 'plus' : 'minus'} size={24} color={c.pine} /></View>
      </View>
    </Press>
  );
}
function Stepper({ value, unit, name, none, stacked, onChange }: { value: number; unit: string; name: string; none?: string; stacked?: boolean; onChange: (by: 1 | -1) => void }) {
  const dim = stacked ? 76 : 48;
  const less = <Stone sign={-1} dim={dim} label={`Less ${name}`} onPress={() => onChange(-1)} />;
  const more = <Stone sign={1} dim={dim} label={`More ${name}`} onPress={() => onChange(1)} />;
  const spoken = none ?? `${value} ${unit}`;
  if (stacked) {
    return (
      <View style={s.stepTall}>
        <View accessible accessibilityLabel={spoken} accessibilityLiveRegion="polite" style={s.value}>{none ? <Txt role="title" color={c.onForest} style={s.none}>{none}</Txt> : <><Txt role="figure" color={c.onForest}>{value}</Txt><Txt role="strong" color={c.onForestSoft}>{unit}</Txt></>}</View>
        <View style={s.stones}>{less}{more}</View>
      </View>
    );
  }
  return (
    <View style={s.stepFlat}>
      {less}
      <View accessible accessibilityLabel={spoken} accessibilityLiveRegion="polite" style={s.valueFlat}>{none ? <Txt role="noteStrong" color={c.onForest} center>Body-weight</Txt> : <><Txt role="number" color={c.onForest}>{value}</Txt><Txt role="note" color={c.onForestSoft} numberOfLines={1}>{unit}</Txt></>}</View>
      {more}
    </View>
  );
}

function LogSign({ session, workout, once }: At & { once: Once }) {
  const { act } = useDemo();
  const logged = session.done[setKey(workout.items[session.item], session.set)];
  const next = nextOpen(workout, session.done, session);
  if (!next) return <SignButton label="Finish workout" onPress={once(() => act({ type: 'finish', now: Date.now() }))} />;
  if (logged) return <SignButton label="On to the next set" onPress={once(() => act({ type: 'goto', ...next }))} />;
  return <SignButton label="Log set" icon="footprints" onPress={once(() => act({ type: 'log', now: Date.now() }))} testID="t4-log-set" />;
}

/* ---------------- resting ---------------- */

function RestWords({ session, workout }: At) {
  const { tall, fontScale } = useRoom();
  const left = restLeft(session, useNow(true, 250));
  const grow = Math.min(fontScale, 1.2);
  const big = tall ? { fontSize: size.restClock * grow, lineHeight: size.restClock * grow } : null;
  return (
    <>
      <SkyRow session={session} />
      <View pointerEvents="none">
        <Txt role="title" accessibilityLiveRegion="polite" style={s.line}>{warmLine(session, workout)}</Txt>
        <Txt role="figure" numberOfLines={1} style={big} accessibilityLabel={`${left} seconds of rest left`}>{clock(left)}</Txt>
      </View>
    </>
  );
}
/** One kind thing to do while you wait. It changes halfway through, and again when it is nearly time. */
function RestKind({ session, color = c.ink }: { session: Session; color?: string }) {
  const left = restLeft(session, useNow(true, 1000));
  return <Txt color={color} style={color === c.ink ? s.column : null}>{left <= 10 ? 'Nearly time to start again.' : KIND[(session.beat + (left < session.restTotal / 2 ? 1 : 0)) % KIND.length]}</Txt>;
}
/** What is coming, with a step back to the set just done and a step on to the next. */
function RestNext({ session, workout }: At) {
  const { act } = useDemo();
  const { compact } = useRoom();
  const row = workout.items[session.item];
  const exercise = exerciseOf(row.exerciseId);
  const set = row.sets[session.set];
  const lastAt = workout.items.flatMap((item, i) => item.sets.map((_, n) => ({ item: i, set: n, key: setKey(item, n) }))).find((at) => at.key === session.lastLogged);
  return (
    <View style={s.next}>
      <RoundButton icon="chevron-left" label="Back to the set you just did" color={c.forest} ink={c.onForest} disabled={!lastAt} onPress={() => lastAt && act({ type: 'goto', item: lastAt.item, set: lastAt.set })} />
      <View style={s.fill}><Txt role={compact ? 'noteStrong' : 'strong'} color={c.onForest} center>Next: {exercise.name}</Txt><Txt role={compact ? 'note' : 'body'} color={c.onForestSoft} center>Set {session.set + 1}: {repsText(exercise, set.reps)}, {loadText(exercise, set.kg).replace('B', 'b')}</Txt></View>
      <RoundButton icon="chevron-right" label="On to the next set" color={c.forest} ink={c.onForest} onPress={() => act({ type: 'rest-end' })} />
    </View>
  );
}
function MoreRest() {
  const { act } = useDemo();
  return <Press label="15 more seconds" onPress={() => act({ type: 'rest-more', seconds: 15 })}><View style={s.more}><Txt role="button" color={c.onForest}>+15 sec</Txt></View></Press>;
}
function Ready({ once }: { once: Once }) {
  const { act } = useDemo();
  return <SignButton label="I’m ready" onPress={once(() => act({ type: 'rest-end' }))} />;
}

/* ---------------- pausing ---------------- */

function PausedWords({ session }: { session: Session }) {
  const { state } = useDemo();
  const { tall, fontScale } = useRoom();
  const { sets, ofSets } = sessionTotals(state);
  const seconds = elapsedSeconds(session, Date.now());
  const grow = Math.min(fontScale, 1.2);
  return (
    <View pointerEvents="none" style={s.pausedColumn}>
      <Txt role="heading" accessibilityRole="header">Take your time</Txt>
      <Txt role="figure" numberOfLines={1} style={tall ? { fontSize: size.restClock * grow, lineHeight: size.restClock * grow } : null} accessibilityLabel={`Paused at ${Math.floor(seconds / 60)} minutes ${seconds % 60} seconds`}>{clock(seconds)}</Txt>
      <Txt>Your clock is stopped.{'\n'}{sets} of {plural(ofSets, 'set')} done.</Txt>
    </View>
  );
}
function KeepGoing() {
  const { act } = useDemo();
  return <SignButton label="Keep going" onPress={() => act({ type: 'resume', now: Date.now() })} />;
}
function Help({ session, workout }: At) {
  const { state, act, go } = useDemo();
  const { open } = useSheet();
  const { sets } = sessionTotals(state);
  const name = exerciseOf(workout.items[session.item].exerciseId).name.toLowerCase();
  const ask = (text: string) => { act({ type: 'ask', text, from: 'workout' }); go('coach'); };
  return (
    <>
      <View style={s.post}>
        <View pointerEvents="none" style={s.pole} />
        <Arm label="I’m not feeling well" icon="heart" onPress={() => ask('I’m not feeling well')} />
        <Arm left label="This isn’t working for me" icon="repeat" onPress={() => ask('This isn’t working for me')} />
        <Arm label="Ask the demo coach" icon="message-circle" onPress={() => ask(`I have a question about the ${name}`)} />
      </View>
      <Press label={sets ? 'Finish here. What you’ve done is saved' : 'Leave this workout'} onPress={() => open(sets ? 'Finish here?' : 'Leave this workout?', <EndSheet />)}>
        <View style={s.end}><Txt role="strong" color={c.onForest} style={s.link}>{sets ? 'Finish here' : 'Leave this workout'}</Txt><Txt role="note" color={c.onForestSoft} center>{sets ? 'What you’ve done is saved' : 'Nothing is logged yet'}</Txt></View>
      </Press>
    </>
  );
}
/** One arm of the signpost, pointing left or right. */
function Arm({ label, icon, left, onPress }: { label: string; icon: IconName; left?: boolean; onPress: () => void }) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  return (
    <Press label={label} onPress={onPress} style={left ? s.armLeft : s.armRight}>
      <View onLayout={(event) => setBox({ w: event.nativeEvent.layout.width, h: event.nativeEvent.layout.height })} style={[s.arm, left && s.armIn]}>
        {box.w ? <View pointerEvents="none" style={StyleSheet.absoluteFill}><Svg width={box.w} height={box.h}><Path d={signPath(box.w, box.h, 18)} fill={c.sage} transform={left ? `translate(${box.w} 0) scale(-1 1)` : undefined} /></Svg></View> : null}
        <View><Icon name={icon} size={20} color={c.pine} /></View><Txt role="strong" color={c.pine} style={s.shrink}>{label}</Txt>
      </View>
    </Press>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexShrink: 1 }, grow: { flexGrow: 1 },
  under: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden' }, backing: { position: 'absolute', left: 0, right: 0, backgroundColor: c.pine },
  ground: { position: 'absolute', left: 0, right: 0, top: 0 }, land: { position: 'absolute', left: 0, right: 0, bottom: '100%', marginBottom: -sp[56], overflow: 'hidden', justifyContent: 'flex-end' }, panel: { backgroundColor: c.pine, paddingHorizontal: size.gutter, marginTop: -size.hair, gap: sp[10] }, panelMist: { paddingTop: sp[6] },
  walker: { position: 'absolute', right: -sp[8], bottom: sp[48] }, sitting: { right: -sp[28] },
  words: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: size.gutter }, wordsLarge: { paddingHorizontal: size.gutter },
  landLarge: { overflow: 'hidden', marginTop: -sp[72], zIndex: -1, marginBottom: -sp[56] }, landIn: { position: 'absolute', left: 0, bottom: 0 }, groundLarge: { backgroundColor: c.pine, paddingHorizontal: size.gutter, paddingBottom: sp[24], flexGrow: 1, marginTop: -size.hair, gap: sp[14] },
  scene: { position: 'absolute', left: 0, right: 0, overflow: 'hidden' }, foot: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: sp[12], backgroundColor: c.pine, paddingHorizontal: size.gutter, paddingTop: sp[8], paddingBottom: sp[28] },
  footLarge: { backgroundColor: c.pine, borderTopWidth: size.line, borderColor: c.forest, paddingHorizontal: size.gutter, paddingTop: sp[8], paddingBottom: sp[14], gap: sp[8] },
  sky: { flexDirection: 'row', alignItems: 'center', gap: sp[12], minHeight: size.button },
  column: { width: size.words }, line: { maxWidth: size.said }, step: { flexDirection: 'row', gap: sp[8], marginTop: sp[6] }, how: { flexDirection: 'row', alignItems: 'center', gap: sp[4], minHeight: sp[32] }, link: { textDecorationLine: 'underline' },
  set: { gap: sp[8], paddingBottom: sp[4] }, setHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: sp[6] }, setName: { minWidth: sp[72] + sp[24] },
  swap: { flexDirection: 'row', alignItems: 'center', gap: sp[8], minHeight: size.touch, paddingHorizontal: sp[12] },
  numbers: { flexDirection: 'row', gap: sp[10], alignItems: 'center' }, numbersWide: { flexDirection: 'column', alignItems: 'stretch', gap: sp[20] }, body: { flex: 1, minHeight: size.button, justifyContent: 'center' },
  stepTall: { flex: 1, alignItems: 'center', gap: sp[2] }, stepFlat: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: size.button },
  value: { flexDirection: 'row', alignItems: 'baseline', gap: sp[6], minHeight: sp[56] }, valueFlat: { alignItems: 'center', flexShrink: 1 }, none: { lineHeight: type.figure.lineHeight },
  stones: { flexDirection: 'row', gap: sp[8] }, stone: { alignItems: 'center', justifyContent: 'center' },
  logged: { minHeight: size.button, justifyContent: 'center' }, loggedTall: { minHeight: sp[56] * 2, justifyContent: 'space-between' }, loggedRow: { flexDirection: 'row', alignItems: 'center', gap: sp[8] }, done: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: sp[32] },
  next: { flexDirection: 'row', alignItems: 'center', gap: sp[4], minHeight: size.button }, 
  more: { minHeight: size.button, justifyContent: 'center', paddingHorizontal: sp[12] }, 
  pausedColumn: { paddingTop: sp[16] },
  post: { gap: sp[4] }, pole: { position: 'absolute', left: size.half, top: -sp[14], bottom: -sp[6], width: sp[12], marginLeft: -sp[6], borderRadius: size.crest, backgroundColor: c.bark },
  armRight: { alignSelf: 'flex-end' }, armLeft: { alignSelf: 'flex-start' }, arm: { minHeight: size.touch + sp[4], flexDirection: 'row', alignItems: 'center', gap: sp[10], paddingLeft: sp[20], paddingRight: sp[40] }, armIn: { paddingLeft: sp[40], paddingRight: sp[20] },
  end: { minHeight: size.touch, alignItems: 'center', justifyContent: 'center' },
});
