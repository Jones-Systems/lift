// The pieces all ten versions are built from: text, taps, the page, a sheet, the text box, a change with Undo, the locked
// phone and the stand-in for Apple's page. How they are arranged is up to each version.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ImageSourcePropType, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../shared/icons';
import { useReduceMotion } from '../../shared/motionProvider';
import { useTextScale } from '../../../variants/a/theme';
import { date, longDate, money, price, TRIAL_DAYS, plus, weekday, type Action, type Life, type MoveId } from './model';
import { apple, fade, move, share, skins, tight, type, u, type Kind, type Skin } from './tokens';

/* ---------------- what every version gets ---------------- */

export type Send = (a: Action) => void;
/** Where a version opens: a named moment, the app's first screen, or the thing the phone just told you about. */
export type Opens = 'home' | 'notice' | 'limit' | 'trial' | 'reminder' | 'membership' | 'problem' | 'leaving' | 'left' | 'back' | 'gift';
export type VersionProps = { life: Life; send: Send; opens: Opens };
export type Said = { title: string; body: string };

export const SkinContext = createContext<Skin>(skins.standard);
export const useSkin = () => useContext(SkinContext);
/** What a person set up in a version outlives the day it was set up on. */
export const KeptContext = createContext<Map<string, unknown>>(new Map());
export function useKept<V>(name: string, first: V): [V, (next: V | ((before: V) => V)) => void] {
  const kept = useContext(KeptContext), [value, set] = useState<V>(() => (kept.has(name) ? kept.get(name) as V : first));
  return [value, (next) => set((before) => { const v = typeof next === 'function' ? (next as (b: V) => V)(before) : next; kept.set(name, v); return v; })];
}
/** Tells the page that frames the preview that another screen shows. */
export const ScreenContext = createContext<(screen: string) => void>(() => undefined);
export function useScreen(name: string) { const tell = useContext(ScreenContext); useEffect(() => { tell(name); }, [tell, name]); }

/* ---------------- text and taps ---------------- */

export type Tone = 'ink' | 'soft' | 'action' | 'onAction' | 'care';
export function T({ k = 'body', tone = 'ink', style, children, header, id, lines }: { k?: Kind; tone?: Tone; style?: StyleProp<TextStyle>; children: ReactNode; header?: boolean; id?: string; lines?: number }) {
  const skin = useSkin(), { fontScale } = useTextScale(), [size, line, most] = type[skin.id][k], by = Math.min(fontScale, most);
  const family = k === 'title' || k === 'huge' || k === 'head' ? skin.title : k === 'strong' ? skin.strong : skin.text;
  return (
    <Text testID={id} allowFontScaling={false} accessibilityRole={header ? 'header' : undefined} numberOfLines={lines}
      style={[{ color: skin[tone], fontFamily: family, fontSize: size * by, lineHeight: line * by, letterSpacing: k === 'huge' || k === 'title' ? tight[k] : tight.none }, style]}>{children}</Text>
  );
}
export const useBig = () => useTextScale().fontScale > 1.4;

export function Tap({ id, label, hint, onPress, style, children, role = 'button', on, off }: { id: string; label?: string; hint?: string; onPress: () => void; style?: StyleProp<ViewStyle>; children: ReactNode; role?: 'button' | 'radio' | 'checkbox' | 'switch' | 'tab'; on?: boolean; off?: boolean }) {
  const state = role === 'button' ? { disabled: off } : role === 'tab' ? { selected: on, disabled: off } : { checked: !!on, disabled: off };
  return (
    <Pressable testID={id} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} accessibilityState={state} disabled={off} onPress={onPress}
      style={({ pressed }) => [k.tap, style, pressed && k.pressed, off && k.off]}>{children}</Pressable>
  );
}

export function Btn({ id, label, onPress, kind = 'main', icon, style, onCalm, off }: { id: string; label: string; onPress: () => void; kind?: 'main' | 'soft' | 'bare'; icon?: IconName; style?: StyleProp<ViewStyle>; onCalm?: boolean; off?: boolean }) {
  const skin = useSkin(), tone: Tone = kind === 'main' ? 'onAction' : 'action';
  const fill = kind === 'bare' ? null : { backgroundColor: kind === 'main' ? skin.action : onCalm ? skin.paper : skin.tint };
  return (
    <Tap id={id} label={label} onPress={onPress} off={off} style={[k.btn, { borderRadius: skin.button }, fill, kind === 'bare' && k.bare, style]}>
      {icon ? <View style={k.still}><Icon name={icon} size={u[20]} color={skin[tone]} /></View> : null}
      <T k="strong" tone={tone} style={[k.shrink, kind !== 'bare' && k.center]}>{label}</T>
    </Tap>
  );
}

export function Back({ label, onPress, id = 'back' }: { label: string; onPress: () => void; id?: string }) {
  const skin = useSkin(), tone: Tone = 'ink';
  return <Tap id={id} label={`Back to ${label}`} onPress={onPress} style={k.back}><Icon name="chevron-left" size={u[24]} color={skin[tone]} /><T k="strong" tone={tone}>{label}</T></Tap>;
}
export function Go() { const skin = useSkin(); return <Icon name="chevron-right" size={u[20]} color={skin.soft} />; }

/* ---------------- layout ---------------- */

export function Page({ children, top, foot, tone, id, gap = u[20], pad = true, end = true }: { children: ReactNode; top?: ReactNode; foot?: ReactNode; tone?: string; id: string; gap?: number; pad?: boolean; /** Leave room under the last line. */ end?: boolean }) {
  const skin = useSkin(), insets = useSafeAreaInsets(), room = useRoom();
  return (
    <View testID={id} style={[k.fill, { backgroundColor: tone ?? skin.paper, paddingTop: Math.min(insets.top, room.top) }]}>
      {top ? <View style={k.top}>{top}</View> : null}
      <ScrollView style={k.fill} contentContainerStyle={[k.page, pad && k.gutter, { gap }, end && k.end]} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      {foot ? <View style={[k.foot, k.gutter, { paddingBottom: Math.max(u[12], Math.min(insets.bottom, room.bottom)) }]}>{foot}</View> : null}
    </View>
  );
}
/** Small phones have less at the top and the bottom. */
export function useRoom() {
  const [high, setHigh] = useState<number>(() => (typeof window !== 'undefined' && window.innerHeight ? window.innerHeight : 874));
  useEffect(() => { if (typeof window === 'undefined' || !window.addEventListener) return undefined; const on = () => setHigh(window.innerHeight); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on); }, []);
  const small = high < 720;
  return { small, top: small ? u[22] : u[56], bottom: small ? u[12] : u[28] };
}
/** Very large text: what sits side by side goes under each other. */
export const useBig = () => useTextScale().fontScale >= 1.4;
export const Side = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[k.side, style]}>{children}</View>;

/** Something that just came about: it moves once into place, then stands still. */
export function Arrive({ children, style, from = 'below' }: { children: ReactNode; style?: StyleProp<ViewStyle>; from?: 'below' | 'none' }) {
  const calm = useReduceMotion(), [v] = useState(() => new Animated.Value(calm ? 1 : 0));
  useEffect(() => { if (calm) { v.setValue(1); return undefined; } const a = Animated.timing(v, { toValue: 1, duration: move.arriveMs, easing: Easing.out(Easing.cubic), useNativeDriver: false }); a.start(); return () => a.stop(); }, [calm, v]);
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [from === 'below' ? move.rise : 0, 0] }) }] }]}>{children}</Animated.View>;
}

/** What just changed, in the place it changed, with Undo beside it. */
export function Changed({ text, onUndo, id = 'undo', tone, undo = 'Undo' }: { text: string; onUndo?: () => void; id?: string; tone?: string; undo?: string }) {
  const skin = useSkin(), big = useBig();
  return (
    <Arrive style={[k.changed, big && k.stack, { backgroundColor: tone ?? skin.tint, borderRadius: skin.radius }]}>
      <View style={big ? null : k.fill} accessibilityLiveRegion="polite"><T k="body">{text}</T></View>
      {onUndo ? <Tap id={id} label={`Undo: ${text}`} onPress={onUndo} style={[k.undo, big && k.undoBig]}><View style={k.still}><Icon name="undo-2" size={u[18]} color={skin.action} /></View><T k="strong" tone="action">{undo}</T></Tap> : null}
    </Arrive>
  );
}

export function Sheet({ open, onClose, children, plain, id }: { open: boolean; onClose: () => void; children: ReactNode; /** Apple's page: not in Form's look. */ plain?: boolean; id: string }) {
  const skin = useSkin(), insets = useSafeAreaInsets(), room = useRoom(), calm = useReduceMotion(), [v] = useState(() => new Animated.Value(0));
  useEffect(() => { if (!open) { v.setValue(0); return undefined; } if (calm) { v.setValue(1); return undefined; } const a = Animated.timing(v, { toValue: 1, duration: move.sheetMs, easing: Easing.out(Easing.cubic), useNativeDriver: false }); a.start(); return () => a.stop(); }, [open, calm, v]);
  if (!open) return null;
  return (
    <View style={k.over} accessibilityViewIsModal>
      <Animated.View style={[k.over, k.scrim, { opacity: v }]}><Pressable testID={`${id}-outside`} accessibilityLabel="Close" onPress={onClose} style={k.fill} /></Animated.View>
      <Animated.View testID={id} style={[k.sheet, { backgroundColor: plain ? apple.sheet : skin.sheet, paddingBottom: Math.max(u[16], Math.min(insets.bottom, room.bottom)), borderTopLeftRadius: plain ? u[28] : skin.radius, borderTopRightRadius: plain ? u[28] : skin.radius, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [move.sheetRise, 0] }) }], opacity: v }]}>
        <ScrollView contentContainerStyle={k.sheetPage} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      </Animated.View>
    </View>
  );
}

/** A text box with Send. Coach and letters always have one. */
export function Say({ id, hint, onSend, tone, tall, send = 'Send' }: { id: string; hint: string; onSend: (text: string) => void; tone?: string; tall?: boolean; send?: string }) {
  const skin = useSkin(), { fontScale } = useTextScale(), [text, set] = useState(''), [size, line, most] = type[skin.id].body, by = Math.min(fontScale, most);
  const go = () => { const said = text.trim(); if (!said) return; set(''); onSend(said); };
  return (
    <View style={[k.say, tall && k.sayTall, { backgroundColor: tone ?? skin.sheet, borderColor: skin.line, borderRadius: skin.radius }]}>
      <TextInput testID={id} accessibilityLabel={hint} placeholder={hint} placeholderTextColor={skin.soft} value={text} onChangeText={set} onSubmitEditing={tall ? undefined : go} multiline={tall} returnKeyType="send"
        style={[k.input, tall && k.inputTall, { color: skin.ink, fontFamily: skin.text, fontSize: size * by, lineHeight: line * by }]} />
      <Tap id={`${id}-send`} label={send} onPress={go} style={[k.send, { backgroundColor: text.trim() ? skin.action : skin.quiet }]}><Icon name="send" size={u[20]} color={text.trim() ? skin.onAction : skin.soft} /></Tap>
    </View>
  );
}

/* ---------------- the person ---------------- */

const art: Record<MoveId, ImageSourcePropType> = {
  'back-squat': require('./assets/quiet-back-squat.webp'), 'romanian-deadlift': require('./assets/quiet-romanian-deadlift.webp'), 'bent-over-row': require('./assets/quiet-bent-over-row.webp'),
  'calf-raise': require('./assets/quiet-calf-raise.webp'), 'reverse-lunge': require('./assets/quiet-reverse-lunge.webp'), 'push-up': require('./assets/quiet-push-up.webp'),
};
/** A still of the 3D person doing the movement. It sits on the quiet tone it was drawn on. */
export function Person({ move: id, style }: { move: MoveId; style?: StyleProp<ViewStyle> }) {
  return <View style={[k.person, { backgroundColor: skins.standard.quiet }, style]}><Image source={art[id]} resizeMode="contain" style={id === 'back-squat' ? k.artEdge : k.art} accessible={false} /></View>;
}
/** The body's licence asks for this wherever it shows. */
export const Credit = () => <T k="credit" tone="soft">Body: BodyParts3D, © DBCLS, CC BY 4.0, adapted</T>;

/* ---------------- shared moments ---------------- */

/** Logging is free in every version, and the day ends here. Finishing moves on to the next day that matters. */
export function DayEnd({ send, onCalm, start = 'Log today’s workout', kind = 'main' }: { send: Send; onCalm?: boolean; start?: string; kind?: 'main' | 'soft' }) {
  const [logged, setLogged] = useState(false), skin = useSkin();
  if (!logged) return <Btn id="log-day" label={start} kind={kind} onCalm={onCalm} onPress={() => setLogged(true)} />;
  return (
    <Arrive style={k.dayEnd}>
      <View style={k.side}><Icon name="check" size={u[22]} color={skin.action} /><T style={k.fill}>Logged, and yours to keep.</T><Btn id="log-undo" kind="bare" label="Undo" onCalm={onCalm} onPress={() => setLogged(false)} /></View>
      <Btn id="day-done" label="Finish for today" kind={kind} onCalm={onCalm} onPress={() => send({ do: 'later' })} />
    </Arrive>
  );
}

const WORDS = {
  start: (l: Life) => ({ title: 'Try membership', lines: [`Free until ${longDate(plus(l.day, TRIAL_DAYS))}.`, `Then ${price(l)}, until you cancel.`], yes: 'Start the free trial', no: 'Not now' }),
  buy: (l: Life) => (l.once ? { title: 'One year', lines: [`${money(l.cents.year)}, paid once.`, 'It does not renew.'], yes: 'Pay', no: 'Not now' } : { title: 'Membership', lines: [`${price(l)}, from today, until you cancel.`], yes: 'Subscribe', no: 'Not now' }),
  stop: (l: Life) => ({ title: 'Cancel membership?', lines: [`You keep it until ${longDate((l.stage === 'problem' ? l.until : l.next ?? l.until) ?? l.day)}.`, 'There are no more payments after that.'], yes: 'Cancel membership', no: 'Keep it' }),
  keep: (l: Life) => ({ title: 'Keep membership?', lines: l.until ? [`Next payment ${longDate(l.until)}, ${money(l.cents[l.every])}.`] : ['It goes on as before.'], yes: 'Keep membership', no: 'Not now' }),
  card: (l: Life) => ({ title: 'Payment method', lines: [`${money(l.cents[l.once ? 'year' : l.every])} is waiting to be paid.`, 'Use another card, then pay.'], yes: 'Update and pay', no: 'Not now' }),
  restore: () => ({ title: 'Restore purchases', lines: ['Apple looks for a Form membership on this Apple Account.'], yes: 'Look for it', no: 'Not now' }),
  agree: (l: Life) => ({ title: 'Your list', lines: [`${money(l.cents[l.every])} a ${l.every}, from ${longDate(l.firstCharge ?? l.day)}, until you cancel.`, 'Nothing is charged before that day.'], yes: 'Agree', no: 'Not now' }),
  refund: () => ({ title: 'Ask for a refund', lines: ['Apple reads the request and decides.'], yes: 'Send the request', no: 'Not now' }),
  give: () => ({ title: 'A gift', lines: ['Three months of membership, paid once.', 'It does not renew.'], yes: 'Pay', no: 'Not now' }),
} as const;

/** Paying and stopping happen on Apple's page. This plain sheet stands in for it, the same in every version. */
export function ApplePage({ life, send }: { life: Life; send: Send }) {
  const w = life.apple ? WORDS[life.apple](life) : null, no = () => send({ do: 'apple', yes: false });
  return (
    <SkinContext.Provider value={skins.standard}><Sheet open={!!w} onClose={no} plain id="apple">
      {w ? (
        <>
          <View style={[k.stand, { backgroundColor: apple.quiet }]}><T k="note" style={{ color: apple.soft }}>Apple’s page opens here. This sample stands in for it.</T></View>
          <T k="head" header style={k.appleTitle}>{w.title}</T>
          <View style={k.tight}>{w.lines.map((line) => <T key={line} style={{ color: apple.ink }}>{line}</T>)}</View>
          <T k="note" style={{ color: apple.soft }}>The price is a placeholder.</T>
          <View style={k.appleButtons}>
            <Tap id="apple-yes" label={w.yes} onPress={() => send({ do: 'apple', yes: true })} style={[k.appleBtn, { backgroundColor: apple.action }]}><T k="strong" style={[k.center, { color: apple.onAction }]}>{w.yes}</T></Tap>
            <Tap id="apple-no" label={w.no} onPress={no} style={[k.appleBtn, { backgroundColor: apple.quiet }]}><T k="strong" style={[k.center, { color: apple.ink }]}>{w.no}</T></Tap>
          </View>
        </>
      ) : null}
    </Sheet></SkinContext.Provider>
  );
}

const span = (days: number) => (days === 1 ? 'The next day' : days < 28 ? `${days} days later` : days < 45 ? 'A month later' : days < 340 ? `${Math.round(days / 30)} months later` : 'A year later');
/** The phone, some days on. A message from Form waits on it when there is something to say. */
export function Locked({ life, send, said }: { life: Life; send: Send; said: Said | null }) {
  const skin = useSkin(), insets = useSafeAreaInsets(), room = useRoom();
  return (
    <View testID="locked" style={[k.over, { backgroundColor: skin.calm, paddingTop: Math.min(insets.top, room.top) + (room.small ? u[16] : u[56]), paddingBottom: Math.min(insets.bottom, room.bottom) + u[12] }]}>
      <Arrive style={[k.lock, k.gutter]} from="none">
        <T tone="soft">{span(life.away)}</T>
        <View><T k="head">{weekday(life.day)}</T><T k="huge" header>{date(life.day)}</T></View>
        {said ? (
          <Tap id="lock-notice" label={`${said.title}. ${said.body}`} onPress={() => send({ do: 'open', notice: true })} style={[k.notice, { backgroundColor: skin.sheet, borderRadius: skin.radius }]}>
            <View style={k.side}><T k="note" tone="soft" style={k.fill}>Form</T><T k="note" tone="soft">8:00 AM</T></View>
            <T k="strong">{said.title}</T><T>{said.body}</T>
          </Tap>
        ) : <T k="lead" tone="soft">Nothing from Form today.</T>}
        <View style={k.fill} />
        <Btn id="lock-open" label="Open Form" kind="soft" onCalm onPress={() => send({ do: 'open', notice: false })} />
      </Arrive>
    </View>
  );
}
/** Prices in this set are invented. */
export const Placeholder = () => <T k="note" tone="soft">Prices are placeholders.</T>;

export const k = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 }, shrink: { flexShrink: 1 }, center: { textAlign: 'center' }, tap: { minHeight: u[44], justifyContent: 'center' }, pressed: { opacity: fade.pressed }, off: { opacity: fade.off },
  gutter: { paddingHorizontal: u[22] }, page: { paddingTop: u[8] }, end: { paddingBottom: u[32] }, top: { paddingHorizontal: u[14], minHeight: u[48], justifyContent: 'center' }, foot: { paddingTop: u[12], gap: u[8] },
  btn: { minHeight: u[54], paddingHorizontal: u[20], paddingVertical: u[12], flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: u[8] },
  bare: { minHeight: u[44], paddingHorizontal: u[4], paddingVertical: u[6], justifyContent: 'flex-start' }, back: { flexDirection: 'row', alignItems: 'center', gap: u[4], alignSelf: 'flex-start', paddingRight: u[12], minHeight: u[48] },
  side: { flexDirection: 'row', alignItems: 'center', gap: u[10] }, tight: { gap: u[4] }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: u[8] },
  changed: { flexDirection: 'row', alignItems: 'center', gap: u[8], paddingLeft: u[16], paddingRight: u[6], paddingVertical: u[8], minHeight: u[56] }, undo: { flexDirection: 'row', alignItems: 'center', gap: u[6], paddingHorizontal: u[10], minHeight: u[44] },
  over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, scrim: { backgroundColor: fade.scrim }, sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: share.most }, sheetPage: { padding: u[22], gap: u[16] },
  say: { flexDirection: 'row', alignItems: 'center', borderWidth: u[1], paddingLeft: u[16], paddingRight: u[6], minHeight: u[56], gap: u[6] }, sayTall: { alignItems: 'flex-end', paddingVertical: u[6] },
  input: { flex: 1, minWidth: 0, minHeight: u[44], paddingVertical: u[8] }, inputTall: { minHeight: u[96], textAlignVertical: 'top' }, send: { width: u[44], height: u[44], borderRadius: u[22], alignItems: 'center', justifyContent: 'center' },
  person: { overflow: 'hidden', borderRadius: u[18], alignItems: 'center', justifyContent: 'center' }, art: { width: '100%', height: '100%' }, artEdge: { position: 'absolute', right: 0, top: 0, height: '100%', aspectRatio: share.squat }, still: { flexShrink: 0 }, stack: { flexDirection: 'column', alignItems: 'flex-start' }, undoBig: { paddingHorizontal: 0 }, dayEnd: { gap: u[8] },
  stand: { borderRadius: u[12], paddingHorizontal: u[14], paddingVertical: u[10] }, appleTitle: { color: apple.ink }, appleButtons: { gap: u[8], paddingTop: u[4] }, appleBtn: { minHeight: u[52], borderRadius: u[14], paddingHorizontal: u[16], paddingVertical: u[12] },
  lock: { flex: 1, gap: u[24] }, notice: { padding: u[16], gap: u[4] },
});
