// The pages behind your people: what a group sees of you, starting or joining one, and the trainer or therapist you already know.
// Each is a stack of pairs: what it is about, or what they see, in the field, and what you can do about it beside it.
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Composer, Talking } from '../../whole/areas/people/Composer';
import { you } from '../../whole/areas/people/Crew';
import { usePeople } from '../../whole/areas/people/Group';
import { findGroup, friendsOf, fully, groups, hidden, isIn, moreGroups, peopleStart, proStart, YOU, type Pro, type Sees } from '../../whole/areas/people/groups';
import { PRO } from '../../whole/areas/people/Trainer';
import { helpFor, mayChoose, whyNot } from '../../whole/core/care';
import { addDays, longDay, sayDay, shortDate, TODAY } from '../../whole/core/dates';
import { nameOf, plural, sayMove, setSets, swapMove } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Facts, Params, PlannedMove, Workout } from '../../whole/core/types';
import { Arrive, Field, Icon, Toggle, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { Title, Way } from './Care';
import { Choices, Facing } from './Facing';
import { Flow, Line, Word } from './parts';
import { Button } from './Press';
import { useSeam } from './Stand';
import { k, sizes, tone } from './tokens';

/** A pair whose field is a little narrower, so a switch has room beside its words. */
function Pair({ tint, left, children, testID }: { tint: string; left: ReactNode; children: ReactNode; testID?: string }) { const { narrow } = useLook(), styles = useStyles(); return <Facing testID={testID} tint={tint} share={narrow ? k.pairNarrow : k.groupSide} left={<View style={styles.small}>{left}</View>}>{children}</Facing>; }
/** Switches line up with the words above and below them. */
const Near = ({ children }: { children: ReactNode }) => <View style={useStyles().near}>{children}</View>;
const Head = ({ children }: { children: string }) => <Txt role="sectionTitle" accessibilityRole="header">{children}</Txt>;

/* ---------------- one group ---------------- */

export function Manage({ p }: { p: Params }) {
  const { s, go, say } = useForm(), styles = useStyles(), { edge } = useSeam(), [kept, keep] = usePeople(), g = findGroup(kept, p.id);
  if (!g || !isIn(kept, g.id)) return <View testID="manage" style={styles.page}><Way /><Title>You’re not in this group</Title><View style={{ paddingHorizontal: edge }}><Word testID="find" label="Find a group" onPress={() => go('find-group')} /></View></View>;
  const sees = kept.sees[g.id] ?? hidden, muted = kept.muted.includes(g.id), set = (next: Partial<Sees>) => keep({ sees: { ...kept.sees, [g.id]: { ...sees, ...next } } }), friends = friendsOf(kept, g), blocked = g.friends.filter((f) => kept.blocked.includes(f.name));
  const me = you(s), seen = { ...me, name: s.profile.name || 'Your name', week: sees.week ? me.week : null, today: sees.started ? me.today : undefined }, code = `${g.name.replace(/[^a-z]/gi, '').slice(0, 5).toUpperCase() || 'FORM'}-2746`;
  return <View testID="manage" style={styles.page}><Way /><Flow testID="manage-scroll" inside={styles.flow}><Title>{g.name}</Title>
    <View style={styles.tight}><Pair tint={tone.work} left={<View accessible accessibilityLiveRegion="polite" accessibilityLabel={`They see: ${seen.name}. ${fully(seen)}`} testID="as-they-see"><Txt role="meta">What they see now</Txt><Txt role="exerciseTitle">{seen.name}</Txt><Txt>{fully(seen)}</Txt></View>}>
      <Near><Toggle testID="sees-started" title="When you start and finish" on={sees.started} onChange={(started) => set({ started })} /><Toggle testID="sees-week" title="How your week is going" sub="Like 1 of 3. Never a weight." on={sees.week} onChange={(week) => set({ week })} /></Near></Pair>
      <Txt role="meta" style={{ paddingHorizontal: edge }}>A workout is only shared when you send it. They never see your body weight, health answers or talks with Coach.</Txt></View>
    <Pair tint={tone.rest} left={<><Head>Messages</Head><Txt>{muted ? 'Quiet' : 'On'}</Txt></>}><Near><Toggle testID="mute" title="Tell me about new messages" sub={muted ? 'Quiet. You can still read them here.' : undefined} on={!muted} onChange={(on) => keep({ muted: on ? kept.muted.filter((x) => x !== g.id) : [...kept.muted, g.id] })} /></Near></Pair>
    <Pair tint={tone.today} left={<><Head>Ask someone in</Head><Txt role="bodyStrong" digits selectable testID="invite-code">{code}</Txt></>}><Txt>Send a friend this code. They choose what you see of them.</Txt><Word icon="copy" label="Copy the code" testID="invite-copy" onPress={() => say('Code copied (sample).')} /></Pair>
    <Pair tint={tone.more} left={<><Head>People</Head><Txt>{friends.length ? plural(friends.length + 1, 'person', 'people') : 'Only you so far'}</Txt></>}>
      {friends.map((f, i) => <Line key={f.id} first={!i} title={f.name} sub="Block or report" testID={`manage-${f.id}`} onPress={() => go('person', { id: f.id, group: g.id })} />)}
      {blocked.map((f) => <Line key={f.id} title={f.name} sub="Blocked. Tap to unblock" testID={`unblock-${f.id}`} right={null} onPress={() => keep({ blocked: kept.blocked.filter((x) => x !== f.name) }, `You and ${f.name} can see each other again.`)} />)}</Pair>
    <View style={{ paddingHorizontal: edge }}><Button kind="stop" icon="log-out" label={`Leave ${g.name}`} testID="leave-group" onPress={() => { go('people'); keep({ left: [...kept.left, g.id], joined: kept.joined.filter((x) => x !== g.id) }, `You left ${g.name}.`); }} /></View></Flow></View>;
}

export function FindGroup() {
  const { go, back } = useForm(), styles = useStyles(), { edge } = useSeam(), { narrow, roomy } = useLook(), [kept, keep] = usePeople(), [name, setName] = useState(''), [code, setCode] = useState(''), [wrong, setWrong] = useState(false), open = [...groups, ...moreGroups].filter((g) => (g.open || g.from || kept.left.includes(g.id)) && !isIn(kept, g.id));
  const make = () => { const id = `own-${kept.made.length + 1}`, called = name.trim(); if (!called) return; keep({ made: [...kept.made, { id, name: called, friends: [], messages: [] }], sees: { ...kept.sees, [id]: { started: true, week: false } } }); back(); go('group', { id }); };
  const enter = () => { const found = open.find((g) => g.id === 'sunday'); if (found && /^sunda-?2746$/i.test(code.trim())) go('join', { id: found.id }); else setWrong(true); };
  return <View testID="find-group" style={styles.page}><Way /><Flow testID="find-group-scroll" inside={styles.flow}><Title>Start or join a group</Title>
    <Facing tint={tone.today} left={<View style={styles.small}><Head>Start your own</Head><Txt>Friends, family, or people from work. Only people you ask can come in.</Txt></View>}><View style={styles.small}><Field label="Name of the group" value={name} onChangeText={setName} onSubmitEditing={make} maxLength={40} testID="group-name" /><Button label={narrow && !roomy ? 'Start it' : 'Start the group'} spoken="Start the group" testID="group-make" disabled={!name.trim()} onPress={make} /></View></Facing>
    <View style={styles.tight}><Facing tint={tone.work} left={<Head>Join with a code</Head>}><View style={styles.small}><Field hideLabel label="Code from a friend" placeholder={narrow || roomy ? 'Code' : 'Code from a friend'} autoCapitalize="characters" value={code} onChangeText={(x) => { setCode(x); setWrong(false); }} onSubmitEditing={enter} testID="group-code" /><Button kind="quiet" label="Look" testID="group-look" disabled={!code.trim()} onPress={enter} /></View></Facing>
      {wrong ? <Txt tone="care" accessibilityLiveRegion="polite" style={{ paddingHorizontal: edge }}>No group has that code. Check it with your friend. In this preview, try SUNDA-2746.</Txt> : null}</View>
    {open.length ? <Facing tint={tone.more} left={<View style={styles.small}><Head>Groups you can join</Head><Txt role="meta">A person at Form looks after the open groups.</Txt></View>}>{open.map((g, i) => <Line key={g.id} first={!i} testID={`open-${g.id}`} title={g.name} sub={`${g.about ?? ''} ${plural(g.friends.length, 'person', 'people')}.`.trim()} onPress={() => go('join', { id: g.id })} />)}</Facing> : null}</Flow></View>;
}

/* ---------------- a trainer or therapist ---------------- */

type Idea = { id: string; move: string; /** The movement it asks for, when it is another one. */ to?: string; why: string; now: (m: PlannedMove, f: Facts) => { id: string; says: string; words: string; update: (f: Facts, w: Workout) => Facts } | null };
/** The same two sample suggestions as in the shared page, which keeps them to itself. */
const IDEAS: readonly Idea[] = [
  { id: 'steady', move: 'goblet-squat', why: 'Your last set dropped a rep two weeks in a row. Let’s make 25 feel easy first.', now: (m, f) => { const sets = m.sets.map(() => ({ reps: 10, load: 25 })); return { id: m.id, says: sayMove({ ...m, sets }, f.profile.units), words: 'Dana’s squat is in your plan.', update: (x, w) => setSets(x, w.id, m.key, sets) }; } },
  { id: 'bridge', move: 'dumbbell-hinge', to: 'glute-bridge', why: 'Your lower back has worked hard lately. This trains the same hips with no weight.', now: (m, f) => (mayChoose(f, 'glute-bridge') ? { id: 'glute-bridge', says: '2 sets, 10 reps', words: 'Glute bridge instead of Dumbbell deadlift.', update: (x, w) => swapMove(x, w.id, m.key, 'glute-bridge', 'Dana suggested this.') } : null) },
];
const usePro = () => { const [kept, keep] = usePeople(); return { pro: kept.trainer, keep: (next: Partial<Pro>, words?: string) => keep({ trainer: { ...kept.trainer, ...next } }, words) }; };
export function Trainer() { const { pro } = usePro(); return pro.stage === 'on' ? <With /> : <Before />; }

function SeesPro({ title, sub }: { title: string; sub?: string }) {
  const { pro, keep } = usePro();
  return <Pair tint={tone.work} left={<><Head>{title}</Head>{sub ? <Txt role="meta">{sub}</Txt> : null}</>}><Near><Toggle testID="pro-plan" title="Your plan" sub="Needed for suggestions" on={pro.plan} onChange={(plan) => keep({ plan })} /><Toggle testID="pro-workouts" title="Your workouts" sub="Every set, with reps and weight" on={pro.workouts} onChange={(workouts) => keep({ workouts })} /><Toggle testID="pro-sore" title="What is hard or sore for you" sub="And what you were told to avoid" on={pro.sore} onChange={(sore) => keep({ sore })} /></Near></Pair>;
}
const Never = () => <Pair tint={tone.more} left={<><Icon name="lock" tone="action" /><Head>They never see</Head></>}><Txt>Your group chats, your talks with Coach, or your other health answers.</Txt></Pair>;

function Before() {
  const { say } = useForm(), { pro, keep } = usePro(), styles = useStyles(), { edge } = useSeam(), sent = pro.stage === 'sent';
  return <View testID="trainer" style={styles.page}><Way /><Flow testID="trainer-scroll" inside={styles.flow}><View><Title>Trainer or therapist</Title><Txt style={{ paddingHorizontal: edge }}>Let a real person you know follow along and suggest changes. Nothing changes until you say yes.</Txt></View>
    {pro.stage === 'ended' ? <Pair tint={tone.today} left={<><Icon name="check" tone="action" /><Head>{`${PRO.name} can’t see anything now`}</Head></>}><Txt>Changes you said yes to stay in your plan.</Txt></Pair> : null}
    {sent ? <Arrive><Facing tint={tone.today} left={<Head>Send this link to your trainer</Head>}><View style={styles.small}><Txt role="meta">It works once, for one person. It stops after a week if nobody opens it.</Txt><Button small icon="copy" label="Copy link" testID="pro-copy" onPress={() => say('Link copied (sample).')} /><Button small kind="quiet" label="Cancel it" testID="pro-cancel" onPress={() => keep({ stage: 'none' }, 'The link no longer works.')} /></View></Facing><View style={{ paddingHorizontal: edge, paddingTop: space.s8 }}><Txt role="bodyStrong" selectable>form.example/with/alex-5k2p</Txt><Word label="Preview: Dana opens the link" testID="pro-opens" onPress={() => keep({ stage: 'on', answers: {} })} /></View></Arrive> : null}
    <SeesPro title="What they can see" />
    <Pair tint={tone.rest} left={<Head>For how long</Head>}><Choices testID="pro-months" label="For how long" options={[{ id: '1', label: '1 month' }, { id: '3', label: '3 months' }, { id: 'open', label: 'Until I stop' }]} value={[pro.months]} onPick={(months) => keep({ months })} /></Pair>
    <Never />
    {sent ? null : <View style={[styles.small, { paddingHorizontal: edge }]}><Txt>Form doesn’t check who they are. Only send the link to someone you know.</Txt><Button label="Make a private link" testID="pro-link" disabled={!pro.plan && !pro.workouts && !pro.sore} onPress={() => keep({ stage: 'sent' })} /></View>}</Flow></View>;
}
/** What they suggest beside what is planned, then what they wrote beside what you wrote. */
function With() {
  const { s, change } = useForm(), { pro, keep } = usePro(), styles = useStyles(), { edge } = useSeam(), { roomy } = useLook(), [words, setWords] = useState(''), [talking, setTalking] = useState(false), { units } = s.profile;
  const until = pro.months === 'open' ? 'Until you stop it' : `Until ${shortDate(addDays(TODAY, pro.months === '1' ? 30 : 90))}`, ideas = IDEAS.flatMap((idea) => { const w = s.workouts.filter((x) => !x.done).sort((a, b) => a.date.localeCompare(b.date)).find((x) => x.moves.some((m) => m.id === idea.move)); return !pro.answers[idea.id] && w && pro.plan ? [{ idea, w, m: w.moves.find((m) => m.id === idea.move)! }] : []; });
  const answered = Object.keys(pro.answers).length, notes = [{ id: 'n1', from: PRO.name, text: 'Good week. Tell me how the squats feel on Wednesday.', day: addDays(TODAY, -1) }, ...pro.notes], note = (text: string) => [...pro.notes, { id: `n-${pro.notes.length + 2}`, from: YOU, day: TODAY, time: 'Now', text }];
  const write = (text: string) => { keep({ notes: note(text) }); setWords(''); setTalking(false); };
  const yes = (idea: Idea, w: Workout, done: NonNullable<ReturnType<Idea['now']>>) => change(done.words, (f) => { const next = done.update(f, w); return { ...next, areas: { ...next.areas, people: { ...peopleStart, ...next.areas.people, trainer: { ...pro, answers: { ...pro.answers, [idea.id]: 'used' } } } } }; });
  const said = (n: (typeof notes)[number]) => <View key={n.id}><Txt role="meta">{`${n.from}, ${sayDay(n.day).toLowerCase()}`}</Txt><Txt role={n.from === YOU ? 'body' : 'bodyStrong'}>{n.text}</Txt></View>, mine = notes.filter((n) => n.from === YOU);
  return <View testID="trainer" style={styles.page}><Way /><Flow testID="trainer-scroll" inside={styles.flow}><View><Title>{PRO.name}</Title><View style={{ paddingHorizontal: edge }}><Txt role="bodyStrong">{PRO.job}</Txt><Txt role="meta">A real person, not Coach</Txt></View></View>
    {ideas.length ? ideas.map(({ idea, w, m }, i) => { const next = idea.now(m, s), care = next && idea.to ? helpFor(s, idea.to) ?? (whyNot(s, idea.to) ? `${whyNot(s, idea.to)}. It’s still yours to choose.` : null) : null; return <View key={idea.id} testID={`idea-${idea.id}`} style={styles.tight}>
      <View style={{ paddingHorizontal: edge }}>{i ? null : <Head>{`${PRO.name} suggests`}</Head>}<Txt role="meta">{`${w.name}, ${w.date === TODAY ? 'today' : longDay(w.date)}`}</Txt><Txt>{`“${idea.why}”`}</Txt></View>
      <Facing tint={i % 2 ? tone.rest : tone.today} left={<><Txt role="meta">Now</Txt><Txt role="bodyStrong">{nameOf(m.id)}</Txt><Txt role="meta">{sayMove(m, units)}</Txt></>}>{next ? <View style={styles.becomes}>{roomy ? null : <Pic id={next.id} box={sizes.pic} plain />}<View style={styles.grow}><Txt role="meta" tone="action">{PRO.name}</Txt><Txt role="bodyStrong">{nameOf(next.id)}</Txt><Txt role="meta">{next.says}</Txt></View></View> : <Txt tone="care">{`Left out for now. ${whyNot(s, idea.to ?? idea.move) ?? 'It doesn’t suit you right now'}.${pro.sore ? '' : ` ${PRO.name} can’t see this.`}`}</Txt>}</Facing>
      {care ? <Txt style={{ paddingHorizontal: edge }}>{care}</Txt> : null}
      <View style={[styles.acts, roomy && styles.tall, { paddingHorizontal: edge }]}>{next ? <><Button fill={!roomy} small label="Use it" testID={`use-${idea.id}`} onPress={() => yes(idea, w, next)} /><Button fill={!roomy} small kind="quiet" label="No thanks" testID={`leave-${idea.id}`} onPress={() => keep({ answers: { ...pro.answers, [idea.id]: 'left' } }, 'Left as it was.')} /></>
        : <Button small kind="quiet" label={`Tell ${PRO.name}`} testID={`tell-${idea.id}`} onPress={() => keep({ answers: { ...pro.answers, [idea.id]: 'left' }, notes: note('That one doesn’t suit me right now. Is there another?') })} />}</View></View>; })
      : <Pair tint={tone.today} left={<Head>Suggestions</Head>}><Txt>{pro.plan ? `Nothing waits for you.${answered ? ` You answered ${answered}.` : ''}` : 'Turn on Your plan below to get suggestions.'}</Txt></Pair>}
    <View style={styles.tight}><Facing tint={tone.more} left={<View style={styles.small}>{notes.filter((n) => n.from !== YOU).map(said)}</View>}><View style={styles.small}>{mine.length ? mine.map(said) : <><Txt role="meta">You</Txt><Txt>Nothing yet. Write below.</Txt></>}</View></Facing>
      <View style={{ paddingHorizontal: edge }}>{talking ? <Talking testID="pro" sample="The squats felt steady this time" onSend={write} onClose={() => setTalking(false)} /> : <Composer testID="pro" label={`Write to ${PRO.name}`} value={words} onChange={setWords} onSend={write} onTalk={() => setTalking(true)} />}</View></View>
    <SeesPro title={`What ${PRO.name} can see`} sub={`${until}. Last looked at Monday’s workout, yesterday.`} />
    <Never />
    <View style={{ paddingHorizontal: edge }}><Button kind="stop" label={`Stop sharing with ${PRO.name}`} testID="pro-end" onPress={() => keep({ ...proStart, stage: 'ended' }, `${PRO.name} can’t see anything now.`)} /></View></Flow></View>;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, flow: { gap: space.s20 }, tight: { gap: space.s8 }, small: { gap: space.s8 }, near: { marginHorizontal: -space.s12, marginVertical: -space.s4 }, becomes: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: k.faceRow }, acts: { flexDirection: 'row', gap: space.s12 }, tall: { flexDirection: 'column' },
}));
