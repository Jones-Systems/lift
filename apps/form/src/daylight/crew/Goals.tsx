// Everyday things someone wants to do more easily. Each one is a short line from not now to easy, with their face where they are and a ring where they began.
// Only they can say one has moved.
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { movementById, movements, searchMovements } from '../../movements/data/movements';
import { helpFor, suitable } from '../../whole/core/care';
import { addDays, longDay, sayDay, shortDate, TODAY } from '../../whole/core/dates';
import { nameOf, nextWorkout, pause, resume, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { useCamera } from '../../whole/areas/learn/Clip';
import { addFelt, answerOf, canOffer, canTry, checkedIn, dropGoal, dueGoals, everything, feelName, feels, feltOf, keptOf, nextCheckIn, partsOf, pickGoal, placeName, places, putAt, soreNow, thingOf, upToThem, useLearn, worrying, type Answer, type Feel, type Felt, type Kept, type Place, type Thing } from '../../whole/areas/learn/data';
import { Arrive, Button, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Person, Pic } from '../../whole/person';
import { Face } from './Faces';
import { Below, Line, Link, Links, Paper, Part, Words } from './parts';
import { Aside, Full, Pick, Picks, Stops, Top } from './pieces';
import { Write } from './Say';
import { box, face, part, wash } from './tokens';
import { logDay } from './people';

const plain = (t?: string | null) => t?.replace(/’/g, "'") ?? undefined;
const means: Record<Place, string> = { easy: 'I hardly think about it', effort: 'I can, but it takes some work', not: "I avoid it, or can't yet" };
/** Where someone is on the way, and where they began. */
export function Way({ now, was }: { now: Place; was?: Place }) {
  const styles = useStyles(), at = places.findIndex((x) => x.id === now), from = was ? places.findIndex((x) => x.id === was) : at;
  return <View accessible accessibilityLabel={`${placeName(now)}${from !== at ? `, was ${placeName(was!).toLowerCase()}` : ''}`} style={styles.way}>{places.map((x, i) => <View key={x.id} style={[styles.wayPart, i === 2 && styles.wayEnd]}><View style={styles.waySpot}>{i === at ? <Face me of={face.lane} /> : <View style={[styles.wayDot, i === from && styles.wayWas]} />}</View>{i < 2 ? <View style={[styles.wayLine, i >= from && i < at && styles.wayDone]} /> : null}</View>)}</View>;
}
const tell = (k: Kept, t: Thing) => { const last = feltOf(k, t.id)[0], at = placeName(k.where[t.id] ?? 'effort'); return last?.feel ? `${at}. ${last.feel === 'same' ? 'The same' : feelName(last.feel)} on ${shortDate(last.date)}` : at; };
function GoalLine({ t }: { t: Thing }) {
  const { s, go } = useForm(), styles = useStyles(), { roomy } = useLook(), [k] = useLearn(), { is, why } = answerOf(s, t), line = is === 'never' ? `Waiting for now. ${plain(why)}` : tell(k, t);
  return <Tap testID={`goal-${t.id}`} label={`${t.name}, ${line}`} onPress={() => go('goal', { id: t.id })} style={styles.goal}>{roomy ? null : <Pic id={t.move} box={box.pic} plain />}<View style={styles.grow}><Txt role="bodyStrong">{t.name}</Txt><Way now={k.where[t.id] ?? 'effort'} was={k.began[t.id]?.place} /><Txt role="meta" tone="soft">{line}</Txt></View></Tap>;
}
const sayDue = (due: string) => (due <= TODAY ? 'today' : due === addDays(TODAY, 1) ? 'tomorrow' : sayDay(due)), goalsOf = (k: Kept) => k.goals.flatMap((id) => thingOf(k, id) ?? []);

/** Goals as Progress shows them. */
export function GoalsPart() {
  const { s, go } = useForm(), [k] = useLearn(), goals = goalsOf(k), due = dueGoals(s), sorted = Object.keys(k.where).length > 0;
  return <Part title="Easier in everyday life" testID="goals-part">{goals.length ? <>{due.length ? <Aside kind="calm" title="Time for a check-in"><Txt>{`See how ${due.length > 1 ? 'these feel' : 'this feels'} now. About ${due.length > 2 ? 'two minutes' : 'a minute'}.`}</Txt><Links><Link testID="check-in-go" label="Check in" onPress={() => go('check-in')} /><Link testID="check-in-later" tone="soft" label="Later" onPress={() => go('check-in-later')} /></Links></Aside> : null}<View>{goals.slice(0, 3).map((t) => <GoalLine key={t.id} t={t} />)}</View><Links><Link testID="goals-open" label="See and change goals" onPress={() => go('goals')} /></Links></>
    : <><Txt>{sorted ? 'Nothing picked right now.' : 'Getting up from a low chair, or carrying groceries upstairs. What would you like to get easier?'}</Txt><Links><Link testID="goals-start" label="Choose goals" onPress={() => go(sorted ? 'goals' : 'sort-goals')} /></Links></>}</Part>;
}
const rhythm = [{ id: '14', label: 'Every 2 weeks' }, { id: '28', label: 'Every month' }, { id: '0', label: 'Off' }] as const;
export function Goals() {
  const { s, go } = useForm(), [k, keep] = useLearn(), goals = goalsOf(k), due = nextCheckIn(s, k), open = everything(k).filter((t) => !k.goals.includes(t.id) && !k.reached.some((r) => r.id === t.id)), rest = open.filter((t) => k.where[t.id] && k.where[t.id] !== 'easy' && canOffer(s, t)), theirs = open.filter((t) => upToThem(s, t));
  if (!Object.keys(k.where).length) return <Paper testID="goals" back footer={<Button testID="goals-start" label="Start" onPress={() => go('sort-goals')} />}><Top title="Easier in everyday life" sub="Say how a few everyday things feel, then pick the ones you would like to get easier." /><Links><Link icon="plus" testID="goal-own" label="Add your own" onPress={() => go('own-goal')} /></Links></Paper>;
  return <Paper testID="goals" back footer={goals.length && due && due <= TODAY && !s.profile.onHold ? <Button testID="check-in-go" label="Check in" onPress={() => go('check-in')} /> : undefined} under={<>
    {k.reached.length ? <Part title="You can do these now"><View>{k.reached.flatMap((r, i) => { const t = thingOf(k, r.id); return t ? [<Line key={r.id} last={i === k.reached.length - 1} testID={`reached-${r.id}`} left={<Icon name="circle-check" tone="action" />} title={t.name} sub={`Easy since ${shortDate(r.date)}`} onPress={() => go('goal', { id: t.id })} />] : []; })}</View></Part> : null}
    {rest.length ? <Part title="You could also pick"><View>{rest.map((t, i) => <Line key={t.id} last={i === rest.length - 1} testID={`sorted-${t.id}`} title={t.name} sub={placeName(k.where[t.id])} onPress={() => go('goal', { id: t.id })} right={<IconButton icon="plus" testID={`pick-${t.id}`} label={`Work toward: ${t.name}`} onPress={() => keep(pickGoal(k, t.id), `${t.name} is a goal now.`)} />} />)}</View></Part> : null}
    {theirs.length && !s.profile.onHold ? <Part title="Only if you want to"><View>{theirs.map((t, i) => <Line key={t.id} last={i === theirs.length - 1} testID={`theirs-${t.id}`} title={t.name} sub={plain(answerOf(s, t).why)} onPress={() => go('goal', { id: t.id })} />)}</View></Part> : null}
    <Links><Link icon="plus" testID="goal-own" label="Add your own" onPress={() => go('own-goal')} /><Link icon="refresh-cw" testID="sort-again" label="Say how things feel again" onPress={() => go('sort-goals')} /></Links></>}>
    <Top title="Easier in everyday life" />{s.profile.onHold ? <Aside title="On hold for now">Check with a doctor first. Your goals wait here.</Aside> : null}
    {goals.length ? <View>{goals.map((t) => <GoalLine key={t.id} t={t} />)}</View> : <Txt tone="soft">Nothing picked. Choose one below.</Txt>}
    {goals.length && !s.profile.onHold ? <Part title="Check-ins"><Words label="How often" testID="every" options={rhythm} value={`${k.every}` as '14'} onChange={(x) => keep({ every: Number(x), notBefore: undefined })} /><Txt tone="soft">{due ? `Next one: ${sayDue(due)}.` : k.every ? 'Your goals are waiting, so there is nothing to check.' : 'You can still check in from a goal.'}</Txt>{due ? <Links>{due > TODAY ? <Link testID="check-in-go" label="Do it now" onPress={() => go('check-in')} /> : null}<Link testID="check-in-later" label="Another day" onPress={() => go('check-in-later')} /></Links> : null}</Part> : null}
  </Paper>;
}
export function Goal({ p }: { p: Params }) {
  const { s, go, back } = useForm(), styles = useStyles(), { roomy } = useLook(), [k, keep] = useLearn(), t = thingOf(k, p.id); if (!t) return <Paper testID="goal" back><Top title="This one isn't on your list" /></Paper>;
  const now = k.where[t.id] ?? 'effort', on = k.goals.includes(t.id), won = k.reached.find((r) => r.id === t.id), log = feltOf(k, t.id), can = canTry(s, t), said = answerOf(s, t), began = k.began[t.id], beside = plain(said.is === 'help' ? said.help : said.is === 'rather' ? `${said.why}. This one is up to you.` : undefined);
  const move = (x: Place) => { if (x !== now) keep(putAt(k, t.id, x), x === 'easy' && on ? `${t.name}: you can do this now.` : `Moved to ${placeName(x).toLowerCase()}.`); };
  const builds = [...new Set([t.move, ...t.helps])].filter((id) => suitable(s).some((m) => m.id === id)).slice(0, 3);
  return <Paper testID="goal" back footer={can ? on ? <Button testID="goal-check" label="Check in on this" onPress={() => go('check-in', { id: t.id })} /> : won || now === 'easy' ? undefined : <Button testID="goal-pick" label="Work toward this" onPress={() => keep(pickGoal(k, t.id), `${t.name} is a goal now.`)} /> : undefined} under={<>
    {log.length ? <Part title="How it has felt"><View>{log.map((x, i) => <Line key={x.id} last={i === log.length - 1} title={x.feel ? feelName(x.feel) : x.place ? placeName(x.place) : 'Noted'} sub={[logDay(x.date), x.words].filter(Boolean).join('. ')} right={<View style={styles.row}>{x.clip ? <Tap testID={`clip-${x.id}`} label={`Your clip, ${logDay(x.date)}, ${x.clip} seconds`} onPress={() => go('clip', { id: x.id })} style={styles.clip}><Icon name="play" tone="action" /></Tap> : null}<IconButton bare icon="trash-2" tone="soft" label={`Delete the note from ${logDay(x.date)}`} onPress={() => keep({ felt: k.felt.filter((y) => y !== x) }, 'Note deleted.')} /></View>} />)}</View></Part> : null}
    {builds.length ? <Part title="What builds it"><View>{builds.map((id, i) => <Line key={id} last={i === builds.length - 1} testID={`helps-${id}`} left={<Pic id={id} box={box.pic} plain />} title={nameOf(id)} sub={plain(helpFor(s, id)) ?? movementById[id]?.everyday} onPress={() => go('movement', { id })} />)}</View></Part> : null}
    {on ? <Links><Link icon="x" testID="goal-drop" label="Take it off your goals" onPress={() => { back(); keep(dropGoal(k, t.id), `${t.name} is off your goals.`); }} /></Links> : null}</>}>
    <Top title={t.name} sub={won ? `Easy since ${shortDate(won.date)}` : on && began ? `A goal since ${shortDate(began.date)}. You began at "${placeName(began.place)}".` : undefined} />
    {roomy ? null : <View style={styles.person}><Person id={t.move} /></View>}
    <Part title="How is it for you now?"><Stops label="How it is now" testID="place" options={places.map((x) => ({ ...x, sub: means[x.id] }))} value={now} onChange={move} /></Part>
    {can ? beside ? <Txt role="bodyStrong">{beside}</Txt> : null : <Aside title="Waiting for now">{s.profile.onHold ? 'Check with a doctor first. This waits for you.' : `${plain(said.why)}. ${on ? 'Your goal keeps its place.' : 'It can wait until you feel ready.'}`}</Aside>}
  </Paper>;
}
/** One everyday thing at a time, then pick a few. Leaving early keeps what was said. */
export function SortGoals() {
  const { s, go, back } = useForm(), styles = useStyles(), [k, keep] = useLearn(), [list] = useState(() => everything(k).filter((t) => canOffer(s, t) || (k.goals.includes(t.id) && canTry(s, t)))), [at, setAt] = useState(0), t = list[at], wish = list.filter((x) => k.where[x.id] && k.where[x.id] !== 'easy');
  if (!t) return <Full testID="sort-goals" steps={[list.length]} at={list.length} label="Every one answered" onClose={back} onBack={() => setAt(list.length - 1)} footer={<Button testID="sort-done" label={k.goals.length ? 'Done' : 'Nothing for now'} onPress={back} />}><Top title="Which would you like to get easier?" />
    {wish.length ? <Picks label="Goals">{wish.map((x) => { const on = k.goals.includes(x.id); return <Pick key={x.id} many testID={`wish-${x.id}`} left={<Pic id={x.move} box={box.pic} plain />} title={x.name} sub={placeName(k.where[x.id])} on={on} onPress={() => keep(on ? dropGoal(k, x.id) : pickGoal(k, x.id))} />; })}</Picks> : <Txt>All of these are easy for you. You can add something of your own.</Txt>}{list.length < everything(k).length ? <Txt tone="soft">What is hard or sore for you is left out.</Txt> : null}<Links><Link icon="plus" testID="goal-own" label="Add your own" onPress={() => go('own-goal')} /></Links></Full>;
  const now = k.where[t.id] ?? null, drop = () => { const where = { ...k.where }; delete where[t.id]; keep({ where, ...dropGoal(k, t.id) }); setAt(at + 1); };
  return <Full testID="sort-goals" steps={[list.length]} at={at} label={`${at + 1} of ${list.length}`} onClose={back} onBack={at ? () => setAt(at - 1) : undefined} later={!now} footer={<Button testID="sort-next" label="Next" disabled={!now} onPress={() => setAt(at + 1)} />}>
    <Arrive key={t.id} style={styles.step}><View style={styles.person}><Person id={t.move} /></View><Top title={t.name} sub="How is this for you now?" /><Stops label="How it is now" testID="sort" options={places.map((x) => ({ ...x, sub: means[x.id] }))} value={now} onChange={(x) => keep({ where: { ...k.where, [t.id]: x }, ...(x === 'easy' ? dropGoal(k, t.id) : null) })} /><Links><Link testID="sort-none" tone="soft" label="I don't do this" onPress={drop} /></Links></Arrive></Full>;
}
export function OwnGoal() {
  const { s, go, back } = useForm(), [k, keep] = useLearn(), [name, setName] = useState(''), [place, setPlace] = useState<Place | null>(null), [like, setLike] = useState<string | null>(null), worry = worrying(name), fine = new Set(suitable(s).map((m) => m.id)), near = [...new Set([...name.toLowerCase().split(/\s+/).filter((x) => x.length > 3).flatMap((x) => searchMovements(movements, { query: x }).map((m) => m.id)), 'sit-to-stand', 'hip-hinge', 'step-up', 'wall-push-up', ...fine])].filter((id) => fine.has(id)).slice(0, 4);
  const add = () => { if (!place || !like) return; const id = `own-${k.own.length + 1}`, next: Kept = { ...k, own: [...k.own, { id, name: name[0].toUpperCase() + name.slice(1), move: like, helps: [], ask: 'Try it gently, or think of the last time you did it.', own: true }], where: { ...k.where, [id]: place } }; back(); keep({ ...next, ...(place === 'easy' ? null : pickGoal(next, id)) }, 'Added to your goals.'); };
  return <Below testID="own-goal" footer={worry ? <Button kind="quiet" label="When to get help" onPress={() => go('get-help')} /> : name ? <Button testID="own-add" label="Add it" disabled={!place || !like} onPress={add} /> : undefined}>
    {name ? <><Txt role="sectionTitle">{name}</Txt><Links><Link icon="pencil" testID="own-again" label="Change it" onPress={() => setName('')} /></Links></> : <Write label="What would you like to do more easily?" hint="Lift my grandson" send="Next" sample="Lift my grandson out of his crib" testID="own-words" onSend={setName} />}
    {worry ? <Aside title="Pain is worth a closer look">Ask a doctor or physical therapist before you train for this.</Aside> : name ? near.length ? <><Part title="How is it for you now?"><Stops label="How it is now" testID="own-place" options={places} value={place} onChange={setPlace} /></Part><Part title="Which movement is most like it?"><Picks label="Movement">{near.map((id) => <Pick key={id} testID={`like-${id}`} left={<Pic id={id} box={box.pic} plain />} title={nameOf(id)} sub={plain(helpFor(s, id)) ?? undefined} on={like === id} onPress={() => setLike(id)} />)}</Picks></Part></> : <Aside title="Waiting for now">{s.profile.onHold ? 'Check with a doctor first. Then come back and add it.' : 'Every movement like this is hard or sore for you right now.'}</Aside> : null}
  </Below>;
}
export function CheckInLater() {
  const { s, back } = useForm(), [, keep] = useLearn(), next = nextWorkout(s), to = (date: string) => { back(); keep({ notBefore: date }, `Check-in moved to ${date === addDays(TODAY, 1) ? 'tomorrow' : sayDay(date)}.`); }, rows = [...(next ? [['later-workout', 'Before my next workout', `${next.name}, ${sayDay(next.date)}`, next.date] as const] : []), ['later-week', 'In a week', sayDay(addDays(TODAY, 7)), addDays(TODAY, 7)] as const, ['later-two', 'In two weeks', sayDay(addDays(TODAY, 14)), addDays(TODAY, 14)] as const];
  return <Below testID="check-in-later-sheet"><View>{rows.map(([id, a, b, date], i) => <Line key={id} last={i === rows.length - 1} testID={id} title={a} sub={b} onPress={() => to(date)} />)}</View></Below>;
}

/* ---------------- the check-in ---------------- */

const heard: Record<Feel, string> = { easier: 'I did it slowly and did not need my hands.', same: 'Much like last time.', harder: 'I slept badly and felt stiff.' };
function Ask({ testID, title, hint, beside, move, was, place, steps, at, next, onNext, onSkip, onHurts, onClose }: { testID: string; title: string; hint: string; beside?: string; move: string; was?: Felt; /** Where a goal is now. Missing for a movement. */ place?: Place; steps?: number[]; at?: number; next: string; onNext: (a: Answer) => void; onSkip?: () => void; onHurts: () => void; onClose: () => void }) {
  const { go } = useForm(), styles = useStyles(), [feel, setFeel] = useState<Feel | null>(null), [now, setNow] = useState<Place | null>(null), [words, setWords] = useState(''), [noting, setNoting] = useState(false), [clip, setClip] = useState<number | undefined>(), [filming, setFilming] = useState(false), first = !was, ready = first ? (place ? !!now : !!(words || clip)) : !!feel;
  if (filming) return <Recorder testID="clip-step" move={move} onBack={() => setFilming(false)} onKeep={(secs) => { setClip(secs); setFilming(false); }} />;
  return <Full testID={testID} steps={steps} at={at} onClose={onClose} later={!ready} footer={<Button testID="ask-next" label={next} disabled={!ready} onPress={() => onNext({ feel: feel ?? undefined, place: place ? now ?? (first ? undefined : place) : undefined, words, clip })} />}>
    <View style={was ? styles.personLow : styles.person}><Person id={move} /></View><Top title={title} sub={hint} />{beside ? <Txt role="bodyStrong">{beside}</Txt> : null}
    {was ? <Part title="Next to last time, it is"><Stops label="How it feels" testID="feel" options={[...feels].reverse().map((x) => ({ ...x, label: x.id === 'same' ? 'The same' : x.label }))} value={feel} onChange={setFeel} /><Txt tone="soft">{`Last time was ${logDay(was.date)}${was.feel || was.place ? `: ${(was.feel ? feelName(was.feel) : placeName(was.place!)).toLowerCase()}` : ''}.${was.words ? ` You said "${was.words}"` : ''}`}</Txt></Part> : null}
    {place && (first || feel) ? <Arrive fast><Part title={first ? 'How is this for you now?' : 'And where is it now?'}><Stops label="Where it is now" testID="place" options={places.map((x) => ({ ...x, sub: means[x.id] }))} value={now ?? (first ? null : place)} onChange={setNow} /></Part></Arrive> : null}
    {words ? <Aside kind="calm"><Txt>{words}</Txt><Links><Link label="Take it out" testID="note-out" onPress={() => setWords('')} /></Links></Aside> : noting ? <Write label="In your own words" hint="In your own words" send="Keep" sample={heard[feel ?? 'easier']} testID="ask-words" onSend={(x) => { setWords(x); setNoting(false); }} /> : null}
    {worrying(words) ? <Aside title="Pain is worth a closer look"><Txt>Leave this one alone until you know more.</Txt><Links><Link label="When to get help" onPress={() => go('get-help')} /></Links></Aside> : null}
    <Links>{words || noting ? null : <Link icon="pencil" testID="ask-note" label="Add a note" onPress={() => setNoting(true)} />}{clip ? <Link icon="x" testID="ask-clip-drop" label={`Clip, ${clip} sec. Delete it`} onPress={() => setClip(undefined)} /> : <Link icon="camera" testID="ask-clip" label="Add a clip" onPress={() => setFilming(true)} />}<Link testID="ask-hurts" tone="stop" label="It hurts" onPress={onHurts} />{onSkip ? <Link testID="ask-skip" tone="soft" label="Skip this one" onPress={onSkip} /> : null}</Links></Full>;
}
export function CheckIn({ p }: { p: Params }) {
  const { s, set, go, back } = useForm(), [kept, keep] = useLearn(), during = p.from === 'workout', moves = s.live?.moves ?? todays(s)?.moves ?? [], held = useRef(false), [at, setAt] = useState(0), [said, setSaid] = useState<{ thing: Thing; was?: Felt; a: Answer }[]>([]);
  const [list] = useState<Thing[]>(() => { const k = keptOf(s), due = dueGoals(s, during ? partsOf(moves) : undefined); return p.id ? [thingOf(k, p.id)].filter((t): t is Thing => !!t && canTry(s, t)) : due.length ? due : during || s.profile.onHold ? [] : k.goals.flatMap((id) => { const t = thingOf(k, id); return t && canTry(s, t) ? [t] : []; }); });
  // The workout waits while someone is here, and goes on when they leave.
  useEffect(() => { if (during && s.live && s.live.pausedAt === null) { held.current = true; set((f) => pause(f, Date.now())); } return () => { if (held.current) set((f) => resume(f, Date.now())); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const t = list[at], last = at === list.length - 1;
  if (!list.length) return <Full testID="check-in" middle onClose={back} footer={<Button testID="check-in-close" label="Close" onPress={back} />}><Top title={s.profile.onHold ? 'On hold for now' : 'Nothing to check today'} sub={s.profile.onHold ? 'Check with a doctor first. Your goals wait here.' : soreNow(s) ? `${soreNow(s)}: sore right now. Your goals wait, and keep their place.` : 'What is hard for you to do is left out.'} /></Full>;
  if (t) { const a = answerOf(s, t), was = feltOf(kept, t.id)[0]; return <Ask key={t.id} testID="check-in" title={t.name} hint={a.is === 'rather' ? 'Think of the last time you did it. No need to try it now.' : t.ask} beside={plain(a.is === 'help' ? a.help : undefined)} move={t.move} was={was} place={kept.where[t.id] ?? 'effort'} steps={[list.length]} at={at} next={last ? 'Save' : 'Next'} onClose={back} onNext={(x) => { keep(checkedIn(kept, t.id, x)); setSaid([...said, { thing: t, was, a: x }]); setAt(at + 1); }} onSkip={() => (last && !said.length ? back() : setAt(at + 1))} onHurts={() => { setAt(at + 1); go('sore'); }} />; }
  return <Told said={said} out={during && s.live ? 'Start the workout' : 'Done'} onDone={back} />;
}
function Told({ said, out, onDone }: { said: { thing: Thing; was?: Felt; a: Answer }[]; out: string; onDone: () => void }) {
  const { s } = useForm(), [kept] = useLearn(), next = nextCheckIn(s, kept), won = said.filter((x) => x.a.place === 'easy');
  return <Full testID="check-in" footer={<Button testID="check-in-done" label={out} onPress={onDone} />}><Top title={won.length ? 'You can do this now' : said.length ? "Thanks. It's noted" : 'Another time, then'} sub={won.length ? 'It moved to the things that are easy.' : undefined} />
    {said.map(({ thing, was, a }) => <View key={thing.id} style={{ gap: space.s4 }}><Txt role="sectionTitle">{thing.name}</Txt><Way now={a.place ?? kept.where[thing.id] ?? 'effort'} was={kept.began[thing.id]?.place} /><Txt tone="soft">{[a.feel ? feelName(a.feel) : a.place ? placeName(a.place) : 'Noted', was ? `Last time was ${shortDate(was.date)}` : 'Next time you can compare'].join('. ')}.</Txt>{a.words ? <Txt>{a.words}</Txt> : null}</View>)}
    {said.some((x) => x.a.feel === 'harder') ? <Txt>Some days feel harder. Sleep, stress and a busy week all do that. Your plan stays as it is.</Txt> : null}{next && !s.live ? <Txt tone="soft">{`Next check-in: ${next <= TODAY ? 'when you like' : `${longDay(next)}, ${shortDate(next)}`}.`}</Txt> : null}</Full>;
}
/** After doing a movement: how it felt this time. The note is kept with that day's sets. */
export function FeltPage({ p }: { p: Params }) {
  const { s, go, back, say } = useForm(), [kept, keep] = useLearn(), was = feltOf(kept, p.id)[0]; if (!movementById[p.id]) return <Full testID="felt" middle onClose={back}><Top title="This movement isn't in the library" /></Full>;
  const day = s.live?.moves.some((m) => m.id === p.id) ? TODAY : p.date ?? s.sessions.find((x) => x.moves.some((m) => m.id === p.id))?.date ?? TODAY;
  return <Ask testID="felt" title="How did it feel?" hint={`${nameOf(p.id)}, ${sayDay(day)}`} move={p.id} was={was?.date === day ? feltOf(kept, p.id)[1] : was} next="Save" onClose={back} onHurts={() => { back(); go('sore'); }} onNext={(a) => { const [now, ...rest] = addFelt(kept, p.id, a).felt!; keep({ felt: [{ ...now, date: day }, ...rest.filter((x) => !(x.of === p.id && x.date === day))] }); back(); say('Saved.'); }} />;
}

/* ---------------- clips ---------------- */

/** What the camera needs to see. This preview has no camera: the library's person stands in, and it says so. */
export function Lens({ id, playing = true, on, children }: { id: string; playing?: boolean; on: boolean; children?: React.ReactNode }) { const styles = useStyles(); return <View style={[styles.camera, on && styles.cameraOn]}><Person id={id} playing={playing} />{children}{on ? <Txt role="caption" tone="soft" style={styles.sample}>Sample camera view</Txt> : null}</View>; }
function Recorder({ testID, move, onBack, onKeep }: { testID: string; move: string; onBack: () => void; onKeep: (seconds: number) => void }) {
  const styles = useStyles(), [can, allow] = useCamera(), [state, setState] = useState<'ready' | 'on' | 'done'>('ready'), [secs, setSecs] = useState(0), clock = `0:${String(secs).padStart(2, '0')}`;
  useEffect(() => { if (state !== 'on') return undefined; const timer = setInterval(() => setSecs((x) => x + 1), 1000); return () => clearInterval(timer); }, [state]); useEffect(() => { if (secs >= 20) setState('done'); }, [secs]);
  return <Full testID={testID} onBack={onBack} footer={!can ? <Button testID="camera-allow" icon="camera" label="Turn on the camera" onPress={allow} /> : state === 'ready' ? <Button testID="clip-start" icon="camera" label="Record" onPress={() => { setSecs(0); setState('on'); }} /> : state === 'on' ? <Button testID="clip-stop" label="Stop" onPress={() => setState('done')} /> : <Button testID="clip-keep" label="Keep it" onPress={() => onKeep(Math.max(1, secs))} />}>
    <Lens id={move} on={can} playing={state !== 'done'}>{state === 'on' ? <View style={styles.counter}><Txt role="bodyStrong" digits>{clock}</Txt></View> : null}</Lens><Top title={state === 'done' ? `Got it, ${clock}` : state === 'on' ? 'Recording' : 'A short clip'} sub={state === 'done' ? 'Keep it to compare with later.' : state === 'on' ? 'A few slow ones are plenty.' : 'It stays on this phone and only you can see it.'} /><Links>{state === 'done' ? <Link label="Record again" testID="clip-again" onPress={() => { setSecs(0); setState('ready'); }} /> : <Link label="No clip" testID="clip-none" onPress={onBack} />}</Links></Full>;
}
export function ClipSheet({ p }: { p: Params }) {
  const { back } = useForm(), styles = useStyles(), [kept, keep] = useLearn(), x = kept.felt.find((y) => y.id === p.id), thing = x && thingOf(kept, x.of); if (!x?.clip) return <Below><Txt>This clip is deleted.</Txt></Below>;
  return <Below testID="clip-sheet" footer={<Button kind="stop" icon="trash-2" testID="clip-delete" label="Delete this clip" onPress={() => { back(); keep({ felt: kept.felt.map((y) => (y === x ? { ...y, clip: undefined } : y)) }, 'Clip deleted.'); }} />}><View style={styles.person}><Person id={thing?.move ?? x.of} /></View><View><Txt role="bodyStrong">{`${thing?.name ?? nameOf(x.of)}, ${shortDate(x.date)}`}</Txt><Txt tone="soft">{[x.feel && feelName(x.feel), x.words].filter(Boolean).join('. ')}</Txt><Txt role="meta" tone="soft">Only on this phone. Sample picture.</Txt></View></Below>;
}
const useStyles = makeStyles(({ c, short, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, row: { flexDirection: 'row', alignItems: 'center' }, goal: { flexDirection: 'row', alignItems: 'center', gap: space.s16, paddingVertical: space.s12 }, step: { gap: space.s20 }, clip: { width: box.dateCol, height: box.dateCol, alignItems: 'center', justifyContent: 'center' },
  way: { flexDirection: 'row', alignItems: 'center', height: face.tight, maxWidth: part.whole }, wayPart: { flex: 1, flexDirection: 'row', alignItems: 'center' }, wayEnd: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto' as const }, waySpot: { width: face.lane, alignItems: 'center' }, wayDot: { width: box.goalMark, height: box.goalMark, borderRadius: box.goalMark, backgroundColor: c.quietDown }, wayWas: { backgroundColor: c.panel, borderWidth: box.thin, borderColor: c.action, width: box.nowDot, height: box.nowDot }, wayLine: { flex: 1, height: box.underline, borderRadius: box.underline, backgroundColor: c.line }, wayDone: { backgroundColor: c.action },
  person: { height: short || roomy ? box.shortLow : box.shortTall }, personLow: { height: box.shortLow }, camera: { height: short ? box.shortTall : box.figure, borderRadius: box.nowDot * 2, overflow: 'hidden', backgroundColor: wash.sand }, cameraOn: { borderWidth: face.ring, borderColor: c.action }, sample: { position: 'absolute', left: space.s16, bottom: space.s12 }, counter: { position: 'absolute', right: space.s16, top: space.s12, backgroundColor: c.panel, borderRadius: box.full, paddingHorizontal: space.s16, paddingVertical: space.s8 },
}));
