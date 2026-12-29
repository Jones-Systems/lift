// The two plans, side by side. The ordinary fixed plan is on paper and stands there before anything is answered, because no
// answer changes it. Form's side opens from the right as a deep green field and is the only side that ever moves.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { FIXED_PLAN } from './model';
import { DISPLAY_CAP, motion as M, size as Z, space as S, type as TYPE } from './tokens';
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { EASE, Info, OnField, T, useUi } from './ui';

export function FixedInfo() {
  return (
    <Info title="An ordinary fixed plan" testID="why-info-fixed">
      <T>A schedule written once, for everyone: a printed program, or an app that works like one.</T>
      <T>{`The one beside your plan is a typical example we wrote for this comparison: ${FIXED_PLAN.items.length} exercises, 3 sets of 10, Monday, Wednesday and Friday, for ${FIXED_PLAN.weeks} weeks. It isn’t any company’s plan.`}</T>
      <T>Fixed plans aren’t bad. Plenty of the studies here used one. They just can’t see what changes in your week.</T>
    </Info>
  );
}

/** Scrolls a place on the page into view. The flow fills it in on short phones. */
export const Reveal = createContext<(y: number) => void>(() => undefined);
/** Whether Form's side was open on the screen before, so it closes from there instead of vanishing. */
let wasOpen = false;

/** The one color of the flow: a deep green that fills the screen under the paper, with a soft change of light. */
export function Field() {
  const { c } = useUi();
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: c.field }]}>
      <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id="why-light" cx="100" cy="18" r="95" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={c.fieldLight} /><Stop offset="1" stopColor={c.fieldLight} stopOpacity="0" /></RadialGradient>
          <RadialGradient id="why-shade" cx="0" cy="100" r="80" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={c.fieldDeep} /><Stop offset="1" stopColor={c.fieldDeep} stopOpacity="0" /></RadialGradient>
        </Defs>
        <Rect width="100" height="100" fill="url(#why-light)" /><Rect width="100" height="100" fill="url(#why-shade)" />
      </Svg>
    </View>
  );
}
/** The paper's inner corner, where the green turns up beside it. */
function Turn({ flip }: { flip?: boolean }) {
  const { c } = useUi(), r = Z.turn;
  return <View pointerEvents="none" style={[s.turn, flip && s.turnFlip]}><Svg width={r} height={r}><Path d={`M0 0H${r}A${r} ${r} 0 0 0 0 ${r}Z`} fill={c.paper} /></Svg></View>;
}

/**
 * `open` is whether Form's side has anything to answer yet; `prompt` stands in its place until then. The paper is drawn back
 * to the right and the green under it is Form's side. `share` is how much of the width the fixed plan takes.
 */
export function Split({ open, prompt, fixed, form, undo, onUndo, last = true, share, brings = true }: {
  open: boolean; prompt: string; fixed: ReactNode; form: ReactNode; /** Something on Form's side just changed. */ undo?: boolean; onUndo?: () => void; /** False when more paper follows below. */ last?: boolean; share?: number; /** False when another question still waits above. */ brings?: boolean;
}) {
  const { c, stacked, calm, scale } = useUi(), reveal = useContext(Reveal), top = useRef(0), was = useRef(open && brings), part = share ?? (scale > 1.1 ? Z.evenShare : Z.fixedShare), [w, setW] = useState(0), slide = useSharedValue(wasOpen ? 1 : 0);
  useEffect(() => { wasOpen = open; slide.value = withTiming(open ? 1 : 0, open || calm ? { duration: calm ? M.reduced : M.open, easing: EASE } : { duration: M.swap, easing: Easing.out(Easing.quad) }); }, [open, slide, calm]);
  // On a short phone the first answer brings Form's side into view.
  useEffect(() => { if (open && brings && !was.current) reveal(top.current); was.current = open && brings; }, [open, brings, reveal]);
  const place = (e: LayoutChangeEvent) => { top.current = e.nativeEvent.layout.y; }, head = [s.head, { minHeight: TYPE.heading.lineHeight * Math.min(scale, DISPLAY_CAP) }];
  const cover = useAnimatedStyle(() => ({ transform: [{ translateX: slide.value * ((w || 400) + 2) }] })), inside = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - slide.value) * M.from }] }));
  const left = <View style={[s.side, stacked ? s.stackedSide : s.left]}><View style={head}><T role="smallStrong" tone="soft" style={s.shrink}>A fixed plan</T><FixedInfo /></View>{fixed}</View>;
  const right = (
    <OnField>
      <Reanimated.View style={[s.side, stacked ? s.stackedSide : s.right, inside]} accessibilityLiveRegion="polite">
        <View style={head}><T role="heading" tone="light" style={s.shrink}>form</T>{undo && onUndo ? <UndoMark onPress={onUndo} /> : null}</View>
        {form}
      </Reanimated.View>
    </OnField>
  );
  if (stacked) return <View onLayout={place} style={last && s.grow}><View style={[{ backgroundColor: c.paper }, open && s.stackedPaper]}>{left}{open ? null : <View style={s.side}><T tone="soft">{prompt}</T></View>}</View>{open ? right : <View style={[s.grow, { backgroundColor: c.paper }]} />}</View>;
  return (
    <View onLayout={place} style={[s.row, last && s.grow]}>
      <View style={[{ width: `${part * 100}%`, backgroundColor: c.paper }, open && last && s.leftOpen]}>{left}</View>
      <View style={[s.shrink, s.clip, CLIP]} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        <Turn />{last ? null : <Turn flip />}
        {open ? right : null}
        <Reanimated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: c.paper }, cover]}>{open ? null : <View style={[s.side, s.right, s.prompt]}><T tone="soft">{prompt}</T></View>}</Reanimated.View>
      </View>
    </View>
  );
}

function UndoMark({ onPress }: { onPress: () => void }) {
  return <Pressable testID="why-undo" accessibilityRole="button" accessibilityLabel="Undo the last change" onPress={onPress} style={({ pressed }) => [s.undo, pressed && s.faded]}><T role="smallStrong" tone="ink" style={s.underline}>Undo</T></Pressable>;
}

/** Form's side answers: new words arrive from where the last ones were heading. Never hides them, only moves them. */
export function Arrive({ k, children, order = 0, style }: { k: string; children: ReactNode; order?: number; style?: StyleProp<ViewStyle> }) {
  const [first] = useState(k), [moved, setMoved] = useState(false);
  useEffect(() => { if (k !== first) setMoved(true); }, [k, first]);
  return <Moved key={k} still={k === first && !moved} order={order} style={style}>{children}</Moved>;
}
/** Starts where it comes from, so the new words are never seen in place first and then thrown back. */
function Moved({ still, children, order, style }: { still: boolean; children: ReactNode; order: number; style?: StyleProp<ViewStyle> }) {
  const { calm } = useUi(), at = useSharedValue(still || calm ? 1 : 0);
  useEffect(() => { at.value = withDelay(order * M.stagger, withTiming(1, { duration: calm ? M.reduced : M.swap, easing: EASE })); }, [at, order, calm]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - at.value) * M.from }], opacity: 0.4 + at.value * 0.6 }));
  return <Reanimated.View style={[style, move]}>{children}</Reanimated.View>;
}

/** Out of reach for readers too, in the words each platform understands. */
const hidden = (on: boolean): object => (Platform.OS === 'web' ? { 'aria-hidden': on } : { accessibilityElementsHidden: on, importantForAccessibility: on ? 'no-hide-descendants' : 'auto' });

/** A row that travels to its new place. `gone` rows leave to the right, `tall` ones grow, and `quiet` ones dim while they pass. */
export function Travel({ to, children, style, gone = false, tall, quiet }: { to: number; children: ReactNode; style?: StyleProp<ViewStyle>; gone?: boolean; tall?: number; quiet?: boolean }) {
  const { calm } = useUi(), y = useSharedValue(to), x = useSharedValue(gone ? 1 : 0), h = useSharedValue(tall ?? 0), dim = useSharedValue(1), was = useRef(to);
  useEffect(() => {
    const go = { duration: calm ? M.reduced : M.travel, easing: EASE };
    if (quiet && !calm && was.current !== to) dim.value = withSequence(withTiming(0.2, { duration: M.quick / 2 }), withDelay(M.quick, withTiming(1, { duration: M.quick })));
    was.current = to; y.value = withTiming(to, go); x.value = withTiming(gone ? 1 : 0, go); h.value = withTiming(tall ?? 0, go);
  }, [to, gone, tall, quiet, y, x, h, dim, calm]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }, { translateX: x.value * M.away }], opacity: dim.value, ...(tall === undefined ? null : { height: h.value }) }));
  return <Reanimated.View pointerEvents={gone ? 'none' : 'auto'} {...hidden(gone)} style={[s.travel, style, move]}>{children}</Reanimated.View>;
}

/** A bar whose length is a number. Form's grow and shrink; the printed ones are simply there. */
export function Bar({ share, color, track, moves }: { share: number; color: string; track: string; moves?: boolean }) {
  const { calm } = useUi(), at = useSharedValue(moves && !calm ? 0 : share);
  useEffect(() => { at.value = withTiming(share, { duration: moves && !calm ? M.travel : M.reduced, easing: EASE }); }, [share, at, moves, calm]);
  const grow = useAnimatedStyle(() => ({ width: `${at.value * 100}%` }));
  return <View style={[s.track, { backgroundColor: track }]}><Reanimated.View style={[s.bar, { backgroundColor: color }, grow]} /></View>;
}

/** Clipped, not scrollable: the paper cover parks to the right, and nothing may scroll it back into view. */
const CLIP = Platform.OS === 'web' ? ({ overflow: 'clip' } as unknown as ViewStyle) : null;
const s = StyleSheet.create({
  row: { flexDirection: 'row' }, grow: { flexGrow: 1 }, shrink: { flex: 1 },
  side: { gap: S.m, paddingTop: S.l, paddingBottom: S.xl }, left: { paddingLeft: Z.gutter, paddingRight: S.m }, right: { paddingLeft: S.l + S.hair, paddingRight: Z.gutter }, stackedSide: { paddingHorizontal: Z.gutter },
  head: { flexDirection: 'row', alignItems: 'center', gap: S.s, minHeight: Z.mark + S.hair }, prompt: { paddingTop: S.xxl + S.xl },
  clip: { overflow: 'hidden' }, leftOpen: { borderBottomRightRadius: Z.turn }, stackedPaper: { borderBottomLeftRadius: Z.turn, borderBottomRightRadius: Z.turn }, turn: { position: 'absolute', left: 0, top: 0 }, turnFlip: { top: undefined, bottom: 0, transform: [{ scaleY: -1 }] },
  undo: { minHeight: Z.target, minWidth: Z.target, marginVertical: (Z.mark - Z.target) / 2, alignItems: 'flex-end', justifyContent: 'center' }, underline: { textDecorationLine: 'underline' }, faded: { opacity: Z.faded },
  travel: { position: 'absolute', left: 0, right: 0, top: 0 }, track: { height: Z.bar, borderRadius: Z.bar / 2, overflow: 'hidden' }, bar: { height: Z.bar, borderRadius: Z.bar / 2 },
});
