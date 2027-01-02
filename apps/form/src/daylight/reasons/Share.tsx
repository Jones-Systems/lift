// A workout told to a group, always as a log. And a real trainer or therapist, who suggests and never decides.
import { useState } from 'react';
import { View } from 'react-native';
import { movementById, searchMovements, movements } from '../../movements/data/movements';
import { Composer, Talking } from '../../whole/areas/people/Composer';
import { usePeople } from '../../whole/areas/people/Group';
import { groupName, myGroups, peopleStart, proStart, YOU, type Message, type PeopleKept, type Pro, type Shared } from '../../whole/areas/people/groups';
import { PRO } from '../../whole/areas/people/Trainer';
import { helpFor, mayChoose, whyNot } from '../../whole/core/care';
import { addDays, longDay, sayDay, shortDate, TODAY } from '../../whole/core/dates';
import { lastTime, logDone, nameOf, perSide, plannedFrom, plural, setSets, swapMove } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { DoneMove, Facts, Params, PlannedMove, SetGoal, Workout } from '../../whole/core/types';
import { Button, Field, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Inside, Line, MoveLine, Pill, Pills, Sets } from './parts';
import { Band, Mark, OneOf, Pile } from './Pile';
import { Log } from './People';
import { SetSliders } from './sliders';
import { onDay } from './times';

const told = (kept: PeopleKept, to: readonly string[], log: Shared, text: string): Message[] => [...kept.sent, ...to.map((group, i): Message => ({ id: `you-${kept.sent.length + i}`, group, from: YOU, day: TODAY, time: 'Now', text, log }))];
const sayGroups = (kept: PeopleKept, to: readonly string[]) => (to.length === 1 ? groupName(to[0], kept) : plural(to.length, 'group'));

/** A past workout, to one group or several. What they will read stands right there. */
export function Share({ p }: { p: Params }) {
  const { s, back, go } = useForm(), { roomy } = useLook(), [kept, keep] = usePeople(), inside = myGroups(kept), past = s.sessions.slice(0, 4), [id, setId] = useState(s.sessions.find((x) => x.id === p.id)?.id ?? past[0]?.id), [to, setTo] = useState<string[]>(p.group ? [p.group] : inside.slice(0, 1).map((g) => g.id)), [note, setNote] = useState(''), [weights, setWeights] = useState(true);
  const x = s.sessions.find((y) => y.id === id); if (!x) return <Inside testID="share-sheet"><Txt>Nothing to share yet. After your first workout you can send it to a group from here.</Txt></Inside>;
  if (!inside.length) return <Inside testID="share-sheet"><Txt>A workout can go to a group you are in. You have none yet.</Txt><Button label="Start or join a group" onPress={() => go('find-group')} /></Inside>;
  const log: Shared = { name: x.name, date: x.date, noWeights: weights ? undefined : true, moves: weights ? x.moves : x.moves.map((m) => ({ ...m, sets: m.sets.map((y) => ({ ...y, load: null })) })) };
  return <Inside testID="share-sheet" foot={<Button label={to.length ? (roomy ? 'Send' : `Send to ${sayGroups(kept, to)}`) : 'Choose a group'} testID="share-send" disabled={!to.length} onPress={() => { back(); keep({ sent: told(kept, to, log, note.trim()) }, `Shared with ${sayGroups(kept, to)}.`); }} />}>
    {inside.length > 1 || !to.length ? <Pills>{inside.map((g) => <Pill key={g.id} testID={`to-${g.id}`} icon={to.includes(g.id) ? 'check' : undefined} label={g.name} on={to.includes(g.id)} onPress={() => setTo(to.includes(g.id) ? to.filter((y) => y !== g.id) : [...to, g.id])} />)}</Pills> : null}
    {p.id || past.length < 2 ? null : <OneOf label="Which workout" testID="past" value={id ?? null} options={past.map((y) => ({ id: y.id, label: `${y.name}, ${shortDate(y.date)}` }))} onChange={setId} quiet />}
    <View><Txt role="button">{x.name}</Txt><Txt role="meta" tone="soft">{`${sayDay(x.date)}. This is all they see.`}</Txt></View><Log bare log={{ ...log, noWeights: undefined }} />
    <Mark role="switch" testID="share-weights" title="Show the weights" sub={weights ? null : 'They see sets and reps only'} on={weights} last onPress={() => setWeights(!weights)} />
    <Field hideLabel label="Say something with it" placeholder="Say something with it, if you like" value={note} onChangeText={setNote} testID="share-note" />
  </Inside>;
}
export function ChatAdd({ p }: { p: Params }) {
  const { s, go } = useForm(), last = s.sessions[0];
  return <Inside testID="chat-add-sheet"><View><Line testID="add-share" title="Share a past workout" sub={last ? `Like ${last.name.toLowerCase()}, ${onDay(last.date)}` : 'After your first workout'} onPress={() => go('share', { group: p.group })} /><Line testID="add-log" title="Log sets now" sub="Saved for you, and told to the group" last onPress={() => go('chat-log', { group: p.group })} /></View></Inside>;
}
/** Sets logged straight into a chat. They start from the last time, so most people only tap Save. */
export function ChatLog({ p }: { p: Params }) {
  const { s, back, change } = useForm(), [kept] = usePeople(), [move, setMove] = useState<string | null>(null), [sets, setThem] = useState<SetGoal[]>([]), [on, setOn] = useState<number | null>(null), [query, setQuery] = useState(''), name = groupName(p.group, kept);
  const recent = [...new Set([...s.favorites, ...s.sessions.slice(0, 6).flatMap((x) => x.moves.map((m) => m.id))])].filter((id) => mayChoose(s, id)).slice(0, 5), list = query.trim() ? searchMovements(movements, { query }).filter((m) => mayChoose(s, m.id)).map((m) => m.id) : recent.length ? recent : ['sit-to-stand', 'wall-push-up', 'bodyweight-squat'].filter((id) => mayChoose(s, id));
  if (s.profile.onHold) return <Inside testID="chat-log-sheet"><Txt>Your workouts are on hold. You can still write to the group. Logging opens again once a doctor says yes.</Txt></Inside>;
  const choose = (id: string) => { const loaded = plannedFrom(id).find; setThem((lastTime(s, id)?.sets ?? plannedFrom(id).sets).map((x) => ({ ...x, load: x.load ?? (loaded ? 5 : null) }))); setMove(id); };
  if (!move) return <Inside testID="chat-log-sheet"><Field hideLabel label="Find a movement" placeholder="Find a movement" value={query} onChangeText={setQuery} testID="log-search" />{list.length ? <View>{list.map((id, i) => <MoveLine key={id} id={id} testID={`log-${id}`} sub={lastTime(s, id) ? `Last time, ${onDay(lastTime(s, id)!.date)}` : movementById[id].loadLabel} plain last={i === list.length - 1} onPress={() => choose(id)} />)}</View> : <Txt>No movement by that name that suits you now. Try a part of the body, like legs or back.</Txt>}</Inside>;
  const save = () => { const moves: DoneMove[] = [{ id: move, sets }]; back(); change(`Saved, and told to ${name}.`, (f) => { const logged = logDone(f, nameOf(move), moves, Math.max(2, sets.length * 2)); return { ...logged, areas: { ...logged.areas, people: { ...kept, sent: told(kept, [p.group], { name: nameOf(move), date: TODAY, moves }, '') } } }; }); };
  return <Inside testID="chat-log-sheet" foot={<Button label="Save and send" testID="log-save" onPress={save} />}>
    <MoveLine id={move} last sub={`${lastTime(s, move) ? 'Starts from your last time' : 'What did you do?'}${perSide(move) ? '. Each side' : ''}`} right={<Pill testID="log-other" label="Another" onPress={() => { setMove(null); setOn(null); }} />} />
    <View><Sets id={move} sets={sets} now={on ?? undefined} onPick={(i) => setOn(on === i ? null : i)} />{on !== null && sets[on] ? <SetSliders testID="log" id={move} set={sets[on]} onChange={(next) => setThem(sets.map((x, n) => (n === on ? next : x)))} /> : null}</View>
    <Pills><Pill testID="log-more" icon="plus" label="One set more" onPress={() => { if (sets.length < 8) setThem([...sets, { ...sets[sets.length - 1] }]); }} />{sets.length > 1 ? <Pill testID="log-fewer" icon="minus" label="One set fewer" onPress={() => { setOn(null); setThem(sets.slice(0, -1)); }} /> : null}</Pills>
  </Inside>;
}

/* ---------------- a trainer or therapist ---------------- */

type Done = { sets: SetGoal[]; id: string; words: string; update: (f: Facts, w: Workout) => Facts };
type Idea = { id: string; move: string; /** The movement it asks for, when it is another one. */ to?: string; why: string; now: (m: PlannedMove, f: Facts) => Done | null };
/** Two sample suggestions. Each finds its movement in the plan as it is now, so an old one never changes the wrong thing. */
const IDEAS: Idea[] = [
  { id: 'steady', move: 'goblet-squat', why: 'Your last set dropped a rep two weeks in a row. Let’s make 25 feel easy first.', now: (m) => { const sets = m.sets.map(() => ({ reps: 10, load: 25 })); return { sets, id: m.id, words: `${PRO.name}’s squat is in your plan.`, update: (x, w) => setSets(x, w.id, m.key, sets) }; } },
  { id: 'bridge', move: 'dumbbell-hinge', to: 'glute-bridge', why: 'Your lower back has worked hard lately. This trains the same hips with no weight.', now: (m, f) => (mayChoose(f, 'glute-bridge') ? { sets: [{ reps: 10, load: null }, { reps: 10, load: null }], id: 'glute-bridge', words: 'Glute bridge instead of Dumbbell deadlift.', update: (x, w) => swapMove(x, w.id, m.key, 'glute-bridge', `${PRO.name} suggested this.`) } : null) },
];
const usePro = () => { const [kept, keep] = usePeople(), pro = kept.trainer; return { pro, keep: (next: Partial<Pro>, words?: string) => keep({ trainer: { ...pro, ...next } }, words) }; };
const MONTHS = [{ id: '1' as const, label: '1 month' }, { id: '3' as const, label: '3 months' }, { id: 'open' as const, label: 'Until I stop' }];
/** What they may read. The same three before and after. */
function Sees() {
  const { pro, keep } = usePro();
  return <View><Mark role="switch" testID="pro-plan" title="Your plan" sub="Needed for suggestions" on={pro.plan} onPress={() => keep({ plan: !pro.plan })} /><Mark role="switch" testID="pro-workouts" title="Your workouts" sub="Every set, with reps and weight" on={pro.workouts} onPress={() => keep({ workouts: !pro.workouts })} /><Mark role="switch" testID="pro-sore" title="What is hard or sore for you" sub="And what you were told to avoid" on={pro.sore} last onPress={() => keep({ sore: !pro.sore })} /></View>;
}
const NEVER = 'They never see your group chats, your talks with Coach, or your other health answers.';
export function Trainer() { const { pro } = usePro(); return pro.stage === 'on' ? <With /> : <Before />; }
function Before() {
  const { say } = useForm(), { pro, keep } = usePro(), sent = pro.stage === 'sent';
  return <Pile testID="trainer" title="A trainer or therapist" intro="Someone you already work with can follow along and suggest changes. Nothing changes until you say yes.">
    {pro.stage === 'ended' ? <Band tone="leaf" title={`${PRO.name} can’t see anything now`} sub="Changes you said yes to stay in your plan." /> : null}
    {sent ? <Band tone="sun" title="Send them this link"><Txt role="button" selectable>form.example/with/alex-5k2p</Txt><Txt>It works once, for one person. It stops after a week if nobody opens it.</Txt><Pills><Pill ground testID="pro-copy" icon="copy" label="Copy" onPress={() => say('Link copied (sample).')} /><Pill ground testID="pro-cancel" label="Cancel it" onPress={() => keep({ stage: 'none' }, 'The link no longer works.')} /><Pill ground testID="pro-opens" label={`Preview: ${PRO.name} opens it`} onPress={() => keep({ stage: 'on', answers: {} })} /></Pills></Band> : null}
    <Band tone="aqua" title="They see"><Sees /><Txt role="meta">{NEVER}</Txt></Band>
    <Band title="For how long"><OneOf quiet label="For how long" testID="pro-months" options={MONTHS} value={pro.months} onChange={(months) => keep({ months })} /><Txt tone="soft">Form doesn’t check who they are. Only send the link to someone you know.</Txt>{/* Last, so what they see and for how long is read first. */}{sent ? null : <Button label="Make a private link" testID="pro-link" disabled={!pro.plan && !pro.workouts && !pro.sore} onPress={() => keep({ stage: 'sent' })} />}</Band>
  </Pile>;
}
function With() {
  const { s, change } = useForm(), styles = useStyles(), { pro, keep } = usePro(), [words, setWords] = useState(''), [talking, setTalking] = useState(false), until = pro.months === 'open' ? 'Until you stop it' : `Until ${shortDate(addDays(TODAY, pro.months === '1' ? 30 : 90))}`;
  const ideas = IDEAS.flatMap((idea) => { const w = s.workouts.filter((x) => !x.done).sort((a, b) => a.date.localeCompare(b.date)).find((x) => x.moves.some((m) => m.id === idea.move)); return !pro.answers[idea.id] && w && pro.plan ? [{ idea, w, m: w.moves.find((m) => m.id === idea.move)! }] : []; });
  const notes = [{ id: 'n1', from: PRO.name, text: 'Good week. Tell me how the squats feel on Wednesday.', day: addDays(TODAY, -1) }, ...pro.notes], note = (text: string) => ({ id: `n-${pro.notes.length + 2}`, from: YOU, day: TODAY, time: 'Now', text });
  const write = (text: string) => { keep({ notes: [...pro.notes, note(text)] }); setWords(''); setTalking(false); };
  const yes = (idea: Idea, w: Workout, done: Done) => change(done.words, (f) => { const next = done.update(f, w); return { ...next, areas: { ...next.areas, people: { ...peopleStart, ...next.areas.people, trainer: { ...pro, answers: { ...pro.answers, [idea.id]: 'used' } } } } }; });
  return <Pile testID="trainer" title={PRO.name} intro={`${PRO.job}. A real person, not Coach.`}>
    {ideas.map(({ idea, w, m }, i) => { const next = idea.now(m, s), why = next && idea.to ? helpFor(s, idea.to) ?? (whyNot(s, idea.to) ? `${whyNot(s, idea.to)}. It’s still yours to choose.` : null) : null; return <Band key={idea.id} testID={`idea-${idea.id}`} tone={i % 2 ? 'sun' : 'aqua'} title={next && next.id !== m.id ? `${nameOf(next.id)} instead?` : `A change to your ${nameOf(m.id).toLowerCase()}?`} move={next?.id} live={!i}>
      <Txt>{`“${idea.why}”`}</Txt>
      {next ? <><View style={next.id === m.id ? styles.pair : styles.notes}><View style={styles.side}><Txt role="meta" tone="soft">{next.id === m.id ? 'Now' : nameOf(m.id)}</Txt><Sets small id={m.id} sets={m.sets} /></View><View style={styles.side}><Txt role="bodyStrong">{next.id === m.id ? PRO.name : nameOf(next.id)}</Txt><Sets small id={next.id} sets={next.sets} /></View></View>{why ? <Txt role="meta">{why}</Txt> : null}
        <Txt role="meta">{`${w.name}, ${w.date === TODAY ? 'today' : longDay(w.date)}.`}</Txt><Pills><Pill ground testID={`use-${idea.id}`} icon="check" label="Use it" onPress={() => yes(idea, w, next)} /><Pill ground testID={`leave-${idea.id}`} label="No thanks" onPress={() => keep({ answers: { ...pro.answers, [idea.id]: 'left' } }, 'Left as it was.')} /></Pills></>
        : <><Txt>{`Left out for now. ${whyNot(s, idea.to ?? idea.move) ?? 'It doesn’t suit you right now'}.${pro.sore ? '' : ` ${PRO.name} can’t see this.`}`}</Txt><Pills><Pill ground testID={`tell-${idea.id}`} label={`Tell ${PRO.name}`} onPress={() => keep({ answers: { ...pro.answers, [idea.id]: 'left' }, notes: [...pro.notes, note('That one doesn’t suit me right now. Is there another?')] })} /></Pills></>}</Band>; })}
    {ideas.length ? null : <Band tone="aqua" title="Nothing waits for you" sub={pro.plan ? null : 'Turn on your plan below to get suggestions.'} />}
    <Band title={`You and ${PRO.name}`}><View style={styles.notes}>{notes.map((n) => <View key={n.id}><Txt role="meta" tone="soft">{`${n.from === YOU ? s.profile.name || YOU : n.from}, ${onDay(n.day)}`}</Txt><Txt>{n.text}</Txt></View>)}</View>
      {talking ? <Talking testID="pro" sample="The squats felt steady this time" onSend={write} onClose={() => setTalking(false)} /> : <Composer testID="pro" label={`Write to ${PRO.name}`} value={words} onChange={setWords} onSend={write} onTalk={() => setTalking(true)} />}</Band>
    <Band tone="leaf" title={`${PRO.name} sees`}><Sees /><Txt role="meta">{`${until}. Last looked at Monday’s workout, yesterday. ${NEVER}`}</Txt><Button kind="stop" label={`Stop sharing with ${PRO.name}`} testID="pro-end" onPress={() => keep({ ...proStart, stage: 'ended' }, `${PRO.name} can’t see anything now.`)} /></Band>
  </Pile>;
}
const useStyles = makeStyles(({ roomy }) => ({ pair: { flexDirection: roomy ? 'column' : 'row', gap: space.s16 }, side: { ...(roomy ? {} : { flexGrow: 1 }), minWidth: 0 }, notes: { gap: space.s12 } }));
