import React, { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { useReduceMotion } from '../../features/shared/motionProvider';
import type { Journey } from '../model';
import { portraits } from '../portraits';
import type { Routine } from '../port';
import { count } from '../progress/records';
import { shorter } from '../sample/routine';
import { Icon } from './Icon';
import { Arrive } from './motion';
import { Bead } from './Start';
import { color, s, spring } from './tokens';
import { weekKit as k, weekMove } from './today.tokens';
import { Quiet } from './todayHero';
import { Action, CircleButton, Page, pending, T } from './ui';

const setsIn = (plan: Routine) => plan.moves.reduce((sum, move) => sum + move.sets, 0);
const amounts = (plan: Routine) => `${count(plan.moves.length, 'exercise')} · ${count(setsIn(plan), 'set')}`;

/** Today's length as a band. The shorter one starts out as long as the plan, then lets go. */
function Lengths({ before, after }: { before: Routine; after: Routine }) {
  const quiet = useReduceMotion();
  const share = after.minutes / before.minutes;
  const wide = useSharedValue(quiet ? share : 1);
  useEffect(() => { wide.value = quiet ? share : withDelay(weekMove.wait * 2, withSpring(share, spring.stretch)); }, [quiet, share, wide]);
  const band = useAnimatedStyle(() => ({ width: `${wide.value * 100}%` }));
  return <View style={k.lengths}>
    <View style={k.length} accessible accessibilityLabel={`Today’s plan, ${before.minutes} min, ${amounts(before)}`}>
      <View style={[k.lengthBand, k.lengthWhole]} />
      <View style={k.lengthText}><T kind="value">{before.minutes} min</T><T kind="detail">{amounts(before)}</T></View>
    </View>
    <View style={k.length} accessible accessibilityLabel={`Shorter, ${after.minutes} min, ${amounts(after)}`}>
      <Animated.View style={[k.lengthBand, k.lengthShort, band]} />
      <View style={[k.lengthText, k.lengthAfter, { marginLeft: `${share * 100}%` }]}><T kind="value">{after.minutes} min</T><T kind="detail">{amounts(after)}</T></View>
    </View>
  </View>;
}

/** A shorter workout for today, shown next to the one it replaces before anything changes. */
export function WeekShort({ j, original }: { j: Journey; original: Routine }) {
  const { data } = j;
  const { sample, paused, active } = data;
  const [before] = useState(original);
  const [after] = useState(() => shorter(original, data.history, data.schedule?.value?.today));
  const [sent, send] = useState(false);
  useEffect(() => {
    if (sent && !data.busy && !data.problem && data.plan === after) j.home();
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
    {bar(`${after.minutes} minutes today`)}
    <View style={k.shortTop}>
      <T>Just for today. Your plan stays the same.</T>
      <Lengths before={before} after={after} />
      <T kind="sub" accessibilityRole="header">What you’ll do</T>
      <View>{after.moves.map((move, i) => <Bead key={move.key} j={j} move={move} index={i} last={i === after.moves.length - 1} />)}</View>
      {!!later.length && <>
        <T kind="sub" accessibilityRole="header" style={s.top12}>Left for another day</T>
        <View style={k.later}>{later.map((move, i) => <Arrive key={move.key} index={i + after.moves.length + 1} style={k.laterItem}>
          <View style={k.laterDisc}>{move.movement ? <Image accessible={false} source={portraits[move.movement]} resizeMode="contain" style={k.laterPicture} />
            : <Icon name="bell" size={20} tint={color.muted} />}</View>
          <T kind="label" style={s.muted}>{move.name}</T>
        </Arrive>)}</View>
      </>}
    </View>
  </Page>;
}
