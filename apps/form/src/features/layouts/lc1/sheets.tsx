// The parts every version shares: who sees what, asking, encouraging, meeting up, reporting and leaving.
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AUDIENCES, audienceNote, GROUP, MEASURES, nameOf, near, NOTES, OPEN_QUESTION, REASONS, SLOTS, TOGETHER, type Audience, type NearId } from './data';
import { Btn, c, Ease, Field, IconBtn, Mark, Panel, Pick, plain, Screen, SkinProvider, T, Toggle, Undo } from './kit';
import { useStore } from './store';

export function AudiencePick({ value, onPick }: { value: Audience; onPick: (a: Audience) => void }) {
  return <View accessibilityRole="radiogroup" style={z.gap6}>{(Object.keys(AUDIENCES) as Audience[]).map((a) => <Pick key={a} full id={`to-${a}`} label={AUDIENCES[a]} note={audienceNote[a]} on={value === a} onPress={() => onPick(a)} />)}</View>;
}
function Settings() {
  const { s, act, open } = useStore(), set = (k: keyof typeof s.shares) => act('settings', 'Saved', { shares: { ...s.shares, [k]: !s.shares[k] } });
  return (
    <>
      <T r="head">New posts go to</T>
      <AudiencePick value={s.audience} onPick={(audience) => act('settings', `New posts: ${AUDIENCES[audience].toLowerCase()}`, { audience })} />
      <T r="head">The group sees</T>
      <View><Toggle id="share-days" label="Days I trained" on={s.shares.days} onPress={() => set('days')} /><Toggle id="share-weights" label="My weights" on={s.shares.weights} onPress={() => set('weights')} /><Toggle id="share-notes" label="My workout notes" on={s.shares.notes} onPress={() => set('notes')} />
        <Toggle id="pause" label="Quiet week" note="The group sees you are away. No reminders." on={s.paused} onPress={() => act('settings', s.paused ? 'Quiet week is off' : 'Quiet week is on', { paused: !s.paused })} /></View>
      <Undo at="settings" />
      <View style={z.gap6}><Btn tone="quiet" icon="flag" label="Report someone" id="go-report" onPress={() => open('report')} />{s.inGroup ? <Btn tone="bare" label="Leave the group" id="go-leave" onPress={() => open('leave')} /> : null}</View>
    </>
  );
}
function Leave() {
  const { s, act, close } = useStore();
  return (
    <>
      <T>You can come back. Your posts are removed from the group, and your training stays yours.</T>
      <T soft>Nobody is told, unless you want to say so.</T>
      <Btn label="Leave the group" id="leave-yes" onPress={() => { act('left', 'You left the group', { inGroup: false, slot: null }); close(); }} />
      <Btn tone="quiet" label={s.paused ? 'Stay, keep the quiet week' : 'Take a quiet week instead'} id="leave-quiet" onPress={() => { act('people', 'Quiet week is on', { paused: true }); close(); }} />
    </>
  );
}
function Report({ who }: { who?: NearId }) {
  const { s, act, close, people } = useStore(), [id, setId] = useState<NearId | null>(who ?? null), [why, setWhy] = useState<string | null>(null);
  const done = (report: boolean) => { if (!id) return; act('people', report ? `Reported. ${nameOf(id)} is hidden` : `${nameOf(id)} is hidden`, { hidden: [...new Set([...s.hidden, id])], reported: report ? [...s.reported, id] : s.reported }); close(); };
  return (
    <>
      {who ? null : <View style={z.wrap}>{people.filter((p) => p !== 'you').map((p) => <Pick key={p} label={nameOf(p)} on={id === p} id={`who-${p}`} onPress={() => setId(p)} />)}</View>}
      <T soft>{id ? `${nameOf(id)} is not told who reported.` : 'Who is it about? They are not told.'}</T>
      <View accessibilityRole="radiogroup" style={z.gap6}>{REASONS.map((r) => <Pick key={r} full label={r} id={`why-${REASONS.indexOf(r)}`} on={why === r} onPress={() => setWhy(r)} />)}</View>
      <Btn label="Report and hide" id="report-send" disabled={!id || !why} onPress={() => done(true)} />
      <Btn tone="bare" label="Only hide, no report" id="hide-only" disabled={!id} onPress={() => done(false)} />
    </>
  );
}
function Note({ who = 'ruth' }: { who?: NearId }) {
  const { s, act, close } = useStore(), [text, setText] = useState('');
  const send = (note: string) => { act(`note-${who}`, `Sent to ${nameOf(who)}: ${note}`, { notes: { ...s.notes, [who]: note } }); close(); };
  return <><T soft>Only {nameOf(who)} sees this. No counts, no public likes.</T><View style={z.gap6}>{NOTES.map((n, i) => <Btn key={n} tone="quiet" label={n} id={`note-${i}`} onPress={() => send(n)} />)}</View><Field id="note-text" hint="Your own words" value={text} onChange={setText} onSend={() => send(text.trim())} /></>;
}
function Ask() {
  const { s, act, close } = useStore(), [text, setText] = useState(''), [to, setTo] = useState<Audience>(s.audience);
  const alike = /seat|chair|squat|warm|knee/i.test(text) ? MEASURES[/warm/i.test(text) ? 1 : 0] : null;
  return (
    <>
      <Field id="ask-text" hint="What do you want to know?" value={text} onChange={setText} />
      {alike ? <Ease style={z.alike}><T r="smallStrong">Already answered by 3 people</T><T r="small">{alike.ask}</T><T r="small" soft>{alike.answers.map((a) => `${nameOf(a.by)} ${a.value} ${alike.unit}`).join('  ·  ')}</T></Ease> : null}
      <T r="strong">Who can see it</T><AudiencePick value={to} onPick={setTo} />
      <Btn label="Post question" id="ask-post" disabled={!text.trim()} onPress={() => { act('asked', `Asked: ${text.trim()}`, { asked: { text: text.trim(), to } }); close(); }} />
    </>
  );
}
function Answer() {
  const { act, close } = useStore(), [text, setText] = useState(''), send = (answer: string) => { act('answer', `You answered: ${answer}`, { answer }); close(); };
  return <><View style={z.row}><Mark id="mei" /><T r="lead" style={z.flex}>{OPEN_QUESTION.text}</T></View><View style={z.gap6}>{OPEN_QUESTION.starts.map((q, i) => <Btn key={q} tone="quiet" label={q} id={`answer-${i}`} onPress={() => send(q)} />)}</View><Field id="answer-text" hint="Your own words" value={text} onChange={setText} onSend={() => send(text.trim())} /></>;
}
function Together() {
  const { s, act, close, visible } = useStore(), [slot, setSlot] = useState(s.slot ?? SLOTS[0].id);
  return (
    <>
      <T soft>Everyone does the same short session at the same time, each at home.</T>
      <View accessibilityRole="radiogroup" style={z.gap6}>{SLOTS.map((x) => <Pick key={x.id} full id={`slot-${x.id}`} label={`${x.day} ${x.time}`} note={`Free too: ${x.free.filter(visible).map(nameOf).join(', ') || 'nobody yet'}`} on={slot === x.id} onPress={() => setSlot(x.id)} />)}</View>
      <View style={z.alike}><T r="strong">{TOGETHER.name}</T>{TOGETHER.moves.map((m) => <T key={m.name} r="small">{m.name}, 2 × {m.reps}</T>)}</View>
      <Btn label={s.slot === slot ? 'You are in' : 'Join in'} id="slot-join" disabled={s.slot === slot} onPress={() => { const x = SLOTS.find((q) => q.id === slot)!; act('slot', `You are in, ${x.day} ${x.time}`, { slot }); close(); }} />
      {s.slot ? <Btn tone="bare" label="I can’t make it" id="slot-out" onPress={() => { act('slot', 'You are out this time', { slot: null }); close(); }} /> : null}
    </>
  );
}
const TITLES = { settings: 'Sharing and safety', leave: `Leave ${GROUP.name}?`, report: 'Report or hide', note: 'Encourage', ask: 'Ask a question', answer: 'Answer Mei', together: 'Do it together' } as const;
export function Sheets() {
  const { sheet, close } = useStore(); if (!sheet) return null;
  const inside: Record<keyof typeof TITLES, ReactNode> = { settings: <Settings />, leave: <Leave />, report: <Report who={sheet.who} />, note: <Note who={sheet.who} />, ask: <Ask />, answer: <Answer />, together: <Together /> };
  const title = sheet.who && sheet.name === 'note' ? `Encourage ${nameOf(sheet.who)}` : sheet.who && sheet.name === 'report' ? `Report or hide ${nameOf(sheet.who)}` : TITLES[sheet.name];
  return (
    <SkinProvider value={plain}>
      <View style={z.over} accessibilityViewIsModal>
        <Pressable accessibilityLabel="Close" accessibilityRole="button" style={z.scrim} onPress={close} />
        <Ease key={sheet.name} from={28} style={z.sheet}>
          <View style={z.head}><T r="head" header style={z.flex}>{title}</T><IconBtn icon="x" label="Close" id="sheet-close" tone="quiet" onPress={close} /></View>
          <ScrollView contentContainerStyle={z.body} showsVerticalScrollIndicator={false}>{inside[sheet.name]}</ScrollView>
        </Ease>
      </View>
    </SkinProvider>
  );
}
/** After leaving: what is gone, what stays, and the way back. */
export function LeftScreen() {
  const { act, s, last } = useStore(), [hi, setHi] = useState(false);
  return (
    <Screen title="Community" note="You are not in a group" pinned={<Btn label={`Go back to ${GROUP.name}`} id="rejoin" onPress={() => act('people', 'Welcome back', { inGroup: true })} />}>
      {last?.where === 'left' ? <Undo at="left" /> : null}
      <Panel style={z.gap6}><T r="head">Your training stays yours</T><T soft>The group no longer sees your days, notes or posts.</T></Panel>
      <T r="head" style={z.top}>Just one person</T>
      <T soft style={z.low}>A group isn’t required. Someone near you in age and training is also enough.</T>
      <Panel style={z.gap6}><View style={z.row}><Mark id="pia" size={48} /><View style={z.flex}><T r="strong">Pia, {near('pia').age}</T><T r="small" soft>Knees, 3 days a week, at home</T></View></View>
        <Btn tone="quiet" label={hi || s.hellos.includes('pia') ? 'Hello sent' : 'Say hello'} disabled={hi || s.hellos.includes('pia')} id="hello-pia" onPress={() => { setHi(true); act('hello-pia', 'Hello sent to Pia', { hellos: [...s.hellos, 'pia'] }); }} /><Undo at="hello-pia" /></Panel>
    </Screen>
  );
}
const z = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 }, gap6: { gap: 8 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, row: { flexDirection: 'row', alignItems: 'center', gap: 12 }, top: { marginTop: 22 }, low: { marginBottom: 12 },
  alike: { backgroundColor: c.tint, borderRadius: 20, padding: 14, gap: 3 }, over: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end', zIndex: 20 }, scrim: { ...StyleSheet.absoluteFill, backgroundColor: c.scrim },
  sheet: { backgroundColor: c.white, borderTopLeftRadius: 32, borderTopRightRadius: 32, maxHeight: '90%', flexShrink: 1 }, head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 22, paddingRight: 14, paddingTop: 16, paddingBottom: 8 }, body: { paddingHorizontal: 20, paddingBottom: 24, gap: 12 },
});
