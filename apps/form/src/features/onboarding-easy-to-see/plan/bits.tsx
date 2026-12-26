// Pieces shared by the plan and the first-workout pages.
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { BigFigure } from '../figure/BigFigure';
import { Say, useLook } from '../look';
import { loadLabel, type ClipId, type PlanMove, type PlanSet, type Unit } from '../model';
import { Glyph } from '../parts';
import { clearDisc, measure as M, type PageTone } from '../tokens';
import { plan as P } from './plantokens';

/** Title lettering at a share of the title size. */
export function Big({ k = P.big, children, color, header, align, style }: { k?: number; children: ReactNode; color?: string; header?: boolean; align?: 'center' | 'left'; style?: StyleProp<TextStyle> }) {
  const look = useLook();
  const size = Math.max(look.px('strong') * 1.12, look.px('title') * k);
  return <Say role="title" color={color} align={align} accessibilityRole={header ? 'header' : undefined} style={[{ fontSize: size, lineHeight: size * P.leading }, style]}>{children}</Say>;
}

/** A coloured round or panel that still shows up on every page and in every light. */
export function useSpot(): (tone: PageTone) => string {
  const { c, light } = useLook();
  return (tone) => (light === 'clear' ? clearDisc[tone] : light === 'evening' ? c.tile : c.page[tone]);
}

/** The figure standing on a round of colour. Held still, the start and the end of the move stand side by side. */
export function Show({ clip, tool, tone, size, reps, testID, both = true }: { clip: ClipId; tool: PlanMove['tool']; tone: PageTone; size: number; reps?: number; testID?: string; both?: boolean }) {
  const { still, c } = useLook();
  const spot = useSpot();
  const back = (side: number) => <View style={[s.under, { width: side * P.disc, height: side * P.disc, borderRadius: side, left: side * (1 - P.disc) * P.half, top: side * (1 - P.disc) * P.half, backgroundColor: spot(tone) }]} />;
  if (still && both) {
    const side = size * P.showPair;
    return (
      <View style={s.pair}>
        <View>{back(side)}<BigFigure clip={clip} tool={tool} size={side} pose="start" decorative /></View>
        <Glyph name="next" size={M.check} color={c.ink} />
        <View>{back(side)}<BigFigure clip={clip} tool={tool} size={side} testID={testID} /></View>
      </View>
    );
  }
  return <View>{back(size)}<BigFigure clip={clip} tool={tool} size={size} reps={reps} testID={testID} /></View>;
}

/** "10", "10", "8": each set is one small step, with its own count. */
export function SetSteps({ sets }: { sets: readonly PlanSet[] }) {
  const { c } = useLook();
  return (
    <View style={s.steps}>
      {sets.map((set, i) => (
        <View key={i} style={[s.step, { backgroundColor: c.tile, borderColor: c.edge, borderWidth: c.edgeWidth }]}><Say role="strong" color={c.tileInk}>{String(countOf(set.reps).count)}</Say></View>
      ))}
    </View>
  );
}

export function countOf(reps: string): { count: number; unit: 'times' | 'steps' } {
  return { count: Number.parseInt(reps, 10) || 0, unit: reps.includes('steps') ? 'steps' : 'times' };
}

export function many(count: number, word: string): string {
  return `${count} ${count === 1 ? word.replace(/s$/, '') : word}`;
}

/** "Bodyweight", "With your band", "2 kg" or "2 to 4 kg". */
export function weightWords({ sets, tool }: Pick<PlanMove, 'sets' | 'tool'>, unit: Unit): string {
  if (tool === 'bands') return 'With your band';
  const labels = [...new Set(sets.map((set) => loadLabel(set.kg, unit)))];
  if (labels.length < 2) return labels[0] ?? '';
  return `${labels[0].replace(/ (kg|lb)$/, '')} to ${labels[labels.length - 1]}`;
}

/** "2 sets of 10", "2 sets of 30 steps", or "3 sets: 10, 10 and 8" when the sets differ. */
export function countWords({ sets }: Pick<PlanMove, 'sets'>): string {
  const counts = sets.map((set) => countOf(set.reps).count);
  const last = counts[counts.length - 1];
  const steps = countOf(sets[0]?.reps ?? '').unit === 'steps';
  const each = counts.every((count) => count === last) ? ` of ${last}` : `: ${counts.slice(0, -1).join(', ')} and ${last}`;
  return `${many(counts.length, 'sets')}${each}${steps ? (last === 1 ? ' step' : ' steps') : ''}`;
}

export function setsWords(move: Pick<PlanMove, 'sets' | 'tool'>, unit: Unit): string {
  return `${countWords(move)}, ${weightWords(move, unit).toLowerCase()}`;
}

/** A quiet, underlined action with a full-size target. */
export function TextButton({ label, onPress, testID, align = 'center' }: { label: string; onPress: () => void; testID?: string; align?: 'center' | 'left' }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.text, align === 'left' && s.left, pressed && s.pressed]}>
      <Say role="body" align={align} style={s.line}>{label}</Say>
    </Pressable>
  );
}

export function Note({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c } = useLook();
  return <View style={[s.note, { backgroundColor: c.care, borderColor: c.edge, borderWidth: c.edgeWidth }, style]}>{children}</View>;
}

const s = StyleSheet.create({
  under: { position: 'absolute' },
  pair: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  steps: { flexDirection: 'row', flexWrap: 'wrap', gap: P.stepGap },
  step: { minWidth: P.step, minHeight: P.step, borderRadius: P.stepRadius, paddingHorizontal: P.stepPad, alignItems: 'center', justifyContent: 'center' },
  text: { minHeight: M.target, justifyContent: 'center', alignSelf: 'center', paddingHorizontal: M.gap },
  left: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  pressed: { transform: [{ scale: 0.97 }] },
  line: { textDecorationLine: 'underline' },
  note: { borderRadius: P.noteRadius, padding: M.gap, gap: M.tight },
});
