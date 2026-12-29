// The first session, opened only after it was confirmed.
import { ScrollView, View } from 'react-native';
import { hasFigure, MovementFigure } from './figure';
import { useFlow } from './flow';
import { buildSession, setsLine } from './model';
import { gutter, useLook } from './theme';
import { Button, T } from './ui';

export function Session(_props: { initial?: string } = {}) {
  const f = useFlow(), { reduce } = useLook(), session = buildSession('A', f.a), [first] = session.rows;
  return (
    <View style={{ flex: 1, paddingTop: f.top + 24 }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, gap: 12 }}>
        <T role="question" accessibilityRole="header">{first.move.name}</T>
        <T role="strong" tone="green">{setsLine(first, f.a.unit)}</T>
        {hasFigure(first.move.id) ? <MovementFigure move={first.move.id} height={260} reduceMotion={reduce} /> : null}
        {first.move.cues.map((cue) => <T key={cue} role="body">{cue}</T>)}
      </ScrollView>
      <View style={{ paddingHorizontal: gutter, paddingBottom: f.bottom + 14 }}><Button testID="session-leave" label="Leave the session" onPress={() => f.go('plan')} /></View>
    </View>
  );
}
