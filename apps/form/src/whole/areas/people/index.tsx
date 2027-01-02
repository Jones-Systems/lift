// Real people: your groups, their chats, sharing a workout, and a trainer or therapist. Coach, the AI, is in Coach.tsx and has no tab.
import { View } from 'react-native';
import { TODAY } from '../../core/dates';
import { beginWorkout, fromFirst, plural, todays } from '../../core/facts';
import type { Screens } from '../../core/screen';
import { useForm } from '../../core/store';
import type { Facts } from '../../core/types';
import { resultOf } from '../../first/on20/keep';
import { PEOPLE } from '../../first/on20/people';
import { played } from '../../first/on20/ready';
import { Button, Buttons, IconButton, Page, Row, Rows, Section, Txt } from '../../kit';
import { makeStyles, size, space } from '../../look';
import { AboutYou } from './AboutYou';
import { Crew, NoCrew } from './Crew';
import { Face } from './Face';
import { FindGroup, Group, Join, Manage, MessageSheet, Person, usePeople } from './Group';
import { friendsOf, groups, isIn, messagesOf, moreGroups, movedToday, myGroups, peopleStart, proStart, type Group as GroupType, type PeopleKept, noOneYet } from './groups';
import { LiveGuide, LiveMic } from './live/Guide';
import { LiveLock } from './live/Lock';
import { liveStates } from './live/moments';
import { ChatAdd, ChatLog, Share } from './Share';
import { PRO, Trainer, waiting } from './Trainer';

function People() {
  const { s, go } = useForm(), styles = useStyles(), [kept, keep] = usePeople(), mine = myGroups(kept), [first, ...rest] = mine, asked = moreGroups.filter((g) => g.from && !isIn(kept, g.id) && !kept.declined.includes(g.id)), ideas = waiting(s, kept.trainer), on = kept.trainer.stage === 'on';
  return <Page testID="people" title="People" trailing={first ? <IconButton icon="plus" label="Start or join a group" testID="group-new" onPress={() => go('find-group')} /> : undefined}>
    {first ? <Section title={first.name} action="Open" onAction={() => go('group', { id: first.id })}><Crew group={first} /><Rows><ChatRow group={first} /></Rows></Section> : <Section title="Work out with people you know"><NoCrew /></Section>}
    {rest.length ? <Section title="Your other groups"><Rows>{rest.map((g) => { const moved = friendsOf(kept, g).filter(movedToday).length, last = messagesOf(kept, g).at(-1); return <Row key={g.id} testID={`group-${g.id}`} left={<Face box="small" name={g.name} />} title={g.name} sub={moved ? `${plural(moved, 'person has', 'people have')} moved today` : last ? `${last.from}: ${last.text || last.log?.name}` : 'Only you so far'} onPress={() => go('group', { id: g.id })} />; })}</Rows></Section> : null}
    {asked.map((g) => <View key={g.id} testID={`asked-${g.id}`} style={styles.asked}><Txt role="bodyStrong">{`${g.from} asked you to join ${g.name}`}</Txt><Txt tone="soft">{`${g.about} ${g.friends.length} people.`}</Txt><Buttons><Button fill small label="Have a look" testID={`look-${g.id}`} onPress={() => go('join', { id: g.id })} /><Button fill small kind="quiet" label="No thanks" testID={`decline-${g.id}`} onPress={() => keep({ declined: [...kept.declined, g.id] }, 'Invitation removed. Nobody is told.')} style={styles.light} /></Buttons></View>)}
    <Section title="A real trainer or therapist"><Rows><Row testID="people-trainer" left={on ? <Face box="small" name={PRO.name} /> : undefined} icon={on ? undefined : 'user-round'} title={on ? PRO.name : 'Someone you already work with'} sub={on ? (ideas ? `${plural(ideas, 'suggestion')} for you` : PRO.job) : kept.trainer.stage === 'sent' ? 'Your link is waiting to be opened' : 'They see what you choose, and suggest changes'} onPress={() => go('trainer')} /></Rows></Section>
  </Page>;
}
function ChatRow({ group }: { group: GroupType }) {
  const { go } = useForm(), styles = useStyles(), [kept] = usePeople(), last = messagesOf(kept, group).at(-1), fresh = kept.read.includes(group.id) ? 0 : group.fresh ?? 0;
  return <Row icon="message-circle" testID={`chat-${group.id}`} title="Chat" sub={last ? `${last.from}: ${last.text || last.log?.name}` : 'Say hello'} spoken={`Chat. ${fresh ? `${fresh} new. ` : ''}${last ? `${last.from}: ${last.text || last.log?.name}` : 'Say hello'}`} right={fresh ? <View style={styles.fresh}><Txt role="caption" tone="onAction">{`${fresh} new`}</Txt></View> : undefined} onPress={() => go('group', { id: group.id, view: 'chat' })} />;
}

const kept = (patch: Partial<PeopleKept>) => (f: Facts): Facts => ({ ...f, areas: { ...f.areas, people: { ...peopleStart, ...f.areas.people, ...patch } } });
const on = { ...proStart, stage: 'on' as const }, alone = noOneYet;
const working = (f: Facts) => (todays(f) ? beginWorkout(f, todays(f)!, Date.now() - 4 * 60_000) : f);
/** A new person's first look: a group with nobody in it yet. */
const own: GroupType = { id: 'own-1', name: 'The Wednesday walkers and lifters of Maple Street', friends: [], messages: [] };
export const screens: Screens = {
  people: { title: 'People', Component: People, place: 'tab', states: { none: kept(alone), quiet: kept({ left: ['movers'] }), big: kept({ left: ['movers', 'family'], joined: ['sunday'] }), started: working, trainer: kept({ trainer: on }), alone: kept({ ...alone, made: [own] }) } },
  group: { title: 'Group', Component: Group, place: 'page', tab: 'people', sample: { id: 'movers' }, states: { big: kept({ joined: ['sunday'] }), started: working, new: kept({ made: [own] }), told: kept({ sent: [{ id: 'you-0', group: 'movers', from: 'You', day: TODAY, time: 'Now', text: 'Slow and steady helped me too.', to: 'm2' }] }) } },
  'group-manage': { title: 'Manage', Component: Manage, place: 'page', tab: 'people', under: 'group', sample: { id: 'movers' } },
  'find-group': { title: 'Start or join a group', Component: FindGroup, place: 'page', tab: 'people' },
  join: { title: 'Join a group', Component: Join, place: 'sheet', tab: 'people', under: 'find-group', sample: { id: 'sunday' } },
  person: { title: 'About this person', Component: Person, place: 'sheet', tab: 'people', under: 'group', sample: { id: 'robin', group: 'movers' } },
  message: { title: 'This message', Component: MessageSheet, place: 'sheet', tab: 'people', under: 'group', sample: { id: 'm3', group: 'movers' } },
  'chat-add': { title: 'Add to the chat', Component: ChatAdd, place: 'sheet', tab: 'people', under: 'group', sample: { group: 'movers', view: 'chat' } },
  'chat-log': { title: 'Log for the group', Component: ChatLog, place: 'sheet', tab: 'people', under: 'group', sample: { group: 'movers', view: 'chat' } },
  share: { title: 'Share a workout', Component: Share, place: 'sheet', tab: 'people' },
  trainer: { title: 'Trainer or therapist', Component: Trainer, place: 'page', tab: 'people', states: { on: kept({ trainer: on }), sent: kept({ trainer: { ...proStart, stage: 'sent' } }), ended: kept({ trainer: { ...proStart, stage: 'ended' } }), floor: (f) => ({ ...kept({ trainer: on })(f), profile: { ...f.profile, limits: ['floor'] } }) } },
  'live-guide': { title: 'What your coach can do', Component: LiveGuide, place: 'sheet', under: 'workout', states: { start: liveStates['live-guide'] } },
  'live-mic': { title: 'How it hears you', Component: LiveMic, place: 'sheet', under: 'workout', states: { start: liveStates.live, always: liveStates['live-always'], off: liveStates['live-mic-off'], refused: liveStates['live-refused'] } },
  'live-lock': { title: 'On a locked phone', Component: LiveLock, place: 'cover', under: 'workout', states: { start: liveStates['live-always'], muted: liveStates['live-muted'], hold: liveStates['live-hold-wait'], rest: liveStates['live-always-rest'] } },
  'about-you': { title: 'What Coach knows about you', Component: AboutYou, place: 'page', tab: 'more', states: { limits: (f) => ({ ...f, profile: { ...f.profile, limits: ['floor'], helped: ['balance'] }, areas: { ...f.areas, body: { sore: ['knee'], avoid: 'Lifting over my head' } } }), /** As it is after an invented person's first conversation. */ told: (f) => fromFirst(f, resultOf(played(PEOPLE[0]).known, 'lb')), empty: (f) => ({ ...f, sessions: [], areas: { ...f.areas, coach: { notes: [] } } }) } },
};
const useStyles = makeStyles(({ c }) => ({ asked: { backgroundColor: c.stage, borderRadius: size.radius, padding: space.s20, gap: space.s12 }, light: { backgroundColor: c.panel }, fresh: { backgroundColor: c.action, borderRadius: size.chip, paddingHorizontal: space.s12, paddingVertical: space.s4 } }));
