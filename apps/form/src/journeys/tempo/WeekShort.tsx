import React, { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { useReduceMotion } from '../../features/shared/motionProvider';
import type { Journey } from '../model';
import { pictures } from './pictures';
import type { Move, Routine } from '../port';
import { count } from '../progress/records';
import { shorter } from '../sample/routine';
import { targetText } from '../shared/Workout';
import { Icon } from './Icon';
import { Arrive } from './motion';
import { planText, targetsFor, useExtras } from './store';
import { color, s, spring } from './tokens';
import { weekKit as k, weekMove } from './today.tokens';
import { Quiet } from './todayHero';
import { Action, CircleButton, Page, pending, T } from './ui';

const setsIn = (plan: Routine) => plan.moves.reduce((sum, move) => sum + move.sets, 0);
const amounts = (plan: Routine) => `${count(plan.moves.length, 'exercise')} · ${count(setsIn(plan), 'set')}`;

/** Today's length on one track. It starts as long as the plan, then settles at the shorter time. */
function Lengths({ before, after }: { before: Routine; after: Routine }) {
  const quiet = useReduceMotion();
  const share = after.minutes / before.minutes;
  const wide = useSharedValue(quiet ? share : 1);
  useEffect(() => { wide.value = quiet ? share : withDelay(weekMove.wait * 2, withSpring(share, spring.stretch)); }, [quiet, share, wide]);
  const fill = useAnimatedStyle(() => ({ width: `${wide.value * 100}%` }));
  return <View style={k.lengths} accessible accessibilityLabel={`Shorter, ${after.minutes} min, ${amounts(after)}. Today’s plan, ${before.minutes} min, ${amounts(before)}.`}>
    <View style={k.lengthHead}>
      <View style={k.lengthNow}><T kind="giant">{after.minutes}</T><T kind="sub">min</T></View>
      <T kind="detail" style={s.muted}>instead of {before.minutes} min</T>
    </View>
    <View style={k.lengthTrack}><Animated.View style={[k.lengthFill, fill]} /></View>
    <T kind="detail" style={s.muted}>{count(after.moves.length, 'exercise')} and {count(setsIn(after), 'set')}, instead of {before.moves.length} and {setsIn(before)}.</T>
  </View>;
}

/** One exercise with its still picture and what to do. */
function Kept({ j, move, index }: { j: Journey; move: Move; index: number }) {
  const extras = useExtras();
  const { sample, prefs } = j.data;
  return <Arrive index={index + 1} style={k.row}>
    <View style={k.rowPicture}>{move.movement ? <Image accessible={false} source={pictures[move.movement]} resizeMode="contain" style={k.rowImage} />
      : <Icon name="bell" size={22} tint={color.muted} />}</View>
    <View style={s.fill} accessible>
      <T kind="label">{move.name}</T>
      <T kind="detail" style={s.muted}>{sample ? planText(move, targetsFor(move, extras).slice(0, move.sets), prefs.unit) : targetText(move, prefs.unit)}</T>
    </View>
  </Arrive>;
}

/** A shorter workout for today, shown next to the one it replaces before anything changes. */
export function WeekShort({ j, original }: { j: Journey; original: Routine }) {
  const { data } = j;
  const { sample, paused, active } = data;
  const [before] = useState(original);
  // Less of the same workout, so it keeps its name.
  const [after] = useState(() => ({ ...shorter(original, data.history, data.schedule?.value?.today), name: original.name }));
  const [sent, send] = useState(false);
  useEffect(() => {
    if (sent && !data.busy && !data.problem && data.plan === after) j.back();
  }, [sent, data.busy, data.problem, data.plan, after]);
  const open = !!paused || !!active;
  const bar = (title: string) => <View style={k.bar}>
    <CircleButton icon="back" label="Back" onPress={j.back} />
    <T kind="title" testID="heading" accessibilityRole="header" style={s.shrink}>{title}</T>
  </View>;
  if (open || !sample) return <Page id="tempo-shorten" flush footer={<Action icon="play" label="Resume workout" reason={pending(data)} onPress={j.begin} />}>
    {bar('Keep your plan')}
    <View style={k.shortTop}><T>This workout is already underway. Finish whenever you like, and the sets you’ve logged stay saved.</T></View>
  </Page>;
  const later = before.moves.filter(move => !after.moves.some(kept => kept.key === move.key));
  return <Page id="tempo-shorten" flush footer={<>
    <Action label={data.busy ? 'Saving…' : 'Use 5 min today'} icon="short" reason={data.locked ? 'Waiting for confirmation.' : undefined}
      onPress={() => { send(true); sample.changeToday(after); }} />
    <View style={k.foot}><Quiet label={`Keep ${before.minutes} min`} ink={color.action} onPress={j.back} reason={data.locked ? 'Waiting for confirmation.' : undefined} /></View>
  </>}>
    {bar(`Shorten to ${after.minutes} min`)}
    <View style={k.shortTop}>
      <T>Just for today. Your plan stays the same.</T>
      <Lengths before={before} after={after} />
      <T kind="sub" accessibilityRole="header">What you’ll do</T>
      <View>{after.moves.map((move, i) => <Kept key={move.key} j={j} move={move} index={i} />)}</View>
      {!!later.length && <View style={k.later}>
        <T kind="label" accessibilityRole="header">Left for another day</T>
        <T kind="detail" style={s.muted}>{later.map(move => move.name).join(', ')}</T>
      </View>}
    </View>
  </Page>;
}
