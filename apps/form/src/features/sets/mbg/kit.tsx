// The pieces the ten versions share: Form's text, buttons, steppers, person and tab bar, drawn from one skin at a time.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ImageSourcePropType, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../../../variants/a/art';
import type { IconName } from '../../../variants/a/assets/generatedicons';
import { TABS } from '../../../variants/a/frame';
import { useTextScale } from '../../../variants/a/theme';
import { Live } from './Live';
import { INFO, type Action, type Change, type Flow, type Move } from './model';
import { px, sp, type Skin } from './tokens';

/* ---------------- what every screen shares ---------------- */

export type Kit = {
  skin: Skin; calm: boolean; size: { width: number; height: number }; flow: Flow; act: (a: Action) => void; /** Seconds of rest left. */ left: number; /** Seconds since the workout began. */ gone: number;
  /** Opens the pause sheet, which is also the way to "something hurts". */ pause: () => void; state: string; live3d: boolean;
};
export const KitContext = createContext<Kit | null>(null);
export function useKit(): Kit { const kit = useContext(KitContext); if (!kit) throw new Error('This piece needs its page'); return kit; }
/** Text is large enough that things side by side go under each other. */
export const useRoomy = () => useTextScale().fontScale > px.roomy;
/** A small phone: pictures give way before words do. */
export const useTight = () => useKit().size.height < px.tight;

/** What is left of the phone's height for a picture, once the words and the log have theirs. */
export const useRoom = (used: number, least: number, most: number) => { const { size } = useKit(), roomy = useRoomy(); return roomy ? least : Math.min(most, Math.max(least, size.height - used)); };

/* ---------------- text ---------------- */

type Voice = keyof Skin['type'];
const CAPPED: readonly Voice[] = ['huge', 'number', 'title'];
export type TProps = { v?: Voice; strong?: boolean; soft?: boolean; color?: string; center?: boolean; gone?: boolean; lines?: number; most?: number; heading?: boolean; live?: boolean; label?: string; style?: StyleProp<TextStyle>; testID?: string; children: ReactNode; onPress?: () => void };
export function T({ v = 'body', strong, soft, color, center, gone, lines, most, heading, live, label, style, testID, children, onPress }: TProps) {
  const { skin } = useKit(), { fontScale } = useTextScale(), k = Math.min(fontScale, most ?? (v === 'tab' ? 1 : CAPPED.includes(v) ? px.big : fontScale)), [size, line] = skin.type[v];
  const display = v === 'title' || v === 'huge' || v === 'number' || (v === 'head' && skin.id !== 'standard');
  const font: TextStyle = { fontFamily: display ? skin.title : strong || v === 'head' ? skin.strong : skin.text, fontSize: size * k, lineHeight: line * k, color: color ?? (soft ? skin.soft : skin.ink) };
  return (
    <Text allowFontScaling={false} numberOfLines={lines} testID={testID} accessibilityRole={heading ? 'header' : undefined} accessibilityLiveRegion={live ? 'polite' : undefined} accessibilityLabel={label} onPress={onPress}
      style={[font, (v === 'huge' || v === 'number') && skin.id !== 'clinical' && s.tabular, center && s.center, gone && s.struck, style]}>{children}</Text>
  );
}

/* ---------------- coming and going ---------------- */

/** Comes in once, quietly. With reduced motion it only fades. */
export function Appear({ children, style, order = 0 }: { children: ReactNode; style?: StyleProp<ViewStyle>; order?: number }) {
  const { calm } = useKit(), on = useSharedValue(0);
  useEffect(() => { on.value = withTiming(1, { duration: calm ? px.riseMs / 2 : px.riseMs + order * px.riseMs / 4 }); }, [on, calm, order]);
  const come = useAnimatedStyle(() => ({ opacity: on.value, transform: calm ? [] : [{ translateY: (1 - on.value) * px.riseBy }] }));
  return <Reanimated.View style={[come, style]}>{children}</Reanimated.View>;
}

/* ---------------- buttons ---------------- */

export function Btn({ label, onPress, kind = 'go', icon, small, disabled, testID, style, hint }: { label: string; onPress: () => void; kind?: 'go' | 'quiet' | 'paper'; icon?: IconName; small?: boolean; disabled?: boolean; testID?: string; style?: StyleProp<ViewStyle>; hint?: string }) {
  const { skin } = useKit(), go = kind === 'go', ink = go ? skin.onGo : skin.ink, face = go ? skin.go : kind === 'paper' ? skin.raised : skin.quiet, lip = go ? skin.goLip : skin.deep;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityHint={hint} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={style}>
      {({ pressed }) => (
        <View style={[{ borderRadius: skin.radius, backgroundColor: lip, paddingBottom: small ? 0 : skin.lip }, disabled && s.faded]}>
          <View style={[s.face, small && s.faceSmall, { borderRadius: skin.radius, backgroundColor: face }, pressed && (skin.lip && !small ? { transform: [{ translateY: skin.lip }] } : s.pressed)]}>
            {icon ? <Icon name={icon} size={px.iconSmall} color={ink} /> : null}
            <T strong v={small ? 'small' : 'body'} center color={ink} style={s.shrink}>{label}</T>
          </View>
        </View>
      )}
    </Pressable>
  );
}
/** A quiet text button. */
export function Link({ label, onPress, testID, icon, style, color, expanded }: { label: string; onPress: () => void; testID?: string; icon?: IconName; style?: StyleProp<ViewStyle>; color?: string; expanded?: boolean }) {
  const { skin } = useKit();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={expanded === undefined ? undefined : { expanded }} onPress={onPress} style={({ pressed }) => [s.link, pressed && s.pressed, style]}>
      {icon && icon !== 'chevron-right' ? <Icon name={icon} size={px.iconSmall} color={color ?? skin.go} /> : null}
      <T strong v="small" color={color ?? skin.go} style={s.shrink}>{label}</T>
      {icon === 'chevron-right' ? <Icon name={icon} size={px.iconSmall} color={color ?? skin.go} /> : null}
    </Pressable>
  );
}
export function Chip({ label, on, onPress, testID, icon, quiet }: { label: string; on?: boolean; onPress: () => void; testID?: string; icon?: IconName; /** On a quiet ground. */ quiet?: boolean }) {
  const { skin } = useKit();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ selected: !!on }} onPress={onPress}
      style={({ pressed }) => [s.chip, { borderRadius: skin.radius, backgroundColor: on ? skin.ink : quiet ? skin.raised : skin.quiet }, pressed && s.pressed]}>
      {icon ? <Icon name={icon} size={px.iconSmall} color={on ? skin.paper : skin.ink} /> : null}
      <T strong v="small" color={on ? skin.paper : skin.ink}>{label}</T>
    </Pressable>
  );
}
export function Round({ icon, label, onPress, testID, tone = 'quiet', disabled, size = px.step }: { icon: IconName; label: string; onPress: () => void; testID?: string; tone?: 'quiet' | 'paper' | 'bare'; disabled?: boolean; size?: number }) {
  const { skin } = useKit();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.round, { width: size, height: size, backgroundColor: tone === 'bare' ? skin.clear : tone === 'paper' ? skin.raised : skin.quiet }, disabled && s.faded, pressed && s.pressed]}>
      <Icon name={icon} size={px.icon} color={skin.ink} />
    </Pressable>
  );
}
export function Switch({ on, onPress, label, testID, locked }: { on: boolean; onPress: () => void; label: string; testID?: string; locked?: boolean }) {
  const { skin } = useKit();
  return (
    <Pressable testID={testID} accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: on, disabled: !!locked }} disabled={locked} onPress={onPress} style={s.switchHost}>
      <View style={[s.switch, { backgroundColor: on ? skin.go : skin.deep }, on && s.switchOn, locked && s.faded]}><View style={[s.knob, { backgroundColor: skin.raised }]} /></View>
    </Pressable>
  );
}
/** What changed, where it changed, with its Undo beside it. */
export function Changed({ change, text, style, refill }: { change: Change; text?: string; style?: StyleProp<ViewStyle>; refill?: boolean }) {
  const { act } = useKit();
  return <View style={[s.changed, style]} accessibilityLiveRegion="polite"><T v="small" soft style={s.shrink}>{text ?? change.text}</T><Link label="Undo" icon="undo-2" onPress={() => act({ type: 'undo', id: change.id, refill })} testID={`mbg-undo-${change.kind}`} /></View>;
}
export const changeOf = (f: Flow, kind: Change['kind']) => [...f.changes].reverse().find((c) => c.kind === kind);

/** A number between two round buttons. It never moves while a workout goes on. */
export function Stepper({ value, unit, name, onLess, onMore, testID, big, plain }: { value: string; unit?: string; name: string; onLess: () => void; onMore: () => void; testID?: string; big?: boolean; plain?: boolean }) {
  const step = (icon: 'minus' | 'plus', word: string, onPress: () => void) => <Round icon={icon} label={`${word}: ${name}`} onPress={onPress} testID={testID ? `${testID}-${icon}` : undefined} tone={plain ? 'paper' : 'quiet'} />;
  return (
    <View style={s.stepper}>
      {step('minus', 'Less', onLess)}
      <View style={s.value} accessible accessibilityLabel={`${name}, ${value} ${unit ?? ''}`} accessibilityLiveRegion="polite">
        <T v={big ? 'huge' : 'number'} center lines={1} most={px.mid}>{value}</T>{unit ? <T v="small" soft center most={px.roomy} style={s.unit}>{unit}</T> : null}
      </View>
      {step('plus', 'More', onMore)}
    </View>
  );
}

/* ---------------- typing ---------------- */

/** Something in your own words, beside the answers you can tap. */
export function Say({ placeholder, onSay, testID }: { placeholder: string; onSay: (text: string) => void; testID?: string }) {
  const { skin } = useKit(), { fontScale } = useTextScale(), [text, setText] = useState(''), send = () => { if (text.trim()) { onSay(text); setText(''); } };
  return (
    <View style={[s.say, { backgroundColor: skin.raised, borderColor: skin.line, borderRadius: skin.radius }]}>
      <TextInput testID={testID} accessibilityLabel={placeholder} value={text} onChangeText={setText} onSubmitEditing={send} placeholder={placeholder} placeholderTextColor={skin.soft} maxLength={120} returnKeyType="send"
        style={[s.input, { fontFamily: skin.text, fontSize: skin.type.body[0] * Math.min(fontScale, px.big), color: skin.ink }]} />
      <Round icon="send" label="Send" onPress={send} tone="bare" testID={testID ? `${testID}-send` : undefined} />
    </View>
  );
}

/* ---------------- the person ---------------- */

const ART: Record<Move, readonly [start: ImageSourcePropType, far: ImageSourcePropType]> = {
  'back-squat': [require('./assets/back-squat-start.webp'), require('./assets/back-squat-far.webp')], 'bench-press': [require('./assets/bench-press-start.webp'), require('./assets/bench-press-far.webp')],
  'bent-over-row': [require('./assets/bent-over-row-start.webp'), require('./assets/bent-over-row-far.webp')], 'romanian-deadlift': [require('./assets/romanian-deadlift-start.webp'), require('./assets/romanian-deadlift-far.webp')],
  'calf-raise': [require('./assets/calf-raise-start.webp'), require('./assets/calf-raise-far.webp')], 'push-up': [require('./assets/push-up-start.webp'), require('./assets/push-up-far.webp')],
  'overhead-press': [require('./assets/overhead-press-start.webp'), require('./assets/overhead-press-far.webp')], 'lateral-raise': [require('./assets/lateral-raise-start.webp'), require('./assets/lateral-raise-far.webp')],
};
/** A picture of the person at one moment of a movement. */
export function Pic({ move, far = true, width, height, style, label }: { move: Move; far?: boolean; width: number | '100%' | '50%'; height: number; style?: StyleProp<ViewStyle>; label?: string }) {
  return <View style={[{ width, height }, style]} accessible={!!label} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label}><Image source={ART[move][far ? 1 : 0]} resizeMode="contain" style={s.fill} accessible={false} /></View>;
}
/** The person doing the movement, on a quiet ground. Tap to stop and start. Pictures stand in until the live one is ready. */
export function Person({ move, height, top: under = 0, hill, still, one, children, controls = true }: { move: Move; height: number; top?: number; /** The page rises into the picture in one soft curve, as elsewhere in Form. */ hill?: boolean; /** Only pictures, for a person who is not the one to look at. */ still?: boolean; /** One picture, not the start and the far point. */ one?: boolean; children?: ReactNode; controls?: boolean }) {
  const { skin, calm, live3d } = useKit(), [live, setLive] = useState(false), [playing, setPlaying] = useState(!calm), name = INFO[move].name.toLowerCase(), foot = hill ? px.hill : sp(3), tight = useTight(), roomy = useRoomy(), top = tight ? Math.min(under, px.top) : under, single = one || tight || roomy, high = height - top - foot - sp(1);
  useEffect(() => setPlaying(!calm), [calm, move]);
  useEffect(() => { if (still) setLive(false); }, [still]);
  return (
    <View style={[s.stage, { height, backgroundColor: skin.quiet }]}>
      {live3d && !still ? <Live move={move} skin={skin} playing={playing} calm={calm} top={top} bottom={foot} onLive={setLive} /> : null}
      {live ? null : <View style={[s.cover, { paddingTop: top + sp(1), paddingBottom: foot, backgroundColor: skin.quiet }]} accessible accessibilityRole="image" accessibilityLabel={single ? `The far point of a ${name}` : `The start and the far point of a ${name}`}>{single ? null : <Pic move={move} far={false} width={px.half} height={high} />}<Pic move={move} width={single ? px.full : px.half} height={high} /></View>}
      {hill ? <View pointerEvents="none" style={s.hill}><Svg width="100%" height={px.hill + 1} viewBox="0 0 400 32" preserveAspectRatio="none"><Path d="M0 22C70 2 130 0 206 6C286 12 340 24 400 14V32H0Z" fill={skin.paper} /></Svg></View> : null}
      {live && controls ? <View style={[s.play, { bottom: foot + sp(1) }]}><Pressable accessibilityRole="button" accessibilityLabel={playing ? 'Stop the movement' : 'Show the movement'} onPress={() => setPlaying(!playing)} style={[s.round, s.playButton, { backgroundColor: skin.raised }]} testID="mbg-play"><Play on={playing} color={skin.ink} /></Pressable></View> : null}
      <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>{children}</View>
    </View>
  );
}
const Play = ({ on, color }: { on: boolean; color: string }) => <Svg width={px.iconSmall} height={px.iconSmall} viewBox="0 0 18 18"><Path fill={color} d={on ? 'M4.500 3H7.500V15H4.500ZM10.500 3H13.500V15H10.500Z' : 'M5 2.500L15 9L5 15.500Z'} /></Svg>;

/* ---------------- pages ---------------- */

/** A page of the app: room for the phone's own bars, a part that scrolls and a foot that stays put. */
export function Page({ children, foot, ground, top, pad = true, testID, tabs }: { children: ReactNode; foot?: ReactNode; ground?: string; /** Stays above the part that scrolls. */ top?: ReactNode; pad?: boolean; testID?: string; tabs?: boolean }) {
  const { skin } = useKit();
  return (
    <View testID={testID} style={[s.page, { backgroundColor: ground ?? skin.paper }]}>
      {top}
      <ScrollView style={s.fill} contentContainerStyle={[pad && s.pad, !top && s.under, s.grow]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      {foot ? <View style={[s.foot, !tabs && s.footLow]}>{foot}</View> : null}
      {tabs ? <Tabs /> : null}
    </View>
  );
}
/** The clock of the workout, which pauses it, and whatever this version keeps at the top. */
export function Bar({ children, over, onQuiet, back, onBack }: { children?: ReactNode; /** Lies on the picture. */ over?: boolean; /** Stands on a quiet ground. */ onQuiet?: boolean; back?: string; onBack?: () => void }) {
  const { skin, gone, pause } = useKit(), roomy = useRoomy(), time = `${Math.floor(gone / 60)}:${String(gone % 60).padStart(2, '0')}`;
  return (
    <View style={[s.bar, over && s.barOver, roomy && s.wrap]} pointerEvents="box-none">
      {onBack ? <Link label={back ?? 'Back'} icon="chevron-left" onPress={onBack} testID="mbg-back" color={skin.ink} /> : (
        <Pressable accessibilityRole="button" accessibilityLabel={`Pause. Workout time ${time}`} onPress={pause} testID="mbg-pause" style={({ pressed }) => [s.time, { backgroundColor: over || onQuiet ? skin.raised : skin.quiet, borderRadius: skin.radius }, pressed && s.pressed]}>
          <Play on color={skin.ink} /><T strong v="small" most={px.roomy} style={s.tabular}>{time}</T>
        </Pressable>
      )}
      {children}
    </View>
  );
}
function Tabs() {
  const { skin } = useKit();
  return (
    <View accessibilityRole="tablist" style={[s.tabs, { backgroundColor: skin.paper }]}>
      {TABS.map((tab) => { const on = tab.id === 'today'; return <View key={tab.id} accessible accessibilityRole="tab" accessibilityLabel={tab.label} accessibilityState={{ selected: on }} style={s.tab}><View style={[s.tabIcon, on && { backgroundColor: skin.quiet }]}><Icon name={tab.icon} size={px.icon} color={on ? skin.go : skin.soft} /></View><T v="tab" strong={on} soft={!on}>{tab.label}</T></View>; })}
    </View>
  );
}
/** A sheet from below, for the few things that are not part of the page. */
export function Sheet({ children, onClose, testID }: { children: ReactNode; onClose: () => void; testID?: string }) {
  const { skin, calm } = useKit(), up = useSharedValue(0);
  useEffect(() => { up.value = withTiming(1, { duration: calm ? px.riseMs / 2 : px.sheetMs }); }, [up, calm]);
  const rise = useAnimatedStyle(() => ({ opacity: calm ? up.value : 1, transform: calm ? [] : [{ translateY: (1 - up.value) * px.sheetFrom }] })), dim = useAnimatedStyle(() => ({ opacity: up.value * px.scrim }));
  return (
    <View style={StyleSheet.absoluteFill} testID={testID} accessibilityViewIsModal>
      <Reanimated.View style={[StyleSheet.absoluteFill, { backgroundColor: skin.ink }, dim]}><Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={s.fill} /></Reanimated.View>
      <Reanimated.View style={[s.sheet, { backgroundColor: skin.paper, borderTopLeftRadius: skin.radius, borderTopRightRadius: skin.radius }, rise]}><ScrollView contentContainerStyle={s.sheetIn} showsVerticalScrollIndicator={false}>{children}</ScrollView></Reanimated.View>
    </View>
  );
}

/* ---------------- facts about a movement ---------------- */

/** Where the body goes, what holds it and how much room it takes. */
export function Needs({ move, style, compact }: { move: Move; style?: StyleProp<ViewStyle>; /** Two short facts on one line. */ compact?: boolean }) {
  const i = INFO[move], roomy = useRoomy();
  if (compact) return <T v="small" soft style={style as StyleProp<TextStyle>}>{`${i.place}. ${i.space}.`}</T>;
  return (
    <View style={[s.needs, style]}>
      {([['You’ll be', i.place], ['Support', i.support], ['Space', i.space]] as const).map(([a, b]) => <View key={a} accessible style={roomy ? undefined : s.need}><T v="small" soft style={roomy ? undefined : s.needName}>{a}</T><T v="small" strong style={roomy ? undefined : s.shrinkAll}>{b}</T></View>)}
    </View>
  );
}
export const Row = ({ children, gap = 2, style, wrap, top }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle>; wrap?: boolean; top?: boolean }) => <View style={[s.row, { gap: sp(gap) }, wrap && s.wrap, top && s.rowTop, style]}>{children}</View>;
export const Gap = ({ n = 3 }: { n?: number }) => <View style={{ height: sp(n) }} />;
export const Fill = ({ children, style }: { children?: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.shrinkAll, style]}>{children}</View>;
export const Tick = ({ on = true, size = px.icon }: { on?: boolean; size?: number }) => { const { skin } = useKit(); return <Icon name={on ? 'circle-check' : 'circle-alert'} size={size} color={on ? skin.go : skin.soft} />; };
export { Icon };

export const s = StyleSheet.create({
  fill: { flex: 1, width: '100%', height: '100%' }, grow: { flexGrow: 1 }, center: { textAlign: 'center' }, struck: { textDecorationLine: 'line-through' }, tabular: { fontVariant: ['tabular-nums'] }, shrink: { flexShrink: 1 }, shrinkAll: { flex: 1 }, faded: { opacity: px.faded }, pressed: { opacity: px.pressed },
  face: { minHeight: px.button, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp(2), paddingHorizontal: sp(5), paddingVertical: sp(2) }, faceSmall: { minHeight: px.small, paddingHorizontal: sp(4) },
  link: { minHeight: px.target, flexDirection: 'row', alignItems: 'center', gap: sp(1.5), alignSelf: 'flex-start', maxWidth: px.full }, chip: { minHeight: px.small, minWidth: px.target, justifyContent: 'center', paddingHorizontal: sp(4), paddingVertical: sp(2), flexDirection: 'row', alignItems: 'center', gap: sp(1.5) },
  round: { borderRadius: px.round, alignItems: 'center', justifyContent: 'center' }, playButton: { width: px.target, height: px.target }, play: { position: 'absolute', right: sp(4) },
  switchHost: { minHeight: px.target, minWidth: px.switch, justifyContent: 'center' }, switch: { width: px.switch, height: px.switchHigh, borderRadius: px.round, padding: sp(0.5), alignItems: 'flex-start' }, switchOn: { alignItems: 'flex-end' }, knob: { width: px.knob, height: px.knob, borderRadius: px.round },
  changed: { flexDirection: 'row', alignItems: 'center', gap: sp(3) }, stepper: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, value: { alignItems: 'center', flexShrink: 1 }, unit: { marginTop: -sp(1) },
  say: { flexDirection: 'row', alignItems: 'center', borderWidth: px.hair, paddingLeft: sp(4), minHeight: px.button }, input: { flex: 1, minHeight: px.step, minWidth: 0 },
  stage: { overflow: 'hidden' }, cover: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, flexDirection: 'row' }, hill: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  page: { flex: 1 }, pad: { paddingHorizontal: px.gutter, paddingBottom: sp(4) }, under: { paddingTop: px.top }, foot: { paddingHorizontal: px.gutter, paddingTop: sp(2) }, footLow: { paddingBottom: px.bottom },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: sp(3), paddingHorizontal: px.gutter, minHeight: px.step, marginTop: px.top }, barOver: { position: 'absolute', left: 0, right: 0, top: 0 }, time: { flexDirection: 'row', alignItems: 'center', gap: sp(1.5), minHeight: px.target, paddingHorizontal: sp(3) },
  tabs: { flexDirection: 'row', paddingTop: px.tabTop, paddingBottom: px.bottom }, tab: { flex: 1, alignItems: 'center', gap: sp(0.5) }, tabIcon: { paddingHorizontal: sp(4), paddingVertical: sp(1), borderRadius: px.round },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: px.sheetMost }, sheetIn: { paddingHorizontal: px.gutter, paddingTop: sp(6), paddingBottom: px.bottom + sp(2), gap: sp(2) },
  needs: { gap: sp(1.5) }, need: { flexDirection: 'row', gap: sp(3) }, needName: { width: px.art - sp(8) }, row: { flexDirection: 'row', alignItems: 'center' }, rowTop: { alignItems: 'flex-start' }, wrap: { flexWrap: 'wrap' },
});
