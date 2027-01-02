// Today, kept plain on purpose: the days, the person going through today's movements, the list, and Start. A lesson never sits here; it
// comes as a panel over the page and is gone again.
import { useMemo, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { Curve, Ground } from '../../daylight/open/Mat';
import { MoveRow, Numbers } from '../../daylight/open/parts';
import { useRounds } from '../../daylight/shared/person/useRounds';
import { working } from '../../daylight/shared/tokens';
import { movementById } from '../../movements/data/movements';
import { muscles } from '../../movements/data/muscles';
import { Mover } from '../../movements/figure/Mover';
import { useTurn } from '../../movements/useTurn';
import { dateNumber, sayDay, shortDay, TODAY, weekOf } from '../../whole/core/dates';
import { countSets, nameOf, nextWorkout, plural, totalLifted, workoutOn } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import { Button, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { isBack, useLessons } from '../core/keep';
import { CoachButton } from './Frame';
import { k, sizes } from './tokens';

export function Today() {
  const { s, go } = useForm(), { start } = useWorkout(), { roomy, calm, width } = useLook(), { height } = useWindowDimensions(), styles = useStyles(), { top, bottom, showing } = useSpot(), { due } = useLessons(), [day, setDay] = useState(TODAY);
  const w = workoutOn(s, day), log = s.sessions.find((x) => x.date === day && !x.snack), today = day === TODAY, next = nextWorkout(s), moves = useMemo(() => w?.moves ?? log?.moves ?? [], [w, log]), playing = showing && !calm && !due && moves.length > 0;
  const { at, pick, beat } = useRounds(moves.length, playing), { turn, handlers } = useTurn(calm), item = movementById[moves[at]?.id ?? 'standing-march'], h = Math.round(Math.max(k.least, height * (roomy ? k.stageRoomy : k.stage))), from = top + k.days;
  const back = isBack(s) && today && !w?.done, title = !w && !log ? (today ? 'A day to rest' : 'Nothing planned') : w?.done || log ? 'Done' : back ? 'Good to see you' : w!.name, sub = !w && !log ? (next ? `Next: ${next.name}, ${sayDay(next.date).toLowerCase()}` : 'Plan something when you like') : log ? `${log.minutes} min, ${plural(countSets(log.moves), 'set')}` : [sayDay(day), w!.time].filter(Boolean).join(', ');
  return <View style={styles.fill}>
    <ScrollView testID="today" contentContainerStyle={{ paddingBottom: bottom + size.coach + space.s24 }}>
      <View style={{ height: h }}><Ground w={width} h={h} disc={{ x: width / 2, y: from + (h - from) * 0.48, r: Math.min(width * 0.4, (h - from) * 0.5) }} />
        <View style={[styles.person, { top: from - space.s8, height: h - from }]} {...handlers}><Mover hero item={item} playing={playing} phase={playing ? undefined : 0.25} beat={beat} turn={turn} warm={1} heat={working} label={`${nameOf(item.id)}, shown by a person`} /></View>
        <View style={[styles.top, { top }]}><View style={styles.days}>{weekOf(TODAY).map((d) => { const x = workoutOn(s, d), on = d === day, done = !!x?.done; return <Tap key={d} testID={`day-${shortDay(d).toLowerCase()}`} role="radio" chosen={on} label={`${sayDay(d)}, ${done ? 'done' : x ? x.name : 'nothing planned'}`} onPress={() => setDay(d)} style={styles.day}><Txt role="caption" tone="soft" maxFontSizeMultiplier={1.2}>{shortDay(d).slice(0, 2)}</Txt><View style={[styles.dayMark, d === TODAY && styles.dayNow, on && styles.dayOn]}>{done ? <Icon name="check" box={size.iconSmall} tone={on ? 'onAction' : 'action'} /> : <Txt role="bodyStrong" digits maxFontSizeMultiplier={1.15} tone={on ? 'onAction' : x ? 'ink' : 'soft'}>{dateNumber(d)}</Txt>}</View></Tap>; })}</View><CoachButton quiet /></View>
        <Curve /></View>
      <View style={styles.body}><View><Txt role="pageTitle" accessibilityRole="header">{title}</Txt><Txt tone="soft">{back ? 'Everything you logged is still here. Start easy today.' : sub}</Txt></View>
        {moves.length ? <View>{moves.map((m, i) => <View key={`${m.id}-${i}`} style={i === at && styles.now}>{i ? <View style={styles.hair} /> : null}<MoveRow m={m} sub={roomy ? undefined : `${movementById[m.id].main.slice(0, 2).map((x) => muscles[x].short).join(', ')}`} testID={`move-${i}`} right={<Txt role="bodyStrong" digits>{`${m.sets.length} × ${m.sets[0]?.secs ?? m.sets[0]?.reps ?? 0}`}</Txt>} onPress={() => (i === at ? go('movement', { id: m.id }) : pick(i))} /></View>)}</View> : null}
        {w && !log ? <Numbers list={[{ n: `${w.minutes}`, of: 'minutes' }, { n: `${countSets(w.moves)}`, of: 'sets' }, ...(totalLifted(w.moves) ? [{ n: totalLifted(w.moves).toLocaleString('en-US'), of: 'lb planned' }] : [])]} /> : null}
      </View>
    </ScrollView>
    {w && !w.done && !s.profile.onHold && !s.live ? <View pointerEvents="box-none" style={[styles.foot, { bottom: bottom - space.s16 }]}><Button testID="start" icon="play" label={today ? (back ? 'Start, 20 easy minutes' : 'Start') : 'Do it today'} onPress={() => start(back ? { ...w, moves: w.moves.slice(0, 3).map((m) => ({ ...m, sets: m.sets.slice(0, 2) })) } : w)} /></View> : null}
  </View>;
}
const useStyles = makeStyles(({ c }) => ({
  fill: { flex: 1, backgroundColor: c.page }, person: { position: 'absolute', left: 0, right: 0 }, top: { position: 'absolute', left: space.s12, right: space.s12, flexDirection: 'row', alignItems: 'flex-end', gap: space.s4 }, days: { flex: 1, flexDirection: 'row', justifyContent: 'space-between' }, day: { alignItems: 'center', gap: space.s2, flexShrink: 1 }, dayMark: { ...sizes.day, maxWidth: '100%', alignItems: 'center', justifyContent: 'center' }, dayNow: { backgroundColor: c.panel }, dayOn: { backgroundColor: c.action },
  body: { paddingHorizontal: size.gutter, paddingTop: space.s12, gap: space.s16 }, now: { backgroundColor: c.quiet, marginHorizontal: -space.s12, paddingHorizontal: space.s12, borderRadius: size.radius }, hair: { ...sizes.hair, backgroundColor: c.line }, foot: { position: 'absolute', left: 0, right: 0, paddingHorizontal: size.gutter, paddingVertical: space.s8, backgroundColor: c.page },
}));
