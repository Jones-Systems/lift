// Z0 seam stub for the `workout-delight` gallery page. Lane I3 replaces this body with its fixture states.
import { StyleSheet, View } from 'react-native';
import { Txt } from '../../variants/a/primitives';
import { t } from '../shared/tokens';

export function WorkoutDelightGallery() {
  return (
    <View testID="workout-delight-gallery" style={s.page}>
      <Txt role="sectionTitle" accessibilityRole="header">Workout delight</Txt>
      <Txt role="body" tone="secondary">Fixtures land with lane I3.</Txt>
    </View>
  );
}

const s = StyleSheet.create({ page: { padding: t.space.s24, gap: t.space.s12 } });
