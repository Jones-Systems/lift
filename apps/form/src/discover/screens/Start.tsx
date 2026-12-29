import React from 'react';
import { View } from 'react-native';
import { movementById } from '../data/movements';
import { liveFor, setsDone, sumUp } from '../data/record';
import { setsLine } from '../data/sample';
import { useHost, useNav } from '../nav';
import { Button } from '../paper/controls';
import { Person } from '../paper/Person';
import { useCalm, Words } from '../theme';
import { h } from './home.tokens';
import { Sheet } from './Sheet';

/** Nothing starts until this says yes. */
export function StartSheet({ workoutId }: { workoutId: string }) {
  const nav = useNav();
  const calm = useCalm();
  const { workouts, prefs, live, setLive, finish } = useHost();
  const plan = workouts.find(w => w.id === workoutId) ?? workouts[0];
  const going = live?.workoutId === plan.id;
  const other = live && !going && setsDone(live) ? workouts.find(w => w.id === live.workoutId) : undefined;
  const start = () => {
    // Sets from another workout still open are saved first, never lost.
    if (live && other) finish(sumUp(other, live));
    if (!going) setLive(liveFor(plan));
    nav.go({ screen: 'session', id: plan.id });
  };
  return <Sheet title={going ? `Carry on with ${plan.name}?` : `Start ${plan.name}?`} foot={<View style={h.actions}>
    <Button quiet label="Not yet" onPress={nav.close} />
    {plan.moves.length > 0 && <Button label={going ? 'Yes, carry on' : 'Yes, start'} icon="play" style={h.grow} onPress={start} />}
  </View>}>
    {!plan.moves.length ? <Words soft>There’s nothing in this workout yet. Add a movement first.</Words> : <Words soft>About {plan.minutes} minutes, resting {prefs.rest < 120 ? `${prefs.rest} seconds` : '2 minutes'} between sets.</Words>}
    {other && <Words soft>{other.name} is still open. What you’ve done of it is saved to your history first.</Words>}
    {plan.moves.map(move => {
      const item = movementById[move.id];
      return <View key={move.key} style={h.move}>
        <Person item={item} playing={!calm} style={h.moveArt} />
        <View style={h.shrink}><Words as="label">{item.name}</Words><Words as="small" soft>{setsLine(move, prefs.unit)}</Words></View>
      </View>;
    })}
  </Sheet>;
}
