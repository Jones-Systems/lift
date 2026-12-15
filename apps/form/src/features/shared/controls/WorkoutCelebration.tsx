// The one bold moment after a saved workout: the paper figure's celebrate pose (still under Reduce Motion), a
// calm headline, what was recorded in plain numbers, the total lifted against last time, and the matching
// "View workout" / "This week" pair. No confetti, medals or streak pressure.
import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Icon } from '../icons';
import { PaperFigure, type FigureMovement } from '../illustration';
import { formatNumber, formatVolume, type WeightUnit } from './model';
import { PairedActions } from './PairedActions';
import { CText, useControls } from './skin';
import { controlLayout as L, hairline, space } from './tokens';

export type WorkoutCelebrationProps = {
  title?: string;
  detail: string;
  sets: number;
  minutes: number;
  volume: number;
  previousVolume?: number;
  unit: WeightUnit;
  movement?: FigureMovement;
  onViewWorkout?: () => void;
  onThisWeek?: () => void;
  testID?: string;
};

export function WorkoutCelebration({
  title = 'Workout saved.', detail, sets, minutes, volume, previousVolume, unit, movement = 'squat', onViewWorkout, onThisWeek, testID = 'workout-celebration',
}: WorkoutCelebrationProps) {
  const { skin, reduceMotion, large } = useControls();
  const [width, setWidth] = useState<number | null>(null);
  // In a narrow card the figure becomes a banner above the words, so the headline never squeezes into a column.
  const stacked = large || (width !== null && width < L.celebration.rowMinWidth);
  const change = previousVolume !== undefined ? volume - previousVolume : null;
  return (
    <View testID={testID} onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
      style={[s.card, { borderRadius: skin.radius.card, backgroundColor: skin.color.surface, borderColor: skin.color.line }]}>
      <View style={[s.top, stacked && s.topLarge]}>
        <View style={[s.figure, stacked && s.figureBanner, { backgroundColor: skin.color.atmosphere, borderRadius: skin.radius.card }]}>
          <PaperFigure movement={movement} state={reduceMotion ? 'still' : 'celebrate'} size={stacked ? L.celebration.figureCompact : L.celebration.figure} decorative />
        </View>
        <View style={s.copy} accessibilityLiveRegion="polite">
          <View style={[s.badge, { backgroundColor: skin.color.successSurface, borderRadius: skin.radius.small }]}>
            <Icon name="circle-check" size="inline" color={skin.color.success} />
            <CText role="caption" tone="success">Recorded</CText>
          </View>
          <CText role="title" accessibilityRole="header">{title}</CText>
          <CText role="body" tone="secondary">{detail}</CText>
        </View>
      </View>
      <View style={[s.stats, large && s.statsLarge, { borderColor: skin.color.line }]}>
        <Stat label="Sets" value={String(sets)} />
        <Stat label="Minutes" value={String(minutes)} />
        <Stat label="Lifted" value={formatVolume(volume, unit)}
          note={change === null ? undefined : change === 0 ? 'Same as last time' : `${change > 0 ? '+' : '−'}${formatNumber(Math.abs(change))} ${unit} vs last time`}
          noteTone={change !== null && change > 0 ? 'success' : 'secondary'} />
      </View>
      <PairedActions
        primary={{ label: 'View workout', icon: 'list-checks', onPress: onViewWorkout, testID: `${testID}-view` }}
        secondary={{ label: 'This week', icon: 'calendar-days', onPress: onThisWeek, testID: `${testID}-week` }}
      />
    </View>
  );
}

function Stat({ label, value, note, noteTone = 'success' }: { label: string; value: string; note?: string; noteTone?: 'success' | 'secondary' }) {
  return (
    <View style={s.stat} accessible accessibilityLabel={`${label}: ${value}${note ? `, ${note}` : ''}`}>
      <CText role="caption" tone="secondary">{label}</CText>
      <CText role="number">{value}</CText>
      {note ? <CText role="caption" tone={noteTone}>{note}</CText> : null}
    </View>
  );
}

const s = StyleSheet.create({
  card: { padding: space.s16, gap: space.s16, borderWidth: hairline },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.s16 },
  topLarge: { flexDirection: 'column', alignItems: 'flex-start' },
  figure: { alignItems: 'center', justifyContent: 'center', padding: space.s8 },
  figureBanner: { alignSelf: 'stretch' },
  copy: { flex: 1, gap: space.s8, alignSelf: 'stretch', justifyContent: 'center' },
  badge: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: space.s4, paddingHorizontal: space.s8, paddingVertical: space.s2 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s16, paddingVertical: space.s12, borderTopWidth: hairline, borderBottomWidth: hairline },
  statsLarge: { flexDirection: 'column', gap: space.s8 },
  stat: { flexGrow: 1, minWidth: L.target * 1.5, gap: space.s2 },
});
