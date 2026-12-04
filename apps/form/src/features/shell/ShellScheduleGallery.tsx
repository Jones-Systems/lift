// Z0 seam stub for the `shell-schedule` gallery page. Lane I2 replaces this body with its fixture states.
import { StyleSheet, View } from 'react-native';
import { Txt } from '../../variants/a/primitives';
import { t } from '../shared/tokens';

export function ShellScheduleGallery() {
  return (
    <View testID="shell-schedule-gallery" style={s.page}>
      <Txt role="sectionTitle" accessibilityRole="header">Shell and schedule</Txt>
      <Txt role="body" tone="secondary">Fixtures land with lane I2.</Txt>
    </View>
  );
}

const s = StyleSheet.create({ page: { padding: t.space.s24, gap: t.space.s12 } });
