// Around a group: what it sees, who is in it, joining and leaving, one person, one message. And a trainer someone already knows, kept apart from Coach.
import { useState } from 'react';
import { View } from 'react-native';
import { useCheer, you } from '../../whole/areas/people/Crew';
import { aboutStart, usualDays } from '../../whole/areas/people/about';
import { Face } from '../../whole/areas/people/Face';
import { findGroup, friendsOf, fully, groups, hidden, isIn, messagesOf, moreGroups, movedToday, peopleStart, proStart, sayNames, YOU, type Pro, type Sees } from '../../whole/areas/people/groups';
import { PRO } from '../../whole/areas/people/Trainer';
import { helpFor, limitIds, limitWord, mayChoose, sayPlace, soreSpots, whyNot } from '../../whole/core/care';
import { addDays, longDay, sayDay, shortDate, TODAY } from '../../whole/core/dates';
import { nameOf, plural, sayMove, setSets, swapMove } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Facts, Params, PlannedMove, Workout } from '../../whole/core/types';
import { Arrive, Button, Buttons, IconButton, Txt } from '../../whole/kit';
import { makeStyles, space } from '../../whole/look';
import { wash } from '../shared/tokens';
import { HARD } from './Body';
import { Bank } from './controls';
import { Line, Page, Part } from './page';
import { Invite, saySees, usePeople } from './People';
import { capital, low, sayList, Sentence, type Bit } from './say';
import { Shell } from './Shell';
import { Tell } from './Tell';
import { k } from './tokens';

const SEES = [{ id: 'started', text: 'when I start' }, { id: 'week', text: 'how my week goes' }] as const;
const SeesBank = ({ value, onChange }: { value: Sees; onChange: (x: Sees) => void }) => <Bank small label="What they see of you" testID="sees" list={SEES.map((x) => ({ ...x, on: value[x.id] }))} onPick={(id) => onChange({ ...value, [id]: !value[id as 'week'] })} />;
/** The very line the others read, as it changes. */
function AsSeen({ sees }: { sees: Sees }) {
  const { s } = useForm(), me = you(s), seen = { ...me, name: s.profile.name || 'Your name', week: sees.week ? me.week : null, today: sees.started ? me.today : undefined };
  return <View testID="as-they-see"><Txt tone="soft">This is how you look to them:</Txt><Line first left={<Face box="small" name={seen.name} week={seen.week} on={movedToday(seen)} />} title={seen.name} sub={fully(seen)} /></View>;
}
export function Manage({ p }: { p: Params }) {
  const { home, go } = useForm(), [kept, keep] = usePeople(), g = findGroup(kept, p.id); if (!g || !isIn(kept, g.id)) return <Page testID="manage"><Sentence bits={['I’m not in this group.']} /></Page>;
  const sees = kept.sees[g.id] ?? hidden, muted = kept.muted.includes(g.id), blocked = g.friends.filter((f) => kept.blocked.includes(f.name));
  return <Page testID="manage" title={g.name}>
    <Tell start={p.open} say="They see {sees}." fills={{ sees: { text: saySees(sees), panel: () => <SeesBank value={sees} onChange={(x) => keep({ sees: { ...kept.sees, [g.id]: x } })} /> } }} />
    <AsSeen sees={sees} /><Txt>A workout is only shared when you send it. They never see your body weight, your health answers or what you ask Coach.</Txt>
    <Part><Sentence role="sectionTitle" bits={['New messages', { id: 'mute', text: muted ? 'stay quiet' : 'ring', hint: muted ? 'Lets them ring' : 'Makes them quiet', onPress: () => keep({ muted: muted ? kept.muted.filter((x) => x !== g.id) : [...kept.muted, g.id] }) }, 'on my phone.']} /></Part>
    <Part><Invite group={g} /></Part>
    {g.friends.length ? <Part><Sentence role="sectionTitle" bits={['Who is here']} /><View>{friendsOf(kept, g).map((f, i) => <Line key={f.id} first={!i} testID={`manage-${f.id}`} left={<Face box="tiny" name={f.name} />} title={f.name} onPress={() => go('person', { id: f.id, group: g.id })} />)}{blocked.map((f) => <Line key={f.id} title={f.name} sub="Blocked" right={<Button small kind="quiet" label="Unblock" testID={`unblock-${f.id}`} onPress={() => keep({ blocked: kept.blocked.filter((x) => x !== f.name) }, `You and ${f.name} can see each other again.`)} />} />)}</View></Part> : null}
    <Part><Sentence role="sectionTitle" bits={['I want to', { id: 'leave', text: 'leave this group', hint: 'You can join again', onPress: () => { home('people'); keep({ left: [...kept.left, g.id], joined: kept.joined.filter((x) => x !== g.id) }, `You left ${g.name}.`); } }, '.']} /></Part>
  </Page>;
}

/* ---------------- one person, one message ---------------- */

const REASONS = ['advice that could hurt someone', 'unkind or rude', 'selling something', 'something else'];
function Report({ about, onSend }: { about: string; onSend: () => void }) {
  const [reason, setReason] = useState<string | null>(null);
  return <Arrive rise={12} style={{ gap: space.s16 }}><Sentence role="sectionTitle" bits={[`What is wrong with ${about}?`]} /><Bank small one label="Reason" testID="reason" list={REASONS.map((text, i) => ({ id: `${i}`, text, on: reason === `${i}` }))} onPick={setReason} /><Txt>A person at Form reads it. They aren’t told who sent it. If someone is in danger, call 911 first.</Txt><Button label="Send the report" kind="stop" testID="report-send" disabled={!reason} onPress={onSend} /></Arrive>;
}
const useBlock = () => { const { back } = useForm(), [kept, keep] = usePeople(); return (name: string) => { back(); keep({ blocked: [...kept.blocked, name] }, `${name} is blocked. They aren’t told.`); }; };
export function Person({ p }: { p: Params }) {
  const { back, say } = useForm(), [kept] = usePeople(), [report, setReport] = useState(false), block = useBlock(), { sent, cheer } = useCheer(), f = findGroup(kept, p.group)?.friends.find((x) => x.id === p.id);
  if (!f) return <Page testID="person"><Sentence bits={['This person isn’t in the group.']} /></Page>;
  const now = f.today === 'doing' ? 'is working out now' : f.today === 'done' ? 'is done for today' : f.today === 'resting' ? 'is resting today' : '', week = f.week ? f.week.done ? `has done ${f.week.done} of ${f.week.of} this week` : `has ${f.week.of} planned this week` : '', said = [now, week].filter(Boolean).join(', and ');
  return <Page testID="person" title="Someone in your group" action={<Button testID="person-cheer" kind={sent(f) ? 'quiet' : 'main'} icon={sent(f) ? 'check' : 'heart'} disabled={sent(f)} label={sent(f) ? 'Cheer sent' : `Cheer ${f.name}`} onPress={() => cheer(f)} />}>
    <Face name={f.name} week={f.week} on={movedToday(f)} live={f.today === 'doing'} /><Sentence bits={[`${f.name} ${said || 'keeps their week private'}.`]} />
    <Part><Sentence role="sectionTitle" bits={['I want to', { id: 'block', text: `block ${f.name}`, hint: 'You stop seeing each other', onPress: () => block(f.name) }, 'or', { id: 'report', text: `report ${f.name}`, on: report, onPress: () => setReport(!report) }, '.']} /><Txt tone="soft">Blocking means you stop seeing each other, in every group. They aren’t told.</Txt>{report ? <Report about={f.name} onSend={() => { back(); say('Report sent (sample). Thank you.'); }} /> : null}</Part>
  </Page>;
}
export function MessagePage({ p }: { p: Params }) {
  const { back } = useForm(), [kept, keep] = usePeople(), [report, setReport] = useState(false), block = useBlock(), g = findGroup(kept, p.group), m = g ? messagesOf(kept, g).find((x) => x.id === p.id) : undefined;
  if (!m) return <Page testID="message"><Sentence bits={['This message is gone.']} /></Page>;
  if (m.from === YOU) return <Page testID="message" title="Something you said"><Sentence bits={[`“${m.text || m.log?.name}”`]} /><Button kind="stop" testID="delete-message" label="Delete it for everyone" onPress={() => { back(); keep({ sent: kept.sent.filter((x) => x.id !== m.id) }, 'Message deleted.'); }} /></Page>;
  return <Page testID="message" title={`${m.from} said`}><Sentence bits={[`“${m.text || m.log?.name}”`]} /><Sentence role="sectionTitle" bits={['I want to', { id: 'report', text: 'report this', on: report, hint: 'You won’t see it again', onPress: () => setReport(!report) }, 'or', { id: 'block', text: `block ${m.from}`, hint: 'You stop seeing each other', onPress: () => block(m.from) }, '.']} />{report ? <Report about="this message" onSend={() => { back(); keep({ reported: [...kept.reported, m.id] }, 'Reported and hidden (sample).'); }} /> : null}</Page>;
}

/* ---------------- joining and starting ---------------- */

export function FindGroup() {
  const { go } = useForm(), [kept] = usePeople(), open = [...groups, ...moreGroups].filter((g) => (g.open || g.from || kept.left.includes(g.id)) && !isIn(kept, g.id));
  return <Page testID="find-group" title="Start or join a group">
    <Sentence bits={['I’ll', { id: 'make', text: 'start a group', onPress: () => go('word', { kind: 'group-name' }) }, 'or', { id: 'code', text: 'use a code', hint: 'From a friend', onPress: () => go('word', { kind: 'group-code' }) }, '.']} /><Txt>Friends, family, people from work. Only people you ask can come in.</Txt>
    {open.length ? <Part><Sentence role="sectionTitle" bits={['Or join one of these']} /><View>{open.map((g, i) => <Line key={g.id} first={!i} testID={`open-${g.id}`} left={<Face box="small" name={g.name} />} title={g.name} sub={`${g.about ?? ''} ${plural(g.friends.length, 'person', 'people')}.${g.from ? ` ${g.from} asked you in.` : ''}`.trim()} onPress={() => go('join', { id: g.id })} />)}</View><Txt tone="soft">A person at Form looks after the open groups.</Txt></Part> : null}
  </Page>;
}
export function GroupName() {
  const [kept] = usePeople(), [name, setName] = useState(''), called = name.trim(), id = `own-${kept.made.length + 1}`;
  return <Shell list done="Start the group" before="I start a group called" word="" write={{ value: name, onChange: setName, hint: 'its name', testID: 'group-name', most: 40 }} note="Next you get a code to send to people." draft={called ? { said: `${called} is ready. Ask someone in.`, make: (f) => ({ ...f, areas: { ...f.areas, people: { ...kept, made: [...kept.made, { id, name: called, friends: [], messages: [] }], sees: { ...kept.sees, [id]: { started: true, week: false } } } } }) } : null}><Bank small one label="Ideas" testID="idea" list={['Our mornings', 'Family', 'After work'].map((x) => ({ id: x, text: x, on: x === name }))} onPick={setName} /></Shell>;
}
export function GroupCode() {
  const { go, back } = useForm(), [kept] = usePeople(), [code, setCode] = useState(''), right = /^sunda-?2746$/i.test(code.trim()) && !isIn(kept, 'sunday');
  return <Shell list done="Use the code" before="The code from my friend is" word="" write={{ value: code, onChange: setCode, hint: 'the code', testID: 'group-code', most: 14 }} note="In this preview, try SUNDA-2746." draft={null}>{right ? <Arrive rise={12}><Line first testID="code-found" left={<Face box="small" name="S" />} title="Sunday lifters" sub="Tap to have a look before you join" onPress={() => { back(); go('join', { id: 'sunday' }); }} /></Arrive> : code.trim().length > 7 ? <Txt tone="care" accessibilityLiveRegion="polite">No group has that code. Check it with your friend.</Txt> : null}</Shell>;
}
export function Join({ p }: { p: Params }) {
  const { back, go, change } = useForm(), [kept] = usePeople(), [sees, setSees] = useState<Sees>(hidden), g = findGroup(kept, p.id);
  if (!g) return <Page testID="join"><Sentence bits={['This group is gone.']} /></Page>;
  if (isIn(kept, g.id)) return <Page testID="join" title={g.name} action={<Button label="Open it" onPress={() => { back(); go('group', { id: g.id }); }} />}><Sentence bits={[`I’m in ${g.name}.`]} /></Page>;
  const join = () => { back(); change(`You’re in ${g.name}.`, (f) => ({ ...f, areas: { ...f.areas, people: { ...kept, joined: [...kept.joined.filter((x) => x !== g.id), g.id], left: kept.left.filter((x) => x !== g.id), sees: { ...kept.sees, [g.id]: sees } } } })); go('group', { id: g.id }); };
  return <Page testID="join" title={g.from ? `${g.from} asked you in` : 'An open group'} action={<Button label={`Join ${g.name}`} testID="join-yes" onPress={join} />}>
    <Tell start="sees" say={`I join ${g.name}, and they see {sees}.`} fills={{ sees: { text: saySees(sees), panel: () => <SeesBank value={sees} onChange={setSees} /> } }} />
    <AsSeen sees={sees} /><Part><Txt role="sectionTitle">{g.about}</Txt><Txt>{`${sayNames(g.friends.map((f) => f.name), 4)} are here.`}</Txt>{g.open ? <Txt tone="soft">This is an open group, so you may not know the people. You can block or report anyone.</Txt> : null}</Part>
  </Page>;
}

/* ---------------- a trainer someone already knows ---------------- */

type Idea = { id: string; move: string; to?: string; why: string; now: (m: PlannedMove, f: Facts) => { move: PlannedMove; words: string; update: (f: Facts, w: Workout) => Facts } | null };
/** Two sample ideas. Each looks for its movement in the plan as it is now, so an old one never changes the wrong thing. */
const IDEAS: Idea[] = [
  { id: 'steady', move: 'goblet-squat', why: 'Your last set dropped a rep two weeks in a row. Let’s make 25 feel easy first.', now: (m) => { const sets = m.sets.map(() => ({ reps: 10, load: 25 })); return { move: { ...m, sets }, words: `${PRO.name}’s squat is in your plan.`, update: (x, w) => setSets(x, w.id, m.key, sets) }; } },
  { id: 'bridge', move: 'dumbbell-hinge', to: 'glute-bridge', why: 'Your lower back has worked hard lately. This trains the same hips with no weight.', now: (m, f) => (mayChoose(f, 'glute-bridge') ? { move: { ...m, id: 'glute-bridge', sets: [{ reps: 10, load: null }, { reps: 10, load: null }] }, words: 'Glute bridge is in your plan.', update: (x, w) => swapMove(x, w.id, m.key, 'glute-bridge', `${PRO.name} suggested this.`) } : null) },
];
const READS = [{ id: 'plan', text: 'my plan' }, { id: 'workouts', text: 'my workouts' }, { id: 'sore', text: 'what is hard or sore' }] as const, LONG: Record<Pro['months'], string> = { 1: 'for a month', 3: 'for three months', open: 'until I stop it' };
export function Trainer() {
  const { s, go, say, change } = useForm(), [kept, keepAll] = usePeople(), styles = useStyles(), pro = kept.trainer, keep = (x: Partial<Pro>, words?: string) => keepAll({ trainer: { ...pro, ...x } }, words), on = pro.stage === 'on', reads = READS.filter((x) => pro[x.id]), none = !reads.length;
  const fills = { reads: { text: none ? 'nothing yet' : sayList(reads.map((x) => x.text)), panel: () => <Bank small label="What they see" testID="pro" list={READS.map((x) => ({ ...x, on: pro[x.id] }))} onPick={(x) => keep({ [x]: !pro[x as 'plan'] })} /> }, long: { text: LONG[pro.months], panel: (close: () => void) => <Bank small one label="For how long" testID="months" list={(['1', '3', 'open'] as const).map((x) => ({ id: x, text: LONG[x], on: pro.months === x }))} onPick={(x) => { keep({ months: x as '1' }); close(); }} /> } };
  const never = <Txt tone="soft">They never see your groups, what you ask Coach, or your other health answers.</Txt>;
  if (!on) return <Page testID="trainer" title="A trainer or therapist" action={pro.stage === 'sent' ? <Button testID="pro-copy" label="Copy the link" onPress={() => say('Link copied (sample).')} /> : <Button testID="pro-link" label="Make a private link" disabled={none} onPress={() => keep({ stage: 'sent' })} />}>
    {pro.stage === 'ended' ? <Txt role="bodyStrong" tone="action">{`${PRO.name} can’t see anything now. Changes you said yes to stay in your plan.`}</Txt> : null}
    <Tell say="A trainer I know sees {reads}, {long}." fills={fills} /><Txt>A real person, not Coach. They can suggest changes, and nothing changes until you say yes.</Txt>{never}
    {pro.stage === 'sent' ? <Arrive rise={12} style={styles.link}><Txt role="sectionTitle" selectable>form.example/with/alex-5k2p</Txt><Txt>It works once, for one person, and stops after a week.</Txt><Buttons><Button fill small kind="quiet" testID="pro-preview" label="See it accepted (sample)" onPress={() => keep({ ...pro, stage: 'on', answers: {} })} /><Button fill small kind="plain" testID="pro-cancel" label="Cancel it" onPress={() => keep({ stage: 'none' }, 'The link no longer works.')} /></Buttons></Arrive> : <Txt tone="soft">Form doesn’t check who they are. Only send the link to someone you know.</Txt>}</Page>;
  const ideas = IDEAS.flatMap((idea) => { const w = s.workouts.filter((x) => !x.done).sort((a, b) => a.date.localeCompare(b.date)).find((x) => x.moves.some((m) => m.id === idea.move)); return !pro.answers[idea.id] && w && pro.plan ? [{ idea, w, m: w.moves.find((m) => m.id === idea.move)! }] : []; }), notes = [{ id: 'n1', from: PRO.name, text: 'Good week. Tell me how the squats feel on Wednesday.', day: addDays(TODAY, -1) }, ...pro.notes];
  const yes = (idea: Idea, w: Workout, done: NonNullable<ReturnType<Idea['now']>>) => change(done.words, (f) => { const next = done.update(f, w); return { ...next, areas: { ...next.areas, people: { ...peopleStart, ...next.areas.people, trainer: { ...pro, answers: { ...pro.answers, [idea.id]: 'used' } } } } }; });
  return <Page testID="trainer" title={`${PRO.job}, a real person`} action={<Button testID="pro-write" kind="quiet" label={`Write to ${PRO.name}`} onPress={() => go('word', { kind: 'write', group: 'pro' })} />}>
    <Sentence bits={[ideas.length ? `${PRO.name} has ${ideas.length === 1 ? 'an idea' : 'two ideas'} for my plan.` : `${PRO.name} has no new ideas for me.`]} />
    {ideas.map(({ idea, w, m }) => { const next = idea.now(m, s), help = idea.to ? helpFor(s, idea.to) : undefined; return <View key={idea.id} testID={`idea-${idea.id}`} style={styles.idea}><Txt role="sectionTitle">{`“${idea.why}”`}</Txt>
      {next ? <><View><Line first pic={next.move.id} title={next.move.id === m.id ? nameOf(m.id) : `${nameOf(next.move.id)} instead of ${low(nameOf(m.id))}`} sub={capital(sayMove(next.move, s.profile.units))} /><Txt role="meta" tone="soft">{`Now: ${low(sayMove(m, s.profile.units))}. ${w.name}, ${w.date === TODAY ? 'today' : longDay(w.date)}.`}</Txt></View>{help ? <Txt>{help}</Txt> : null}<Buttons><Button fill testID={`use-${idea.id}`} label="Yes, use it" onPress={() => yes(idea, w, next)} /><Button fill kind="quiet" testID={`leave-${idea.id}`} label="No thanks" onPress={() => keep({ answers: { ...pro.answers, [idea.id]: 'left' } }, 'Left as it was.')} /></Buttons></>
        : <><Txt tone="care">{`Left out for now. ${whyNot(s, idea.to ?? idea.move) ?? 'It doesn’t suit you right now'}.`}</Txt><Button small kind="quiet" testID={`tell-${idea.id}`} label={`Tell ${PRO.name}`} style={styles.left} onPress={() => keep({ answers: { ...pro.answers, [idea.id]: 'left' }, notes: [...pro.notes, { id: `n-${pro.notes.length + 2}`, from: YOU, day: TODAY, time: 'Now', text: 'That one doesn’t suit me right now. Is there another?' }] })} /></>}</View>; })}
    <Part><Sentence role="sectionTitle" bits={['What we said']} /><View>{[...notes].reverse().map((n, i) => <Line key={n.id} first={!i} left={<Face box="tiny" name={n.from === YOU ? s.profile.name || YOU : n.from} on={n.from === YOU} />} title={n.text} sub={`${n.from}, ${sayDay(n.day).toLowerCase()}`} />)}</View></Part>
    <Part><Tell role="sectionTitle" say={`${PRO.name} sees {reads}, {long}.`} fills={fills} />{pro.months === 'open' ? null : <Txt tone="soft">{`That is until ${shortDate(addDays(TODAY, pro.months === '1' ? 30 : 90))}.`}</Txt>}{never}<Sentence role="sectionTitle" bits={['I want to', { id: 'pro-end', text: 'stop sharing', hint: 'They see nothing from then on', onPress: () => keep({ ...proStart, stage: 'ended' }, `${PRO.name} can’t see anything now.`) }, '.']} /></Part>
  </Page>;
}

/* ---------------- what Coach knows ---------------- */

export function AboutYou() {
  const { s, go, mine } = useForm(), [kept, keep] = mine('coach', aboutStart), spots = soreSpots(s), hard = limitIds.filter((x) => limitWord(s, x)), usual = usualDays(s), join = (all: Bit[]): Bit[] => all.flatMap((x, i) => [...(i ? [i === all.length - 1 ? 'and' : ','] : []), x]);
  return <Page testID="about-you" title="What Coach knows about you" action={<Button testID="about-add" label="Tell it something" onPress={() => go('word', { kind: 'note' })} />}>
    <Sentence bits={[`Coach knows ${plural(kept.notes.length, 'thing')} I told it.`]} />
    <View>{kept.notes.map((note, i) => <Line key={`${i}-${note}`} first={!i} testID={`note-${i}`} title={note} onPress={() => go('word', { kind: 'note', i: `${i}` })} right={<IconButton bare icon="trash-2" tone="soft" label={`Delete: ${note}`} testID={`forget-${i}`} onPress={() => keep({ notes: kept.notes.filter((_, n) => n !== i) }, 'Deleted. Coach won’t use it.')} />} />)}</View>
    <Part><Sentence role="sectionTitle" bits={spots.length ? ['It goes easy on my', ...join(spots.map((x) => ({ id: `spot-${x.place}`, text: sayPlace(x).replace('your ', ''), onPress: () => go('spot', { spot: x.id }) }))), '.'] : ['It knows of', { id: 'sore', text: 'nothing sore', onPress: () => go('sore') }, '.']} />
      <Sentence role="sectionTitle" bits={hard.length ? ['It works around', ...join(hard.map((x) => ({ id: `hard-${x}`, text: HARD[x], onPress: () => go('limits') }))), '.'] : [{ id: 'hard', text: 'Nothing', onPress: () => go('limits') }, 'is hard for me.']} />
      <Sentence role="sectionTitle" bits={['It', { id: 'notice', text: kept.notice ? 'learns' : 'doesn’t learn', hint: kept.notice ? 'Stops it' : 'Lets it', onPress: () => keep({ notice: !kept.notice }) }, 'from my workouts.']} />{kept.notice && usual ? <Txt tone="soft">{usual}</Txt> : null}</Part>
    <Txt tone="soft">Coach is an AI. It uses what is here, your plan and the sets you log. It never sees your groups or what you and a trainer write.</Txt>
  </Page>;
}
export function NoteWord({ p }: { p: Params }) {
  const { mine } = useForm(), [kept] = mine('coach', aboutStart), at = p.i === undefined ? -1 : Number(p.i), was = kept.notes[at] ?? '', [words, setWords] = useState(was), text = words.trim();
  return <Shell list done="Keep it" before="Coach should know that" word="" write={{ value: words, onChange: setWords, hint: 'write it your way', testID: 'note-words' }} note="Something hurts, or is hard for you? Say that in My body, so your plan follows it too." draft={text && text !== was ? { said: 'Coach will keep that in mind.', make: (f) => ({ ...f, areas: { ...f.areas, coach: { ...kept, notes: at < 0 ? [...kept.notes, text] : kept.notes.map((x, i) => (i === at ? text : x)) } } }) } : null}><View /></Shell>;
}

const useStyles = makeStyles(({ c }) => ({ left: { alignSelf: 'flex-start' }, link: { gap: space.s12, backgroundColor: wash.aqua, marginHorizontal: -k.gutter, paddingHorizontal: k.gutter, paddingVertical: space.s20 }, idea: { gap: space.s12, borderTopWidth: k.hair, borderTopColor: c.line, paddingTop: space.s20 } }));
