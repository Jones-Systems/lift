import React from 'react';
import { View } from 'react-native';
import { movementById } from '../data/movements';
import { setsLine } from '../data/sample';
import { Mover } from '../figure/Mover';
import { useHost, useNav } from '../nav';
import { Button } from '../paper/controls';
import { Cutout } from '../paper/Cutout';
import { familyShape } from '../paper/shapes';
import { useCalm, useSkin, Words } from '../theme';
import { h } from './home.tokens';
import { Sheet } from './Sheet';

/** Nothing starts until this says yes. */
export function StartSheet({ workoutId }: { workoutId: string }) {
  const nav = useNav();
  const skin = useSkin();
  const calm = useCalm();
  const { workouts, prefs } = useHost();
  const plan = workouts.find(w => w.id === workoutId) ?? workouts[0];
  return <Sheet title={`Start ${plan.name}?`} foot={<View style={h.actions}>
    <Button quiet label="Not yet" onPress={nav.close} />
    {plan.moves.length > 0 && <Button label="Yes, start" icon="play" style={h.grow} onPress={() => { nav.close(); nav.say('This is where your app opens the workout.'); }} />}
  </View>}>
    {!plan.moves.length ? <Words soft>There’s nothing in this workout yet. Add a movement first.</Words> : <Words soft>About {plan.minutes} minutes, resting {prefs.rest < 120 ? `${prefs.rest} seconds` : '2 minutes'} between sets.</Words>}
    {plan.moves.map(move => {
      const item = movementById[move.id];
      return <View key={move.key} style={h.move}>
        <View style={h.moveArt}><Cutout shape={familyShape[item.family]} color={skin.papers[item.family].sheet} style={h.movePaper} /><Mover item={item} playing={!calm} label="" /></View>
        <View style={h.shrink}><Words as="label">{item.name}</Words><Words as="small" soft>{setsLine(move, prefs.unit)}</Words></View>
      </View>;
    })}
  </Sheet>;
}
