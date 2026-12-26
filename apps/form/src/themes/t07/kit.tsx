// Motion Color's shared parts. Screens import everything from here.
import { useCallback, useContext, useEffect, useRef, useState, createContext, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { Easing, ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useThemeText } from '../core/useFormApp';
import { useDialogFocus } from '../core/dialog';
import { InViewScroll } from '../core/inview';
import { EXERCISES, type ExerciseId } from '../core/library';
import { Glyph, type GlyphName } from './glyphs';
import { Mover } from './Mover';
import { springOf, Squash, Txt, useCalm } from './motion';
import { c, hueOf, layer, radius, shadow, share, sp, time, type Hue } from './tokens';

export * from './motion';
export * from './glyphs';
export { Mover, Cheer } from './Mover';

/* ---------------- buttons ---------------- */

/** The big rounded action. `ink` on light areas, `white` on a colour field, `soft` for the second choice, `clear` for a quiet one. */
export function Pill({ label, onPress, tone = 'ink', icon, trailing, wide, disabled, hint, small, style, testID, hue }: {
  label: string; onPress: () => void; tone?: 'ink' | 'white' | 'soft' | 'clear' | 'hue'; icon?: GlyphName; trailing?: GlyphName; wide?: boolean;
  disabled?: boolean; hint?: string; small?: boolean; style?: StyleProp<ViewStyle>; testID?: string; hue?: Hue;
}) {
  const fill = tone === 'ink' ? c.ink : tone === 'white' ? c.white : tone === 'hue' ? hue?.base ?? c.mist : tone === 'soft' ? hue?.wash ?? c.mist : c.clear;
  const { large } = useThemeText();
  const ink = tone === 'ink' ? c.white : tone === 'hue' ? hue?.on ?? c.ink : tone === 'clear' && hue ? hue.on : c.ink;
  return (
    <View style={[wide ? s.wide : s.hug, style]}>
      <Squash label={label} hint={hint} onPress={onPress} disabled={disabled} testID={testID}
        style={[s.pill, small && s.pillSmall, large && s.pillLarge, { backgroundColor: fill }, tone === 'white' && s.lift]}>
        {icon && !(large && wide) ? <View style={s.mark}><Glyph name={icon} size={small ? 20 : 24} color={ink} /></View> : null}
        <Txt role={small ? 'strong' : 'button'} color={ink} align="center" style={s.pillText}>{label}</Txt>
        {trailing ? <View style={s.mark}><Glyph name={trailing} size={small ? 20 : 24} color={ink} /></View> : null}
      </Squash>
    </View>
  );
}

/** A round button with only a mark; `label` is what it is called. Never smaller than 48. */
export function Round({ icon, label, onPress, size = sp[52], fill = c.mist, ink = c.ink, disabled, style, state }: {
  icon: GlyphName; label: string; onPress: () => void; size?: number; fill?: string; ink?: string; disabled?: boolean; style?: StyleProp<ViewStyle>; state?: { expanded?: boolean; selected?: boolean };
}) {
  return (
    <View style={style}>
      <Squash label={label} onPress={onPress} disabled={disabled} give={0.14} state={state}
        style={[s.round, { width: size, height: size, borderRadius: size / 2, backgroundColor: fill }]}>
        <Glyph name={icon} size={size * 0.46} color={ink} weight={3.1} />
      </Squash>
    </View>
  );
}

/** A movement as a coloured ball with its pictogram inside. */
export function MoveBall({ id, size, playing, style }: { id: ExerciseId; size: number; playing?: boolean; style?: StyleProp<ViewStyle> }) {
  const hue = hueOf(id);
  return (
    <View style={[s.ball, { width: size, height: size, borderRadius: size / 2, backgroundColor: hue.base }, style]}>
      <Mover id={id} hue={hue} size={size * 0.78} playing={playing} echoes={false} floor={false} fit />
    </View>
  );
}
export const moveName = (id: ExerciseId) => EXERCISES[id].name;

/** Rings that race outward once each time `beat` changes: a set landing, a snack done. Place it centred over the thing. */
export function Splash({ beat, color, size }: { beat: number; color: string; size: number }) {
  const calm = useCalm();
  const seen = useRef(beat);
  const at = useSharedValue(1);
  useEffect(() => {
    if (seen.current === beat) return;
    seen.current = beat;
    if (calm) return;
    at.value = 0;
    at.value = withTiming(1, { duration: 620, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never });
  }, [beat, calm, at]);
  const ring = useAnimatedStyle(() => ({ opacity: 1 - at.value, transform: [{ scale: 0.5 + at.value * 1.5 }] }));
  const late = useAnimatedStyle(() => ({ opacity: at.value < 0.15 ? 0 : 1 - at.value, transform: [{ scale: 0.3 + at.value * 0.9 }] }));
  const shape = { width: size, height: size, borderRadius: size / 2, borderColor: color, marginLeft: -size / 2, marginTop: -size / 2 };
  return (
    <View pointerEvents="none" style={s.splash}>
      <Reanimated.View style={[s.ring, shape, ring]} /><Reanimated.View style={[s.ring, shape, late]} />
    </View>
  );
}

/* ---------------- page ---------------- */

export type Shell = {
  top: number;
  /** Space the floating navigation covers at the bottom, including the safe area. */
  bottom: number;
  /** Colour of the status bar's text over whatever the screen puts at the top. */
  setStatus: (ink: string) => void;
  /** True while white page has scrolled up under the status bar, whatever colour the screen started with. */
  setCovered: (covered: boolean) => void;
  /** A sheet is up: messages wait until it has gone. */
  setSheet: (up: boolean) => void;
  /** Hides the navigation for a full-screen moment. */
  setNav: (shown: boolean) => void;
  /** The colour the navigation blob takes. */
  setBlob: (hue: Hue) => void;
  offsets: Record<string, number>;
};
export const ShellContext = createContext<Shell>({ top: 0, bottom: 0, setStatus: () => undefined, setCovered: () => undefined, setSheet: () => undefined, setNav: () => undefined, setBlob: () => undefined, offsets: {} });
export const useShell = () => useContext(ShellContext);

/** Sets the status bar ink, the navigation's presence and its colour for as long as the caller is mounted. */
export function useShellLook({ status = c.ink, nav = true, blob }: { status?: string; nav?: boolean; blob?: Hue }) {
  const { setStatus, setNav, setBlob } = useShell();
  useEffect(() => { setStatus(status); }, [status, setStatus]);
  useEffect(() => { setNav(nav); }, [nav, setNav]);
  useEffect(() => { if (blob) setBlob(blob); }, [blob, setBlob]);
}

/**
 * A scrolling screen; `name` remembers its place between visits. With `field` the top belongs to a colour that bleeds under
 * the status bar for that many points, so the screen adds `useShell().top` itself; without it the page starts below the bar.
 * `ground` is that colour: once the page moves, a strip of it keeps the clock clear of the words passing underneath.
 */
export function Page({ name, children, footer, style, field, ground }: { name: string; children: ReactNode; footer?: ReactNode; style?: StyleProp<ViewStyle>; field?: number; ground?: string }) {
  const { top, bottom, offsets, setCovered } = useShell();
  const scroll = useRef<ScrollView | null>(null);
  const returned = useRef(false);
  const [covered, cover] = useState(field === undefined);
  const watch = (y: number) => { const now = field === undefined || y > field - top; if (now !== covered) cover(now); setMoved(!now && y > sp[2]); };
  const [moved, setMoved] = useState(false);
  useEffect(() => { setCovered(covered); }, [covered, setCovered]);
  return (
    <View style={s.fill}>
      <InViewScroll style={s.fill} contentContainerStyle={[{ paddingTop: field === undefined ? top : 0, paddingBottom: footer ? sp[24] : bottom + sp[24] }, style]}
        onContentSizeChange={() => {
          if (returned.current) return;
          returned.current = true;
          const y = offsets[name];
          if (y) scroll.current?.scrollTo({ y, animated: false });
        }}
        innerRef={scroll} onScroll={(e) => { const { y } = e.nativeEvent.contentOffset; offsets[name] = y; watch(y); }}>
        {children}
      </InViewScroll>
      {covered || (moved && ground) ? <View pointerEvents="none" style={[s.cover, { height: top }, covered ? null : { backgroundColor: ground }]} /> : null}
      {footer}
    </View>
  );
}

/* ---------------- sheet ---------------- */

/** A big round-shouldered shape that springs up over the screen. Closes by its button, the dimmed area, Escape or the back gesture. */
export function Sheet({ title, onClose, children, color = c.white, ink = c.ink }: { title: string; onClose: () => void; children: ReactNode; color?: string; ink?: string }) {
  const calm = useCalm();
  const { bottom, setSheet } = useShell();
  const box = useRef<View | null>(null);
  useDialogFocus(box);
  useEffect(() => { setSheet(true); return () => setSheet(false); }, [setSheet]);
  const { height } = useWindowDimensions();
  const up = useSharedValue(calm ? 1 : 0);
  const closing = useRef(false);
  const leave = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    if (calm) { onClose(); return; }
    up.value = withTiming(0, { duration: 220, easing: Easing.in(Easing.quad), reduceMotion: ReduceMotion.Never }, () => { runOnJS(onClose)(); });
  }, [calm, onClose, up]);
  useEffect(() => { if (!calm) up.value = withSpring(1, springOf('swing')); }, [calm, up]);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return undefined;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') leave(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [leave]);
  const dim = useAnimatedStyle(() => ({ opacity: Math.min(1, up.value) }));
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * height * 0.8 }] }));
  return (
    <View style={s.sheetLayer} accessibilityViewIsModal onAccessibilityEscape={leave}>
      <Reanimated.View style={[s.scrim, dim]}><Pressable style={s.fill} onPress={leave} accessible={false} aria-hidden tabIndex={-1} /></Reanimated.View>
      <Reanimated.View style={[s.sheet, { backgroundColor: color, maxHeight: height * 0.86 }, rise]}>
        <View ref={box} role="dialog" aria-modal aria-label={title} tabIndex={-1} style={s.sheetIn}>
        <View style={s.sheetHead}>
          <Txt role="heading" color={ink} header style={s.shrink}>{title}</Txt>
          <Round icon="close" label="Close" onPress={leave} size={sp[48]} fill={c.mist} />
        </View>
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={[s.sheetBody, { paddingBottom: Math.max(sp[24], bottom - sp[56]) }]}>{children}</ScrollView>
        </View>
        {/* Keeps the overshoot from showing a gap under the sheet. */}
        <View style={[s.sheetSkirt, { backgroundColor: color }]} />
      </Reanimated.View>
    </View>
  );
}

/** Swells a thing into its size, once, `order` steps in. For marks that arrive because something just happened. */
export function Bounce({ children, order = 0, style }: { children: ReactNode; order?: number; style?: StyleProp<ViewStyle> }) {
  const calm = useCalm();
  const at = useSharedValue(calm ? 1 : 0.86);
  useEffect(() => { at.value = calm ? 1 : withDelay(order * time.stagger, withSpring(1, springOf('swing'))); }, [at, calm, order]);
  const grow = useAnimatedStyle(() => ({ transform: [{ scale: at.value }] }));
  return <Reanimated.View style={[style, grow]}>{children}</Reanimated.View>;
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  sheetIn: { flexShrink: 1, outlineWidth: 0 },
  cover: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: c.paper },
  shrink: { flexShrink: 1 },
  wide: { alignSelf: 'stretch' },
  hug: { alignSelf: 'flex-start' },
  mark: { flexShrink: 0 },
  pillLarge: { paddingHorizontal: sp[18] },
  pill: { minHeight: sp[60], paddingHorizontal: sp[28], paddingVertical: sp[14], borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp[10] },
  pillSmall: { minHeight: sp[48], paddingHorizontal: sp[20], paddingVertical: sp[10], gap: sp[8] },
  pillText: { flexShrink: 1 },
  lift: { boxShadow: shadow.lift },
  round: { alignItems: 'center', justifyContent: 'center' },
  ball: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  splash: { position: 'absolute', left: share.half, top: share.half },
  ring: { position: 'absolute', borderWidth: sp[4] },
  sheetLayer: { ...StyleSheet.absoluteFill, zIndex: layer.sheet, justifyContent: 'flex-end' },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: c.scrim },
  sheet: { borderTopLeftRadius: radius.blob, borderTopRightRadius: radius.blob, paddingTop: sp[20] },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: sp[12], paddingHorizontal: sp[24], paddingBottom: sp[12] },
  sheetBody: { paddingHorizontal: sp[24], gap: sp[12] },
  sheetSkirt: { position: 'absolute', left: 0, right: 0, bottom: -sp[96], height: sp[96] },
});
