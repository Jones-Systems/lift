// 9. Clinical. Everything Form keeps on one line of time. You set how far back it may go; older things then leave by themselves. The last step is keeping nothing.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { countOf, dayName, GROUP_KEYS, GROUPS, kept, label, LEAVE, NAME as SETTING, progress, type GroupKey, type Item, type SettingKey, type State } from './data';
import { Arrive, Button, Choose, Done, Glyph, Link, Page, Pick, st, Switch, Trouble, Txt, UndoFor, useForm, useScreen, Wash } from './kit';
import { Bullets, CheckAgain, ConfirmSheet, CopyMaker, GroupThings, Membership, PlaceMark, RequestLine, SignedOut, SignOut, useStage } from './parts';
import { PlanLines } from './today';

const NAME = 'How far back Form goes';
/** Days to keep. 0 means until you remove it yourself. */
type Span = 0 | 14 | 92;
type Rules = Record<GroupKey, Span>;
const SPANS: readonly { value: Span; label: string }[] = [{ value: 14, label: 'Two weeks' }, { value: 92, label: 'Three months' }, { value: 0, label: 'Until I remove it' }];
const AGE: Record<Span, string> = { 0: '', 14: 'two weeks', 92: 'three months' };
const ALWAYS: Rules = { workouts: 0, body: 0, photos: 0, coach: 0, health: 0 }, ALL_DAYS = 118;
const MONTHS: readonly [string, number][] = [['Sep', 118], ['Oct', 89], ['Nov', 58], ['Dec', 28]];
type Sent = { group: GroupKey; span: Span; ids: string[] };

export default function V9({ state }: { state: string }) {
  const { s, act } = useForm(), [at, setAt] = useState<'today' | 'line' | 'leave' | 'after'>(state === 'start' ? 'today' : state === 'leave' || state === 'after' ? state : 'line');
  const [rules, setRules] = useState<Rules>(ALWAYS), [last, setLast] = useState<{ sent: Sent; before: State; was: Rules } | null>(null), [stuck, setStuck] = useState<Sent | null>(() => (state === 'problem' ? { group: 'workouts', span: 92, ids: kept(s, 'workouts').filter((i) => i.ago > 92).map((i) => i.id) } : null)), [mail, setMail] = useState(false);
  if (at === 'after' && s.deletion) return <After mail={mail} onClose={() => setAt('today')} />;
  if (!s.signedIn) return <SignedOut name={NAME} onStatus={() => setAt('after')} />;
  const use = (sent: Sent) => {
    setStuck(null); setLast({ sent, before: s, was: rules }); setRules({ ...rules, [sent.group]: sent.span }); if (sent.ids.length) act({ do: 'remove', ids: sent.ids });
  };
  const undo = () => { if (last) { act({ do: 'putBack', ids: last.sent.ids }); setRules(last.was); } setLast(null); };
  if (at === 'leave') return <Leave mail={mail} setMail={setMail} onBack={() => setAt('line')} onGone={() => setAt('after')} />;
  if (at === 'line') return <TimeLine startSettings={state === 'settings'} first={state === 'rule' ? 'photos' : state === 'problem' ? 'workouts' : null} trying={state === 'rule' || state === 'problem' ? 92 : null} rules={rules} last={last?.sent ?? null} stuck={stuck} use={use} undo={undo} onBack={() => { setLast(null); setAt('today'); }} onLeave={() => setAt('leave')} />;
  return <Today rules={rules} onOpen={() => setAt('line')} />;
}
function Today({ rules, onOpen }: { rules: Rules; onOpen: () => void }) {
  const { s, look } = useForm(), w = kept(s, 'workouts'), limited = GROUP_KEYS.filter((g) => rules[g]).length; useScreen(`${NAME}: today`);
  return <Page><View style={{ gap: 20, paddingTop: 10 }}><View><Txt as="small" tone={look.soft}>Tuesday, December 29</Txt><Txt as="title">Lower body</Txt></View><PlanLines />
    <Pressable testID="open-line" accessibilityRole="button" onPress={onOpen} style={({ pressed }) => ({ backgroundColor: pressed ? look.quiet : look.lifted, borderRadius: look.corner, padding: 16, gap: 8 })}>
      <View style={st.between}><Txt as="smallStrong" tone={look.deep}>Settings and what Form keeps</Txt><Glyph name="chevron-right" size={20} tone={look.deep} /></View>
      <Txt as="head">{w.length ? `Your workouts go back to ${dayName(w[w.length - 1].ago).split(', ')[1]}` : 'No workouts are kept'}</Txt><Track items={w} /><Txt as="small" tone={look.soft}>{limited ? `${limited} of 5 kinds are cleared by themselves as they get old.` : 'Nothing is cleared by itself. You can change that.'}</Txt></Pressable>
  </View></Page>;
}
/** September on the left, today on the right, a mark for each day something was kept. Hollow marks are the ones that would go. */
function Track({ items, going, full }: { items: readonly Item[]; going?: ReadonlySet<string>; full?: boolean }) {
  const { look } = useForm(), days = [...new Map(items.map((i) => [i.ago, i])).values()], out = (d: number) => !!going && items.filter((i) => i.ago === d).every((i) => going.has(i.id)), all = items.length > 0 && items.every((i) => going?.has(i.id));
  return <View aria-hidden importantForAccessibility="no-hide-descendants" style={{ height: 16, justifyContent: 'center', marginRight: 6 }}><View style={{ height: 4, borderRadius: 2, backgroundColor: look.quiet }} />
    {full ? items.length ? <View style={{ position: 'absolute', left: 0, right: 0, height: 9, borderRadius: 5, borderWidth: 1.5, borderColor: all ? look.soft : look.deep, backgroundColor: all ? 'transparent' : look.deep }} /> : null
      : days.map((i) => <View key={i.ago} style={{ position: 'absolute', left: `${(1 - i.ago / ALL_DAYS) * 100}%`, width: 9, height: 9, marginLeft: i.ago > 114 ? 0 : -4, borderRadius: 5, borderWidth: 1.5, borderColor: out(i.ago) ? look.soft : look.deep, backgroundColor: out(i.ago) ? look.paper : look.deep }} />)}</View>;
}
function TimeLine({ startSettings, first, trying, rules, last, stuck, use, undo, onBack, onLeave }: { startSettings: boolean; first: GroupKey | null; trying: Span | null; rules: Rules; last: Sent | null; stuck: Sent | null; use: (x: Sent) => void; undo: () => void; onBack: () => void; onLeave: () => void }) {
  const { s, look, text } = useForm(), [open, setOpen] = useState<GroupKey | null>(first), [part, setPart] = useState<'kept' | 'settings'>(startSettings ? 'settings' : 'kept'), [end, setEnd] = useState<'copy' | 'out' | null>(null), oldest = Math.max(0, ...kept(s).filter((i) => i.group !== 'health').map((i) => i.ago)); useScreen(`${NAME}: ${part === 'settings' ? 'settings' : open ? GROUPS[open].name.toLowerCase() : 'all of it'}`);
  return <Page back="Today" onBack={onBack}><View style={{ gap: 16 }}>
    <Choose name="Show" testID="part" value={part} options={[{ value: 'kept', label: 'What Form keeps' }, { value: 'settings', label: 'Settings' }]} onPick={setPart} />
    {part === 'settings' ? <Arrive key="settings"><SettingList /></Arrive> : <Arrive key="kept" style={{ gap: 12 }}>
      <View style={[st.row, { alignItems: 'flex-end' }]}><Txt as="number">{oldest}</Txt><Txt as="head" style={{ flex: 1, paddingBottom: 6 }}>{oldest ? `days, back to ${dayName(oldest).split(', ')[1]}` : 'days. Nothing is kept by day'}</Txt></View>
      <View aria-hidden importantForAccessibility="no-hide-descendants" style={{ height: 24 * text }}>{MONTHS.map(([m, d]) => <Txt key={m} as="small" tone={look.soft} style={{ position: 'absolute', left: `${(1 - d / ALL_DAYS) * 100}%` }}>{m}</Txt>)}</View>
      {GROUP_KEYS.map((g) => <Row key={g} group={g} rule={rules[g]} open={open === g} trying={first === g ? trying : null} last={last?.group === g ? last : null} stuck={stuck?.group === g ? stuck : null} use={use} undo={undo} onOpen={() => setOpen(open === g ? null : g)} />)}
      <Pressable testID="leave" accessibilityRole="button" onPress={onLeave} style={({ pressed }) => ({ minHeight: 64, gap: 6, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}><View style={st.between}><Txt as="strong" tone={look.alert} style={{ flex: 1 }}>Keep nothing: delete my account</Txt><Glyph name="chevron-right" size={18} tone={look.alert} /></View><Track items={[]} /></Pressable>
    </Arrive>}
    <View><Link testID="line-copy" label="Take a copy of everything" icon="share" onPress={() => setEnd(end === 'copy' ? null : 'copy')} style={{ marginLeft: -10 }} />{end === 'copy' ? <Arrive style={{ gap: 10, paddingBottom: 12 }}><Txt>A diary to read and a spreadsheet. Both open without Form.</Txt><CopyMaker /></Arrive> : null}
      <Link testID="line-out" label="Sign out" icon="log-out" onPress={() => setEnd(end === 'out' ? null : 'out')} style={{ marginLeft: -10 }} />{end === 'out' ? <Arrive style={{ paddingBottom: 12 }}><SignOut /></Arrive> : null}</View>
  </View></Page>;
}
function Row({ group, rule, open, trying, last, stuck, use, undo, onOpen }: { group: GroupKey; rule: Span; open: boolean; trying: Span | null; last: Sent | null; stuck: Sent | null; use: (x: Sent) => void; undo: () => void; onOpen: () => void }) {
  const { s, look } = useForm(), items = kept(s, group), [span, setSpan] = useState<Span>(trying ?? rule), [spare, setSpare] = useState<string[]>([]), [list, setList] = useState(false), health = group === 'health', fresh = span !== rule, seen = useRef(rule);
  // Whether a new limit was used or undone, the answer shown is the one that now holds.
  useEffect(() => { if (seen.current !== rule) { seen.current = rule; setSpan(rule); setSpare([]); } }, [rule]);
  // A health reading has no single day, so a limit clears its older days and leaves the reading itself.
  const old = fresh && span && !health ? items.filter((i) => i.ago > span) : [], going = old.filter((i) => !spare.includes(i.id)), stay = items.length - going.length;
  return <View style={open ? { backgroundColor: look.lifted, borderRadius: look.corner, marginHorizontal: -10, paddingHorizontal: 10, paddingBottom: 14 } : null}>
    <Pressable testID={`row-${group}`} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${items.length ? countOf(items.length, group) : `No ${GROUPS[group].many}`}. ${rule ? `Kept for ${AGE[rule]}` : 'Kept until you remove them'}`} onPress={onOpen} style={({ pressed }) => ({ minHeight: 64, justifyContent: 'center', gap: 4, opacity: pressed ? 0.6 : 1 })}>
      <View style={st.between}><Txt as="strong" style={{ flex: 1 }}>{items.length ? `${items.length} ${items.length === 1 ? GROUPS[group].one : GROUPS[group].many}` : `No ${GROUPS[group].many}`}</Txt><Wash on={rule}><Txt as="small" tone={look.soft}>{rule ? `Kept ${AGE[rule]}` : ''}</Txt></Wash><Glyph name={open ? 'chevron-up' : 'chevron-down'} size={18} tone={look.soft} /></View><Track items={items} going={open ? new Set(going.map((i) => i.id)) : undefined} full={health} /></Pressable>
    {open ? <Arrive style={{ gap: 12, paddingTop: 6 }}>
      <PlaceMark group={group} />
      {stuck ? <Trouble text="No connection. The change is saved on this phone, and nothing in your account has been removed yet." action="Try again" onAction={() => use(stuck)} /> : last && !fresh ? <Done text={last.span ? `Kept for ${AGE[last.span]} from now on${last.ids.length ? `. ${last.ids.length} older ones removed` : ''}` : 'Kept until you remove them'} onUndo={undo} /> : null}
      <View style={{ gap: 8 }}><Txt as="smallStrong">Keep each one for</Txt><Choose name={`Keep ${GROUPS[group].many} for`} testID="span" value={span} options={SPANS} onPick={(v) => { setSpan(v); setSpare([]); }} /></View>
      {fresh && !stuck ? <Arrive key={span} style={{ gap: 10 }}>
        <Txt>{span ? health ? `Days older than ${AGE[span]} leave Form’s copy, now and from here on. Apple Health keeps its own.` : `${going.length ? `${countOf(going.length, group)} would go now and ${stay} would stay.` : 'Nothing goes now.'} After that, each one goes when it’s ${AGE[span]} old.` : 'Nothing goes by itself any more. What is already gone stays gone.'}</Txt>
        {old.length ? <View><Txt as="smallStrong">Keep any of these for good?</Txt>{old.slice(0, 4).map((i) => { const on = spare.includes(i.id); return <Pressable key={i.id} testID={`spare-${i.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => setSpare(on ? spare.filter((x) => x !== i.id) : [...spare, i.id])} style={[st.row, { minHeight: 46 }]}><Glyph name={on ? 'circle-check' : 'circle-dashed'} size={20} tone={on ? look.deep : look.soft} /><Txt style={{ flex: 1 }}>{`${i.title}, ${i.date}`}</Txt></Pressable>; })}</View> : null}
        <View style={st.wrap}><Button testID="use-span" label={span ? `Keep for ${AGE[span]}` : 'Keep until I remove it'} onPress={() => use({ group, span, ids: going.map((i) => i.id) })} /><Button testID="leave-span" kind="quiet" label="Leave as it is" onPress={() => { setSpan(rule); setSpare([]); }} /></View>
      </Arrive> : <><Link testID="each-one" label={list ? 'Hide each one' : 'See or remove single ones'} icon={list ? 'chevron-up' : 'chevron-down'} onPress={() => setList(!list)} style={{ marginLeft: -10 }} />{list ? <Arrive><GroupThings group={group} first={4} /></Arrive> : null}</>}
    </Arrive> : null}
  </View>;
}
/** Settings sit apart here: a plain list with what each is set to, changed in place. */
function SettingList() {
  const { s, look } = useForm(), [open, setOpen] = useState<SettingKey | null>(null), keys = ['unit', 'text', 'reminders', 'remindAt', 'voice', 'rest', 'cover', 'coachHealth'] as const;
  return <View>{keys.filter((k) => k !== 'remindAt' || s.settings.reminders).map((key) => { const on = open === key; return <View key={key}><Pressable testID={`list-${key}`} accessibilityRole="button" accessibilityState={{ expanded: on }} onPress={() => setOpen(on ? null : key)} style={({ pressed }) => [st.between, { minHeight: 54, opacity: pressed ? 0.6 : 1 }]}><Txt style={{ flex: 1 }}>{SETTING[key]}</Txt><Wash on={s.settings[key]}><Txt as="strong" tone={look.deep}>{label(key, s.settings[key] as never)}</Txt></Wash></Pressable>{on ? <Arrive style={{ gap: 8, paddingBottom: 14 }}><Pick setting={key} /><UndoFor keys={[key]} /></Arrive> : null}</View>; })}</View>;
}

/** One moment on the way to nothing. */
function Moment({ when, what, mark, children }: { when: string; what: string; mark?: 'done' | 'working'; children?: ReactNode }) {
  const { look } = useForm();
  return <View style={[st.top, { gap: 14 }]}><View style={{ width: 24, alignItems: 'center', paddingTop: 1 }}><Glyph name={mark === 'done' ? 'circle-check' : mark === 'working' ? 'circle-dashed' : 'circle-dot'} size={20} tone={look.deep} /></View><View style={{ flex: 1, gap: 3 }}><Txt as="smallStrong" tone={look.deep}>{when}</Txt><Txt as="strong">{what}</Txt>{children}</View></View>;
}
function Leave({ mail, setMail, onBack, onGone }: { mail: boolean; setMail: (on: boolean) => void; onBack: () => void; onGone: () => void }) {
  const { s, act, look } = useForm(), [sure, setSure] = useState(false), small = (t: string) => <Txt as="small" tone={look.soft}>{t}</Txt>; useScreen(`${NAME}: delete account`);
  return <View style={{ flex: 1 }}><Page back="What Form keeps" onBack={onBack} foot={<Button testID="delete" kind="alert" label="Delete my account" onPress={() => setSure(true)} />}><View style={{ gap: 20 }}>
    <View style={{ gap: 6 }}><Txt as="title">Keep nothing, and delete the account</Txt><Txt>{LEAVE.final}</Txt></View>
    <Moment when="When you confirm" what="The account closes on every device">{small(`Photos and workouts on this phone are removed.${s.otherDevices ? ' Your iPad is signed out. Sets it never sent stay on it.' : ''}`)}</Moment>
    <Moment when="After that" what="Your data is deleted"><View style={{ paddingVertical: 4 }}><Bullets lines={LEAVE.goes} /></View>{small(LEAVE.time)}</Moment>
    <Moment when="No date yet" what="Older server backups">{small('There is no set date for clearing them.')}</Moment>
    <Moment when="Stays" what="Three small records">{LEAVE.stays.slice(0, 3).map((x) => <Txt key={x.title} as="small" tone={look.soft}>{`${x.title}. ${x.detail}`}</Txt>)}</Moment>
    <View style={{ gap: 6 }}><Txt as="head">Not part of this</Txt><Txt>Apple Health keeps its own readings.</Txt><Membership /></View>
    <View style={st.between}><View style={{ flex: 1 }}><Txt as="strong">One last email when it’s finished</Txt>{small('Form uses your address once more, then deletes it.')}</View><Switch testID="last-mail" name="One last email when it’s finished" on={mail} onPress={() => setMail(!mail)} /></View>
    <CopyMaker quiet makeLabel="Take a copy first" />
  </View></Page>{sure ? <ConfirmSheet method="apple" onClose={() => setSure(false)} onDone={() => { act({ do: 'delete' }); onGone(); }} /> : null}</View>;
}
/* The same line of time, emptying. */
const LINE_OF: Record<GroupKey, string> = { workouts: 'Profile', body: 'Body', photos: 'Body', coach: 'Coach', health: 'Copied' };
function After({ mail, onClose }: { mail: boolean; onClose: () => void }) {
  const { title, body, stage } = useStage(), { s, look } = useForm(), rows = progress(stage), gone = (g: GroupKey) => g === 'photos' || rows.find((r) => r.title.startsWith(LINE_OF[g]))?.state === 'done'; useScreen(`${NAME}: deletion under way`);
  return <Page foot={<CheckAgain />}><View style={{ gap: 18, paddingTop: 16 }}><View style={{ gap: 6 }}><Txt as="title">{title}</Txt><Txt>{body}</Txt></View>
    <View style={{ gap: 14 }}>{GROUP_KEYS.map((g) => <View key={g} accessible style={{ gap: 4 }}><View style={st.between}><Txt as="strong" style={{ flex: 1 }}>{GROUPS[g].name}</Txt><Wash on={gone(g)}><Txt as="small" tone={gone(g) ? look.deep : look.soft} style={{ textAlign: 'right' }}>{gone(g) ? 'Deleted' : 'Not deleted yet'}</Txt></Wash></View><Track items={gone(g) ? [] : kept(s, g)} going={new Set(kept(s, g).map((i) => i.id))} full={g === 'health'} /></View>)}</View>
    <Moment when="Name, email and sign-in" what={stage ? 'Deleted' : 'Closed, not deleted yet'} mark={stage ? 'done' : 'working'} /><Moment when="No date yet" what="Older server backups"><Txt as="small" tone={look.soft}>There is no set date for clearing them.</Txt></Moment>
    <Membership />{mail ? <Txt tone={look.soft}>{stage === 2 ? 'We sent the last email and deleted your address.' : 'One email will tell you when it’s finished.'}</Txt> : null}<RequestLine /><Link label="Close this" onPress={onClose} style={{ marginLeft: -10 }} /></View></Page>;
}
