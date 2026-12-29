// What the ten versions share: text, buttons, the page with its tabs, and the plain answers for everything that can happen
// when someone pays. Each version decides its own layout and order; nothing here is a finished paywall.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Animated, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { chargeLine, offerLine, startLabel, yearlyTruth, type InfoId } from './data';
import { outcome, standing, type Action, type State } from './store';
import { FADED, FONT, HAIR, layer, LIFT, MARK, MAX_WIDTH, RING, ROUND, TAB_TEXT, TARGET, u, type Look } from './tokens';

export type TabId = 'today' | 'plan' | 'workout' | 'coach' | 'progress' | 'you';
export type SetApi = {
  state: State; send: (action: Action) => void; look: Look;
  /** Text size against standard, and whether it is large enough to stack things. */ scale: number; big: boolean; calm: boolean;
  tab: TabId; goTab: (tab: TabId) => void; openInfo: (id: InfoId) => void;
  /** The `&state=` this version opened with. */ start: string; size: { width: number; height: number }; top: number; bottom: number;
};
export const SetContext = createContext<SetApi | null>(null);
export function useSet(): SetApi { const api = useContext(SetContext); if (!api) throw new Error('Paywall versions need their app'); return api; }

/* ---------------- text ---------------- */

type Role = 'display' | 'title' | 'head' | 'body' | 'strong' | 'small' | 'number';
type Ink = 'ink' | 'soft' | 'accent' | 'onAccent' | 'alert';
const BIG_TITLE = 1.4;
export function T({ r = 'body', c = 'ink', size, style, children, header, testID, lines, live }: {
  r?: Role; c?: Ink; size?: number; style?: StyleProp<TextStyle>; children: ReactNode; header?: boolean; testID?: string; lines?: number; live?: boolean;
}) {
  const { look, scale } = useSet();
  const grand = r === 'display' || r === 'title' || r === 'number';
  const base = size ?? (r === 'strong' ? look.size.body : r === 'number' ? look.size.display : look.size[r]);
  const px = Math.round(base * (grand ? Math.min(scale, BIG_TITLE) : scale)), tall = r === 'display' || r === 'number' ? look.tall.display : r === 'title' || r === 'head' ? look.tall.title : look.tall.body;
  const family = r === 'number' ? look.number : grand || r === 'head' ? look.title : r === 'strong' ? look.strong : look.text;
  return (
    <Text testID={testID} numberOfLines={lines} accessibilityRole={header ? 'header' : undefined} accessibilityLiveRegion={live ? 'polite' : undefined}
      style={[{ fontFamily: family, fontSize: px, lineHeight: Math.round(px * tall), color: look[c], letterSpacing: grand ? look.tight : 0 }, style]}>{children}</Text>
  );
}

/* ---------------- motion ---------------- */

const EASE_MS = 260, RISE = 10;
/** Eases in once, then stops. Under reduced motion it is simply there. */
export function Appear({ children, style, rise = RISE, delay = 0 }: { children: ReactNode; style?: StyleProp<ViewStyle>; rise?: number; delay?: number }) {
  const { calm } = useSet(), at = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { if (calm) { at.setValue(1); return undefined; } const run = Animated.timing(at, { toValue: 1, duration: EASE_MS, delay, useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, calm, delay]);
  return <Animated.View style={[{ opacity: at, transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [rise, 0] }) }] }, style]}>{children}</Animated.View>;
}
/** A number that travels to its new value, for widths and places. */
export function useGlide(to: number): Animated.Value {
  const { calm } = useSet(), at = useRef(new Animated.Value(to)).current;
  useEffect(() => { if (calm) { at.setValue(to); return undefined; } const run = Animated.timing(at, { toValue: to, duration: EASE_MS, useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, to, calm]);
  return at;
}

/* ---------------- controls ---------------- */

export function Tap({ label, onPress, children, style, role = 'button', on, testID, hint, disabled }: {
  label: string; onPress: () => void; children: ReactNode; style?: StyleProp<ViewStyle>; role?: 'button' | 'radio' | 'switch' | 'tab' | 'link'; on?: boolean; testID?: string; hint?: string; disabled?: boolean;
}) {
  const state = role === 'tab' ? { selected: !!on } : role === 'radio' || role === 'switch' ? { checked: !!on } : on === undefined ? undefined : { expanded: on };
  return (
    <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ ...state, disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.tap, pressed && s.pressed, disabled && s.off, style]}>{children}</Pressable>
  );
}
/** The app's pill button. `plain` is the same size and just as easy to find, so saying no is never the small print. */
export function Button({ label, onPress, plain, style, testID, icon }: { label: string; onPress: () => void; plain?: boolean; style?: StyleProp<ViewStyle>; testID?: string; icon?: IconName }) {
  const { look, scale } = useSet();
  return (
    <Tap label={label} onPress={onPress} testID={testID} style={[s.button, { borderRadius: look.corner.button, backgroundColor: plain ? look.quiet : look.accent }, style]}>
      {icon ? <Icon name={icon} size={20} color={plain ? look.ink : look.onAccent} /> : null}
      <Text style={{ fontFamily: FONT.button, fontSize: Math.round(17 * scale), lineHeight: Math.round(22 * scale), color: plain ? look.ink : look.onAccent, textAlign: 'center', flexShrink: 1 }}>{label}</Text>
    </Tap>
  );
}
/** Words that do something, in the accent colour. */
export function Link({ label, onPress, says, style, testID, soft, on, icon }: { label: string; onPress: () => void; says?: string; style?: StyleProp<ViewStyle>; testID?: string; soft?: boolean; on?: boolean; icon?: IconName }) {
  const { look } = useSet();
  return (
    <Tap label={says ?? label} onPress={onPress} testID={testID} on={on} style={[s.link, style]}>
      {icon ? <Icon name={icon} size={18} color={soft ? look.soft : look.accent} /> : null}
      <T r="strong" size={16} c={soft ? 'soft' : 'accent'}>{label}</T>
    </Tap>
  );
}
export function Close({ onPress, testID = 'mpw-close' }: { onPress: () => void; testID?: string }) {
  const { look } = useSet();
  return <Tap label="Close" onPress={onPress} testID={testID} style={[s.round, { backgroundColor: look.quiet }]}><Icon name="x" size={22} color={look.ink} /></Tap>;
}
export function Switch({ label, line, on, onPress, testID }: { label: string; line?: string; on: boolean; onPress: () => void; testID?: string }) {
  const { look } = useSet();
  return (
    <Tap role="switch" label={label} on={on} onPress={onPress} testID={testID} style={s.switchRow}>
      <View style={s.fill}><T r="strong">{label}</T>{line ? <T r="small" c="soft">{line}</T> : null}</View>
      <View style={[s.track, { backgroundColor: on ? look.accent : look.line }]}><View style={[s.knob, { backgroundColor: look.surface, alignSelf: on ? 'flex-end' : 'flex-start' }]} /></View>
    </Tap>
  );
}
/** Two or three choices in one pill. */
export function Segments<V extends string>({ label, value, options, onChange, style, testID }: { label: string; value: V; options: readonly { value: V; label: string }[]; onChange: (v: V) => void; style?: StyleProp<ViewStyle>; testID?: string }) {
  const { look, big } = useSet();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[s.segments, { backgroundColor: look.quiet }, big && s.column, style]}>
      {options.map((o) => (
        <Tap key={o.value} role="radio" on={o.value === value} label={o.label} testID={testID ? `${testID}-${o.value}` : undefined} onPress={() => onChange(o.value)}
          style={[s.segment, !big && s.fill, o.value === value && { backgroundColor: look.surface, boxShadow: LIFT }]}>
          <T r="strong" size={16} c={o.value === value ? 'ink' : 'soft'} style={s.centre}>{o.label}</T>
        </Tap>
      ))}
    </View>
  );
}
export function Panel({ children, style, tone = 'surface', testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; tone?: 'surface' | 'quiet' | 'wash' | 'alertWash'; testID?: string }) {
  const { look } = useSet();
  return <View testID={testID} style={[s.panel, { backgroundColor: look[tone], borderRadius: look.corner.panel }, tone === 'surface' && { boxShadow: LIFT }, style]}>{children}</View>;
}

/* ---------------- the page and its tabs ---------------- */

const TABS: readonly { id: TabId; label: string; icon: IconName }[] = [
  { id: 'today', label: 'Today', icon: 'house' }, { id: 'plan', label: 'Plan', icon: 'calendar-days' }, { id: 'workout', label: 'Workout', icon: 'dumbbell' },
  { id: 'coach', label: 'Coach', icon: 'message-circle' }, { id: 'progress', label: 'Progress', icon: 'chart-no-axes-combined' },
];
function Tabs({ current }: { current: TabId }) {
  const { look, goTab, bottom } = useSet();
  return (
    <View accessibilityRole="tablist" style={[s.tabs, { backgroundColor: look.surface, borderTopColor: look.line, paddingBottom: bottom }]}>
      {TABS.map((tab) => {
        const on = tab.id === current;
        return (
          <Tap key={tab.id} role="tab" on={on} label={tab.label} testID={`mpw-tab-${tab.id}`} onPress={() => goTab(tab.id)} style={s.tab}>
            <View style={[s.tabPill, on && { backgroundColor: look.wash }]}><Icon name={tab.icon} size={21} color={on ? look.accent : look.soft} /></View>
            <Text style={{ fontFamily: FONT.tab, fontSize: TAB_TEXT, lineHeight: TAB_TEXT * 1.3, color: on ? look.accent : look.soft }}>{tab.label}</Text>
          </Tap>
        );
      })}
    </View>
  );
}

/** One screen. `tabs` shows the app's tab bar; `dock` stays in reach under the thumb, and joins the page when words are large. */
export function Page({ tabs, dock, children, bg, dockBg, scrollRef, center, flush }: {
  tabs?: TabId; dock?: ReactNode; children: ReactNode; bg?: string; dockBg?: string; scrollRef?: React.RefObject<ScrollView | null>; /** Spreads the content over the full height. */ center?: boolean; /** No side gutters. */ flush?: boolean;
}) {
  const { look, top, bottom, big, size } = useSet(), paper = bg ?? look.paper, inline = big || size.height < 600;
  return (
    <View style={[s.fill, { backgroundColor: paper }]}>
      <ScrollView ref={scrollRef} style={s.fill} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: top + u * 2, paddingHorizontal: flush ? 0 : look.gutter, paddingBottom: u * 6, flexGrow: 1, justifyContent: center ? 'space-between' : undefined }}>
        {children}
        {dock && inline ? <View style={{ marginTop: u * 5, paddingHorizontal: flush ? look.gutter : 0 }}>{dock}</View> : null}
      </ScrollView>
      <View pointerEvents="none" style={[s.cover, { height: top, backgroundColor: paper }]} />
      {dock && !inline ? <View style={[s.dock, { backgroundColor: dockBg ?? paper, paddingHorizontal: look.gutter, paddingBottom: tabs ? u * 3 : Math.max(bottom, u * 2) }]}>{dock}</View> : null}
      {tabs ? <Tabs current={tabs} /> : null}
    </View>
  );
}
/** The line at the top of a page: where you are, and either your account or a way out. */
export function Head({ name, onClose, mark }: { name?: string; onClose?: () => void; /** The app's own name, as on Today. */ mark?: boolean }) {
  const { look, goTab } = useSet();
  return (
    <View style={s.head}>
      {mark ? <Text accessibilityLabel="Form" style={{ fontFamily: FONT.mark, fontSize: MARK.size, lineHeight: MARK.tall, color: look.accent, letterSpacing: look.tight }}>form</Text> : <T r="strong" style={s.fill}>{name ?? ''}</T>}
      {onClose ? <Close onPress={onClose} /> : <Tap label="You and your account" testID="mpw-account" onPress={() => goTab('you')} style={s.round}><Icon name="user-round" size={22} color={look.ink} /></Tap>}
    </View>
  );
}

/* ---------------- paying ---------------- */

/** What happened, said where the button was, with what can be done about it. */
export function Answer({ style }: { style?: StyleProp<ViewStyle> }) {
  const { state, send, look, calm, big } = useSet(), o = outcome(state);
  if (!o) return null;
  return (
    <Appear key={state.status}>
      <View testID={`mpw-answer-${state.status}`} accessibilityLiveRegion="polite" style={[s.answer, { borderRadius: look.corner.panel, backgroundColor: o.alert ? look.alertWash : look.wash }, style]}>
        <View style={s.row}>{o.busy && !calm ? <ActivityIndicator size="small" color={look.accent} /> : null}<T r="head" c={o.alert ? 'alert' : 'ink'} style={s.fill}>{o.title}</T></View>
        <T r="small">{o.line}</T>
        {o.replies.length ? (
          <View style={[s.pair, big && s.column]}>
            {o.replies.map((reply) => <Button key={reply.label} label={reply.label} plain={!reply.main} onPress={() => send(reply.action)} testID={`mpw-answer-${reply.main ? 'main' : 'other'}`} style={[big ? null : s.fill, reply.main ? null : { backgroundColor: look.surface }]} />)}
          </View>
        ) : null}
      </View>
    </Appear>
  );
}
export function Legal({ style }: { style?: StyleProp<ViewStyle> }) {
  const { send, openInfo } = useSet();
  return (
    <View style={[s.legal, style]}>
      <Link soft label="Restore purchase" testID="mpw-restore" onPress={() => send({ type: 'restore' })} />
      <Link soft label="Terms" testID="mpw-terms" onPress={() => openInfo('terms')} />
      <Link soft label="Privacy" testID="mpw-privacy" onPress={() => openInfo('privacy')} />
    </View>
  );
}
/** The price in plain lines. "Pay monthly" changes it on the spot and says what that means over a year. */
export function PriceLines({ grand }: { /** A larger price, inside a page. */ grand?: boolean }) {
  const { state, send, big, size } = useSet(), [touched, setTouched] = useState(false), monthly = state.billing === 'month';
  return (
    <View>
      <View style={[s.priceRow, big && s.priceStack]}>
        <T r={grand ? 'head' : 'strong'} size={size.width < 390 ? 16 : undefined} testID="mpw-offer" style={big ? null : s.fill} live>{offerLine(state.billing)}</T>
        <Link label={monthly ? 'Pay yearly' : 'Pay monthly'} testID="mpw-switch" onPress={() => { setTouched(true); send({ type: 'bill', billing: monthly ? 'year' : 'month' }); }} />
      </View>
      <T r="small" c="soft" style={s.under}>{chargeLine(state.billing)}</T>
      {touched ? <Appear rise={0}><T r="small" c="soft" testID="mpw-truth">{yearlyTruth()}</T></Appear> : null}
    </View>
  );
}
/** Price, both answers at the same size, and the small links. What happened replaces it in place. */
export function PayDock({ yes, no = 'Not now', onNo, lead }: { yes?: string; no?: string; onNo?: () => void; /** Fills "no" instead of "yes" when no is the better advice. */ lead?: 'yes' | 'no' }) {
  const { state, send, big } = useSet();
  if (outcome(state)) return <Answer />;
  const first = lead === 'no';
  return (
    <View style={s.pay}>
      <PriceLines />
      <View style={[s.pair, big && s.column]}>
        <Button plain={!first} label={no} testID="mpw-no" onPress={onNo ?? (() => send({ type: 'decline' }))} style={big ? null : s.no} />
        <Button plain={first} label={yes ?? startLabel(state.billing)} testID="mpw-yes" onPress={() => send({ type: 'buy' })} style={big ? null : s.yes} />
      </View>
      <Legal />
    </View>
  );
}
/** How the membership stands, and how to stop it, wherever the app shows it. */
export function Standing({ style, tone = 'wash' }: { style?: StyleProp<ViewStyle>; tone?: 'wash' | 'quiet' | 'surface' }) {
  const { state, send } = useSet(), now = standing(state), ends = state.access === 'week' || state.access === 'block';
  return (
    <Panel tone={tone} style={[s.standing, style]} testID="mpw-standing">
      <T r="head" live>{now.title}</T>
      <T r="small" c="soft">{now.line}</T>
      {state.access === 'free' || ends ? null : state.stopped
        ? <Link label="Undo, keep it going" icon="undo-2" testID="mpw-undo-stop" onPress={() => send({ type: 'undo-stop' })} />
        : <Link label="Stop membership" testID="mpw-stop" onPress={() => send({ type: 'stop' })} />}
    </Panel>
  );
}

export const s = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 }, column: { flexDirection: 'column' }, row: { flexDirection: 'row', alignItems: 'center', gap: u * 3 }, between: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: u * 3 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: u * 3 }, centre: { textAlign: 'center' }, lead: { flexShrink: 1 },
  tap: { minHeight: TARGET, minWidth: TARGET, justifyContent: 'center' }, pressed: { opacity: FADED + 0.3 }, off: { opacity: FADED },
  button: { minHeight: u * 13, paddingHorizontal: u * 5, paddingVertical: u * 3, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: u * 2 },
  link: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: u * 1.5 }, round: { width: TARGET, height: TARGET, borderRadius: ROUND, alignItems: 'center', justifyContent: 'center' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: u * 3, paddingVertical: u * 2 }, track: { width: u * 13, height: u * 8, borderRadius: ROUND, padding: u * 0.75 }, knob: { width: u * 6.5, height: u * 6.5, borderRadius: ROUND },
  segments: { flexDirection: 'row', borderRadius: u * 7, padding: u }, segment: { borderRadius: u * 6, paddingHorizontal: u * 3, alignItems: 'center' },
  panel: { padding: u * 5, borderCurve: 'continuous' },
  tabs: { flexDirection: 'row', borderTopWidth: HAIR, paddingTop: u * 1.5 }, tab: { flex: 1, alignItems: 'center', gap: u * 0.5 }, tabPill: { width: u * 14, height: u * 7.5, borderRadius: ROUND, alignItems: 'center', justifyContent: 'center' },
  dock: { paddingTop: u * 3, zIndex: layer.dock, maxWidth: MAX_WIDTH, width: '100%', alignSelf: 'center' }, cover: { position: 'absolute', top: 0, left: 0, right: 0 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: TARGET },
  answer: { padding: u * 4, gap: u * 2, marginBottom: u * 2 }, pair: { flexDirection: 'row', gap: u * 2.5 }, no: { flex: 2, paddingHorizontal: u * 2 }, yes: { flex: 3, paddingHorizontal: u * 2 },
  pay: { gap: u * 1.5 }, legal: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: u * 5 }, priceRow: { flexDirection: 'row', alignItems: 'center', gap: u * 2 }, priceStack: { flexDirection: 'column', alignItems: 'flex-start' }, under: { marginTop: -u * 2.5, marginBottom: u }, standing: { gap: u }, ring: { borderWidth: RING },
});
