// The friendly pieces of Open Mat 3D: buttons with a lip that sink when pressed, uneven pebbles instead of boxes, a hill
// instead of a card edge, and small figures that stand a little taller than the spot they stand on.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import figureHeader from '../../../assets/figure/figure.json';
import { springConfig } from '../../features/shared/motion';
import type { ScreenId } from '../../types';
import { Icon } from '../a/art';
import type { IconName } from '../a/assets/generatedicons';
import { TABS } from '../a/frame';
import { Txt as PlainTxt, type TxtProps } from '../a/primitives';
import { t, tabular, TextScaleOverride, useTextScale } from '../a/theme';
import { smallArt } from './body/stillAssets';
import { moveInfo, type MoveId } from './moves';
import { k, skin, worldPalette, type WorldId } from './tokens';

/** From this text size up, things that sit side by side go under each other. */
const ROOMY = 1.35;
export const useRoomy = () => useTextScale().fontScale > ROOMY;

/** Text that follows the reader's size, up to `maxFontSizeMultiplier` where it sits inside a shape, in the gallery's sizes as well as the phone's. */
export function Txt({ maxFontSizeMultiplier: most, ...props }: TxtProps) {
  const { fontScale } = useTextScale();
  return typeof most === 'number' && fontScale > most ? <TextScaleOverride fontScale={most}><PlainTxt {...props} /></TextScaleOverride> : <PlainTxt {...props} maxFontSizeMultiplier={most ?? undefined} />;
}

/* ---------------- coming to life ---------------- */

/** True when the person has asked for less motion. Everything below then fades instead of moving. */
export const CalmContext = createContext(false);
export const useCalm = () => useContext(CalmContext);
/** A hop with a little overshoot, for small things only. */
const HOP = { stiffness: 320, damping: 15, mass: 0.8 };
const SETTLE = { stiffness: 210, damping: 20, mass: 0.9 };

/** True once the element has been scrolled into view, and from then on. Without a way to tell (native, tests) it is true at once. */
export function useSeen(): [(node: View | null) => void, boolean] {
  const watches = typeof IntersectionObserver !== 'undefined', [seen, setSeen] = useState(!watches), eye = useRef<IntersectionObserver | null>(null);
  const ref = useCallback((node: View | null) => {
    eye.current?.disconnect(); eye.current = null; if (!node || !watches) return;
    eye.current = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { setSeen(true); eye.current?.disconnect(); } }, { threshold: 0.1 });
    eye.current.observe(node as unknown as Element);
  }, [watches]);
  return [ref, seen];
}
/** Moves into place when it is scrolled to: it rises, or hops when it is small. `order` lets neighbours follow each other. It can be pressed from the start. */
export function Rise({ children, order = 0, hop, style, testID }: { children: ReactNode; order?: number; hop?: boolean; style?: StyleProp<ViewStyle>; testID?: string }) {
  const calm = useCalm(), [ref, seen] = useSeen(), show = useSharedValue(0), move = useSharedValue(0);
  useEffect(() => {
    if (!seen) return; const wait = calm ? 0 : order * k.stagger;
    show.value = withDelay(wait, withTiming(1, { duration: calm ? t.motion.reduced : t.motion.confirm })); move.value = calm ? 1 : withDelay(wait, withSpring(1, hop ? HOP : SETTLE));
  }, [seen, calm, hop, order, show, move]);
  const animated = useAnimatedStyle(() => ({ opacity: show.value, transform: calm ? [] : hop ? [{ scale: k.small + (1 - k.small) * move.value }] : [{ translateY: k.rise * (1 - move.value) }] }));
  return <View ref={ref} testID={testID} style={style}><Reanimated.View style={animated}>{children}</Reanimated.View></View>;
}
/** A number that counts up once when it is seen. A screen reader hears only the result. */
export function CountUp({ to, format = String, ms = 900, ...text }: { to: number; format?: (n: number) => string; ms?: number } & Omit<TxtProps, 'children'>) {
  const calm = useCalm(), [ref, seen] = useSeen(), [n, setN] = useState(seen || calm ? to : 0);
  useEffect(() => {
    if (!seen || calm || typeof requestAnimationFrame === 'undefined' || typeof IntersectionObserver === 'undefined') { if (seen) setN(to); return undefined; }
    let frame = 0; const from = performance.now(), step = (now: number) => { const x = Math.min(1, (now - from) / ms); setN(Math.round(to * (1 - (1 - x) ** 3))); if (x < 1) frame = requestAnimationFrame(step); };
    frame = requestAnimationFrame(step); return () => cancelAnimationFrame(frame);
  }, [seen, calm, to, ms]);
  return <View ref={ref} accessible accessibilityLabel={format(to)}><Txt {...text} style={[tabular, text.style]}>{format(n)}</Txt></View>;
}

/* ---------------- shapes ---------------- */

/** Hand-drawn pebbles in a 100 × 100 box. No two neighbours use the same one. */
const PEBBLES = [
  'M52 3C74 2 95 17 97 43C99 71 83 96 53 97C25 98 4 82 3 53C2 25 25 4 52 3Z',
  'M46 4C71 0 93 14 96 40C99 65 88 90 62 96C35 101 8 88 4 60C0 33 18 8 46 4Z',
  'M58 4C83 7 98 28 96 54C94 79 77 97 50 96C22 95 2 77 4 48C6 21 30 1 58 4Z',
  'M44 5C66 -1 92 9 96 36C100 62 91 92 64 96C38 100 12 95 5 68C-2 41 17 12 44 5Z',
] as const;
export function Pebble({ size, color, seed = 0, ring, style, children }: { size: number; color: string; seed?: number; ring?: string; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  return (
    <View style={[{ width: size, height: size }, s.centre, style]}>
      <Svg width={size} height={size} viewBox="-3 -3 106 106" style={StyleSheet.absoluteFill}>
        <Path d={PEBBLES[seed % PEBBLES.length]} fill={color} stroke={ring} strokeWidth={ring ? k.stroke * 100 / size : undefined} />
      </Svg>
      {children ? <View style={s.centre}>{children}</View> : null}
    </View>
  );
}
/** The page rises into the stage as a soft hill rather than a card edge. */
export function Hill({ color = skin.panel, style }: { color?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View pointerEvents="none" style={[s.hill, style]}>
      <Svg width="100%" height={k.hill + k.hillLip} viewBox="0 0 400 32" preserveAspectRatio="none"><Path d="M0 22C70 2 130 0 206 6C286 12 340 24 400 14V32H0Z" fill={color} /></Svg>
    </View>
  );
}

/* ---------------- buttons ---------------- */

type Tone = 'action' | 'sun' | 'quiet';
const TONE: Record<Tone, { face: string; lip: string; ink: string }> = {
  action: { face: skin.action, lip: skin.actionLip, ink: skin.onAction }, sun: { face: skin.sun, lip: skin.sunLip, ink: skin.sunInk }, quiet: { face: skin.quiet, lip: skin.quietLip, ink: skin.ink },
};
/** A button you can feel: its face sinks into its lip while your finger is down. */
export function Push({ label, onPress, tone = 'action', icon, small, disabled, testID, style }: { label: string; onPress?: () => void; tone?: Tone; icon?: IconName; small?: boolean; disabled?: boolean; testID?: string; style?: StyleProp<ViewStyle> }) {
  const c = TONE[tone];
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={[small ? s.pushSmallHost : null, style]}>
      {({ pressed }) => (
        <View style={[s.lip, { backgroundColor: c.lip }, disabled && s.faded]}>
          <View style={[s.face, small && s.faceSmall, { backgroundColor: c.face }, pressed && s.sunk]}>
            {icon ? <Icon name={icon} size={k.iconSmall} color={c.ink} /> : null}
            <Txt role={small ? 'bodyStrong' : 'button'} style={[s.pushLabel, { color: c.ink }]}>{label}</Txt>
          </View>
        </View>
      )}
    </Pressable>
  );
}
/** A quiet text button. */
export function Link({ label, onPress, testID, icon, style, expanded }: { label: string; onPress?: () => void; testID?: string; icon?: IconName; style?: StyleProp<ViewStyle>; expanded?: boolean }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ expanded }} onPress={onPress} style={({ pressed }) => [s.link, pressed && s.faded, style]}>
      <Txt role="bodyStrong" style={s.linkText}>{label}</Txt>
      {icon ? <Icon name={icon} size={k.iconSmall} color={skin.action} /> : null}
    </Pressable>
  );
}
/** Rounded, to go with Open Mat's own icons, which have none of these. */
const GLYPH = {
  play: 'M5 3.200C5 2.200 6 1.600 6.900 2.100L15.200 7.700C16.100 8.300 16.100 9.700 15.200 10.300L6.900 15.900C6 16.400 5 15.800 5 14.800Z',
  pause: 'M5.200 2.500H6.200C7 2.500 7.700 3.200 7.700 4V14C7.700 14.800 7 15.500 6.200 15.500H5.200C4.400 15.500 3.700 14.800 3.700 14V4C3.700 3.200 4.400 2.500 5.200 2.500ZM11.800 2.500H12.800C13.600 2.500 14.300 3.200 14.300 4V14C14.300 14.800 13.600 15.500 12.800 15.500H11.800C11 15.500 10.300 14.800 10.300 14V4C10.300 3.200 11 2.500 11.800 2.500Z',
  turn: 'M9 3.200C5 3.200 1.800 5.400 1.800 8.400C1.800 11 4.300 13.100 7.600 13.500L7.600 15.300C7.600 16 8.400 16.300 8.900 15.900L12.300 13.100C12.700 12.800 12.700 12.200 12.300 11.900L8.900 9.100C8.400 8.700 7.600 9 7.600 9.700V11.300C5.500 10.900 4 9.700 4 8.400C4 6.700 6.300 5.400 9 5.400C11.700 5.400 14 6.700 14 8.400C14 8.900 13.800 9.400 13.400 9.800C13 10.300 13.100 11 13.600 11.300C14.100 11.700 14.700 11.600 15.100 11.200C15.800 10.400 16.200 9.400 16.200 8.400C16.200 5.400 13 3.200 9 3.200Z',
} as const;
export const Glyph = ({ name }: { name: keyof typeof GLYPH }) => <Svg width={k.iconSmall} height={k.iconSmall} viewBox="0 0 18 18"><Path fill={skin.ink} d={GLYPH[name]} /></Svg>;
/** A round button that floats on the stage. */
export function RoundButton({ icon, glyph, label, onPress, testID, tone = 'glass', disabled, style }: { disabled?: boolean; icon?: IconName; glyph?: keyof typeof GLYPH; label: string; onPress: () => void; testID?: string; tone?: 'glass' | 'quiet'; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [s.round, tone === 'quiet' && s.roundQuiet, disabled && s.faded, pressed && s.pressed, style]}>
      {glyph ? <Glyph name={glyph} />
        : icon ? <Icon name={icon} size={k.iconSmall} color={skin.ink} /> : null}
    </Pressable>
  );
}
/** One of a few choices, as a soft pill. */
export function Pill({ label, selected, onPress, testID, role = 'radio' }: { role?: 'radio' | 'button'; label: string; selected: boolean; onPress: () => void; testID?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole={role} accessibilityState={role === 'radio' ? { checked: selected } : undefined} onPress={onPress} style={({ pressed }) => [s.pill, selected && s.pillOn, pressed && s.pressed]}>
      <Txt role="bodyStrong" style={selected ? s.onInk : null}>{label}</Txt>
    </Pressable>
  );
}

/* ---------------- figures in lists ---------------- */

/** A small 3D figure on a pebble of its movement's colour. Its head and bar reach past the edge on purpose. */
export function Figurine({ move, size = k.thumb, art = k.thumbArt, seed = 0, selected }: { move: MoveId; size?: number; art?: number; seed?: number; selected?: boolean }) {
  const world = worldPalette[moveInfo(move).world];
  return (
    <View style={[s.figurine, { width: art, height: art }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Pebble size={size} color={world.sky[1]} seed={seed} ring={selected ? skin.ink : undefined} style={s.spot} />
      <Image source={smallArt[move]} style={s.fill} resizeMode="contain" />
    </View>
  );
}
/** A movement in a list: figure, name and the shorthand. */
export function MoveRow({ move, name, detail, spokenDetail, seed, done, small, onPress, testID }: { /** One line, for a whole workout at a glance. */ small?: boolean; move: MoveId; name: string; detail: string; spokenDetail?: string; seed: number; done?: string; onPress: () => void; testID?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`${name}, ${spokenDetail ?? detail}${done ? `, ${done}` : ''}. Show how`} onPress={onPress} style={({ pressed }) => [s.moveRow, small && s.moveRowSmall, pressed && s.pressed]}>
      <Figurine move={move} seed={seed} size={small ? k.rowSpot : undefined} art={small ? k.rowArt : undefined} />
      <View style={[s.moveText, small && s.oneLine]}>
        <Txt role="bodyStrong">{name}</Txt>
        <Txt role="meta" style={[tabular, s.soft]}>{detail}</Txt>
        {done ? <Txt role="caption" style={s.done}>{done}</Txt> : null}
      </View>
      <Icon name="chevron-right" size={k.iconSmall} color={skin.soft} />
    </Pressable>
  );
}

/* ---------------- logging ---------------- */

/**
 * The way through a workout: one big mark for each movement, its sets as small steps to the next, and a star at the end.
 * A mark fills and pops once when its movement is done.
 */
export function Trail({ moves, at, set, done, resting, complete }: { moves: readonly { id: MoveId; name: string; sets: number }[]; at: number; set: number; done: (move: number, set: number) => boolean; resting?: boolean; complete: boolean }) {
  const total = moves.reduce((n, m) => n + m.sets, 0), logged = moves.reduce((n, m, i) => n + Array.from({ length: m.sets }, (_, x) => done(i, x + 1)).filter(Boolean).length, 0);
  return (
    <View testID="d-trail" accessible accessibilityRole="progressbar" accessibilityLabel={complete ? `All ${total} sets logged` : `Movement ${at + 1} of ${moves.length}: ${moves[at].name}, set ${set} of ${moves[at].sets}. ${logged} of ${total} sets logged`} accessibilityValue={{ min: 0, max: total, now: logged }} style={s.trail}>
      {moves.map((m, i) => {
        const all = done(i, m.sets), now = i === at && !complete;
        return (
          <View key={m.id} style={[s.leg, { flexGrow: m.sets + k.legBase }]}>
            <Pop on={all}><Pebble size={now ? k.markNow : k.mark} seed={i} color={all ? skin.sun : now ? skin.ink : skin.glass}>
              {all ? <Icon name="check" size={k.iconSmall} color={skin.sunInk} /> : <Txt role="bodyStrong" maxFontSizeMultiplier={1} style={[tabular, s.fixedText, now ? s.onInk : null]}>{String(i + 1)}</Txt>}
            </Pebble></Pop>
            <View style={s.steps}>{Array.from({ length: m.sets }, (_, x) => <Pop key={x} on={done(i, x + 1)}><View style={[s.stepDot, done(i, x + 1) ? s.stepDone : now && x + 1 === set && !resting ? s.stepNow : null]} /></Pop>)}</View>
          </View>
        );
      })}
      <Pop on={complete}><Pebble size={k.mark} seed={3} color={complete ? skin.sun : skin.glass}><Star size={k.iconSmall} color={complete ? skin.sunInk : skin.soft} /></Pebble></Pop>
    </View>
  );
}
export const Star = ({ size, color }: { size: number; color: string }) => <Svg width={size} height={size} viewBox="0 0 20 20"><Path fill={color} d="M8.900 2.100C9.300 1.200 10.700 1.200 11.100 2.100L12.900 6.200L17.300 6.700C18.300 6.800 18.700 8 18 8.700L14.700 11.700L15.600 16.100C15.800 17.100 14.800 17.800 13.900 17.300L10 15.100L6.100 17.300C5.200 17.800 4.200 17.100 4.400 16.100L5.300 11.700L2 8.700C1.300 8 1.700 6.800 2.700 6.700L7.100 6.200Z" /></Svg>;
/** Hops once each time `on` turns true. */
function Pop({ on, children }: { on: boolean; children: ReactNode }) {
  const calm = useCalm(), size = useSharedValue(1), was = useRef(on);
  useEffect(() => { if (on && !was.current && !calm) { size.value = k.small; size.value = withSpring(1, HOP); } was.current = on; }, [on, calm, size]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }));
  return <Reanimated.View style={style}>{children}</Reanimated.View>;
}

/** The sets of one movement in a saved workout, side by side: a figure, its name and weight, and a pebble with the reps of each set. */
export function SetsLine({ move, name, kg, reps, seed }: { move: MoveId; name: string; kg: string; reps: readonly number[]; seed: number }) {
  return (
    <View accessible accessibilityLabel={`${name}, ${kg}. Reps: ${reps.join(', ')}`} style={s.setsLine}>
      <Figurine move={move} seed={seed} />
      <View style={s.moveText}>
        <View style={s.setsHead}><Txt role="bodyStrong" style={s.shrink}>{name}</Txt><Txt role="meta" style={[tabular, s.soft]}>{kg}</Txt></View>
        <RepChips reps={reps} world={worldOf(move)} />
      </View>
    </View>
  );
}
export function RepChips({ reps, world }: { reps: readonly number[]; world: WorldId }) {
  return <View style={s.chips}>{reps.map((n, i) => <Rise key={i} order={i} hop><Pebble size={k.chip} seed={i} color={worldPalette[world].sky[1]}><Txt role="bodyStrong" maxFontSizeMultiplier={1} style={[tabular, s.fixedText]}>{String(n)}</Txt></Pebble></Rise>)}</View>;
}
/** A whole workout as one line of dots: a dot for each set, coloured by movement. */
export function DotLine({ entries }: { entries: readonly { move: MoveId; sets: number }[] }) {
  return <View style={s.dotLine}>{entries.map((e) => <View key={e.move} style={s.dotGroup}>{Array.from({ length: e.sets }, (_, i) => <View key={i} style={[s.histDot, { backgroundColor: worldPalette[worldOf(e.move)].mat }]} />)}</View>)}</View>;
}
/** A number between two big round buttons. */
export function Stepper({ value, unit, name, onStep, testID }: { value: number; unit: string; name: string; onStep: (direction: -1 | 1) => void; testID: string }) {
  return (
    <View testID={testID} style={s.stepper} accessibilityLabel={`${name}, ${value}`}>
      <StepButton icon="minus" label={`Less: ${name}`} onPress={() => onStep(-1)} testID={`${testID}-less`} />
      <View style={s.stepValue} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${value} ${unit}`}>
        <Txt role="value" maxFontSizeMultiplier={1.3} numberOfLines={1} style={[tabular, s.stepNumber]}>{String(value)}</Txt>
        <Txt role="caption" style={s.soft}>{unit}</Txt>
      </View>
      <StepButton icon="plus" label={`More: ${name}`} onPress={() => onStep(1)} testID={`${testID}-more`} />
    </View>
  );
}
const StepButton = ({ icon, label, onPress, testID }: { icon: 'minus' | 'plus'; label: string; onPress: () => void; testID: string }) => (
  <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.stepButton, pressed && s.pressed]}><Icon name={icon} size={k.icon} color={skin.ink} /></Pressable>
);

/* ---------------- tab bar ---------------- */

export function Tabs({ current, bottom, onSelect }: { current: ScreenId; bottom: number; onSelect: (id: ScreenId) => void }) {
  return (
    <View testID="d-tabs" accessibilityRole="tablist" style={[s.tabs, { paddingBottom: bottom }]}>
      {TABS.map((tab, i) => <TabButton key={tab.id} seed={i} label={tab.label} icon={tab.icon} selected={tab.id === current} onPress={() => onSelect(tab.id)} testID={`d-tab-${tab.id}`} />)}
    </View>
  );
}
function TabButton({ label, icon, selected, onPress, seed, testID }: { label: string; icon: IconName; selected: boolean; onPress: () => void; seed: number; testID: string }) {
  const on = useSharedValue(selected ? 1 : 0);
  useEffect(() => { on.value = selected ? withSpring(1, springConfig('lively', false)) : withTiming(0, { duration: t.motion.press }); }, [selected, on]);
  const blob = useAnimatedStyle(() => ({ opacity: Math.min(1, on.value * 2), transform: [{ scaleX: 0.6 + 0.4 * on.value }, { scaleY: 0.7 + 0.3 * on.value }] }));
  return (
    <Pressable testID={testID} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected }} onPress={onPress} style={({ pressed }) => [s.tab, pressed && s.pressed]}>
      <View style={s.tabIcon}>
        <Reanimated.View style={[StyleSheet.absoluteFill, blob]}><Svg width="100%" height="100%" viewBox="-3 -3 106 106" preserveAspectRatio="none"><Path d={PEBBLES[seed % PEBBLES.length]} fill={skin.sun} /></Svg></Reanimated.View>
        <View><Icon name={icon} size={k.icon} color={selected ? skin.sunInk : skin.soft} /></View>
      </View>
      <Txt role="tab" style={selected ? null : s.soft}>{label}</Txt>
    </Pressable>
  );
}

/* ---------------- small things ---------------- */

export function NoticePill({ text, undo, onUndo, testID }: { text: string; undo?: boolean; onUndo?: () => void; testID?: string }) {
  return (
    <View testID={testID} accessibilityLiveRegion="polite" style={s.notice}>
      <Icon name="circle-check" size={k.icon} color={skin.action} />
      <Txt role="bodyStrong" style={s.shrink}>{text}</Txt>
      {undo ? <Link label="Undo" onPress={onUndo} testID="d-undo" /> : null}
    </View>
  );
}
/** Your group as little faces: awake and smiling once they have moved this week, still asleep if not. */
export function Crew({ size = k.crew, of, moved, hop }: { size?: number; of: number; moved: number; /** Goes up to make them hop. */ hop?: number }) {
  return (
    <View style={s.crew} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: of }, (_, i) => (
        <Rise key={`${i}-${hop ?? 0}`} order={i} hop style={i && size === k.crew ? s.crewLap : null}>
          <Pebble size={size} seed={i} color={skin.crew[i % skin.crew.length]} ring={skin.panel}>
            <Svg width={size * 0.6} height={size * 0.6} viewBox="0 0 24 24">
              <Path d={i < moved ? 'M7 8.500V9.500M17 8.500V9.500M6.500 14.500C8.500 18.500 15.500 18.500 17.500 14.500' : 'M5 9.500C6 11 8 11 9 9.500M15 9.500C16 11 18 11 19 9.500M10.500 16H13.500'} stroke={skin.ink} strokeWidth={k.stroke} strokeLinecap="round" fill="none" />
            </Svg>
          </Pebble>
        </Rise>
      ))}
    </View>
  );
}
/** The credit the 3D model's licence asks for. Every screen that shows the body ends with it. */
export function Credit({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[s.credit, style]}><Txt role="tab" style={s.creditText}>{`3D body: ${figureHeader.body}. Muscle map: ${figureHeader.attribution}, adapted.`}</Txt></View>;
}

/** Paper bits that fall once, when a workout has been saved. */
export function Confetti() {
  const bits = useMemo(() => Array.from({ length: 34 }, (_, i) => ({ x: ((i * 61) % 100) / 100, turn: (i * 97) % 360, delay: (i * 37) % 420, color: skin.confetti[i % skin.confetti.length], fall: 0.7 + ((i * 29) % 40) / 100 })), []);
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, s.clip]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{bits.map((bit, i) => <Bit key={i} {...bit} />)}</View>;
}
function Bit({ x, turn, delay, color, fall }: { x: number; turn: number; delay: number; color: string; fall: number }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withDelay(delay, withTiming(1, { duration: k.confettiMs * fall, easing: Easing.bezier(0.2, 0.6, 0.5, 1) })); }, [p, delay, fall]);
  const style = useAnimatedStyle(() => ({ opacity: p.value < 0.02 ? 0 : 1 - Math.max(0, p.value - 0.75) * 4, transform: [{ translateY: p.value * k.confetti - k.hill }, { translateX: Math.sin(p.value * 7 + turn) * 16 }, { rotate: `${turn + p.value * 420}deg` }] }));
  return <Reanimated.View style={[s.bit, { left: `${x * 100}%`, backgroundColor: color }, style]} />;
}

export const worldOf = (id: MoveId): WorldId => moveInfo(id).world;

const s = StyleSheet.create({
  fill: { width: '100%', height: '100%' }, clip: { overflow: 'hidden' }, centre: { alignItems: 'center', justifyContent: 'center' }, shrink: { flexShrink: 1 }, soft: { color: skin.soft }, faded: { opacity: k.faded }, pressed: { transform: [{ scale: k.pressed }] },
  hill: { height: k.hill, marginTop: -k.hill },
  lip: { borderRadius: k.radius, paddingBottom: k.lip }, face: { minHeight: k.button, borderRadius: k.radius, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: t.space.s8, paddingHorizontal: t.space.s20, paddingVertical: t.space.s8 },
  faceSmall: { minHeight: k.buttonSmall }, pushSmallHost: { alignSelf: 'flex-start' }, sunk: { transform: [{ translateY: k.lip }] }, pushLabel: { textAlign: 'center', flexShrink: 1 },
  link: { minHeight: k.target, flexDirection: 'row', alignItems: 'center', gap: t.space.s4, alignSelf: 'flex-start' }, linkText: { color: skin.action, flexShrink: 1, textAlign: 'center' },
  round: { width: k.play, height: k.play, borderRadius: k.radius, backgroundColor: skin.glass, alignItems: 'center', justifyContent: 'center' }, roundQuiet: { backgroundColor: skin.quiet },
  pill: { maxWidth: '100%', minHeight: k.play, paddingHorizontal: t.space.s16, borderRadius: k.radius, backgroundColor: skin.quiet, justifyContent: 'center' }, pillOn: { backgroundColor: skin.ink }, onInk: { color: skin.onAction },
  figurine: { alignItems: 'center', justifyContent: 'flex-end' }, spot: { position: 'absolute', bottom: 0 },
  moveRow: { flexDirection: 'row', alignItems: 'center', gap: t.space.s14, minHeight: k.thumbArt + t.space.s8 }, moveText: { flex: 1 }, moveRowSmall: { minHeight: k.row, gap: t.space.s12 }, oneLine: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: t.space.s8 }, done: { color: skin.action },
  trail: { flexDirection: 'row', alignItems: 'center' }, leg: { flexDirection: 'row', alignItems: 'center', flexBasis: 0 }, steps: { flex: 1, flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'center', paddingHorizontal: t.space.s2 }, fixedText: { textAlign: 'center' },
  stepDot: { width: k.stepDot, height: k.stepDot, borderRadius: k.radius, backgroundColor: skin.glass }, stepDone: { backgroundColor: skin.action }, stepNow: { width: k.stepNow, height: k.stepNow, backgroundColor: skin.ink },
  setsLine: { flexDirection: 'row', alignItems: 'center', gap: t.space.s14, paddingVertical: t.space.s4 }, setsHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: t.space.s8 }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s8, marginTop: t.space.s4 },
  dotLine: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: t.space.s8 }, dotGroup: { flexDirection: 'row', gap: t.space.s4 }, histDot: { width: k.stepDot, height: k.stepDot, borderRadius: k.radius },
  stepper: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minWidth: k.step * 3 }, stepValue: { alignItems: 'center', flexShrink: 1 }, stepNumber: { textAlign: 'center' },
  stepButton: { width: k.step, height: k.step, borderRadius: k.radius, backgroundColor: skin.quiet, alignItems: 'center', justifyContent: 'center' },
  tabs: { flexDirection: 'row', backgroundColor: skin.panel, paddingTop: t.space.s4 }, tab: { flex: 1, height: k.tabHigh - t.space.s4, alignItems: 'center', gap: t.space.s2 }, tabIcon: { width: k.tabBlob, height: k.tabBlobHigh, alignItems: 'center', justifyContent: 'center' },
  notice: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space.s8, backgroundColor: skin.quiet, borderRadius: k.blob, paddingHorizontal: t.space.s16, minHeight: k.target, paddingVertical: t.space.s4 },
  crew: { flexDirection: 'row' }, crewLap: { marginLeft: k.crewLap },
  credit: { paddingHorizontal: k.gutter, paddingVertical: t.space.s16 }, creditText: { color: skin.soft },
  bit: { position: 'absolute', top: 0, width: k.bit, height: k.bitLong, borderRadius: t.space.s4 },
});
