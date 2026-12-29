import { useEffect, useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { displayLoad, kgFromDisplay, loadLabel } from '../../../features/training/model';
import type { Theme } from '../../contract';
import { usePressGuard } from '../../usePressGuard';
import { Audience, audienceName, type ShareChoice } from './Audience';
import { exercises, type Exercise } from './catalog';
import { Body3D, bodyStill } from './figure';
import { look, tones } from './look.tokens';
import { newId, type Room, type SharedMove, type SharedWorkout, type Unit } from './model';
import { Beat, Settle } from './motion';
import { Button, Card, Field, IconButton, Page, Section, styles as p, Switch, T, TextLink, useKept, useRoomy, type Shelf } from './parts';

const { s, r, size, color: c } = look;
type LogSet = { id: string; reps: number; kg: number };
const stepOf: Record<Unit, number> = { lb: 5, kg: 2.5 };

function Stepper({ theme, name, value, whole, less, more }: { theme: Theme; /** Takes a row of its own, for longer words. */ whole: boolean; name: string; value: string; less?(): void; more(): void }) {
  return (
    <View style={[styles.stepper, whole && styles.wholeRow]} accessibilityRole="adjustable" accessibilityLabel={name} accessibilityValue={{ text: value }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={event => event.nativeEvent.actionName === 'increment' ? more() : less?.()}>
      <PressFeedback accessibilityLabel={`${name === 'reps' ? 'Fewer' : 'Less'} ${name}`} disabled={!less} onPress={less} style={[styles.step, { backgroundColor: theme.soft }, !less && p.faded]}><Icon name="minus" size={22} color={theme.ink} /></PressFeedback>
      <View style={[p.fill, styles.value]}><Beat beat={value}><T theme={theme} role="strong" style={p.center}>{value}</T></Beat></View>
      <PressFeedback accessibilityLabel={`More ${name}`} onPress={more} style={[styles.step, { backgroundColor: theme.soft }]}><Icon name="plus" size={22} color={theme.ink} /></PressFeedback>
    </View>
  );
}

export type LogPreset = { move: SharedMove };
export function Log({ theme, shelf: kept, recent, rooms, from, unit, preset, back, save }: {
  theme: Theme; shelf: Shelf; /** Names of what this person did lately, newest first. */ recent: readonly string[]; rooms: Room[]; from?: string; unit: Unit; preset?: LogPreset; back(): void; save(workout: SharedWorkout, choice: ShareChoice): void;
}) {
  const { inset, short, large } = useRoomy();
  const guard = usePressGuard();
  // The tap that opened this page never presses a button on it.
  useState(() => guard.take());
  // Someone else's exercise starts from their sets. Otherwise a half-filled page is still there on return.
  const [shelf] = useState<Shelf>(() => preset ? {} : kept);
  const [finding, find] = useState(false);
  const [query, search] = useState('');
  const strip = useRef<ScrollView>(null);
  const places = useRef<Record<string, number>>({});
  const make = (reps: number, kg: number): LogSet => ({ id: newId('set'), reps, kg });
  const fresh = (item: Exercise) => Array.from({ length: 3 }, () => make(item.reps, item.start ? kgFromDisplay(item.start[unit], unit) : 0));
  const [list] = useState<readonly Exercise[]>(() => {
    const move = preset?.move;
    // What this person really does comes first, and of those the ones that can be shown.
    const rank = (item: Exercise) => recent.includes(item.name) ? recent.indexOf(item.name) + (item.body ? 0 : 100) : 1000;
    const known = [...exercises].sort((a, b) => rank(a) - rank(b));
    return !move || exercises.some(item => item.name === move.name) ? known
      : [{ id: move.id, name: move.name, movement: move.movement, reps: move.sets[0].reps, area: 'Core', cue: '' }, ...known];
  });
  const [exercise, setExercise] = useKept(shelf, 'log.exercise', () => list.find(item => item.name === preset?.move.name) ?? list[0]);
  const [sets, setSets] = useKept(shelf, 'log.sets', () => preset ? preset.move.sets.map(set => make(set.reps, exercise.start ? kgFromDisplay(exercise.start[unit], unit) : 0)) : fresh(exercise));
  const [picked, select] = useState(0);
  const [removed, setRemoved] = useState<{ set: LogSet; at: number }>();
  const [chosen, choose] = useState<string[]>([]);
  const [weights, setWeights] = useState(false);
  const [note, setNote] = useKept(shelf, 'log.note', '');
  useEffect(() => { strip.current?.scrollTo({ x: Math.max(0, (places.current[exercise.id] ?? 0) - s.x4), animated: true }); }, [exercise.id, finding]);
  const home = rooms.find(room => room.group.id === from);
  const tone = tones[(home ?? rooms[0])?.group.tone ?? 'evergreen'];
  const at = Math.min(picked, sets.length - 1);
  const current = sets[at];
  const apart = large || !exercise.start || current.kg === 0;
  const weighted = sets.some(set => set.kg > 0);
  const sharing = chosen.length > 0;
  const load = (kg: number) => kg > 0 ? loadLabel(kg, unit) : 'Bodyweight';

  const pick = (next: Exercise) => { find(false); search(''); if (next.id === exercise.id) return; setExercise(next); setSets(fresh(next)); select(0); setRemoved(undefined); };
  // A change carries into the sets after it that still matched, the way the weights in your hands do.
  const alter = (key: 'reps' | 'kg', to: number) => setSets(sets.map((set, i) => i === at || (i > at && set[key] === sets[at][key]) ? { ...set, [key]: to } : set));
  const lift = (by: number) => alter('kg', kgFromDisplay(Math.max(0, Math.min(500, displayLoad(current.kg, unit) + by * stepOf[unit])), unit));
  const confirm = () => {
    if (!guard.take()) return;
    for (const key of Object.keys(shelf)) if (key.startsWith('log.')) delete shelf[key];
    save({ kind: 'exercise', title: exercise.name, weights, unit, moves: [{ id: exercise.id, name: exercise.name, movement: exercise.movement, body: exercise.body, weighted, sets: sets.map(({ reps, kg }) => ({ reps, kg })) }] },
      { rooms: chosen, weights: weights && weighted, minutes: false, note: sharing && note.trim() ? note.trim() : undefined });
  };
  const found = list.filter(item => item.name.toLowerCase().includes(query.trim().toLowerCase()));
  const chip = (item: Exercise) => {
    const on = item.id === exercise.id;
    return (
      <PressFeedback key={item.id} accessibilityRole="radio" accessibilityLabel={item.name} accessibilityState={{ checked: on }} onPress={() => pick(item)} style={[styles.exercise, { backgroundColor: on ? theme.ink : c.card }, !item.body && styles.plain, !on && { boxShadow: look.shadow }]}>
        {item.body && <View style={[styles.thumb, { backgroundColor: tone.pale }]}><Image source={bodyStill[item.body]} style={styles.thumbArt} resizeMode="contain" accessible={false} /></View>}
        <T theme={theme} role={on ? 'strong' : 'body'} color={on ? c.onDeep : theme.ink}>{item.name}</T>
      </PressFeedback>
    );
  };
  return (
    <Page theme={theme} tone={tone} testID="log" back={back} backLabel={home?.group.title ?? 'Back'} title="Log an exercise" dock={finding ? undefined : <>
      <Button theme={theme} testID="log-confirm" icon={sharing ? undefined : 'lock'} label={sharing ? `Save and share with ${audienceName(rooms, chosen)}` : 'Save for myself'} onPress={confirm} />
    </>}>
      {finding ? (
        <View style={styles.finder}>
          <View style={styles.search}>
            <View style={p.fill}><Field theme={theme} label="Find an exercise" placeholder="Find an exercise" value={query} change={search} max={30} /></View>
            <IconButton theme={theme} icon="x" label="Close the list" onPress={() => { find(false); search(''); }} />
          </View>
          <View style={p.wrap} accessibilityRole="radiogroup" accessibilityLabel="Exercise">{found.map(chip)}</View>
          {!found.length && <T theme={theme} soft>Nothing here by that name.</T>}
        </View>
      ) : (
        <View style={styles.choose}>
          <PressFeedback accessibilityLabel="All exercises" onPress={() => find(true)} style={[styles.all, { backgroundColor: theme.soft }]}><Icon name="search" size={22} color={theme.action} /></PressFeedback>
          <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} style={{ marginRight: -inset }} contentContainerStyle={[styles.strip, { paddingRight: inset }]} accessibilityRole="radiogroup" accessibilityLabel="Exercise">
            {list.map(item => <View key={item.id} onLayout={event => { places.current[item.id] = event.nativeEvent.layout.x; }}>{chip(item)}</View>)}
          </ScrollView>
        </View>
      )}

      {!finding && <>
      <View style={[styles.stage, large && styles.stacked]}>
        {exercise.body && <View style={large ? styles.wholeFigure : styles.figure}><Body3D move={exercise.body} height={short ? size.bodyShort : size.body} playing turnable tone={{ back: tone.wash, floor: tone.pale }} label={`A person doing a ${exercise.name.toLowerCase()}. Drag to turn.`} /></View>}
        <View style={styles.words}>
          <T theme={theme} role="title">{exercise.name}</T>
          {!!exercise.cue && <T theme={theme} soft>{exercise.cue}</T>}
        </View>
      </View>

      <Card style={styles.work}>
        <View style={styles.sets} accessibilityRole="radiogroup" accessibilityLabel="Sets">
          {sets.map((set, i) => (
            <PressFeedback key={set.id} accessibilityRole="radio" accessibilityLabel={`Set ${i + 1}, ${set.reps} reps, ${load(set.kg)}`} accessibilityState={{ checked: i === at }} onPress={() => select(i)} style={[styles.set, { backgroundColor: i === at ? theme.ink : tone.wash }]}>
              <T theme={theme} role="note" color={i === at ? c.onDeepSoft : theme.muted}>Set {i + 1}</T>
              <T theme={theme} role="figure" color={i === at ? c.onDeep : theme.ink}>{set.reps}</T>
            </PressFeedback>
          ))}
          {sets.length < 8 && <IconButton theme={theme} icon="plus" label="Add a set" ink={theme.action} back={theme.soft} onPress={() => { setSets([...sets, { ...sets[sets.length - 1], id: newId('set') }]); select(sets.length); setRemoved(undefined); }} />}
        </View>
        <View style={styles.steppers}>
          <Stepper theme={theme} whole={apart} name="reps" value={`${current.reps} ${current.reps === 1 ? 'rep' : 'reps'}`} less={current.reps > 1 ? () => alter('reps', current.reps - 1) : undefined} more={() => alter('reps', Math.min(99, current.reps + 1))} />
          <Stepper theme={theme} whole={apart} name="weight" value={load(current.kg)} less={current.kg > 0 ? () => lift(-1) : undefined} more={() => lift(1)} />
        </View>
        {removed ? <Settle from={6}><View style={styles.removed}><T theme={theme}>Set removed.</T><TextLink theme={theme} icon="undo-2" label="Undo" onPress={() => { setSets(sets.toSpliced(removed.at, 0, removed.set)); select(removed.at); setRemoved(undefined); }} /></View></Settle>
          : sets.length > 1 && <TextLink theme={theme} label={`Remove set ${at + 1}`} color={theme.muted} onPress={() => { setRemoved({ set: current, at }); setSets(sets.filter((_, i) => i !== at)); select(Math.max(0, at - 1)); }} />}
      </Card>

      <Section theme={theme} title="Who sees it">
        <Audience theme={theme} rooms={rooms} from={from} chosen={chosen} choose={choose} />
        {sharing && (
          <Settle from={8} style={styles.extra}>
            {weighted && <Card style={styles.toggle}><Switch theme={theme} label="Weights" spoken="Show the weights" detail={weights ? 'They see the weight for every set.' : 'They read that you kept them private.'} on={weights} change={setWeights} /></Card>}
            <Field theme={theme} label="Say something with it, if you like" placeholder="Say something with it, if you like" value={note} change={setNote} multiline max={300} />
          </Settle>
        )}
        <T theme={theme} role="note" soft>It is saved to your own history either way.</T>
      </Section>
      </>}
    </Page>
  );
}

const styles = StyleSheet.create({
  work: { paddingBottom: s.x4, gap: s.x8 },
  choose: { flexDirection: 'row', alignItems: 'center', gap: s.x8 },
  all: { width: size.stillSmall, height: size.stillSmall, borderRadius: r.full, alignItems: 'center', justifyContent: 'center' },
  finder: { gap: s.x12 },
  search: { flexDirection: 'row', alignItems: 'center', gap: s.x4 },
  strip: { gap: s.x8, paddingVertical: s.x4 },
  exercise: { flexDirection: 'row', alignItems: 'center', gap: s.x8, minHeight: size.stillSmall, borderRadius: r.full, paddingLeft: s.x6, paddingRight: s.x18, paddingVertical: s.x6 },
  plain: { paddingLeft: s.x18 },
  thumb: { width: size.touch, height: size.touch, borderRadius: r.full, overflow: 'hidden' },
  thumbArt: { width: size.touch, height: size.touch },
  stage: { marginVertical: -s.x8, flexDirection: 'row', alignItems: 'center', gap: s.x12 },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  figure: { flex: 6 },
  wholeFigure: { alignSelf: 'stretch' },
  words: { flex: 5, gap: s.x6 },
  sets: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: s.x8 },
  set: { minWidth: size.setMark, borderRadius: r.bubble, alignItems: 'center', paddingHorizontal: s.x10, paddingVertical: s.x6 },
  steppers: { flexDirection: 'row', flexWrap: 'wrap', gap: s.x10 },
  stepper: { flexGrow: 1, flexBasis: size.option, flexDirection: 'row', alignItems: 'center' },
  wholeRow: { flexBasis: '100%' },
  step: { width: size.touch, height: size.touch, borderRadius: r.full, alignItems: 'center', justifyContent: 'center' },
  value: { alignItems: 'center' },
  removed: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: s.x14 },
  extra: { gap: s.x10 },
  toggle: { paddingVertical: s.x6 },
});
