// A day someone feels unwell, a break, and the way back. Nothing here has to be made up for.
import { useState } from 'react';
import { View } from 'react-native';
import { addDays, daysBetween, longDay, sayDay, TODAY } from '../../core/dates';
import { doneMoves, countSets, finishWorkout, nameOf, nextWorkout, plural, resume, todays, workoutOn } from '../../core/facts';
import { useWorkout } from '../../core/live';
import { useForm } from '../../core/store';
import type { Facts, Params } from '../../core/types';
import { Arrive, Button, Buttons, Note, Page, Row, Rows, Section, Segments, SetLines, Stack, Txt } from '../../kit';
import { makeStyles, space, useLook } from '../../look';
import { Pic } from '../../person';
import { comeBack, daysOff, easeLive, goAway, keptOf, letGo, lighten, stepsBack, tomorrow, type Pace } from './plan';
import { Steps } from './Sore';
import { signById } from './signs';

type Why = 'sleep' | 'worn' | 'ill' | 'life' | 'fever';
const whys: readonly [Why, string, string][] = [['sleep', 'I slept badly', ''], ['worn', 'I’m worn out', ''], ['ill', 'I have a cold or feel sick', ''], ['fever', 'I have a fever', ''], ['life', 'It’s a hard time right now', '']];
type Way = 'ease' | 'light' | 'move' | 'rest' | 'break' | 'end';
const first: Record<Why, Way> = { sleep: 'light', worn: 'move', ill: 'break', fever: 'break', life: 'rest' };

export function Unwell({ p }: { p: Params }) {
  const { s } = useForm(), { away } = keptOf(s);
  return away || p.back ? <Back /> : <Ask p={p} />;
}

function Ask({ p }: { p: Params }) {
  const { s, go, back, home, change } = useForm(), { finish } = useWorkout(), [why, setWhy] = useState<Why | null>((p.why as Why) ?? null), [way, setWay] = useState<Way | null>(null);
  const w = todays(s), open = w && !w.done && !s.live && !s.profile.onHold ? w : undefined, live = s.live, next = addDays(TODAY, 1), there = workoutOn(s, next), logged = live ? countSets(doneMoves(live)) : 0, sick = why === 'fever' || why === 'ill', fever = why === 'fever';
  const ways: [Way, string, string][] = [
    ...(live && !fever ? [['ease', 'Make the rest lighter', 'Less weight, fewer sets'] as [Way, string, string]] : []),
    ...(live ? [['end', 'Finish here', logged ? `${plural(logged, 'set')} saved. That counts` : 'Nothing logged yet, so nothing is saved'] as [Way, string, string]] : []),
    ...(open && !fever ? [['light', 'Make today lighter', `${lighten(s, open.id).workouts.find((x) => x.id === open.id)!.minutes} minutes, less weight, fewer sets`] as [Way, string, string], ['move', 'Do it tomorrow', there ? `Changes places with ${there.name}` : `${longDay(next)} is free`] as [Way, string, string]] : []),
    ...(open ? [['rest', 'Rest today', 'This one is let go. Nothing to make up'] as [Way, string, string]] : []),
    ['break', 'Take a few days off', 'Your plan waits until you say you’re ready'],
  ];
  const wanted = why ? first[why] : null, chosen = way && ways.some(([x]) => x === way) ? way : live ? (sick || why === 'life' ? 'end' : 'ease') : ways.some(([x]) => x === wanted) ? wanted! : 'break';
  const act = () => {
    const words = why === 'ill' ? 'sick' : why === 'fever' ? 'fever' : why ?? 'rest', leave = (text: string, make: (f: Facts) => Facts) => { back(); home('today'); change(text, make); };
    if (chosen === 'end') { finish(); return; }
    if (chosen === 'ease') { home(s.nav.tab); go('workout'); change('The rest is lighter now.', (f) => easeLive(resume(f, Date.now()))); return; }
    if (chosen === 'break') { leave(logged ? `${plural(logged, 'set')} saved. Rest up.` : 'Your plan is waiting. Rest up.', (f) => goAway(finishWorkout(f, Date.now()), words, sick)); return; }
    if (!open) return;
    if (chosen === 'light') leave('Today is lighter now.', (f) => lighten(f, open.id)); else if (chosen === 'move') leave(`${open.name} is now tomorrow.`, (f) => tomorrow(f, open.id)); else leave('Rest up. Today is free.', (f) => letGo(f, open.id));
  };
  const label: Record<Way, string> = { ease: 'Make it lighter', light: 'Make it lighter', move: 'Do it tomorrow', rest: 'Rest today', break: 'Start my break', end: 'Finish here' };
  return <Page testID="unwell" title="Not feeling well?" footer={<Button testID="unwell-do" label={why ? label[chosen] : 'Pick how you feel first'} disabled={!why} onPress={act} />}>
    <Stack gap="s24">
      <Txt tone="soft">{live ? 'Stop whenever you like. What you’ve done is kept.' : 'Missing a day costs you nothing. Your plan can wait.'}</Txt>
      <Rows><Row icon="shield-alert" tone="stop" testID="unwell-help" title="Chest pain or feeling faint?" sub="Or trouble breathing. Get help now" onPress={() => go('get-help')} /></Rows>
      <Rows label="How you feel">{whys.map(([id, name]) => <Row key={id} role="radio" testID={`why-${id}`} title={name} chosen={why === id} onPress={() => { setWhy(id); setWay(null); }} />)}</Rows>
      {why ? <Arrive key={fever ? 'fever' : 'ways'} style={styles.gap}>
        {fever ? <Steps of={signById('fever')!.steps} /> : null}
        <Section title="What feels right?"><Rows>{ways.map(([id, name, sub]) => <Row key={id} role="radio" testID={`way-${id}`} title={name} sub={sub} chosen={chosen === id} onPress={() => setWay(id)} />)}</Rows></Section>
      </Arrive> : null}
    </Stack>
  </Page>;
}
const styles = { gap: { gap: space.s24 } };

/** After a break, said or not: when to start, and how gently. */
function Back() {
  const { s, go, back, home, change } = useForm(), look = useStyles(), { roomy } = useLook(), { away } = keptOf(s), off = Math.max(away ? daysBetween(away.since, TODAY) : 0, daysOff(s)), ill = !!away?.ill, [day, setDay] = useState<'0' | '1' | '2'>('1'), [pace, setPace] = useState<Pace>('easy');
  const date = addDays(TODAY, Number(day)), after = comeBack(s, date, pace, off), start = after.workouts.filter((w) => !w.done && w.date >= date).sort((a, b) => a.date.localeCompare(b.date)), one = start[0], n = stepsBack(off, pace).length, upcoming = nextWorkout(s), fever = away?.why === 'fever';
  const paces: { id: Pace; label: string }[] = [{ id: 'easier', label: 'Extra easy' }, { id: 'easy', label: 'Easy' }, ...(ill ? [] : [{ id: 'same' as Pace, label: 'As before' }])];
  return <Page testID="come-back" title="Ready to come back?" footer={<Buttons>{away && !roomy ? <Button kind="quiet" testID="stay-away" label="Not yet" onPress={back} /> : null}<Button fill testID="come-back-do" label={one ? `Start ${day === '0' ? 'today' : longDay(date)}` : 'I’m back'} onPress={() => { back(); home('today'); change('Welcome back. Your plan is on again.', (f) => comeBack(f, date, pace, off)); }} /></Buttons>}>
    <Txt tone="soft">{away ? `${daysBetween(away.since, TODAY) ? `You’ve been resting since ${longDay(away.since)}.` : 'Your break started today.'} No hurry.` : `It’s been ${plural(off, 'day')} since your last workout. That’s fine. We’ll ease you in.`}</Txt>
    {fever ? <Note kind="care" icon="shield-check" title="Wait until the fever is gone">Give it a full day without a fever before you train.</Note> : null}
    {one ? <>
      <Section title="When?"><Segments label="First day back" testID="back-day" options={[{ id: '0', label: 'Today' }, { id: '1', label: longDay(addDays(TODAY, 1)).slice(0, 3) }, { id: '2', label: longDay(addDays(TODAY, 2)).slice(0, 3) }]} value={day} onChange={setDay} /></Section>
      <Section title="How gently?"><Segments label="How gently" testID="pace" options={paces} value={pace} onChange={setPace} />
        <Txt tone="soft">{n ? `${n === 1 ? 'The first workout is' : `The first ${['', 'one', 'two', 'three', 'four'][n]} are`} lighter, with fewer sets. Then your usual weights return.` : 'Your usual weights and sets, from the start.'}</Txt></Section>
      <Section title={`${one.name}, ${one.date <= addDays(TODAY, 1) ? sayDay(one.date).toLowerCase() : longDay(one.date)}`}><Rows>{one.moves.map((m) => <View key={m.key} style={look.move}><Pic id={m.id} /><View style={look.grow}><Txt role="bodyStrong">{nameOf(m.id)}</Txt><SetLines tight id={m.id} sets={m.sets} /></View></View>)}</Rows></Section>
    </> : <Note title="Nothing is planned yet">{upcoming ? 'Your plan is ready when you are.' : 'Add a workout from your plan when you’re ready.'}</Note>}
    <Rows><Row icon="shield-check" title="Still not right?" sub="When to talk to a doctor" onPress={() => go('get-help')} /></Rows>
  </Page>;
}
const useStyles = makeStyles(() => ({ move: { flexDirection: 'row', gap: space.s12, padding: space.s16, alignItems: 'flex-start' }, grow: { flex: 1, gap: space.s4 } }));
