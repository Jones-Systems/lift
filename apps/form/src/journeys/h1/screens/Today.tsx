import React from 'react';
import { useWindowDimensions, View } from 'react-native';
import { clock, dayName, GROUP, monthDay, MOVES, setCount, TODAY } from '../data';
import { Figure } from '../figure/Figure';
import { Arrive, useNow } from '../motion';
import { elapsed, tally, useForm } from '../store';
import { wash, useLight } from '../theme';
import { Button, Plate, Screen, T, useSay } from '../ui';

export function Today() {
  const { s, act, workout } = useForm(), say = useSay(), l = useLight(), w = workout(s.live?.workout ?? 'squat'), width = Math.min(402, useWindowDimensions().width) - 32, total = setCount(w), now = useNow(1000);
  return <Screen>
    <T soft>{dayName(TODAY)}, {monthDay(TODAY)}</T>
    <T kind="hero">{s.live ? say('You’re doing well', `Set ${tally(s.live).sets + 1} of ${total}`) : say(w.warm, w.name)}</T>
    <Arrive><View style={[{ borderRadius: l.round.plate, overflow: 'hidden' }, wash(l.stage)]}>
      <Figure move={w.items[s.live?.at.item ?? 0].move} width={width} height={250} turn />
      <View style={{ padding: 18, gap: 12 }}><T kind="head">{s.live ? clock(elapsed(s.live, now)) : `${w.minutes} min · ${w.items.length} exercises · ${total} sets`}</T>
        <T soft>{w.items.map(i => MOVES[i.move].name).join(', ')}</T>
        <Button label={s.live ? 'Back to workout' : 'See the workout'} onPress={() => act({ do: 'go', screen: s.live ? 'set' : 'confirm' })} /></View>
    </View></Arrive>
    <Arrive order={1}><Plate><T kind="label">{GROUP.name}</T><T soft>{GROUP.done} of {GROUP.planned} workouts done this week</T></Plate></Arrive>
  </Screen>;
}
