// Everyone at once. The group's faces, who is training this minute, then what was said and shared, in the order it happened. Writing stays at the bottom.
// What they see of you is yours to turn on, one thing at a time, and it starts with nothing.
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { TODAY } from '../../whole/core/dates';
import { plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { groups as starting, hidden, isIn, messagesOf, moreGroups, YOU, type Group as GroupOf, type Message, type Sees } from '../../whole/areas/people/groups';
import { Arrive, Button, Field, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useShowing } from '../../whole/place';
import { Log, Mine, aboutLog } from './Entry';
import { Face, FaceStack } from './Faces';
import { Lane } from './Lane';
import { Below, bigTitle, Line, Link, Links, Paper, Part, Switch } from './parts';
import { anyone, block, DANA, farOf, nth, saidIn, sayNow, seesOf, setsOf, unblock, useCrew, useSlowly, withKept, withPeople, type Pal, type Shared } from './people';
import { Pick, Picks, Points, Top } from './pieces';
import { Replies } from './Replies';
import { Write } from './Say';
import { box, face, fade, part, text, wash } from './tokens';

const code = (g: GroupOf) => `${g.name.replace(/[^a-z]/gi, '').slice(0, 5).toUpperCase() || 'FORM'}-2746`;

export function Group({ p }: { p: Params }) {
  const { s, go, change } = useForm(), { people, groups, group: first, put, keep, palsOf } = useCrew(), styles = useStyles(), { roomy } = useLook(), g = groups.find((x) => x.id === p.id) ?? first;
  if (!g) return <Start />;
  const pals = palsOf(g), asked = moreGroups.filter((x) => x.from && !isIn(people, x.id) && !people.declined.includes(x.id)), on = people.trainer.stage === 'on';
  const send = (said: string) => { const sent: Message = { id: `you-${people.sent.length}`, group: g.id, from: YOU, day: TODAY, time: 'Now', text: said }; change('Sent.', (f) => withPeople(f, { sent: [...people.sent, sent], read: [...new Set([...people.read, g.id])] })); };
  return <Paper testID="people" footer={pals.length ? <Write testID="chat" label={`Write to ${g.name}`} sample="Two sets in and the legs are awake" onSend={send} left={<IconButton icon="share" label="Share one of your workouts" testID="group-share" onPress={() => go('share', { group: g.id })} />} /> : undefined} under={<>
    {asked.map((x) => <View key={x.id} testID={`asked-${x.id}`} style={styles.asked}><Txt role="bodyStrong">{`${x.from} asked you to join ${x.name}`}</Txt><Txt tone="soft">{`${x.about} ${x.friends.length} people.`}</Txt><Links><Link label="Have a look" testID={`look-${x.id}`} onPress={() => go('join', { id: x.id })} /><Link tone="soft" label="No thanks" testID={`decline-${x.id}`} onPress={() => put('Gone. Nobody is told.', { declined: [...people.declined, x.id] })} /></Links></View>)}
    {pals.length ? <Stream g={g} pals={pals} /> : <Invite g={g} />}
    <Part title={on ? 'Someone you work with' : 'A trainer or therapist'}><Line last testID="people-trainer" left={on ? <Face pal={DANA} /> : <View style={styles.pro}><Icon name="user-round" tone="action" /></View>} title={on ? DANA.name : 'Let someone you work with follow along'} sub={on ? 'Physical therapist' : people.trainer.stage === 'sent' ? 'Your link is waiting to be opened' : 'They see only what you choose. Nothing changes until you say yes.'} right={<Icon name="chevron-right" tone="soft" box={size.iconSmall} />} onPress={() => go('trainer')} /></Part>
  </>}>
    <Names groups={groups} on={g.id} onPick={(id) => keep({ group: id })} />
    {g.about && !roomy ? <Txt tone="soft" style={styles.about}>{g.about}</Txt> : null}
    <View testID="everyone" style={styles.faces}><Person me name={s.profile.name || 'You'} sub={sayMine(seesOf(people, g.id))} onPress={() => go('group-manage', { id: g.id })} testID="all-me" />{pals.map((x) => <Person key={x.id} pal={x} all={pals} name={x.name} sub={sayNow(x)} onPress={() => go('friend', { id: x.id })} testID={`all-${x.id}`} />)}</View>
    <Moving pals={pals} />
    <Links><Link icon="plus" label="Ask someone in" testID="group-invite" onPress={() => go('group-manage', { id: g.id, part: 'invite' })} /><Link icon={shows(seesOf(people, g.id)) ? 'eye' : 'eye-off'} label="What they see of you" testID="group-manage" onPress={() => go('group-manage', { id: g.id })} /></Links>
  </Paper>;
}
const shows = (x: Sees) => x.started || x.week, sayMine = (x: Sees) => (x.started && x.week ? 'Starts and week' : x.started ? 'Your starts' : x.week ? 'Your week' : 'Name only');
/** The names of your groups, large, as the way between them. */
function Names({ groups, on, onPick }: { groups: readonly GroupOf[]; on: string; onPick: (id: string) => void }) {
  const styles = useStyles(), { roomy } = useLook(), { go } = useForm();
  return <View style={styles.names}><ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.grow} contentContainerStyle={styles.namesIn}>{groups.map((g) => <Tap key={g.id} role="tab" testID={`group-${g.id}`} chosen={g.id === on} label={g.name} onPress={() => onPick(g.id)} style={styles.nameTap}><Txt role={roomy ? 'bodyStrong' : g.id === on ? 'pageTitle' : 'sectionTitle'} tone={g.id === on ? 'ink' : 'soft'} numberOfLines={1} accessibilityRole={g.id === on ? 'header' : undefined} style={styles.nameWords}>{g.name}</Txt></Tap>)}</ScrollView><IconButton icon="plus" label="Start or join a group" testID="group-new" onPress={() => go('find-group')} /></View>;
}
function Person({ pal, me, all, name, sub, onPress, testID }: { pal?: Pal; me?: boolean; all?: readonly Pal[]; name: string; sub: string; onPress: () => void; testID: string }) {
  const styles = useStyles(), { roomy } = useLook(), now = pal?.today === 'doing';
  return <Tap testID={testID} label={`${name}, ${sub}`} onPress={onPress} style={styles.person}><Face pal={pal} me={me} all={all} of={face.all} done={pal?.today === 'done'} /><View style={roomy ? styles.grow : styles.mid}><Txt role={roomy ? 'bodyStrong' : 'meta'} numberOfLines={1} style={styles.strong}>{me ? 'You' : name}</Txt><Txt role="caption" tone={now ? 'ink' : 'soft'} style={roomy ? undefined : styles.center}>{sub}</Txt></View></Tap>;
}
/** Everyone training this minute, each on their own line. */
function Moving({ pals }: { pals: readonly Pal[] }) {
  const styles = useStyles(), { go } = useForm(), on = pals.filter((p) => p.going), now = useSlowly(useShowing() && on.length > 0); if (!on.length) return null;
  return <View testID="moving" style={styles.moving}><Txt role="bodyStrong">{on.length > 1 ? `${on.length} are training now` : `${on[0].name} is training now`}</Txt>{on.map((p) => { const far = farOf(p, now); return <Tap key={p.id} testID={`lane-${p.id}`} label={`${p.name}, ${nth(far.at)} movement, ${far.done} of ${far.all} sets`} onPress={() => go('friend', { id: p.id })}><Lane groups={setsOf(p)} done={far.done} rider={<Face pal={p} all={pals} of={face.lane} />} label={`${p.name}, ${far.done} of ${far.all} sets`} /><Txt role="caption" tone="soft">{`${p.going!.name}, since ${p.going!.since}`}</Txt></Tap>; })}</View>;
}

/* ---------------- what was said and shared ---------------- */

type Bit = { id: string; day: string; at: number; who?: Pal; time: string; said?: Message & { replies: { id: string; from: string; text: string }[] }; log?: Shared };
const minutes = (t?: string) => { const m = t?.match(/^(\d+):(\d+) (AM|PM)$/); return m ? (Number(m[1]) % 12) * 60 + Number(m[2]) + (m[3] === 'PM' ? 720 : 0) : t === 'Now' ? 1441 : 720; };
function Stream({ g, pals }: { g: GroupOf; pals: readonly Pal[] }) {
  const { s, go } = useForm(), { people, kept, put } = useCrew(), styles = useStyles(), [most, setMost] = useState(4), by = new Map(pals.map((p) => [p.name, p]));
  const bits: Bit[] = [...saidIn(s, g).filter((m) => m.from === YOU || by.has(m.from)).map((m) => ({ id: m.id, day: m.day, at: minutes(m.time), who: by.get(m.from), time: m.time, said: m })), ...pals.flatMap((p) => p.shared.map((x) => ({ id: x.id, day: x.date, at: minutes(x.at), who: p, time: x.at ?? '', log: x })))].sort((a, b) => b.day.localeCompare(a.day) || b.at - a.at), given = g.id === 'movers' || pals.some((p) => kept.given.some((x) => x.to.includes(p.id))) ? kept.given : [];
  if (!bits.length && !given.length) return <Part title="Nothing here yet"><Txt tone="soft">Say hello, or share a workout. What you train stays with you until you do.</Txt></Part>;
  const when = (b: Bit) => [b.day === TODAY ? '' : b.day === '2027-01-05' ? 'Yesterday' : `${new Date(`${b.day}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' })}`, b.time].filter(Boolean).join(', ');
  return <Part title="What was said and shared" testID="stream"><View style={styles.stream}>{given.map((x) => <Mine key={x.id} g={x} />)}{bits.slice(0, most).map((b) => { const like = b.said && people.liked.includes(b.id); return <View key={b.id} testID={`bit-${b.id}`} style={styles.bit}>
    <View style={styles.head}>{b.who ? <Tap testID={`from-${b.id}`} label={`${b.who.name}'s page`} onPress={() => go('friend', { id: b.who!.id })} style={styles.who}><Face pal={{ ...b.who, today: undefined }} all={pals} /><View style={styles.grow}><Txt role="bodyStrong">{b.who.name}</Txt><Txt role="meta" tone="soft">{[when(b), b.log ? aboutLog(b.log) : ''].filter(Boolean).join('. ')}</Txt></View></Tap> : <View style={styles.who}><Face me /><View style={styles.grow}><Txt role="bodyStrong">You</Txt><Txt role="meta" tone="soft">{when(b)}</Txt></View></View>}
      {b.said && b.who ? <IconButton bare icon={like ? 'check' : 'heart'} tone="action" label={like ? `You cheered ${b.who.name}` : `Cheer ${b.who.name}`} testID={`like-${b.id}`} onPress={() => put(like ? 'Cheer taken back.' : `${b.who!.name} gets your cheer.`, { liked: like ? people.liked.filter((x) => x !== b.id) : [...people.liked, b.id] })} /> : null}{b.said ? <IconButton bare icon="ellipsis" tone="soft" label={b.who ? 'Report or block' : 'Delete it'} testID={`about-${b.id}`} onPress={() => go('message', { id: b.id, group: g.id })} /> : null}</View>
    <View style={styles.in}>{b.said ? <><Txt style={text.said}>{b.said.text}</Txt><Replies to={b.id} from={b.who?.name ?? 'yourself'} given={b.said.replies} /></> : b.log ? <Log x={b.log} from={b.who!.name} fold={1} /> : null}</View></View>; })}</View>
    {bits.length > most ? <Links><Link testID="earlier" label="Earlier" tone="soft" onPress={() => setMost(most + 6)} /></Links> : null}</Part>;
}
function Invite({ g }: { g: GroupOf }) {
  const { say } = useForm();
  return <Part title="Ask someone in" testID="invite"><Txt tone="soft">Send this code to a friend. They choose what you see of them, and you choose what they see of you.</Txt><Txt role="stat" digits selectable testID="invite-code">{code(g)}</Txt><Links><Link icon="copy" label="Copy it" testID="invite-copy" onPress={() => say('Code copied (sample).')} /></Links></Part>;
}

/* ---------------- what they see, and the way out ---------------- */

const switches = (x: Sees, set: (next: Partial<Sees>) => void) => <><Switch testID="sees-started" title="When you start and finish" on={x.started} onChange={(started) => set({ started })} /><Switch testID="sees-week" title="How your week is going" sub="Like 1 of 3. Never a weight." on={x.week} onChange={(week) => set({ week })} /></>;
/** The very line the others read about you, as it changes. */
function AsSeen({ x }: { x: Sees }) {
  const { s } = useForm(), styles = useStyles(), done = s.workouts.filter((w) => w.done && w.date <= TODAY && w.date >= '2027-01-04').length, all = s.workouts.filter((w) => w.date >= '2027-01-04' && w.date <= '2027-01-10').length, said = [x.started ? (s.live ? 'Training now' : 'Resting today') : '', x.week ? (done ? `${done} of ${all} this week` : `${all} planned this week`) : ''].filter(Boolean).join(', ') || 'Private';
  return <View accessible accessibilityLabel={`They see: ${s.profile.name || 'your name'}. ${said}`} testID="as-they-see" style={styles.seen}><Face me of={face.me} /><View style={styles.grow}><Txt role="meta" tone="soft">They see this</Txt><Txt role="sectionTitle">{s.profile.name || 'Your name'}</Txt><Txt testID="as-said">{said}</Txt></View></View>;
}
export function Manage({ p }: { p: Params }) {
  const { home, go, change } = useForm(), { people, kept, put, keep, group, palsOf } = useCrew(), styles = useStyles(), g = anyone({ areas: useForm().s.areas }, p.id) ?? group;
  if (!g || !isIn(people, g.id)) return <Paper testID="manage" back><Txt role="pageTitle">You are not in this group</Txt><Links><Link label="Find a group" onPress={() => go('find-group')} /></Links></Paper>;
  const x = seesOf(people, g.id), pals = palsOf(g), muted = people.muted.includes(g.id), out = [...new Set(people.blocked)];
  return <Paper testID="manage" back under={<>
    <Invite g={g} />
    {pals.length ? <Part title="People"><View style={styles.faces}>{pals.map((f) => <Person key={f.id} pal={{ ...f, today: undefined }} all={pals} name={f.name} sub="Block, report" testID={`manage-${f.id}`} onPress={() => go('block', { id: f.id })} />)}</View></Part> : null}
    {out.length ? <Part title="Blocked" testID="blocked">{out.map((name) => <View key={name} style={styles.out}><Txt style={styles.grow}>{name}</Txt><Link label="Unblock" spoken={`Unblock ${name}`} testID={`unblock-${name.toLowerCase().replace(/ /g, '-')}`} onPress={() => change(`You and ${name} can see each other again.`, (f) => unblock(f, name))} /></View>)}</Part> : null}
    <Links><Link icon="log-out" tone="stop" label={`Leave ${g.name}`} testID="leave-group" onPress={() => { home('people'); change(`You left ${g.name}.`, (f) => withKept(withPeople(f, { left: [...people.left, g.id], joined: people.joined.filter((y) => y !== g.id) }), { group: undefined })); }} /></Links>
  </>}>
    <Top kicker={g.name} title="What they see of you" />
    <AsSeen x={x} /><View>{switches(x, (next) => put('They see that now.', { sees: { ...people.sees, [g.id]: { ...x, ...next } } }))}<Switch testID="sees-live" title="Your sets while you train" sub="Only for people who train at the same time. Never your weights." on={kept.show} onChange={(show) => keep({ show })} /></View>
    <Txt tone="soft">A workout is shared only when you send it. Nobody sees your body weight, your health answers or your talks with Coach.</Txt>
    <Switch testID="mute" title="Tell me about new messages" sub={muted ? 'Quiet. You can still read them here.' : undefined} on={!muted} onChange={(on) => put(on ? 'You will hear about new messages.' : `${g.name} is quiet now.`, { muted: on ? people.muted.filter((y) => y !== g.id) : [...people.muted, g.id] })} />
  </Paper>;
}

/* ---------------- block, report, delete ---------------- */

const REASONS = ['Advice that could hurt someone', 'Unkind or rude', 'Selling something', 'Something else'];
function Report({ about, onSend }: { about: string; onSend: () => void }) {
  const [why, setWhy] = useState('');
  return <Arrive fast><Txt role="bodyStrong">{`What is wrong with ${about}?`}</Txt><Picks label="Reason">{REASONS.map((x, i) => <Pick key={x} title={x} on={why === x} testID={`reason-${i}`} onPress={() => setWhy(x)} />)}</Picks><Txt role="meta" tone="soft">A person at Form reads it, not your group. Nobody is told who sent it. If someone is in danger, call 911 first.</Txt><Links><Link icon="flag" tone="stop" label="Send the report" testID="report-send" disabled={!why} onPress={onSend} /></Links></Arrive>;
}
export function Block({ p }: { p: Params }) {
  const { home, back, change, say } = useForm(), { named } = useCrew(), [report, setReport] = useState(false), pal = named(p.id); if (!pal) return <Below><Txt tone="soft">This person is not in your groups.</Txt></Below>;
  return <Below testID="block-sheet"><Txt tone="soft">{`${pal.name} is never told about any of this.`}</Txt>{report ? <Report about={pal.name} onSend={() => { back(); say('Report sent (sample). Thank you.'); }} /> : <View>
    <Line testID="block-now" title={`Block ${pal.name}`} sub="You stop seeing each other, in every group" left={<Icon name="ban" tone="stop" />} onPress={() => { back(); home('today'); change(`${pal.name} is blocked.`, (f) => block(f, pal)); }} />
    <Line last testID="report" title={`Report ${pal.name}`} sub="Goes to the people who run Form" left={<Icon name="flag" tone="stop" />} onPress={() => setReport(true)} /></View>}</Below>;
}
export function AboutMessage({ p }: { p: Params }) {
  const { s, back, change } = useForm(), { people, put, palsOf } = useCrew(), [report, setReport] = useState(false), g = anyone(s, p.group), m = g ? messagesOf(people, g).find((x) => x.id === p.id) : undefined; if (!g || !m) return <Below><Txt tone="soft">This message is gone.</Txt></Below>;
  if (m.from === YOU) return <Below testID="message-sheet"><Txt>{m.text}</Txt><Links><Link icon="trash-2" tone="stop" label="Delete for everyone" testID="delete-message" onPress={() => { back(); put('Deleted.', { sent: people.sent.filter((x) => x.id !== m.id) }); }} /></Links></Below>;
  const pal = palsOf(g).find((x) => x.name === m.from);
  return <Below testID="message-sheet"><Txt>{`${m.from}: ${m.text}`}</Txt>{report ? <Report about="this" onSend={() => { back(); put('Reported, and gone from your view (sample).', { reported: [...people.reported, m.id] }); }} /> : <View>
    <Line testID="report" title="Report this message" sub="You won't see it again" left={<Icon name="flag" tone="stop" />} onPress={() => setReport(true)} />{pal ? <Line last testID="block" title={`Block ${m.from}`} sub="You stop seeing each other, in every group" left={<Icon name="ban" tone="stop" />} onPress={() => { back(); change(`${m.from} is blocked. They aren't told.`, (f) => block(f, pal)); }} /> : null}</View>}</Below>;
}

/* ---------------- starting and joining ---------------- */

/** On your own, and glad of it. Company is offered, never pressed. */
function Start() {
  const { go } = useForm(), { people } = useCrew(), styles = useStyles(), { roomy } = useLook(), asked = moreGroups.filter((x) => x.from && !people.declined.includes(x.id));
  return <Paper testID="people" under={<><Part title="If you train with others"><Points list={['You see who has started, and how far along they are.', 'They see only what you turn on. It starts with your name and nothing else.', 'A workout is shared when you send it, as a log.', 'You can block someone or leave at any time. Nobody is told.']} /></Part><Links><Link icon="user-round" label="A trainer or therapist" testID="people-trainer" onPress={() => go('trainer')} /></Links></>}>
    <View style={styles.startTop}><View style={styles.stackBig}><Face me of={face.big} /><View style={[styles.empty, styles.emptyOne]} /><View style={[styles.empty, styles.emptyTwo]} /></View><Txt role="display" accessibilityRole="header" style={bigTitle(roomy)}>Train with people you know</Txt><Txt tone="soft">Form works just as well on your own. Your earlier workouts keep you company.</Txt></View>
    {asked.map((x) => <Line key={x.id} last testID={`look-${x.id}`} title={`${x.from} asked you to join ${x.name}`} sub={x.about} onPress={() => go('join', { id: x.id })} />)}
    <Button label="Start a group" icon="plus" testID="group-new" onPress={() => go('find-group')} /><Links><Link label="I have a code" testID="group-have-code" onPress={() => go('find-group')} /></Links>
  </Paper>;
}
export function FindGroup() {
  const { home, go, change } = useForm(), { people } = useCrew(), styles = useStyles(), [name, setName] = useState(''), [typed, setTyped] = useState(''), [wrong, setWrong] = useState(false), open = [...starting, ...moreGroups].filter((g) => (g.open || g.from || people.left.includes(g.id)) && !isIn(people, g.id));
  const make = () => { const id = `own-${people.made.length + 1}`, called = name.trim(); if (!called) return; home('people'); change(`${called} is ready. Only you so far.`, (f) => withKept(withPeople(f, { made: [...people.made, { id, name: called, friends: [], messages: [] }] }), { group: id })); };
  const enter = () => { if (/^sunda-?2746$/i.test(typed.trim()) && !isIn(people, 'sunday')) go('join', { id: 'sunday' }); else setWrong(true); };
  return <Paper testID="find-group" back under={open.length ? <Part title="Groups you can join">{open.map((g, i) => <Line key={g.id} last={i === open.length - 1} testID={`open-${g.id}`} left={<FaceStack most={2} all={[]} pals={g.friends.slice(0, 2).map((f, n) => ({ id: f.id, name: f.name, tone: (['aqua', 'leaf', 'mint', 'line'] as const)[(i + n) % 4], days: null, shared: [] }))} />} title={g.name} sub={`${g.about ?? ''} ${plural(g.friends.length, 'person', 'people')}.`.trim()} onPress={() => go('join', { id: g.id })} />)}<Txt role="meta" tone="soft">A person at Form looks after the open groups.</Txt></Part> : undefined}>
    <Top title="Start or join a group" />
    <Part title="Start your own"><Txt tone="soft">Friends, family, people from work. Only people you ask can come in.</Txt><Field label="Name of the group" hideLabel placeholder="What should it be called?" value={name} onChangeText={setName} onSubmitEditing={make} maxLength={40} testID="group-name" />{name.trim() ? <Button label={`Start ${name.trim()}`} testID="group-make" onPress={make} /> : null}</Part>
    <Part title="Join with a code"><View style={styles.code}><View style={styles.grow}><Field hideLabel label="Code from a friend" placeholder="Code from a friend" autoCapitalize="characters" value={typed} onChangeText={(x) => { setTyped(x); setWrong(false); }} onSubmitEditing={enter} testID="group-code" /></View>{typed.trim() ? <Button small label="Look" testID="group-look" onPress={enter} /> : null}</View>{wrong ? <Txt tone="care" accessibilityLiveRegion="polite">No group has that code. Check it with your friend. In this preview, try SUNDA-2746.</Txt> : null}</Part>
  </Paper>;
}
/** Nothing of yours shows in a new group until you turn it on here. */
export function Join({ p }: { p: Params }) {
  const { s, home, back, change } = useForm(), { people } = useCrew(), [x, setX] = useState<Sees>(hidden), styles = useStyles(), g = anyone(s, p.id); if (!g) return <Below><Txt tone="soft">This group is gone.</Txt></Below>;
  const open = () => { back(); home('people'); };
  if (isIn(people, g.id)) return <Below footer={<Button label="Open it" onPress={open} />}><Txt>{`You are in ${g.name}.`}</Txt></Below>;
  return <Below testID="join-sheet" footer={<Button label={`Join ${g.name}`} testID="join-yes" onPress={() => { open(); change(`You are in ${g.name}.`, (f) => withKept(withPeople(f, { joined: [...people.joined.filter((y) => y !== g.id), g.id], left: people.left.filter((y) => y !== g.id), sees: { ...people.sees, [g.id]: x } }), { group: g.id })); }} />}>
    <Txt>{[`${g.name}.`, g.from ? `${g.from} asked you in.` : '', g.about].filter(Boolean).join(' ')}</Txt><View style={styles.joinFaces}>{g.friends.slice(0, 5).map((f, i) => <Face key={f.id} pal={{ id: f.id, name: f.name, tone: (['aqua', 'leaf', 'mint', 'line'] as const)[i % 4], days: null, shared: [] }} of={size.buttonSmall} />)}{g.friends.length > 5 ? <Txt role="meta" tone="soft">{`and ${g.friends.length - 5} more`}</Txt> : null}</View>
    <AsSeen x={x} /><View>{switches(x, (next) => setX({ ...x, ...next }))}</View>{g.open ? <Txt tone="soft">This group is open to anyone, so you may not know the people here. You can block or report someone at any time.</Txt> : null}
  </Below>;
}
const useStyles = makeStyles(({ c, roomy, narrow }) => ({
  grow: { flex: 1, minWidth: 0 }, mid: { alignItems: 'center', alignSelf: 'stretch' }, center: { textAlign: 'center' as const }, strong: { fontWeight: '700' as const }, about: { marginTop: -space.s16 },
  names: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, namesIn: { alignItems: 'flex-end', gap: space.s20, paddingRight: space.s20 }, nameTap: { minHeight: size.target, justifyContent: 'center' }, nameWords: { maxWidth: box.wordy },
  faces: roomy ? { gap: space.s12 } : { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.s16, marginHorizontal: -space.s8 }, person: roomy ? { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: face.all } : { width: narrow ? part.third : part.quarter, alignItems: 'center', gap: space.s4, paddingHorizontal: space.s2 },
  moving: { backgroundColor: wash.sun, borderRadius: size.radius, padding: space.s16, gap: space.s8, marginHorizontal: -space.s8 }, asked: { gap: space.s4 }, pro: { width: face.entry, height: face.entry, borderRadius: face.entry / 2, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' },
  stream: { gap: space.s24 }, bit: { gap: space.s8 }, head: { flexDirection: 'row', alignItems: 'center' }, who: { flex: 1, minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: space.s12 }, in: { marginLeft: roomy ? 0 : face.entry + space.s12, gap: space.s8 },
  seen: { flexDirection: 'row', alignItems: 'center', gap: space.s16, backgroundColor: wash.sand, borderRadius: size.radius, padding: space.s16 }, out: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.target },
  code: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, joinFaces: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s8 }, startTop: { gap: space.s8 }, stackBig: { flexDirection: 'row', marginBottom: space.s8 }, empty: { width: face.big, height: face.big, borderRadius: face.big / 2, borderWidth: box.thin, borderStyle: 'dashed', borderColor: c.soft, marginLeft: -space.s16, opacity: fade.half }, emptyOne: {}, emptyTwo: { opacity: fade.out },
}));
