import React, { useState } from 'react';
import { Animated, ScrollView, View } from 'react-native';
import type { Host, PlannedMove, PlannedSet, PlannedWorkout } from '../contract';
import { Ask } from '../ask/Ask';
import { movementById } from '../data/movements';
import { sessionOf, usePast } from '../data/record';
import { held, setsLine } from '../data/sample';
import { swapMove } from '../data/swap';
import { weigh } from '../data/weight';
import { Mover } from '../figure/Mover';
import { useHost, useNav } from '../nav';
import { Credit } from '../paper/Credit';
import { Changed, useChange } from '../paper/Changed';
import { Button, Round, TextLink } from '../paper/controls';
import { Ground } from '../paper/Ground';
import { Icon } from '../paper/Icon';
import { fold, Pinned, Tap, useUnfold } from '../paper/motion';
import { Person } from '../paper/Person';
import { useCalm, useSkin, useTextScale, Words } from '../theme';
import { nextLoad, weightName } from './addWeight';
import { Page } from './Page';
import { g } from './page.tokens';
import { h } from './home.tokens';
import { Tune } from './sessionParts';

function Way({ label, name, press }: { label: string; name: string; press(): void }) {
  const skin = useSkin();
  return <Tap label={`Swap for ${label.toLowerCase()}: ${name}`} onPress={press} lift={0.4}>
    <View style={h.choice}><View style={h.shrink}><Words as="small" soft>{label}</Words><Words as="label">{name}</Words></View><Icon name="turn" color={skin.action} size={20} /></View>
  </Tap>;
}

type Say = (text: string, undo?: () => void, at?: number) => void;
/** Sets already done today stay, so taking a movement out only takes what is left of it. */
function takeOut(say: Say, host: Host, plan: PlannedWorkout, move: PlannedMove, index: number) {
  const { name } = movementById[move.id], kept = host.live?.workoutId === plan.id ? host.live.done[move.key]?.length ?? 0 : 0;
  if (kept >= move.sets.length) { say(`${name} stays, because you’ve done it`, undefined, index + 1); return; }
  say(kept ? `The rest of ${name.toLowerCase()} is out` : `${name} is out`, host.remove(plan.id, move.key), kept ? index + 1 : index);
}
/** One movement of the plan, opened: how it looks, its first cue, and every set. Press a set to change it. */
function Opened({ plan, move, say, index }: { plan: PlannedWorkout; move: PlannedMove; index: number; say: Say }) {
  const nav = useNav();
  const host = useHost();
  const skin = useSkin();
  const calm = useCalm();
  const big = useTextScale() > 1.2;
  const value = useUnfold(true);
  const sets = useChange();
  const [picked, pick] = useState<number | null>(null);
  const item = movementById[move.id];
  const set = picked === null ? undefined : move.sets[picked];
  const { unit } = host.prefs;
  const swap = (id: string) => say(`${movementById[id].name} is in instead`, swapMove(host, plan.id, move.key, id), index + 1);
  const save = (list: PlannedSet[], text: string) => sets.say(text, host.swap(plan.id, move.key, { ...move, sets: list }));
  const change = (patch: Partial<PlannedSet>) => save(move.sets.map((s, i) => i === picked ? { ...s, ...patch } : s), `Set ${(picked ?? 0) + 1} changed`);
  const side = item.perSide ? ', each side' : '';
  const amount = (s: PlannedSet) => s.seconds ? `${s.seconds} sec` : `${s.reps} reps`;
  const load = (s: PlannedSet) => held(move.id, s.load, unit);
  return <Animated.View style={[h.open, fold(value, 'top', 0, 1, 16)]}>
    <Tap label={`Open ${item.name}`} onPress={() => nav.go({ screen: 'movement', id: item.id })} lift={0.4}>
      <View style={h.stage}><Ground tone="deep">
        <View style={h.stagePerson}><Mover hero item={item} playing={!calm} label={item.name} /></View>
        {!big && <View style={h.stageWords}><Words as="label" center>{item.cues[0]}</Words></View>}
      </Ground></View>
    </Tap>
    {big && <Words as="label">{item.cues[0]}</Words>}
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={g.bleed} contentContainerStyle={h.sets}>
      {move.sets.map((s, i) => <Tap key={i} label={`Set ${i + 1}: ${amount(s)}, ${load(s)}. Change it`} state={{ selected: i === picked }} onPress={() => pick(i === picked ? null : i)}>
        <View style={[h.set, { backgroundColor: i === picked ? skin.sun : skin.quiet }]}><Words as="small" color={i === picked ? skin.ink : skin.soft}>Set {i + 1}</Words><Words as="label">{amount(s)}</Words><Words as="small" color={i === picked ? skin.ink : skin.soft}>{load(s)}</Words></View>
      </Tap>)}
      <Tap label="Add a set" onPress={() => save([...move.sets, move.sets[move.sets.length - 1]], 'One more set added')}><View style={[h.set, h.setMore]}><Icon name="plus" color={skin.action} /></View></Tap>
    </ScrollView>
    {set && <View style={[h.open, { paddingBottom: 0 }]}>
      <View style={h.tune}>
        {set.seconds ? <Tune label={'Seconds' + side} value={String(set.seconds)} count={set.seconds} less={set.seconds > 5 ? () => change({ seconds: set.seconds! - 5 }) : undefined} more={() => change({ seconds: set.seconds! + 5 })} />
          : <Tune label={'Reps' + side} value={String(set.reps)} count={set.reps ?? 0} less={(set.reps ?? 0) > 1 ? () => change({ reps: set.reps! - 1 }) : undefined} more={() => change({ reps: (set.reps ?? 0) + 1 })} />}
        <Tune label={weightName(item)} ask="weight" value={set.load === null ? 'bodyweight' : weigh(set.load, unit)} count={set.load ?? 0} less={set.load !== null ? () => change({ load: nextLoad(set.load, -1, unit) }) : undefined} more={() => change({ load: nextLoad(set.load, 1, unit) })} />
      </View>
      {move.sets.length > 1 && <TextLink icon="close" label={`Remove set ${picked! + 1}`} onPress={() => { save(move.sets.filter((_, i) => i !== picked), 'Set removed'); pick(null); }} />}
    </View>}
    {/* Under the buttons, so they stay where the finger is. */}
    <Changed {...sets} />
    <View>
      <Words as="label">Swap it for</Words>
      {item.easier && <Way label="Easier" name={movementById[item.easier.id].name} press={() => swap(item.easier!.id)} />}
      {item.harder && <Way label="Harder" name={movementById[item.harder.id].name} press={() => swap(item.harder!.id)} />}
      <Way label="Something else" name="Choose from the library" press={() => nav.go({ screen: 'library', swap: { workoutId: plan.id, key: move.key } })} />
      <TextLink icon="close" label={`Take out ${item.name.toLowerCase()}`} onPress={() => takeOut(say, host, plan, move, index)} />
    </View>
  </Animated.View>;
}

function Move({ plan, move, open, toggle, editing, index, say }: { say: Say; plan: PlannedWorkout; move: PlannedMove; open: boolean; toggle(): void; editing: boolean; index: number }) {
  const skin = useSkin();
  const host = useHost();
  const big = useTextScale() > 1.2;
  const item = movementById[move.id];
  const name = item.name.toLowerCase();
  const shiftBy = (way: 1 | -1) => {
    const keys = plan.moves.map(m => m.key);
    [keys[index], keys[index + way]] = [keys[index + way], keys[index]];
    say(`${item.name} moved ${way < 0 ? 'up' : 'down'}`, host.arrange(plan.id, keys), index + way + 1);
  };
  // While editing, the arrows take the picture's place so the name keeps its room.
  const words = <>{!editing && <Person item={item} style={h.moveArt} />}
    <View style={h.shrink}><Words as="label">{item.name}</Words><Words as="small" soft>{setsLine(move, host.prefs.unit)}</Words></View></>;
  if (editing) return <View style={[h.move, big && h.moveTall]}>{words}
    <View style={h.editRow}>
      {index > 0 && <Round label={`Move ${name} up`} icon="up" size={20} onPress={() => shiftBy(-1)} />}
      {index < plan.moves.length - 1 && <Round label={`Move ${name} down`} icon="down" size={20} onPress={() => shiftBy(1)} />}
      <Round label={`Take out ${name}`} icon="close" size={20} onPress={() => takeOut(say, host, plan, move, index)} />
    </View>
  </View>;
  return <View>
    <Tap label={`${item.name}. ${setsLine(move, host.prefs.unit)}`} hint={open ? 'Closes the details' : 'Opens the details'} state={{ expanded: open }} onPress={toggle} lift={0.5}>
      <View style={[h.move, big && h.moveRoom]}>{words}<Icon name={open ? 'up' : 'down'} color={skin.soft} size={22} /></View>
    </Tap>
    {open && <Opened key={move.id} plan={plan} move={move} index={index} say={say} />}
  </View>;
}

/** The Workout tab looks ahead. It never starts anything by itself. */
export function WorkoutScreen() {
  const nav = useNav();
  const { workouts, live, reopen } = useHost();
  const skin = useSkin();
  const past = usePast();
  const doneOf = (plan: PlannedWorkout) => sessionOf(past, plan);
  // What is still ahead opens first.
  const [chosen, choose] = useState(() => (workouts.find(w => w.moves.length && (!doneOf(w) || doneOf(w)?.left)) ?? workouts[0]).id);
  const [open, setOpen] = useState<string | null>(null);
  const [editing, edit] = useState(false);
  const { change, clear, say } = useChange();
  // Said right under the row it happened to, or where the row used to be.
  const [spot, setSpot] = useState(0);
  const tell: Say = (text, undo, at = 0) => { setSpot(at); say(text, undo); };
  const note = (at: number) => at === spot && <Changed change={change} clear={clear} />;
  return <Page title="Workout" after={<Ask topic="set" />} right={<Round label="Find a movement to add" icon="plus" onPress={() => nav.go({ screen: 'library' })} />}>
    {workouts.map((plan, i) => {
      const on = plan.id === chosen, count = plan.moves.length;
      const done = live?.workoutId === plan.id ? undefined : doneOf(plan);
      const early = done?.left ? done : undefined;
      const holds = early ? `${early.sets} of ${early.of} sets done, ${early.minutes} min` : done ? `Done, ${done.minutes} min` : count ? `${count} ${count === 1 ? 'movement' : 'movements'}, ${plan.minutes} min` : 'Nothing in it yet';
      return <Pinned key={plan.id} delay={i * 60} style={on ? h.plan : h.closed}>
        <Tap label={`${plan.day}, ${plan.name}, ${plan.minutes} minutes, ${count} movements`} state={{ expanded: on }} onPress={() => { choose(on ? '' : plan.id); setOpen(null); edit(false); clear(); }} lift={0.4}>
          <View style={g.between}>
            <View style={h.shrink}><Words as="small" bold color={skin.action}>{plan.day}</Words><Words as="title">{plan.name}</Words><Words as="small" soft>{holds}</Words></View>
            <Icon name={on ? 'up' : 'down'} color={skin.soft} size={22} />
          </View>
        </Tap>
        {on && <>
          <View style={[h.actions, h.upNext, h.near]}>
            {early ? <Button label="Do the rest" icon="play" style={h.grow} onPress={() => { reopen(early.id); nav.go({ screen: 'session', id: plan.id }); }} />
              : done ? <Button label="Open in History" icon="history" style={h.grow} onPress={() => nav.go({ screen: 'history', day: done.date })} />
              : count ? <Button label={live?.workoutId === plan.id ? 'Carry on' : 'See it and start'} icon="play" style={h.grow} onPress={() => live?.workoutId === plan.id ? nav.go({ screen: 'session', id: plan.id }) : nav.open({ kind: 'start', workoutId: plan.id })} />
              : <Button label="Find a movement" icon="search" style={h.grow} onPress={() => nav.go({ screen: 'library' })} />}
            {count > 0 && <Button quiet label={editing ? 'Done' : 'Edit'} hint="Changes what is in this workout" onPress={() => { edit(!editing); setOpen(null); }} />}
          </View>
          {early ? <TextLink icon="history" label="Open in History" onPress={() => nav.go({ screen: 'history', day: early.date })} /> : done && count > 0 && <TextLink icon="play" label="Do it again" onPress={() => nav.open({ kind: 'start', workoutId: plan.id })} />}
          {note(0)}
          {plan.moves.map((move, at) => <React.Fragment key={move.key}><Move plan={plan} move={move} index={at} say={tell} editing={editing} open={open === move.key} toggle={() => setOpen(open === move.key ? null : move.key)} />{note(at + 1)}</React.Fragment>)}
          {editing && <TextLink icon="plus" label="Add a movement" onPress={() => nav.go({ screen: 'library' })} />}
        </>}
      </Pinned>;
    })}
    <Credit />
  </Page>;
}
