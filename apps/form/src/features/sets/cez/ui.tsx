// The pieces every version is made of. Each reads how things look now from `Sight`, so a change shows everywhere at once.
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Image, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { scaleOf, type Look, type MoveId, USUAL } from './model';
import { Live } from './person/Live';
import { k, layer, lift, motion, skinFor, sp, type Skin, type SkinId } from './tokens';

export type Room = Readonly<{ width: number; height: number; /** The phone's own text size. */ phone: number; /** The phone asks for less movement. */ calm: boolean }>;
export const RoomContext = createContext<Room>({ width: k.phone.width, height: k.phone.height, phone: 1, calm: false });
type SightValue = Readonly<{ skin: Skin; look: Look; scale: number; calm: boolean; short: boolean; width: number; height: number; phone: number }>;
const SightContext = createContext<SightValue | null>(null);
/** Everything inside is drawn with this skin and this look. */
export function Sight({ skin, look = USUAL, children }: { skin: SkinId; look?: Look; children: ReactNode }) {
  const room = useContext(RoomContext);
  const value = useMemo<SightValue>(() => ({ skin: skinFor(skin, look.dark), look, scale: scaleOf(look, room.phone), calm: room.calm || look.still, short: room.height < k.tall, width: room.width, height: room.height, phone: room.phone }), [skin, look, room]);
  return <SightContext.Provider value={value}>{children}</SightContext.Provider>;
}
export function useSight(): SightValue { const v = useContext(SightContext); if (!v) throw new Error('This needs a Sight around it'); return v; }
export const useInsets = () => { const { short } = useSight(); return { top: short ? k.topShort : k.topTall, foot: short ? k.footShort : k.footTall }; };

/* ---------------- words ---------------- */
/** Reading text grows all the way. Titles are large already and grow less. Words on controls stop where the control would have to move. */
export type Grow = 'body' | 'title' | 'control' | 'fixed';
export function useSize() { const { scale } = useSight(); return (size: number, grow: Grow = 'body') => Math.round(size * (grow === 'body' ? scale : grow === 'title' ? scale ** 0.55 : grow === 'control' ? Math.min(scale, 1.4) : 1) * 10) / 10; }
type WordsProps = TextProps & { size?: number; grow?: Grow; lead?: number; bold?: boolean; title?: boolean; soft?: boolean; color?: string; centre?: boolean; style?: StyleProp<TextStyle> };
export function Words({ size = 17, grow, lead, bold, title, soft, color, centre, style, ...rest }: WordsProps) {
  const { skin } = useSight(), px = useSize()(size, grow ?? (title ? 'title' : 'body'));
  return <Text allowFontScaling={false} {...rest} style={[{ fontFamily: title ? skin.title : bold ? skin.bold : skin.text, fontSize: px, lineHeight: Math.round(px * (lead ?? (title ? 1.12 : 1.36))), color: color ?? (soft ? skin.soft : skin.ink) }, centre && s.centre, style]} />;
}
export const Title = (p: WordsProps) => <Words accessibilityRole="header" title size={32} {...p} />;

/* ---------------- glyphs ---------------- */
const PATHS = {
  check: 'M20 6 9 17l-5-5', plus: 'M5 12h14M12 5v14', minus: 'M5 12h14', undo: 'M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11', close: 'M18 6 6 18M6 6l12 12',
  up: 'm18 15-6-6-6 6', down: 'm6 9 6 6 6-6', on: 'm9 6 6 6-6 6', back: 'm15 6-6 6 6 6', send: 'M12 19V5M6 11l6-6 6 6',
  play: 'M8 5.5v13l10-6.5z', pause: 'M9 6v12M15 6v12', stop: 'M7 7h10v10H7z',
  voice: 'M11 5 6.5 9H3v6h3.5l4.5 4zM15.5 8.8a5 5 0 0 1 0 6.4M18.6 6a9 9 0 0 1 0 12', quiet: 'M11 5 6.5 9H3v6h3.5l4.5 4zM22 9l-6 6M16 9l6 6',
  floor: 'M4 20h16M9 3h6a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 15 15H9a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 9 3z', hand: 'M9 3h6a1.5 1.5 0 0 1 1.5 1.5v15A1.5 1.5 0 0 1 15 21H9a1.5 1.5 0 0 1-1.5-1.5v-15A1.5 1.5 0 0 1 9 3zM11 18h2',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z', spread: 'M15 4h5v5M20 4l-6 6M9 20H4v-5M4 20l6-6', smaller: 'M20 10h-6V4M14 10l6-6M4 14h6v6M10 14l-6 6', house: 'M4 11 12 4l8 7M6 9.5V20h12V9.5', dumbbell: 'M4 9v6M7 6.5v11M17 6.5v11M20 9v6M7 12h10',
} as const;
export type GlyphName = keyof typeof PATHS;
export const Glyph = ({ name, size = k.icon, color }: { name: GlyphName; size?: number; color?: string }) => {
  const { skin, look } = useSight(), ink = color ?? skin.ink;
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill={name === 'play' || name === 'stop' ? ink : 'none'} stroke={ink} strokeWidth={look.dark ? k.stroke + 0.5 : k.stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden><Path d={PATHS[name]} /></Svg>;
};
/** Two letters, small and large: words can change here. */
export const Aa = ({ color }: { color?: string }) => <View style={s.aa} aria-hidden><Words bold grow="fixed" size={15} color={color}>A</Words><Words bold grow="fixed" size={24} lead={1.1} color={color}>A</Words></View>;

/* ---------------- controls ---------------- */
type Press = { onPress: () => void; testID?: string; spoken?: string; style?: StyleProp<ViewStyle>; disabled?: boolean; selected?: boolean };
type BtnProps = Press & { label: string; glyph?: GlyphName; tone?: 'main' | 'quiet' | 'plain' | 'panel' | 'picked'; size?: number; grow?: Grow; tall?: number };
export function Btn({ label, onPress, glyph, tone = 'quiet', size = 17, grow = 'control', tall, testID, spoken, style, disabled, selected }: BtnProps) {
  const { skin, look } = useSight(), color = tone === 'main' ? skin.onAccent : tone === 'plain' ? skin.accent : skin.ink;
  const back = { main: skin.accent, quiet: skin.mist, plain: k.clear, panel: skin.panel, picked: skin.picked }[tone];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={spoken ?? label} accessibilityState={{ disabled: !!disabled, selected }} disabled={disabled} onPress={onPress} testID={testID}
      style={({ pressed }) => [s.btn, { minHeight: tall ?? (look.big ? k.touchBig : k.touch), borderRadius: skin.button, backgroundColor: back, borderColor: tone === 'main' || tone === 'plain' ? k.clear : tone === 'picked' ? skin.accent : skin.edge }, tone === 'plain' && s.plain, pressed && s.pressed, disabled && s.off, style]}>
      {glyph ? <Glyph name={glyph} color={color} /> : null}<Words bold size={size} grow={grow} lead={1.2} color={color} centre style={s.shrink}>{label}</Words>
    </Pressable>
  );
}
/** Set while a screen's top stands on its quiet band, so the button there stays visible. */
export const BandContext = createContext(false);
export function Round({ glyph, onPress, spoken, testID, tone = 'quiet', style, disabled, children }: Press & { glyph?: GlyphName; tone?: 'quiet' | 'panel' | 'main'; children?: ReactNode }) {
  const { skin } = useSight(), band = useContext(BandContext);
  return <Pressable accessibilityRole="button" accessibilityLabel={spoken} disabled={disabled} accessibilityState={{ disabled: !!disabled }} onPress={onPress} testID={testID} style={({ pressed }) => [s.round, { backgroundColor: tone === 'main' ? skin.accent : tone === 'panel' || band ? skin.panel : skin.mist, borderColor: skin.edge }, pressed && s.pressed, disabled && s.off, style]}>{glyph ? <Glyph name={glyph} color={tone === 'main' ? skin.onAccent : undefined} /> : children}</Pressable>;
}
/** A row of words with buttons beside or below them, whichever fits without breaking a word. */
export const Row = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.row, style]}>{children}</View>;
/** Says what just changed, where it changed, with the way back beside it. */
export function Note({ say, children, testID, tone = 'picked' }: { say: string; children?: ReactNode; testID?: string; tone?: 'picked' | 'panel' }) {
  const { skin, look, calm } = useSight(), at = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { Animated.timing(at, { toValue: 1, duration: calm ? 0 : motion.change, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [at, calm]);
  return (
    <Animated.View testID={testID} accessibilityLiveRegion="polite" style={[s.note, { backgroundColor: tone === 'panel' ? skin.panel : skin.picked, borderRadius: skin.radius, borderColor: look.dark ? skin.line : k.clear, opacity: at }]}>
      <Words size={17} grow="control" style={s.noteWords}>{say}</Words>{children ? <View style={s.noteActs}>{children}</View> : null}
    </Animated.View>
  );
}
/** A panel that opens over the lower part of a screen, which stays visible above it. */
export function Sheet({ children, foot, high, testID }: { children: ReactNode; foot?: ReactNode; high?: number; testID?: string }) {
  const { skin, look, height, calm } = useSight(), inset = useInsets(), at = useRef(new Animated.Value(calm ? 0 : 1)).current;
  useEffect(() => { Animated.timing(at, { toValue: 0, duration: calm ? 0 : motion.change, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [at, calm]);
  return (
    <Animated.View testID={testID} style={[s.sheet, lift, { backgroundColor: skin.panel, borderColor: look.dark ? skin.line : k.clear, borderTopLeftRadius: skin.radius, borderTopRightRadius: skin.radius, maxHeight: high ?? height - inset.top, transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [0, 60] }) }], opacity: at.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
      <ScrollView style={s.sheetScroll} contentContainerStyle={[s.sheetIn, foot ? null : { paddingBottom: inset.foot + sp[12] }]} showsVerticalScrollIndicator={false}>{children}</ScrollView>
      {foot ? <View style={[s.sheetFoot, { paddingBottom: inset.foot + sp[8] }]}>{foot}</View> : null}
    </Animated.View>
  );
}
/** One of a few answers. Shows its choice with a mark as well as a color. */
export function Choice({ label, detail, picked, onPress, testID, glyph }: { label: string; detail?: string; picked: boolean; onPress: () => void; testID?: string; glyph?: GlyphName }) {
  const { skin, look } = useSight();
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: picked }} accessibilityLabel={detail ? `${label}. ${detail}` : label} onPress={onPress} testID={testID} style={({ pressed }) => [s.choice, { minHeight: look.big ? k.touchBig : k.touch, borderRadius: skin.radius, backgroundColor: picked ? skin.picked : k.clear, borderColor: picked ? skin.accent : look.dark ? skin.line : k.clear }, pressed && s.pressed]}>
      {glyph ? <Glyph name={glyph} /> : null}<View style={s.shrinkFill}><Words bold={picked} size={18} grow="control" lead={1.25}>{label}</Words>{detail ? <Words size={16} grow="control" soft lead={1.3}>{detail}</Words> : null}</View>{picked ? <Glyph name="check" color={skin.accent} /> : null}
    </Pressable>
  );
}

/** Settles in whenever `on` changes, so the eye can follow what changed. With less movement it is simply there. */
export function Settle({ on, across, style, children, testID }: { on: string; /** Which side it comes from, for things that go sideways. */ across?: number; style?: StyleProp<ViewStyle>; children: ReactNode; testID?: string }) {
  const { calm } = useSight(), at = useRef(new Animated.Value(1)).current, was = useRef(on);
  useEffect(() => { if (was.current === on) return; was.current = on; if (calm) { at.setValue(1); return; } at.setValue(0); Animated.timing(at, { toValue: 1, duration: motion.settle, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [on, at, calm]);
  return <Animated.View testID={testID} style={[style, { opacity: at.interpolate({ inputRange: [0, 1], outputRange: [motion.faint, 1] }), transform: across ? [{ translateX: at.interpolate({ inputRange: [0, 1], outputRange: [across * motion.travel, 0] }) }] : [] }]}>{children}</Animated.View>;
}

/* ---------------- the person ---------------- */
const ART: Record<MoveId, readonly [number, number]> = {
  'back-squat': [require('./assets/back-squat-start.webp'), require('./assets/back-squat-low.webp')],
  'bench-press': [require('./assets/bench-press-start.webp'), require('./assets/bench-press-low.webp')],
  'push-up': [require('./assets/push-up-start.webp'), require('./assets/push-up-low.webp')],
};
/** The 3D person: one picture, the start and lowest point side by side, or `live`, which shows the movement twice and again when touched. It takes the room that is left and steps aside when that is too little. */
export function Person({ move, pair, live, pose, ground, least = k.leastPicture, style, testID }: { move: MoveId; pair?: boolean; live?: boolean; /** 0 the start, 1 the lowest point. */ pose?: 0 | 1; /** The color it stands on, when that isn't the page. */ ground?: string; least?: number; style?: StyleProp<ViewStyle>; testID?: string }) {
  const { skin } = useSight(), [high, setHigh] = useState<number | null>(null), [moving, setMoving] = useState(false), [run, setRun] = useState(0), show = high !== null && high >= least, plays = !!live && !pair;
  return (
    // The plain box is the one that is measured: on the web a changed role swaps the element, and its size would go unseen.
    <View testID={testID} onLayout={(e) => setHigh(e.nativeEvent.layout.height)} style={[s.person, style]}>
      {show ? <Pressable disabled={!plays || !moving} onPress={() => setRun((n) => n + 1)} accessibilityRole={plays ? 'button' : 'image'} accessibilityLabel={plays ? 'Show the movement again' : 'The movement'} style={s.personIn}>
        {plays && moving ? null : (pair ? ART[move] : [ART[move][pose ?? (plays ? 0 : 1)]]).map((art, i) => <Image key={i} source={art} resizeMode="contain" style={[s.art, pair && s.artHalf]} accessible={false} />)}
        {plays ? <Live move={move} paper={ground ?? skin.paper} run={run} onLive={setMoving} /> : null}
      </Pressable> : null}
    </View>
  );
}

/** Runs once a second while `on`. */
export function useEverySecond(on: boolean, run: () => void) { const latest = useRef(run); latest.current = run; useEffect(() => { if (!on) return undefined; const id = setInterval(() => latest.current(), 1000); return () => clearInterval(id); }, [on]); }

export const fill = StyleSheet.create({ fill: { flex: 1 }, over: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: layer.over }, hidden: { overflow: 'hidden' } });
const s = StyleSheet.create({
  centre: { textAlign: 'center' }, shrink: { flexShrink: 1 }, shrinkFill: { flex: 1, minWidth: 0 }, pressed: { opacity: k.pressed }, off: { opacity: k.off },
  aa: { flexDirection: 'row', alignItems: 'baseline', gap: sp[2] },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp[8], paddingHorizontal: sp[20], paddingVertical: sp[8], borderWidth: k.edge }, plain: { paddingHorizontal: sp[8] },
  round: { width: k.corner, height: k.corner, borderRadius: k.round, alignItems: 'center', justifyContent: 'center', borderWidth: k.edge },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: sp[8] },
  note: { paddingLeft: sp[16], paddingRight: sp[8], paddingVertical: sp[6], flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', columnGap: sp[8], borderWidth: k.edge }, noteWords: { flexGrow: 1, flexShrink: 1, flexBasis: 170, paddingVertical: sp[8] }, noteActs: { flexShrink: 1, maxWidth: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: sp[4], justifyContent: 'flex-end' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: k.edge, zIndex: layer.top }, sheetScroll: { flexGrow: 0, flexShrink: 1 }, sheetIn: { paddingHorizontal: k.gutter, paddingTop: sp[20], gap: sp[12] }, sheetFoot: { paddingHorizontal: k.gutter, paddingTop: sp[12], gap: sp[8] },
  choice: { flexDirection: 'row', alignItems: 'center', gap: sp[12], paddingHorizontal: sp[16], paddingVertical: sp[10], borderWidth: k.edge },
  person: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0, overflow: 'hidden' }, personIn: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, flexDirection: 'row', justifyContent: 'center' }, art: { width: '100%', height: '100%' }, artHalf: { width: k.halfArt },
});
