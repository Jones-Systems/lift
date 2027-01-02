// People: who has started, each person's week as marks, one tap to cheer. The chat follows on the same page, and what they see of you closes it.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { PRO, waiting } from '../../whole/areas/people/Trainer';
import { you } from '../../whole/areas/people/Crew';
import { crewLine, findGroup, friendsOf, fully, hidden, messagesOf, moreGroups, movedToday, myGroups, peopleStart, sayNames, YOU, type Friend, type Group, type Message, type Sees } from '../../whole/areas/people/groups';
import { sayDay, TODAY } from '../../whole/core/dates';
import { nameOf, plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { Button, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useGlance, useOpen, type Ask } from './glance';
import { Aside, Name, OnOff, Opens, Type, WeekMarks } from './more';
import { Act, Band, Big, Flat, Link, Part, Sets, useLand, Words } from './parts';
import { gutter, sizes } from './tokens';

export const usePeople = () => useForm().mine('people', peopleStart);
const SOME = 5;
type Want = Extract<Ask, { kind: 'group' }>;
export function People() {
  const { s } = useForm(), { ask, send } = useGlance(), open = useOpen(), styles = useStyles(), [kept, keep] = usePeople(), [want, setWant] = useState<Want | null>(null), [picked, setPicked] = useState<string | null>(null), inside = myGroups(kept), g = inside.find((x) => x.id === picked) ?? inside[0];
  useEffect(() => { if (ask?.kind !== 'group') return; setPicked(ask.id); setWant(ask); send(null); }, [ask, send]);
  const asked = moreGroups.filter((x) => x.from && !inside.includes(x) && !kept.declined.includes(x.id) && !kept.left.includes(x.id)), pro = kept.trainer, ideas = waiting(s, pro);
  const invites = asked.map((x) => <View key={x.id} testID={`asked-${x.id}`} style={styles.asked}><View style={styles.grow}><Txt role="bodyStrong">{`${x.from} asked you to join ${x.name}`}</Txt><Txt role="meta" tone="soft" digits>{`${x.about} ${x.friends.length} people.`}</Txt></View><View style={styles.acts}><Act white testID={`look-${x.id}`} label="Have a look" onPress={() => open('find-group', { id: x.id })} /><Act white testID={`decline-${x.id}`} label="No thanks" onPress={() => keep({ declined: [...kept.declined, x.id] }, 'Invitation removed. Nobody is told.')} /></View></View>);
  const trainer = <Opens testID="people-trainer" left={<Name name={pro.stage === 'on' ? PRO.name : 'T'} />} title={pro.stage === 'on' ? PRO.name : 'A trainer or therapist you know'} sub={pro.stage === 'on' ? (ideas ? `${plural(ideas, 'suggestion')} for you` : PRO.job) : pro.stage === 'sent' ? 'Your link is waiting to be opened' : 'They suggest changes, and you say yes or no'} onPress={() => open('trainer')} />;
  if (!g) return <Flat testID="people"><View style={styles.main}><Big as={sizes.menu}>Train with people you know</Big><Txt>See when a friend starts, and cheer them on with one tap. You choose what they see of you.</Txt><Button label="Start or join a group" testID="group-new" onPress={() => open('find-group')} style={styles.left} /></View><Band>{invites}{trainer}</Band></Flat>;
  return <Flat testID="people">
    <View style={styles.main}>
      <View style={styles.groups}>{inside.length > 1 ? <Words label="Your groups" testID="group" options={inside.map((x) => ({ id: x.id, label: x.name }))} value={g.id} onChange={(id) => { setPicked(id); setWant(null); }} style={styles.grow} /> : <Big as={sizes.name} style={styles.grow}>{g.name}</Big>}<IconButton bare icon="plus" tone="action" testID="group-new" label="Start or join another group" onPress={() => open('find-group')} /></View>
      <Crew key={`crew-${g.id}-${want?.which ?? ''}`} g={g} want={want} />
    </View>
    <Chat key={`chat-${g.id}-${want?.which ?? ''}-${want?.part ?? ''}`} g={g} want={want} />
    <Band>{invites}<About key={`about-${g.id}`} g={g} land={want?.part === 'sees'} />{trainer}</Band>
  </Flat>;
}

/* ---------------- who is here ---------------- */

function Crew({ g, want }: { g: Group; want: Want | null }) {
  const { s } = useForm(), styles = useStyles(), [kept] = usePeople(), friends = friendsOf(kept, g), me = you(s), named = want?.part === 'person' ? want.which ?? null : null, [row, setRow] = useState<string | null>(named), [all, setAll] = useState(!!named && friends.findIndex((f) => f.id === named) >= SOME), shown = all || friends.length <= SOME + 1 ? friends : friends.slice(0, SOME), cheered = movedToday(me) ? g.cheered : undefined;
  return <View>
    <View accessibilityLiveRegion="polite" style={styles.lead}>{cheered?.length ? <Txt role="bodyStrong" tone="action">{`${sayNames(cheered)} cheered you on.`}</Txt> : null}<Big as={sizes.lead}>{friends.length ? crewLine(friends) : 'Ask someone in, and this page comes alive.'}</Big></View>
    {shown.map((f) => <Who key={f.id} f={f} open={row === f.id} land={named === f.id} onOpen={() => setRow(row === f.id ? null : f.id)} />)}
    {shown.length < friends.length ? <Link testID="everyone" label={`Show all ${friends.length}`} onPress={() => setAll(true)} /> : null}
    <View accessible accessibilityLabel={`You. ${me.week || me.today ? fully(me) : 'Nothing planned this week'}`} style={styles.me}><Name name={me.name} on={me.today === 'doing'} /><View style={styles.grow}><Txt role="bodyStrong">You</Txt><Txt role="meta" tone="soft" digits>{me.week || me.today ? fully(me) : 'Nothing planned this week'}</Txt></View>{me.week ? <WeekMarks done={me.week.done} of={me.week.of} label="" /> : null}</View>
    {friends.length ? null : <Invite g={g} />}
  </View>;
}
function Who({ f, open, onOpen, land }: { f: Friend; open: boolean; onOpen: () => void; land: boolean }) {
  const styles = useStyles(), { narrow, roomy } = useLook(), [kept, keep] = usePeople(), [report, setReport] = useState(false), sent = kept.cheers.includes(f.id);
  return <Opens testID={`person-${f.id}`} land={land} title={f.name} sub={fully(f)} label={`${f.name}. ${fully(f)}. Block or report`} left={<Name name={f.name} on={f.today === 'doing'} />} open={open} onPress={onOpen} bare
    end={f.week && !narrow && !roomy ? <WeekMarks done={f.week.done} of={f.week.of} label={`${f.week.done} of ${f.week.of} this week`} /> : undefined}
    beside={<IconButton testID={`cheer-${f.id}`} icon={sent ? 'check' : 'heart'} tone="action" on={sent} label={sent ? `Cheer sent to ${f.name}` : `Cheer ${f.name}`} onPress={() => { if (!sent) keep({ cheers: [...kept.cheers, f.id] }, `Cheer sent to ${f.name}.`); }} />}>
    {report ? <Report about={f.name} onDone={() => setReport(false)} /> : <View style={styles.acts}><Act testID="block" icon="ban" label={`Block ${f.name}`} onPress={() => keep({ blocked: [...kept.blocked, f.name] }, `${f.name} is blocked. They aren’t told.`)} /><Act testID="report" icon="flag" tone="stop" label="Report" onPress={() => setReport(true)} /></View>}
    {report ? null : <Txt role="meta" tone="soft">Blocking hides you from each other in every group.</Txt>}
  </Opens>;
}
const REASONS = ['Advice that could hurt someone', 'Unkind or rude', 'Selling something', 'Something else'];
function Report({ about, onDone, onSent }: { about: string; onDone: () => void; onSent?: () => void }) {
  const { say } = useForm(), styles = useStyles(), [why, setWhy] = useState<string | null>(null);
  return <View testID="reporting" style={styles.report}><Txt role="bodyStrong">{`What is wrong with ${about}?`}</Txt><Words label="Reason" testID="reason" options={REASONS.map((x) => ({ id: x, label: x }))} value={why} onChange={setWhy} /><Txt role="meta" tone="soft">A person at Form reads it. Nobody is told who sent it. If someone is in danger, call 911 first.</Txt>
    <View style={styles.acts}><Button small testID="report-send" label="Send report" disabled={!why} onPress={() => { onDone(); if (onSent) onSent(); else say('Report sent (sample). Thank you.'); }} /><Act label="Cancel" onPress={onDone} /></View></View>;
}

/* ---------------- what people say ---------------- */

function Chat({ g, want }: { g: Group; want: Want | null }) {
  const { s } = useForm(), open = useOpen(), styles = useStyles(), [kept, keep] = usePeople(), [words, setWords] = useState(''), [to, setTo] = useState<string | null>(null), [answer, setAnswer] = useState(''), all = messagesOf(kept, g), tops = all.filter((m) => !m.to), row = useLand(want?.part === 'chat'), named = want?.part === 'message' ? want.which : undefined, [picked, setPicked] = useState<string | null>(named ?? null), fresh = kept.read.includes(g.id) ? 0 : g.fresh ?? 0;
  const send = (text: string, under?: string) => { const said = text.trim(); if (!said) return; keep({ read: [...kept.read, g.id], sent: [...kept.sent, { id: `you-${kept.sent.length}`, group: g.id, from: YOU, day: TODAY, time: 'Now', text: said, to: under }] }); setWords(''); setAnswer(''); setTo(null); };
  const one = (m: Message, under?: boolean) => <Said key={m.id} m={m} under={under} me={s.profile.name || YOU} land={named === m.id} open={picked === m.id} onOpen={() => setPicked(picked === m.id ? null : m.id)} onReply={under ? undefined : () => { setTo(to === m.id ? null : m.id); setAnswer(''); }} />;
  return <View ref={row} collapsable={false} testID="chat" style={styles.chat}>
    <View style={styles.chatHead}><Big as={sizes.name} accessibilityRole="header" style={styles.grow}>Chat</Big>{fresh ? <Txt role="meta" tone="action" digits>{`${fresh} new`}</Txt> : null}</View>
    {tops.length ? tops.map((m, i) => { const under = all.filter((x) => x.to === m.id); return <View key={m.id} style={styles.thread}>{i && tops[i - 1].day === m.day ? null : <Txt role="meta" tone="soft">{sayDay(m.day)}</Txt>}{one(m)}
      {under.length || to === m.id ? <View style={styles.replies}>{under.map((x) => one(x, true))}{to === m.id ? <Type focus testID="reply" label={`Reply to ${m.from}`} sample="Well done, keep going" value={answer} onChange={setAnswer} onSend={() => send(answer, m.id)} /> : null}</View> : null}</View>; }) : <Txt tone="soft">Nobody has written yet. A short hello is enough.</Txt>}
    <View style={styles.write}><Type testID="group-say" label={`Write to ${g.name}`} sample="Nice work, see you Friday" value={words} onChange={setWords} onSend={() => send(words)} /><View style={styles.acts}><Act testID="add-share" icon="share" label="Share a workout" onPress={() => open('share', { group: g.id })} /><Act testID="add-log" icon="plus" label="Log sets here" onPress={() => open('chat-log', { group: g.id })} /></View></View>
  </View>;
}
function Said({ m, under, me, open, onOpen, onReply, land }: { m: Message; under?: boolean; me: string; open: boolean; onOpen: () => void; onReply?: () => void; land: boolean }) {
  const styles = useStyles(), [kept, keep] = usePeople(), row = useLand(land), [report, setReport] = useState(false), mine = m.from === YOU, liked = kept.liked.includes(m.id), cheers = [...(m.cheers ?? []), ...(liked ? ['You'] : [])];
  return <View ref={row} collapsable={false} testID={`message-${m.id}`} style={styles.said}>
    <View style={styles.by}><Name small name={mine ? me : m.from} /><Txt role="bodyStrong">{mine ? YOU : m.from}</Txt><Txt role="meta" tone="soft" digits style={styles.grow}>{m.time}</Txt><IconButton bare icon={open ? 'x' : 'ellipsis'} testID={`more-${m.id}`} tone="soft" label={open ? 'Close' : mine ? 'Delete this message' : 'Report or block'} onPress={onOpen} /></View>
    {m.text ? <Txt>{m.text}</Txt> : null}
    {m.log ? <View style={styles.log}><Txt role="meta" tone="soft">{`${m.log.name}${m.log.noWeights ? ', weights left out' : ''}`}</Txt>{m.log.moves.map((x) => <View key={x.id} style={styles.logRow}><Txt role="bodyStrong">{nameOf(x.id)}</Txt><Sets id={x.id} sets={x.sets} kinds="done" box="small" /></View>)}</View> : null}
    {open ? report ? <Report about="this message" onDone={() => setReport(false)} onSent={() => keep({ reported: [...kept.reported, m.id] }, 'Reported and hidden (sample).')} /> : <View style={styles.acts}>{mine ? <Act testID="delete-message" icon="trash-2" tone="stop" label="Delete for everyone" onPress={() => keep({ sent: kept.sent.filter((x) => x.id !== m.id) }, 'Message deleted.')} /> : <><Act testID="message-report" icon="flag" tone="stop" label="Report" onPress={() => setReport(true)} /><Act testID="message-block" icon="ban" label={`Block ${m.from}`} onPress={() => keep({ blocked: [...kept.blocked, m.from] }, `${m.from} is blocked. They aren’t told.`)} /></>}</View> : null}
    <View style={styles.under}>{mine ? null : <Tap testID={`like-${m.id}`} chosen={liked} label={liked ? 'Take your cheer back' : `Cheer ${m.from}`} onPress={() => keep({ liked: liked ? kept.liked.filter((x) => x !== m.id) : [...kept.liked, m.id] })} style={styles.tiny}><Icon name="heart" tone={liked ? 'action' : 'soft'} box={size.iconSmall} /><Txt role="meta" tone={liked ? 'action' : 'soft'}>{cheers.length ? sayNames(cheers) : 'Cheer'}</Txt></Tap>}{onReply ? <Tap testID={`reply-${m.id}`} label={`Reply to ${mine ? 'yourself' : m.from}`} onPress={onReply} style={styles.tiny}><Icon name="message-circle" tone="soft" box={size.iconSmall} /><Txt role="meta" tone="soft">Reply</Txt></Tap> : null}</View>
  </View>;
}

/* ---------------- what they see of you, and the way out ---------------- */

/** The very line the others read, as it changes. */
export function SeenAs({ sees }: { sees: Sees }) { const { s } = useForm(), styles = useStyles(), me = you(s), now = { ...me, name: s.profile.name || 'Your name', week: sees.week ? me.week : null, today: sees.started ? me.today : undefined }; return <View accessible accessibilityLabel={`They see: ${now.name}. ${fully(now)}`} testID="as-they-see" style={styles.seen}><Name name={now.name} /><View style={styles.grow}><Txt role="bodyStrong">{now.name}</Txt><Txt role="meta" tone="soft" digits>{fully(now)}</Txt></View>{now.week ? <WeekMarks done={now.week.done} of={now.week.of} label="" /> : null}</View>; }
export function SeesRows({ sees, onChange }: { sees: Sees; onChange: (next: Sees) => void }) { return <View><OnOff testID="sees-started" title="When you start and finish" on={sees.started} onChange={(started) => onChange({ ...sees, started })} /><OnOff testID="sees-week" title="How your week is going" sub="Like 1 of 3. Never a weight." on={sees.week} onChange={(week) => onChange({ ...sees, week })} /></View>; }
function Invite({ g }: { g: Group }) { const { say } = useForm(), styles = useStyles(), code = `${g.name.replace(/[^a-z]/gi, '').slice(0, 5).toUpperCase() || 'FORM'}-2746`; return <View style={styles.invite}><View style={styles.grow}><Txt role="meta" tone="soft">Send a friend this code</Txt><Txt role="button" digits selectable testID="invite-code">{code}</Txt></View><Act white icon="copy" testID="invite-copy" label="Copy" onPress={() => say('Code copied (sample).')} /></View>; }
function About({ g, land }: { g: Group; land: boolean }) {
  const styles = useStyles(), [kept, keep] = usePeople(), row = useLand(land), [sure, setSure] = useState(false), sees = kept.sees[g.id] ?? hidden, muted = kept.muted.includes(g.id), blocked = g.friends.filter((f) => kept.blocked.includes(f.name));
  return <View ref={row} collapsable={false} style={styles.about}><Part testID="manage" title={`What ${g.name} sees of you`}><SeenAs sees={sees} /><SeesRows sees={sees} onChange={(next) => keep({ sees: { ...kept.sees, [g.id]: next } })} /><Txt role="meta" tone="soft">A workout is shared only when you send it. They never see your body weight, health answers or talks with Coach.</Txt></Part>
    <OnOff testID="mute" title="Tell me about new messages" sub={muted ? 'Quiet. You can still read them here.' : undefined} on={!muted} onChange={(on) => keep({ muted: on ? kept.muted.filter((x) => x !== g.id) : [...kept.muted, g.id] })} />
    {g.friends.length ? <Invite g={g} /> : null}
    {blocked.map((f) => <View key={f.id} style={styles.seen}><Name name={f.name} /><View style={styles.grow}><Txt role="bodyStrong">{f.name}</Txt><Txt role="meta" tone="soft">Blocked</Txt></View><Act white testID={`unblock-${f.id}`} label="Unblock" onPress={() => keep({ blocked: kept.blocked.filter((x) => x !== f.name) }, `You and ${f.name} can see each other again.`)} /></View>)}
    {sure ? <View style={styles.acts}><Button small kind="stop" testID="leave-yes" label={`Leave ${g.name}`} onPress={() => keep({ left: [...kept.left, g.id], joined: kept.joined.filter((x) => x !== g.id) }, `You left ${g.name}.`)} /><Act white label="Stay" onPress={() => setSure(false)} /></View> : <Act white testID="leave-group" icon="log-out" tone="stop" label="Leave this group" onPress={() => setSure(true)} />}
  </View>;
}

/* ---------------- joining and starting ---------------- */

export function FindGroup({ p }: { p: { id?: string } }) {
  const { home, change } = useForm(), { send } = useGlance(), styles = useStyles(), [kept, keep] = usePeople(), [name, setName] = useState(''), [code, setCode] = useState(''), [wrong, setWrong] = useState(false), [row, setRow] = useState<string | null>(p.id ?? null), [sees, setSees] = useState<Sees>(hidden), inside = myGroups(kept).map((g) => g.id), list = [...moreGroups, ...kept.left.map((id) => findGroup(kept, id)).filter((g): g is Group => !!g)].filter((g, i, all) => !inside.includes(g.id) && all.indexOf(g) === i);
  const there = (id: string) => { send({ kind: 'group', id }); home('people'); };
  const make = () => { const id = `own-${kept.made.length + 1}`, called = name.trim(); if (!called) return; keep({ made: [...kept.made, { id, name: called, friends: [], messages: [] }], sees: { ...kept.sees, [id]: { started: true, week: false } } }); there(id); };
  const enter = () => { if (/^sunda-?2746$/i.test(code.trim())) { setRow('sunday'); setWrong(false); } else setWrong(true); };
  const join = (g: Group) => { change(`You’re in ${g.name}.`, (f) => ({ ...f, areas: { ...f.areas, people: { ...kept, joined: [...kept.joined.filter((x) => x !== g.id), g.id], left: kept.left.filter((x) => x !== g.id), sees: { ...kept.sees, [g.id]: sees } } } })); there(g.id); };
  return <Flat testID="find-group"><View style={styles.main}><Big as={sizes.titleOn} accessibilityRole="header">Start or join</Big>
    <Part title="Start your own"><Txt tone="soft">Friends, family or people from work. Only people you ask can come in.</Txt><Type testID="group-name" label="Name of the group" sample="The Tuesday lifters" value={name} onChange={setName} onSend={make} send="Start the group" /></Part>
    <Part title="Join with a code"><Type testID="group-code" label="Code from a friend" value={code} onChange={(x) => { setCode(x); setWrong(false); }} onSend={enter} send="Look it up" />{wrong ? <Txt tone="care" accessibilityLiveRegion="polite">No group has that code. Check it with your friend. In this preview, try SUNDA-2746.</Txt> : null}</Part></View>
    <Band>{list.length ? <Part title="Groups you can join">{list.map((g) => <Opens key={g.id} testID={`open-${g.id}`} land={p.id === g.id} left={<Name name={g.name} />} title={g.name} sub={`${g.from ? `${g.from} asked you in. ` : ''}${g.about ?? ''} ${plural(g.friends.length, 'person', 'people')}.`} open={row === g.id} onPress={() => { setSees(hidden); setRow(row === g.id ? null : g.id); }}>
      <Txt>{`${sayNames(g.friends.map((f) => f.name), 4)} are here.`}</Txt><Txt role="bodyStrong">What may they see of you?</Txt><SeesRows sees={sees} onChange={setSees} /><SeenAs sees={sees} />{g.open ? <Aside tone="plain" icon="info">This is an open group, so you may not know the people. You can block or report anyone. A person at Form looks after it.</Aside> : null}<Button testID="join-yes" label={`Join ${g.name}`} onPress={() => join(g)} /></Opens>)}</Part> : <Txt tone="soft">You are in every group there is.</Txt>}</Band>
  </Flat>;
}
const useStyles = makeStyles(({ roomy, narrow }) => ({
  grow: { flex: 1, minWidth: 0 }, left: { alignSelf: 'flex-start' }, main: { paddingHorizontal: gutter, paddingTop: space.s4, gap: space.s12 }, groups: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, lead: { paddingBottom: space.s12 }, acts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s8 }, asked: { gap: space.s12 }, about: { gap: space.s16 },
  me: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: sizes.day1.minHeight, paddingVertical: space.s8 }, seen: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s4 }, invite: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', gap: space.s12 }, report: { gap: space.s12 },
  chat: { paddingHorizontal: gutter, paddingTop: space.s24, gap: space.s20 }, chatHead: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, thread: { gap: space.s8 }, replies: { paddingLeft: narrow ? space.s20 : space.s40, gap: space.s12 }, said: { gap: space.s4 }, by: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, log: { gap: space.s12, paddingVertical: space.s8 }, logRow: { gap: space.s4 }, under: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s16 }, tiny: { flexDirection: 'row', alignItems: 'center', gap: space.s4, minHeight: size.buttonSmall }, write: { gap: space.s12, paddingTop: space.s4 },
}));
