import { View } from 'react-native';
import Reanimated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';
import { clock, useApp, useNow, useTheme } from '../app';
import { dayMonth, moves, number, plannedWeight, setCount, upcoming, weekday, type PlannedMove, type Workout } from '../data/sample';
import { doneIn, doneSets, elapsed, nextOpen, ornamentFor, ornamentOf, totalSets } from '../data/state';
import { Figure } from '../parts/Figure';
import { Icon } from '../parts/Icon';
import { useGrow } from '../parts/motion';
import { Ornament } from '../parts/Ornament';
import { gradient } from '../parts/paint';
import { Button, Page, T, Tap } from '../parts/ui';
import { base } from '../theme.tokens';
import { confirmPage as s, vine } from './workout.tokens';
import { inWords, leafPath, say, useRoom, useTones } from './workoutParts';

/** Rows of a frieze: short, and as even as the count allows. */
const shelves = <X,>(list: X[]): X[][] => { const per = list.length === 4 ? 2 : 3, rows = []; for (let i = 0; i < list.length; i += per) rows.push(list.slice(i, i + per)); return rows; };
const loads = (m: PlannedMove) => {
  const half = moves[m.move].pair ? 2 : 1, all = m.sets.map(x => x.load / half), low = Math.min(...all), high = Math.max(...all);
  return !high ? 'Bodyweight' : (low === high ? high : low + '–' + high) + ' lb' + (half === 2 ? ' each' : '');
};

/** A look at the workout before anything starts. The clock waits for the button. */
export function Confirm() {
  const { state: { live, plan, history }, route, go, send } = useApp();
  const { composed, space } = useTheme();
  const tones = useTones(), room = useRoom();
  const workout: Workout = live?.workout ?? plan[route.params?.workout ?? 'full'] ?? plan.full;
  const finished = !live && workout.id === 'full' && history[0]?.id === 'today';
  const sets = live ? totalSets(workout) : setCount(workout);
  const now = useNow(1000, !!live && !live.pausedAt);
  const next = live && nextOpen(live, live.at);
  const day = upcoming.find(u => u.workout === workout.id);
  const begin = () => { send({ type: 'begin', workout: workout.id }); go('set', undefined, 'turn'); };
  const resume = () => { if (live?.pausedAt) send({ type: 'resume' }); go('set', undefined, 'turn'); };
  const rows = shelves(workout.moves), width = room.width - space.gutter * 2;
  let index = -1;
  const footer = live ? <Button label={next ? 'Return to ' + moves[workout.moves[next.move].move].name.toLowerCase() : 'Return to your workout'} trailing="next" onPress={resume} testID="return" />
    : finished ? <Button label="See it in your history" trailing="next" onPress={() => go('entry', { entry: 'today' })} testID="see-today" />
      : <Button label="Begin the workout" onPress={begin} feel="success" testID="begin" />;
  return <Page tabs footer={footer}>
    <View style={[s.head, composed && base.shrink]}>
      <View style={s.ornament}><Ornament of={live ? ornamentOf(live) : ornamentFor(workout, finished)} size={s.size} tones={tones} /></View>
      <T role="lead" tone="accentInk">{live ? (live.pausedAt ? 'Paused at ' : 'Under way, ') + clock(elapsed(live, now)) : finished ? 'Finished today' : day ? weekday(day.date) : dayMonth(upcoming[0].date)}</T>
      <T role={workout.name.length > 12 ? 'title' : 'hero'} accessibilityRole="header">{workout.name}</T>
      <T tone="soft">{live ? doneSets(live) + ' of ' + sets + ' sets done' : 'About ' + workout.minutes + ' minutes, ' + sets + ' sets'}</T>
    </View>
    <View style={s.frieze}>{rows.map((row, r) => <View key={r}>
      <View style={s.shelf}>{row.map(m => { index += 1; const i = index; return <Piece key={i + m.move} m={m} index={i} width={width / row.length} done={live ? doneIn(live, i) : 0} first={i === 0} last={i === workout.moves.length - 1} tight={room.tight} />; })}</View>
    </View>)}</View>
    <View style={base.between}>
      {!live && <Tap onPress={() => go('edit-workout', { workout: workout.id })} label="Edit this workout" style={s.edit} testID="edit-workout">
        <Icon name="edit" color={tones.ink} size={22} /><T role="label" tone="accentInk">Edit workout</T></Tap>}
      {!live && <T role="note" tone="soft">{number(plannedWeight(workout))} lb in all</T>}
      {live && <Tap onPress={() => { send({ type: 'pause' }); go('pause', undefined, 'rise'); }} label="Pause or finish early" style={s.edit}>
        <Icon name="pause" color={tones.ink} size={22} /><T role="label" tone="accentInk">Pause or finish early</T></Tap>}
    </View>
  </Page>;
}

/** One movement in the frieze: its figure stands on the stem, and its sets grow beneath as leaves. */
function Piece({ m, index, width, done, first, last, tight }: { m: PlannedMove; index: number; width: number; done: number; first: boolean; last: boolean; tight: boolean }) {
  const { go } = useApp();
  const { c, composed } = useTheme();
  const move = moves[m.move], size = Math.min(s.figureMost, width * (tight ? s.figureTight : s.figure));
  const grow = useGrow(true, 120 + index * 130);
  const label = move.name + ', ' + say.count(m.sets.length, 'set') + ', ' + loads(m) + (done ? ', ' + done + ' done' : '');
  return <Tap label={label} hint="Shows how to do it" onPress={() => go('movement', { move: m.move })} style={[s.cell, { width }]} testID={'piece-' + index}>
    {composed ? <><Figure move={m.move} size={size} still /><Stem width={width} count={m.sets.length} done={done} grow={grow} first={first} last={last} /></>
      : <><View style={[s.disc, { width: size, height: size, borderRadius: size / 2 }, gradient(index % 2 ? s.pool : s.sun)]}><Figure move={m.move} size={size * 0.86} still edge={c.raised} /></View>
        <View style={s.dots}>{m.sets.map((_, k) => <View key={k} style={[s.dot, { borderColor: c.chart3, backgroundColor: k < done ? c.action : c.raised }]} />)}</View></>}
    <T role="label" center style={s.name}>{move.name}</T>
    <T role="note" tone="soft" center>{loads(m)}</T>
  </Tap>;
}

function Stem({ width, count, done, grow, first, last }: { width: number; count: number; done: number; grow: SharedValue<number>; first: boolean; last: boolean }) {
  const tones = useTones();
  const { c } = useTheme();
  const line = useAnimatedStyle(() => ({ transform: [{ scaleX: 0.02 + 0.98 * grow.value }] }));
  const y = 5, gap = 24, from = width / 2 - gap * (count - 1) / 2, shape = leafPath(s.leaf, s.leafWidth);
  return <View style={{ width, height: s.stem }}>
    <Reanimated.View style={[base.cover, { transformOrigin: 'left center' }, line]}><Svg width={width} height={s.stem}>
      <Path d={`M${first ? 14 : 0} ${y}C${width * 0.3} ${y + 5} ${width * 0.7} ${y - 5} ${last ? width - 14 : width} ${y}`} stroke={tones.outline} strokeWidth={1.7} fill="none" strokeLinecap="round" />
    </Svg></Reanimated.View>
    {Array.from({ length: count }, (_, k) => <Sprout key={k} x={from + k * gap} y={y} turn={180 - (k - (count - 1) / 2) * 20} grow={grow} part={k / count}>
      <Path d={shape} fill={k < done ? tones.ink : c.page} stroke={k < done ? tones.ink : tones.outline} strokeWidth={vine.ring * 0.62} strokeLinejoin="round" />
    </Sprout>)}
  </View>;
}
function Sprout({ x, y, turn, grow, part, children }: { x: number; y: number; turn: number; grow: SharedValue<number>; part: number; children: React.ReactNode }) {
  const open = useAnimatedStyle(() => ({ transform: [{ scale: Math.max(0.02, Math.min(1, (grow.value - 0.35 * part) / 0.62)) }] }));
  const box = s.leaf * 2 + 4;
  return <Reanimated.View style={[{ position: 'absolute', left: x - box / 2, top: y - box / 2, width: box, height: box }, open]}>
    <Svg width={box} height={box} viewBox={`${-box / 2} ${-box / 2} ${box} ${box}`}><G rotation={turn}>{children}</G></Svg></Reanimated.View>;
}
