// 9. Clinical. Settings and data by place: this phone, your Form account, Apple. You clear a place; a deletion is followed place by place.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import type { IconName } from '../../shared/icons';
import { countOf, GROUPS, kept, LEAVE, NAME as SETTING, progress, type GroupKey, type SettingKey } from './data';
import { Arrive, Button, Done, Glyph, Link, Page, Pick, st, Switch, Trouble, Txt, UndoFor, useForm, useScreen } from './kit';
import { CheckAgain, ConfirmSheet, CopyMaker, GroupThings, Membership, RequestLine, SignedOut, SignOut, Stays, useStage } from './parts';
import { PlanLines } from './today';

const NAME = 'Where it lives';
type Place = 'phone' | 'account' | 'apple';
const PLACES: Record<Place, { name: string; icon: IconName; line: string }> = {
  phone: { name: 'This phone', icon: 'lock-keyhole', line: 'Only here. Lose the phone and these are gone, unless you took a copy.' },
  account: { name: 'Form account', icon: 'cloud', line: 'The same on every device you sign in to.' },
  apple: { name: 'Apple', icon: 'heart', line: 'Apple keeps these. Form can only read or point to them.' },
};
type Sending = 'waiting' | 'sending' | 'failed' | 'sent';
export default function V9({ state }: { state: string }) {
  const { s } = useForm(), [at, setAt] = useState<'today' | 'places' | 'leave' | 'after'>(state === 'start' ? 'today' : state === 'leave' || state === 'after' ? state : 'places');
  const [place, setPlace] = useState<Place>(state === 'account' || state === 'apple' ? state : 'phone'), [sets, setSets] = useState<Sending>(state === 'problem' ? 'failed' : 'waiting'), [mail, setMail] = useState(false), timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const send = () => { setSets('sending'); timer.current = setTimeout(() => setSets('sent'), 900); };
  if (at === 'after' && s.deletion) return <After mail={mail} onClose={() => setAt('today')} />;
  if (!s.signedIn) return <SignedOut name={NAME} onStatus={() => setAt('after')} />;
  if (at === 'places') return <Places place={place} setPlace={setPlace} sets={sets} send={send} onBack={() => setAt('today')} onLeave={() => setAt('leave')} />;
  if (at === 'leave') return <Leave sets={sets} mail={mail} setMail={setMail} onBack={() => setAt('places')} onGone={() => setAt('after')} />;
  return <Today sets={sets} onOpen={(p) => { setPlace(p); setAt('places'); }} />;
}
function Today({ sets, onOpen }: { sets: Sending; onOpen: (p: Place) => void }) {
  const { s, look } = useForm(); useScreen(`${NAME}: today`);
  const mark = (p: Place, text: string) => <Pressable key={p} testID={`mark-${p}`} accessibilityRole="button" onPress={() => onOpen(p)} style={({ pressed }) => [st.row, { minHeight: 48, borderRadius: look.small, paddingHorizontal: 12, marginHorizontal: -12, backgroundColor: pressed ? look.quiet : 'transparent' }]}><Glyph name={PLACES[p].icon} size={19} tone={look.deep} /><Txt style={{ flex: 1 }}>{text}</Txt><Glyph name="chevron-right" size={18} tone={look.soft} /></Pressable>;
  return <Page><View style={{ gap: 18, paddingTop: 10 }}><View><Txt as="small" tone={look.soft}>Tuesday, December 29</Txt><Txt as="title">Lower body</Txt></View><PlanLines />
    <View style={{ gap: 2 }}><Txt as="smallStrong" tone={look.soft}>Where your things are</Txt>{mark('phone', sets === 'sent' ? `${countOf(kept(s, 'photos').length, 'photos')} on this phone` : `2 sets still on this phone, not in your account yet`)}{mark('account', `${countOf(kept(s, 'workouts').length, 'workouts')} in your Form account`)}{mark('apple', 'Sleep, heart rate and steps in Apple Health')}</View>
  </View></Page>;
}
function Places({ place, setPlace, sets, send, onBack, onLeave }: { place: Place; setPlace: (p: Place) => void; sets: Sending; send: () => void; onBack: () => void; onLeave: () => void }) {
  const { s, look } = useForm(), [open, setOpen] = useState<GroupKey | null>(null), [out, setOut] = useState(false), photos = kept(s, 'photos').length, account = (['workouts', 'body', 'coach'] as const).reduce((n, g) => n + kept(s, g).length, 0); useScreen(`${NAME}: ${PLACES[place].name.toLowerCase()}`);
  const n: Record<Place, string> = { phone: String(photos + (sets === 'sent' ? 0 : 2)), account: String(account), apple: String(kept(s, 'health').length) };
  const things = (group: GroupKey, note: string) => <View key={group}><Pressable testID={`at-${group}`} accessibilityRole="button" accessibilityState={{ expanded: open === group }} onPress={() => setOpen(open === group ? null : group)} style={({ pressed }) => [st.between, { minHeight: 58, opacity: pressed ? 0.6 : 1 }]}><Txt as="title" style={[st.tabular, { minWidth: 44 }]}>{kept(s, group).length}</Txt><View style={{ flex: 1 }}><Txt as="strong">{GROUPS[group].name}</Txt><Txt as="small" tone={look.soft}>{note}</Txt></View><Glyph name={open === group ? 'chevron-up' : 'chevron-down'} size={20} tone={look.soft} /></Pressable>{open === group ? <Arrive style={{ paddingBottom: 10 }}><GroupThings group={group} first={3} /></Arrive> : null}</View>;
  const setting = (key: SettingKey) => <View key={key} style={{ gap: 6 }}><Txt as="smallStrong">{SETTING[key]}</Txt><Pick setting={key} /><UndoFor keys={[key]} /></View>;
  return <Page back="Today" onBack={onBack}><View style={{ gap: 18 }}>
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: 6 }}>{(Object.keys(PLACES) as Place[]).map((p) => { const on = p === place; return <Pressable key={p} testID={`place-${p}`} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={`${PLACES[p].name}, ${n[p]} things`} onPress={() => { setPlace(p); setOpen(null); }} style={({ pressed }) => ({ flex: on ? 1.5 : 1, minHeight: 92, borderRadius: look.corner, padding: 13, justifyContent: 'space-between', backgroundColor: on ? look.wash : pressed ? look.quietDown : look.quiet })}><Glyph name={PLACES[p].icon} size={19} tone={look.deep} /><View><Txt as={on ? 'title' : 'head'} style={st.tabular}>{n[p]}</Txt><Txt as="small" tone={on ? look.ink : look.soft}>{PLACES[p].name}</Txt></View></Pressable>; })}</View>
    <Arrive key={place} style={{ gap: 18 }}><Txt>{PLACES[place].line}</Txt>
      {place === 'phone' ? <>
        <View style={{ gap: 8 }}><View style={st.top}><Txt as="title" style={{ minWidth: 44 }}>{sets === 'sent' ? '0' : '2'}</Txt><View style={{ flex: 1 }}><Txt as="strong">Sets not in your account yet</Txt><Txt as="small" tone={look.soft}>{sets === 'sent' ? 'Everything you logged has been sent.' : 'From today’s warm-up.'}</Txt></View></View>
          {sets === 'failed' ? <Trouble text="No connection, so the two sets weren’t sent. They’re safe on this phone." action="Try again" onAction={send} /> : sets === 'sent' ? <Done text="Both sets are in your account" /> : <Button testID="send-sets" kind="quiet" label={sets === 'sending' ? 'Sending' : 'Send them now'} disabled={sets === 'sending'} onPress={send} />}</View>
        {things('photos', 'Never uploaded')}<Txt as="head">Set for this phone only</Txt>{(['text', 'rest', 'cover'] as const).map(setting)}</> : null}
      {place === 'account' ? <><View>{things('workouts', 'Since September 2')}{things('body', 'Weight, waist and height')}{things('coach', 'What you and Coach said')}</View><Txt as="head">The same on every device</Txt>{(['unit', 'voice', 'reminders'] as const).map(setting)}
        <View style={{ gap: 8 }}><Txt as="head">Signed in on</Txt><Txt>This iPhone</Txt><SignOut unsent={sets !== 'sent'} /></View></> : null}
      {place === 'apple' ? <><View>{things('health', 'Form keeps a copy in your account')}</View><Txt>Removing them here removes Form’s copy. To stop Form reading more, open the Health app, then Sharing, then Apps.</Txt>{setting('coachHealth')}<Txt as="head">Your membership</Txt><Txt>Apple bills it and only Apple can cancel it.</Txt><Membership /></> : null}
    </Arrive>
    <View><Link testID="places-copy" label="Take a copy from all three" icon="share" onPress={() => setOut(!out)} style={{ marginLeft: -10 }} />{out ? <Arrive style={{ gap: 10, paddingBottom: 10 }}><Txt>A diary to read, a spreadsheet, and your photos as pictures.</Txt><CopyMaker /></Arrive> : null}<Link testID="leave" label="Delete my account" icon="trash-2" onPress={onLeave} tone={look.alert} style={{ marginLeft: -10 }} /></View>
  </View></Page>;
}
/** One place on the leaving board. */
function Block({ icon, name, state, children }: { icon: IconName; name: string; state: string; children?: ReactNode }) {
  const { look } = useForm();
  return <View style={[st.top, { gap: 14 }]}><View style={{ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: look.quiet }}><Glyph name={icon} size={20} tone={look.deep} /></View><View style={{ flex: 1, gap: 3 }}><Txt as="small" tone={look.soft}>{name}</Txt><Txt as="strong">{state}</Txt>{children}</View></View>;
}
function Leave({ sets, mail, setMail, onBack, onGone }: { sets: Sending; mail: boolean; setMail: (on: boolean) => void; onBack: () => void; onGone: () => void }) {
  const { s, act, look } = useForm(), [sure, setSure] = useState(false), [more, setMore] = useState(false), small = (t: string) => <Txt as="small" tone={look.soft}>{t}</Txt>; useScreen(`${NAME}: delete account`);
  return <View style={{ flex: 1 }}><Page back="Places" onBack={onBack} foot={<Button testID="delete" kind="alert" label="Delete my account" onPress={() => setSure(true)} />}><View style={{ gap: 20 }}>
    <View style={{ gap: 6 }}><Txt as="title">What happens in each place</Txt><Txt>{LEAVE.final}</Txt></View>
    <Block icon="cloud" name="Your Form account" state="Closed at once, then deleted">{small('Name, sign-in, plan, workouts, measurements, conversations and the copied Health readings.')}<Link testID="acc-stays" label={more ? 'Hide what stays' : 'What stays there'} onPress={() => setMore(!more)} style={{ marginLeft: -10 }} />{more ? <Arrive><Stays short /></Arrive> : null}</Block>
    <Block icon="lock-keyhole" name="This phone" state="Photos and saved sets removed">{small(`Form keeps the deletion request here, so you can check on it.${sets === 'sent' ? '' : ' Two sets were never sent. They go too.'}`)}</Block>
    {s.otherDevices ? <Block icon="log-out" name="Your iPad" state="Signed out">{small('Sets it never sent stay on it until you remove Form there.')}</Block> : null}
    <Block icon="heart" name="Apple" state="Nothing changes">{small('Apple Health keeps its own readings.')}<Membership /></Block>
    <View style={st.between}><View style={{ flex: 1 }}><Txt as="strong">One last email when it’s finished</Txt>{small('Form uses your address once more, then deletes it.')}</View><Switch testID="last-mail" name="One last email when it’s finished" on={mail} onPress={() => setMail(!mail)} /></View>
    <CopyMaker quiet makeLabel="Take a copy first" />
  </View></Page>{sure ? <ConfirmSheet method="apple" onClose={() => setSure(false)} onDone={() => { act({ do: 'delete' }); onGone(); }} /> : null}</View>;
}
function After({ mail, onClose }: { mail: boolean; onClose: () => void }) {
  const { title, body, stage } = useStage(), { look } = useForm(), rows = progress(stage), left = rows.filter((r) => r.state === 'working').map((r) => r.title.toLowerCase()); useScreen(`${NAME}: deletion under way`);
  return <Page foot={<CheckAgain />}><View style={{ gap: 20, paddingTop: 16 }}><View style={{ gap: 6 }}><Txt as="title">{title}</Txt><Txt>{body}</Txt></View>
    <Block icon={stage === 2 ? 'circle-check' : 'circle-dashed'} name="Your Form account" state={stage === 2 ? 'Deleted' : 'Closed, still deleting'}>{left.length ? <Txt as="small" tone={look.soft}>{`Still there: ${left.join(', ')}.`}</Txt> : <Txt as="small" tone={look.soft}>Older server backups are kept for now. No clearing date is set.</Txt>}</Block>
    <Block icon="circle-check" name="This phone" state="Photos and sets removed"><Txt as="small" tone={look.soft}>Only the deletion request is left.</Txt></Block>
    <Block icon="circle-check" name="Your other devices" state="Signed out" />
    <Block icon="heart" name="Apple" state="Unchanged"><Membership /></Block>
    {mail ? <Txt tone={look.soft}>{stage === 2 ? 'We sent the last email and deleted your address.' : 'One email will tell you when it’s finished.'}</Txt> : null}<RequestLine /><Link label="Close this" onPress={onClose} style={{ marginLeft: -10 }} /></View></Page>;
}
