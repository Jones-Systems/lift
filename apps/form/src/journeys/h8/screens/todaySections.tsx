import { View } from 'react-native';
import Reanimated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { clock, useApp, useNow, useTheme, useTight } from '../app';
import { addDays, buckets, dayMonth, dayNumber, group, loadText, moves, number, setCount, today as day, upcoming, weekday, weekdayShort, weekStart } from '../data/sample';
import { doneIn, doneSets, elapsed, ornamentFor, ornamentOf, slot } from '../data/state';
import { Figure } from '../parts/Figure';
import { Icon } from '../parts/Icon';
import { useGrow, useSeen } from '../parts/motion';
import { Ornament } from '../parts/Ornament';
import { gradient, shadow } from '../parts/paint';
import { Button, T, Tap } from '../parts/ui';
import { base } from '../theme.tokens';
import { today as s } from './today.tokens';

const words = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const inWords = (n: number) => words[n] ?? String(n);
export const sentence = (text: string) => text[0].toUpperCase() + text.slice(1);
/** "A, b and c", so a workout can be read as a line and not a table. */
export const inLine = (list: string[]) => list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1];

function Leaf({ size, color, outline }: { size: number; color: string; outline?: boolean }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
    <Path d="M12 22.5C4.5 17 5.5 7.5 12 1.5c6.5 6 7.5 15.5 0 21Z" fill={outline ? 'none' : color} stroke={color} strokeWidth={1.7} strokeLinejoin="round" />
  </Svg>;
}

/** The week, high on the page. A day that has been filled in turns back to its own page. */
export function Calendar() {
  const { state: { history, live }, go } = useApp();
  const { c, composed, shape, shadow: lift } = useTheme();
  const monday = weekStart(day), tight = useTight();
  return <View style={composed ? s.week : s.weekRound} role="group" aria-label="This week">
    {Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map(date => {
      const entries = history.filter(e => e.date === date), done = entries.find(e => e.kind === 'workout');
      const plan = upcoming.some(u => u.date === date), now = date === day;
      const said = weekday(date) + ' ' + dayMonth(date) + (now ? ', today' : '') + (done ? ', ' + done.name + ' done. Turn to this page'
        : entries.length ? ', a short exercise snack' : plan ? ', a workout is planned' : ', open day');
      const open = () => done ? go('entry', { entry: done.id }, 'back') : now ? go('confirm') : plan ? go('plan') : entries.length ? go('history') : undefined;
      const mark = done ? <Leaf size={17} color={composed ? c.action : c.action} /> : now && live ? <Leaf size={17} color={c.accentInk} outline />
        : plan ? <View style={[s.bead, { borderColor: composed ? c.accentInk : c.action }]} /> : entries.length ? <View style={[s.beadSoft, { backgroundColor: c.soft }]} /> : null;
      if (!composed) return <View key={date} style={base.fill}><Tap label={said} onPress={open} style={s.dayFriendly}>
        <T role="note" cap={1.1} tone={now ? 'action' : 'soft'} numberOfLines={1}>{weekdayShort(date).slice(0, tight ? 1 : 3)}</T>
        <View style={[s.dayRound, { backgroundColor: done ? c.action : now ? c.accent : c.raised }, !done && !now && shadow(lift.raised)]}>
          {done ? <Icon name="check" color={c.onAction} size={21} weight={2.4} /> : <T role="label">{dayNumber(date)}</T>}
        </View>
        {!done && (plan ? <View style={[s.beadSoft, { backgroundColor: c.action }]} /> : entries.length ? <View style={[s.beadSoft, { backgroundColor: c.accent }]} /> : null)}
      </Tap></View>;
      return <View key={date} style={base.fill}><Tap label={said} onPress={open}
        style={[s.day, now && [s.dayNow, shape.small, { backgroundColor: c.raised }, shadow(lift.raised)]]}>
        <T role="note" cap={1.1} tone={now ? 'ink' : 'soft'} numberOfLines={1}>{weekdayShort(date).slice(0, tight ? 1 : 3)}</T>
        <T role="heading" tone={now || done ? 'ink' : 'soft'}>{dayNumber(date)}</T>
        <View style={s.mark}>{mark}</View>
      </Tap></View>;
    })}
  </View>;
}

/** The one deep panel on the page: the workout's own ornament, waiting to be filled in. */
export function TodaysWorkout() {
  const { state, go } = useApp();
  const { c, composed, shape, shadow: lift, scale } = useTheme(), tight = useTight();
  const { live, plan, history } = state;
  const now = useNow(1000, !!live);
  const finished = history.find(e => e.date === day && e.kind === 'workout');
  const w = live?.workout ?? plan.full;
  const at = live && w.moves[live.at.move];
  const title = live ? moves[at!.move].name : finished ? 'Done for today' : w.name;
  const line = live ? `Set ${live.at.set + 1} of ${at!.sets.length}, ${loadText(at!.move, at!.sets[live.at.set].load).toLowerCase()}`
    : finished ? `${finished.name}, ${finished.minutes} minutes${finished.weight ? ' and ' + number(finished.weight) + ' lb' : ''}. The page is filled in.` : `${sentence(inWords(w.moves.length))} movements, about ${w.minutes} minutes`;
  const facts = live ? `${doneSets(live)} of ${setCount(w)} sets done · ${clock(elapsed(live, now))}` : null;
  const press = () => live ? go(live.pausedAt ? 'pause' : live.rest ? 'rest' : 'set') : finished ? go('entry', { entry: finished.id }) : go('confirm');
  const label = live ? (live.pausedAt ? 'Pick up where you paused' : 'Return to your set') : finished ? 'See the page' : tight ? 'Look it over' : 'Look it over and begin';
  const of = live ? ornamentOf(live) : ornamentFor(w, !!finished);

  if (!composed) return <View style={[s.water, shape.panel, { minHeight: s.water.minHeight * (scale > 1 ? scale + 0.1 : 1) }, { backgroundColor: c.deep }, shadow(lift.deep), gradient(`linear-gradient(160deg, ${c.deepHi} 0%, ${c.deep} 60%, ${c.deepLo} 100%)`)]}>
    <View style={[s.sun, { backgroundColor: c.accentWash }]} />
    <View style={s.friendFigure}><Figure move={at?.move ?? 'goblet-squat'} size={190} edge={c.accentWash} /></View>
    {live && <T role="note" tone="onDeepAccent">Workout in progress</T>}
    <T role="title" style={s.title} accessibilityRole="header">{title}</T>
    <T tone="onDeepSoft" style={s.facts}>{line}</T>
    {facts && <T role="note" tone="onDeepSoft" tabular>{facts}</T>}
    <View style={s.steps} aria-hidden>
      {w.moves.map((m, i) => <View key={i} style={[s.dots, { backgroundColor: c.raised }]}>
        {m.sets.map((_, k) => <View key={k} style={[s.dot, { backgroundColor: finished || (live && live.logged[slot(i, k)]) ? c.action : c.chartFaint }]} />)}
      </View>)}
    </View>
    <Button label={label} onPress={press} style={s.begin} testID="begin" />
  </View>;

  return <View style={[s.cloth, shape.panel, tight && s.clothTight, { backgroundColor: c.deep }, shadow(lift.deep), gradient(`radial-gradient(130% 90% at 92% 0%, ${c.deepHi} 0%, ${c.deep} 48%, ${c.deepLo} 118%)`)]}>
    <View style={s.emblem}><Ornament of={of} size={tight ? 210 : 258} fresh={live?.last} bloom={!!finished} tones={{ ink: c.onDeepAccent, vein: c.deep, outline: '#C79F62A6', accent: c.onDeepAccent }} /></View>
    <View>
      <T role="title" tone="onDeep" style={s.title} accessibilityRole="header">{title}</T>
      <T role="lead" tone="onDeepAccent" style={[s.facts, s.title]}>{line}</T>
      {facts && <T role="label" tone="onDeep" tabular style={s.facts}>{facts}</T>}
      {!facts && !finished && !tight && <T tone="onDeepSoft" style={s.listing}>{sentence(inLine(w.moves.map((m, i) => i ? moves[m.move].name.toLowerCase().replace('romanian', 'Romanian') : moves[m.move].name)))}.</T>}
      {live && !tight && <T tone="onDeepSoft" style={s.listing}>{doneIn(live, live.at.move) ? 'You are part-way through this one. ' : ''}{moves[at!.move].cue}</T>}
    </View>
    <Button kind="onDeep" label={label} trailing="next" onPress={press} style={s.begin} testID="begin" />
  </View>;
}

function Bar({ share, on, delay, color, round }: { share: number; on: boolean; delay: number; color: string; round: boolean }) {
  const v = useGrow(on, delay);
  const grow = useAnimatedStyle(() => ({ transform: [{ scaleY: v.value }] }));
  return <View style={s.barSlot}><Reanimated.View style={[round ? s.barRound : s.bar, { height: Math.max(5, share * s.barSlot.height), backgroundColor: color }, grow]} /></View>;
}

/** One finding in words, with the bars that show it. */
export function Glance() {
  const { state: { history }, go } = useApp();
  const { c, composed, shape, shadow: lift } = useTheme();
  const [ref, seen] = useSeen();
  const weeks = buckets(history, 'week'), last = weeks[weeks.length - 2], before = weeks[weeks.length - 3];
  const top = Math.max(...weeks.map(w => w.weight)), gap = last.weight - before.weight;
  return <View ref={ref} style={!composed && [s.tray, shape.panel, { backgroundColor: c.raised }, shadow(lift.raised)]}>
    <View style={s.glance}>
      <View style={base.grow}>
        <T role="figure">{number(last.weight)} lb</T>
        <T tone="soft">lifted last week, {gap === 0 ? 'the same as the week before' : `${number(Math.abs(gap))} ${gap > 0 ? 'more' : 'fewer'} than the week before`}.</T>
      </View>
      <View style={s.bars} role="img" aria-label={'Weight lifted in the last eight weeks: ' + weeks.map(w => number(w.weight)).join(', ') + ' pounds'}>
        {weeks.map((w, i) => <Bar key={w.key} on={seen} delay={i * 60} round={!composed} share={w.weight / top} color={i === 6 ? c.chart : w.current ? c.chart2 : c.chartFaint} />)}
      </View>
    </View>
    <Tap onPress={() => go('progress')} style={s.link} label="Read the full report"><T role="label" tone="accentInk">Read the full report</T><Icon name="next" color={c.accentInk} size={18} /></Tap>
  </View>;
}

/** The group is counted together, one leaf a workout. Nobody is ranked. */
export function Group() {
  const { state: { history } } = useApp();
  const { c, composed, shape, shadow: lift } = useTheme();
  const [ref, seen] = useSeen();
  const mine = history.some(e => e.date === day && e.kind === 'workout') ? 1 : 0;
  const total = group.workouts + mine, left = group.goal - total;
  const v = useGrow(seen);
  const cord = useAnimatedStyle(() => ({ transform: [{ scaleX: v.value * total / group.goal }] }));
  const progress = { role: 'progressbar' as const, 'aria-label': group.name, 'aria-valuenow': total, 'aria-valuemax': group.goal, 'aria-valuetext': `${total} of ${group.goal} workouts` };
  return <View ref={ref} style={!composed && [s.tray, shape.panel, { backgroundColor: c.accentWash }, shadow(lift.raised)]}>
    <T role={composed ? 'heading' : 'subheading'} accessibilityRole="header">{group.name}</T>
    <T tone="soft">{sentence(inWords(total))} of twelve workouts this week, together.</T>
    {composed ? <View style={s.branch} {...progress}>
      <Svg width="100%" height="100%" viewBox="0 0 342 72" style={base.cover}><Path d="M4 40C60 28 104 50 168 38s112-14 170-4" stroke={c.chart3} strokeWidth={2} fill="none" strokeLinecap="round" /></Svg>
      {Array.from({ length: group.goal }, (_, i) => <Sprig key={i} at={i} done={i < total} on={seen} />)}
    </View> : <View style={[s.cordTrack, { backgroundColor: c.raised }]} {...progress}>
      <Reanimated.View style={[s.cord, { backgroundColor: c.action }, cord]} />
    </View>}
    <T role="note">{left > 0 ? `${sentence(inWords(left))} more and the week is complete.` : 'The week is complete. Well done, all of you.'}</T>
  </View>;
}
/** One leaf on the group's branch. It opens from the stem as the branch comes into view. */
function Sprig({ at, done, on }: { at: number; done: boolean; on: boolean }) {
  const { c } = useTheme();
  const v = useGrow(on && done, at * 70);
  const above = at % 2 === 0, tilt = above ? 34 : 146;
  const open = useAnimatedStyle(() => ({ transform: [{ rotate: tilt + (above ? 30 : -30) * (1 - v.value) + 'deg' }, { scale: v.value }] }));
  const still = { transform: [{ rotate: tilt + 'deg' }] };
  const place = { left: `${3 + at * 8.1}%` as const, top: s.stem[at] };
  const leaf = (fill: string, line: string) => <Svg width={22} height={34} viewBox="0 0 22 34"><Path d="M11 33C1 24 2 11 11 1c9 10 10 23 0 32Z" fill={fill} stroke={line} strokeWidth={1.6} strokeLinejoin="round" />{done && <Path d="M11 28V11" stroke={c.page} strokeWidth={1.3} strokeLinecap="round" />}</Svg>;
  return <View style={[s.sprig, place]}>
    {done ? <Reanimated.View style={[s.sprigLeaf, open]}>{leaf(at % 3 === 1 ? c.chart2 : c.chart3, at % 3 === 1 ? c.chart2 : c.chart3)}</Reanimated.View>
      : <View style={[s.sprigLeaf, still]}>{leaf('none', c.chart3)}</View>}
  </View>;
}

export function Snack() {
  const { state: { history }, send, go } = useApp();
  const { c, composed, shape, shadow: lift } = useTheme();
  const done = history.some(e => e.id === 'snack-today');
  return <View style={[s.snack, shape.panel, { backgroundColor: c.raised }, shadow(lift.raised)]}>
    <View style={base.grow}>
      <T role={composed ? 'heading' : 'subheading'} accessibilityRole="header">Five spare minutes?</T>
      <T tone="soft">{done ? 'Calf raises, added to today.' : 'Two rounds of fifteen calf raises, wherever you are standing.'}</T>
      <Tap role="button" label={done ? 'Added. Take it off again' : 'I did this'} feel="success" style={s.snackDone}
        onPress={() => send(done ? { type: 'snack-undo' } : { type: 'snack', name: 'Calf raises', minutes: 5, reps: 30 })}>
        <Icon name={done ? 'undo' : 'check'} color={c.accentInk} size={20} /><T role="label" tone="accentInk">{done ? 'Take it off again' : 'I did this'}</T>
      </Tap>
    </View>
    <Tap label="See how calf raises are done" onPress={() => go('movement', { move: 'calf-raise' })} style={s.snackFigure}><Figure move="calf-raise" size={128} edge={c.raised} /></Tap>
  </View>;
}

export function Coaching() {
  const { go } = useApp();
  const { c, composed, shape } = useTheme();
  return <Tap label="Ask the coach a question" onPress={() => go('coach', undefined, 'rise')} style={s.coach}>
    <View style={[s.coachMark, shape.small, { backgroundColor: composed ? c.rest : c.deep }]}><Icon name="coach" color={composed ? c.onDeep : c.action} size={27} /></View>
    <View style={base.grow}>
      <T role={composed ? 'subheading' : 'label'}>Something on your mind?</T>
      <T tone="soft">Ask the coach. Any question is welcome.</T>
    </View>
    <Icon name="next" color={c.soft} size={20} />
  </Tap>;
}
