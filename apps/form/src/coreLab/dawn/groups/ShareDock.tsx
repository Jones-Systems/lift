// What stays in reach at the foot of a page that sends something: a field for a few words, and the button that sends them.
// The words show up above it, in the place where they will stand.
import { useState, type ReactNode } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { Icon, type IconName } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import type { Theme } from '../../contract';
import { Action } from '../../kit';
import { useStudioFontScale } from '../../typeScale';
import { crew } from './crew.tokens';
import { voice, Words } from './lettering';
import { shareArt as art } from './workout.tokens';

export type DockWords = {
  value: string; change(text: string): void;
  /** What the field is for, spoken and shown while it is empty. */
  label: string; limit: number;
  /** Enter sends instead of starting a new line. */
  single?: boolean; focus(on: boolean): void; testID?: string;
};

export function ShareDock({ theme, words, button, icon, onPress, off, note, extra, compact = false, testID }: {
  theme: Theme; words?: DockWords; button: string; icon?: IconName; onPress(): void;
  /** Why the button can't be pressed yet. Given only when it can't. */
  off?: string; note?: ReactNode; extra?: ReactNode;
  /** With a keyboard up on a small phone, the button moves into the field's own row. */
  compact?: boolean; testID: string;
}) {
  const [focused, setFocused] = useState(false);
  const scale = useStudioFontScale();
  const focus = (on: boolean) => { setFocused(on); words?.focus(on); };
  const row = compact && !!words;
  const line = off ?? note;
  return (
    <View style={styles.dock}>
      {words && (
        <View style={styles.row}>
          <TextInput value={words.value} onChangeText={words.change} multiline={!words.single} maxLength={words.limit} testID={words.testID}
            accessibilityLabel={words.label} placeholder={words.label} placeholderTextColor={theme.muted}
            returnKeyType={words.single ? 'done' : undefined} onSubmitEditing={words.single && !off ? onPress : undefined}
            onFocus={() => focus(true)} onBlur={() => focus(false)} {...(Platform.OS === 'web' && !words.single && { rows: 1 })}
            style={[voice(theme, 'body'), styles.field, { maxHeight: art.field.tallest * Math.min(scale, 1.5) },
              { backgroundColor: theme.card, borderColor: focused ? theme.action : crew.color.sandDeep }]} />
          {row && (
            <PressFeedback accessibilityLabel={button} disabled={!!off} onPress={onPress} testID={`${testID}-confirm`}
              style={[styles.send, { backgroundColor: off ? theme.soft : theme.action }]}>
              <Icon name="send" size={21} color={off ? theme.muted : theme.onAction} />
            </PressFeedback>
          )}
        </View>
      )}
      {!row && <Action theme={theme} label={button} icon={icon} onPress={onPress} disabled={!!off} testID={`${testID}-confirm`} />}
      {!row && extra}
      {!row && !!line && (typeof line === 'string' ? <Words theme={theme} role="note" color={off ? theme.ink : theme.muted} style={styles.note}>{line}</Words> : line)}
    </View>
  );
}

// The border itself shows the focus.
const noOutline = Platform.OS === 'web' ? { outlineStyle: 'none' as never } : {};
const styles = StyleSheet.create({
  dock: { paddingTop: art.dockTop, paddingBottom: art.dockBottom, gap: art.dockTop },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: v3.space.s8 },
  field: { flex: 1, minWidth: 0, minHeight: art.field.height, borderRadius: art.field.radius, borderWidth: art.field.line, paddingHorizontal: art.field.pad,
    paddingVertical: art.field.top, ...noOutline },
  send: { width: art.field.height, height: art.field.height, borderRadius: art.field.radius, alignItems: 'center', justifyContent: 'center' },
  note: { textAlign: 'center' },
});
