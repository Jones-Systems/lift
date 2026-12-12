import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { AppMode, Exercise, History, Preferences } from '../../../api/domain';
import { Icon } from '../../../features/shared/icons';
import { Section, Txt } from '../../../features/shared/ui';
import { loadLabel, type Remote } from '../../../features/training/model';
import type { rangeLoad } from '../../../features/training/progressModel';
import { movementName } from '../../../features/training/workoutView';
import { useTextScale } from '../../../variants/a/theme';
import type { Theme } from '../../contract';
import { highlight } from './model';
import { TrendArt } from './TrendArt';

export type HighlightProps = {
  history: Remote<History>;
  ranged: ReturnType<typeof rangeLoad> | null;
  exercises: Record<string, Pick<Exercise, 'name'>>;
  mode: AppMode;
  unit: Preferences['loadUnit'];
  onOpenSession(id: string): void;
};

export function LiveProgress({ theme, history, ranged, exercises, mode, unit, onOpenSession }: HighlightProps & { theme: Theme }) {
  const { fontScale } = useTextScale();
  const [width, setWidth] = useState(300);
  if (history.status !== 'ready' || history.refreshError || (ranged && ranged.state !== 'ready')) return null;
  const item = highlight(ranged ? ranged.sessions : history.value.items);
  if (!item) return null;

  const { points, labels, movement, insight, count } = item;
  const name = movement ? movementName(exercises, movement.exerciseId) : 'Confirmed sets';
  const single = points.length === 1;
  const weight = movement && mode === 'advanced'
    ? (movement.kg > 0 ? loadLabel(movement.kg, unit) : 'Body weight') : null;
  const title = weight ? `${name} · ${weight}` : name;
  const metric = !movement ? 'Per workout' : single ? 'Confirmed set' :
    mode === 'basic' && movement.kg > 0 ? 'Most reps in one set at the same load' : 'Most reps in one set';
  const partial = !ranged && history.value.nextBefore !== null;
  const active = points.some(point => point.active);
  const caption = [metric, partial && 'Loaded workouts only', active && 'Includes a workout in progress'].filter(Boolean).join(' · ');
  const stacked = fontScale > 1.3 || width < points.length * 54 * fontScale || labels.some(label => label.length > 6);
  const figures = theme.id === 'pace' ? 'BarlowSemiCondensed700' : theme.display;
  const center = theme.id === 'grove' && s.center;

  return (
    <Section tight>
      <View testID="live-progress-highlight" style={[s.spread, { backgroundColor: theme.card, borderColor: theme.line, borderRadius: theme.radius }]}>
        <Txt role="sectionTitle" accessibilityRole="header" style={[{ fontFamily: theme.display, color: theme.ink }, center]}>
          {title}
        </Txt>
        <Txt role="meta" style={[{ color: theme.muted }, center]}
          accessibilityLabel={single ? caption : `${caption}. Workouts from oldest to newest.`}>
          {caption}
        </Txt>
        {!single && (
          <View testID={`live-progress-trend-${theme.id}`} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
            <TrendArt theme={theme} values={points.map(point => point.value)} />
            <View style={!stacked && s.columns}>
              {points.map((point, i) => {
                const value = count(point.value);
                const date = labels[i];
                const latest = i === points.length - 1;
                return (
                  <Pressable key={point.id} accessibilityRole="button" onPress={() => onOpenSession(point.id)}
                    accessibilityLabel={`View workout, ${date}, ${title}, ${value}${point.active ? ', in progress' : ''}`}
                    style={({ pressed }) => [s.value, stacked ? [s.row, { borderColor: theme.line }] : s.column, pressed && s.pressed]}>
                    <Txt role={stacked ? 'bodyStrong' : 'sectionTitle'}
                      style={{ fontFamily: figures, color: latest ? theme.action : theme.ink, fontVariant: ['tabular-nums'] }}>
                      {stacked ? value : point.value}
                    </Txt>
                    <View style={s.dateLink}>
                      <Txt role="meta" style={[s.date, { color: theme.action }]}>{date}</Txt>
                      {stacked && <Icon name="chevron-right" size={18} color={theme.action} />}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
        <Txt role="bodyStrong" testID="live-progress-insight" style={[s.insight, { color: theme.ink, fontFamily: theme.bold }, center]}>
          {insight}
        </Txt>
        {single && (
          <Pressable accessibilityRole="button" accessibilityLabel={`View workout, ${labels[0]}`}
            onPress={() => onOpenSession(points[0].id)} style={({ pressed }) => [s.link, pressed && s.pressed]}>
            <Txt role="bodyStrong" style={{ color: theme.action, flexShrink: 1, fontFamily: theme.bold }}>View workout</Txt>
            <Icon name="chevron-right" size={18} color={theme.action} />
          </Pressable>
        )}
      </View>
    </Section>
  );
}

const s = StyleSheet.create({
  spread: { padding: v3.space.s16, gap: v3.space.s4, borderWidth: v3.stroke.line },
  columns: { flexDirection: 'row' },
  value: { alignItems: 'center', minHeight: v3.size.pt48, justifyContent: 'center' },
  column: { flex: 1 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: v3.space.s8, justifyContent: 'space-between', borderBottomWidth: v3.stroke.line, paddingVertical: v3.space.s6 },
  dateLink: { maxWidth: '100%', flexDirection: 'row', gap: v3.space.s4, alignItems: 'center' },
  date: { textDecorationLine: 'underline', flexShrink: 1 },
  center: { textAlign: 'center' },
  insight: { marginTop: v3.space.s8 },
  link: { minHeight: v3.size.touchMinimum, flexDirection: 'row', alignItems: 'center', gap: v3.space.s4 },
  pressed: { opacity: v3.alpha.a65 },
});
