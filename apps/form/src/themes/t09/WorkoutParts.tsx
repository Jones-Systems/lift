// Small pieces every workout screen shares: things you can push, a still figure, and the step-closer entrance.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { G, Path, Rect } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { clampAngles, RIG_PAINT_ORDER, RIG_PARTS, solveRig } from '../../features/shared/figure/rig';
import { EXERCISES } from '../t09t10core/data';
import { useStage } from '../t09t10core/stage';
import { Icon, Txt, type IconName } from './kit';
import { c, k, round09, size09, spring09 } from './kit.tokens';
import { moveSpan } from './WorkoutFit';
import { lipTone, w, ws, type LipTone } from './Workout.tokens';

/** Anything raised on its lip: arrows, steppers, choices. It goes down when pushed, whatever is inside it. */
export function Push({ tone = 'white', radius = round09.pill, lip = size09.lip, onPress, onHold, onRelease, label, hint, selected, disabled, style, face, children, testID }: {
  tone?: LipTone; radius?: number; lip?: number; onPress: () => void; onHold?: () => void; onRelease?: () => void; label?: string; hint?: string; selected?: boolean; disabled?: boolean;
  style?: StyleProp<ViewStyle>; face?: StyleProp<ViewStyle>; children: ReactNode; testID?: string;
}) {
  const look = lipTone[tone];
  const down = useSharedValue(0);
  const [focused, setFocused] = useState(false);
  const sink = useAnimatedStyle(() => ({ transform: [{ translateY: down.value * lip }] }));
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ selected, disabled }} aria-pressed={selected} disabled={disabled}
      onPress={onPress} onLongPress={onHold} delayLongPress={380}
      onFocus={(event) => setFocused(!!(event.nativeEvent as unknown as { target?: { matches?: (query: string) => boolean } }).target?.matches?.(':focus-visible'))} onBlur={() => setFocused(false)}
      onPressIn={() => { down.value = withTiming(1, { duration: 60 }); }} onPressOut={() => { down.value = withSpring(0, spring09.press); onRelease?.(); }}
      style={[{ borderRadius: radius, paddingBottom: lip, backgroundColor: look.lip, opacity: disabled ? w.off : 1 }, style, focused && k.focus]}>
      <Reanimated.View style={[{ borderRadius: radius, backgroundColor: look.face }, face, sink]}>{children}</Reanimated.View>
    </Pressable>
  );
}

/** The one big action at the bottom of each workout screen. Its words get the room, so it never needs small text. */
export function MainBtn({ label, a11y, icon, onPress, testID, style }: { label: string; a11y?: string; icon?: IconName; onPress: () => void; testID?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <Push tone="go" onPress={onPress} label={a11y ?? label} testID={testID} style={[k.fill, style]} face={ws.mainFace}>
      {icon ? <Icon name={icon} size={size09.icon} color={c.white} /> : null}
      <Txt role="button" color={c.white} align="center" style={ws.shrink}>{label}</Txt>
    </Push>
  );
}
/** The tall buttons either side of the main one: step back, step forward, or shorten and lengthen a rest. */
export function SideBtn({ icon, text, unit, label, onPress, disabled, testID }: { icon?: IconName; text?: string; unit?: string; label: string; onPress: () => void; disabled?: boolean; testID?: string }) {
  const { narrow } = useStage();
  return (
    <Push tone="wash" onPress={onPress} label={label} disabled={disabled} testID={testID} style={{ width: narrow ? w.sideCompact : w.side }} face={ws.sideFace}>
      {icon ? <Icon name={icon} size={size09.icon} color={c.ink} /> : <><Txt role="button">{text}</Txt><Txt role="label">{unit}</Txt></>}
    </Push>
  );
}
export function ActionRow({ bottom, children }: { bottom: number; children: ReactNode }) {
  return <View style={[ws.action, { paddingBottom: bottom }]}>{children}</View>;
}

/** Steps toward you from further away each time `beat` changes, feet staying on the ground. */
export function Approach({ beat, height, from = 0.6, children }: { beat: string; height: number; from?: number; children: ReactNode }) {
  const { reduce } = useStage();
  const near = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) { near.value = 1; return; }
    near.value = 0;
    near.value = withSpring(1, spring09.closer);
  }, [beat, reduce, near]);
  const move = useAnimatedStyle(() => { const scale = from + (1 - from) * near.value; return { transform: [{ translateY: ((1 - scale) * height) / 2 }, { scale }] }; });
  return <Reanimated.View style={move}>{children}</Reanimated.View>;
}

export const HAIR = 'M-11.5 -66 C-15 -80 -7 -87 2 -86.5 C11 -86 15.5 -80 13.5 -74.5 C8 -78.5 0 -77 -4.5 -72 C-5.5 -68 -8.5 -65 -11.5 -66 Z';
const TONE = { skin: c.skin, trousers: c.ink, shoe: c.coral } as const;
/** One still picture of a move at its telling moment, light enough to show many at once. Decorative: a name always sits beside it. */
export function StillFigure({ exerciseId, size, shirt = c.blue }: { exerciseId: string; size: number; shirt?: string }) {
  const { clip, load } = EXERCISES[exerciseId];
  const solved = useMemo(() => solveRig(clampAngles(clip.keys[clip.keyPoseIndex]), clip.anchor, clip.at), [clip]);
  const span = moveSpan(exerciseId);
  const side = Math.max(span.width, span.height);
  const hand = (part: number) => {
    const turn = (solved[part * 3 + 2] * Math.PI) / 180;
    const x = solved[part * 3] - 9 * Math.sin(turn); const y = solved[part * 3 + 1] + 9 * Math.cos(turn);
    return (
      <G key={`w${part}`} transform={`translate(${x - 20}, ${y - 20}) rotate(${solved[part * 3 + 2]}, 20, 20)`}>
        <Rect x={9} y={17.5} width={22} height={5} fill={c.soft} />
        <Rect x={3} y={9} width={9} height={22} rx={4} fill={c.ink} stroke={c.white} strokeWidth={1.4} /><Rect x={28} y={9} width={9} height={22} rx={4} fill={c.ink} stroke={c.white} strokeWidth={1.4} />
      </G>
    );
  };
  return (
    <Svg width={size} height={size} viewBox={`${span.left + span.width / 2 - side / 2} ${span.top + span.height - side} ${side} ${side}`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      {clip.prop ? <Rect x={clip.prop.x} y={24} width={14} height={203} rx={7} fill={c.white} /> : null}
      {RIG_PAINT_ORDER.map((index) => {
        const part = RIG_PARTS[index];
        const [px, py] = part.pivot;
        return (
          <G key={part.id} transform={`translate(${solved[index * 3] - px}, ${solved[index * 3 + 1] - py}) rotate(${solved[index * 3 + 2]}, ${px}, ${py})`}>
            <Path d={part.path} fill={part.tone === 'shirt' ? shirt : TONE[part.tone]} stroke={c.white} strokeWidth={2} strokeLinejoin="round" />
            {part.side === 'far' ? <Path d={part.path} fill={c.ink} opacity={0.22} /> : null}
            {part.id === 'head' ? <Path d={HAIR} fill={c.hair} /> : null}
          </G>
        );
      })}
      {load !== 'none' ? hand(5) : null}
    </Svg>
  );
}
