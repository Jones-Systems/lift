import React, { useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import type { PlannedMove, PlannedWorkout } from '../contract';
import { Ask } from '../ask/Ask';
import { movementById } from '../data/movements';
import { setsLine } from '../data/sample';
import { swapMove } from '../data/swap';
import { weigh } from '../data/weight';
import { Mover } from '../figure/Mover';
import { useHost, useNav } from '../nav';
import { Button, Round, TextLink } from '../paper/controls';
import { Cutout } from '../paper/Cutout';
import { Icon, type Glyph } from '../paper/Icon';
import { fold, Pinned, Tap, useUnfold } from '../paper/motion';
import { families, familyShape } from '../paper/shapes';
import { Torn } from '../paper/Torn';
import { useCalm, useSkin, Words } from '../theme';
import { Page } from './Page';
import { g } from './page.tokens';
import { h } from './home.tokens';

function Choice({ label, name, icon, press }: { label: string; name: string; icon: Glyph; press(): void }) {
  const skin = useSkin();
  return <Tap label={`Swap for ${label.toLowerCase()}: ${name}`} onPress={press} lift={0.4}>
    <View style={[h.choice, { backgroundColor: skin.page }]}><Icon name={icon} color={skin.action} size={22} />
      <View style={h.shrink}><Words as="label">{name}</Words><Words as="small" soft>{label}</Words></View></View>
  </Tap>;
}

function Opened({ plan, move }: { plan: PlannedWorkout; move: PlannedMove }) {
  const nav = useNav();
  const host = useHost();
  const skin = useSkin();
  const calm = useCalm();
  const value = useUnfold(true);
  const beat = useRef(new Animated.Value(0)).current;
  const item = movementById[move.id];
  const swap = (id: string) => nav.say(`Swapped in ${movementById[id].name.toLowerCase()}`, swapMove(host, plan.id, move.key, id));
  return <Animated.View style={[h.open, fold(value, 'top')]}>
    <Tap label={`Open ${item.name}`} onPress={() => nav.go({ screen: 'movement', id: item.id })} lift={0.4}>
      <View style={h.stage}><Cutout shape={familyShape[item.family]} color={skin.papers[item.family].sheet} beat={beat} style={h.stagePaper} /><Mover hero item={item} playing={!calm} beat={beat} label={item.name} /></View>
    </Tap>
    <Words center>“{item.cues[0]}”</Words>
    <View style={h.sets}>{move.sets.map((set, i) => <View key={i} style={h.set}>
      <Cutout flat shape="tab" color={skin.papers[item.family].pale} style={g.paper} />
      <Words as="label">{set.seconds ? `${set.seconds} sec` : `${set.reps} reps`}</Words>
      <Words as="small" soft>{set.load === null ? 'bodyweight' : weigh(set.load, host.prefs.unit)}</Words>
    </View>)}</View>
    <View style={h.choices}>
      <Words as="label">Swap it for</Words>
      {item.easier && <Choice label="Easier" name={movementById[item.easier.id].name} icon="down" press={() => swap(item.easier!.id)} />}
      {item.harder && <Choice label="Harder" name={movementById[item.harder.id].name} icon="up" press={() => swap(item.harder!.id)} />}
      <Choice label="Something else" name="Choose from the library" icon="search" press={() => nav.go({ screen: 'library', swap: { workoutId: plan.id, key: move.key } })} />
      <TextLink icon="close" label={`Take out ${item.name.toLowerCase()}`} onPress={() => nav.say(`${item.name} is out of ${plan.name}`, host.remove(plan.id, move.key))} />
    </View>
  </Animated.View>;
}

function Move({ plan, move, open, toggle }: { plan: PlannedWorkout; move: PlannedMove; open: boolean; toggle(): void }) {
  const skin = useSkin();
  const { prefs } = useHost();
  const item = movementById[move.id];
  return <View>
    <Tap label={`${item.name}. ${setsLine(move, prefs.unit)}`} hint={open ? 'Closes the details' : 'Opens the details'} state={{ expanded: open }} onPress={toggle} lift={0.5}>
      <View style={h.move}>
        <View style={h.moveArt}><Cutout shape={familyShape[item.family]} color={skin.papers[item.family].sheet} style={h.movePaper} /><Mover item={item} playing={false} label="" /></View>
        <View style={h.shrink}><Words as="label">{item.name}</Words><Words as="small" soft>{setsLine(move, prefs.unit)}</Words></View>
        <Icon name={open ? 'up' : 'down'} color={skin.soft} size={22} />
      </View>
    </Tap>
    {open && <Opened key={move.id} plan={plan} move={move} />}
  </View>;
}

/** The Workout tab looks ahead. It never starts anything by itself. */
export function WorkoutScreen() {
  const nav = useNav();
  const { workouts } = useHost();
  const skin = useSkin();
  const [chosen, choose] = useState(workouts[0].id);
  const [open, setOpen] = useState<string | null>(null);
  return <Page title="Workout" after={<Ask topic="set" />} right={<Round label="Find a movement to add" icon="plus" onPress={() => nav.go({ screen: 'library' })} />}>
    {workouts.map((plan, i) => {
      const on = plan.id === chosen;
      const paper = skin.papers[families[[0, 3, 4][i % 3]]];
      return <Pinned key={plan.id} tilt={i % 2 ? -3 : 3} delay={i * 70} style={on ? h.plan : h.closed}>
        {on && <Torn edge={i % 2 ? 'b' : 'a'} color={paper.pale} style={h.planPaper} />}
        <Tap label={`${plan.day}, ${plan.name}, ${plan.minutes} minutes, ${plan.moves.length} movements`} state={{ expanded: on }} onPress={() => { choose(on ? '' : plan.id); setOpen(null); }} lift={0.4}>
          <View style={g.between}>
            <View style={h.shrink}><Words as="small" bold color={paper.deep}>{plan.day}</Words><Words as="title">{plan.name}</Words></View>
            {!on && <View style={h.pastArts}>{plan.moves.slice(0, 4).map(move => <View key={move.key} style={h.pastArt}>
              <Cutout flat shape={familyShape[movementById[move.id].family]} color={skin.papers[movementById[move.id].family].sheet} style={g.paper} /></View>)}</View>}
            {plan.moves.length > 0 && <Words as="label" soft>{plan.minutes} min</Words>}
          </View>
        </Tap>
        {on && <>
          {plan.moves.map(move => <Move key={move.key} plan={plan} move={move} open={open === move.key} toggle={() => setOpen(open === move.key ? null : move.key)} />)}
          {!plan.moves.length && <Words soft>Nothing in this workout yet. Find a movement you like and add it.</Words>}
          <View style={[h.actions, g.wrap]}>
            {plan.moves.length ? <Button label="See it and start" icon="play" style={h.grow} onPress={() => nav.open({ kind: 'start', workoutId: plan.id })} />
              : <Button label="Find a movement" icon="search" style={h.grow} onPress={() => nav.go({ screen: 'library' })} />}
          </View>
        </>}
      </Pinned>;
    })}
  </Page>;
}
