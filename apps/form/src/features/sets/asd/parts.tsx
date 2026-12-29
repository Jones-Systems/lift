// What every take must say the same way: making a copy, signing out, confirming it's you, and following a deletion.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { codeMatches, countOf, diaryLines, GROUP_KEYS, GROUPS, kept, LEAVE, progress, REQUEST, SAMPLE_CODE, sheetRows, SIGN_IN, STAGE_BODY, STAGE_TITLE, SUBSCRIPTIONS, type GroupKey, type Item, type Method } from './data';
import { Arrive, Button, Choose, Done, Field, Glyph, Link, openLink, Sheet, st, Trouble, Txt, useForm, useRemoval, useSafe, Page, useScreen, type Removed } from './kit';

/* ---------- a copy ---------- */
/** Makes the two files. The first try fails when the take opened in its "problem" state, so the way back can be seen. */
export function useCopy(failFirst = false) {
  const { act, s } = useForm(), fail = useRef(failFirst), timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const make = useCallback(() => { act({ do: 'copy', to: 'making' }); timer.current = setTimeout(() => { act({ do: 'copy', to: fail.current ? 'failed' : 'ready' }); fail.current = false; }, 900); }, [act]);
  return { copy: s.copy, make, save: () => act({ do: 'copy', to: 'saved' }) };
}
export const COPY_FAILED = 'The copy didn’t finish because the connection dropped. Nothing was saved, and nothing in Form changed.';
/** Make it, see that it is ready, save it. One button that says what it will do next. */
export function CopyMaker({ failFirst, quiet, brief, makeLabel = 'Make my copy' }: { failFirst?: boolean; quiet?: boolean; /** For the foot of a screen, where a long message would push the page away. */ brief?: boolean; makeLabel?: string }) {
  const { copy, make, save } = useCopy(failFirst), kind = quiet ? 'quiet' : 'main';
  return (
    <View style={{ gap: 10 }}>
      {copy === 'none' ? <Button testID="copy-make" kind={kind} label={makeLabel} onPress={make} /> : null}
      {copy === 'making' ? <Button kind="quiet" label="Making your copy" disabled onPress={() => undefined} /> : null}
      {copy === 'failed' ? <Trouble text={brief ? 'The connection dropped, so there’s no copy yet.' : COPY_FAILED} action="Try again" onAction={make} /> : null}
      {copy === 'ready' ? <Arrive><Button testID="copy-save" kind={kind} label="Save both files" icon="share" onPress={save} /></Arrive> : null}
      {copy === 'saved' ? <Done text="Both files are saved where you chose. They hold private details, so keep them somewhere you trust." /> : null}
    </View>
  );
}
/** The first lines of the file for reading, exactly as it will print. */
export function DiaryPreview({ days = 2 }: { days?: number }) {
  const { s } = useForm();
  return <View style={{ gap: 14 }}>{kept(s, 'workouts').slice(0, days).map((w) => <View key={w.id}><Txt as="strong">{`${w.date}. ${w.title}, ${w.pages} minutes.`}</Txt><Txt>{`${diaryLines(w, s.settings.unit).join(' ')}${w.note ? ` You wrote: “${w.note}”` : ''}`}</Txt></View>)}</View>;
}
/** The first rows of the spreadsheet. Sideways, because a spreadsheet is wide. */
export function SheetPreview({ rows = 3 }: { rows?: number }) {
  const { s, look } = useForm();
  return <View style={{ gap: 4 }}>{sheetRows(s).slice(0, rows).map((r, i) => <View key={i} style={[st.top, { gap: 10 }]}><Txt as="small" tone={look.soft} style={{ width: 62 }}>{r[0]}</Txt><Txt as="small" style={{ flex: 1 }}>{r[1]}</Txt><Txt as="small" style={st.tabular}>{r[3]}</Txt></View>)}</View>;
}

/* ---------- groups ---------- */
export const PlaceMark = ({ group }: { group: GroupKey }) => { const { look } = useForm(); return <View style={[st.row, { gap: 7 }]}><Glyph name={GROUPS[group].place === 'phone' ? 'lock-keyhole' : GROUPS[group].place === 'apple' ? 'heart' : 'cloud'} size={17} tone={look.soft} /><Txt as="small" tone={look.soft} style={{ flex: 1 }}>{GROUPS[group].where}</Txt></View>; };
/** One group, opened: its things, newest first, and a way to remove one or all of them. */
export function GroupThings({ group, first = 4, onEmpty, was }: { group: GroupKey; first?: number; onEmpty?: string; was?: Removed }) {
  const { s, look } = useForm(), r = useRemoval(was), [all, setAll] = useState(false), [sure, setSure] = useState(false), items = kept(s, group), shown = all ? items : items.slice(0, first), unit = s.settings.unit, g = GROUPS[group];
  return (
    <View style={{ gap: 4 }}>
      {r.last ? <Done text={r.last.text} onUndo={r.back} /> : null}
      {items.length === 0 ? <Txt tone={look.soft}>{onEmpty ?? `Form keeps no ${g.many} now. ${g.gone}`}</Txt> : null}
      {shown.map((i) => <Thing key={i.id} item={i} unitText={i.detail(unit)} onRemove={() => { setSure(false); r.remove([i], `${i.title}, ${i.date}: removed`); }} />)}
      {items.length > shown.length ? <Link label={`Show all ${items.length}`} onPress={() => setAll(true)} style={{ marginLeft: -10 }} /> : null}
      {items.length > 1 ? sure
        ? <Arrive style={{ gap: 8, marginTop: 6 }}><Txt>{`Remove all ${countOf(items.length, group)}? ${g.gone}`}</Txt><View style={st.wrap}><Button testID={`remove-all-${group}`} kind="alert" label="Remove them all" onPress={() => { r.remove(items, `${countOf(items.length, group)} removed`); setSure(false); }} /><Button kind="quiet" label="Keep them" onPress={() => setSure(false)} /></View></Arrive>
        : <Link testID={`ask-all-${group}`} label={`Remove all ${items.length}`} onPress={() => setSure(true)} tone={look.alert} style={{ marginLeft: -10 }} /> : null}
      {r.last ? <Txt as="small" tone={look.soft}>You can undo this until you leave this page.</Txt> : null}
    </View>
  );
}
export function Thing({ item, unitText, onRemove }: { item: Item; unitText: string; onRemove: () => void }) {
  const { look } = useForm();
  return <View style={[st.between, { minHeight: 56, paddingVertical: 5 }]}><View style={{ flex: 1 }}><Txt as="smallStrong">{item.title}</Txt><Txt as="small" tone={look.soft}>{`${item.date}. ${unitText}`}</Txt></View><Link label="Remove" spoken={`Remove ${item.title}, ${item.date}`} onPress={onRemove} tone={look.ink} style={{ marginRight: -10 }} /></View>;
}
export const useCounts = () => { const { s } = useForm(); return GROUP_KEYS.map((group) => ({ group, n: kept(s, group).length })); };

/* ---------- signing out ---------- */
export function SignOut({ unsent = false }: { unsent?: boolean }) {
  const { s, act, look } = useForm(), [ask, setAsk] = useState<null | 'here' | 'all'>(null);
  return (
    <View style={{ gap: 8 }}>
      {s.otherDevices ? <View style={{ gap: 2 }}><Txt>You’re also signed in on an iPad, last used November 14.</Txt><Link testID="out-others" label="Sign out of the iPad" onPress={() => act({ do: 'signOutOthers' })} style={{ marginLeft: -10 }} /></View> : <Done text="The iPad is signed out. You’re still signed in here." />}
      {ask ? <Arrive style={{ gap: 10 }}>
        <Txt>{`Your plan, workouts and settings stay in your account.${unsent ? ' Two sets on this phone haven’t been sent yet. They go first.' : ''} Signing out doesn’t cancel a membership.`}</Txt>
        <View style={st.wrap}><Button testID="out-go" label={ask === 'all' ? 'Sign out everywhere' : 'Sign out here'} onPress={() => act({ do: 'signOut' })} /><Button kind="quiet" label="Stay signed in" onPress={() => setAsk(null)} /></View></Arrive>
        : <View style={st.wrap}><Button testID="out-here" kind="quiet" label="Sign out here" onPress={() => setAsk('here')} /><Button testID="out-all" kind="quiet" label="Everywhere" onPress={() => setAsk('all')} /></View>}
    </View>
  );
}

/* ---------- leaving ---------- */
export function Membership() {
  const { look } = useForm(), [opened, setOpened] = useState(false);
  return <View style={{ gap: 2 }}><Txt>{LEAVE.billing}</Txt><Link testID="apple-billing" label="Open Apple subscriptions" icon="external-link" onPress={() => { setOpened(true); openLink(SUBSCRIPTIONS); }} style={{ marginLeft: -10 }} />{opened ? <Txt as="small" tone={look.soft}>Apple’s page opens outside Form. Come back here when you’re done.</Txt> : null}</View>;
}
export function Bullets({ lines, icon = 'minus', tone }: { lines: readonly string[]; icon?: Parameters<typeof Glyph>[0]['name']; tone?: string }) {
  const { look } = useForm();
  return <View style={{ gap: 7 }}>{lines.map((l) => <View key={l} style={[st.top, { gap: 10 }]}><View style={{ paddingTop: 4 }}><Glyph name={icon} size={17} tone={tone ?? look.soft} /></View><Txt style={{ flex: 1 }}>{l}</Txt></View>)}</View>;
}
export function Stays({ short }: { short?: boolean }) {
  const { look } = useForm();
  return <View style={{ gap: short ? 6 : 12 }}>{LEAVE.stays.map((x) => <View key={x.title}><Txt as={short ? 'body' : 'strong'}>{x.title}</Txt><Txt as="small" tone={look.soft}>{x.detail}</Txt></View>)}</View>;
}
const METHODS: readonly Method[] = ['apple', 'google', 'text', 'email', 'password'];
/** Confirms with the way this person signs in, so nobody needs a password they never had. Closing it deletes nothing. */
export function Confirm({ method, onDone, lead, final = 'Delete my account' }: { method: Method; onDone: () => void; lead?: ReactNode; /** What the last button does, in words. */ final?: string }) {
  const { look } = useForm(), [way, setWay] = useState(method), [other, setOther] = useState(false), [asked, setAsked] = useState(false), [typed, setTyped] = useState(''), [wrong, setWrong] = useState<string | null>(null);
  const m = SIGN_IN[way], needsCode = way === 'text' || way === 'email';
  const change = (to: Method) => { setWay(to); setOther(false); setAsked(false); setTyped(''); setWrong(null); };
  const finish = () => {
    if (needsCode && !codeMatches(typed)) { setWrong('That code didn’t match. Nothing was deleted. Check it, or get a new one.'); return; }
    if (way === 'password' && typed.length < 6) { setWrong('That password didn’t work. Nothing was deleted. Enter it again.'); return; }
    onDone();
  };
  return (
    <View style={{ gap: 12 }}>
      {lead}
      <Txt>{`${m.by}, so that’s how you confirm. ${asked || way === 'password' ? '' : m.how}`.trim()}</Txt>
      {wrong ? <Trouble text={wrong} /> : null}
      {way === 'apple' || way === 'google' ? (asked
        ? <Arrive style={{ gap: 10 }}><Txt tone={look.soft}>{`${way === 'apple' ? 'Apple' : 'Google'}’s own screen appears here in the app.`}</Txt><Button testID="confirm-final" kind="alert" label={final} onPress={finish} /></Arrive>
        : <Button testID="confirm-ask" label={m.act} onPress={() => setAsked(true)} />) : null}
      {needsCode ? (asked
        ? <Arrive style={{ gap: 10 }}><Field testID="confirm-code" name="The six-digit code" hint="Six-digit code" code value={typed} onChange={(v) => { setTyped(v.slice(0, 7)); setWrong(null); }} onSubmit={finish} />
          <Link testID="confirm-fill" label={`Fill in ${SAMPLE_CODE.slice(0, 3)} ${SAMPLE_CODE.slice(3)} from ${way === 'text' ? 'Messages' : 'Mail'}`} onPress={() => { setTyped(`${SAMPLE_CODE.slice(0, 3)} ${SAMPLE_CODE.slice(3)}`); setWrong(null); }} style={{ marginLeft: -10 }} />
          <Button testID="confirm-final" kind="alert" label={final} disabled={typed.replace(/\D/g, '').length < 6} onPress={finish} /></Arrive>
        : <Button testID="confirm-ask" label={m.act} onPress={() => setAsked(true)} />) : null}
      {way === 'password' ? <View style={{ gap: 10 }}><Field testID="confirm-password" name="Account password" hint="Account password" secret value={typed} onChange={(v) => { setTyped(v); setWrong(null); }} onSubmit={finish} /><Button testID="confirm-final" kind="alert" label={final} disabled={!typed} onPress={finish} /></View> : null}
      {other ? <Choose name="Another way to confirm" value={way} options={METHODS.map((value) => ({ value, label: { apple: 'Apple', google: 'Google', text: 'Texted code', email: 'Emailed code', password: 'Password' }[value] }))} onPick={change} />
        : <Link label="I sign in another way" onPress={() => setOther(true)} style={{ marginLeft: -10 }} />}
    </View>
  );
}
export function ConfirmSheet({ method, onClose, onDone, title = 'Confirm it’s you', lead = LEAVE.final, final }: { method: Method; onClose: () => void; onDone: () => void; title?: string; lead?: string; final?: string }) {
  return <Sheet label={title} onClose={onClose}><Txt as="title">{title}</Txt><Confirm method={method} onDone={onDone} final={final} lead={<Txt as="strong">{lead}</Txt>} /><Button testID="confirm-stop" kind="quiet" label="Stop, delete nothing" onPress={onClose} /></Sheet>;
}
/** How far a deletion has come, one line each. Words carry the state as well as the mark. */
export function ProgressLines({ only, stage }: { only?: (title: string) => boolean; stage?: 0 | 1 | 2 }) {
  const { s, look } = useForm(), rows = progress(stage ?? s.deletion?.stage ?? 0).filter((r) => !only || only(r.title));
  return <View style={{ gap: 10 }}>{rows.map((r) => <View key={r.title} accessible style={[st.top, { gap: 10 }]}><View style={{ paddingTop: 3 }}><Glyph name={r.state === 'done' ? 'circle-check' : r.state === 'working' ? 'circle-dashed' : 'hourglass'} size={19} tone={r.state === 'done' ? look.deep : look.soft} /></View><View style={{ flex: 1 }}><Txt>{r.title}</Txt><Txt as="small" tone={look.soft}>{r.state === 'done' ? (r.title.startsWith('Account') ? 'Done' : 'Deleted') : r.state === 'working' ? 'Not deleted yet' : 'Kept for now. No clearing date is set.'}</Txt></View></View>)}</View>;
}
export function CheckAgain({ label = 'Check again' }: { label?: string }) {
  const { s, act, look } = useForm(), done = s.deletion?.stage === 2, [looked, setLooked] = useState(0);
  return done ? <Txt as="small" tone={look.soft} accessibilityLiveRegion="polite">Finished. There’s nothing more for you to do.</Txt>
    : <View style={{ gap: 4 }}><Button testID="check-again" kind="quiet" icon="refresh-cw" label={label} onPress={() => { act({ do: 'check' }); setLooked((n) => n + 1); }} />{looked ? <Txt as="small" tone={look.soft} accessibilityLiveRegion="polite">Checked just now.</Txt> : null}</View>;
}
export const useStage = () => { const { s } = useForm(), stage = s.deletion?.stage ?? 0; return { stage, title: STAGE_TITLE[stage], body: STAGE_BODY[stage] }; };
export function RequestLine() { const { look } = useForm(); return <Txt as="small" tone={look.soft} selectable>{`Request ${REQUEST}. It’s saved on this phone, so you can check without signing in.`}</Txt>; }
/** Where a signed-out person lands. A deletion under way is the first thing here, never hidden. */
export function SignedOut({ onStatus, name }: { onStatus?: () => void; name: string }) {
  const { s, act, look } = useForm(), safe = useSafe(); useScreen(`${name}: signed out`);
  return (
    <Page foot={s.deletion ? null : <Button testID="sign-in" label="Sign in" onPress={() => act({ do: 'signIn' })} />}>
      <View style={{ flex: 1, justifyContent: 'center', gap: 14, paddingBottom: safe.bottom }}>
        <Txt as="title">{s.deletion ? 'Form' : 'You’re signed out'}</Txt>
        {s.deletion ? <><Txt>{s.deletion.stage === 2 ? 'An account that was used on this phone has been deleted.' : 'An account that was used on this phone is being deleted.'}</Txt>{onStatus ? <Button testID="see-status" label={s.deletion.stage === 2 ? 'See what was deleted' : 'See how far it is'} onPress={onStatus} /> : null}</> : <Txt tone={look.soft}>Your plan, workouts and settings are in your account. Sign in to see them again.</Txt>}
      </View>
    </Page>
  );
}
