// The book's paper parts: text, look, the folding stage, cut pieces, the pull-tab, buttons and stitches.
// Everything that moves is a hinge, a tab or a fold. Words and controls are on the page from the first frame;
// only the picture folds up, so nothing waits for an animation.
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { PanResponder, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Reanimated, {
  Easing, interpolateColor, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { haptic } from '../shared/motion';
import { useReduceMotion } from '../shared/motionProvider';
import { usePreviewTextScale } from '../shared/previewEnvironment';
import type { Answers, Look, Update } from './model';
import { cuts, geo, move, paint, sp, textScale, type, type Mood } from './tokens';

/** The colour of the page under the cards, so a turned-down corner shows the page behind it. */
export const SheetColor = createContext<string>(paint.cream);

/* ---------------- look: standard or easier to see ---------------- */

export type BookLook = Readonly<{
  look: Look; easy: boolean;
  /** Text is big enough that rows must stack and the footer may need to scroll. */
  large: boolean;
  small: boolean;
  reduce: boolean;
  scale: number;
  width: number; height: number;
  ink: string; soft: string; line: string; lineWidth: number;
}>;
const LookContext = createContext<BookLook | null>(null);

export function BookLookProvider({ look, children }: { look: Look; children: ReactNode }) {
  const { width, height, fontScale } = useWindowDimensions();
  const preview = usePreviewTextScale();
  const reduce = useReduceMotion();
  const value = useMemo<BookLook>(() => {
    const easy = look === 'easy';
    const scale = (preview ?? 1) * (easy ? textScale.easy : 1);
    return {
      look, easy, reduce, scale, width, height, small: width < geo.smallWidth,
      large: scale * (preview ? 1 : fontScale) >= textScale.largeAt,
      ink: easy ? paint.inkEasy : paint.ink, soft: easy ? paint.inkSoftEasy : paint.inkSoft,
      line: easy ? paint.inkEasy : paint.inkSlot, lineWidth: easy ? geo.stroke : geo.hair,
    };
  }, [look, preview, reduce, width, height, fontScale]);
  return <LookContext.Provider value={value}>{children}</LookContext.Provider>;
}
export function useBook(): BookLook {
  const value = useContext(LookContext);
  if (!value) throw new Error('useBook needs BookLookProvider');
  return value;
}

export type Role = keyof typeof type;
const STORY: ReadonlySet<Role> = new Set<Role>(['hero', 'display', 'caption', 'wordmark']);

/** The one text component. Story roles use the display face and stop growing early; the rest grow fully. */
export function T({ role = 'body', tone = 'ink', align, style, ...props }: Omit<TextProps, 'role'> & { role?: Role; tone?: 'ink' | 'soft' | 'onAction' | 'action'; align?: 'center' }) {
  const book = useBook();
  const story = STORY.has(role);
  const k = story ? Math.min(book.scale, textScale.displayMax) : book.scale;
  const shrink = story && book.small ? 0.88 : 1;
  const base: TextStyle = {
    ...type[role], fontSize: type[role].fontSize * k * shrink, lineHeight: type[role].lineHeight * k * shrink,
    color: tone === 'soft' ? book.soft : tone === 'onAction' ? paint.white : tone === 'action' ? paint.action : book.ink,
  };
  return <Text maxFontSizeMultiplier={story ? textScale.displayMax : undefined} {...props} style={[base, align ? s.center : null, style]} />;
}

/* ---------------- scenes ---------------- */

/** What every picture receives. `p` (0 to 1) is the mechanism the pull-tab moves. */
export type SceneProps = Readonly<{ p: SharedValue<number>; answers: Answers; reduce: boolean }>;
export type SceneDef = Readonly<{
  Art: ComponentType<SceneProps>;
  mood: Mood;
  /** Optional sky for p = 1 (for example dusk). */
  skyAt1?: string;
  /** null for a picture with no mechanism. */
  tab: { label: string; from: string; to: string } | null;
  /** Where the mechanism rests after its one demonstration. */
  rest?: number;
  /** Real controls that live inside the picture (the week's houses). They sit above the art and stay readable to a screen reader. */
  Controls?: ComponentType<SceneProps & { update: Update }>;
}>;

const Unit = createContext({ k: 1, headroom: 0 });
/** Points per design unit inside a scene. */
export function useUnit(): number { return useContext(Unit).k; }
/** Design units of free sky above y = 0 on this screen: 0 on a small phone, 100 or more on a tall one. */
export function useHeadroom(): number { return useContext(Unit).headroom; }

export type Pose = { x?: number; y?: number; r?: number; s?: number; sx?: number; sy?: number; o?: number };

/**
 * One cut-paper piece on the 390 × 210 design canvas. It folds up from its hinge when the page opens, and
 * `drive` (a worklet of the scene's p, or of `value`) moves it as part of the mechanism.
 * `origin` is the pivot for `drive`, in the piece's own design units.
 */
export function Cut({ x, y, w, h, order = 0, hinge = 'bottom', drive, value, origin, children, testID }: {
  x: number; y: number; w: number; h: number; order?: number; hinge?: 'bottom' | 'top' | 'left' | 'right' | 'none';
  drive?: (p: number) => Pose; value?: SharedValue<number>; origin?: readonly [number, number]; children: ReactNode; testID?: string;
}) {
  const k = useUnit();
  const { reduce } = useBook();
  const still = reduce || hinge === 'none';
  const up = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) { up.value = 1; return; }
    up.value = withDelay(order * move.popStep, withSpring(1, move.pop));
  }, [still, order, up]);
  const upright = hinge === 'left' || hinge === 'right';
  const fold = useAnimatedStyle(() => {
    const angle = (1 - up.value) * (hinge === 'top' || hinge === 'right' ? -88 : 88);
    return { transform: [{ perspective: move.perspective }, upright ? { rotateY: `${angle}deg` } : { rotateX: `${angle}deg` }] };
  });
  const box: ViewStyle = { left: x * k, top: y * k, width: w * k, height: h * k };
  const pivot = hinge === 'none' ? 'center' : hinge;
  return (
    <Reanimated.View testID={testID} pointerEvents="none" style={[s.cut, box, { transformOrigin: pivot }, fold]}>
      {drive && value ? <Driven drive={drive} value={value} origin={origin ? [origin[0] * k, origin[1] * k] : [(w * k) / 2, h * k]} k={k}>
        <Svg width={w * k} height={h * k} viewBox={`0 0 ${w} ${h}`} style={s.visible}>{children}</Svg>
      </Driven> : <Svg width={w * k} height={h * k} viewBox={`0 0 ${w} ${h}`} style={s.visible}>{children}</Svg>}
    </Reanimated.View>
  );
}

function Driven({ drive, value, origin, k, children }: { drive: (p: number) => Pose; value: SharedValue<number>; origin: readonly [number, number]; k: number; children: ReactNode }) {
  const style = useAnimatedStyle(() => {
    const pose = drive(value.value);
    return {
      opacity: pose.o ?? 1,
      transform: [
        { translateX: (pose.x ?? 0) * k }, { translateY: (pose.y ?? 0) * k }, { rotate: `${pose.r ?? 0}deg` },
        { scaleX: pose.sx ?? pose.s ?? 1 }, { scaleY: pose.sy ?? pose.s ?? 1 },
      ],
    };
  });
  return <Reanimated.View style={[s.fillAbs, { transformOrigin: `${origin[0]}px ${origin[1]}px` }, style]}>{children}</Reanimated.View>;
}

/** A shape with the soft offset shadow that makes it read as a piece of paper lying on the one below. */
export function Paper({ d, fill, dx = 0, dy = 3, shade = paint.shadow, stroke, strokeWidth }: {
  d: string; fill: string; dx?: number; dy?: number; shade?: string; stroke?: string; strokeWidth?: number;
}) {
  return (
    <>
      <Path d={d} fill={shade} stroke={stroke ? shade : undefined} strokeWidth={strokeWidth} transform={`translate(${dx} ${dy})`} />
      <Path d={d} fill={fill} stroke={stroke} strokeWidth={strokeWidth} strokeLinejoin="round" strokeLinecap="round" />
    </>
  );
}

/**
 * The picture: a full-width sky with the caption printed on it, the scene standing on the page fold, and the
 * paper edge the question sits on. The sky is the page's own background; there is no frame.
 */
export function Stage({ sceneKey, def, p, answers, caption, whyLabel, onWhy, top, hero, scroll, update, children }: {
  sceneKey: string; def: SceneDef; p: SharedValue<number>; answers: Answers; caption?: string; whyLabel?: string; onWhy?: () => void;
  top: number; hero?: boolean; scroll?: SharedValue<number>; update: Update; children?: ReactNode;
}) {
  const book = useBook();
  const [art, setArt] = useState({ width: Math.min(book.width, geo.maxWidth), height: 0 });
  const min = Math.min(hero ? geo.stage.heroMax : geo.stage.max, book.height * (!hero ? geo.stage.fraction : book.height < geo.shortFooter ? geo.stage.heroShort : geo.stage.heroFraction));
  // The middle of the canvas always shows; its outer edges may be cropped so the picture can be large.
  const widest = art.width / geo.canvas.safe;
  const k = art.height ? Math.min(widest, art.height / geo.canvas.height, geo.canvas.maxScale) : Math.min(1, widest);
  const unit = useMemo(() => ({ k, headroom: Math.max(0, art.height / k - geo.canvas.height) }), [k, art.height]);
  const sky = useSky(def, p);
  const drift = useAnimatedStyle(() => ({ transform: [{ translateY: scroll ? Math.max(0, scroll.value) * 0.35 : 0 }] }));
  const Art = def.Art;
  return (
    <Reanimated.View style={[s.stage, { minHeight: min, maxHeight: hero ? undefined : Math.max(min, geo.stage.grow) }, sky]} testID={`why-stage-${sceneKey}`}>
      <Reanimated.View style={[s.stageInner, drift]}>
        <View style={{ height: top }} />
        {caption ? (
          <View style={[s.captionRow, book.small && s.captionSmall]}>
            <T role="caption" style={s.flex}>{caption}</T>
            {onWhy ? <WhyButton label={whyLabel ?? 'Why?'} onPress={onWhy} testID="why-open" /> : null}
          </View>
        ) : null}
        {children}
        <View style={s.artBox} onLayout={(event) => { const { width, height } = event.nativeEvent.layout; setArt({ width, height }); }}>
          <View key={sceneKey} pointerEvents="box-none" style={[s.canvas, { width: geo.canvas.width * k, height: geo.canvas.height * k }]}
            accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Unit.Provider value={unit}><Art p={p} answers={answers} reduce={book.reduce} /></Unit.Provider>
          </View>
          {def.Controls ? (
            <View pointerEvents="box-none" style={[s.canvas, s.controls, { width: geo.canvas.width * k, height: geo.canvas.height * k }]}>
              <Unit.Provider value={unit}><def.Controls p={p} answers={answers} reduce={book.reduce} update={update} /></Unit.Provider>
            </View>
          ) : null}
        </View>
      </Reanimated.View>
      <PaperEdge color={book.easy ? paint.white : def.mood.sheet} />
      {def.tab ? <PullTab def={def.tab} p={p} /> : null}
    </Reanimated.View>
  );
}

function useSky(def: SceneDef, p: SharedValue<number>) {
  const { reduce } = useBook();
  const from = useSharedValue(def.mood.sky);
  const to = useSharedValue(def.mood.sky);
  const mix = useSharedValue(1);
  useEffect(() => {
    if (to.value === def.mood.sky) return;
    from.value = to.value;
    to.value = def.mood.sky;
    mix.value = 0;
    mix.value = withTiming(1, { duration: reduce ? 0 : move.sky });
  }, [def.mood.sky, reduce, from, to, mix]);
  const late = def.skyAt1;
  return useAnimatedStyle(() => {
    const now = interpolateColor(mix.value, [0, 1], [from.value, to.value]);
    return { backgroundColor: late ? interpolateColor(p.value, [0, 1], [now, late]) : now };
  });
}

/** The torn lower edge of the picture: a soft hill, never a straight line across the page. */
function PaperEdge({ color }: { color: string }) {
  const { width } = useBook();
  return (
    <View pointerEvents="none" style={s.edge}>
      <Svg width={width} height={geo.edge} viewBox="0 0 390 30" preserveAspectRatio="none">
        <Path d="M0 13 C44 4 82 3 128 9 S216 22 262 15 S346 1 390 9 V31 H0Z" fill={paint.shadowSoft} transform="translate(0 -4)" />
        <Path d="M0 13 C44 4 82 3 128 9 S216 22 262 15 S346 1 390 9 V31 H0Z" fill={color} />
      </Svg>
    </View>
  );
}

/* ---------------- the pull-tab ---------------- */

/** Drag it, tap it, or use arrow keys: the tab is wired straight to the picture's mechanism. */
export function PullTab({ def, p }: { def: { label: string; from: string; to: string }; p: SharedValue<number> }) {
  const { reduce, small } = useBook();
  const travel = small ? geo.tab.smallTravel : geo.tab.travel;
  const width = small ? geo.tab.smallWidth : geo.tab.width;
  const start = useRef(0);
  const moved = useRef(false);
  const [end, setEnd] = useState(1);
  const settle = (to: number) => {
    setEnd(to);
    p.value = reduce ? withTiming(to, { duration: 0 }) : withTiming(to, { duration: move.demo * 0.6, easing: Easing.inOut(Easing.cubic) });
  };
  const flip = () => { haptic('light'); settle(p.value > 0.5 ? 0 : 1); };
  const nudge = (by: number) => { const to = Math.min(1, Math.max(0, p.value + by)); setEnd(to); p.value = withTiming(to, { duration: move.quick }); };
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 4 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderGrant: () => { start.current = p.value; moved.current = true; },
    onPanResponderMove: (_, g) => { p.value = Math.min(1, Math.max(0, start.current + g.dx / travel)); },
    onPanResponderRelease: () => { setEnd(p.value); setTimeout(() => { moved.current = false; }, 0); },
    onPanResponderTerminate: () => { moved.current = false; },
    onPanResponderTerminationRequest: () => false,
  }), [p, travel]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: p.value * travel }] }));
  const web = Platform.OS === 'web' ? { onKeyDown: (event: { key: string; preventDefault(): void }) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') { event.preventDefault(); nudge(0.25); }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') { event.preventDefault(); nudge(-0.25); }
  } } : null;
  return (
    <View style={[s.tabTrack, { width: width + travel }]} pointerEvents="box-none">
      <View pointerEvents="none" style={s.tabSlot} />
      <Reanimated.View style={slide} {...pan.panHandlers}>
        <Pressable testID="why-pull" accessibilityRole="adjustable" accessibilityLabel={def.label} accessibilityHint="Moves the picture"
          accessibilityValue={{ min: 0, max: 100, now: Math.round(end * 100), text: end > 0.5 ? def.to : def.from }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }, { name: 'activate' }]}
          onAccessibilityAction={(event) => { if (event.nativeEvent.actionName === 'activate') flip(); else nudge(event.nativeEvent.actionName === 'increment' ? 0.25 : -0.25); }}
          onPress={() => { if (!moved.current) flip(); }} {...web} style={({ pressed }) => [s.tab, { width }, pressed && s.tabPressed]}>
          {small ? null : <Svg width={16} height={22} viewBox="0 0 16 22"><Path d="M3 3v16M8 3v16M13 3v16" stroke={paint.rust} strokeWidth={2} strokeLinecap="round" /></Svg>}
          <Text style={s.tabText} maxFontSizeMultiplier={1.2}>Pull</Text>
        </Pressable>
      </Reanimated.View>
    </View>
  );
}

/** Plays the mechanism once when a picture arrives, then leaves it at rest. */
export function useMechanism(sceneKey: string, def: SceneDef): SharedValue<number> {
  const { reduce } = useBook();
  const rest = def.tab ? def.rest ?? 1 : 0;
  const p = useSharedValue(reduce ? rest : 0);
  useEffect(() => {
    if (reduce || !def.tab) { p.value = rest; return; }
    p.value = 0;
    p.value = withDelay(move.demoDelay, withTiming(rest, { duration: move.demo, easing: Easing.inOut(Easing.cubic) }));
  }, [sceneKey, reduce, rest, def.tab, p]);
  return p;
}

/* ---------------- controls ---------------- */

/** The small filled question mark that opens a short explanation. */
export function WhyButton({ label, onPress, testID, light }: { label: string; onPress: () => void; testID?: string; light?: boolean }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint="Opens a short explanation" onPress={onPress} hitSlop={sp.s8}
      style={({ pressed }) => [s.why, light && s.whyLight, pressed && s.whyPressed]}>
      <Text allowFontScaling={false} style={[s.whyMark, light && s.whyMarkLight]}>?</Text>
    </Pressable>
  );
}

/** A thick card button that presses down into the page. */
export function PaperButton({ label, onPress, testID, kind = 'main', disabled, hint, icon }: {
  label: string; onPress: () => void; testID?: string; kind?: 'main' | 'plain' | 'quiet'; disabled?: boolean; hint?: string; icon?: ReactNode;
}) {
  const book = useBook();
  const down = useSharedValue(0);
  const press = useAnimatedStyle(() => ({ transform: [{ translateY: down.value * (geo.button.lift - 1) }] }));
  if (kind === 'quiet') {
    return (
      <Pressable testID={testID} accessibilityRole="button" accessibilityHint={hint} onPress={onPress} style={({ pressed }) => [s.quiet, pressed && s.dim]}>
        <T role="strong" align="center" style={s.underline}>{label}</T>
      </Pressable>
    );
  }
  const main = kind === 'main';
  const face0 = disabled ? paint.disabled : main ? paint.action : paint.white;
  const side = disabled ? paint.disabledSide : main ? paint.actionDeep : paint.ink;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityHint={hint} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      onPressIn={() => { down.value = withTiming(1, { duration: move.press }); }} onPressOut={() => { down.value = withSpring(0, move.ear); }}
      style={s.button}>
      <View style={[s.buttonSide, { backgroundColor: side }]} />
      <Reanimated.View style={[s.buttonFace, { backgroundColor: face0, borderColor: main || disabled ? paint.clear : book.ink, borderWidth: main || disabled ? 0 : geo.stroke }, press]}>
        {icon}
        <T role="title" align="center" tone={main && !disabled ? 'onAction' : disabled ? 'soft' : 'ink'} style={s.shrink}>{label}</T>
      </Reanimated.View>
    </Pressable>
  );
}

/**
 * An answer: a hand-cut card. Choosing it turns down the corner, like marking a page.
 * `tilt` gives neighbouring cards slightly different corners.
 */
export function AnswerCard({ title, label = title, detail, art, on, multi, onPress, testID, index = 0, layout = 'row', style }: {
  title: string; /** Spoken name, when the art carries part of the words. */ label?: string; detail?: string; art?: ReactNode; on: boolean; multi?: boolean; onPress: () => void; testID?: string; index?: number;
  layout?: 'row' | 'tile'; style?: StyleProp<ViewStyle>;
}) {
  const book = useBook();
  const tile = layout === 'tile';
  return (
    <Pressable testID={testID} accessibilityRole={multi ? 'checkbox' : 'radio'} accessibilityState={{ checked: on }}
      accessibilityLabel={detail ? `${label}. ${detail}` : label} onPress={() => { haptic('selection'); onPress(); }}
      style={({ pressed }) => [s.card, cuts[index % cuts.length], tile ? s.cardTile : s.cardRow, {
        borderColor: on ? book.ink : book.easy ? book.ink : paint.clear, borderWidth: on ? geo.strokeOn : geo.stroke,
        backgroundColor: paint.white, transform: [{ scale: pressed ? 0.98 : 1 }],
      }, style]}>
      {art}
      <View style={[tile ? s.tileText : s.flex]}>
        <T role={tile && book.small ? 'label' : 'strong'} align={tile ? 'center' : undefined}>{title}</T>
        {detail ? <T role="small" tone="soft" align={tile ? 'center' : undefined}>{detail}</T> : null}
      </View>
      <Ear on={on} size={tile && book.small ? geo.card.earSmall : geo.card.ear} />
    </Pressable>
  );
}

/** The turned-down corner with its tick. */
export function Ear({ on, size = geo.card.ear }: { on: boolean; size?: number }) {
  const { reduce } = useBook();
  const sheet = useContext(SheetColor);
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => { v.value = reduce ? (on ? 1 : 0) : on ? withSpring(1, move.ear) : withTiming(0, { duration: move.quick }); }, [on, reduce, v]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: Math.max(0.001, v.value) }] }));
  return (
    <Reanimated.View pointerEvents="none" style={[s.ear, style]}>
      <Svg width={size} height={size} viewBox="0 0 38 38" style={s.visible}>
        <Path d="M0 -2H40V38Z" fill={sheet} />
        <Path d="M0 0L38 38H12Q0 38 0 26Z" fill={paint.shadow} transform="translate(-2 2)" />
        <Path d="M0 0L38 38H12Q0 38 0 26Z" fill={paint.action} />
        <Path d="M7 24.5l5 5 8-9" fill="none" stroke={paint.white} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Reanimated.View>
  );
}

/** A small word on paper that can be on or off. */
export function Chip({ label, on, onPress, testID, multi = true, index = 0, art }: { label: string; on: boolean; onPress: () => void; testID?: string; multi?: boolean; index?: number; art?: ReactNode }) {
  const book = useBook();
  return (
    <Pressable testID={testID} accessibilityRole={multi ? 'checkbox' : 'radio'} accessibilityState={{ checked: on }} accessibilityLabel={label}
      onPress={() => { haptic('selection'); onPress(); }}
      style={({ pressed }) => [s.chip, cuts[index % cuts.length], {
        backgroundColor: on ? book.ink : paint.white, borderColor: on || book.easy ? book.ink : paint.clear, transform: [{ scale: pressed ? 0.96 : 1 }],
      }]}>
      {art}
      <T role="strong" tone={on ? 'onAction' : 'ink'}>{label}</T>
    </Pressable>
  );
}

/** Progress as binding thread: one stitch per question, sewn as you go. */
export function Stitches({ total, done, label }: { total: number; done: number; label: string }) {
  const book = useBook();
  return (
    <View style={s.stitches} accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: total, now: done }}>
      <View style={s.stitchRow}>{Array.from({ length: total }, (_, i) => <Stitch key={i} on={i < done} />)}</View>
      {book.large ? null : <Text maxFontSizeMultiplier={1.3} style={[s.stitchText, { color: book.ink }]}>{label}</Text>}
    </View>
  );
}
function Stitch({ on }: { on: boolean }) {
  const { reduce, ink } = useBook();
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => { v.value = reduce ? (on ? 1 : 0) : withTiming(on ? 1 : 0, { duration: move.sky }); }, [on, reduce, v]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleX: v.value }] }));
  return (
    <View style={[s.stitch, { backgroundColor: paint.inkFaint }]}>
      <Reanimated.View style={[s.stitchFill, { backgroundColor: ink }, style]} />
    </View>
  );
}

/** Page content slides in from the side people are heading towards. It never fades, so it can be read at once. */
export function PageSlide({ pageKey, direction, children }: { pageKey: string; direction: 1 | -1; children: ReactNode }) {
  const { reduce } = useBook();
  const v = useSharedValue(0);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (reduce) { v.value = 0; return; }
    v.value = direction;
    v.value = withSpring(0, move.slide);
  }, [pageKey, direction, reduce, v]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: v.value * move.slideFrom }] }));
  return <Reanimated.View style={[s.page, style]}>{children}</Reanimated.View>;
}

/** Eases a boolean or number into a shared value with the pop spring; instant under reduced motion. */
export function useSpringTo(target: number): SharedValue<number> {
  const { reduce } = useBook();
  const v = useSharedValue(target);
  useEffect(() => { v.value = reduce ? target : withSpring(target, move.pop); }, [target, reduce, v]);
  return useDerivedValue(() => v.value);
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  center: { textAlign: 'center' },
  visible: { overflow: 'visible' },
  fillAbs: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  underline: { textDecorationLine: 'underline' },
  dim: { opacity: geo.dim },
  cut: { position: 'absolute' },
  stage: { width: '100%', overflow: 'hidden', flexGrow: 1 },
  stageInner: { flex: 1, width: '100%', maxWidth: geo.maxWidth, alignSelf: 'center' },
  captionRow: { flexDirection: 'row', alignItems: 'flex-start', gap: sp.s8, paddingHorizontal: geo.gutter },
  captionSmall: { paddingHorizontal: geo.gutterSmall },
  artBox: { flex: 1, minHeight: geo.artMin, alignItems: 'center', justifyContent: 'flex-end', marginBottom: sp.s8 },
  canvas: { position: 'absolute', bottom: 0, overflow: 'visible' },
  controls: { zIndex: 1 },
  edge: { position: 'absolute', left: 0, right: 0, bottom: geo.bleed, height: geo.edge },
  tabTrack: { position: 'absolute', right: sp.s16, bottom: 0, height: geo.tab.height + sp.s4, justifyContent: 'center' },
  tabSlot: { position: 'absolute', left: sp.s8, right: sp.s8, bottom: sp.s6, height: sp.s4, borderRadius: sp.s4, backgroundColor: paint.inkSlot },
  tab: {
    height: geo.tab.height, userSelect: 'none', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp.s6, backgroundColor: paint.cream,
    borderTopLeftRadius: sp.s8, borderBottomLeftRadius: sp.s8, borderTopRightRadius: sp.s24, borderBottomRightRadius: sp.s24, borderWidth: geo.hair, borderColor: paint.inkSlot, boxShadow: '0 4px 10px #193d3829',
  },
  tabPressed: { backgroundColor: paint.soft },
  tabText: { ...type.label, color: paint.ink, userSelect: 'none' },
  why: { width: geo.why, height: geo.why, borderRadius: geo.why / 2, backgroundColor: paint.ink, alignItems: 'center', justifyContent: 'center' },
  whyLight: { backgroundColor: paint.white },
  whyPressed: { backgroundColor: paint.rustDeep },
  whyMark: { ...type.caption, color: paint.white },
  whyMarkLight: { color: paint.ink },
  button: { minHeight: geo.button.height + geo.button.lift, width: '100%' },
  buttonSide: { position: 'absolute', left: 0, right: 0, top: geo.button.lift, bottom: 0, borderRadius: geo.button.radius },
  buttonFace: {
    minHeight: geo.button.height, borderRadius: geo.button.radius, flexDirection: 'row', gap: sp.s10, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: sp.s20, paddingVertical: sp.s10, marginBottom: geo.button.lift,
  },
  quiet: { minHeight: geo.tap, alignItems: 'center', justifyContent: 'center', paddingHorizontal: sp.s16 },
  card: { boxShadow: '0 1px 2px #193d3824' },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: sp.s8, minHeight: geo.card.minHeight, paddingLeft: sp.s10, paddingRight: sp.s10, paddingVertical: sp.s8 },
  cardTile: { flexGrow: 1, flexShrink: 1, flexBasis: 0, alignItems: 'center', justifyContent: 'center', gap: sp.s4, minHeight: geo.gridCard.minHeight, paddingHorizontal: sp.s2, paddingVertical: sp.s8 },
  tileText: { alignSelf: 'stretch' },
  ear: { position: 'absolute', top: -geo.strokeOn, right: -geo.strokeOn, transformOrigin: 'top right' },
  chip: { minHeight: geo.tap, flexDirection: 'row', alignItems: 'center', gap: sp.s6, paddingHorizontal: sp.s16, paddingVertical: sp.s8, borderWidth: geo.stroke, boxShadow: '0 1px 2px #193d3824' },
  stitches: { flex: 1, alignItems: 'center', gap: sp.s4 },
  stitchRow: { flexDirection: 'row', gap: sp.s6 },
  stitch: { width: geo.stitch.width, height: geo.stitch.height, borderRadius: geo.stitch.height / 2, overflow: 'hidden' },
  stitchFill: { width: '100%', height: '100%', borderRadius: geo.stitch.height / 2, transformOrigin: 'left' },
  stitchText: { ...type.label },
  page: { width: '100%', maxWidth: geo.maxWidth, alignSelf: 'center' },
});
