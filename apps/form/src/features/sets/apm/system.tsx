// Stand-ins for the two things that belong to the iPhone: its own question, and its Settings. Plain grey, a system face and
// a label on each, so nobody takes them for Form or for Apple's real design.
import { useEffect, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { HEALTH, HEALTH_PATH, TYPE_NAME, type Kind, type Row, type Status } from './model';
import { box, grow, I, Rise } from './kit';
import { useX } from './store';
import { FADE, PHONE } from './tokens';

function P({ s = 17, b, c = PHONE.ink, mid, children }: { s?: number; b?: boolean; c?: string; mid?: boolean; children: ReactNode }) {
  const { scale } = useX(), px = grow(s, scale);
  return <Text allowFontScaling={false} style={{ fontFamily: PHONE.face, fontSize: px, lineHeight: Math.round(px * 1.36), fontWeight: b ? '600' : '400', color: c, textAlign: mid ? 'center' : undefined }}>{children}</Text>;
}
const Mark = ({ children }: { children: string }) => { const { look } = useX(); return <View style={[box(look, { bg: PHONE.mark, r: 30, px: 14, py: 5 }), { alignSelf: 'center' }]}><P s={16} c={PHONE.onMark} mid>{children}</P></View>; };
function Key({ label, onPress, id, dim }: { label: string; onPress: () => void; id: string; dim?: boolean }) {
  const { look } = useX();
  return <Pressable testID={id} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: dim }} disabled={dim} onPress={onPress} style={({ pressed }) => [box(look, { f: 1, minH: 52, r: 14, bg: PHONE.button, centre: true, px: 10, py: 8 }), { opacity: dim ? FADE.off : pressed ? FADE.pressed : 1 }]}><P b mid>{label}</P></Pressable>;
}
function Toggle({ label, on, onPress, id }: { label: string; on: boolean; onPress: () => void; id: string }) {
  const { look } = useX();
  return <Pressable testID={id} accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: on }} onPress={onPress} style={box(look, { row: true, mid: true, spread: true, minH: 54, px: 16, g: 12 })}><View style={{ flex: 1 }}><P>{label}</P></View><View style={[box(look, { w: 52, h: 32, r: 32, p: 4, bg: on ? PHONE.on : PHONE.off }), { alignItems: on ? 'flex-end' : 'flex-start' }]}><View style={box(look, { w: 24, h: 24, r: 24, bg: PHONE.card })} /></View></Pressable>;
}

const ASKS: Record<Row, [string, string]> = {
  camera: ['Your iPhone asks if Form may use the camera.', 'Form uses the camera to count your reps when you choose it. The counting happens on this phone.'],
  speech: ['Your iPhone asks if Form may turn speech into text.', 'Form writes down the numbers and notes you say. You check them before they’re saved.'],
  mic: ['Your iPhone asks if Form may use the microphone.', 'Form listens only while you choose to say a number or a note.'],
  notify: ['Your iPhone asks if Form may send notifications.', 'This question comes without a reason from Form.'],
};
export function PhoneQuestion() {
  const { s, go, look, bottom, h, tell } = useX(), q = s.question;
  useEffect(() => { tell(); }, [q?.row, tell]);
  if (!q) return null;
  const health = q.row === 'health', history = q.row === 'history', ask = health || history ? null : ASKS[q.row as Row], low = health || history;
  return (
    <View style={[box(look, { fill: true, bg: PHONE.dim, px: 16, pb: low ? bottom : 0 }), { justifyContent: low ? 'flex-end' : 'center' }]} accessibilityViewIsModal testID="phone-question">
      <Rise id={q.row}><ScrollView style={{ maxHeight: h * 0.88, flexGrow: 0 }} contentContainerStyle={box(look, { bg: PHONE.sheet, r: 26, p: 18, g: 14 })}>
        <Mark>Stand-in for your iPhone’s own question</Mark>
        {ask ? <><P s={19} b mid>{ask[0]}</P><P s={16} c={PHONE.soft} mid>{ask[1]}</P>
          <View style={box(look, { row: true, g: 10 })}><Key id="phone-no" label="Don’t allow" onPress={() => go({ type: 'answer', yes: false })} /><Key id="phone-yes" label="Allow" onPress={() => go({ type: 'answer', yes: true })} /></View></> : null}
        {health ? <><P s={19} b>Your iPhone asks what Form may read from Apple Health.</P>
          <View style={box(look, { bg: PHONE.card, r: 16 })}>{q.types.map((t) => <Toggle key={t} id={`phone-${t}`} label={TYPE_NAME[t]} on={q.picked.includes(t)} onPress={() => go({ type: 'pick', health: t })} />)}</View>
          {q.types.length > 1 ? <Pressable testID="phone-all" accessibilityRole="button" onPress={() => go({ type: 'pickAll' })} style={box(look, { minH: 44, centre: true })}><P b>Turn all on</P></Pressable> : null}
          <View style={box(look, { row: true, g: 10 })}><Key id="phone-no" label="Don’t allow" onPress={() => go({ type: 'answer', yes: false })} /><Key id="phone-yes" label="Allow" dim={!q.picked.length} onPress={() => go({ type: 'answer', yes: true })} /></View></> : null}
        {history ? <><P s={19} b>Your iPhone asks how far back Form may read.</P>
          <View style={box(look, { row: true })}><Key id="phone-recent" label="Only recent days" onPress={() => go({ type: 'history', recent: true })} /></View><View style={box(look, { row: true })}><Key id="phone-everything" label="Everything recorded" onPress={() => go({ type: 'history', recent: false })} /></View></> : null}
      </ScrollView></Rise>
    </View>
  );
}

const ROWS: readonly { row: Row; label: string }[] = [{ row: 'mic', label: 'Microphone' }, { row: 'speech', label: 'Speech recognition' }, { row: 'camera', label: 'Camera' }, { row: 'notify', label: 'Notifications' }];
/** iPhone Settings only lists what has been asked. Health has a page of its own, which no app can open directly. */
export function PhoneSettings() {
  const { s, go, look, top, bottom, tell } = useX(), trip = s.trip;
  useEffect(() => { tell(); }, [trip?.kind, tell]);
  if (!trip) return null;
  const health = trip.kind === 'health', rows = ROWS.filter((r) => s.phone[r.row] !== 'unasked');
  return (
    <View style={box(look, { fill: true, bg: PHONE.sheet, pt: top, pb: bottom })} accessibilityViewIsModal testID="phone-settings"><ScrollView contentContainerStyle={box(look, { px: 18, g: 16, pb: 12 })}>
      <Pressable testID="phone-home" accessibilityRole="button" accessibilityLabel="Back to Form" onPress={() => go({ type: 'home' })} style={box(look, { row: true, mid: true, g: 4, minH: 48 })}><I n="chevron-left" c={PHONE.ink} s={22} /><P b>Back to Form</P></Pressable>
      <Mark>Stand-in for iPhone Settings</Mark>
      <View><P s={16} c={PHONE.soft}>{(health ? HEALTH_PATH.slice(0, 3) : ['Settings', 'Apps']).join('  ›  ')}</P><P s={28} b>Form</P></View>
      <View style={box(look, { bg: PHONE.card, r: 16 })}>{health
        ? HEALTH.filter((t) => s.health.asked.includes(t)).map((t) => <Toggle key={t} id={`settings-${t}`} label={TYPE_NAME[t]} on={s.health.shared.includes(t)} onPress={() => go({ type: 'flipHealth', health: t })} />)
        : rows.map((r) => <Toggle key={r.row} id={`settings-${r.row}`} label={r.label} on={s.phone[r.row] === 'on'} onPress={() => go({ type: 'flip', row: r.row })} />)}</View>
      <P s={16} c={PHONE.soft}>{trip.changed && !health && trip.kind !== 'notify' ? 'Your iPhone may close Form when this changes. Form opens again where you were, with your workout kept.' : 'Go back to Form when you’re done.'}</P>
    </ScrollView></View>
  );
}

/** The state of one thing in a few plain words. Never says why Health is empty. */
export const plain = (status: Status): string => (status === 'on' ? 'On' : status === 'off' ? 'Off in iPhone Settings' : status === 'nothing' ? 'Nothing readable came back' : status === 'resting' ? 'Not used by Form' : 'Never asked');
/** The way through iPhone Settings. Form can open its own page there, but not the Health page. */
export const WAY: Record<Kind, string> = {
  health: 'In iPhone Settings, open Privacy & Security, then Health, then Form.', camera: 'Turn on Camera on Form’s page in iPhone Settings.',
  mic: 'Turn on Microphone and Speech recognition on Form’s page in iPhone Settings.', notify: 'Turn on Notifications on Form’s page in iPhone Settings.',
};
