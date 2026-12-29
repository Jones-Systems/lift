// Shared pieces every page of this design is made of: words that know what they stand on, the page's own light, the
// main action beside the coach, round and quiet buttons, and the line that says what the coach changed.
import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { DISPLAY_ROLES, typeStyles as typeOf, type TypeRole } from '../../../variants/a/theme';
import { Icon, type IconName, type IconSize } from '../../shared/icons';
import { fadeTiming, haptic, motionEasing, timingConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { T, useFlowEnv, useGlyph, type TProps } from '../kit';
import { useStage } from './contract';
import type { TargetId } from './model';
import { grounds, lettering, t, voice } from './tokens';
import { Turn } from './turn';
import type { Phase } from './useCoach';

/* ---------------- what assistive technology and the keyboard are told ---------------- */

/** Drawn only, never read out: on a phone and on web. */
export const hidden: { accessibilityElementsHidden: true; importantForAccessibility: 'no-hide-descendants'; 'aria-hidden'?: true } = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', 'aria-hidden': true };
/** A heading. The page's title is level 1, a section's title level 2. */
export const heading = (level: 1 | 2 | 3 = 2) => ({ accessibilityRole: 'header' as const, 'aria-level': level });

/**
 * What state a control is in, for spreading. Web leaves out `accessibilityState`, so the same is said twice.
 * `selected` is for tabs, `checked` for radios and switches, `pressed` for a button that stays chosen.
 */
export function stateOf({ pressed, selected, ...state }: { selected?: boolean; pressed?: boolean; checked?: boolean; expanded?: boolean; busy?: boolean; disabled?: boolean }) {
  return {
    accessibilityState: { ...state, selected: selected ?? pressed },
    'aria-selected': selected, 'aria-pressed': pressed, 'aria-checked': state.checked, 'aria-expanded': state.expanded, 'aria-busy': state.busy, 'aria-disabled': state.disabled,
  };
}

type Key = Readonly<{ key?: string; repeat?: boolean; preventDefault?: () => void; currentTarget?: unknown }>;
const STEP: Readonly<Record<string, number>> = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };
/**
 * The keys web leaves out for a tab, a radio and a switch, for spreading. Space does what a tap does. Inside a radio
 * group or a row of tabs the arrows go to the next one and choose it. A button already has its keys.
 */
export function keysFor(onPress: () => void) {
  if (Platform.OS !== 'web') return null;
  return {
    onKeyDown: (event: Key) => {
      if (event.key === ' ') { event.preventDefault?.(); if (!event.repeat) onPress(); return; }
      const step = STEP[event.key ?? ''];
      const here = event.currentTarget as HTMLElement | undefined;
      const group = step && here?.closest?.('[role="radiogroup"], [role="tablist"]');
      if (!group || !here) return;
      event.preventDefault?.();
      const all = Array.from(group.querySelectorAll<HTMLElement>('[role="radio"], [role="tab"]'));
      const next = all[(all.indexOf(here) + step + all.length) % all.length];
      next?.focus();
      next?.click();
    },
  };
}

/* ---------------- words ---------------- */

export type GroundId = keyof typeof grounds;
export type Tone = 'ink' | 'soft' | 'accent' | 'action' | 'good';
const Ground = createContext<GroundId>('deep');
/** The colours that read on whatever this stands on. */
export const useGround = () => grounds[useContext(Ground)];
/** Everything inside is read on this ground. `paper` is the coach's sheet and any pale surface. */
export const On = ({ ground, children }: { ground: GroundId; children: ReactNode }) => <Ground.Provider value={ground}>{children}</Ground.Provider>;

const credit = { body: 'Body: Human Base Meshes, Blender Studio, CC0 1.0.', attribution: 'Muscle data: BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.' };

const DISPLAY = new Set<TypeRole>(DISPLAY_ROLES);
/** This design's lettering for a role, for the few texts that are not a `Say`. */
export const faceOf = (role: TypeRole) => {
  if (DISPLAY.has(role) || role === 'value') return lettering.display;
  const { fontFamily } = StyleSheet.flatten(typeOf[role]);
  return fontFamily === t.font.textBold ? lettering.bold : fontFamily === t.font.textSemibold ? lettering.strong : lettering.text;
};
export type SayProps = Omit<TProps, 'tone'> & { tone?: Tone };
/** Text. Headline roles are set in the design's own headline face; the colour follows the ground it stands on. */
export function Say({ role = 'body', tone = 'ink', style, ...rest }: SayProps) {
  const ground = useGround();
  return <T role={role} {...rest} style={[faceOf(role), { color: ground[tone] }, style]} />;
}

/** A running time. Its digits keep their places while they change; the colon sits as close as in plain text. */
export function Time({ value, style, ...rest }: Omit<SayProps, 'children'> & { value: string }) {
  const [whole, part] = value.split(':');
  return <Say {...rest} style={[s.plain, style]}><Text style={s.digits}>{whole}</Text>:<Text style={s.digits}>{part}</Text></Say>;
}

/** Whose work the person is built on. Every page that shows them says so at its very end, in full on a tap. */
export function Credit() {
  const [open, setOpen] = useState(false);
  return (
    <Pressable testID="voice-credit" accessibilityRole="button" accessibilityLabel="About the 3D person" {...stateOf({ expanded: open })} onPress={() => setOpen(!open)} style={s.credit}>
      <Say role="meta" tone="soft">{open ? `${credit.body}\n${credit.attribution}` : '3D person: Blender Studio and BodyParts3D'}</Say>
    </Pressable>
  );
}

/** An icon is only drawn: the words or the label beside it say the same. */
const Drawn = (props: { name: IconName; size?: IconSize | number; color: string }) => <View {...hidden}><Icon {...props} /></View>;
/** An icon in the colour of the words around it. */
export function Glyph({ name, tone = 'ink', size = 'standard' }: { name: IconName; tone?: Tone; size?: IconSize | number }) {
  const ground = useGround();
  return <Drawn name={name} size={size} color={ground[tone]} />;
}

/* ---------------- the page's light ---------------- */

const b = voice.backdrop;
const area = (id: string, spec: typeof b.top | typeof b.low | typeof b.warm) => (
  <RadialGradient id={id} cx={spec.cx} cy={spec.cy} rx={spec.rx} ry={spec.ry} fx={spec.cx} fy={spec.cy} gradientUnits="objectBoundingBox">
    {spec.stops.map(([offset, color, opacity]) => <Stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />)}
  </RadialGradient>
);

/** One deep colour with light falling from above. While the coach is open a warm light rises behind it, and lifts with every word. */
export function Backdrop({ phase, beat }: { phase: Phase; beat: number }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const reduce = useReduceMotion();
  const glow = useSharedValue<number>(b.glow[phase]);
  const word = useSharedValue(0);
  useEffect(() => { glow.value = withTiming(b.glow[phase], timingConfig(voice.motion.look, reduce, motionEasing.inOut)); }, [phase, reduce, glow]);
  useEffect(() => {
    if (!beat || reduce) return;
    word.value = withSequence(withTiming(1, fadeTiming(false)), withSpring(0, voice.motion.soft));
  }, [beat, reduce, word]);
  const warm = useAnimatedStyle(() => ({ opacity: Math.min(1, glow.value + word.value * b.glowWord) }));
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, s.page]} {...hidden}>
      <Svg width="100%" height="100%">
        <Defs>{area(`${id}-top`, b.top)}{area(`${id}-low`, b.low)}</Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id}-top)`} />
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id}-low)`} />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, warm]}>
        <Svg width="100%" height="100%"><Defs>{area(`${id}-warm`, b.warm)}</Defs><Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id}-warm)`} /></Svg>
      </Animated.View>
    </View>
  );
}

/* ---------------- buttons ---------------- */

/** Text in a band of fixed height: it follows the reader's size only as far as the band can hold it. */
export function useCapped(role: TypeRole, max: number = voice.textCap) {
  const { fontScale } = useFlowEnv();
  const by = Math.min(Math.max(fontScale, 1), max);
  const { fontSize, lineHeight } = sizeOf(role);
  return { fontSize: fontSize * by, lineHeight: lineHeight * by };
}
const sizeOf = (role: TypeRole) => { const base = StyleSheet.flatten(typeOf[role]); return { fontSize: base.fontSize ?? 0, lineHeight: base.lineHeight ?? 0 }; };

/** The page's main action, in the row beside the coach. `quiet` is for a page whose main action only shows more. */
export function MainAction({ label, full = label, hint, icon, quiet, onPress, testID }: {
  label: string; full?: string; hint?: string; icon?: IconName; quiet?: boolean; onPress: () => void; testID?: string;
}) {
  const { large, compact } = useFlowEnv();
  const size = useCapped('button', compact ? 1.2 : 1.35);
  const color = quiet ? voice.color.chalk : voice.color.pine;
  const drawn = large && compact ? undefined : icon;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={full} accessibilityHint={hint} onPress={() => { haptic('light'); onPress(); }}
      style={({ pressed }) => [s.main, quiet ? s.mainQuiet : s.mainStrong, pressed && (quiet ? s.mainQuietPressed : s.mainPressed)]}>
      {drawn ? <Drawn name={drawn} size="notice" color={color} /> : null}
      {/* The button never leaves: only what it says changes. */}
      <Turn face={label} roll={drawn ? 'start' : 'center'} style={s.shrink}><T role="button" fixed numberOfLines={1} style={[faceOf('button'), size, { color }]}>{label}</T></Turn>
    </Pressable>
  );
}

/** A round button with one icon. */
export function Round({ icon, label, onPress, testID, on, expanded, disabled, style }: {
  icon: IconName; label: string; onPress: () => void; testID?: string; on?: boolean; expanded?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const ground = useGround();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} {...stateOf({ expanded, disabled })} disabled={disabled} onPress={() => { haptic('selection'); onPress(); }}
      style={({ pressed }) => [s.round, { backgroundColor: on ? voice.color.brass : pressed ? ground.pressed : ground.raised }, disabled && s.off, style]}>
      <Drawn name={icon} color={on ? voice.color.brassInk : ground.ink} />
    </Pressable>
  );
}

/** A quiet rounded action with words, for the page. `strong` stands out from the ones beside it. */
export function Pill({ label, full, icon, onPress, testID, strong, selected, grow, style }: {
  label: string; full?: string; icon?: IconName; onPress: () => void; testID?: string; strong?: boolean; selected?: boolean; grow?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const ground = useGround();
  const glyph = useGlyph('inline');
  const lit = strong || selected;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={full ?? label} {...stateOf({ pressed: selected })} onPress={() => { haptic('selection'); onPress(); }}
      style={({ pressed }) => [s.pill, grow && s.grow, { backgroundColor: lit ? voice.color.chalk : pressed ? ground.pressed : ground.raised }, style]}>
      {icon ? <Drawn name={icon} size={glyph} color={lit ? voice.color.pine : ground.ink} /> : null}
      <Say role="bodyStrong" style={[s.shrink, lit ? s.onChalk : null]}>{label}</Say>
    </Pressable>
  );
}

/** A soft raised area on the page. */
export function Raised({ children, style, strong }: { children: ReactNode; style?: StyleProp<ViewStyle>; strong?: boolean }) {
  const ground = useGround();
  return <View style={[s.raised, { backgroundColor: strong ? ground.raisedStrong : ground.raised }, style]}>{children}</View>;
}

/* ---------------- what the coach changed ---------------- */

/**
 * Says what the coach changed, right beside the change, with Put back next to it. A page places one after everything
 * the coach can change there and names those things in `about`; it only appears for a change to one of them. Once it
 * has been put back, the same note says that instead.
 */
export function ChangeLine({ about, style }: { about: (target: TargetId) => boolean; style?: StyleProp<ViewStyle> }) {
  const { changed, undo, keep, register } = useStage();
  const attach = useCallback((node: View | null) => register('note', node), [register]);
  const glyph = useGlyph('inline');
  const { large, compact } = useFlowEnv();
  const reduce = useReduceMotion();
  const here = !!changed && changed.targets.some(about);
  const back = !!changed?.back;
  // It opens where it stands, on solid ground: what is below may still be moving out of its way.
  const settled = useSharedValue(1);
  useLayoutEffect(() => { if (here && !reduce) { settled.value = 0; settled.value = withSpring(1, voice.motion.settle); } }, [here, reduce, settled]);
  const landing = useAnimatedStyle(() => ({ transform: [{ scale: 0.97 + settled.value * 0.03 }] }));
  // The height it had with its buttons, so nothing jumps when they go.
  const [tall, setTall] = useState(0);
  if (!here) return null;
  return (
    <Animated.View style={[s.changeFront, style, landing]} testID="voice-change">
      <View ref={attach} collapsable={false} style={[s.change, large && (changed.brief && !back ? s.changeBrief : s.changeLarge), back && s.changeDone, back && tall && !changed.brief ? { height: tall } : null]} testID={back ? 'voice-note-back' : 'voice-note'}
        onLayout={(event) => { if (!back) setTall(event.nativeEvent.layout.height); }}>
        {back ? <Glyph name="undo-2" size={glyph} tone="accent" /> : null}
        {changed.brief && !back ? null : <Turn face={changed.mark} style={large && !back ? s.changeLine : s.changeWords}><Say role="meta">{changed.mark}</Say></Turn>}
        {back ? null : (
          <>
            <Pressable testID="voice-note-undo" accessibilityRole="button" accessibilityLabel={`Put back. ${changed.mark}`} onPress={() => { haptic('selection'); undo(); }} style={({ pressed }) => [s.changeBack, pressed && s.changeBackPressed]}>
              {compact && !large ? null : <Drawn name="undo-2" size={glyph} color={voice.color.brassInk} />}
              <Say role="bodyStrong" style={s.onBrass}>Put back</Say>
            </Pressable>
            <Pressable testID="voice-note-close" accessibilityRole="button" accessibilityLabel="Keep the change and hide this" onPress={keep} style={s.changeClose}><Glyph name="x" size="notice" tone="soft" /></Pressable>
          </>
        )}
      </View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  digits: { fontVariant: ['tabular-nums'] },
  plain: { fontVariant: ['proportional-nums'] },
  credit: { marginTop: voice.frame.gap, minHeight: voice.round.size, justifyContent: 'center' },
  page: { backgroundColor: voice.color.page },
  shrink: { flexShrink: 1 },
  grow: { flex: 1 },
  off: { opacity: voice.off },
  main: {
    flex: 1, minWidth: 0, height: voice.seat.button, borderRadius: voice.seat.radius, borderCurve: 'continuous', paddingHorizontal: voice.frame.top, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: voice.frame.tight, overflow: 'hidden',
  },
  mainStrong: { backgroundColor: voice.color.chalk, boxShadow: voice.shadow.main },
  mainPressed: { backgroundColor: voice.color.chalkPressed },
  mainQuiet: { backgroundColor: grounds.deep.raisedStrong },
  mainQuietPressed: { backgroundColor: grounds.deep.pressed },
  round: { width: voice.round.size, height: voice.round.size, borderRadius: voice.round.radius, alignItems: 'center', justifyContent: 'center' },
  pill: { minHeight: voice.round.size, borderRadius: voice.round.radius, paddingHorizontal: voice.frame.gap, paddingVertical: voice.frame.tight, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: voice.frame.tight },
  onChalk: { color: voice.color.pine },
  onBrass: { color: voice.color.brassInk },
  raised: { borderRadius: voice.card.radius, borderCurve: 'continuous', padding: voice.card.padding },
  change: {
    minHeight: voice.change.minHeight, borderRadius: voice.change.radius, flexDirection: 'row', alignItems: 'center', gap: voice.frame.hair,
    paddingLeft: voice.change.paddingLeft, backgroundColor: voice.color.lift,
  },
  /** In front of the rows below while they glide away. */
  changeFront: { zIndex: 1 },
  changeDone: { flexWrap: 'nowrap', gap: voice.frame.tight, paddingTop: voice.none, paddingRight: voice.change.paddingLeft },
  /** Large words take the whole first line; the two buttons follow under them. */
  changeLarge: { flexWrap: 'wrap', paddingTop: voice.frame.top },
  /** Only the two buttons, so what has changed stays in view above them. */
  changeBrief: { justifyContent: 'space-between', paddingLeft: voice.none },
  changeLine: { width: '100%' },
  changeWords: { flexGrow: 1, flexShrink: 1, flexBasis: voice.change.wordsLeast },
  changeBack: { minHeight: voice.change.button, borderRadius: voice.change.radius, paddingHorizontal: voice.change.buttonX, flexDirection: 'row', alignItems: 'center', gap: voice.frame.tight, backgroundColor: voice.color.brass },
  changeBackPressed: { backgroundColor: voice.color.brassPressed },
  changeClose: { width: voice.change.button, height: voice.change.minHeight, alignItems: 'center', justifyContent: 'center' },
});
