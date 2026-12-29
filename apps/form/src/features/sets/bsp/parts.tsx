// What every version must do the same way: warning signs first, any past answer can be corrected or deleted, a spot can be
// renamed, settled or removed, and the page for an appointment leaves the phone only when its owner sends it.
import { useCallback, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { COMMON_PLACES, dateOf, FEELS, FOLLOW, FOLLOWS, placeOf, signOf, SIGNS, STOPS, summary, TODAY, WORKOUTS, type Fn, type Level, type SignId, type Spot } from './model';
import { size, sp } from './tokens';
import { Btn, Choices, Gap, Go, Pill, Rise, Row, Say, Screen, Sheet, TabBar, Txt, Undo, useEnv, type Store, type Tab } from './ui';

export type VersionProps = { /** Which main state to open on. */ start: string; /** Tells the page a different screen shows. */ show: (screen: string) => void };
/** Screens on a stack, so Back always goes where the person came from. */
export function useNav(first: string, show: (screen: string) => void) {
  const [stack, setStack] = useState<string[]>([first]), at = stack[stack.length - 1];
  const go = useCallback((to: string) => { setStack((x) => [...x, to]); show(to); }, [show]), back = useCallback(() => { setStack((x) => (x.length > 1 ? x.slice(0, -1) : x)); show('back'); }, [show]), home = useCallback((to = first) => { setStack([to]); show(to); }, [first, show]);
  return { at, go, back, home, deep: stack.length > 1 };
}
export const spotOf = (store: Store, id: string): Spot | undefined => store.data.spots.find((s) => s.id === id);

/* ---------------- warning signs ---------------- */
/** The first thing asked about any new pain. One tap when there is nothing to say. */
export function SignPick({ onSign, onNone, compact, title = 'First, is any of this happening?' }: { onSign: (id: SignId) => void; onNone: () => void; compact?: boolean; title?: string }) {
  const { skin } = useEnv();
  return (
    <View>
      <Txt kind="head" accessibilityRole="header">{title}</Txt><Gap h={3} />
      {compact ? <Row wrap>{SIGNS.map((x) => <Pill key={x.id} label={x.label} onPress={() => onSign(x.id)} testID={`bsp-sign-${x.id}`} />)}</Row>
        : SIGNS.map((x) => <Pressable key={x.id} testID={`bsp-sign-${x.id}`} accessibilityRole="button" onPress={() => onSign(x.id)} style={({ pressed }) => [s.sign, pressed && s.pressed]}><Txt style={s.fill}>{x.label}</Txt><Icon name="chevron-right" size={size.iconSmall} color={skin.soft} /></Pressable>)}
      <Gap h={4} /><Btn label="None of these" onPress={onNone} testID="bsp-none" />
    </View>
  );
}
/** Clear, calm and first: who to turn to. No exercise, no guess at what it is. */
export function SeeSomeone({ sign, onBack, onKeep }: { sign: SignId; onBack: () => void; onKeep: () => void }) {
  const { skin } = useEnv(), x = signOf(sign), now = x.urgency === 'now', [called, setCalled] = useState(false);
  return (
    <Screen testID="bsp-see-someone" back="Not this" onBack={onBack} footer={<><Btn label="Keep a note of this" tone="quiet" onPress={onKeep} testID="bsp-keep" /></>}>
      <Gap h={4} /><View style={[s.alert, { backgroundColor: skin.markFaint }]}><Icon name="triangle-alert" size={28} color={skin.ink} /></View><Gap h={4} />
      <Txt kind="hero">{x.title}</Txt><Gap h={3} /><Txt kind="lead">{x.body}</Txt><Gap h={5} />
      {now ? <><Btn label="Call emergency services" onPress={() => setCalled(true)} testID="bsp-call" /><Gap h={3} /><Txt tone="soft" center>911 in the US and Canada · 112 in Europe · 999 in the UK</Txt>{called ? <Rise><Gap h={2} /><Txt center>Calling is off in this preview. On your phone this opens the dialler.</Txt></Rise> : null}</> : null}
      {now ? null : <><Txt kind="strong">When you call, say</Txt><Gap h={1} /><Txt>when it started, what you were doing, and what it stops you doing now. Your notes can help with that.</Txt></>}
      <Gap h={5} /><Txt>Form has stopped suggesting training for this until you tell it you’ve been seen.</Txt>
    </Screen>
  );
}
/** Holds the warning screen for a version: `ask` opens it, and the note it leaves can be undone. */
export function useSigns(store: Store, at: string, after: () => void, first: SignId | null = null) {
  const [sign, setSign] = useState<SignId | null>(first);
  const screen = sign ? <SeeSomeone sign={sign} onBack={() => setSign(null)} onKeep={() => { store.act(at, `Noted for your doctor: ${signOf(sign).label.toLowerCase()}`, (d) => { d.advice = `I noticed: ${signOf(sign).label.toLowerCase()} (${dateOf(TODAY).long}).`; d.waiting = sign; }); setSign(null); after(); }} /> : null;
  return { ask: setSign, screen };
}

/** Where changes show on a home screen: what just changed, and any warning nobody has looked at yet. */
export function Kept({ store, at }: { store: Store; at: string }) {
  const { skin } = useEnv(), w = store.data.waiting;
  return <><Undo store={store} at={at} />{w ? <Rise><View testID="bsp-waiting" style={[s.note, { backgroundColor: skin.markFaint }]}><Txt kind="strong">{signOf(w).title}</Txt><Txt>You noted: {signOf(w).label.toLowerCase()}. Training for it is on hold.</Txt><Go label="I’ve been seen" icon="check" testID="bsp-seen" onPress={() => store.act(at, 'Good. Training can go on when you’re ready', (d) => { d.waiting = null; })} /></View></Rise> : null}</>;
}

/* ---------------- correcting and removing ---------------- */
const LEVEL: readonly (readonly [string, string])[] = [['0', 'Not noticed'], ['1', 'Noticed'], ['2', 'Got in the way']];
/** Any day, however old: change an answer, change the words, or delete the note. */
export function DaySheet({ store, day, spot = 'knee', at, onClose }: { store: Store; day: number; spot?: string; at: string; onClose: () => void }) {
  const sp0 = spotOf(store, spot), d = sp0?.days[day], date = dateOf(day), [more, setMore] = useState(false); if (!sp0 || !d) return null;
  const edit = (label: string, change: (x: Spot['days'][number]) => void) => store.act(at, label, (data) => change(data.spots.find((x) => x.id === spot)!.days[day]));
  return (
    <Sheet title={date.long} onClose={onClose} testID="bsp-day">
      <Txt tone="soft">{WORKOUTS[day] ? `${WORKOUTS[day]} that day` : 'No training that day'}{WORKOUTS[day - 1] ? `. ${WORKOUTS[day - 1]} the day before.` : '.'}</Txt><Gap h={3} />
      <Txt kind="strong">{sp0.name}</Txt><Gap h={2} /><Choices testID="bsp-level" options={LEVEL} value={d.level === null ? null : String(d.level)} onPick={(x) => edit(`${date.short} changed`, (n) => { n.level = Number(x) as Level; })} />
      <Gap h={4} />{more ? FOLLOWS.map((f) => <View key={f}><Txt kind="strong">{FOLLOW[f].title}</Txt><Gap h={2} /><Choices options={Object.entries(FOLLOW[f].words) as [Fn, string][]} value={d.follow[f]} onPick={(x) => edit(`${date.short} changed`, (n) => { n.follow[f] = x as Fn; })} /><Gap h={4} /></View>)
        : <Go label="Stairs, sleep and kneeling" icon="chevron-down" onPress={() => setMore(true)} />}
      {d.words ? <Txt kind="lead">“{d.words}”</Txt> : null}<Gap h={2} />
      <Say placeholder={d.words ? 'Change the words' : 'Add a few words'} onSend={(x) => edit(`Words for ${date.short} saved`, (n) => { n.words = x; })} button="check" />
      <Undo store={store} at={at} />
      <Go label="Delete this day’s note" icon="trash-2" testID="bsp-delete-day" onPress={() => { edit(`${date.short} deleted`, (n) => { n.level = null; n.follow = {}; n.words = undefined; }); onClose(); }} />
    </Sheet>
  );
}
/** Everything about one spot that can be changed, in one place. */
export function SpotSheet({ store, id, at, onClose }: { store: Store; id: string; at: string; onClose: () => void }) {
  const spot = spotOf(store, id), [sure, setSure] = useState(false); if (!spot) return null;
  const edit = (label: string, change: (x: Spot) => void) => store.act(at, label, (d) => change(d.spots.find((x) => x.id === id)!));
  return (
    <Sheet title={spot.name} onClose={onClose} testID="bsp-spot">
      <Txt>{spot.words || `Noted ${spot.since}.`}</Txt><Gap h={4} />
      {spot.kind === 'now' ? <><Txt kind="strong">It…</Txt><Gap h={2} /><Choices options={FEELS.map((f) => [f, f] as const)} value={spot.feel} onPick={(f) => edit(`Changed to “${f}”`, (x) => { x.feel = f; })} /><Gap h={4} /></> : null}
      <Say placeholder="Change the description" onSend={(x) => edit('Description saved', (y) => { y.words = x; })} button="check" /><Undo store={store} at={at} /><Gap h={2} />
      {spot.kind !== 'settled' ? <Go label="It has settled" icon="check" testID="bsp-settle" onPress={() => { edit(`${spot.name} marked as settled`, (x) => { x.kind = 'settled'; x.quietSince = '26 December'; }); onClose(); }} /> : <Go label="It’s back" icon="undo-2" onPress={() => { edit(`${spot.name} opened again`, (x) => { x.kind = 'now'; }); onClose(); }} />}
      {spot.kind !== 'always' ? <Go label="Always keep this in mind" icon="bookmark" onPress={() => { edit(`Form will always remember your ${spot.name.toLowerCase()}`, (x) => { x.kind = 'always'; }); onClose(); }} /> : null}
      {sure ? <Rise><Txt>Delete every note about your {spot.name.toLowerCase()}? You can undo it right after.</Txt><Gap h={2} /><Btn tone="quiet" label="Delete the notes" testID="bsp-delete-spot" onPress={() => { store.act(at, `${spot.name} deleted`, (d) => { d.spots = d.spots.filter((x) => x.id !== id); }); onClose(); }} /></Rise> : <Go label="Delete all its notes" icon="trash-2" testID="bsp-delete" onPress={() => setSure(true)} />}
      <Private />
    </Sheet>
  );
}
export function Private({ text = 'Only you can see this. Nothing is sent unless you send it.' }: { text?: string }) {
  const { skin } = useEnv(); return <View style={s.private}><Icon name="lock" size={size.iconSmall} color={skin.soft} /><Txt kind="small" tone="soft" style={s.fill}>{text}</Txt></View>;
}

/* ---------------- small steps for a new spot ---------------- */
export function PlaceWords({ onPick }: { onPick: (place: string) => void }) { return <Row wrap>{COMMON_PLACES.map((id) => <Pill key={id} label={placeOf(id).name} onPress={() => onPick(id)} testID={`bsp-place-${id}`} />)}</Row>; }
export const feelOptions = FEELS.map((f) => [f, f] as const), stopOptions = STOPS.map((f) => [f, f] as const);

/* ---------------- one page for an appointment ---------------- */
export function OnePage({ store, onBack, back }: { store: Store; onBack: () => void; back: string }) {
  const { skin } = useEnv(), [share, setShare] = useState(false), parts = summary(store.data), out = store.data.leftOut;
  const toggle = (id: string, title: string) => store.act('page', out.includes(id) ? `“${title}” is back on the page` : `“${title}” left out`, (d) => { d.leftOut = d.leftOut.includes(id) ? d.leftOut.filter((x) => x !== id) : [...d.leftOut, id]; });
  return (
    <Screen back={back} onBack={onBack} testID="bsp-page" footer={<Btn label="Share or print" icon="share" onPress={() => setShare(true)} testID="bsp-share" />}
      over={share ? <Sheet title="Share or print" onClose={() => setShare(false)}><Txt>One page, with only the parts you kept. You choose who gets it on the next step.</Txt><Gap h={4} /><View style={[s.note, { backgroundColor: skin.quiet }]}><Txt>Sharing is off in this preview, so nothing was sent.</Txt></View><Gap h={4} /><Btn label="Done" onPress={() => setShare(false)} /></Sheet> : null}>
      <Gap h={2} /><Txt kind="title">For your appointment</Txt><Gap h={1} /><Txt tone="soft">One page from your notes. Tap a part to leave it out.</Txt><Undo store={store} at="page" /><Gap h={3} />
      {parts.length ? parts.map((p) => { const off = out.includes(p.id); return <Pressable key={p.id} testID={`bsp-part-${p.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: !off }} onPress={() => toggle(p.id, p.title)} style={({ pressed }) => [s.part, off && s.off, pressed && s.pressed]}><Txt kind="strong" tone="action">{p.title}</Txt><Txt>{off ? 'Left out' : p.text}</Txt></Pressable>; }) : <Txt>There are no notes to put on a page yet.</Txt>}
      <Txt kind="strong" tone="action">Questions</Txt>{store.data.questions.filter((q) => q.asked).map((q) => <Txt key={q.id}>{q.text}</Txt>)}<Gap h={3} />
      {store.data.advice ? <Txt>{store.data.advice}</Txt> : null}<Private />
    </Screen>
  );
}

/* ---------------- the rest of the app, so the tabs lead somewhere ---------------- */
const ELSE: Record<Tab, { title: string; lines: readonly string[] }> = {
  today: { title: 'Good morning.', lines: ['A rest day today.', 'Legs on Thursday, without lunges, as you asked.'] },
  plan: { title: 'This week', lines: ['Monday · Legs, done', 'Thursday · Legs, no lunges, 35 minutes', 'Saturday · Upper body, 30 minutes'] },
  workout: { title: 'Next: Thursday', lines: ['Back squat, Romanian deadlift, bent-over row, calf raise.', 'It starts when you press start, not before.'] },
  coach: { title: 'What do you need?', lines: ['Ask about your plan, a movement, or how something feels.'] },
  progress: { title: 'Look what adds up.', lines: ['9 workouts in three weeks.', 'Back squat: 30 kg, 3 sets of 10.'] },
};
export function Elsewhere({ tab, onTab, link, onLink, children }: { tab: Tab; onTab: (t: Tab) => void; link: string; onLink: () => void; children?: ReactNode }) {
  const x = ELSE[tab];
  return <Screen tab={tab} onTab={onTab} testID={`bsp-else-${tab}`}><Gap h={2} /><Txt kind="hero">{x.title}</Txt><Gap h={3} />{x.lines.map((l) => <Txt key={l} kind="lead" style={s.line}>{l}</Txt>)}<Gap h={2} />{children}<Go label={link} onPress={onLink} testID="bsp-else-link" /></Screen>;
}
/** Tabs for a version whose home is `home`: any other tab shows the app around it, with a way in. */
export function useTabs(home: Tab, link: string, start: Tab = home) {
  const [tab, setTab] = useState<Tab>(start);
  return { tab, setTab, other: tab === home ? null : <Elsewhere tab={tab} onTab={setTab} link={link} onLink={() => setTab(home)} /> };
}
export { TabBar };

const s = StyleSheet.create({
  fill: { flex: 1 }, pressed: { opacity: size.pressed }, line: { marginBottom: sp(2) },
  sign: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: sp(3), paddingVertical: sp(2) }, alert: { width: sp(15), height: sp(15), borderRadius: size.round, alignItems: 'center', justifyContent: 'center' },
  private: { flexDirection: 'row', gap: sp(2), alignItems: 'center', paddingVertical: sp(3) }, part: { minHeight: size.target, paddingVertical: sp(2), gap: sp(0.5) }, off: { opacity: size.faded }, note: { borderRadius: sp(4), padding: sp(4) },
});
