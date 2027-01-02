// A day someone feels unwell, the way back after a break, and the safety questions that can put workouts on hold.
import { useState } from 'react';
import { View } from 'react-native';
import { changeSpot, cleared, comeBack, daysOff, easeLive, goAway, keep, keptOf, leaving, letGo, lighten, putAway, seen, stepsBack, tomorrow, type Pace, type Said } from '../../whole/areas/body/plan';
import { signById, topicById, topics, waitsFor } from '../../whole/areas/body/signs';
import { limitIds, limits, sayPlace, yourPlace } from '../../whole/core/care';
import { addDays, daysBetween, longDay, sayDay, TODAY } from '../../whole/core/dates';
import { countSets, doneMoves, finishWorkout, nameOf, plural, resume, todays, workoutOn } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Facts, Params } from '../../whole/core/types';
import { Txt } from '../../whole/kit';
import { makeStyles, space } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useGlance, useOpen } from './glance';
import { Aside, Main, Next, Numbered, Opens, Picks, Title } from './more';
import { Flat, Part, Sets, Words } from './parts';
import { sizes } from './tokens';

type Why = 'sleep' | 'worn' | 'ill' | 'life' | 'fever'; type Way = 'ease' | 'light' | 'move' | 'rest' | 'break' | 'end';
const whys = [{ id: 'sleep', title: 'I slept badly' }, { id: 'worn', title: 'I’m worn out' }, { id: 'ill', title: 'I have a cold or feel sick' }, { id: 'fever', title: 'I have a fever' }, { id: 'life', title: 'It’s a hard time right now' }], wanted: Record<Why, Way> = { sleep: 'light', worn: 'move', ill: 'break', fever: 'break', life: 'rest' };
export function Unwell({ p }: { p: Params }) { const { s } = useForm(); return keptOf(s).away || p.back ? <Back /> : <Feel p={p} />; }
function Feel({ p }: { p: Params }) {
  const { s, back, home, change } = useForm(), open = useOpen(), { finish } = useWorkout(), { floor } = useGlance(), [why, setWhy] = useState<Why | null>((p.why as Why) ?? null), [way, setWay] = useState<Way | null>(null), w = todays(s), { live } = s, on = w && !w.done && !live && !s.profile.onHold ? w : undefined, next = addDays(TODAY, 1), there = workoutOn(s, next), logged = live ? countSets(doneMoves(live)) : 0, fever = why === 'fever', sick = fever || why === 'ill';
  const ways: { id: Way; title: string; sub: string }[] = [...(live && !fever ? [{ id: 'ease' as const, title: 'Make the rest lighter', sub: 'Less weight, fewer sets' }] : []), ...(live ? [{ id: 'end' as const, title: 'Finish here', sub: logged ? `${plural(logged, 'set')} saved. That counts.` : 'Nothing logged yet, so nothing is saved' }] : []),
    ...(on && !fever ? [{ id: 'light' as const, title: 'Make today lighter', sub: `${lighten(s, on.id).workouts.find((x) => x.id === on.id)!.minutes} minutes, less weight, fewer sets` }, { id: 'move' as const, title: 'Do it tomorrow', sub: there ? `Changes places with ${there.name}` : `${longDay(next)} is free` }] : []), ...(on ? [{ id: 'rest' as const, title: 'Rest today', sub: 'This one is let go. Nothing to make up.' }] : []), { id: 'break', title: 'Take a few days off', sub: 'Your plan waits until you say you’re ready' }];
  const chosen = way && ways.some((x) => x.id === way) ? way : live ? (sick || why === 'life' ? 'end' : 'ease') : ways.find((x) => why && x.id === wanted[why])?.id ?? 'break', leave = (text: string, make: (f: Facts) => Facts) => { back(); home('today'); change(text, make); };
  const act = () => { if (chosen === 'end') finish(); else if (chosen === 'ease') { home('today'); change('The rest is lighter now.', (f) => easeLive(resume(f, Date.now()))); } else if (chosen === 'break') leave(logged ? `${plural(logged, 'set')} saved. Rest up.` : 'Your plan is waiting. Rest up.', (f) => goAway(finishWorkout(f, Date.now()), why === 'ill' ? 'sick' : why ?? 'rest', sick)); else if (on) { if (chosen === 'light') leave('Today is lighter now.', (f) => lighten(f, on.id)); else if (chosen === 'move') leave(`${on.name} is now tomorrow.`, (f) => tomorrow(f, on.id)); else leave('Rest up. Today is free.', (f) => letGo(f, on.id)); } };
  const label: Record<Way, string> = { ease: 'Make it lighter', light: 'Make it lighter', move: 'Do it tomorrow', rest: 'Rest today', break: 'Start my break', end: 'Finish here' };
  return <Flat testID="unwell" floor={floor} foot={<Next testID="unwell-do" label={why ? label[chosen] : 'Pick how you feel first'} disabled={!why} onPress={act} />}><Main><Title sub={live ? 'Stop whenever you like. What you’ve done is kept.' : 'Missing a day costs you nothing. Your plan can wait.'}>Not feeling well?</Title>
    <Picks label="How you feel" testID="why" options={whys} value={why} onChange={(x) => { setWhy(x as Why); setWay(null); }} />
    {why ? <>{fever ? <Numbered of={signById('fever')!.steps} /> : null}<Part title="What feels right?"><Picks label="What feels right" testID="way" options={ways} value={chosen} onChange={(x) => setWay(x as Way)} /></Part></> : null}
    <Opens testID="unwell-help" title="Chest pain or feeling faint?" sub="Or trouble breathing. Get help now" onPress={() => open('get-help')} />
  </Main></Flat>;
}
/** After a break: when to start, how gently, and the first workout as it would be. */
function Back() {
  const { s, back, home, change } = useForm(), open = useOpen(), { floor } = useGlance(), styles = useStyles(), { away } = keptOf(s), off = Math.max(away ? daysBetween(away.since, TODAY) : 0, daysOff(s)), [day, setDay] = useState<'0' | '1' | '2'>('1'), [pace, setPace] = useState<Pace>('easy'), date = addDays(TODAY, Number(day)), one = comeBack(s, date, pace, off).workouts.filter((w) => !w.done && w.date >= date).sort((a, b) => a.date.localeCompare(b.date))[0], n = stepsBack(off, pace).length;
  return <Flat testID="come-back" floor={floor} foot={<Next testID="come-back-do" label={one ? `Start ${day === '0' ? 'today' : longDay(date)}` : 'I’m back'} onPress={() => { back(); home('today'); change('Welcome back. Your plan is on again.', (f) => comeBack(f, date, pace, off)); }} />}><Main>
    <Title sub={away ? `${daysBetween(away.since, TODAY) ? `You’ve been resting since ${longDay(away.since)}.` : 'Your break started today.'} No hurry.` : `It’s been ${plural(off, 'day')} since your last workout. That’s fine. We’ll ease you in.`}>Ready to come back?</Title>
    {away?.why === 'fever' ? <Aside>Wait until the fever has been gone for a full day before you train.</Aside> : null}
    {one ? <><Words label="First day back" testID="back-day" options={[{ id: '0', label: 'Today' }, { id: '1', label: longDay(addDays(TODAY, 1)) }, { id: '2', label: longDay(addDays(TODAY, 2)) }]} value={day} onChange={setDay} /><Words label="How gently" testID="pace" options={[{ id: 'easier' as Pace, label: 'Extra easy' }, { id: 'easy' as Pace, label: 'Easy' }, ...(away?.ill ? [] : [{ id: 'same' as Pace, label: 'As before' }])]} value={pace} onChange={setPace} />
      <Txt tone="soft">{n ? `${n === 1 ? 'The first workout is' : `The first ${['', 'one', 'two', 'three', 'four'][n]} are`} lighter, with fewer sets. Then your usual weights return.` : 'Your usual weights and sets, from the start.'}</Txt>
      <Part title={one.name}>{one.moves.map((m) => <View key={m.key} style={styles.move}><Pic id={m.id} box={sizes.picSmall} plain /><View style={styles.grow}><Txt role="bodyStrong">{nameOf(m.id)}</Txt><Sets id={m.id} sets={m.sets} find={m.find} kinds="plan" /></View></View>)}</Part></> : <Txt tone="soft">Add a workout from your plan when you’re ready.</Txt>}
    <Opens title="Still not right?" sub="When to talk to a doctor" onPress={() => open('get-help')} />
  </Main></Flat>;
}

/* ---------------- safety questions ---------------- */

export function Safety() { const { s } = useForm(); return s.profile.onHold ? <Waiting /> : <Questions />; }
function Questions() {
  const { s, back, set, change } = useForm(), open = useOpen(), { floor } = useGlance(), styles = useStyles(), kept = keptOf(s), [picked, setPicked] = useState<string[]>(kept.answers ?? []), [fine, setFine] = useState<string[]>(kept.answers ?? []), [none, setNone] = useState(!kept.answers?.length), waits = waitsFor(picked, fine), joint = picked.includes('joint') && !kept.answers?.includes('joint');
  const pick = (id: string) => { if (id === 'none') { setNone(true); setPicked([]); setFine([]); return; } setNone(false); setFine(fine.filter((x) => x !== id)); setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]); }, put = { answers: picked, answered: TODAY };
  const save = () => { if (waits.length) { set((f) => putAway(keep(f, put), { from: 'answers', items: waits }, Date.now())); return; } if (joint) { set((f) => keep(f, put)); back(); open('sore', { feel: 'hurts' }); return; } back(); change('Your answers are saved.', (f) => keep(f, put)); };
  return <Flat testID="safety" floor={floor} foot={<Next testID="save-safety" disabled={!picked.length && !none} label={waits.length ? 'Save and wait' : joint ? 'Next, show us where' : none ? 'Nothing applies to me' : 'Save'} onPress={save} />}><Main><Title sub={`Tap anything that’s true for you. Some answers mean it’s safest to ask a doctor before you train. ${kept.answered ? `You last answered ${sayDay(kept.answered).toLowerCase()}.` : ''}`}>Safety questions</Title>
    <Picks many label="Safety questions" testID="topic" options={[...topics.map((x) => ({ id: x.id, title: x.name, sub: x.sub, under: picked.includes(x.id) && x.waits === 'talked' ? <View style={styles.asked}><Txt>Did a doctor say it’s fine to train with this?</Txt><Words label="What the doctor said" testID={`told-${x.id}`} options={[{ id: 'yes', label: 'Yes, they did' }, { id: 'no', label: 'Not yet' }]} value={fine.includes(x.id) ? 'yes' : 'no'} onChange={(y) => setFine(y === 'yes' ? [...fine, x.id] : fine.filter((z) => z !== x.id))} /></View> : undefined })), { id: 'none', title: 'None of these' }]} value={none ? ['none'] : picked} onChange={pick} />
    <Txt role="meta" tone="soft">Your answers stay on this phone. Form doesn’t diagnose anything.</Txt></Main></Flat>;
}
/** Why workouts wait, what to ask, and what stays open. */
function Waiting() {
  const { s, home } = useForm(), open = useOpen(), { floor } = useGlance(), styles = useStyles(), { hold, sore } = keptOf(s), said = (hold ? [] : sore.filter((x) => x.feel === 'wait').map((x) => `I’ve had trouble with my ${sayPlace(x).replace('your ', '')}, and it may be getting worse.`)).concat((hold?.items ?? []).map((x) => topicById(x)?.mine ?? (signById(x) ? `I stopped because of this: ${signById(x)!.name.toLowerCase()}.` : '')).filter(Boolean)), urgent = hold?.from === 'sign' ? signById(hold.items[0]) : undefined;
  return <Flat testID="hold" floor={floor} foot={<Next testID="been-seen" label="I’ve been seen" onPress={() => open('seen')} />}><Main gap="wide"><Title sub={hold?.said === 'not-yet' ? 'They said not yet, so your workouts stay closed. Nothing is lost.' : hold?.said === 'unclear' ? 'You didn’t get a clear answer. It’s fine to ask again, with the questions below.' : 'Something you told us means it’s safest to talk to a doctor before you train. Your plan is kept just as it is.'}>See someone first</Title>
    {urgent ? <Opens testID="hold-help" title="Is it happening now?" sub="See what to do" onPress={() => open('get-help', { sign: urgent.id })} /> : null}
    <Part testID="note" title="Show them this"><Txt>I’d like to do strength training, starting light.</Txt>{said.length ? said.map((x) => <Txt key={x} role="bodyStrong">{x}</Txt>) : <Txt role="bodyStrong">One of my health answers said to check first.</Txt>}<Numbered calm of={['Is it all right for me to train?', 'Is there anything I should leave out, or keep light?', 'What should make me stop and call you?']} /></Part>
    <Part title="Still open for you"><View><Opens title="Your plan" onPress={() => home('plan')} /><Opens title="Movements" onPress={() => open('library')} /><Opens title="Short reads" onPress={() => open('learn')} /></View></Part>
    <Txt role="meta" tone="soft">This stays until you tell us you’ve been seen, even if you feel better.</Txt></Main></Flat>;
}
const told = [{ id: 'go', title: 'Go ahead', sub: 'Workouts open again' }, { id: 'limits', title: 'Go ahead, but leave some things out', sub: 'Pick them below' }, { id: 'not-yet', title: 'Not yet', sub: 'Workouts stay closed, and nothing is lost' }, { id: 'unclear', title: 'I didn’t get a clear answer', sub: 'Workouts stay closed, and you can ask again' }];
/** What they were told, for everything or for one sore spot. */
export function Seen({ p }: { p: Params }) {
  const { s, back, home, set, change } = useForm(), { floor } = useGlance(), [said, setSaid] = useState<Said | null>(null), [out, setOut] = useState<string[]>([]), spot = keptOf(s).sore.find((x) => x.id === p.spot), opens = said === 'go' || said === 'limits';
  const save = () => { if (!said) return; back(); if (spot) { change(opens ? `Good. Movements for ${yourPlace(spot)} come back, lighter first.` : `We’ll keep leaving ${yourPlace(spot)} alone.`, (f) => changeSpot({ ...f, profile: leaving(f.profile, out) }, spot.id, opens ? cleared(spot) : { ask: addDays(TODAY, 7), log: [{ date: TODAY, word: said === 'not-yet' ? 'Seen. They said not yet' : 'Seen. No clear answer' }, ...spot.log] })); return; } set((f) => seen(f, said, out)); if (opens) home('today'); };
  return <Flat testID="seen" floor={floor} foot={<Next testID="save-seen" label={!said ? 'Pick one first' : spot ? 'Save' : opens ? 'Open my workouts' : 'Keep them closed'} disabled={!said || (said === 'limits' && !out.length)} onPress={save} />}><Main><Title sub={spot ? `About ${yourPlace(spot)}. We go by what they told you.` : 'We go by what they told you.'}>What did they say?</Title>
    <Picks label="What they said" testID="said" options={told} value={said} onChange={(x) => setSaid(x as Said)} />
    {said === 'limits' ? <Part title="What should your plan leave out?"><Picks many label="Leave out" testID="leave" options={limitIds.map((x) => ({ id: x, title: limits[x].name }))} value={out} onChange={(x) => setOut(out.includes(x) ? out.filter((y) => y !== x) : [...out, x])} /></Part> : null}
    {opens && !spot ? <Txt tone="soft">Your first workout back is lighter.</Txt> : null}</Main></Flat>;
}
const useStyles = makeStyles(() => ({ grow: { flex: 1, minWidth: 0, gap: space.s4 }, move: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s4 }, asked: { gap: space.s4, paddingBottom: space.s8 } }));
