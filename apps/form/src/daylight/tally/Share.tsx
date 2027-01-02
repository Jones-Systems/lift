// Sending a workout to a group, logging sets straight into it, and a trainer someone already knows.
import { useState } from 'react';
import { View } from 'react-native';
import { PRO } from '../../whole/areas/people/Trainer';
import { myGroups, proStart, YOU, type Message, type Pro, type Shared } from '../../whole/areas/people/groups';
import { mayChoose, whyNot } from '../../whole/core/care';
import { addDays, longDay, sayDay, shortDate, TODAY } from '../../whole/core/dates';
import { lastTime, logDone, nameOf, plannedFrom, plural, setSets, swapMove } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Facts, Params, PlannedMove, SetGoal, Workout } from '../../whole/core/types';
import { Button, Tap, Txt } from '../../whole/kit';
import { makeStyles, space } from '../../whole/look';
import { useOpen } from './glance';
import { Aside, Main, Name, OnOff, Round, SetMaker, Title, Type } from './more';
import { Act, Band, Big, Flat, Link, Part, Sets, Words } from './parts';
import { usePeople } from './People';
import { Finder } from './Rows';
import { sizes } from './tokens';

/* ---------------- a past workout ---------------- */

export function Share({ p }: { p: Params }) {
  const { s, back } = useForm(), open = useOpen(), styles = useStyles(), [kept, keep] = usePeople(), inside = myGroups(kept), past = s.sessions.slice(0, 5), [id, setId] = useState(s.sessions.find((x) => x.id === p.id)?.id ?? past[0]?.id), [to, setTo] = useState<string[]>(p.group ? [p.group] : inside.slice(0, 1).map((g) => g.id)), [note, setNote] = useState(''), [weights, setWeights] = useState(true), x = s.sessions.find((y) => y.id === id);
  if (!x || !inside.length) return <Flat testID="share"><Main><Title sub={x ? 'A workout can go to a group you are in.' : 'After your first workout you can send it to a group from here.'}>{x ? 'No group yet' : 'Nothing to share yet'}</Title>{x ? <Button label="Start or join a group" onPress={() => open('find-group')} style={styles.left} /> : null}</Main></Flat>;
  const moves = weights ? x.moves : x.moves.map((m) => ({ ...m, sets: m.sets.map((y) => ({ ...y, load: null })) })), log: Shared = { name: x.name, date: x.date, moves, noWeights: weights ? undefined : true }, names = inside.filter((g) => to.includes(g.id)).map((g) => g.name).join(' and ');
  const send = () => { back(); keep({ sent: [...kept.sent, ...to.map((group, i): Message => ({ id: `you-${kept.sent.length + i}`, group, from: YOU, day: TODAY, time: 'Now', text: note.trim(), log }))] }, `Shared with ${names}.`); };
  return <Flat testID="share"><Main gap="wide">
    <Title>Share a workout</Title>
    <Part title="Who gets it"><View>{inside.map((g) => { const on = to.includes(g.id); return <Tap key={g.id} role="checkbox" chosen={on} testID={`to-${g.id}`} label={g.name} onPress={() => setTo(on ? to.filter((y) => y !== g.id) : [...to, g.id])} style={styles.row}><Txt role="bodyStrong" style={styles.grow}>{g.name}</Txt><Round on={on} /></Tap>; })}</View></Part>
    {p.id ? null : <Words label="Which workout" testID="share-which" options={past.map((y) => ({ id: y.id, label: `${longDay(y.date).slice(0, 3)}, ${y.name}` }))} value={x.id} onChange={setId} />}
    <Part title={x.name} end={<Txt role="meta" tone="soft" digits>{shortDate(x.date)}</Txt>}><Txt role="meta" tone="soft">This is all they see.</Txt>{moves.map((m, i) => <View key={`${m.id}-${i}`} style={styles.move}><Txt role="bodyStrong">{nameOf(m.id)}</Txt><Sets id={m.id} sets={m.sets} kinds="done" box="small" /></View>)}<OnOff testID="share-weights" title="Show the weights" sub={weights ? undefined : 'They see sets and reps only'} on={weights} onChange={setWeights} /></Part>
    <View style={styles.move}><Type testID="share-note" label="Say something with it, if you like" sample="That one felt good" value={note} onChange={setNote} /><Button testID="share-send" label={to.length ? `Send to ${names}` : 'Choose who gets it'} disabled={!to.length} onPress={send} /></View>
  </Main></Flat>;
}

/* ---------------- sets logged into a chat ---------------- */

export function ChatLog({ p }: { p: Params }) {
  const { s, back, change } = useForm(), styles = useStyles(), [kept] = usePeople(), [move, setMove] = useState<string | null>(null), [sets, setMine] = useState<SetGoal[]>([]), group = myGroups(kept).find((g) => g.id === p.group) ?? myGroups(kept)[0];
  const recent = [...new Set([...s.favorites, ...s.sessions.slice(0, 6).flatMap((x) => x.moves.map((m) => m.id))])].filter((id) => mayChoose(s, id)).slice(0, 5), choose = (id: string) => { const loaded = plannedFrom(id).find; setMine((lastTime(s, id)?.sets ?? plannedFrom(id).sets).map((x) => ({ ...x, load: x.load ?? (loaded ? 5 : null) }))); setMove(id); };
  const save = () => { const moves = [{ id: move!, sets }]; back(); change(`Saved, and told to ${group.name}.`, (f) => { const logged = logDone(f, nameOf(move!), moves, Math.max(2, sets.length * 2)); return { ...logged, areas: { ...logged.areas, people: { ...kept, sent: [...kept.sent, { id: `you-${kept.sent.length}`, group: group.id, from: YOU, day: TODAY, time: 'Now', text: '', log: { name: nameOf(move!), date: TODAY, moves } }] } } }; }); };
  if (!group || s.profile.onHold) return <Flat testID="chat-log"><Main><Title>{group ? 'Your workouts are on hold' : 'No group yet'}</Title><Txt tone="soft">{group ? 'You can still write to the group. Logging opens again once a doctor says yes.' : 'Join a group first. Then you can log into it.'}</Txt></Main></Flat>;
  return <Flat testID="chat-log"><Main>{move ? <><Title sub={lastTime(s, move) ? 'Starts from your last time. Tap a set to change it.' : 'Tap a set to change it.'}>{nameOf(move)}</Title><SetMaker id={move} sets={sets} onChange={setMine} /><Txt role="meta" tone="soft">{`${plural(sets.length, 'set')}, kept in your numbers too.`}</Txt><Button testID="log-save" label={`Save and tell ${group.name}`} onPress={save} /><Link label="Another movement" onPress={() => setMove(null)} /></>
    : <><Title sub={`It goes to ${group.name} and into your numbers.`}>What did you do?</Title><Finder label="Movements" offers={recent.length ? recent : ['sit-to-stand', 'wall-push-up', 'bodyweight-squat'].filter((id) => mayChoose(s, id))} taken={[]} onPick={choose} /></>}</Main></Flat>;
}

/* ---------------- a trainer or therapist ---------------- */

type Idea = { id: string; move: string; to?: string; why: string; sets?: (m: PlannedMove) => SetGoal[]; use: (f: Facts, w: Workout, m: PlannedMove) => Facts; words: string };
/** Two sample suggestions. Each finds its movement in the plan as it is now, so an old one never changes the wrong thing. */
const IDEAS: Idea[] = [
  { id: 'steady', move: 'goblet-squat', why: 'Your last set dropped a rep two weeks in a row. Let’s make 25 feel easy first.', sets: (m) => m.sets.map(() => ({ reps: 10, load: 25 })), use: (f, w, m) => setSets(f, w.id, m.key, m.sets.map(() => ({ reps: 10, load: 25 }))), words: `${PRO.name}’s squat is in your plan.` },
  { id: 'bridge', move: 'dumbbell-hinge', to: 'glute-bridge', why: 'Your lower back has worked hard lately. This trains the same hips with no weight.', sets: () => [{ reps: 10, load: null }, { reps: 10, load: null }], use: (f, w, m) => swapMove(f, w.id, m.key, 'glute-bridge', `${PRO.name} suggested this.`), words: 'Glute bridge instead of Dumbbell deadlift.' },
];
const sees = [['plan', 'Your plan', 'Needed for suggestions'], ['workouts', 'Your workouts', 'Every set, with reps and weight'], ['sore', 'What is hard or sore for you', 'And what you were told to avoid']] as const;
export function Trainer() {
  const { s, change, say } = useForm(), styles = useStyles(), [kept, put] = usePeople(), pro = kept.trainer, [words, setWords] = useState(''), keep = (next: Partial<Pro>, said?: string) => put({ trainer: { ...pro, ...next } }, said), on = pro.stage === 'on', sent = pro.stage === 'sent';
  const see = <View>{sees.map(([id, title, sub]) => <OnOff key={id} testID={`pro-${id}`} title={title} sub={sub} on={pro[id]} onChange={(x) => keep({ [id]: x })} />)}</View>, never = <Txt tone="soft">They never see your group chats, your talks with Coach or your other health answers.</Txt>;
  if (!on) return <Flat testID="trainer"><Main gap="wide">
    <Title sub="Let a real person you know follow along and suggest changes. Nothing changes until you say yes.">Trainer or therapist</Title>
    {pro.stage === 'ended' ? <Aside tone="plain" icon="check">{`${PRO.name} can’t see anything now. Changes you said yes to stay in your plan.`}</Aside> : null}
    {sent ? <Part title="Send them this link"><Txt selectable role="bodyStrong">form.example/with/alex-5k2p</Txt><Txt role="meta" tone="soft">It works once, for one person, and stops after a week if nobody opens it.</Txt><View style={styles.acts}><Act testID="pro-copy" icon="copy" label="Copy the link" onPress={() => say('Link copied (sample).')} /><Act testID="pro-cancel" label="Cancel it" onPress={() => keep({ stage: 'none' }, 'The link no longer works.')} /></View><Link testID="pro-opens" label={`Preview: ${PRO.name} opens the link`} onPress={() => keep({ stage: 'on', answers: {} })} /></Part> : null}
    <Part title="What they can see">{see}</Part>
    <Part title="For how long"><Words label="For how long" testID="pro-months" options={[{ id: '1', label: '1 month' }, { id: '3', label: '3 months' }, { id: 'open', label: 'Until I stop' }]} value={pro.months} onChange={(months) => keep({ months })} />{never}</Part>
    {sent ? null : <View style={styles.move}><Txt tone="soft">Form doesn’t check who they are. Send the link only to someone you know.</Txt><Button testID="pro-link" label="Make a private link" disabled={!pro.plan && !pro.workouts && !pro.sore} onPress={() => keep({ stage: 'sent' })} /></View>}
  </Main></Flat>;
  const ideas = IDEAS.flatMap((idea) => { const w = s.workouts.filter((x) => !x.done && x.date >= TODAY).sort((a, b) => a.date.localeCompare(b.date)).find((x) => x.moves.some((m) => m.id === idea.move)); return !pro.answers[idea.id] && w && pro.plan ? [{ idea, w, m: w.moves.find((m) => m.id === idea.move)! }] : []; });
  const note = (text: string): Message => ({ id: `n-${pro.notes.length + 2}`, from: YOU, day: TODAY, time: 'Now', text }), write = () => { if (!words.trim()) return; keep({ notes: [...pro.notes, note(words.trim())] }); setWords(''); };
  const yes = ({ idea, w, m }: (typeof ideas)[number]) => change(idea.words, (f) => { const next = idea.use(f, w, m); return { ...next, areas: { ...next.areas, people: { ...kept, trainer: { ...pro, answers: { ...pro.answers, [idea.id]: 'used' } } } } }; });
  const notes = [{ id: 'n1', from: PRO.name, text: 'Good week. Tell me how the squats feel on Wednesday.', day: addDays(TODAY, -1) }, ...pro.notes];
  return <Flat testID="trainer"><Main gap="wide">
    <View style={styles.pro}><Name name={PRO.name} /><View style={styles.grow}><Big as={sizes.menu} accessibilityRole="header">{PRO.name}</Big><Txt tone="soft">{`${PRO.job}. A real person, not Coach.`}</Txt></View></View>
    {ideas.length ? ideas.map((x) => { const { idea, w, m } = x, to = idea.to ?? idea.move, no = idea.to && !mayChoose(s, idea.to); return <View key={idea.id} testID={`idea-${idea.id}`} style={styles.idea}>
      <Txt>{idea.why}</Txt><Txt role="meta" tone="soft">{`${w.name}, ${w.date === TODAY ? 'today' : longDay(w.date)}`}</Txt>
      <View style={styles.move}><Txt role="bodyStrong">{`Now: ${nameOf(m.id)}`}</Txt><Sets id={m.id} sets={m.sets} kinds="plan" box="small" /></View>
      {no ? <><Txt tone="care">{`Left out for now. ${whyNot(s, to) ?? 'It doesn’t suit you right now'}.${pro.sore ? '' : ` ${PRO.name} can’t see this.`}`}</Txt><Act testID={`tell-${idea.id}`} label={`Tell ${PRO.name}`} onPress={() => keep({ answers: { ...pro.answers, [idea.id]: 'left' }, notes: [...pro.notes, note('That one doesn’t suit me right now. Is there another?')] })} /></>
        : <><View style={styles.move}><Txt role="bodyStrong" tone="action">{`${PRO.name} says: ${nameOf(to)}`}</Txt><Sets id={to} sets={idea.sets!(m)} kinds="done" box="small" /></View>{idea.to && whyNot(s, idea.to) ? <Txt tone="soft">{`${whyNot(s, idea.to)}. It’s still yours to choose.`}</Txt> : null}<View style={styles.acts}><Button small testID={`use-${idea.id}`} label="Use it" onPress={() => yes(x)} /><Act testID={`leave-${idea.id}`} label="No thanks" onPress={() => keep({ answers: { ...pro.answers, [idea.id]: 'left' } }, 'Left as it was.')} /></View></>}
    </View>; }) : <Txt tone="soft">{pro.plan ? 'No suggestion waits for you.' : 'Turn on Your plan below to get suggestions.'}</Txt>}
    <Part title={`You and ${PRO.name}`}>{notes.map((n) => <View key={n.id} style={n.from === YOU ? styles.mine : undefined}><Txt role="meta" tone="soft">{`${n.from}, ${sayDay(n.day).toLowerCase()}`}</Txt><Txt>{n.text}</Txt></View>)}<Type testID="pro-say" label={`Write to ${PRO.name}`} sample="The squats felt steady this time" value={words} onChange={setWords} onSend={write} /></Part>
  </Main><Band><Part title={`What ${PRO.name} can see`}>{see}<Txt role="meta" tone="soft">{`${pro.months === 'open' ? 'Until you stop it' : `Until ${shortDate(addDays(TODAY, pro.months === '1' ? 30 : 90))}`}. Last looked yesterday.`}</Txt>{never}</Part><Act white testID="pro-end" tone="stop" label={`Stop sharing with ${PRO.name}`} onPress={() => put({ trainer: { ...proStart, stage: 'ended' } }, `${PRO.name} can’t see anything now.`)} /></Band></Flat>;
}
const useStyles = makeStyles(() => ({ grow: { flex: 1, minWidth: 0 }, left: { alignSelf: 'flex-start' }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: sizes.day1.minHeight }, move: { gap: space.s8 }, acts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s8 }, pro: { flexDirection: 'row', alignItems: 'center', gap: space.s16 }, idea: { gap: space.s12 }, mine: { paddingLeft: space.s40 } }));
