import React, { useEffect, useRef, useState } from 'react';
import { Animated, ScrollView, View } from 'react-native';
import { civil, dayText, monday, shift } from '../../journeys/dates';
import { Ask } from '../ask/Ask';
import type { Finished, PlannedWorkout } from '../contract';
import { articles } from '../data/articles.generated';
import { movementById } from '../data/movements';
import { sessionOf, setsDone, setsPlanned, usePast } from '../data/record';
import { setsLine } from '../data/sample';
import { weigh } from '../data/weight';
import { Mover } from '../figure/Mover';
import { useHost, useNav } from '../nav';
import { Credit } from '../paper/Credit';
import { Button, TextLink } from '../paper/controls';
import { Ground } from '../paper/Ground';
import { Icon } from '../paper/Icon';
import { glide, native, Pinned, Tap } from '../paper/motion';
import { Person } from '../paper/Person';
import { useSeen } from '../paper/seen';
import { useCalm, useSkin, useTextScale, Words } from '../theme';
import { Page } from './Page';
import { g } from './page.tokens';
import { h } from './home.tokens';
import { Steps } from './sessionParts';
import { useRest } from './sessionStop';

const today = civil();
const days = Array.from({ length: 7 }, (_, i) => shift(monday(today), i));

/** The week, and the way to look at any day in it. The light glides to the day you press. */
function WeekStrip({ day, onDay, past }: { day: string; onDay(day: string): void; past: Finished[] }) {
  const skin = useSkin();
  const calm = useCalm();
  const { workouts } = useHost();
  const [width, setWidth] = useState(0);
  const at = days.indexOf(day);
  const light = useRef(new Animated.Value(at)).current;
  useEffect(() => {
    if (calm) { light.setValue(at); return; }
    const move = Animated.timing(light, { toValue: at, duration: 340, easing: glide, useNativeDriver: native, isInteraction: false });
    move.start();
    return () => move.stop();
  }, [at, calm, light]);
  const each = width / 7;
  return <View style={h.week} accessibilityRole="tablist" onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
    {width > 0 && <Animated.View pointerEvents="none" style={[h.dayLight, { width: each, transform: [{ translateX: light.interpolate({ inputRange: [0, 1], outputRange: [0, each] }) }] }]}>
      <View style={[h.dayLightFill, { backgroundColor: skin.sun }]} /></Animated.View>}
    {days.map(iso => {
      // A plan counts as done when it is, on whichever day that was. Another session does not stand in for it.
      const plan = workouts.find(w => w.date === iso && w.moves.length), was = sessionOf(past, plan);
      const planned = !!plan && (!was || !!was.left), done = !planned && (!!was || past.some(row => row.date === iso)), on = iso === day;
      return <Tap key={iso} role="tab" state={{ selected: on }} label={`${iso === today ? 'Today, ' : ''}${dayText(iso)}${done ? ', done' : planned ? ', planned' : ''}`} onPress={() => onDay(iso)} style={h.day} lift={0.5}>
        <View style={h.dayInner}>
          <Words as="small" bold={iso === today} color={on || iso === today ? skin.ink : skin.soft}>{dayText(iso, { weekday: 'short' })}</Words>
          <Words as="label" color={skin.ink}>{Number(iso.slice(-2))}</Words>
          <View style={h.dayState}>{done ? <Icon name="check" color={skin.action} size={15} weight={3} /> : planned ? <View style={[h.dayDot, { backgroundColor: skin.action }]} /> : null}</View>
        </View>
      </Tap>;
    })}
  </View>;
}

/** What the chosen day holds, with one clear thing to do. */
function Day({ day, plan, done }: { day: string; plan?: PlannedWorkout; done?: Finished }) {
  const nav = useNav();
  const { live, prefs } = useHost();
  const carryOn = useRest();
  const skin = useSkin();
  const calm = useCalm();
  const big = useTextScale() > 1.2;
  const going = live && plan && live.workoutId === plan.id ? live : null;
  const now = going && plan ? plan.moves[Math.min(going.at, plan.moves.length - 1)] : undefined;
  const lead = movementById[now?.id ?? done?.moves[0] ?? plan?.moves[0]?.id ?? 'standing-march'];
  const set = now && going ? Math.min((going.done[now.key]?.length ?? 0) + 1, now.sets.length) : 0;
  const early = !going && done?.left ? done : undefined;
  const title = going ? lead.name : done?.name ?? (plan?.moves.length ? plan.name : 'A free day');
  // At the largest text there is room beside a short name, not beside sentences.
  const beside = !big || (!going && !!plan?.moves.length && title.length < 13);
  return <>
    {beside && <View style={h.heroPerson}><Mover hero item={lead} playing={!calm} label={lead.name} /></View>}
    <View style={[h.heroWords, !beside && { width: '100%' }]}>
      {going ? <Words bold as="small" color={skin.sun}>{plan?.name}, under way</Words> : day !== today && <Words bold as="small" color={skin.sun}>{dayText(day, { weekday: 'long' })}</Words>}
      <Words as="display">{title}</Words>
      {going && now && plan ? <>
        <Words as="label">Set {set} of {now.sets.length}</Words>
        <Words soft>{setsDone(going)} of {setsPlanned(plan)} sets done</Words>
        <View style={h.heroSteps}><Steps plan={plan} live={going} /></View>
      </> : early ? <><Words as="label">{early.sets} of {early.of} sets</Words><Words soft>{early.minutes} min so far</Words></>
        : done ? <><Words as="label">{`${done.date === day ? 'Done' : 'Done on ' + dayText(done.date, { weekday: 'long' })}, ${done.minutes} min`}</Words><Words soft>{done.weight ? `${weigh(done.weight, prefs.unit)} lifted` : 'Bodyweight'}</Words></>
        : plan?.moves.length ? <>
          <View style={h.line}><Words as="label">{plan.minutes} min</Words><Ask topic="plan" /></View>
          <Words soft>{plan.moves.length} {plan.moves.length === 1 ? 'movement' : 'movements'}</Words></>
          : <Words soft>Nothing is planned. Rest, take a walk, or choose something gentle.</Words>}
    </View>
    <View style={h.heroFoot}>
      {going && plan ? <Button label="Carry on" icon="play" onPress={() => nav.go({ screen: 'session', id: plan.id })} />
        : early && plan ? <Button label="Do the rest" icon="play" onPress={() => carryOn(early)} />
        : done ? <Button label="Open in History" icon="history" onPress={() => nav.go({ screen: 'history', day: done.date })} />
          : plan?.moves.length ? <Button label="See it and start" icon="play" onPress={() => nav.open({ kind: 'start', workoutId: plan.id })} />
            : <Button label="Find a movement" icon="search" onPress={() => nav.go({ screen: 'library' })} />}
    </View>
  </>;
}

/** Twelve planned sessions between them. The finished ones fill from the left when they come into view. */
function Group({ done, planned }: { done: number; planned: number }) {
  const skin = useSkin();
  const calm = useCalm();
  const { ref, seen } = useSeen(calm);
  const fill = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => {
    if (!seen || calm) { if (calm) fill.setValue(1); return; }
    const move = Animated.timing(fill, { toValue: 1, duration: 900, easing: glide, useNativeDriver: native, isInteraction: false });
    move.start();
    return () => move.stop();
  }, [seen, calm, fill]);
  return <View ref={ref} accessible accessibilityLabel={`${done} of ${planned} sessions done this week`} style={h.shares}>{Array.from({ length: planned }, (_, i) =>
    <View key={i} style={[h.share, { backgroundColor: skin.quiet }]}>{i < done && <Animated.View style={[h.shareFill, { backgroundColor: skin.bar, transform: [{ scaleX: fill.interpolate({ inputRange: [i / planned / 1.4, (i + 3) / planned / 1.4], outputRange: [0.15, 1], extrapolate: 'clamp' }) }] }]} />}</View>)}</View>;
}

export function Today() {
  const nav = useNav();
  const { workouts, prefs, finished } = useHost();
  // By now in the week, between everyone. A sample that keeps step with the day.
  const sofar = [1, 3, 5, 7, 8, 10, 11][days.indexOf(today)];
  const skin = useSkin();
  const past = usePast();
  const [day, setDay] = useState(today);
  const plan = workouts.find(w => w.date === day);
  const rows = past.filter(row => row.date === day), mine = sessionOf(past, plan);
  // A plan still to do stays the main thing. Anything else done that day is one line under it.
  const done = mine ?? (plan?.moves.length ? undefined : rows[0]);
  const also = rows.filter(row => row !== done);
  const read = articles.find(a => a.slug === 'a-movement-week-that-fits') ?? articles[0];
  const together = Math.min(12, sofar + (finished.some(row => !row.left) ? 1 : 0));
  return <Page title="Today" right={<Words as="label" soft>{dayText(today, { month: 'long', day: 'numeric' })}</Words>}>
    <WeekStrip day={day} onDay={setDay} past={past} />
    <View style={h.hero}><Ground tone="deep"><Day key={day} day={day} plan={plan} done={done} /></Ground></View>
    {also.map(row => <TextLink key={row.id} icon="check" label={`${row.name}, ${row.left ? `${row.sets} of ${row.of} sets` : `${row.minutes} min, done`}`} onPress={() => nav.go({ screen: 'history', day: row.date })} />)}
    {!done && !!plan?.moves.length && <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[g.bleed, h.piecesBox]} contentContainerStyle={h.pieces}>
      {plan.moves.map(move => {
        const item = movementById[move.id];
        return <Tap key={move.key} label={`${item.name}. ${setsLine(move, prefs.unit)}`} onPress={() => nav.go({ screen: 'movement', id: item.id })} style={h.piece}>
          <Person item={item} style={h.pieceArt} />
          <Words as="label" lines={2}>{item.name}</Words>
        </Tap>;
      })}
    </ScrollView>}
    <Pinned style={[g.block, h.group]}>
      <View style={h.line}><Words as="heading">Your Tuesday group</Words><Ask topic="group" /></View>
      <Group done={together} planned={12} />
      <Words soft>{together} of 12 sessions done together this week</Words>
    </Pinned>
    <Pinned style={g.block}><Tap label={`Read: ${read.title}`} onPress={() => nav.go({ screen: 'article', id: read.slug })} lift={0.4}>
      <Words as="small" soft>Worth a read, {read.minutes} min</Words>
      <View style={h.read}><Words as="heading" style={h.shrink}>{read.title}</Words><Icon name="next" color={skin.action} /></View>
    </Tap></Pinned>
    <Credit />
  </Page>;
}
