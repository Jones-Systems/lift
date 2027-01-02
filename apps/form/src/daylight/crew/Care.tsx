// A day someone feels unwell, a break and the way back, the safety questions, what is hard to do, and when to get help.
// Help that cannot wait is red, comes first, and is never folded away. Nothing here has to be made up for.
import { useState } from 'react';
import { View } from 'react-native';
import { limitIds, limits, limitWord, sayLimit, sayPlace, yourPlace, type LimitId, type LimitWord } from '../../whole/core/care';
import { addDays, daysBetween, longDay, sayDay, TODAY } from '../../whole/core/dates';
import { countSets, doneMoves, finishWorkout, nameOf, nextWorkout, plural, resume, sayMove, todays, workoutOn } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Facts, Params } from '../../whole/core/types';
import { useAllSigns, useCallFirst } from '../../whole/areas/body/Help';
import { changeSpot, cleared, comeBack, daysOff, easeLive, goAway, keep, keptOf, leaving, letGo, lighten, putAway, seen, settle, stepsBack, tomorrow, type Pace, type Said } from '../../whole/areas/body/plan';
import { signById, signs, topicById, topics, urgencyTitle, waitsFor, wholeBody, type Urgency } from '../../whole/areas/body/signs';
import { Arrive, Button, Tap, Txt, type IconName } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { Face } from './Faces';
import { Lane } from './Lane';
import { Below, Line, Link, Links, Paper, Part, Words } from './parts';
import { Aside, Mark, Marks, Pick, Picks, Points, Steps, Stops, Top, type Soft } from './pieces';
import { Write } from './Say';
import { box, face, round } from './tokens';

/* ---------------- not feeling well ---------------- */

type Why = 'sleep' | 'worn' | 'ill' | 'life' | 'fever'; type Way = 'ease' | 'light' | 'move' | 'rest' | 'break' | 'end';
const whys: readonly [Why, string, IconName, Soft][] = [['sleep', 'I slept badly', 'moon', 'aqua'], ['worn', "I'm worn out", 'clock-3', 'sand'], ['ill', 'A cold, or I feel sick', 'house', 'leaf'], ['fever', 'I have a fever', 'triangle-alert', 'sun'], ['life', "It's a hard time right now", 'heart', 'plain']], first: Record<Why, Way> = { sleep: 'light', worn: 'move', ill: 'break', fever: 'break', life: 'rest' };
export function Unwell({ p }: { p: Params }) { const { s } = useForm(); return keptOf(s).away || p.back ? <Back /> : <Ask p={p} />; }
function Ask({ p }: { p: Params }) {
  const { s, go, back, home, change } = useForm(), { finish } = useWorkout(), [why, setWhy] = useState<Why | null>((p.why as Why) ?? null), [way, setWay] = useState<Way | null>(null), w = todays(s), open = w && !w.done && !s.live && !s.profile.onHold ? w : undefined, live = s.live, next = addDays(TODAY, 1), there = workoutOn(s, next), logged = live ? countSets(doneMoves(live)) : 0, sick = why === 'fever' || why === 'ill', fever = why === 'fever';
  const ways: [Way, string, string][] = [
    ...(live && !fever ? [['ease', 'Make the rest lighter', 'Less weight, fewer sets'] as [Way, string, string]] : []), ...(live ? [['end', 'Finish here', logged ? `${plural(logged, 'set')} saved. That counts` : 'Nothing logged yet, so nothing is saved'] as [Way, string, string]] : []),
    ...(open && !fever ? [['light', 'Make today lighter', `${lighten(s, open.id).workouts.find((x) => x.id === open.id)!.minutes} minutes, less weight, fewer sets`] as [Way, string, string], ['move', 'Do it tomorrow', there ? `Changes places with ${there.name}` : `${longDay(next)} is free`] as [Way, string, string]] : []),
    ...(open ? [['rest', 'Rest today', 'This one is let go. Nothing to make up'] as [Way, string, string]] : []), ['break', 'Take a few days off', "Your plan waits until you say you're ready"]];
  const wanted = why ? first[why] : null, chosen = way && ways.some(([x]) => x === way) ? way : live ? (sick || why === 'life' ? 'end' : 'ease') : ways.some(([x]) => x === wanted) ? wanted! : 'break';
  const act = () => {
    const words = why === 'ill' ? 'sick' : why ?? 'rest', leave = (text: string, make: (f: Facts) => Facts) => { back(); home('today'); change(text, make); };
    if (chosen === 'end') { finish(); return; } if (chosen === 'ease') { home(s.nav.tab); go('workout'); change('The rest is lighter now.', (f) => easeLive(resume(f, Date.now()))); return; }
    if (chosen === 'break') { leave(logged ? `${plural(logged, 'set')} saved. Rest up.` : 'Your plan is waiting. Rest up.', (f) => goAway(finishWorkout(f, Date.now()), words, sick)); return; } if (!open) return;
    if (chosen === 'light') leave('Today is lighter now.', (f) => lighten(f, open.id)); else if (chosen === 'move') leave(`${open.name} is now tomorrow.`, (f) => tomorrow(f, open.id)); else leave('Rest up. Today is free.', (f) => letGo(f, open.id));
  };
  const label: Record<Way, string> = { ease: 'Make it lighter', light: 'Make it lighter', move: 'Do it tomorrow', rest: 'Rest today', break: 'Start my break', end: 'Finish here' };
  return <Paper testID="unwell" back later={!why} footer={<Button testID="unwell-do" label={why ? label[chosen] : 'Tap how you feel first'} disabled={!why} onPress={act} />}>
    <Top title="Not feeling well?" sub={live ? 'Stop whenever you like. What you did is kept.' : undefined} />
    <Links><Link icon="shield-alert" tone="stop" testID="unwell-help" label="Chest pain, trouble breathing or feeling faint?" onPress={() => go('get-help')} /></Links>
    <Marks label="How you feel">{whys.map(([id, name, icon, tone]) => <Mark key={id} role="radio" testID={`why-${id}`} title={name} icon={icon} tone={tone} chosen={why === id} onPress={() => { setWhy(id); setWay(null); }} />)}</Marks>
    {why ? <Arrive key={fever ? 'fever' : 'ways'} style={{ gap: space.s20 }}>{fever ? <Aside kind="stop"><Steps tone="stop" list={signById('fever')!.steps} /></Aside> : null}<Part title="What feels right?"><Picks label="What to do">{ways.map(([id, name, sub]) => <Pick key={id} testID={`way-${id}`} title={name} sub={sub} on={chosen === id} onPress={() => setWay(id)} />)}</Picks></Part></Arrive> : null}
  </Paper>;
}
/** After a break, said or not: the day you start, and how gently. */
function Back() {
  const { s, go, back, home, change } = useForm(), styles = useStyles(), { away } = keptOf(s), off = Math.max(away ? daysBetween(away.since, TODAY) : 0, daysOff(s)), ill = !!away?.ill, [day, setDay] = useState<'0' | '1' | '2'>('1'), [pace, setPace] = useState<Pace>('easy'), date = addDays(TODAY, Number(day)), after = comeBack(s, date, pace, off), start = after.workouts.filter((w) => !w.done && w.date >= date).sort((a, b) => a.date.localeCompare(b.date)), one = start[0], n = stepsBack(off, pace).length, when = one ? (one.date <= addDays(TODAY, 1) ? sayDay(one.date).toLowerCase() : longDay(one.date)) : '';
  const paces: { id: Pace; label: string }[] = [{ id: 'easier', label: 'Extra easy' }, { id: 'easy', label: 'Easy' }, ...(ill ? [] : [{ id: 'same' as Pace, label: 'As before' }])];
  return <Paper testID="come-back" back footer={<Button testID="come-back-do" label={one ? `Start ${day === '0' ? 'today' : longDay(date)}` : "I'm back"} onPress={() => { back(); home('today'); change('Welcome back. Your plan is on again.', (f) => comeBack(f, date, pace, off)); }} />} under={<>{one ? <Part title={`${one.name}, ${when}`}>{one.moves.map((m) => <View key={m.key} style={styles.row}><Pic id={m.id} box={box.pic} plain /><View style={styles.grow}><Txt role="bodyStrong">{nameOf(m.id)}</Txt><Txt role="meta" tone="soft">{sayMove(m, s.profile.units)}</Txt></View></View>)}</Part> : null}<Links>{away ? <Link testID="stay-away" label="Not yet. Keep resting" onPress={back} /> : null}<Link icon="shield-alert" testID="back-help" label="Still not right?" onPress={() => go('get-help')} /></Links></>}>
    <Top title="Ready to come back?" sub={away ? `${daysBetween(away.since, TODAY) ? `You have been resting since ${longDay(away.since)}.` : 'Your break started today.'} No hurry.` : `It has been ${plural(off, 'day')} since your last workout. That's fine.`} />
    {away?.why === 'fever' ? <Aside title="Wait until the fever is gone">Give it a full day without a fever before you train.</Aside> : null}
    {one ? <><Part title="Which day?"><Stops label="First day back" testID="back-day" options={[{ id: '0', label: 'Today' }, { id: '1', label: longDay(addDays(TODAY, 1)) }, { id: '2', label: longDay(addDays(TODAY, 2)) }]} value={day} onChange={setDay} /></Part>
      <Part title="How gently?"><Words label="How gently" testID="pace" options={paces} value={pace} onChange={setPace} />{n ? <Lane mine groups={Array.from({ length: n + 1 }, () => 1)} done={0} rider={<Face me of={face.lane} />} label={`${plural(n, 'lighter workout')}, then your usual`} /> : null}<Txt tone="soft">{n ? `${n === 1 ? 'The first workout is' : `The first ${['', 'one', 'two', 'three', 'four'][n]} are`} lighter, with fewer sets. Then your usual weights return.` : 'Your usual weights and sets, from the start.'}</Txt></Part></> : <Txt>{nextWorkout(s) ? 'Your plan is ready when you are.' : "Nothing is planned yet. Add a workout when you're ready."}</Txt>}
  </Paper>;
}

/* ---------------- safety questions, and waiting ---------------- */

export function Safety() { const { s } = useForm(); return s.profile.onHold ? <Waiting /> : <Questions />; }
function Questions() {
  const { s, go, back, set, change } = useForm(), styles = useStyles(), kept = keptOf(s), [picked, setPicked] = useState<string[]>(kept.answers ?? []), [ok, setOk] = useState<string[]>(kept.answers ?? []), [none, setNone] = useState(!kept.answers?.length), waits = waitsFor(picked, ok), joint = picked.includes('joint') && !kept.answers?.includes('joint');
  const pick = (id: string) => { setNone(false); setOk(ok.filter((x) => x !== id)); setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]); };
  const save = () => { const put = { answers: picked, answered: TODAY }; if (waits.length) { set((f) => putAway(keep(f, put), { from: 'answers', items: waits }, Date.now())); return; } if (joint) { set((f) => keep(f, put)); back(); go('sore', { feel: 'hurts' }); return; } back(); change('Your answers are saved.', (f) => keep(f, put)); };
  return <Paper testID="safety" back later={!picked.length && !none} footer={<Button testID="save-safety" disabled={!picked.length && !none} label={waits.length ? 'Save and wait' : joint ? 'Next: show us where' : none ? 'None of these' : 'Save'} onPress={save} />}>
    <Top title="Is any of this true for you?" sub={`Some of these mean it's safest to ask a doctor before you train. ${kept.answered ? `You last answered ${sayDay(kept.answered).toLowerCase()}.` : 'You answered these when you started.'}`} />
    <Picks label="Safety questions">{topics.map((x) => <Pick key={x.id} many testID={`topic-${x.id}`} title={x.name} sub={x.sub} on={picked.includes(x.id)} onPress={() => pick(x.id)}>{x.waits === 'talked' ? <View style={styles.asked}><Txt role="bodyStrong">Did a doctor say you can train with this?</Txt><Words label="What the doctor said" testID={`told-${x.id}`} options={[{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'Not yet' }]} value={ok.includes(x.id) ? 'yes' : 'no'} onChange={(v) => setOk(v === 'yes' ? [...ok.filter((y) => y !== x.id), x.id] : ok.filter((y) => y !== x.id))} /></View> : undefined}</Pick>)}<Pick many testID="topic-none" title="None of these" on={none} onPress={() => { setNone(true); setPicked([]); setOk([]); }} /></Picks>
    <Txt role="meta" tone="soft">Your answers stay on this phone.</Txt></Paper>;
}
/** Why workouts wait, a page to show a doctor, and what stays open. */
function Waiting() {
  const { s, go, home } = useForm(), styles = useStyles(), { hold } = keptOf(s), monday = addDays(TODAY, 5), week = s.workouts.filter((w) => !w.done && w.date >= monday && w.date < addDays(monday, 7)), urgent = hold?.from === 'sign' ? signById(hold.items[0]) : undefined;
  const said = (hold ? [] : keptOf(s).sore.filter((x) => x.feel === 'wait').map((x) => `I've had trouble with my ${sayPlace(x).replace('your ', '')}, and it may be getting worse.`)).concat((hold?.items ?? []).map((x) => topicById(x)?.mine ?? (signById(x) ? `I stopped because of this: ${signById(x)!.name.toLowerCase()}.` : '')).filter(Boolean));
  return <Paper testID="hold" back footer={<Button testID="been-seen" label="I have been seen" onPress={() => go('seen')} />} under={<><Part title="Still open for you"><Marks label="Still open"><Mark icon="calendar-days" title="Your plan" testID="hold-plan" onPress={() => home('plan')} /><Mark icon="dumbbell" tone="aqua" title="Movements" testID="hold-library" onPress={() => go('library')} /><Mark icon="book-open" tone="sun" title="Learn" testID="hold-learn" onPress={() => go('learn')} /></Marks></Part></>}>
    <Top title="See someone first" sub={hold?.said === 'not-yet' ? 'They said not yet, so your workouts stay closed. Nothing is lost.' : hold?.said === 'unclear' ? "You didn't get a clear answer. It's fine to ask again, with the questions below." : "Something you told us means it's safest to talk to a doctor before you train. Your plan is kept just as it is."} />
    {urgent ? <Links><Link icon="shield-alert" tone="stop" testID="hold-help" label="Is it happening now? See what to do" onPress={() => go('get-help', { sign: urgent.id })} /></Links> : null}
    <View testID="note" style={styles.note}><Txt role="sectionTitle" accessibilityRole="header">Show them this</Txt><Txt>{`I'd like to do strength training ${week.length > 1 ? `${week.length} days a week` : 'each week'}${week.length ? `, up to ${Math.max(...week.map((w) => w.minutes))} minutes at a time` : ''}, starting light.`}</Txt>{(said.length ? said : ['One of my health answers said to check first.']).map((x) => <Txt key={x} role="bodyStrong">{x}</Txt>)}<Steps list={['Is it all right for me to train?', 'Is there anything I should leave out, or keep light?', 'What should make me stop and call you?']} /></View>
    <Txt tone="soft">{"Workouts open again when you tell us you've been seen, even if you feel better before then."}</Txt>
  </Paper>;
}
const told: readonly [Said, string, string][] = [['go', 'Go ahead', 'Workouts open again'], ['limits', 'Go ahead, but leave some things out', 'You pick them below'], ['not-yet', 'Not yet', 'Workouts stay closed, and nothing is lost'], ['unclear', "I didn't get a clear answer", 'Workouts stay closed, and you can ask again']];
export function Seen({ p }: { p: Params }) {
  const { s, back, home, set, change } = useForm(), [said, setSaid] = useState<Said | null>(null), [out, setOut] = useState<string[]>([]), spot = keptOf(s).sore.find((x) => x.id === p.spot), opens = said === 'go' || said === 'limits';
  const save = () => { if (!said) return; back(); if (spot) { change(opens ? `Good. Movements for ${yourPlace(spot)} come back, lighter first.` : `We'll keep leaving ${yourPlace(spot)} alone.`, (f) => changeSpot({ ...f, profile: leaving(f.profile, out) }, spot.id, opens ? cleared(spot) : { ask: addDays(TODAY, 7), log: [{ date: TODAY, word: said === 'not-yet' ? 'Seen. They said not yet' : 'Seen. No clear answer' }, ...spot.log] })); return; } if (opens) { home('today'); set((f) => seen(f, said, out)); } else set((f) => seen(f, said)); };
  return <Below testID="seen" footer={<Button testID="save-seen" label={!said ? 'Tap what they said first' : spot ? 'Save' : opens ? 'Open my workouts' : 'Keep them closed'} disabled={!said || (said === 'limits' && !out.length)} onPress={save} />}>
    {spot ? <Txt tone="soft">{`About ${yourPlace(spot)}.`}</Txt> : null}
    <Picks label="What they said">{told.map(([id, name, sub]) => <Pick key={id} testID={`said-${id}`} title={name} sub={id === 'go' && !spot ? 'Workouts open again. The first one is lighter' : spot && id !== 'limits' ? undefined : sub} on={said === id} onPress={() => setSaid(id)}>{id === 'limits' ? <Picks label="Leave out">{limitIds.map((x) => <Pick key={x} many testID={`leave-${x}`} title={limits[x].name} on={out.includes(x)} onPress={() => setOut(out.includes(x) ? out.filter((y) => y !== x) : [...out, x])} />)}</Picks> : undefined}</Pick>)}</Picks>
  </Below>;
}

/* ---------------- what is hard to do ---------------- */

const answers: { id: LimitWord; label: string }[] = [{ id: 'cant', label: "I can't" }, { id: 'help', label: 'With help' }, { id: 'rather', label: 'Rather not' }];
export function Limits() {
  const { s, back, change } = useForm(), styles = useStyles(), [profile, setProfile] = useState(s.profile), [open, setOpen] = useState<LimitId | null>(null), [avoid, setAvoid] = useState(keptOf(s).avoid), draft = { profile }, same = limitIds.every((x) => limitWord(draft, x) === limitWord(s, x)) && avoid === keptOf(s).avoid;
  const effect = (x: LimitId) => { const word = limitWord(draft, x); return word === 'cant' ? 'Left out of your plan. We swap in something else.' : word === 'help' ? `Kept, with ${limits[x].help}.` : word === 'rather' ? 'Swapped and not suggested. You can still choose it yourself.' : undefined; };
  const save = () => { const fresh = limitIds.filter((x) => limitWord(draft, x) === 'rather' && limitWord(s, x) !== 'rather'); back(); change('Your plan fits that now.', (f) => settle(keep({ ...f, profile: { ...f.profile, limits: profile.limits, helped: profile.helped, rather: profile.rather } }, { avoid: avoid.trim() }), fresh)); };
  return <Below testID="limits" footer={<Button testID="save-limits" label={!same ? 'Save' : open ? 'Say how hard first' : 'Nothing changed'} disabled={same} onPress={save} />}>
    <Txt tone="soft">Tap anything that is hard for you, then say how hard.</Txt>
    <Picks label="What is hard">{limitIds.map((x) => { const word = limitWord(draft, x), on = !!word || open === x; return <Pick key={x} many testID={`limit-${x}`} title={limits[x].name} on={on} onPress={() => { if (on) { setOpen(null); setProfile(sayLimit(profile, x, null)); } else setOpen(x); }}><View style={styles.asked}><Words label={limits[x].name} testID={`limit-${x}`} options={answers} value={word ?? null} onChange={(id) => setProfile(sayLimit(profile, x, id))} />{effect(x) ? <Txt role="meta" tone="soft">{effect(x)}</Txt> : null}</View></Pick>; })}</Picks>
    <Part title="Told to avoid something?">{avoid ? <><Txt role="bodyStrong">{avoid}</Txt><Txt role="meta" tone="soft">Form cannot check your plan against this. Skip anything that goes against it.</Txt><Links><Link label="Take it off" testID="avoid-off" onPress={() => setAvoid('')} /></Links></> : <Write label="What a doctor or therapist told you to avoid" hint="In your own words" send="Keep it" sample="No twisting for now" testID="avoid" onSend={setAvoid} />}</Part>
  </Below>;
}

/* ---------------- when to get help ---------------- */

export function Help({ p }: { p: Params }) { const sign = signById(p.sign); return sign ? <Now sign={sign} done={!!p.now} /> : <List />; }
function Call() { const { say } = useForm(), styles = useStyles(); return <Tap testID="call" label="Call 911" onPress={() => say("This sample doesn't place calls.")} style={styles.call}><Txt role="button" tone="onAction">Call 911</Txt></Tap>; }
function List() {
  const { go } = useForm(), first = useCallFirst(), some = (of: Urgency) => signs.filter((x) => x.urgency === of && !x.only);
  return <Paper testID="get-help" back under={<>{([['help', 'Get medical help right away'], ['today', 'See someone today'], ['soon', 'See someone soon']] as const).filter(([of]) => some(of).length).map(([of, title]) => <Part key={of} title={title}><View>{some(of).map((x, i, list) => <Line key={x.id} last={i === list.length - 1} testID={`help-${x.id}`} title={of === 'help' && x.id === 'severe' ? 'Sudden or severe pain' : x.id === 'sharp' ? 'New, sharp pain' : x.name.replace('Wakes me', 'Pain that wakes you')} onPress={() => go('get-help', { sign: x.id })} />)}</View></Part>)}</>}>
    {first ? <Call /> : null}<Txt role="pageTitle" accessibilityRole="header" tone="stop">Call 911 now for</Txt><Points icon="shield-alert" tone="stop" list={wholeBody.map((x) => signById(x)!.name)} />{first ? null : <Call />}
    <Button kind="quiet" testID="happening" label="This is happening to me" onPress={() => go('get-help', { sign: 'heart' })} /><Txt tone="soft">{"Outside the US, call your local emergency number. Don't drive yourself."}</Txt>
  </Paper>;
}
function Now({ sign, done }: { sign: NonNullable<ReturnType<typeof signById>>; done: boolean }) {
  const { s, go, set } = useForm(), list = useAllSigns(), first = useCallFirst(), all = sign.waits === 'all', held = s.profile.onHold && (done || all), now = sign.urgency === 'now' || sign.urgency === 'help', call = now ? <Call /> : null;
  return <Paper testID="help-now" back><Txt role="display" accessibilityRole="header" tone={now ? 'stop' : 'ink'}>{urgencyTitle[sign.urgency]}</Txt>{first ? call : null}<Steps tone="stop" list={sign.steps} />{first ? null : call}
    {all ? held ? <Aside title="Your workouts are put away">{"They stay that way until you tell us you've been seen, even if you feel better. Everything you logged is saved."}</Aside> : <Part title="Is this you, now?"><Txt>{"We'll save what you logged and put your workouts away until you've been seen."}</Txt><Button kind="stop" testID="put-away" label="Yes, put my workouts away" onPress={() => set((f) => putAway(f, { from: 'sign', items: [sign.id] }, Date.now()))} /></Part> : sign.id === 'fever' ? null : <Links><Link icon="person-standing" testID="help-where" label="Show us where, and we leave it alone" onPress={() => go('sore')} /></Links>}
    <Links>{held ? <Link testID="to-hold" label="What to ask, and what is still open" onPress={() => go('safety')} /> : <Link testID="all-signs" label="See all the signs" onPress={list} />}</Links></Paper>;
}
const useStyles = makeStyles(({ c }) => ({ row: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, grow: { flex: 1, minWidth: 0 }, asked: { gap: space.s8 }, note: { backgroundColor: c.stage, borderRadius: round.card, padding: space.s20, gap: space.s16 }, call: { minHeight: size.button, borderRadius: size.button, backgroundColor: c.stop, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s20 } }));
