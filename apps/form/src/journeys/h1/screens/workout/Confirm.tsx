// Before a workout: what it is called, how long it takes and everything in it. Nothing starts until Start is pressed.
import React, { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { Icon } from '../../../shared/Icon';
import { clock, commas, monthDay, MOVES, setCount, type Item } from '../../data';
import { Arrive, useNow } from '../../motion';
import { elapsed, resumeAt, tally, useForm } from '../../store';
import { useLight } from '../../theme';
import { border, round, size, space } from '../../tokens';
import { Button, Plate, Press, Screen, T, useSay } from '../../ui';
import { plural } from '../record/parts';
import { Stage } from './Stage';
import { mark, room } from './tokens';

/** "8 × 95, 8 × 105 lb", and the weight only once when it never changes. */
const sets = (i: Item) => { const same = i.sets.every(x => x.lb === i.sets[0].lb); return i.sets[0].lb === null ? `${i.sets.map(x => x.reps).join(', ')} bodyweight` : same ? `${i.sets.map(x => x.reps).join(', ')} × ${i.sets[0].lb} lb` : `${i.sets.map(x => `${x.reps} × ${x.lb}`).join(', ')} lb`; };

export function Confirm() {
  const { s, act, workout, sessions } = useForm(), l = useLight(), say = useSay(), live = s.live, id = live?.workout ?? s.week[0], done = !live && s.done.some(x => x.workout === id), w = workout(id), now = useNow(1000), wide = useWindowDimensions().width >= 350 && !s.large, [shown, show] = useState(live?.at.item ?? 0), total = setCount(w), did = live ? tally(live).sets : 0, last = sessions.filter(x => x.workout === id).pop();
  const start = () => { if (!live) { act({ do: 'start', workout: id }); return; } const to = resumeAt(live); act({ do: 'resume' }); act({ do: 'go', screen: to }); };
  const item = Math.min(shown, w.items.length - 1);
  return <Screen title="Workout" foot={<View style={{ gap: space.small }}><Button testID="start" icon={done ? 'replay' : 'play'} tone={done ? 'soft' : undefined} label={done ? 'Do it again' : live ? say('Carry on where you were', 'Carry on') : say('Start when you’re ready', 'Start workout')} onPress={start} /></View>}>
    <View style={{ flexDirection: 'row', gap: space.medium, alignItems: 'stretch' }}>
      <View style={{ flex: 1, justifyContent: 'center', gap: space.snug }}>
        <T kind="hero">{w.name}</T>
        <T kind="label" soft>{live ? `${live.pausedAt ? 'Paused' : 'Running'} at ${clock(elapsed(live, now))}` : `${w.minutes} minutes`}</T>
        <T kind="note" soft>{live ? `${did} of ${total} sets done` : `${plural(w.items.length, 'exercise')}, ${plural(total, 'set')}`}</T>
        {last && last.lb > 0 && <T kind="note" soft>{done ? say(`${last.of ? `You did ${last.sets} of ${last.of} sets today,` : 'Done today. You lifted'} ${commas(last.lb)} lb in ${last.minutes} minutes.`, `${last.of ? `${last.sets} of ${last.of} sets done today` : 'Done today'}: ${commas(last.lb)} lb in ${last.minutes} min`) : say(`Last time, ${monthDay(last.at)}, you lifted ${commas(last.lb)} lb.`, `Last time, ${monthDay(last.at)}: ${commas(last.lb)} lb in ${last.minutes} min`)}</T>}
      </View>
      {wide && <View style={{ width: size.column }}><Stage move={w.items[item].move} height={room.preview} /></View>}
    </View>
    <Plate pad={space.small}>{w.items.map((i, n) => { const m = MOVES[i.move], on = wide && n === item, done = i.sets.map((_, k) => !!live?.log[`${n}.${k}`]); return <Arrive key={`${n}${i.move}`} order={n}><View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: l.round.inner, backgroundColor: on ? l.tint : 'transparent' }}>
      <Press testID={`item-${n}`} selected={on} label={`${m.name}, ${sets(i)}${wide ? '. Show it above' : ''}`} onPress={() => wide ? show(n) : act({ do: 'go', screen: 'movement', move: i.move })} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.medium, paddingHorizontal: space.small, paddingVertical: space.medium }}>
        <View style={{ width: size.badge, alignItems: 'center', gap: space.tight }}>
          <T kind="head">{n + 1}</T>
          <View style={{ flexDirection: 'row', gap: mark.gap }}>{done.map((d, k) => <View key={k} style={{ width: mark.rest, height: mark.rest, borderRadius: round.pill, backgroundColor: d ? l.mark : 'transparent', borderWidth: d ? 0 : border.thin, borderColor: l.soft }} />)}</View>
        </View>
        <View style={{ flex: 1 }}><T kind="label">{m.name}</T><T kind="note" soft>{sets(i)}</T></View>
      </Press>
      <Press label={`See how to do ${m.name}`} testID={`see-${n}`} onPress={() => act({ do: 'go', screen: 'movement', move: i.move })} style={{ alignItems: 'center', justifyContent: 'center' }}><Icon name="next" color={l.soft} size={20} /></Press>
    </View></Arrive>; })}</Plate>
    <View style={{ flexDirection: 'row', gap: space.small }}>
      <Button testID="edit" tone="soft" icon={live && did ? undefined : 'edit'} label="Edit workout" onPress={() => act({ do: 'go', screen: 'plan', edit: true, day: Math.max(0, s.week.indexOf(id)) })} style={{ flex: 1, paddingHorizontal: space.small }} />
      {live && did > 0 && <Button tone="soft" label="Finish here" onPress={() => act({ do: 'finish' })} style={{ flex: 1 }} />}
    </View>
  </Screen>;
}
