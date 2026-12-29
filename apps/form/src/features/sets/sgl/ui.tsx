// The parts all ten takes are built from: words, rows, buttons, a page and its tab bar, and an Undo that stands beside the
// change it undoes. Colours and sizes come from tokens.ts, by look.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, Text, TextInput, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import figureHeader from '../../../../assets/figure/figure.json';
import { Icon, type IconName } from '../../shared/icons';
import { k, LOOKS, type Look } from './tokens';

export type { IconName } from '../../shared/icons';
type Frame = { look: Look; scale: number; calm: boolean; width: number; height: number };
export const FrameContext = createContext<Frame>({ look: LOOKS.standard, scale: 1, calm: false, width: k.phone, height: k.phone * 2 });
export const useFrame = () => useContext(FrameContext);
export const useLook = () => useFrame().look;
/** Large text: things that stood side by side go under each other. */
export const useRoomy = () => useFrame().scale > k.tabMost;

/* ---------------- words ---------------- */

type Voice = 'title' | 'head' | 'body' | 'strong' | 'small' | 'tag' | 'big';
export type Ink = 'ink' | 'mute' | 'accent' | 'on' | 'warm';
export type TProps = { children: ReactNode; v?: Voice; c?: Ink; center?: boolean; flex?: boolean; lines?: number; header?: boolean; under?: boolean; faded?: boolean; strike?: boolean; most?: number; serif?: boolean; onPress?: () => void; label?: string; style?: StyleProp<TextStyle>; testID?: string };
export function T({ children, v = 'body', c = 'ink', center, flex, lines, header, under, faded, strike, most, serif, onPress, label, style, testID }: TProps) {
  const { look, scale } = useFrame(), [size, line] = look[v === 'strong' ? 'body' : v], cap = most ?? (v === 'title' || v === 'big' ? k.titleMost : v === 'tag' ? k.tabMost : k.most);
  const s = Platform.OS === 'web' ? Math.min(scale, cap) : 1, color = { ink: look.ink, mute: look.mute, accent: look.accent, on: look.onAccent, warm: look.warm }[c];
  const family = v === 'title' || serif ? look.display : v === 'big' ? look.num : v === 'strong' || v === 'head' ? (v === 'head' && look.id === 'refined' ? look.display : look.strong) : v === 'tag' ? look.strong : look.text;
  return (
    <Text testID={testID} accessibilityRole={header ? 'header' : onPress ? 'button' : undefined} accessibilityLabel={label} numberOfLines={lines} maxFontSizeMultiplier={cap} onPress={onPress}
      style={[{ fontFamily: family, fontSize: size * s, lineHeight: line * s, color }, center && { textAlign: 'center' }, flex && { flex: 1 }, under && { textDecorationLine: 'underline' }, strike && { textDecorationLine: 'line-through' }, faded && { opacity: k.pressed }, style]}>
      {children}
    </Text>
  );
}

/* ---------------- boxes ---------------- */

type BoxProps = { children?: ReactNode; g?: number; p?: number; px?: number; py?: number; pt?: number; pb?: number; mt?: number; mb?: number; bg?: string; r?: number; flex?: number | boolean; w?: number | `${number}%`; h?: number; minH?: number; center?: boolean; end?: boolean; between?: boolean; wrap?: boolean; top?: boolean; base?: boolean; border?: string; clip?: boolean; style?: StyleProp<ViewStyle>; testID?: string };
const box = ({ g, p, px, py, pt, pb, mt, mb, bg, r, flex, w, h, minH, border, clip }: BoxProps): ViewStyle => ({
  gap: g, padding: p, paddingHorizontal: px, paddingVertical: py, paddingTop: pt, paddingBottom: pb, marginTop: mt, marginBottom: mb, backgroundColor: bg, borderRadius: r, width: w, height: h, minHeight: minH,
  ...(flex ? { flex: flex === true ? 1 : flex, minWidth: 0 } : null), ...(border ? { borderWidth: k.hair, borderColor: border } : null), ...(clip ? { overflow: 'hidden' } : null),
});
export const Col = (b: BoxProps) => <View testID={b.testID} style={[box(b), b.center && { alignItems: 'center', justifyContent: 'center' }, b.between && { justifyContent: 'space-between' }, b.style]}>{b.children}</View>;
export const Row = (b: BoxProps) => (
  <View testID={b.testID} style={[{ flexDirection: 'row', alignItems: b.top ? 'flex-start' : b.base ? 'baseline' : b.end ? 'flex-end' : 'center' }, box(b), b.center && { justifyContent: 'center' }, b.between && { justifyContent: 'space-between' }, b.wrap && { flexWrap: 'wrap' }, b.style]}>{b.children}</View>
);
/** Side by side, or one under the other when the words are large. */
export function Pair(b: BoxProps) { return useRoomy() ? <Col {...b} base={false} top={false} between={false} center={false} /> : <Row {...b} />; }

export function Tap({ children, onPress, label, hint, on, open, role = 'button', disabled, testID, style, ...b }: Omit<BoxProps, 'style'> & { onPress?: () => void; label?: string; hint?: string; on?: boolean; open?: boolean; role?: 'button' | 'radio' | 'checkbox' | 'tab' | 'link'; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const state = { disabled: !!disabled, ...(open === undefined ? null : { expanded: open }), ...(on === undefined ? null : role === 'tab' ? { selected: on } : role === 'button' ? { selected: on } : { checked: on }) };
  return (
    <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} accessibilityState={state} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [{ minHeight: k.tap, justifyContent: 'center' }, box(b), b.center && { alignItems: 'center' }, pressed && { opacity: k.pressed }, style]}>
      {children}
    </Pressable>
  );
}
export const Hair = ({ my = 0 }: { my?: number }) => <View style={{ height: k.hair, backgroundColor: useLook().line, marginVertical: my }} />;
export const Pic = ({ name, c, size = k.icon }: { name: IconName; c?: string; size?: number }) => <View style={{ flexShrink: 0 }}><Icon name={name} size={size} color={c ?? useLook().ink} /></View>;

/** Chosen or not, for one line of a short list. */
export function Dot({ on }: { on: boolean }) {
  const look = useLook();
  return <View style={{ width: k.icon, height: k.icon, borderRadius: k.icon, borderWidth: k.stroke, borderColor: on ? look.accent : look.mute, alignItems: 'center', justifyContent: 'center' }}>{on ? <View style={{ width: k.dot, height: k.dot, borderRadius: k.dot, backgroundColor: look.accent }} /> : null}</View>;
}

/* ---------------- things to press ---------------- */

export function Btn({ label, onPress, kind = 'main', icon, disabled, why, testID, wide = true }: { label: string; onPress?: () => void; kind?: 'main' | 'quiet' | 'text'; icon?: IconName; disabled?: boolean; /** Said under a button that cannot be pressed yet. */ why?: string; testID?: string; wide?: boolean }) {
  const look = useLook(), main = kind === 'main', color = main ? look.onAccent : look.accent;
  return (
    <Col g={6} style={wide ? null : { alignSelf: 'flex-start' }}>
      <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} accessibilityHint={disabled ? why : undefined} disabled={disabled} onPress={onPress}
        style={({ pressed }) => [{ minHeight: kind === 'text' ? k.tap : k.button, borderRadius: look.pill, flexDirection: 'row', alignItems: 'center', justifyContent: kind === 'text' ? 'flex-start' : 'center' }, box({ px: kind === 'text' ? 0 : 22, py: kind === 'text' ? 4 : 10, g: 9, bg: main ? look.accent : kind === 'quiet' ? look.soft : undefined }), main && look.lip !== look.accent && { borderBottomWidth: pressed ? 0 : k.lip, borderBottomColor: look.lip, marginTop: pressed ? k.lip : 0 }, disabled && { opacity: k.faded }, pressed && look.lip === look.accent && { opacity: k.pressed }]}>
        {icon ? <Pic name={icon} c={color} size={k.iconSmall} /> : null}
        <T v="strong" center={kind !== 'text'} style={{ color, flexShrink: 1 }}>{label}</T>
      </Pressable>
      {disabled && why ? <T v="small" c="mute" center>{why}</T> : null}
    </Col>
  );
}
export function Chip({ label, on, onPress, many, testID, bg }: { label: string; on?: boolean; onPress?: () => void; many?: boolean; testID?: string; bg?: string }) {
  const look = useLook();
  return (
    <Pressable testID={testID} accessibilityRole={on === undefined ? 'button' : many ? 'checkbox' : 'radio'} accessibilityState={on === undefined ? undefined : { checked: on }} onPress={onPress}
      style={({ pressed }) => [{ minHeight: k.tap, justifyContent: 'center', maxWidth: '100%' }, box({ px: 17, py: 8, r: look.pill, bg: on ? look.accent : bg ?? look.soft }), pressed && { opacity: k.pressed }]}>
      <T v="small" c={on ? 'on' : 'ink'}>{label}</T>
    </Pressable>
  );
}
export const Chips = ({ children }: { children: ReactNode }) => <Row g={8} wrap>{children}</Row>;
export function Step({ value, onLess, onMore, what, lessOff, moreOff, wide }: { value: string; onLess: () => void; onMore: () => void; what: string; lessOff?: boolean; moreOff?: boolean; wide?: boolean }) {
  const look = useLook(), one = (name: IconName, label: string, press: () => void, off?: boolean) => (
    <Tap onPress={press} label={label} disabled={off} center w={k.target} h={k.target} r={k.target} bg={look.soft} style={off ? { opacity: k.faded } : null}><Pic name={name} c={look.accent} size={k.iconSmall} /></Tap>
  );
  return <Row g={8} between={wide}>{one('minus', `Less, ${what}`, onLess, lessOff)}<T v="strong" center label={`${what}: ${value}`} style={wide ? null : { minWidth: k.target }}>{value}</T>{one('plus', `More, ${what}`, onMore, moreOff)}</Row>;
}
export function Field({ value, onChange, label, placeholder, one, onDone, testID, serif, big, quiet }: { value: string; onChange: (x: string) => void; label: string; placeholder?: string; /** One line. */ one?: boolean; onDone?: () => void; testID?: string; serif?: boolean; big?: boolean; quiet?: boolean }) {
  const { look, scale } = useFrame(), [size, line] = big ? look.head : look.body, s = Platform.OS === 'web' ? Math.min(scale, k.titleMost) : 1;
  return (
    <TextInput testID={testID} accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={look.mute} multiline={!one} onSubmitEditing={onDone} returnKeyType={one ? 'done' : 'default'}
      style={[{ minHeight: one ? k.fieldOne : k.field, fontFamily: serif || big ? look.display : look.text, fontSize: size * s, lineHeight: one ? undefined : line * s, color: look.ink, borderRadius: look.radius, borderWidth: quiet ? 0 : k.hair, borderColor: look.mute, backgroundColor: quiet ? look.clear : look.panel, textAlignVertical: 'top' }, box({ px: quiet ? 0 : 16, py: 13 }), Platform.OS === 'web' ? ({ outlineColor: look.accent } as object) : null]} />
  );
}

/* ---------------- change you can see ---------------- */

/** Comes in once, with a short rise, when something was opened or changed. With less motion it is simply there. */
export function Appear({ children, style, from = k.rise }: { children: ReactNode; style?: StyleProp<ViewStyle>; from?: number }) {
  const { calm, look } = useFrame(), x = useSharedValue(calm ? 1 : 0);
  useEffect(() => { x.value = withTiming(1, { duration: calm ? 0 : look.ms, easing: Easing.out(Easing.cubic) }); }, [calm, look, x]);
  const a = useAnimatedStyle(() => ({ opacity: x.value, transform: [{ translateY: (1 - x.value) * from }] }));
  return <Reanimated.View style={[a, style]}>{children}</Reanimated.View>;
}
/** A length that moves to its new size, as a share of its room. */
export function Grow({ to, h, bg, r = 6, tall, style }: { to: number; h: number; bg: string; r?: number; tall?: boolean; style?: StyleProp<ViewStyle> }) {
  const { calm, look } = useFrame(), x = useSharedValue(to);
  useEffect(() => { x.value = withTiming(to, { duration: calm ? 0 : look.ms * 2, easing: Easing.out(Easing.cubic) }); }, [to, calm, look, x]);
  const a = useAnimatedStyle(() => (tall ? { height: `${x.value * 100}%` } : { width: `${x.value * 100}%` }));
  return <Reanimated.View style={[tall ? { width: h } : { height: h }, { backgroundColor: bg, borderRadius: r }, a, style]} />;
}
/** What just changed, where it changed, with Undo beside it. */
export function Changed({ text, onUndo, testID = 'sgl-undo', bg }: { text: string | null; onUndo?: () => void; testID?: string; /** For a change shown on a tinted surface. */ bg?: string }) {
  const look = useLook(); if (!text) return null;
  return (
    <Appear key={text}>
      <Row g={12} px={16} py={6} r={look.radius} bg={bg ?? look.tint} between>
        <View accessibilityLiveRegion="polite" style={{ flex: 1 }}><T v="small">{text}</T></View>
        {onUndo ? <Tap onPress={onUndo} testID={testID} px={6}><T v="strong" c="accent">Undo</T></Tap> : null}
      </Row>
    </Appear>
  );
}

/* ---------------- the page ---------------- */

export type TabId = 'today' | 'plan' | 'workout' | 'coach' | 'progress';
const TABS: readonly { id: TabId; label: string; icon: IconName }[] = [
  { id: 'today', label: 'Today', icon: 'house' }, { id: 'plan', label: 'Plan', icon: 'calendar-days' }, { id: 'workout', label: 'Workout', icon: 'dumbbell' }, { id: 'coach', label: 'Coach', icon: 'message-circle' }, { id: 'progress', label: 'Progress', icon: 'chart-no-axes-combined' },
];
export function TabBar({ tab, onTab }: { tab: TabId; onTab: (t: TabId) => void }) {
  const look = useLook(), words = look.id === 'refined';
  return (
    <View accessibilityRole="tablist" style={[{ flexDirection: 'row', backgroundColor: look.id === 'clinical' ? look.panel : look.paper, minHeight: k.tabs }, box({ px: 6, pt: 6, pb: 10 }), Platform.OS === 'web' ? ({ boxShadow: k.shadowUp } as object) : null]}>
      {TABS.map((t) => {
        const on = t.id === tab;
        return (
          <Tap key={t.id} role="tab" on={on} label={t.label} onPress={() => onTab(t.id)} flex center g={3} testID={`sgl-tab-${t.id}`}>
            {words ? null : <Col center w={k.blobW} h={k.blobH} r={k.blobH} bg={on ? look.tint : undefined}><Pic name={t.icon} c={on ? look.accent : look.mute} size={k.icon} /></Col>}
            <T v="tag" c={on ? 'accent' : 'mute'} lines={1} under={words && on}>{t.label}</T>
          </Tap>
        );
      })}
    </View>
  );
}

export function Page({ children, title, back, backLabel = 'Back', right, foot, tab, onTab, bg, g, top, testID, scrollKey }: {
  children: ReactNode; title?: string; back?: () => void; backLabel?: string; right?: ReactNode; /** Stays above the tab bar or the bottom edge. */ foot?: ReactNode; tab?: TabId; onTab?: (t: TabId) => void; bg?: string; g?: number; /** Full-width content above the words. */ top?: ReactNode; testID?: string; scrollKey?: string | number;
}) {
  const { look } = useFrame(), scroller = useRef<ScrollView | null>(null);
  useEffect(() => { scroller.current?.scrollTo({ y: 0, animated: false }); }, [scrollKey]);
  return (
    <View testID={testID} style={{ flex: 1, backgroundColor: bg ?? look.paper }}>
      {back || right ? (
        <Row px={look.gutter - 8} pt={10} between minH={k.tap}>
          {back ? <Tap onPress={back} label={backLabel} testID="sgl-back" px={8}><Row g={6}><Pic name="arrow-left" c={look.accent} size={k.iconSmall} /><T v="small" c="accent">{backLabel}</T></Row></Tap> : <View />}
          {right}
        </Row>
      ) : null}
      <ScrollView ref={scroller} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
        {top}
        <Col px={look.gutter} pt={back || right || top ? 8 : 26} pb={30} g={g ?? look.gap} style={{ flexGrow: 1 }}>
          {title ? <T v="title" header>{title}</T> : null}
          {children}
        </Col>
      </ScrollView>
      {foot ? <Col px={look.gutter} pt={10} pb={tab ? 10 : 18} g={8} bg={bg ?? look.paper}>{foot}</Col> : null}
      {tab && onTab ? <TabBar tab={tab} onTab={onTab} /> : null}
    </View>
  );
}
/** Rises over the page it belongs to. The page stays where it was. */
export function Sheet({ children, onClose, label }: { children: ReactNode; onClose: () => void; label: string }) {
  const { look, height } = useFrame();
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'flex-end' }} accessibilityViewIsModal>
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: look.scrim }} />
      <Appear from={k.letterPad}>
        <View accessibilityLabel={label} style={[{ backgroundColor: look.paper, maxHeight: height * 0.88, borderTopLeftRadius: look.pill, borderTopRightRadius: look.pill }, box({ clip: true })]}>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}><Col px={look.gutter} pt={22} pb={24} g={look.gap}>{children}</Col></ScrollView>
        </View>
      </Appear>
    </View>
  );
}
/** Sideways, one beside the other, with the next one showing. */
export function Sideways({ children, g = 12, bleed = true, label, start = 0 }: { children: ReactNode; g?: number; bleed?: boolean; label?: string; /** How far along it opens. */ start?: number }) {
  const look = useLook(), out = bleed ? look.gutter : 0, row = useRef<ScrollView | null>(null);
  useEffect(() => { if (!start) return undefined; const id = requestAnimationFrame(() => row.current?.scrollTo({ x: start, animated: false })); return () => cancelAnimationFrame(id); }, [start]);
  return <ScrollView ref={row} horizontal accessibilityLabel={label} showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -out, flexGrow: 0 }} contentContainerStyle={{ gap: g, paddingHorizontal: out }}>{children}</ScrollView>;
}

/* ---------------- said the same way everywhere ---------------- */

/** Pain or something suddenly lost: never a fix, always a person who can look. */
export function SeeSomeone({ onHold, onBack, held }: { onHold?: () => void; onBack: () => void; held?: boolean }) {
  const look = useLook();
  return (
    <Appear>
      <Col g={12} p={18} r={look.radius} bg={look.warmSoft} testID="sgl-see-someone">
        <T v="head" c="warm" header>This is one for a doctor or physio</T>
        <T>Form can’t tell what is behind pain, or behind something you could do before and now can’t. Please ask someone who can look at it before you train for this.</T>
        <T>Call emergency services now for chest pain, sudden weakness on one side, or trouble breathing.</T>
        {held ? <T v="strong">This goal is on hold. Nothing else changed.</T> : onHold ? <Btn label="Put this goal on hold" onPress={onHold} testID="sgl-hold" /> : null}
        <Btn kind="text" label={held ? 'Close' : 'That isn’t what I meant'} onPress={onBack} testID="sgl-not-meant" />
      </Col>
    </Appear>
  );
}
/** Coach asks one thing: a few answers to tap, and room to type your own. */
export function CoachAsks({ ask, answers, onSay, said, placeholder = 'Or say it your way' }: { ask: string; answers: readonly string[]; onSay: (words: string) => void; said?: string | null; placeholder?: string }) {
  const look = useLook(), [words, setWords] = useState('');
  return (
    <Col g={12}>
      <Row g={8}><Pic name="message-square" c={look.accent} size={k.iconSmall} /><T v="small" c="mute">Coach</T></Row>
      <T v="head">{ask}</T>
      <Chips>{answers.map((a) => <Chip key={a} label={a} on={said === undefined ? undefined : said === a} onPress={() => onSay(a)} />)}</Chips>
      <Row g={8}>
        <Col flex><Field one value={words} onChange={setWords} label={placeholder} placeholder={placeholder} onDone={() => { if (words.trim()) { onSay(words.trim()); setWords(''); } }} testID="sgl-say" /></Col>
        <Tap onPress={() => { if (words.trim()) { onSay(words.trim()); setWords(''); } }} label="Send" disabled={!words.trim()} center w={k.target} h={k.target} r={k.target} bg={look.accent} style={words.trim() ? null : { opacity: k.faded }}><Pic name="arrow-right" c={look.onAccent} size={k.iconSmall} /></Tap>
      </Row>
    </Col>
  );
}
export function Credit() {
  const look = useLook();
  return <Text maxFontSizeMultiplier={k.tabMost} style={{ fontFamily: look.text, fontSize: k.credit, lineHeight: k.creditLine, color: look.mute }}>{`3D body: ${figureHeader.body}. Muscle map: ${figureHeader.attribution}, adapted.`}</Text>;
}
export const Private = ({ text = 'Only you can see this.' }: { text?: string }) => <Row g={8}><Pic name="lock" c={useLook().mute} size={k.iconSmall} /><T v="small" c="mute" flex>{text}</T></Row>;
