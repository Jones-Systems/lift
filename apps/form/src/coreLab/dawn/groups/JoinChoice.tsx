import { useId } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import type { Theme } from '../../contract';
import { choiceProps } from '../../groups/choices';
import { Tick, Type } from '../../kit';
import { crew } from './crew.tokens';
import { useRoom } from './DirectoryFrame';
import { Glyph, type GlyphName } from './DirectoryGlyph';

const ways: { quiet: boolean; title: string; text: string; icon: GlyphName }[] = [
  { quiet: false, title: 'Join in', text: 'Say hello or cheer when you like.', icon: 'message-circle' },
  { quiet: true, title: 'Just read', text: 'Completely fine, for as long as you like.', icon: 'book' },
];

/** Two ways to be here, drawn as equals. Either can change later in Manage. */
export function JoinChoice({ theme, quiet, choose, label }: { theme: Theme; quiet: boolean; choose(quiet: boolean): void; label: string }) {
  const { large, narrow } = useRoom();
  const id = useId().replace(/[^A-Za-z0-9_-]/g, '');
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.row, large && styles.stacked]}>
      {ways.map(way => {
        const on = way.quiet === quiet;
        return (
          <PressFeedback key={way.title} kind="card" haptic="selection" accessibilityLabel={way.title} accessibilityHint={way.text}
            {...(Platform.OS === 'web' ? { 'aria-describedby': `${id}-${way.icon}` } : {})}
            {...choiceProps('radio', on, () => choose(way.quiet))}
            style={[styles.way, !large && styles.half, { backgroundColor: on ? theme.soft : crew.color.sand, borderColor: on ? theme.action : v3.color.transparent }]}>
            <View style={styles.top}>
              {!narrow && <Glyph name={way.icon} size={22} color={theme.action} />}
              <Type theme={theme} role="strong" style={styles.title}>{way.title}</Type>
              <Tick theme={theme} checked={on} />
            </View>
            <View nativeID={`${id}-${way.icon}`}><Type theme={theme} role="caption" color={theme.muted}>{way.text}</Type></View>
          </PressFeedback>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: v3.space.s12 },
  stacked: { flexDirection: 'column' },
  way: { borderRadius: crew.radius.card, borderWidth: v3.stroke.focus, paddingHorizontal: v3.space.s10, paddingVertical: v3.space.s10, gap: v3.space.s4 },
  half: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s6 },
  title: { flex: 1 },
});
