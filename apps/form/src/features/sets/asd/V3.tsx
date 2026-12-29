// 3. Standard. A live piece of the app fills the screen. Try a setting, a removal or leaving on it, compare it with now, and keep it only if you like it.
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import type { IconName } from '../../shared/icons';
import { countOf, DAYS, GROUPS, kept, LEAVE, NAME as SETTING, OPTIONS, said, SIGN_IN, TODAY_NAME, type GroupKey, type Item, type SettingKey, type Settings, type State } from './data';
import { Arrive, Button, Choose, Done, Glyph, Link, Page, st, Trying, Txt, useForm, useSafe, useScreen } from './kit';
import { Bullets, CheckAgain, ConfirmSheet, CopyMaker, DiaryPreview, Membership, PlaceMark, ProgressLines, RequestLine, SheetPreview, SignedOut, Stays, useStage } from './parts';
import { CoachSays, PlanLines } from './today';

const NAME = 'See it before you keep it';
type Tool = 'text' | 'unit' | 'voice' | 'reminders' | 'rest' | GroupKey | 'copy' | 'out' | 'delete';
type Section = 'settings' | 'data' | 'account';
const TOOLS: Record<Section, readonly { id: Tool; name: string; icon: IconName }[]> = {
  settings: [{ id: 'text', name: 'Text', icon: 'type' }, { id: 'unit', name: 'Weights', icon: 'dumbbell' }, { id: 'voice', name: 'Coach', icon: 'message-circle' }, { id: 'reminders', name: 'Reminder', icon: 'bell' }, { id: 'rest', name: 'Rest', icon: 'timer' }],
  data: [{ id: 'workouts', name: 'Workouts', icon: 'dumbbell' }, { id: 'body', name: 'Body', icon: 'ruler' }, { id: 'photos', name: 'Photos', icon: 'person-standing' }, { id: 'coach', name: 'Talks', icon: 'message-circle' }, { id: 'health', name: 'Health', icon: 'heart' }],
  account: [{ id: 'copy', name: 'Take a copy', icon: 'copy' }, { id: 'out', name: 'Sign out', icon: 'log-out' }, { id: 'delete', name: 'Delete', icon: 'trash-2' }],
};
const SECTIONS: readonly { id: Section; name: string }[] = [{ id: 'settings', name: 'Settings' }, { id: 'data', name: 'Your data' }, { id: 'account', name: 'Account' }];
const sectionOf = (tool: Tool) => SECTIONS.find((x) => TOOLS[x.id].some((t) => t.id === tool))?.id ?? 'settings';
/** The middle answer for each kind of thing: how far back to keep. Health readings are all or nothing. */
const NEWEST: Partial<Record<GroupKey, { days: number; label: string }>> = { workouts: { days: 92, label: 'Last three months' }, body: { days: 30, label: 'Newest two' }, photos: { days: 30, label: 'Newest three' }, coach: { days: 60, label: 'Last two months' } };
const isGroup = (t: Tool): t is GroupKey => t in GROUPS;
const NONE: Partial<Settings> = {}, NOTHING: readonly string[] = [];

export default function V3({ state }: { state: string }) {
  const { s, act } = useForm(), [at, setAt] = useState<'today' | 'try' | 'after'>(state === 'start' ? 'today' : state === 'after' ? 'after' : 'try');
  const [tool, setTool] = useState<Tool>(({ data: 'photos', problem: 'copy', leave: 'delete' } as Record<string, Tool>)[state] ?? 'text'), [note, setNote] = useState<{ words: string; before: State | null } | null>(null);
  if (at === 'after' && s.deletion) return <After onClose={() => setAt('today')} />;
  if (!s.signedIn) return <SignedOut name={NAME} onStatus={() => setAt('after')} />;
  const keep = (draft: Partial<Settings>, gone: readonly string[]) => {
    const keys = Object.keys(draft) as SettingKey[], words = [...keys.map((k) => `${SETTING[k].toLowerCase()}: ${said(k, draft[k] as never)}`), ...(gone.length ? [`${gone.length} ${gone.length === 1 ? 'thing' : 'things'} removed`] : [])].join(', ');
    keys.forEach((key) => act({ do: 'set', key, to: draft[key] as Settings[SettingKey] })); if (gone.length) act({ do: 'remove', ids: gone });
    setNote({ words: `Kept. ${words[0].toUpperCase()}${words.slice(1)}`, before: s }); setAt('today');
  };
  if (at === 'try') return <TryOut state={state} tool={tool} setTool={setTool} onKeep={keep} onClose={(dirty) => { setNote(dirty ? { words: 'Nothing was changed', before: null } : null); setAt('today'); }} onGone={() => setAt('after')} onOut={() => { setNote(null); setAt('today'); act({ do: 'signOut' }); }} />;
  return <Today note={note} onUndo={() => { if (note?.before) act({ do: 'load', state: note.before }); setNote({ words: 'Back as it was', before: null }); }} onTry={() => { setNote(null); setAt('try'); }} />;
}
function Today({ note, onUndo, onTry }: { note: { words: string; before: State | null } | null; onUndo: () => void; onTry: () => void }) {
  const { look } = useForm(); useScreen(`${NAME}: today`);
  return <Page foot={<Button testID="try" kind="quiet" icon="settings-2" label="Settings, your data, account" onPress={onTry} />}><View style={{ gap: 20, paddingTop: 12 }}>
    <View><Txt as="small" tone={look.soft}>{TODAY_NAME}</Txt><Txt as="title">Lower body</Txt></View>
    {note ? <Arrive key={note.words} style={{ backgroundColor: look.wash, borderRadius: look.small, paddingHorizontal: 14, paddingVertical: 8 }}><Done text={note.words} onUndo={note.before ? onUndo : undefined} />{note.before ? <Txt as="small" tone={look.soft}>You can undo until you change something else.</Txt> : null}</Arrive> : null}
    <CoachSays /><PlanLines />
  </View></Page>;
}

function TryOut({ state, tool, setTool, onKeep, onClose, onGone, onOut }: { onOut: () => void; state: string; tool: Tool; setTool: (t: Tool) => void; onKeep: (draft: Partial<Settings>, gone: readonly string[]) => void; onClose: (dirty: boolean) => void; onGone: () => void }) {
  const { s, act, look, text } = useForm(), roomy = text < 1.3, safe = useSafe(), older = (g: GroupKey) => kept(s, g).filter((i) => i.ago > (NEWEST[g]?.days ?? 0)).map((i) => i.id);
  const [draft, setDraft] = useState<Partial<Settings>>(state === 'look' || state === 'compare' ? { text: 1, unit: 'kg' } : NONE), [gone, setGone] = useState<readonly string[]>(() => (state === 'data' ? older('photos') : NOTHING)), [asNow, setAsNow] = useState(state === 'compare'), [sure, setSure] = useState(false);
  const section = sectionOf(tool), n = Object.keys(draft).length + (gone.length ? 1 : 0); useScreen(`${NAME}: ${SECTIONS.find((x) => x.id === section)?.name.toLowerCase()}, ${tool}`);
  // Trying a setting's present value takes it back out of the changes.
  const tryOn = (x: Partial<Settings>) => { setAsNow(false); setDraft((d) => Object.fromEntries(Object.entries({ ...d, ...x }).filter(([k, v]) => v !== s.settings[k as SettingKey])) as Partial<Settings>); };
  const drop = (g: GroupKey, ids: readonly string[]) => { setAsNow(false); const mine = new Set(kept(s, g).map((i) => i.id)); setGone([...gone.filter((id) => !mine.has(id)), ...ids]); };
  const toggle = (id: string) => { setAsNow(false); setGone(gone.includes(id) ? gone.filter((x) => x !== id) : [...gone, id]); };
  return <View style={{ flex: 1, backgroundColor: look.paper }}>
    <View style={{ paddingTop: safe.top, paddingHorizontal: look.edge }}>
      <View style={[st.between, { minHeight: 50 }]}><Link testID="try-close" icon="x" label={n ? 'Cancel' : 'Close'} tone={look.ink} onPress={() => onClose(n > 0)} style={{ marginLeft: -10 }} />
        {n ? <Arrive from={0}><Pressable testID="keep" accessibilityRole="button" accessibilityLabel={n === 1 ? 'Keep this change' : `Keep ${n} changes`} onPress={() => onKeep(draft, gone)} style={({ pressed }) => ({ minHeight: 46, borderRadius: 23, paddingHorizontal: 18, justifyContent: 'center', backgroundColor: pressed ? look.deepDown : look.deep })}><Txt as="strong" tone={look.onDeep}>{!roomy ? 'Keep' : n === 1 ? 'Keep this change' : `Keep ${n} changes`}</Txt></Pressable></Arrive> : null}</View>
      <View style={{ minHeight: 54, justifyContent: 'center' }}>{n && section !== 'account' ? <Choose name="Compare" testID="compare" value={asNow ? 'now' : 'new'} options={[{ value: 'now', label: 'As it is' }, { value: 'new', label: roomy ? 'With your changes' : 'Changed' }]} onPick={(v) => setAsNow(v === 'now')} /> : !roomy && tool === 'copy' && s.copy === 'failed' ? null : <Txt as="small" tone={look.soft}>{section === 'account' ? 'Look first. Nothing happens until you press the button.' : 'Try anything. Nothing changes until you keep it.'}</Txt>}</View>
    </View>
    <View style={{ flex: 1, marginHorizontal: 12, borderRadius: look.corner, backgroundColor: look.lifted, boxShadow: '0 8px 28px #193d381f', overflow: 'hidden' }}>
      <ScrollView key={tool} contentContainerStyle={{ padding: 18, gap: 14, flexGrow: 1 }}>
        <Trying settings={asNow ? NONE : draft} removed={asNow ? NOTHING : gone}><Piece tool={tool} setTool={setTool}>{isGroup(tool) ? <Things items={kept(s, tool)} gone={asNow ? NOTHING : gone} onToggle={toggle} /> : null}</Piece></Trying>
      </ScrollView>
    </View>
    <View style={{ paddingTop: 12, paddingBottom: safe.bottom, gap: 8 }}>
      {section === 'account' ? <View style={{ paddingHorizontal: look.edge, minHeight: 60, justifyContent: 'center' }}>
        {tool === 'copy' ? <CopyMaker brief /> : tool === 'out' ? <View style={st.wrap}><Button testID="out-here" label="Sign out here" onPress={onOut} />{s.otherDevices ? <Button testID="out-others" kind="quiet" label="Only the iPad" onPress={() => act({ do: 'signOutOthers' })} /> : null}</View> : <Button testID="delete" kind="alert" label="Delete my account" onPress={() => setSure(true)} />}
      </View> : <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: look.edge, minHeight: 60, alignItems: 'center' }}>
        {isGroup(tool) ? <HowMuch group={tool} items={kept(s, tool)} gone={gone} older={older(tool)} onPick={(ids) => drop(tool, ids)} /> : tool === 'reminders'
          ? <Choose flat name={SETTING.remindAt} testID="set-remind" value={(draft.reminders ?? s.settings.reminders) ? (draft.remindAt ?? s.settings.remindAt) : 'off'} options={[...OPTIONS.remindAt.map((o) => ({ value: o.value as string, label: o.label })), { value: 'off', label: 'None' }]} onPick={(v) => tryOn(v === 'off' ? { reminders: false, remindAt: s.settings.remindAt } : { reminders: true, remindAt: v })} />
          : <Choose flat name={SETTING[tool as SettingKey]} testID={`set-${tool}`} value={(draft[tool as SettingKey] ?? s.settings[tool as SettingKey]) as string | number} options={OPTIONS[tool as SettingKey] as unknown as readonly { value: string | number; label: string }[]} onPick={(v) => tryOn({ [tool]: v })} />}
      </ScrollView>}
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', paddingHorizontal: 10 }}>{TOOLS[section].map((t) => { const on = t.id === tool, marked = isGroup(t.id) ? kept(s, t.id).some((i) => gone.includes(i.id)) : t.id === 'reminders' ? 'reminders' in draft || 'remindAt' in draft : t.id in draft; return <Pressable key={t.id} testID={`tool-${t.id}`} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={marked ? `${t.name}, changed` : t.name} onPress={() => setTool(t.id)} style={({ pressed }) => ({ flex: 1, minHeight: 56, borderRadius: look.small, alignItems: 'center', justifyContent: 'center', gap: 2, backgroundColor: on ? look.wash : pressed ? look.quiet : 'transparent' })}>
        <View><Glyph name={t.icon} size={22} tone={on ? look.deep : look.soft} />{marked ? <View style={{ position: 'absolute', right: -7, top: -2, width: 9, height: 9, borderRadius: 5, backgroundColor: look.deep }} /> : null}</View><Text numberOfLines={1} style={{ fontSize: 14, lineHeight: 18, fontFamily: look.type.strong[2], color: on ? look.deep : look.soft }}>{t.name}</Text></Pressable>; })}</View>
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', marginHorizontal: look.edge, borderRadius: 26, padding: 3, backgroundColor: look.quiet }}>{SECTIONS.map((x) => { const on = x.id === section; return <Pressable key={x.id} testID={`section-${x.id}`} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setTool(TOOLS[x.id][0].id)} style={{ flex: 1, minHeight: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? look.lifted : 'transparent' }}><Txt as="smallStrong" tone={on ? look.deep : look.ink} numberOfLines={1} style={{ fontSize: Math.min(look.type.smallStrong[0] * text, 18), lineHeight: 24 }}>{x.name}</Txt></Pressable>; })}</View>
    </View>
    {sure ? <ConfirmSheet method="google" onClose={() => setSure(false)} onDone={() => { act({ do: 'delete' }); onGone(); }} /> : null}
  </View>;
}
/** The piece of the app the chosen tool changes, drawn with whatever is being tried. */
function Piece({ tool, setTool, children }: { tool: Tool; setTool: (t: Tool) => void; children: ReactNode }) {
  const { s, look } = useForm(), x = s.settings;
  if (isGroup(tool)) return <><View style={[st.row, { alignItems: 'flex-end' }]}><Txt as="number">{kept(s, tool).length}</Txt><Txt as="head" style={{ flex: 1, paddingBottom: 7 }}>{GROUPS[tool].many}</Txt></View><PlaceMark group={tool} />{children}</>;
  if (tool === 'reminders') return <View style={{ flexGrow: 1, justifyContent: 'center', gap: 16 }}><Txt as="head">{x.reminders ? 'What your phone will show' : 'Your phone stays quiet'}</Txt>{x.reminders ? <View style={{ backgroundColor: look.quiet, borderRadius: look.corner, padding: 16, gap: 4 }}><View style={st.between}><Txt as="smallStrong" tone={look.deep}>Form</Txt><Txt as="small" tone={look.soft}>{x.remindAt}</Txt></View><Txt as="strong">Lower body today</Txt><Txt>Four exercises, whenever you’re ready.</Txt></View> : null}<Txt tone={look.soft}>{x.reminders ? `On ${DAYS}.` : 'Your plan waits on Today, and nothing asks you to come back.'}</Txt></View>;
  if (tool === 'rest') return <View style={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', gap: 10 }}><Txt as="head" tone={look.soft}>Rest</Txt><Txt as="number">0:00</Txt><Glyph name={x.rest === 'sound' ? 'volume-2' : x.rest === 'buzz' ? 'vibrate' : 'volume-x'} size={34} tone={look.deep} /><Txt style={{ textAlign: 'center' }}>{x.rest === 'sound' ? 'A short sound tells you rest is over.' : x.rest === 'buzz' ? 'Your phone buzzes once when rest is over.' : 'Only the screen tells you rest is over.'}</Txt></View>;
  if (tool === 'copy') return <><Txt as="title">Your copy</Txt><Txt>Two files that open without Form: a diary to read, and a spreadsheet.</Txt><DiaryPreview days={1} /><SheetPreview rows={4} /><Txt as="small" tone={look.soft}>{`They cover ${countOf(kept(s, 'workouts').length, 'workouts')}, your measurements, conversations and Health readings.`}</Txt></>;
  if (tool === 'out') return <View style={{ flexGrow: 1, justifyContent: 'center', gap: 14 }}><Txt as="title">After you sign out</Txt><Txt>This phone shows only a way back in. Your plan, workouts and settings stay in your account. Signing out doesn’t cancel a membership.</Txt>{s.otherDevices ? <Txt tone={look.soft}>You’re also signed in on an iPad, last used November 14.</Txt> : <Done text="The iPad is signed out. You’re still signed in here." />}</View>;
  if (tool === 'delete') return <><Txt as="title">After you delete your account</Txt><Txt as="strong">{LEAVE.final}</Txt><Txt as="head">Gone</Txt><Bullets lines={LEAVE.goes} /><Link testID="copy-first" label="Take a copy first" icon="copy" onPress={() => setTool('copy')} style={{ marginLeft: -10 }} /><Txt as="head">Still going</Txt><Membership /><Txt as="head">Stays with Form</Txt><Stays short /><Txt as="small" tone={look.soft}>{`${LEAVE.time} ${SIGN_IN.google.by}, so that’s how you confirm.`}</Txt></>;
  return <><View><Txt as="small" tone={look.soft}>{TODAY_NAME}</Txt><Txt as="title">Lower body</Txt></View><CoachSays /><PlanLines /></>;
}
function Things({ items, gone, onToggle }: { items: Item[]; gone: readonly string[]; onToggle: (id: string) => void }) {
  const { s, look } = useForm(), [all, setAll] = useState(false), shown = all ? items : items.slice(0, 9);
  if (!items.length) return <Txt tone={look.soft}>There is nothing here to keep or remove.</Txt>;
  return <View><Txt as="small" tone={look.soft} style={{ marginBottom: 4 }}>Tap single ones to choose by hand.</Txt>{shown.map((i) => { const out = gone.includes(i.id), line = out ? { textDecorationLine: 'line-through' as const } : null; return <Pressable key={i.id} testID={`thing-${i.id}`} accessibilityRole="checkbox" accessibilityLabel={`Keep ${i.title}, ${i.date}`} accessibilityState={{ checked: !out }} onPress={() => onToggle(i.id)} style={({ pressed }) => [st.row, { minHeight: 54, gap: 12, opacity: pressed ? 0.6 : 1 }]}>
    <Glyph name={out ? 'circle-dashed' : 'circle-check'} tone={out ? look.soft : look.deep} /><View style={{ flex: 1 }}><Txt as="smallStrong" tone={out ? look.soft : look.ink} style={line}>{i.title}</Txt><Txt as="small" tone={look.soft} style={line}>{`${i.date}. ${i.detail(s.settings.unit)}`}</Txt></View></Pressable>; })}
    {items.length > shown.length ? <Link label={`Show all ${items.length}`} onPress={() => setAll(true)} style={{ marginLeft: -10 }} /> : null}</View>;
}
function HowMuch({ group, items, gone, older, onPick }: { group: GroupKey; items: Item[]; gone: readonly string[]; older: string[]; onPick: (ids: readonly string[]) => void }) {
  const out = items.filter((i) => gone.includes(i.id)).length, middle = NEWEST[group], value = !out ? 'all' : out === items.length ? 'none' : middle && out === older.length && older.every((id) => gone.includes(id)) ? 'new' : null;
  return <Choose flat name={GROUPS[group].name} testID="amount" value={value} options={[{ value: 'all', label: 'Keep all' }, ...(middle ? [{ value: 'new', label: middle.label }] : []), { value: 'none', label: 'Remove all' }]} onPick={(v) => onPick(v === 'all' ? [] : v === 'none' ? items.map((i) => i.id) : older)} />;
}

/* The same way of looking, turned on the deletion itself: as it is, and as it will read at the end. */
function After({ onClose }: { onClose: () => void }) {
  const { title, body, stage } = useStage(), { look } = useForm(), [end, setEnd] = useState(false); useScreen(`${NAME}: deletion under way`);
  return <Page foot={<CheckAgain />}><View style={{ gap: 16, paddingTop: 16 }}><Txt as="title">{title}</Txt><Txt>{body}</Txt>
    {stage < 2 ? <Choose name="Look at" testID="look-at" value={end ? 'end' : 'now'} options={[{ value: 'now', label: 'As it is' }, { value: 'end', label: 'When it’s finished' }]} onPick={(v) => setEnd(v === 'end')} /> : null}
    <Arrive key={end ? 'end' : 'now'} style={{ gap: 12, backgroundColor: look.lifted, borderRadius: look.corner, padding: 18, boxShadow: '0 8px 28px #193d381f' }}>{end && stage < 2 ? <Txt as="small" tone={look.soft}>This is what you’ll see at the end. We can’t say which day that is.</Txt> : null}<ProgressLines stage={end ? 2 : undefined} /></Arrive>
    <Membership /><RequestLine /><Link label="Close this" onPress={onClose} style={{ marginLeft: -10 }} /></View></Page>;
}
