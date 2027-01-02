// Everyday things someone wants to do with less effort, each said as "I can". Only the person moves one on, in a check-in of a minute.
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { addFelt, answerOf, canOffer, canTry, checkedIn, dropGoal, dueGoals, everything, feltOf, keptOf, nextCheckIn, partsOf, pickGoal, putAt, soreNow, thingOf, upToThem, useLearn, worrying, type Feel, type Felt, type Kept, type Place, type Thing } from '../../whole/areas/learn/data';
import { movementById, movements, searchMovements } from '../../movements/data/movements';
import { helpFor, suitable } from '../../whole/core/care';
import { addDays, longDay, sayDay, shortDate, TODAY } from '../../whole/core/dates';
import { nameOf, nextWorkout, pause, resume } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Arrive, Button, Field, IconButton, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Person } from '../../whole/person';
import { chart, wash } from '../shared/tokens';
import { Bank, Choices } from './controls';
import { Line, Page, Part } from './page';
import { capital, low, Sentence, type Bit } from './say';
import { Shell } from './Shell';
import { Tell } from './Tell';
import { k } from './tokens';

const AT: Record<Place, string> = { not: 'not yet', effort: 'with effort', easy: 'easily' }, FEEL: Record<Feel, string> = { easier: 'easier', same: 'about the same', harder: 'harder' }, STEPS: Place[] = ['not', 'effort', 'easy'];
const join = (all: Bit[]): Bit[] => all.flatMap((x, i) => [...(i ? [i === all.length - 1 ? 'and' : ','] : []), x]);
const places = (on: Place | undefined) => STEPS.map((x) => ({ id: x, text: AT[x], on: x === on }));
/** Three steps, with where someone started and where they are. */
function Way({ now, was }: { now: Place; was?: Place }) {
  const styles = useStyles(), at = STEPS.indexOf(now), from = was ? STEPS.indexOf(was) : at;
  return <View accessible accessibilityLabel={`Now ${AT[now]}${was && was !== now ? `, it was ${AT[was]}` : ''}`} style={styles.way}>{STEPS.map((x, i) => <View key={x} style={[styles.piece, i <= at && styles.reached, i === from && from !== at && styles.began]} />)}</View>;
}
const goalsOf = (x: Kept) => x.goals.flatMap((id) => thingOf(x, id) ?? []);

export function Goals() {
  const { s, go } = useForm(), [kept, keep] = useLearn(), goals = goalsOf(kept), due = nextCheckIn(s, kept), now = dueGoals(s), again = { text: kept.every === 14 ? 'every two weeks' : kept.every === 28 ? 'once a month' : 'never', panel: (close: () => void) => <Bank small one label="How often" testID="every" list={([['14', 'every two weeks'], ['28', 'once a month'], ['0', 'never']] as const).map(([id, text]) => ({ id, text, on: `${kept.every}` === id }))} onPick={(x) => { keep({ every: Number(x), notBefore: undefined }); close(); }} /> };
  return <Page testID="goals" title="What I want to do more easily" action={goals.length ? now.length && !s.profile.onHold ? <Button testID="check-in-go" label="Check in, one minute" onPress={() => go('check-in')} /> : undefined : <Button testID="goals-start" label="Choose a few" onPress={() => go('sort-goals')} />}>
    <Sentence bits={goals.length ? ['I want to', ...join(goals.slice(0, 3).map((t) => ({ id: `goal-${t.id}`, text: low(t.name), hint: 'How it is going', onPress: () => go('goal', { id: t.id }) }))), 'more easily.'] : ['What would I like to do more easily?']} />
    {goals.length ? <View>{goals.map((t, i) => { const at = kept.where[t.id] ?? 'effort', last = feltOf(kept, t.id)[0], can = canTry(s, t); return <Line key={t.id} first={!i} testID={`open-${t.id}`} pic={t.move} title={t.name} sub={!can ? `Waiting. ${answerOf(s, t).why ?? 'See someone first'}` : `${capital(AT[at])}${last?.feel ? `. ${last.feel === 'same' ? 'The same' : capital(FEEL[last.feel])} on ${shortDate(last.date)}` : ''}`} right={<Way now={at} was={kept.began[t.id]?.place} />} onPress={() => go('goal', { id: t.id })} />; })}</View> : <Txt>Getting up from a low chair, or carrying groceries upstairs? Pick what matters to you, and say how it feels every now and then.</Txt>}
    {goals.length ? <Part><Tell role="sectionTitle" say={due && kept.every ? 'Form asks how they feel {every}, next {next}.' : 'Form asks how they feel {every}.'} fills={{ every: again, next: { text: !due || due <= TODAY ? 'today' : `on ${longDay(due)}, ${shortDate(due)}`, hint: 'Moves the check-in', onPress: () => go('check-in-later') } }} />
      <Sentence role="sectionTitle" bits={['I want to', { id: 'sort', text: 'choose others', onPress: () => go('sort-goals') }, 'or', { id: 'own', text: 'add my own', onPress: () => go('own-goal') }, '.']} /></Part> : null}
    {kept.reached.length ? <Part><Sentence role="sectionTitle" bits={['I can do these easily now']} /><View>{kept.reached.flatMap((x, i) => { const t = thingOf(kept, x.id); return t ? [<Line key={x.id} first={!i} pic={t.move} title={t.name} sub={`Since ${shortDate(x.date)}`} onPress={() => go('goal', { id: t.id })} />] : []; })}</View></Part> : null}
  </Page>;
}
export function Goal({ p }: { p: Params }) {
  const { s, go, back } = useForm(), [kept, keep] = useLearn(), t = thingOf(kept, p.id); if (!t) return <Page testID="goal"><Sentence bits={['This isn’t on my list.']} /></Page>;
  const at = kept.where[t.id] ?? 'effort', on = kept.goals.includes(t.id), log = feltOf(kept, t.id), can = canTry(s, t), said = answerOf(s, t), helps = [...new Set([t.move, ...t.helps])].filter((id) => suitable(s).some((m) => m.id === id)).slice(0, 3);
  return <Page testID="goal" title={on && kept.began[t.id] ? `A goal since ${shortDate(kept.began[t.id].date)}` : 'Something I do'} action={!can ? undefined : on ? <Button testID="goal-check" label="Check in on this" onPress={() => go('check-in', { id: t.id })} /> : at === 'easy' ? undefined : <Button testID="goal-pick" label="Make it a goal" onPress={() => keep(pickGoal(kept, t.id), 'It’s a goal now.')} />}>
    <Tell say={`I can ${low(t.name)} {at}.`} fills={{ at: { text: AT[at], panel: (close) => <Bank small one label="How it is now" testID="place" list={places(at)} onPick={(x) => { keep(putAt(kept, t.id, x as Place), x === 'easy' && on ? 'Done. It’s off your list.' : undefined); close(); }} /> } }} />
    {can ? said.is === 'help' ? <Txt>{said.help}</Txt> : said.is === 'rather' ? <Txt>{`${said.why}. It’s yours to choose.`}</Txt> : null : <Txt tone="care">{s.profile.onHold ? 'This waits until someone has seen me.' : `Waiting for now. ${said.why}. Nothing counts as missed.`}</Txt>}
    {log.length ? <Part><Sentence role="sectionTitle" bits={['How it has felt']} /><View>{log.map((x, i) => <Line key={x.id} first={!i} title={x.feel ? capital(FEEL[x.feel]) : x.place ? capital(AT[x.place]) : 'Noted'} sub={[sayDay(x.date), x.words].filter(Boolean).join('. ')} right={<IconButton bare icon="trash-2" tone="soft" label={`Delete the note from ${sayDay(x.date)}`} onPress={() => keep({ felt: kept.felt.filter((y) => y !== x) }, 'Note deleted.')} />} />)}</View></Part> : null}
    {helps.length ? <Part><Sentence role="sectionTitle" bits={['What builds it']} /><View>{helps.map((id, i) => <Line key={id} first={!i} testID={`helps-${id}`} pic={id} title={nameOf(id)} sub={helpFor(s, id) ?? movementById[id]?.everyday} onPress={() => go('movement', { id })} />)}</View></Part> : null}
    {on ? <Sentence role="sectionTitle" bits={['This is', { id: 'drop', text: 'not a goal any more', onPress: () => { back(); keep(dropGoal(kept, t.id), 'It’s off your goals.'); } }, '.']} /> : null}
  </Page>;
}
/** Pick a few, then say how each is today. */
export function SortGoals() {
  const { s, back, go } = useForm(), [kept, keep] = useLearn(), [list] = useState(() => everything(kept).filter((t) => canOffer(s, t) || (kept.goals.includes(t.id) && canTry(s, t)))), goals = list.filter((t) => kept.goals.includes(t.id)), left = everything(kept).length - list.length;
  return <Page testID="sort-goals" title="What I want to do more easily" still action={<Button testID="sort-done" label={goals.length ? 'Done' : 'Nothing for now'} onPress={back} />}>
    <Sentence bits={goals.length ? ['I want to', { id: 'goals', text: goals.length > 2 ? `${low(goals[0].name)} and ${goals.length - 1} more things` : goals.map((t) => low(t.name)).join(' and '), on: true, onPress: () => {} }, 'more easily.'] : ['I want to do', { id: 'goals', text: 'what?', on: true, onPress: () => {} }, 'more easily.']} />
    <Bank small label="Everyday things" testID="wish" list={list.map((t) => ({ id: t.id, text: low(t.name), on: kept.goals.includes(t.id) }))} onPick={(id) => { const on = kept.goals.includes(id); keep(on ? dropGoal(kept, id) : { where: { ...kept.where, [id]: kept.where[id] === 'easy' || !kept.where[id] ? 'effort' : kept.where[id] }, ...pickGoal(kept, id) }); }} />
    {goals.length ? <Part><Sentence role="sectionTitle" bits={['How is it today?']} />{goals.map((t) => <Arrive key={t.id} rise={10}><Tell role="sectionTitle" say={`I can ${low(t.name)} {${t.id}}.`} fills={{ [t.id]: { text: AT[kept.where[t.id] ?? 'effort'], panel: (close) => <Bank small one label="How it is now" testID={`at-${t.id}`} list={places(kept.where[t.id] ?? 'effort').filter((x) => x.id !== 'easy')} onPick={(x) => { keep({ where: { ...kept.where, [t.id]: x as Place }, began: { ...kept.began, [t.id]: { date: TODAY, place: x as Place } } }); close(); }} /> } }} /></Arrive>)}</Part> : null}
    <Sentence role="sectionTitle" bits={['Or', { id: 'own', text: 'something of my own', onPress: () => go('own-goal') }, '.']} />
    {left ? <Txt tone="soft">{`What is hard or sore for you is left out.${everything(kept).some((x) => upToThem(s, x)) ? ' What you’d rather skip can still be a goal if you add it yourself.' : ''}`}</Txt> : null}
  </Page>;
}
export function OwnGoal() {
  const { s } = useForm(), [kept] = useLearn(), [words, setWords] = useState(''), [like, setLike] = useState<string | null>(null), name = words.trim(), worry = worrying(words), fine = new Set(suitable(s).map((m) => m.id)), near = [...new Set([...name.toLowerCase().split(/\s+/).filter((x) => x.length > 3).flatMap((x) => searchMovements(movements, { query: x }).map((m) => m.id)), 'sit-to-stand', 'hip-hinge', 'step-up', 'wall-push-up', ...fine])].filter((id) => fine.has(id)).slice(0, 4), move = like && near.includes(like) ? like : near[0], id = `own-${kept.own.length + 1}`;
  const make = (): Kept => { const next: Kept = { ...kept, own: [...kept.own, { id, name: capital(name), move, helps: [], ask: 'Try it gently, or think of the last time you did it.', own: true }], where: { ...kept.where, [id]: 'effort' } }; return { ...next, ...pickGoal(next, id) }; };
  return <Shell list done="Make it a goal" before="I want to" word="" after="more easily" write={{ value: words, onChange: setWords, hint: 'lift my grandson', testID: 'own-words', most: 60 }} draft={name.length > 3 && move && !worry ? { said: 'It’s a goal now.', make: (f) => ({ ...f, areas: { ...f.areas, learn: make() } }) } : null}>
    {worry ? <Txt tone="care">Pain is worth a closer look. Ask a doctor or physical therapist before you train for this.</Txt> : name.length > 3 ? move ? <><Txt role="sectionTitle">Which movement is most like it?</Txt><Choices label="Movements" onPick={setLike} list={near.map((x) => ({ id: x, pic: x, text: nameOf(x), sub: helpFor(s, x) ?? undefined, on: x === move }))} /></> : <Txt tone="care">Every movement like this is hard or sore for you right now. It can wait.</Txt> : null}</Shell>;
}
export function LaterWord() {
  const { s } = useForm(), [kept] = useLearn(), next = nextWorkout(s), list = [...(next ? [{ id: next.date, text: 'before my next workout', sub: `${next.name}, ${longDay(next.date)}` }] : []), { id: addDays(TODAY, 7), text: 'in a week', sub: undefined }, { id: addDays(TODAY, 14), text: 'in two weeks', sub: undefined }], [to, setTo] = useState(list[0].id), on = list.find((x) => x.id === to)!;
  return <Shell lines before="Form asks how it feels" word={on.text} note="Nothing is lost by waiting." draft={{ said: `The check-in is on ${longDay(to)}, ${shortDate(to)}.`, make: (f) => ({ ...f, areas: { ...f.areas, learn: { ...kept, notBefore: to } } }) }}><Choices label="When" onPick={setTo} list={list.map((x) => ({ ...x, on: x.id === to }))} /></Shell>;
}

/* ---------------- a check-in ---------------- */

type Said = { feel?: Feel; place?: Place; words: string };
/** One thing at a time: what it was, what it is now, in one sentence that fills in. */
function Ask({ testID, id, said, hint, help, was, place, next, onNext, onSkip, onHurts, where }: { testID: string; id: string; said: string; hint?: string; help?: string; was?: Felt; place?: Place; next: string; onNext: (a: Said) => void; onSkip: () => void; onHurts: () => void; where: string }) {
  const { go } = useForm(), styles = useStyles(), { short, roomy } = useLook(), [feel, setFeel] = useState<Feel | undefined>(), [at, setAt] = useState<Place | undefined>(was ? place : undefined), [words, setWords] = useState(''), ready = was ? !!feel : place ? !!at : !!words.trim(), bits: Bit[] = [said, ...(was ? ['It feels', { id: 'feel', text: feel ? FEEL[feel] : 'how?', on: !feel, onPress: () => setFeel(undefined) } as Bit, 'next to last time.'] : [])];
  return <Page testID={testID} title={where} still root={false} action={<Button testID="ask-next" label={ready ? next : was ? 'Say how it feels' : 'Say how it is'} disabled={!ready} onPress={() => onNext({ feel, place: place ? at : undefined, words })} />}>
    {roomy ? null : <View style={[styles.stage, short && styles.stageShort]}><Person id={id} /></View>}
    <Sentence bits={bits} />{hint ? <Txt>{hint}</Txt> : null}{help ? <Txt tone="care">{help}</Txt> : null}
    {was ? <><Bank one label="How it feels" testID="feel" list={(['easier', 'same', 'harder'] as Feel[]).map((x) => ({ id: x, text: FEEL[x], on: x === feel }))} onPick={(x) => setFeel(x as Feel)} /><Txt tone="soft">{`Last time, ${shortDate(was.date)}: ${was.feel ? FEEL[was.feel] : was.place ? AT[was.place] : 'noted'}${was.words ? `. “${was.words}”` : ''}`}</Txt></> : null}
    {place && (feel || !was) ? <Arrive rise={12} style={styles.group}><Txt role="sectionTitle">So now I can do it</Txt><Bank one label="How I can do it now" testID="place" list={places(at)} onPick={(x) => setAt(x as Place)} /></Arrive> : null}
    {ready || !place ? <Arrive rise={12} style={styles.group}><Field label="In my own words" placeholder="Only if I like" value={words} onChangeText={setWords} testID="ask-words" /></Arrive> : null}
    {worrying(words) ? <Txt tone="care">Pain is worth a closer look. Leave this one alone until you know more.</Txt> : null}
    <Sentence role="sectionTitle" bits={[{ id: 'hurts', text: 'It hurts', onPress: onHurts }, 'or I’ll', { id: 'skip', text: 'skip it', onPress: onSkip }, '.']} />{worrying(words) ? <Button small kind="stop" label="When to get help" onPress={() => go('get-help')} /> : null}
  </Page>;
}
export function CheckIn({ p }: { p: Params }) {
  const { s, set, go, back } = useForm(), [kept, keep] = useLearn(), during = p.from === 'workout', moves = s.live?.moves ?? s.workouts.find((w) => w.date === TODAY)?.moves ?? [], held = useRef(false);
  const [list] = useState<Thing[]>(() => { const x = keptOf(s), due = dueGoals(s, during ? partsOf(moves) : undefined); return p.id ? [thingOf(x, p.id)].filter((t): t is Thing => !!t && canTry(s, t)) : due.length ? due : during || s.profile.onHold ? [] : x.goals.flatMap((id) => { const t = thingOf(x, id); return t && canTry(s, t) ? [t] : []; }); }), [at, setAt] = useState(0), [told, setTold] = useState<{ t: Thing; a: Said }[]>([]);
  // The workout waits while someone is here, and goes on when they leave.
  useEffect(() => { if (during && s.live && s.live.pausedAt === null) { held.current = true; set((f) => pause(f, Date.now())); } return () => { if (held.current) set((f) => resume(f, Date.now())); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const t = list[at], next = nextCheckIn(s, kept);
  if (!list.length) return <Page testID="check-in" title="Check-in" still action={<Button label="Close" onPress={back} />}><Sentence bits={['There is nothing to check today.']} /><Txt>{s.profile.onHold ? 'Your goals wait until someone has seen you.' : soreNow(s) ? `${soreNow(s)}: sore right now. Your goals wait, and keep their place.` : 'What is hard for you is left out.'}</Txt></Page>;
  if (t) { const said = answerOf(s, t); return <Ask key={t.id} testID="check-in" id={t.move} said={`I ${low(t.name)}.`} hint={said.is === 'rather' ? 'Think of the last time you did it.' : t.ask} help={said.help} was={feltOf(kept, t.id)[0]} place={kept.where[t.id] ?? 'effort'} where={list.length > 1 ? `${at + 1} of ${list.length}` : 'Check-in'} next={at < list.length - 1 ? 'Next' : 'Keep it'}
    onNext={(a) => { keep(checkedIn(kept, t.id, a)); setTold([...told, { t, a }]); setAt(at + 1); }} onSkip={() => (at === list.length - 1 && !told.length ? back() : setAt(at + 1))} onHurts={() => { setAt(at + 1); go('sore'); }} />; }
  const won = told.filter((x) => x.a.place === 'easy');
  return <Page testID="check-in" title="Check-in" still action={<Button testID="check-in-done" label={during && s.live ? 'On to the workout' : 'Done'} onPress={back} />}>
    <Sentence bits={[won.length ? `I can ${low(won[0].t.name)} easily now.` : told.length ? 'That’s noted.' : 'Another time, then.']} />
    <View>{told.map(({ t: x, a }, i) => <Line key={x.id} first={!i} pic={x.move} title={x.name} sub={[a.feel && capital(FEEL[a.feel]), a.place && AT[a.place], a.words].filter(Boolean).join(', ')} />)}</View>
    {told.some((x) => x.a.feel === 'harder') ? <Txt>Some days feel harder. Sleep, stress and a busy week all do that. Your plan stays as it is.</Txt> : null}{next && !s.live ? <Txt tone="soft">{`The next one is ${next <= TODAY ? 'when you like' : `on ${longDay(next)}, ${shortDate(next)}`}.`}</Txt> : null}</Page>;
}
export function FeltPage({ p }: { p: Params }) {
  const { s, go, back, say } = useForm(), [kept, keep] = useLearn(), day = s.live?.moves.some((m) => m.id === p.id) ? TODAY : p.date ?? s.sessions.find((x) => x.moves.some((m) => m.id === p.id))?.date ?? TODAY, was = feltOf(kept, p.id).find((x) => x.date !== day);
  if (!movementById[p.id]) return <Page testID="felt"><Sentence bits={['This movement isn’t here.']} /></Page>;
  return <Ask testID="felt" id={p.id} said={`${nameOf(p.id)}, ${sayDay(day).startsWith('T') || sayDay(day) === 'Yesterday' ? sayDay(day).toLowerCase() : sayDay(day)}.`} was={was} where="How it felt" next="Keep it" onSkip={back} onHurts={() => { back(); go('sore'); }} onNext={(a) => { const [now, ...rest] = addFelt(kept, p.id, a).felt!; keep({ felt: [{ ...now, date: day }, ...rest.filter((x) => !(x.of === p.id && x.date === day))] }); back(); say('Kept.'); }} />;
}
const useStyles = makeStyles(() => ({
  way: { flexDirection: 'row', gap: k.stepGap }, piece: { width: space.s16, ...k.step, backgroundColor: chart.rail }, reached: { backgroundColor: chart.now }, began: { backgroundColor: chart.bar },
  stage: { height: k.personShort, backgroundColor: wash.aqua, borderRadius: k.cornerRadius, overflow: 'hidden' }, stageShort: { height: k.picBig }, group: { gap: space.s12 },
}));
