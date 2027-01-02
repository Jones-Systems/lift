// Everyday things someone wants to do more easily. Each is acted out by the movement most like it, one at a time, and only the
// person it belongs to says where it stands.
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { movementById, movements, searchMovements } from '../../movements/data/movements';
import { helpFor, suitable } from '../../whole/core/care';
import { addDays, TODAY, shortDate } from '../../whole/core/dates';
import { nameOf, nextWorkout, pause, resume } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { addFelt, answerOf, canOffer, canTry, checkedIn, dropGoal, dueGoals, everything, feelName, feels, feltOf, keptOf, nextCheckIn, partsOf, pickGoal, placeName, places, putAt, soreNow, thingOf, upToThem, useLearn, worrying, type Answer, type Feel, type Felt, type Kept, type Place, type Thing } from '../../whole/areas/learn/data';
import { useCamera } from '../../whole/areas/learn/Clip';
import { Button, Buttons, Icon, IconButton, Note, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { Cast, Choice, Choices, Doors, Say } from './bits';
import { Board, Part } from './Board';
import { useWalk } from './Now';
import { sayOn } from './Past';
import { Lineup, Words } from './parts';
import type { Scene } from './scene';

const STAND = { id: 'calf-raise', pose: 'stands' as const }, pad = { marginHorizontal: size.gutter };
const sentence = (f: Felt) => [f.feel ? feelName(f.feel) : f.place ? placeName(f.place) : 'Noted', f.words].filter(Boolean).join('. ').replace(/\.\.$/, '.');
const PlaceWords = ({ value, onChange }: { value?: Place; onChange: (x: Place) => void }) => <Words<Place> label="How it is for you now" testID="place" options={places} value={value ?? ('' as Place)} onChange={onChange} />;
const builds = (t: Thing, f: Parameters<typeof suitable>[0]) => [...new Set([t.move, ...t.helps])].filter((id) => suitable(f).some((m) => m.id === id)).slice(0, 4);

/** One everyday thing: where it stands, how it has felt, what builds it. */
function useGoal(t: Thing | undefined) {
  const { s, go } = useForm(), [k, keep] = useLearn(), styles = useStyles(); if (!t) return null;
  const now = k.where[t.id] ?? 'effort', on = k.goals.includes(t.id), won = k.reached.find((r) => r.id === t.id), log = feltOf(k, t.id), can = canTry(s, t), said = answerOf(s, t), began = k.began[t.id], due = dueGoals(s).some((x) => x.id === t.id), list = builds(t, s);
  const move = (x: Place) => { if (x !== now) keep(putAt(k, t.id, x), x === 'easy' && on ? `${t.name}: done. Checked off.` : `Moved to ${placeName(x).toLowerCase()}.`); };
  return {
    line: !can ? `Waiting for now. ${s.profile.onHold ? 'Check with a doctor first.' : `${said.why}.`}` : won ? `Easy since ${shortDate(won.date)}.` : began && on ? `${began.place === now ? 'Your goal' : `Was “${placeName(began.place).toLowerCase()}”`} ${began.place === now ? 'since' : 'on'} ${shortDate(began.date)}.` : undefined,
    scene: { id: t.move, title: placeName(now), line: nameOf(t.move) } as Scene, under: <View style={pad}><PlaceWords value={now} onChange={move} /></View>,
    foot: !can ? <Button kind="quiet" label="Body and health" onPress={() => go('body')} /> : on ? <Button kind={due ? 'main' : 'quiet'} testID="goal-check" label={due ? 'Check in now' : 'Check in on this'} onPress={() => go('check-in', { id: t.id })} /> : won || now === 'easy' ? undefined : <Button testID="goal-pick" label="Make it a goal" onPress={() => keep(pickGoal(k, t.id), `${t.name} is a goal now.`)} />,
    body: <>{can && said.is !== 'yes' ? <Txt tone="care">{said.is === 'help' ? said.help : `${said.why}. This one is up to you.`}</Txt> : null}
      {log.length ? <Part title="How it has felt">{log.map((x) => <View key={x.id} style={styles.entry}><View style={styles.grow}><Txt role="meta" tone="soft">{sayOn(x.date)}</Txt><Txt>{sentence(x)}</Txt></View>{x.clip ? <IconButton icon="play" testID={`clip-${x.id}`} label={`Your clip, ${x.clip} seconds`} onPress={() => go('clip', { id: x.id })} /> : null}<IconButton bare icon="trash-2" label={`Delete the note from ${sayOn(x.date)}`} onPress={() => keep({ felt: k.felt.filter((y) => y !== x) }, 'Note deleted.')} /></View>)}</Part> : null}
      {list.length ? <Part title="What builds it"><Cast testID="helps" label="What builds it" ids={list} at={null} onPick={(id) => go('movement', { id })} sub={(id) => (helpFor(s, id) ? 'With help' : undefined)} /></Part> : null}
      {on ? <Button kind="quiet" testID="goal-drop" label="Take it off your goals" onPress={() => keep(dropGoal(k, t.id), `${t.name} is off your goals.`)} /> : null}</>,
  };
}
export function Goal({ p }: { p: Params }) {
  const [k] = useLearn(), { go } = useForm(), t = thingOf(k, p.id), g = useGoal(t); if (!t || !g) return <Board testID="goal" title="Not on your list" scene={{ ...STAND, title: 'Your goals' }} foot={<Button label="See your goals" onPress={() => go('goals')} />} />;
  return <Board testID="goal" start="half" title={t.name} line={g.line} scene={g.scene} under={g.under} foot={g.foot}>{g.body}</Board>;
}
const rhythm = [{ id: '14', label: 'Every 2 weeks' }, { id: '28', label: 'Every month' }, { id: '0', label: 'Off' }] as const;
export function Goals() {
  const { s, go } = useForm(), [k, keep] = useLearn(), goals = k.goals.flatMap((id) => thingOf(k, id) ?? []), { at, pick, walk } = useWalk(goals.length), t = goals[at], g = useGoal(t), due = nextCheckIn(s, k), open = everything(k).filter((x) => !k.goals.includes(x.id) && !k.reached.some((r) => r.id === x.id)), rest = open.filter((x) => k.where[x.id] && canOffer(s, x)), theirs = s.profile.onHold ? [] : open.filter((x) => upToThem(s, x)), sorted = Object.keys(k.where).length > 0;
  const more = <>
    {k.reached.length ? <Part title="You can do these now"><Doors list={k.reached.flatMap((r) => { const x = thingOf(k, r.id); return x ? [{ id: `reached-${r.id}`, title: x.name, sub: `Easy since ${shortDate(r.date)}`, onPress: () => go('goal', { id: x.id }) }] : []; })} /></Part> : null}
    {rest.length || theirs.length ? <Part title="Others you could pick"><Doors list={[...rest, ...theirs].map((x) => ({ id: `sorted-${x.id}`, title: x.name, sub: upToThem(s, x) ? answerOf(s, x).why : placeName(k.where[x.id]), onPress: () => go('goal', { id: x.id }) }))} /></Part> : null}
    {goals.length && !s.profile.onHold ? <Part title="Check-ins"><Txt tone="soft">{due ? `Next one: ${due <= TODAY ? 'today' : sayOn(due)}.` : k.every ? 'Your goals are waiting, so there is nothing to check.' : 'Off. You can still check in from a goal.'}</Txt><Words label="How often" testID="every" options={rhythm} value={`${k.every}` as '14'} onChange={(x) => keep({ every: Number(x), notBefore: undefined })} />{due ? <Button kind="quiet" testID="check-in-later" label="Move the next one" onPress={() => go('check-in-later')} /> : null}</Part> : null}
    <Buttons><Button fill kind="quiet" icon="plus" testID="goal-own" label="Add your own" onPress={() => go('own-goal')} />{sorted ? <Button fill kind="quiet" testID="sort-again" label="Sort again" onPress={() => go('sort-goals')} /> : null}</Buttons></>;
  if (!t || !g) return <Board testID="goals" title="What should get easier?" line={sorted ? 'Nothing is picked right now.' : 'Getting up from a low chair? Carrying groceries upstairs?'} scene={{ id: 'sit-to-stand', title: 'Everyday things' }} foot={<Button testID="goals-start" label={sorted ? 'Choose goals' : 'Start'} onPress={() => go('sort-goals')} />}>{sorted ? more : null}</Board>;
  return <Board testID="goals" title={t.name} line={g.line} scene={{ ...g.scene, line: goals.length > 1 ? `Goal ${at + 1} of ${goals.length}` : 'Your goal' }} acts={{ walk }} shelf={goals.length > 1 ? <Lineup testID="goal-at" label="Your goals" ids={goals.map((x) => x.move)} at={at} onPick={pick} /> : undefined} under={g.under} foot={g.foot}>{g.body}{more}</Board>;
}

const means: Record<Place, string> = { easy: 'I hardly think about it.', effort: 'I can, but it takes some work.', not: 'I avoid it, or can’t yet.' };
/** One thing at a time, done for you to see, then pick any number. Leaving early keeps what was sorted. */
export function SortGoals() {
  const { s, go, back } = useForm(), { roomy } = useLook(), [k, keep] = useLearn(), [list] = useState(() => everything(k).filter((t) => canOffer(s, t) || (k.goals.includes(t.id) && canTry(s, t)))), [at, setAt] = useState(0), t = list[at], wish = list.filter((x) => k.where[x.id] && k.where[x.id] !== 'easy'), [shown, setShown] = useState<string | null>(null), lead = wish.find((x) => x.id === shown) ?? wish[0];
  if (!t) return <Board testID="sort-goals" start="half" title="Which should get easier?" line="Pick as many as you like." scene={lead ? { id: lead.move, title: lead.name } : { ...STAND, title: 'All easy for you' }} foot={<Buttons><Button kind="quiet" fill={!roomy} testID="sort-back" label="Back" onPress={() => setAt(list.length - 1)} /><Button fill testID="sort-done" label={k.goals.length ? 'Done' : 'None for now'} onPress={back} /></Buttons>}>
    {wish.length ? <Choices label="Goals">{wish.map((x) => { const on = k.goals.includes(x.id); return <Choice many key={x.id} testID={`wish-${x.id}`} left={<Pic id={x.move} plain playing={x === lead} />} title={x.name} sub={placeName(k.where[x.id])} on={on} onPress={() => { setShown(x.id); keep(on ? dropGoal(k, x.id) : pickGoal(k, x.id)); }} />; })}</Choices> : <Txt>You can still add something of your own.</Txt>}
    {list.length < everything(k).length ? <Txt role="meta" tone="soft">What is hard or sore for you is left out.</Txt> : null}<Button kind="quiet" icon="plus" testID="goal-own" label="Add your own" onPress={() => go('own-goal')} /></Board>;
  const now = k.where[t.id], drop = () => { const where = { ...k.where }; delete where[t.id]; keep({ where, ...dropGoal(k, t.id) }); setAt(at + 1); };
  return <Board testID="sort-goals" title={t.name} line={now ? means[now] : 'How is this for you now?'} scene={{ id: t.move, title: `${at + 1} of ${list.length}`, line: nameOf(t.move) }} under={<View style={pad}><PlaceWords value={now} onChange={(x) => keep({ where: { ...k.where, [t.id]: x }, ...(x === 'easy' ? dropGoal(k, t.id) : null) })} /></View>} levels={['low', 'half']}
    foot={<><Buttons>{at ? <Button kind="quiet" fill={!roomy} testID="sort-back" label="Back" onPress={() => setAt(at - 1)} /> : null}<Button fill testID="sort-next" label="Next" disabled={!now} onPress={() => setAt(at + 1)} /></Buttons></>}><Button kind="quiet" testID="sort-none" label="I don’t do this" onPress={drop} /></Board>;
}
export function OwnGoal() {
  const { s, go, back } = useForm(), [k, keep] = useLearn(), [words, setWords] = useState(''), [place, setPlace] = useState<Place>('effort'), [like, setLike] = useState<string | null>(null), worry = worrying(words), name = words.trim();
  const fine = new Set(suitable(s).map((m) => m.id)), near = [...new Set([...name.toLowerCase().split(/\s+/).filter((x) => x.length > 3).flatMap((x) => searchMovements(movements, { query: x }).map((m) => m.id)), 'sit-to-stand', 'hip-hinge', 'step-up', 'wall-push-up', ...fine])].filter((id) => fine.has(id)).slice(0, 4), move = like && near.includes(like) ? like : near[0], told = name.length > 3;
  const add = () => { const id = `own-${k.own.length + 1}`, next: Kept = { ...k, own: [...k.own, { id, name: name[0].toUpperCase() + name.slice(1), move, helps: [], ask: 'Try it gently, or think of the last time you did it.', own: true }], where: { ...k.where, [id]: place } }; back(); keep({ ...next, ...(place === 'easy' ? null : pickGoal(next, id)) }, 'Added to your goals.'); };
  return <Board testID="own-goal" start="half" title="What should get easier?" scene={told && move && !worry ? { id: move, title: 'Most like this', line: nameOf(move) } : { ...STAND, title: 'In your words' }} foot={worry ? <Button kind="quiet" label="When to get help" onPress={() => go('get-help')} /> : <Button testID="own-add" label="Add it" disabled={!told || !move} onPress={add} />}>
    <Say testID="own-words" label="Type it or say it" placeholder="Lift my grandson" value={words} onChange={setWords} sample="Lift my grandson out of his crib" />
    {worry ? <Note kind="care" icon="shield-check" title="Pain is worth a closer look">Ask a doctor or physical therapist before you train for this. Form can’t tell what is behind it.</Note> : told ? <><Part title="How is it for you now?"><PlaceWords value={place} onChange={setPlace} /></Part>{move ? <Part title="Which is most like it?"><Cast testID="like" label="Which movement is most like it" ids={near} at={move} onPick={setLike} /></Part> : <Txt tone="care">{s.profile.onHold ? 'Check with a doctor first. Then come back and add it.' : 'Every movement like this is hard or sore for you right now.'}</Txt>}</> : null}
  </Board>;
}
export function CheckInLater() {
  const { s, back } = useForm(), [, keep] = useLearn(), next = nextWorkout(s), all = [...(next ? [{ id: 'later-workout', title: 'Before my next workout', date: next.date }] : []), { id: 'later-week', title: 'In a week', date: addDays(TODAY, 7) }, { id: 'later-two', title: 'In two weeks', date: addDays(TODAY, 14) }], [on, setOn] = useState(all[0].id), now = all.find((x) => x.id === on)!;
  return <Board testID="check-in-later-sheet" start="half" title="When would be better?" scene={{ ...STAND, title: 'No hurry', line: 'Nothing is lost by waiting.' }} foot={<Button testID="later-save" label="Move it" onPress={() => { back(); keep({ notBefore: now.date }, `Check-in moved to ${sayOn(now.date)}.`); }} />}><Choices label="When">{all.map((x) => <Choice key={x.id} testID={x.id} title={x.title} sub={sayOn(x.date)} on={x.id === on} onPress={() => setOn(x.id)} />)}</Choices></Board>;
}

/* ---------------- how does it feel now ---------------- */
const heard: Record<Feel, string> = { easier: 'Did it with no hands this time', same: 'Much like last time', harder: 'Stiff this morning' };
function Ask({ testID, title, hint, beside, move, was, place, where, next, onNext, onSkip, onHurts }: { testID: string; title: string; hint: string; beside?: string | null; move: string; was?: Felt; place?: Place; where?: string; next: string; onNext: (a: Answer) => void; onSkip?: () => void; onHurts: () => void }) {
  const { go } = useForm(), [feel, setFeel] = useState<Feel | undefined>(), [at, setAt] = useState<Place | undefined>(was ? place : undefined), [words, setWords] = useState(''), [clip, setClip] = useState<number | undefined>(), [filming, setFilming] = useState(false), first = !was, ready = first ? (place ? !!at : !!(words.trim() || clip)) : !!feel;
  if (filming) return <Recorder move={move} onBack={() => setFilming(false)} onKeep={(n) => { setClip(n); setFilming(false); }} />;
  return <Board testID={testID} start="half" title={title} line={hint} scene={{ id: move, title: where ?? 'How is it now?', line: nameOf(move) }} foot={<Button testID="ask-next" label={next} disabled={!ready} onPress={() => onNext({ feel, place: place ? at : undefined, words, clip })} />}>
    {beside ? <Txt tone="care">{beside}</Txt> : null}
    {was ? <Part title="Next to last time?"><Txt tone="soft">{`${sayOn(was.date)}: ${sentence(was)}`}</Txt><Words<Feel> label="How it feels" testID="feel" options={feels} value={feel ?? ('' as Feel)} onChange={setFeel} /></Part> : null}
    {place ? <Part title={first ? 'How is this for you now?' : 'Where is it now?'}><PlaceWords value={at} onChange={setAt} /></Part> : null}
    <Say testID="ask-words" label="Anything to remember?" value={words} onChange={setWords} sample={heard[feel ?? 'easier']} />
    {worrying(words) ? <Note kind="care" icon="shield-check" title="Pain is worth a closer look"><Txt tone="care">Leave this one alone until you know more.</Txt><Button small kind="plain" label="When to get help" onPress={() => go('get-help')} /></Note> : null}
    <Doors list={[clip ? { id: 'ask-clip-drop', title: `Clip, ${clip} seconds`, sub: 'Tap to delete it', onPress: () => setClip(undefined) } : { id: 'ask-clip', title: 'Add a clip', sub: 'It stays on your phone', onPress: () => setFilming(true) }, { id: 'ask-hurts', title: 'It hurts', sub: 'We’ll work around it', care: true, onPress: onHurts }, onSkip && { id: 'ask-skip', title: 'Skip this one', onPress: onSkip }]} />
  </Board>;
}
/** One short clip. Nothing runs until Record is tapped, and in this preview nothing is recorded at all. */
function Recorder({ move, onBack, onKeep }: { move: string; onBack: () => void; onKeep: (seconds: number) => void }) {
  const [can, allow] = useCamera(), [state, setState] = useState<'ready' | 'on' | 'done'>('ready'), [secs, setSecs] = useState(0), clock = `0:${String(secs).padStart(2, '0')}`;
  useEffect(() => { if (state !== 'on') return undefined; const timer = setInterval(() => setSecs((x) => x + 1), 1000); return () => clearInterval(timer); }, [state]); useEffect(() => { if (secs >= 20) setState('done'); }, [secs]);
  return <Board testID="clip-step" levels={['low']} title={state === 'done' ? 'Keep this one?' : state === 'on' ? 'Recording' : 'A short clip'} line={can ? 'Sample camera view. Nothing is really recorded.' : 'It stays on this phone. Delete it any time.'} scene={{ id: move, number: state !== 'ready', title: state === 'ready' ? 'Step into view' : clock }}
    foot={!can ? <Buttons><Button fill kind="quiet" label="No clip" onPress={onBack} /><Button fill testID="camera-allow" label="Turn on the camera" onPress={allow} /></Buttons> : state === 'ready' ? <Buttons><Button fill kind="quiet" label="Back" onPress={onBack} /><Button fill testID="clip-start" label="Record" onPress={() => { setSecs(0); setState('on'); }} /></Buttons> : state === 'on' ? <Button testID="clip-stop" label="Stop" onPress={() => setState('done')} /> : <Buttons><Button fill kind="quiet" label="Again" onPress={() => { setSecs(0); setState('ready'); }} /><Button fill testID="clip-keep" label="Keep it" onPress={() => onKeep(Math.max(1, secs))} /></Buttons>} />;
}
/** The goals whose turn it is. `from: workout` keeps to the parts trained today and holds the workout's clock. */
export function CheckIn({ p }: { p: Params }) {
  const { s, set, go, back } = useForm(), [kept, keep] = useLearn(), during = p.from === 'workout', moves = s.live?.moves ?? s.workouts.find((w) => w.date === TODAY)?.moves ?? [], [at, setAt] = useState(0), [said, setSaid] = useState<{ thing: Thing; was?: Felt; a: Answer }[]>([]), held = useRef(false);
  const [list] = useState<Thing[]>(() => { const k = keptOf(s), due = dueGoals(s, during ? partsOf(moves) : undefined); return p.id ? [thingOf(k, p.id)].filter((t): t is Thing => !!t && canTry(s, t)) : due.length ? due : during || s.profile.onHold ? [] : k.goals.flatMap((id) => { const t = thingOf(k, id); return t && canTry(s, t) ? [t] : []; }); });
  useEffect(() => { if (during && s.live && s.live.pausedAt === null) { held.current = true; set((f) => pause(f, Date.now())); } return () => { if (held.current) set((f) => resume(f, Date.now())); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const t = list[at], answer = t ? answerOf(s, t) : null;
  if (!list.length) return <Board testID="check-in" title={s.profile.onHold ? 'On hold for now' : 'Nothing to check today'} line={s.profile.onHold ? 'Check with a doctor first. Your goals wait here.' : soreNow(s) ? `${soreNow(s)}: sore right now. Your goals keep their place.` : 'What is hard for you to do is left out.'} scene={{ ...STAND, title: 'Nothing to do' }} foot={<Button label="Close" testID="check-in-done" onPress={back} />} />;
  if (t) return <Ask key={t.id} testID="check-in" title={t.name} hint={answer!.is === 'rather' ? 'Think of the last time. No need to try it now.' : t.ask} beside={answer!.is === 'help' ? answer!.help : null} move={t.move} was={feltOf(kept, t.id)[0]} place={kept.where[t.id] ?? 'effort'} where={list.length > 1 ? `${at + 1} of ${list.length}` : undefined} next={at < list.length - 1 ? 'Next' : 'Save'}
    onNext={(a) => { const was = feltOf(kept, t.id)[0]; keep(checkedIn(kept, t.id, a)); setSaid([...said, { thing: t, was, a }]); setAt(at + 1); }} onSkip={() => (at === list.length - 1 && !said.length ? back() : setAt(at + 1))} onHurts={() => { setAt(at + 1); go('sore'); }} />;
  const next = nextCheckIn(s, kept), won = said.find((x) => x.a.place === 'easy'), lead = won ?? said[0];
  return <Board testID="check-in" start="half" title={won ? 'You can do this now' : said.length ? 'Thanks. It’s noted.' : 'Another time, then'} scene={lead ? { id: lead.thing.move, title: lead.thing.name, warm: won ? 1 : 0 } : { ...STAND, title: 'No hurry' }} foot={<Button testID="check-in-done" label={during && s.live ? 'Start the workout' : 'Done'} onPress={back} />}>
    {said.map(({ thing, was, a }) => <View key={thing.id}><Txt role="sectionTitle">{thing.name}</Txt>{was ? <Txt tone="soft">{`Last time, ${shortDate(was.date)}: ${was.feel ? feelName(was.feel) : was.place ? placeName(was.place) : 'Noted'}`}</Txt> : null}<View style={{ flexDirection: 'row', gap: space.s8, alignItems: 'center' }}>{a.place === 'easy' ? <Icon name="circle-check" tone="action" /> : null}<Txt role="bodyStrong">{`Now: ${[a.feel && feelName(a.feel), a.place && placeName(a.place).toLowerCase()].filter(Boolean).join(', ') || 'noted'}`}</Txt></View></View>)}
    {said.some((x) => x.a.feel === 'harder') ? <Txt tone="soft">Some days feel harder. Sleep, stress and a busy week all do that. Your plan stays as it is.</Txt> : null}{next && !s.live ? <Txt tone="soft">{`Next check-in: ${next <= TODAY ? 'when you like' : sayOn(next)}.`}</Txt> : null}
  </Board>;
}
/** After doing a movement: how it felt this time. */
export function Felt1({ p }: { p: Params }) {
  const { s, go, back, say } = useForm(), [kept, keep] = useLearn(), was = feltOf(kept, p.id)[0]; if (!movementById[p.id]) return <Board testID="felt" title="Not in the library" scene={{ ...STAND, title: 'Nothing here' }} foot={<Button label="Close" onPress={back} />} />;
  const day = s.live?.moves.some((m) => m.id === p.id) ? TODAY : p.date ?? s.sessions.find((x) => x.moves.some((m) => m.id === p.id))?.date ?? TODAY;
  return <Ask testID="felt" title="How did it feel?" hint={`${nameOf(p.id)}, ${day === TODAY ? 'today' : sayOn(day)}`} move={p.id} was={was?.date === day ? feltOf(kept, p.id)[1] : was} next="Save" onHurts={() => { back(); go('sore'); }} onNext={(a) => { const add = addFelt(kept, p.id, a), [now, ...rest] = add.felt!; keep({ felt: [{ ...now, date: day }, ...rest.filter((x) => !(x.of === p.id && x.date === day))] }); back(); say('Saved.'); }} />;
}
/** A kept clip. The stage is the picture. */
export function Clip({ p }: { p: Params }) {
  const { back } = useForm(), [kept, keep] = useLearn(), x = kept.felt.find((y) => y.id === p.id), thing = x && thingOf(kept, x.of); if (!x?.clip) return <Board testID="clip-sheet" title="This clip is deleted" scene={{ ...STAND, title: 'Nothing here' }} foot={<Button label="Close" onPress={back} />} />;
  return <Board testID="clip-sheet" start="half" title={thing?.name ?? nameOf(x.of)} line={sayOn(x.date)} scene={{ id: thing?.move ?? x.of, number: true, title: `0:0${x.clip}`, line: 'Sample picture' }} foot={<Button kind="stop" testID="clip-delete" label="Delete this clip" onPress={() => { back(); keep({ felt: kept.felt.map((y) => (y === x ? { ...y, clip: undefined } : y)) }, 'Clip deleted.'); }} />}><Txt>{sentence(x)}</Txt><Txt role="meta" tone="soft">Only on this phone.</Txt></Board>;
}
const useStyles = makeStyles(() => ({ grow: { flex: 1, minWidth: 0 }, entry: { flexDirection: 'row', alignItems: 'center', gap: space.s8 } }));
