// The phone around Form: its own permission question, its settings, and an example lock screen. The lock screen always says
// it is an example, because nothing here is sent.
import { useCallback, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../shared/icons';
import { answerTo, clock, DAY, LOCK_ACTS, type Day, type LockAct } from './state';
import { Act, Btn, G, In, s, Switch, T, useRoomy, useShort, useTh } from './ui';
import { plain, px } from './tokens';

export type Perm = 'unasked' | 'allowed' | 'refused';
export type Phone = { perm: Perm; /** Asks once in the life of the app, as phones do. After a no it only answers no. */ request: (yes: () => void, no: () => void) => void; openSettings: (done?: (allowed: boolean) => void) => void; layer: ReactNode };

export function usePhone(first: Perm = 'unasked', askNow?: { yes: () => void; no: () => void }): Phone {
  const [perm, setPerm] = useState<Perm>(first), [asking, setAsking] = useState<{ yes: () => void; no: () => void } | null>(askNow ?? null), [inSettings, setInSettings] = useState<{ done?: (allowed: boolean) => void } | null>(null);
  const request = useCallback((yes: () => void, no: () => void) => { if (perm === 'allowed') yes(); else if (perm === 'refused') no(); else setAsking({ yes, no }); }, [perm]);
  const openSettings = useCallback((done?: (allowed: boolean) => void) => setInSettings({ done }), []);
  const answer = (yes: boolean) => { const a = asking; setPerm(yes ? 'allowed' : 'refused'); setAsking(null); if (yes) a?.yes(); else a?.no(); };
  const layer = <>{asking ? <PhoneAsk onAnswer={answer} /> : null}{inSettings ? <PhoneSettings on={perm === 'allowed'} onToggle={() => setPerm(perm === 'allowed' ? 'refused' : 'allowed')} onDone={() => { const d = inSettings.done; setInSettings(null); d?.(perm === 'allowed'); }} /> : null}</>;
  return { perm, request, openSettings, layer };
}

function PhoneAsk({ onAnswer }: { onAnswer: (yes: boolean) => void }) {
  const th = useTh();
  return (
    <View style={[StyleSheet.absoluteFill, p.scrim]} testID="phone-ask" accessibilityViewIsModal>
      <In style={p.alert}>
        <View style={p.alertText}><T as="head" style={[s.center, p.system]}>“Form” would like to send you notifications</T><G n={6} /><T as="label" style={[s.center, p.dark]}>Your phone is asking. You can change this in its settings.</T></View>
        <View style={p.alertRow}>
          <Pressable accessibilityRole="button" onPress={() => onAnswer(false)} testID="phone-no" style={({ pressed }) => [p.alertBtn, { backgroundColor: th.tint }, pressed && s.dim]}><T as="strong" style={p.dark}>Don’t allow</T></Pressable>
          <Pressable accessibilityRole="button" onPress={() => onAnswer(true)} testID="phone-yes" style={({ pressed }) => [p.alertBtn, { backgroundColor: th.tint }, pressed && s.dim]}><T as="strong" style={p.dark}>Allow</T></Pressable>
        </View>
      </In>
    </View>
  );
}
function PhoneSettings({ on, onToggle, onDone }: { on: boolean; onToggle: () => void; onDone: () => void }) {
  const insets = useSafeAreaInsets(), short = useShort();
  return (
    <View style={[StyleSheet.absoluteFill, p.settings, { paddingTop: short ? 14 : insets.top }]} testID="phone-settings">
      <Act label="Form" spoken="Back to Form" icon="chevron-left" onPress={onDone} id="settings-back" />
      <G n={12} /><T as="label" tone="soft">Your phone’s settings</T><G n={4} /><T as="head">Notifications for Form</T><G n={16} />
      <View style={p.settingsRow}><Switch label="Allow notifications" on={on} onPress={onToggle} id="settings-allow" /></View>
      <G n={12} /><T as="label" tone="soft">{on ? 'Form may send what you set up in the app.' : 'Form can’t send anything to this phone.'}</T>
    </View>
  );
}

/** Form's mark on a notification: the letter on the app's ink. */
function Mark({ size = 38 }: { size?: number }) {
  const th = useTh();
  return <View style={{ width: size, height: size, borderRadius: size * 0.24, backgroundColor: th.accent, alignItems: 'center', justifyContent: 'center' }}><T as="head" tone="white" style={{ fontSize: size * 0.58, lineHeight: size * 0.74, fontFamily: plain.mark }}>F</T></View>;
}
/** The notification as it would look, inside the app. */
export function Example({ time, words, title = 'Form', tag = 'Example' }: { time: string; words: string; title?: string; tag?: string | null }) {
  const th = useTh(), roomy = useRoomy();
  return (
    <View style={[p.note, { backgroundColor: th.white, borderColor: th.line }]} accessible accessibilityLabel={`${tag ?? 'Notification'}. ${title}, ${time}. ${words}`}>
      <Mark /><View style={s.flex}><View style={roomy ? null : [s.line, s.between]}><T as="strong">{title}</T><T as="label" tone="soft" style={s.shrink} numberOfLines={roomy ? undefined : 1}>{tag ? `${tag} · ${time}` : time}</T></View><T as="body">{words}</T></View>
    </View>
  );
}

export type LockProps = { day: Day; time: number; words: string; title?: string; onClose: () => void; back?: string; /** Runs a version's own change; returns what happens. Without it the example only says what would happen. */ onAct?: (act: LockAct) => string | null; /** Extra ways to tune this one from the notification. */ more?: readonly { label: string; id: string; run: () => string }[]; onOpen?: () => void };
/** An example lock screen, light and plain. On a phone the buttons come when you hold the notification; here they are already out. */
export function LockScreen({ day, time, words, title, onClose, back = 'Form', onAct, more = [], onOpen }: LockProps) {
  const th = useTh(), insets = useSafeAreaInsets(), short = useShort(), roomy = useRoomy(), [open, setOpen] = useState(true), [said, setSaid] = useState<string | null>(null), [started, setStarted] = useState(false);
  const act = (id: LockAct) => { setSaid(onAct?.(id) ?? answerTo(id, day, time)); setStarted(id === 'start'); };
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: th.tint, paddingTop: short ? 14 : insets.top }]} testID="lock">
      <View style={[p.lockBar]}><Act label={back} spoken={`Back to ${back}`} icon="chevron-left" onPress={onClose} id="lock-close" /><T as="label" tone="soft">Example, nothing sent</T></View>
      <ScrollView contentContainerStyle={p.lockBody}>
        <View style={{ height: short || roomy ? 4 : 28 }} /><T as="lead" style={s.center}>{DAY[day]}</T><T as="num" style={[s.center, short ? null : p.big]}>{clock(time).replace(/ [AP]M$/, '')}</T><View style={{ height: short || roomy ? 14 : 44 }} />
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityHint="Shows what you can do from the lock screen" onPress={() => { setOpen(!open); setSaid(null); }} testID="lock-note"><Example time="now" words={words} title={title} tag={null} /></Pressable>
        {said ? null : <T as="label" tone="soft" style={[s.center, p.hint]}>{open ? 'When you hold it, you can choose' : 'Hold it for more. Here, just tap it.'}</T>}
        {open && !said ? <In style={[p.menu, { backgroundColor: th.white }]}>{LOCK_ACTS.map((a) => <Pressable key={a.id} accessibilityRole="button" onPress={() => act(a.id)} testID={`lock-${a.id}`} style={({ pressed }) => [p.menuRow, pressed && { backgroundColor: th.tint }]}><T as="body">{a.label}</T></Pressable>)}
          {more.length ? <View style={{ height: px.n6, backgroundColor: th.tint }} /> : null}{more.map((a) => <Pressable key={a.id} accessibilityRole="button" onPress={() => { setSaid(a.run()); setStarted(false); }} testID={`lock-${a.id}`} style={({ pressed }) => [p.menuRow, pressed && { backgroundColor: th.tint }]}><T as="body">{a.label}</T></Pressable>)}</In> : null}
        {said ? <In k={said} style={p.said}><T as="lead" accessibilityLiveRegion="polite">{said}</T><G n={14} />{started && onOpen ? <Btn label="Open the workout" onPress={onOpen} id="lock-open" /> : null}<View style={[s.line, p.saidActs]}><Act label="Try another button" onPress={() => setSaid(null)} id="lock-again" icon="undo-2" /></View></In> : null}
      </ScrollView>
    </View>
  );
}
export const Bell = ({ on, size = 20 }: { on: boolean; size?: number }) => { const th = useTh(); return <Icon name={on ? 'bell' : 'bell-off'} size={size} color={on ? th.accent : th.soft} />; };

const p = StyleSheet.create({
  scrim: { backgroundColor: plain.scrim, alignItems: 'center', justifyContent: 'center', padding: px.n32 }, alert: { width: '100%', maxWidth: px.n320, borderRadius: px.n26, backgroundColor: plain.card, padding: px.n18 }, alertText: { paddingHorizontal: px.n6, paddingTop: px.n6, paddingBottom: px.n18 },
  alertRow: { flexDirection: 'row', flexWrap: 'wrap', gap: px.n10 }, alertBtn: { flexGrow: 1, flexBasis: 120, minHeight: px.n48, borderRadius: px.n24, alignItems: 'center', justifyContent: 'center', paddingHorizontal: px.n12, paddingVertical: px.n8 }, system: { fontFamily: plain.font }, dark: { color: plain.ink },
  settings: { backgroundColor: plain.page, paddingHorizontal: px.n24 }, settingsRow: { backgroundColor: plain.card, borderRadius: px.n20, paddingHorizontal: px.n18, paddingVertical: px.n4 },
  note: { flexDirection: 'row', gap: px.n12, borderRadius: px.n22, borderWidth: px.n1, padding: px.n14, alignItems: 'flex-start' },
  lockBar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: px.n12, paddingLeft: px.n16, paddingRight: px.n24 }, lockBody: { paddingHorizontal: px.n20, paddingBottom: px.n32, width: '100%', maxWidth: px.n480, alignSelf: 'center' }, big: { fontSize: px.n76, lineHeight: px.n82 }, hint: { marginTop: px.n14 },
  menu: { marginTop: px.n10, borderRadius: px.n22, overflow: 'hidden' }, menuRow: { minHeight: px.n50, paddingHorizontal: px.n20, paddingVertical: px.n12, justifyContent: 'center' }, said: { marginTop: px.n20, paddingHorizontal: px.n6 }, saidActs: { flexWrap: 'wrap', marginTop: px.n4 },
});
