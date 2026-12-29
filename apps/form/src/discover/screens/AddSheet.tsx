import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ask } from '../ask/Ask';
import type { MovementItem, PlannedMove, PlannedSet } from '../contract';
import { movementById } from '../data/movements';
import { startLoad } from '../data/swap';
import { setsLine } from '../data/sample';
import { useHost, useNav } from '../nav';
import { Changed, useChange } from '../paper/Changed';
import { Button, Chip, Round, TextLink } from '../paper/controls';
import { fold, Tick, useUnfold } from '../paper/motion';
import { Person } from '../paper/Person';
import { useSheetFocus } from '../paper/sheetFocus';
import { useCalm, useSkin, Words } from '../theme';
import { a, size } from './add.tokens';
import { amount, Counter, load, Plans, Sets } from './addParts';
import { nextLoad } from './addWeight';
import { Tune } from './sessionParts';

export function AddSheet({ id }: { id: string }) {
  const item = movementById[id];
  return item ? <Sheet item={item} /> : null;
}

/** Choose a workout, choose how much, done. It can also take the place of something already there. */
function Sheet({ item }: { item: MovementItem }) {
  const nav = useNav();
  const host = useHost();
  const skin = useSkin();
  const calm = useCalm();
  const { bottom } = useSafeAreaInsets();
  const { unit } = host.prefs;
  const [open, setOpen] = useState(true);
  // It is in the workout the moment the button is pressed. The message, with Undo, comes once the sheet has gone.
  const tell = useRef<(() => void) | null>(null);
  const said = () => { tell.current?.(); tell.current = null; };
  const value = useUnfold(open, () => { nav.close(); said(); });
  const close = () => setOpen(false);
  const sheet = useRef<View>(null);
  useSheetFocus(sheet, close);

  const [chosen, setChosen] = useState(host.workouts[0]?.id);
  const [sets, setSets] = useState<PlannedSet[]>(() => {
    // Start from the last weight planned for this movement, if there is one.
    const known = host.workouts.flatMap(w => w.moves).find(m => m.id === item.id)?.sets[0]?.load;
    const start = item.gear.includes('dumbbells') ? known ?? startLoad(item.id) : null;
    return Array.from({ length: item.start.sets }, () => ({ reps: item.start.reps ?? null, seconds: item.start.seconds ?? null, load: start }));
  });
  const [different, setDifferent] = useState(false);
  const [at, setAt] = useState(0);
  /** Picking something to take the place of, and which. */
  const [trading, setTrading] = useState(false);
  const [instead, setInstead] = useState<string | null>(null);
  const change = useChange();
  const [saved, setSaved] = useState('');
  const [ticked, setTicked] = useState(false);
  const wait = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const plan = host.workouts.find(w => w.id === chosen);
  // Once saved, the words and choices stay as they were while the sheet leaves.
  const before = useRef<PlannedMove[]>([]);
  if (!saved) before.current = plan?.moves ?? [];
  const already = before.current.find(m => m.id === item.id), others = before.current.filter(m => m.id !== item.id && movementById[m.id]);
  const leaving = others.find(m => m.key === instead);
  const shown = sets[different ? at : 0], timed = shown.seconds !== null;
  const patch = (next: Partial<PlannedSet>) => setSets(all => all.map((set, i) => !different || i === at ? { ...set, ...next } : set));
  const more = () => setSets(all => all.length < 8 ? [...all, { ...all[all.length - 1] }] : all);
  const fewer = () => { setSets(all => all.length > 1 ? all.slice(0, -1) : all); setAt(i => Math.min(i, Math.max(0, sets.length - 2))); };
  const same = () => {
    const was = sets, spot = at;
    setSets(was.map(() => was[spot]));
    setDifferent(false);
    if (was.some(set => set.reps !== was[spot].reps || set.seconds !== was[spot].seconds || set.load !== was[spot].load))
      change.say(`Every set is ${amount(was[spot])}, ${load(was[spot], unit)}`, () => { setSets(was); setDifferent(true); setAt(spot); });
  };

  const save = () => {
    if (!plan || saved) return;
    const move = { key: `${item.id}-${Date.now()}`, id: item.id, sets };
    const undo = leaving ? host.swap(plan.id, leaving.key, move) : host.add(plan.id, move);
    const day = /^To/.test(plan.day) ? plan.day.toLowerCase() : plan.day;
    const text = `${leaving ? 'Swapped into' : 'Added to'} ${plan.name}, ${day}`;
    tell.current = () => nav.say(text, undo);
    setSaved(leaving ? `In place of ${movementById[leaving.id].name}` : `Added to ${plan.name}`);
    wait.current = setTimeout(close, calm ? 0 : size.wait);
  };
  useEffect(() => { if (saved) setTicked(true); }, [saved]);
  useEffect(() => () => { clearTimeout(wait.current); said(); }, []);

  return <View style={a.cover}>
    <Pressable accessibilityRole="button" accessibilityLabel="Close" tabIndex={-1} onPress={close} style={[a.behind, { backgroundColor: skin.veil }]} />
    <View pointerEvents="box-none" style={a.dock}>
      <Animated.View ref={sheet} accessibilityViewIsModal role="dialog" accessibilityLabel={`Add ${item.name} to a workout`} onAccessibilityEscape={close} style={[a.sheet, { backgroundColor: skin.page }, fold(value, 'bottom', 0, 1, 120)]}>
        <View style={a.head}>
          <Person item={item} style={a.art} />
          <View style={a.fill}><Words as="title">{item.name}</Words><Words soft>Add to a workout</Words></View>
          <Round label="Close" icon="close" size={21} onPress={close} />
        </View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={a.body} style={a.shrink}>
          <Plans plans={host.workouts} chosen={chosen} choose={id => { setChosen(id); setInstead(null); }} />
          {already && <View style={a.note}><Words soft live>Already in {plan?.name}: {setsLine(already, unit)}. You can add it again.</Words></View>}
          {trading && others.length > 0 && <>
            <View style={a.note}><Words as="label">Take the place of</Words></View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={a.moves}>{others.map(m =>
              <Chip key={m.key} label={movementById[m.id].name} icon={m.key === instead ? 'check' : undefined} selected={m.key === instead} onPress={() => setInstead(k => k === m.key ? null : m.key)} />)}</ScrollView>
          </>}
          <View style={a.rows}><Counter label="Sets" amount={sets.length} atLeast={sets.length === 1} atMost={sets.length === 8} less={fewer} more={more}><Ask topic="set" /></Counter></View>
          {different && <Sets sets={sets} unit={unit} at={at} choose={setAt} />}
          <View style={a.rows}>
            <View style={a.tune}>
              {timed ? <Tune label={item.perSide ? 'Seconds each side' : 'Seconds'} value={String(shown.seconds)} count={shown.seconds ?? 0} less={(shown.seconds ?? 0) > 5 ? () => patch({ seconds: (shown.seconds ?? 20) - 5 }) : undefined} more={() => patch({ seconds: Math.min(180, (shown.seconds ?? 20) + 5) })} />
                : <Tune label={item.perSide ? 'Reps each side' : 'Reps'} value={String(shown.reps)} count={shown.reps ?? 0} less={(shown.reps ?? 0) > 1 ? () => patch({ reps: (shown.reps ?? 8) - 1 }) : undefined} more={() => patch({ reps: Math.min(50, (shown.reps ?? 8) + 1) })} />}
              <Tune label={item.loadLabel.startsWith('Body') ? 'Weight' : item.loadLabel} value={load(shown, unit)} count={shown.load ?? 0}
                less={shown.load === null ? undefined : () => patch({ load: nextLoad(shown.load, -1, unit) })} more={() => patch({ load: nextLoad(shown.load, 1, unit) })} />
            </View>
            <Changed {...change} />
            <View style={a.ways}>
              <TextLink label={different ? 'Make every set the same' : 'Make each set different'} onPress={() => { change.clear(); if (different) same(); else { setAt(0); setDifferent(true); } }} />
              {others.length > 0 && <TextLink label={trading ? 'Add to the end' : 'Swap one out'} onPress={() => { setTrading(t => !t); setInstead(null); }} />}
            </View>
          </View>
        </ScrollView>
        <View style={[a.foot, { paddingBottom: Math.max(bottom, 14) }]}>
          {saved ? <View style={[a.done, { backgroundColor: skin.sun }]}><Tick color={skin.ink} on={ticked} /><Words as="label" color={skin.ink} live center>{saved}</Words></View>
            : !plan || (trading && !leaving) ? <View style={a.say}><Words center live>{plan ? 'Choose which movement it takes the place of.' : 'Choose a workout first.'}</Words></View>
            : <Button label={leaving ? `Swap out ${movementById[leaving.id].name}` : `Add to ${plan.name}`} icon={leaving ? 'turn' : 'plus'} onPress={save} testID="add-now" />}
        </View>
      </Animated.View>
    </View>
  </View>;
}
