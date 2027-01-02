// Movement goals: everyday things someone wants to do more easily. Every check is a mark that stands low, in the middle or high, and only they move it.
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { movementById, movements, searchMovements } from '../../movements/data/movements';
import { ClipPic } from '../../whole/areas/learn/Clip';
import { addFelt, answerOf, canOffer, canTry, checkedIn, dropGoal, dueGoals, everything, feelName, feels, feltOf, keptOf, nextCheckIn, partsOf, pickGoal, placeName, places, putAt, soreNow, thingOf, upToThem, useLearn, worrying, type Answer, type Feel, type Felt, type Kept, type Place, type Thing } from '../../whole/areas/learn/data';
import { suitable, type Answer as Said } from '../../whole/core/care';
import { addDays, longDay, sayDay, shortDate, TODAY } from '../../whole/core/dates';
import { nameOf, nextWorkout, pause, resume } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, IconButton, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { wash } from '../shared/tokens';
import { useGlance, useOpen } from './glance';
import { Film } from './Film';
import { Aside, Main, Next, Opens, Picks, Title, Type } from './more';
import { Act, Band, Big, Flat, Link, Part, Unfold, Words } from './parts';
import { sizes } from './tokens';

const low = (words: string) => `${words[0].toLowerCase()}${words.slice(1)}`, levels = [...places].reverse();
/** Where it was at each check, oldest first: the filled dot stands low, in the middle or high. */
export function Rises({ id, k, now }: { id: string; k: Kept; now?: Place }) {
  const styles = useStyles(), list = [...feltOf(k, id)].reverse().flatMap((x) => x.place ?? []).slice(-4), here = now ?? k.where[id], all = list.length ? (here && here !== list.at(-1) ? [...list, here] : list) : here ? [here] : [];
  return <View accessible accessibilityLabel={all.map(placeName).join(', then ')} style={styles.rises}>{all.map((x, i) => <View key={i} style={styles.rise}>{levels.map((y) => <View key={y.id} style={[styles.level, y.id === x && (i === all.length - 1 ? styles.levelNow : styles.levelWas)]} />)}</View>)}</View>;
}
const Helps = ({ said }: { said: Said }) => (said.is === 'help' ? <Aside tone="plain">{said.help}</Aside> : said.is === 'rather' ? <Aside tone="plain" icon="info">{`${said.why}. This one is up to you.`}</Aside> : null);
const tell = (k: Kept, t: Thing) => { const last = feltOf(k, t.id)[0], at = placeName(k.where[t.id] ?? 'effort'); return last?.feel ? `${at}. ${last.feel === 'same' ? 'About the same' : feelName(last.feel)}, ${shortDate(last.date)}` : at; };
const sayDue = (due: string) => (due <= TODAY ? 'today' : due === addDays(TODAY, 1) ? 'tomorrow' : `${longDay(due)}, ${shortDate(due)}`);

/* ---------------- the page ---------------- */

const rhythm = [{ id: '14', label: 'Every 2 weeks' }, { id: '28', label: 'Every month' }, { id: '0', label: 'Off' }] as const;
export function Goals({ p }: { p: Params }) {
  const { s } = useForm(), open = useOpen(), [k, keep] = useLearn(), [row, setRow] = useState<string | null>(p.id ?? null), [own, setOwn] = useState(p.own === '1'), [later, setLater] = useState(p.later === '1');
  const goals = k.goals.flatMap((id) => thingOf(k, id) ?? []), due = nextCheckIn(s, k), all = everything(k).filter((t) => !k.goals.includes(t.id)), won = k.reached.flatMap((r) => { const t = thingOf(k, r.id); return t ? [{ t, date: r.date }] : []; }), rest = all.filter((t) => !k.reached.some((r) => r.id === t.id) && k.where[t.id] && (canOffer(s, t) || t.id === p.id)), theirs = all.filter((t) => upToThem(s, t) && !rest.includes(t)), one = (t: Thing, sub?: string) => <GoalRow key={t.id} t={t} sub={sub} land={p.id === t.id} open={row === t.id} onOpen={() => setRow(row === t.id ? null : t.id)} />;
  const sorted = Object.keys(k.where).length > 0, nobody = !sorted && !own;
  return <Flat testID="goals"><Main gap="wide"><Title sub={nobody ? 'Everyday things, like getting out of a low chair. Say how each one is now, and pick what you’d like to get easier.' : undefined}>Goals</Title>
    {s.profile.onHold ? <Aside>Check with a doctor first. Your goals wait here.</Aside> : null}
    {nobody ? <Button testID="goals-start" label="Start" disabled={s.profile.onHold} onPress={() => open('sort-goals')} /> : <>
      {goals.length ? <View>{goals.map((t) => one(t))}</View> : <Txt tone="soft">Nothing picked. Choose one from below.</Txt>}
      {goals.length && !s.profile.onHold ? <Part testID="checks" title="Check-ins"><Txt tone="soft">{due ? `Next one: ${sayDue(due)}. Try the movement, then say how it feels. About a minute.` : k.every ? 'Your goals are waiting, so there is nothing to check. Nothing counts as missed.' : 'Off. You can still check in from a goal.'}</Txt>
        <Words label="How often" testID="every" options={rhythm} value={`${k.every}` as '14'} onChange={(x) => keep({ every: Number(x), notBefore: undefined })} />
        {due ? <><Button testID="check-in-go" kind={due <= TODAY ? 'main' : 'quiet'} label={due <= TODAY ? 'Check in' : 'Check in now'} onPress={() => open('check-in')} /><Link testID="check-in-later" label={later ? 'Leave it there' : 'Move it'} onPress={() => setLater(!later)} /><Unfold open={later}><Later onDone={() => setLater(false)} /></Unfold></> : null}</Part> : null}
      {won.length ? <Part title="You can do these now">{won.map(({ t, date }) => one(t, `Easy since ${shortDate(date)}`))}</Part> : null}
    </>}
  </Main>
  {nobody ? null : <Band>
    {(['effort', 'not', 'easy'] as const).map((id) => { const list = rest.filter((t) => k.where[t.id] === id); return list.length ? <Part key={id} title={placeName(id)}><View>{list.map((t) => one(t, ''))}</View></Part> : null; })}
    {theirs.length && !s.profile.onHold ? <Part title="Only if you want to"><View>{theirs.map((t) => one(t, answerOf(s, t).why))}</View></Part> : null}
    <View><Opens testID="goal-own" land={p.own === '1'} big title="Add your own" open={own} onPress={() => setOwn(!own)}><Own onDone={() => setOwn(false)} /></Opens><Opens testID="sort-again" title="Go through the whole list" sub="Say again how each one is" onPress={() => open('sort-goals')} /></View>
  </Band>}</Flat>;
}
function Later({ onDone }: { onDone: () => void }) {
  const { s } = useForm(), [, keep] = useLearn(), next = nextWorkout(s), days = [...(next ? [{ id: next.date, label: 'Before my next workout' }] : []), { id: addDays(TODAY, 7), label: 'In a week' }, { id: addDays(TODAY, 14), label: 'In two weeks' }];
  return <Words label="Move the check-in" testID="later" options={days} value={null} onChange={(date) => { onDone(); keep({ notBefore: date }, `Check-in moved to ${sayDue(date)}.`); }} />;
}
function GoalRow({ t, open, onOpen, land, sub }: { t: Thing; open: boolean; onOpen: () => void; land: boolean; sub?: string }) {
  const { s } = useForm(), go = useOpen(), styles = useStyles(), { narrow } = useLook(), [k, keep] = useLearn(), now = k.where[t.id], on = k.goals.includes(t.id), log = feltOf(k, t.id), can = canTry(s, t), said = answerOf(s, t), began = k.began[t.id];
  const move = (x: Place) => { if (x !== now) keep(putAt(k, t.id, x), x === 'easy' && on ? `${t.name}: you can do this now.` : `Moved to ${low(placeName(x))}.`); };
  return <Opens testID={`goal-${t.id}`} land={land} big={on} title={t.name} sub={!can && on ? 'Waiting for now' : sub ?? tell(k, t)} left={narrow ? undefined : <Pic id={t.move} box={on ? sizes.pic : sizes.picSmall} plain />} end={<Rises id={t.id} k={k} />} open={open} onPress={onOpen}>
    {can ? <Helps said={said} /> : <Aside>{s.profile.onHold ? 'Check with a doctor first. This waits for you.' : `${said.why}. ${on ? 'Your goal keeps its place, and nothing counts as missed.' : 'It can wait.'}`}</Aside>}
    <View><Txt role="bodyStrong">How is it for you now?</Txt><Words label="How it is now" testID="place" options={places} value={now ?? null} onChange={move} />{on && began ? <Txt role="meta" tone="soft">{`Your goal since ${shortDate(began.date)}. It was ${low(placeName(began.place))} then.`}</Txt> : null}</View>
    {!can ? null : on ? <Button testID="goal-check" label="Check in on this" onPress={() => go('check-in', { id: t.id })} /> : now === 'easy' ? null : <Button kind="quiet" testID="goal-pick" label="Work toward this" onPress={() => keep(pickGoal(k, t.id), `${t.name} is a goal now.`)} />}
    {log.length ? <View>{log.map((x) => <View key={x.id} style={styles.entry}><View style={styles.grow}><Txt role="meta" tone="soft">{sayDay(x.date)}</Txt><Txt role="bodyStrong">{x.feel ? feelName(x.feel) : x.place ? placeName(x.place) : 'Noted'}</Txt>{x.words ? <Txt>{x.words}</Txt> : null}</View>{x.clip ? <ClipPic felt={x} move={t.move} /> : null}<IconButton bare icon="trash-2" tone="soft" label={`Delete the note from ${sayDay(x.date)}`} onPress={() => keep({ felt: k.felt.filter((y) => y !== x) }, 'Note deleted.')} /></View>)}</View> : null}
    <View><Txt role="bodyStrong">What builds it</Txt>{[...new Set([t.move, ...t.helps])].filter((id) => suitable(s).some((m) => m.id === id)).slice(0, 3).map((id) => <Opens key={id} testID={`helps-${id}`} title={nameOf(id)} left={<Pic id={id} box={sizes.picSmall} plain />} onPress={() => go('movement', { id })} />)}</View>
    {on ? <Link testID="goal-drop" label="Take it off my goals" onPress={() => keep(dropGoal(k, t.id), `${t.name} is off your goals.`)} /> : null}
  </Opens>;
}
/** A goal in someone's own words, tied to the movement most like it. */
function Own({ onDone }: { onDone: () => void }) {
  const { s } = useForm(), go = useOpen(), [k, keep] = useLearn(), [words, setWords] = useState(''), [place, setPlace] = useState<Place>('effort'), [like, setLike] = useState<string | null>(null), worry = worrying(words), name = words.trim(), ready = name.length > 3;
  const fine = new Set(suitable(s).map((m) => m.id)), near = [...new Set([...name.toLowerCase().split(/\s+/).filter((x) => x.length > 3).flatMap((x) => searchMovements(movements, { query: x }).map((m) => m.id)), 'sit-to-stand', 'hip-hinge', 'step-up', 'wall-push-up', ...fine])].filter((id) => fine.has(id)).slice(0, 4), move = like && near.includes(like) ? like : near[0];
  const add = () => { const id = `own-${k.own.length + 1}`, next: Kept = { ...k, own: [...k.own, { id, name: name[0].toUpperCase() + name.slice(1), move, helps: [], ask: 'Try it gently, or think of the last time you did it.', own: true }], where: { ...k.where, [id]: place } }; setWords(''); onDone(); keep({ ...next, ...(place === 'easy' ? null : pickGoal(next, id)) }, 'Added to your goals.'); };
  return <><Type testID="own-words" label="Lift my grandson" value={words} onChange={setWords} sample="Lift my grandson out of his crib" />
    {worry ? <><Aside>Ask a doctor or physical therapist before you train for this. Form can’t tell what is behind it.</Aside><Link label="When to get help" onPress={() => go('get-help')} /></> : ready ? <><View><Txt role="bodyStrong">How is it for you now?</Txt><Words label="How it is now" testID="own-place" options={places} value={place} onChange={setPlace} /></View>
      {move ? <View><Txt role="bodyStrong">Which movement is most like it?</Txt><Picks label="Most like it" testID="like" options={near.map((id) => ({ id, title: nameOf(id), left: <Pic id={id} box={sizes.picSmall} plain /> }))} value={move} onChange={setLike} /></View> : <Aside>{s.profile.onHold ? 'Check with a doctor first. Then come back and add it.' : 'Every movement like this is hard or sore for you right now.'}</Aside>}
      <Button testID="own-add" label="Add it" disabled={!move} onPress={add} /></> : <Txt tone="soft">Something from your own day, in your own words.</Txt>}</>;
}

/* ---------------- the whole list at once ---------------- */

/** Every everyday thing on one page, each with its three answers beside it. Nothing has to be answered. */
export function SortGoals() {
  const { s, back } = useForm(), { floor } = useGlance(), open = useOpen(), styles = useStyles(), [k, keep] = useLearn(), [list] = useState(() => everything(k).filter((t) => canOffer(s, t) || (k.goals.includes(t.id) && canTry(s, t)))), left = everything(k).length - list.length, n = k.goals.filter((id) => list.some((t) => t.id === id)).length;
  const say = (t: Thing, x: Place) => keep({ where: { ...k.where, [t.id]: x }, ...(x === 'easy' ? dropGoal(k, t.id) : null) });
  return <Flat testID="sort-goals" floor={floor} foot={<Next testID="sort-done" label={n ? `Done, ${n} ${n === 1 ? 'goal' : 'goals'}` : 'Done'} onPress={back} />}><Main gap="wide"><Title sub="Skip what you don’t do. Then pick a few you’d like to get easier.">How are these for you?</Title>
    {list.map((t) => { const now = k.where[t.id], on = k.goals.includes(t.id); return <View key={t.id} style={styles.sort}><Pic id={t.move} box={sizes.pic} plain playing={!!now} /><View style={styles.grow}><Big as={sizes.name}>{t.name}</Big><Words label={t.name} testID={`sort-${t.id}`} options={places} value={now ?? null} onChange={(x) => say(t, x)} />{now && now !== 'easy' ? <View style={styles.left}><Act testID={`wish-${t.id}`} icon={on ? 'check' : 'plus'} label={on ? 'A goal now' : 'Work toward this'} on={on} onPress={() => keep(on ? dropGoal(k, t.id) : pickGoal(k, t.id))} /></View> : null}</View></View>; })}
    {list.length ? null : <Aside>{s.profile.onHold ? 'Check with a doctor first. Then come back to this.' : 'Everything here is hard or sore for you right now. It can wait.'}</Aside>}
    {left ? <Txt role="meta" tone="soft">{`${left} left out because of what is hard or sore for you.`}</Txt> : null}
    <Link testID="sort-own" label="Add your own" onPress={() => { back(); open('own-goal'); }} />
  </Main></Flat>;
}

/* ---------------- a check-in ---------------- */

type Told = { feel?: Feel; place?: Place; words: string; clip?: number };
const heard: Record<Feel, string> = { easier: 'I did it slowly and did not need my hands.', same: 'Much like last time.', harder: 'I slept badly and felt stiff.' };
/** One question, all of it in view: what it was last time, and what it is now. */
function Ask({ id, title, hint, said, move, was, place, value, onValue, onFilm }: { id: string; title?: string; hint?: string; said?: Said; move: string; was?: Felt; /** Where a goal stood. Missing for a movement. */ place?: Place; value: Told; onValue: (x: Told) => void; onFilm: () => void }) {
  const styles = useStyles(), open = useOpen(), { narrow } = useLook(), [noting, setNoting] = useState(false);
  return <View testID={`ask-${id}`} style={styles.ask}>{title ? <View style={styles.sort}><Pic id={move} box={narrow ? sizes.picSmall : sizes.mini} plain /><View style={styles.grow}><Big as={sizes.name}>{title}</Big><Txt tone="soft">{hint}</Txt></View></View> : null}
    {said ? <Helps said={said} /> : null}
    {was ? <Txt role="meta" tone="soft">{`Last time, ${shortDate(was.date)}: ${[was.feel && low(feelName(was.feel)), was.place && low(placeName(was.place))].filter(Boolean).join(', ') || 'noted'}${was.words ? `. “${was.words}”` : ''}`}</Txt> : null}
    {was ? <View><Txt role="bodyStrong">How does it feel next to last time?</Txt><Words label="How it feels" testID={`feel-${id}`} options={feels} value={value.feel ?? null} onChange={(feel) => onValue({ ...value, feel })} /></View> : null}
    {place ? <View><Txt role="bodyStrong">{was ? 'Where is it now?' : 'How is this for you now?'}</Txt><Words label="Where it is now" testID={`at-${id}`} options={places} value={value.place ?? null} onChange={(x) => onValue({ ...value, place: x })} /></View> : null}
    {noting ? <Type testID={`note-${id}`} label="In your own words" value={value.words} onChange={(words) => onValue({ ...value, words })} sample={heard[value.feel ?? 'easier']} /> : null}
    {worrying(value.words) ? <><Aside>Pain is worth a closer look. Leave this one alone until you know more.</Aside><Link label="When to get help" onPress={() => open('get-help')} /></> : null}
    <View style={styles.acts}>{noting ? null : <Act testID={`add-note-${id}`} icon="square-pen" label="Add a note" onPress={() => setNoting(true)} />}{value.clip ? <Act testID={`drop-clip-${id}`} icon="x" label={`Clip, ${value.clip} sec`} spoken="Delete the clip" onPress={() => onValue({ ...value, clip: undefined })} /> : <Act testID={`clip-${id}`} icon="camera" label="Add a clip" onPress={onFilm} />}</View></View>;
}
const answered = (was: Felt | undefined, place: boolean, x: Told) => (was ? !!x.feel : place ? !!x.place : !!(x.words.trim() || x.clip));
/** The goals whose turn it is, all on one page. During a workout it keeps to the parts trained today, and the clock waits. */
export function CheckIn({ p }: { p: Params }) {
  const { s, set, back } = useForm(), open = useOpen(), { floor } = useGlance(), styles = useStyles(), [k, keep] = useLearn(), during = p.from === 'workout', moves = s.live?.moves ?? s.workouts.find((w) => w.date === TODAY)?.moves ?? [];
  const [list] = useState<{ t: Thing; was?: Felt }[]>(() => { const x = keptOf(s), due = dueGoals(s, during ? partsOf(moves) : undefined), ids = p.id ? [p.id] : due.length ? due.map((t) => t.id) : during || s.profile.onHold ? [] : x.goals; return ids.flatMap((id) => { const t = thingOf(x, id); return t && canTry(s, t) ? [{ t, was: feltOf(x, id)[0] }] : []; }); });
  const [said, setSaid] = useState<Record<string, Told>>(() => Object.fromEntries(list.map(({ t, was }) => [t.id, { words: '', place: was ? k.where[t.id] ?? 'effort' : undefined }]))), [film, setFilm] = useState<string | null>(null), [done, setDone] = useState(false), held = useRef(false), full = list.filter(({ t, was }) => answered(was, true, said[t.id]));
  useEffect(() => { if (during && s.live && s.live.pausedAt === null) { held.current = true; set((f) => pause(f, Date.now())); } return () => { if (held.current) set((f) => resume(f, Date.now())); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (film) return <Film testID="clip-step" move={thingOf(k, film)!.move} onBack={() => setFilm(null)} onKeep={(clip) => { setSaid({ ...said, [film]: { ...said[film], clip } }); setFilm(null); }} />;
  if (!list.length) return <Flat testID="check-in"><Main><Title sub={s.profile.onHold ? 'Check with a doctor first. Your goals wait here.' : soreNow(s) ? `${soreNow(s)}: sore right now. Your goals wait, and keep their place.` : 'What is hard for you to do is left out.'}>{s.profile.onHold ? 'On hold for now' : 'Nothing to check today'}</Title><Button kind="quiet" label="See your goals" onPress={() => open('goals')} /></Main></Flat>;
  const save = () => { let next = k; for (const { t } of full) next = checkedIn(next, t.id, said[t.id] as Answer); keep(next); setDone(true); }, won = full.filter(({ t }) => said[t.id].place === 'easy'), due = nextCheckIn(s, k);
  if (done) return <Flat testID="check-in" floor={floor} foot={<Next testID="check-in-done" label={during && s.live ? 'Back to the workout' : 'Done'} onPress={back} />}><Main gap="wide"><Title>{won.length ? 'You can do this now' : 'Thanks. It’s noted.'}</Title>
    {full.map(({ t }) => <View key={t.id} style={styles.sort}><Pic id={t.move} box={sizes.pic} plain /><View style={styles.grow}><Big as={sizes.name}>{t.name}</Big><Txt tone="soft">{said[t.id].place === 'easy' ? 'Checked off. Pick something new when you feel like it.' : [said[t.id].feel && feelName(said[t.id].feel!), said[t.id].place && placeName(said[t.id].place!)].filter(Boolean).join('. ')}</Txt></View><Rises id={t.id} k={k} /></View>)}
    {full.some(({ t }) => said[t.id].feel === 'harder') ? <Txt>Some days feel harder. Sleep, stress and a busy week all do that. Your plan stays as it is.</Txt> : null}
    {due && !s.live ? <Txt tone="soft">{`Next check-in: ${due <= TODAY ? 'when you like' : sayDue(due)}.`}</Txt> : null}</Main></Flat>;
  return <Flat testID="check-in" floor={floor} foot={<Next testID="ask-next" label={full.length ? 'Save' : 'Answer one first'} disabled={!full.length} onPress={save} />}><Main gap="wide"><Title sub="No answer is a bad one. Leave any of them blank.">How is it now?</Title>
    {list.map(({ t, was }) => <Ask key={t.id} id={t.id} title={t.name} hint={answerOf(s, t).is === 'rather' ? 'Think of the last time you did it. No need to try it now.' : t.ask} said={answerOf(s, t)} move={t.move} was={was} place={k.where[t.id] ?? 'effort'} value={said[t.id]} onValue={(x) => setSaid({ ...said, [t.id]: x })} onFilm={() => setFilm(t.id)} />)}
    <Opens testID="ask-hurts" title="Something hurts" sub="Stop there, and show us where" onPress={() => open('sore')} /></Main></Flat>;
}
/** After a movement: how it felt this time. */
export function FeltPage({ p }: { p: Params }) {
  const { s, back, say } = useForm(), open = useOpen(), { floor } = useGlance(), [k, keep] = useLearn(), m = movementById[p.id], [value, setValue] = useState<Told>({ words: '' }), [film, setFilm] = useState(false), log = feltOf(k, p.id);
  if (!m) return <Flat testID="felt"><Main><Title>This movement isn’t here</Title></Main></Flat>;
  const day = s.live?.moves.some((x) => x.id === p.id) ? TODAY : p.date ?? s.sessions.find((x) => x.moves.some((y) => y.id === p.id))?.date ?? TODAY, was = log[0]?.date === day ? log[1] : log[0];
  if (film) return <Film testID="clip-step" move={m.id} onBack={() => setFilm(false)} onKeep={(clip) => { setValue({ ...value, clip }); setFilm(false); }} />;
  const save = () => { const [now, ...rest] = addFelt(k, m.id, value as Answer).felt!; keep({ felt: [{ ...now, date: day }, ...rest.filter((x) => !(x.of === m.id && x.date === day))] }); back(); say('Saved with that day’s sets.'); };
  return <Flat testID="felt" floor={floor} foot={<Next testID="ask-next" label="Save" disabled={!answered(was, false, value)} onPress={save} />}><Main><Title>How did it feel?</Title><Ask id={m.id} title={m.name} hint={sayDay(day)} move={m.id} was={was} value={value} onValue={setValue} onFilm={() => setFilm(true)} /><Opens testID="ask-hurts" title="Something hurts" sub="Stop there, and show us where" onPress={() => { back(); open('sore'); }} /></Main></Flat>;
}

/** Goals as Numbers shows them: how each one stands, and a check-in when one is due. */
export function GoalsPart() {
  const { s } = useForm(), open = useOpen(), [k] = useLearn(), goals = k.goals.flatMap((id) => thingOf(k, id) ?? []), due = dueGoals(s);
  return <Part testID="goals-part" title="Goals" end={<Link testID="goals-open" label={goals.length ? 'Open' : 'Choose'} spoken="Open your goals" onPress={() => open(goals.length || Object.keys(k.where).length ? 'goals' : 'sort-goals')} />}>{goals.length ? <View>{goals.slice(0, 4).map((t) => <Opens key={t.id} testID={`part-${t.id}`} title={t.name} sub={canTry(s, t) ? tell(k, t) : 'Waiting for now'} end={<Rises id={t.id} k={k} />} onPress={() => open('goal', { id: t.id })} />)}</View> : <Txt tone="soft">What would you like to do more easily? Getting up from a low chair, or carrying groceries upstairs?</Txt>}
    {due.length ? <Button testID="part-check-in" kind="quiet" label={`Time to check in, about ${due.length > 2 ? 'two minutes' : 'a minute'}`} onPress={() => open('check-in')} /> : null}</Part>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0, gap: space.s4 }, left: { alignSelf: 'flex-start' }, acts: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 }, ask: { gap: space.s12 }, sort: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s12 }, entry: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.target, paddingVertical: space.s8 },
  rises: { flexDirection: 'row', gap: space.s4 }, rise: { gap: sizes.markGap }, level: { ...sizes.levelDot, backgroundColor: c.quietDown }, levelWas: { backgroundColor: wash.glow }, levelNow: { backgroundColor: c.action },
}));
