// One group. First how many were active today, then everyone as a column as tall as their week, then what was shared, and the chat.
import { useState } from 'react';
import { View } from 'react-native';
import { Chat } from '../../whole/areas/people/Chat';
import { useCheer, you } from '../../whole/areas/people/Crew';
import { findGroup, friendsOf, fully, isIn, messagesOf, movedToday, myGroups, peopleStart, sayNames, shortly, YOU, type Friend, type Group as GroupOf } from '../../whole/areas/people/groups';
import { shortDate, TODAY } from '../../whole/core/dates';
import { nameOf, plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { wash } from '../shared/tokens';
import { Band, Rise, Scroll } from './alive';
import { Lead } from './Lead';
import { Line } from './Lines';
import { comma, weightOf } from './say';
import { Top } from './Top';
import { big, gutter, k, sizes } from './tokens';
import { Act, Choose, Count, Head, Pad, Round, Word } from './words';

const VIEWS = [{ id: 'together', label: 'Together' }, { id: 'chat', label: 'Chat' }] as const;
/** The groups someone is in. With one it opens right there. */
const crewSays = (n: number) => (n ? `people, ${n} active today` : 'people');
export function People(_: { p: Params }) {
  const { mine, go } = useForm(), [kept] = mine('people', peopleStart), list = myGroups(kept);
  if (!list.length) return <Scroll testID="people"><Lead tone="aqua" title="Train with people you know" line="See when a friend starts, and cheer them on. You choose what they see of you."><Act testID="crew-start" label="Start or join a group" onPress={() => go('find-group')} /></Lead></Scroll>;
  return <Scroll testID="people"><Lead tone="aqua" title="Your groups" />{list.map((g, i) => <Band key={g.id} id={g.id} first tone={i % 2 ? 'leaf' : 'white'}><Pad tight><Tap testID={`open-${g.id}`} label={`Open ${g.name}`} onPress={() => go('group', { id: g.id })} style={styles0.row}><Count to={friendsOf(kept, g).length + 1} as={big.work} /><View style={styles0.grow}><Txt role="sectionTitle">{g.name}</Txt><Txt role="meta" tone="soft">{crewSays(friendsOf(kept, g).filter(movedToday).length)}</Txt></View><Icon name="chevron-right" tone="action" box={size.iconSmall} /></Tap></Pad></Band>)}<Band id="more"><Pad tight><Line testID="find-group" icon="plus" title="Start or join another" onPress={() => go('find-group')} /></Pad></Band></Scroll>;
}
const styles0 = { row: { flexDirection: 'row', alignItems: 'center', gap: space.s16 }, grow: { flex: 1, minWidth: 0 } } as const;
export function Group({ p }: { p: Params }) {
  const { mine, go } = useForm(), { top } = useSpot(), { roomy } = useLook(), styles = useStyles(), [kept] = mine('people', peopleStart), g = findGroup(kept, p.id) ?? myGroups(kept)[0], [view, setView] = useState<'together' | 'chat'>(p.view === 'chat' ? 'chat' : 'together');
  if (!g || !isIn(kept, g.id)) return <Scroll testID="group"><Lead tone="aqua" title="You’re not in this group"><Act testID="find-group" label="Find a group" onPress={() => go('find-group')} /></Lead></Scroll>;
  const fresh = kept.read.includes(g.id) ? 0 : g.fresh ?? 0, pick = <Choose testID="group-view" label="Show" options={VIEWS.map((x) => (x.id === 'chat' && fresh ? { ...x, label: `Chat, ${fresh} new` } : x))} value={view} onChange={setView} />, manage = <Word testID="group-manage" icon="settings-2" label="Manage" onPress={() => go('group-manage', { id: g.id })} />;
  if (view === 'chat') return <View testID="group" style={styles.page}><View style={styles.chatHead}><Top right={roomy ? <Round on="white" icon="settings-2" label="Manage" testID="group-manage" onPress={() => go('group-manage', { id: g.id })} /> : manage} name={g.name} /><View style={styles.pick}>{pick}</View></View><Chat group={g} /></View>;
  return <Together g={g} pick={pick} manage={manage} onChat={() => setView('chat')} key={top} />;
}
function Together({ g, pick, manage, onChat }: { g: GroupOf; pick: React.ReactNode; manage: React.ReactNode; onChat: () => void }) {
  const { s, mine, go } = useForm(), styles = useStyles(), { units } = s.profile, [kept] = mine('people', peopleStart), me = you(s), friends = friendsOf(kept, g), all = [me, ...friends], moved = all.filter(movedToday).length, doing = friends.filter((f) => f.today === 'doing').map((f) => f.name), sees = kept.sees[g.id], logs = messagesOf(kept, g).filter((m) => m.log).reverse().slice(0, 3);
  return <Scroll testID="group"><Lead tone="aqua" title={g.name} number={moved} unit={`of ${all.length} active today`} line={doing.length ? `${sayNames(doing)} ${doing.length > 1 ? 'are' : 'is'} working out now.` : undefined} right={manage}>{pick}</Lead>
    <Band id="people" first tone="aqua" testID="group-people"><People2 all={all} group={g.id} /></Band>
    <Band id="shared"><Pad tight><Head right={<Word testID="share-mine" icon="share" label="Share yours" onPress={() => go('share', { group: g.id })} />}>Shared workouts</Head>{logs.length ? logs.map((m) => { const lbs = weightOf(m.log!.moves, units); return <View key={m.id} style={styles.log}><View style={styles.logHead}><View style={styles.grow}><Txt role="bodyStrong">{`${m.from === YOU ? 'You' : m.from}: ${m.log!.name}`}</Txt><Txt role="meta" tone="soft">{[m.log!.date === TODAY ? 'Today' : shortDate(m.log!.date), plural(m.log!.moves.reduce((n, x) => n + x.sets.length, 0), 'set'), lbs && !m.log!.noWeights ? `${comma(lbs)} ${units}` : ''].filter(Boolean).join(', ')}</Txt></View></View>{m.text ? <Txt>{m.text}</Txt> : null}<View style={styles.pics}>{m.log!.moves.slice(0, 4).map((x, i) => <Tap key={`${x.id}-${i}`} testID={`shared-${x.id}`} label={`${nameOf(x.id)}. See how`} onPress={() => go('movement', { id: x.id })} style={styles.pic}><Pic id={x.id} box={sizes.pic} plain playing={false} /><Txt role="caption" style={styles.center} maxFontSizeMultiplier={1.3}>{nameOf(x.id)}</Txt></Tap>)}</View></View>; }) : <Txt tone="soft">Nobody has shared one yet.</Txt>}</Pad></Band>
    <Band id="more" tone="leaf"><Pad tight><Act small testID="open-chat" icon="message-circle" label="Open the chat" onPress={onChat} /><Line testID="what-they-see" icon={sees?.started || sees?.week ? 'eye' : 'eye-off'} title={sees?.started && sees.week ? 'They see your starts and your week' : sees?.started ? 'They see when you start' : sees?.week ? 'They see your week' : 'They see only your name'} onPress={() => go('group-manage', { id: g.id })} /></Pad></Band>
  </Scroll>;
}
/** Everyone side by side, each one a column as tall as their week so far. With large words, a line each. */
function People2({ all, group }: { all: readonly Friend[]; group: string }) {
  const { go } = useForm(), styles = useStyles(), { roomy, short } = useLook(), { sent, cheer } = useCheer(), tall = short ? k.peopleShort : k.people;
  const press = (f: Friend) => (f.id === 'you' ? undefined : () => go('person', { id: f.id, group }));
  if (roomy || all.length > 6) return <Pad tight><View>{all.map((f) => <Line key={f.id} testID={`person-${f.id}`} title={f.id === 'you' ? 'You' : f.name} sub={fully(f)} onPress={press(f)} right={f.id === 'you' ? <View /> : <Word testID={`cheer-${f.id}`} label={sent(f) ? 'Cheered' : 'Cheer'} onPress={() => { if (!sent(f)) cheer(f); }} />} />)}</View></Pad>;
  return <View style={styles.people}>{all.map((f, i) => { const share = f.week ? Math.max(0.16, f.week.done / Math.max(1, f.week.of)) : 0.16, on = movedToday(f), has = sent(f), own = f.id === 'you'; return <View key={f.id} style={styles.person}>
    <View style={{ height: tall, justifyContent: 'flex-end' }}><Rise after={i * 80} from={50}><Tap testID={`person-${f.id}`} label={`${own ? 'You' : f.name}. ${fully(f)}`} onPress={press(f) ?? (() => undefined)} disabled={own} style={[styles.column, { height: Math.max(sizes.letters.height * 0.8, tall * share) }, on && styles.columnOn]}><Txt role="sectionTitle" tone={on ? 'onAction' : 'ink'} maxFontSizeMultiplier={1.1}>{[...(own ? 'You' : f.name)][0]}</Txt></Tap></Rise></View>
    <Txt role="bodyStrong" numberOfLines={1} maxFontSizeMultiplier={1.15}>{own ? 'You' : f.name}</Txt><Txt role="caption" tone="soft" numberOfLines={1} maxFontSizeMultiplier={1.15}>{shortly(f)}</Txt>
    {own ? <View style={styles.cheer} /> : <Tap testID={`cheer-${f.id}`} disabled={has} label={has ? `Cheer sent to ${f.name}` : `Send ${f.name} a cheer`} onPress={() => cheer(f)} style={styles.cheer}><Icon name={has ? 'check' : 'heart'} tone="action" /></Tap>}</View>; })}</View>;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.panel }, grow: { flex: 1, minWidth: 0 }, center: { textAlign: 'center' }, chatHead: { backgroundColor: wash.aqua }, pick: { paddingHorizontal: gutter }, people: { flexDirection: 'row', gap: space.s4, paddingHorizontal: gutter, paddingBottom: space.s8 }, person: { flex: 1, minWidth: 0, alignItems: 'stretch' }, column: { backgroundColor: c.panel, alignItems: 'center', justifyContent: 'flex-start', paddingTop: space.s4 }, columnOn: { backgroundColor: c.action }, cheer: { height: size.target, justifyContent: 'center' },
  log: { borderTopWidth: sizes.hair, borderTopColor: c.line, paddingTop: space.s12, gap: space.s8 }, logHead: { flexDirection: 'row' }, pics: { flexDirection: 'row', gap: space.s8 }, pic: { width: sizes.groupPic, alignItems: 'center', gap: space.s2 },
}));
