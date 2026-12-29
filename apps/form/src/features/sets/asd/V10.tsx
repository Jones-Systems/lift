// 10. Clinical. One search over settings and your own records. Change, copy or delete exactly what came up.
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { countOf, find, GROUP_KEYS, GROUPS, kept, LEAVE, NAME as SETTING, TODAY_NAME, type GroupKey, type Item, type SettingKey } from './data';
import { Arrive, Button, Done, Field, Glyph, Link, Page, Pick, st, Txt, UndoFor, useForm, useRemoval, useScreen, type Removed } from './kit';
import { CheckAgain, Confirm, CopyMaker, Membership, ProgressLines, RequestLine, SignedOut, SignOut, Stays, Thing, useCounts, useStage } from './parts';
import { PlanLines } from './today';

const NAME = 'Search everything';
const KEYS: readonly [SettingKey, string][] = [['unit', 'weights units kilos kilograms kg pounds lb lbs'], ['text', 'text size larger letters reading font big small'], ['reminders', 'reminders reminder notifications notify'], ['remindAt', 'reminders reminder time notifications'], ['voice', 'coach voice talk talks tone short warm why'], ['rest', 'rest timer sound buzz silent vibrate'], ['cover', 'privacy hide cover photos body private'], ['coachHealth', 'health sleep coach private privacy apple']];
const words = (q: string) => q.toLowerCase().split(/\s+/).filter((w) => w.length > 1);
const settingsFor = (q: string): SettingKey[] => { const w = words(q); return w.length ? KEYS.filter(([, k]) => w.every((x) => k.split(' ').some((y) => y.startsWith(x)))).map(([key]) => key) : []; };
const ending = (q: string) => /^(del|dele|delet|delete|remove|erase|close|leave|cancel)/i.test(q.trim()), copying = (q: string) => /^(copy|export|download)/i.test(q.trim()), outing = (q: string) => /^(sign|log)/i.test(q.trim());
const TRY = ['kilos', 'text size', 'knee', 'October', 'photos', 'copy', 'sign out', 'delete'];
const SEEDS: Record<string, string> = { setting: 'kilos', word: 'knee', nothing: 'swimming', removed: 'photos' };

export default function V10({ state }: { state: string }) {
  const { s } = useForm(), [at, setAt] = useState<'search' | 'leave' | 'after'>(state === 'leave' || state === 'after' ? state : 'search'), [q, setQ] = useState(SEEDS[state] ?? '');
  if (at === 'after' && s.deletion) return <After onClose={() => { setQ(''); setAt('search'); }} />;
  if (!s.signedIn) return <SignedOut name={NAME} onStatus={() => setAt('after')} />;
  if (at === 'leave') return <Leave onBack={() => setAt('search')} onGone={() => setAt('after')} />;
  return <Search was={state === 'removed' && s.removed.length ? { ids: [...s.removed], text: '9 photos removed' } : undefined} q={q} setQ={setQ} onLeave={() => setAt('leave')} />;
}
function Search({ was, q, setQ, onLeave }: { was?: Removed; q: string; setQ: (q: string) => void; onLeave: () => void }) {
  const { s, look } = useForm(), typing = q.trim().length > 1, r = useRemoval(was); useScreen(`${NAME}: ${typing ? 'results' : 'today'}`);
  const change = (to: string) => { r.clear(); setQ(to); };
  return <Page><View style={{ gap: 18 }}>
    <View style={{ justifyContent: 'center' }}><Field testID="search" name="Search settings and everything Form keeps" hint="Search settings and your data" value={q} onChange={change} />{q ? <View style={{ position: 'absolute', right: 4 }}><Link testID="clear" label="Clear" onPress={() => change('')} /></View> : null}</View>
    {typing ? <Results q={q} removal={r} onLeave={onLeave} onSearch={change} /> : <>
      <View style={st.wrap}>{TRY.map((t) => <Pressable key={t} testID={`try-${t.replace(' ', '-')}`} accessibilityRole="button" onPress={() => change(t)} style={({ pressed }) => [st.choice, { borderRadius: 24, backgroundColor: pressed ? look.quietDown : look.quiet }]}><Txt as="smallStrong">{t}</Txt></Pressable>)}</View>
      <Txt as="small" tone={look.soft}>Any word works: a setting, a movement, a month, or something you once told Coach.</Txt>
      <View><Txt as="small" tone={look.soft}>{TODAY_NAME}</Txt><Txt as="title">Lower body</Txt></View><PlanLines /><Txt as="small" tone={look.soft}>{`Last workout ${kept(s, 'workouts')[0]?.date ?? 'removed'}`}</Txt>
    </>}
  </View></Page>;
}
function Results({ q, removal: r, onLeave, onSearch }: { q: string; removal: ReturnType<typeof useRemoval>; onLeave: () => void; onSearch: (q: string) => void }) {
  const { s, look } = useForm(), settings = settingsFor(q), items = find(s, q), groups = GROUP_KEYS.map((g) => ({ g, items: items.filter((i) => i.group === g) })).filter((x) => x.items.length), [sure, setSure] = useState(false), [took, setTook] = useState(false);
  if (ending(q)) return <Ladder onSearch={onSearch} onLeave={onLeave} removal={r} />;
  if (copying(q)) return <Arrive style={{ gap: 14 }}><Txt as="title">Copy everything</Txt><Txt>A diary to read and a spreadsheet. To copy less, search for it first, for example “October”.</Txt><CopyMaker /></Arrive>;
  if (outing(q)) return <Arrive style={{ gap: 14 }}><Txt as="title">Sign out</Txt><SignOut /></Arrive>;
  if (!settings.length && !items.length) return <Arrive style={{ gap: 14 }}>{r.last ? <Done text={r.last.text} onUndo={r.back} /> : null}<Txt as="title">{r.last ? 'Nothing left here' : `Nothing about “${q.trim()}”`}</Txt><Txt>{r.last ? 'You can undo until you search for something else.' : 'No setting uses that word, and Form keeps nothing with it: no workout, note, photo or conversation.'}</Txt>{r.last ? null : <View style={st.wrap}><Button kind="quiet" label="See what Form does keep" onPress={() => onSearch('delete')} /></View>}</Arrive>;
  return <Arrive style={{ gap: 20 }}>
    {r.last ? <Done text={r.last.text} onUndo={r.back} /> : null}
    {settings.map((key) => <View key={key} style={{ gap: 8 }}><Txt as="head">{SETTING[key]}</Txt><Pick setting={key} /><UndoFor keys={[key]} />{key === 'unit' ? <Txt as="small" tone={look.soft}>Only how weights are shown. Past workouts aren’t rewritten.</Txt> : null}</View>)}
    {items.length ? <View style={{ gap: 14 }}>
      <View style={[st.row, { alignItems: 'flex-end' }]}><Txt as="number">{items.length}</Txt><Txt as="head" style={{ flex: 1, paddingBottom: 6 }}>{`${items.length === 1 ? 'thing' : 'things'} with “${q.trim()}”`}</Txt></View>
      {sure ? <Arrive style={{ gap: 10, backgroundColor: look.alertWash, borderRadius: look.corner, padding: 16 }}><Txt>{`Remove ${groups.map((x) => countOf(x.items.length, x.g)).join(' and ')} from Form?`}</Txt>{groups.map((x) => <Txt key={x.g} as="small" tone={look.soft}>{GROUPS[x.g].gone}</Txt>)}<View style={st.wrap}><Button testID="remove-found" kind="alert" label={`Remove ${items.length}`} onPress={() => { r.remove(items, `${items.length} removed`); setSure(false); }} /><Button kind="quiet" label="Keep them" onPress={() => setSure(false)} /></View></Arrive>
        : <View style={[st.wrap, { marginLeft: -10 }]}><Link testID="copy-found" label={`Copy ${items.length === 1 ? 'it' : `these ${items.length}`}`} icon="share" onPress={() => setTook(true)} /><Link testID="ask-found" label={`Remove ${items.length === 1 ? 'it' : `these ${items.length}`}`} icon="trash-2" tone={look.alert} onPress={() => setSure(true)} /></View>}
      {took ? <Done text="Saved as one file you can read" /> : null}
      {groups.map((x) => <Found key={x.g} group={x.g} items={x.items} onRemove={(i) => r.remove([i], `${i.title}, ${i.date}: removed`)} />)}
    </View> : null}
  </Arrive>;
}
function Found({ group, items, onRemove }: { group: GroupKey; items: Item[]; onRemove: (i: Item) => void }) {
  const { s, look } = useForm(), [all, setAll] = useState(false), shown = all ? items : items.slice(0, 3);
  return <View><Txt as="smallStrong" tone={look.soft}>{`${GROUPS[group].name}. ${GROUPS[group].where}`}</Txt>{shown.map((i) => <Thing key={i.id} item={i} unitText={i.note ?? i.detail(s.settings.unit)} onRemove={() => onRemove(i)} />)}{items.length > shown.length ? <Link label={`${items.length - shown.length} more`} onPress={() => setAll(true)} style={{ marginLeft: -10 }} /> : null}</View>;
}
/** "Delete" asks how much, from the smallest to the whole account. */
function Ladder({ onSearch, onLeave, removal: r }: { onSearch: (q: string) => void; onLeave: () => void; removal: ReturnType<typeof useRemoval> }) {
  const { look } = useForm(), counts = useCounts(), WORD: Record<GroupKey, string> = { workouts: 'workouts', body: 'body', photos: 'photos', coach: 'conversations', health: 'health readings' };
  return <Arrive style={{ gap: 6 }}><Txt as="title">How much would you like to delete?</Txt>{r.last ? <Done text={r.last.text} onUndo={r.back} /> : null}
    {counts.map(({ group, n }) => <Pressable key={group} testID={`less-${group}`} accessibilityRole="button" onPress={() => onSearch(WORD[group])} style={({ pressed }) => [st.row, { minHeight: 58, gap: 14, opacity: pressed ? 0.6 : 1 }]}><Txt as="title" style={[st.tabular, { minWidth: 46 }]}>{n}</Txt><View style={{ flex: 1 }}><Txt as="strong">{GROUPS[group].name}</Txt><Txt as="small" tone={look.soft}>{GROUPS[group].where}</Txt></View><Glyph name="chevron-right" size={18} tone={look.soft} /></Pressable>)}
    <Txt as="small" tone={look.soft} style={{ marginVertical: 6 }}>Opening one lets you pick single things, or all of them.</Txt>
    <Button testID="leave" kind="alert" label="The whole account" onPress={onLeave} /></Arrive>;
}

/* The size of it first, then the facts, then one confirmation. */
function Leave({ onBack, onGone }: { onBack: () => void; onGone: () => void }) {
  const { act, look, text } = useForm(), counts = useCounts(), [sure, setSure] = useState(false); useScreen(`${NAME}: delete account`);
  return <Page back="Search" onBack={onBack} foot={sure ? undefined : <Button testID="delete" kind="alert" label="Delete my account" onPress={() => setSure(true)} />}><View style={{ gap: 18 }}>
    {sure ? <Arrive style={{ gap: 14 }}><Txt as="title">Confirm it’s you</Txt><Confirm method="password" lead={<Txt as="strong">{LEAVE.final}</Txt>} onDone={() => { act({ do: 'delete' }); onGone(); }} /><Button kind="quiet" label="Keep my account" onPress={() => setSure(false)} /></Arrive> : <>
      <Txt as="title">Delete the whole account</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 }}>{counts.map(({ group, n }) => <View key={group} style={{ width: group === 'workouts' || text > 1.3 ? '100%' : '50%', paddingRight: 8 }}><Txt as={group === 'workouts' ? 'number' : 'title'} style={st.tabular}>{n}</Txt><Txt as="small" tone={look.soft}>{n === 1 ? GROUPS[group].one : GROUPS[group].many}</Txt></View>)}</View>
      <Txt>All of this, plus your name, email address, sign-in, profile and plan. It closes on every device as soon as you confirm.</Txt>
      <Txt as="head">Stays</Txt><Stays short /><Txt as="head">Your membership</Txt><Membership /><CopyMaker quiet makeLabel="Take a copy first" /><Txt as="small" tone={look.soft}>{LEAVE.time}</Txt></>}
  </View></Page>;
}
function After({ onClose }: { onClose: () => void }) {
  const { title, body } = useStage(); useScreen(`${NAME}: deletion under way`);
  return <Page foot={<CheckAgain />}><View style={{ gap: 18, paddingTop: 14 }}><Txt as="title">{title}</Txt><Txt>{body}</Txt><ProgressLines /><Membership /><RequestLine /><Link label="Close this" onPress={onClose} style={{ marginLeft: -10 }} /></View></Page>;
}
