import { useId } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import type { Theme } from '../../contract';
import { choiceProps } from '../../groups/choices';
import { crew } from './crew.tokens';
import { useRoom } from './DirectoryFrame';
import { Glyph, type GlyphName } from './DirectoryGlyph';
import { Words } from './lettering';
import { Track } from './ManageSwitch';

type Quiet = { quiet: boolean; muted: boolean };
const choices: { key: keyof Quiet; label: string; detail: string; icon: GlyphName }[] = [
  { key: 'quiet', label: 'Just reading', detail: 'Nothing here asks you to write or check in.', icon: 'book' },
  { key: 'muted', label: 'Mute group', detail: 'Keeps updates from this group off Today.', icon: 'bell-off' },
];

/** Two ways to turn a group down, side by side while there is room. */
export function ManageQuiet({ theme, value, change }: { theme: Theme; value: Quiet; change(value: Partial<Quiet>): void }) {
  const { large } = useRoom();
  const id = useId().replace(/[^A-Za-z0-9_-]/g, '');
  return (
    <View style={[styles.row, large && styles.stacked]}>
      {choices.map(({ key, label, detail, icon }) => {
        const on = value[key];
        return (
          <PressFeedback key={key} kind="card" haptic="selection" accessibilityLabel={label} accessibilityHint={detail}
            {...choiceProps('checkbox', on, () => change({ [key]: !on }))}
            {...(Platform.OS === 'web' ? { 'aria-describedby': `${id}-${key}` } : {})}
            style={[styles.tile, !large && styles.half, { backgroundColor: on ? theme.soft : crew.color.sand }]}>
            <View style={styles.top}>
              <Glyph name={icon} size={24} color={theme.action} />
              <Track theme={theme} on={on} />
            </View>
            <Words theme={theme} role="strong">{label}</Words>
            <View nativeID={`${id}-${key}`}><Words theme={theme} role="note" color={theme.muted}>{detail}</Words></View>
          </PressFeedback>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: v3.space.s12 },
  stacked: { flexDirection: 'column' },
  tile: { borderRadius: crew.radius.card, paddingHorizontal: v3.space.s14, paddingTop: v3.space.s12, paddingBottom: v3.space.s14, gap: v3.space.s2 },
  half: { flex: 1 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: v3.space.s6 },
});
