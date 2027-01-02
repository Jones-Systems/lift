// What goes on the picture and what stays off it, always said in one plain line, and the switches that change it.
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import type { Theme } from '../../contract';
import { choiceProps } from '../../groups/choices';
import { crew } from './crew.tokens';
import { useRoom } from './DirectoryFrame';
import { voice, Words } from './lettering';
import { out } from './outside.tokens';
import { OutsideGlyph, type OutsideGlyphName } from './OutsideGlyph';
import { contentsOf, nameMost, wordsMost, type Detail, type Shown } from './OutsideModel';
import { ShareToggle } from './ShareParts';

const { page } = out;
const switches: Record<Detail, { label: string; spoken: string }> = {
  reps: { label: 'Reps', spoken: 'Put the reps on the picture' }, weights: { label: 'Weights', spoken: 'Put the weights on the picture' },
  minutes: { label: 'Time', spoken: 'Put how long it took on the picture' }, day: { label: 'Date', spoken: 'Put the date on the picture' },
  name: { label: 'Name', spoken: 'Put your name on the picture' },
};

/** The contents, in full, every time. Turning on something personal adds who could see it. */
export function Contents({ theme, shown, may, steady }: {
  theme: Theme; shown: Shown; may: readonly Detail[];
  /** Keeps its height while the switches above it are being used, so nothing moves under a finger. */
  steady: boolean;
}) {
  const { on, off, personal } = contentsOf(shown, may);
  return (
    <View accessibilityLiveRegion="polite" aria-live="polite" style={styles.contents}>
      <Words theme={theme} role="note" color={theme.muted}>
        <Words theme={theme} role="noteStrong">In it: </Words>{on}.{off ? <><Words theme={theme} role="noteStrong"> Left out: </Words>{off}.</> : ' Nothing is left out.'}
      </Words>
      {(!!personal || steady) && (
        <View style={[styles.seen, steady && styles.steady]}>
          <View style={styles.seenIcon}><Icon name={personal ? 'eye' : 'eye-off'} size={18} color={personal ? theme.accent : theme.muted} /></View>
          <Words theme={theme} role="note" color={personal ? theme.accent : theme.muted} style={styles.shrink}>
            {personal ? `Anyone who gets this picture can see your ${personal}, and can pass it on.` : 'Nothing personal is on it yet. Health details and check-ins never can be.'}
          </Words>
        </View>
      )}
    </View>
  );
}

function Field({ theme, label, value, change, most, testID }: { theme: Theme; label: string; value: string; change(text: string): void; most: number; testID: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <TextInput value={value} onChangeText={change} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} maxLength={most} accessibilityLabel={label}
      placeholder={label} placeholderTextColor={theme.muted} testID={testID} returnKeyType="done"
      style={[voice(theme, 'body'), styles.field, { backgroundColor: theme.card, borderColor: focused ? theme.action : crew.color.sandDeep }, focused && styles.focus]} />
  );
}

export function Details({ theme, may, on, flip, words, setWords, name, setName }: {
  theme: Theme; may: readonly Detail[]; on: readonly Detail[]; flip(detail: Detail, on: boolean): void;
  words: string; setWords(text: string): void; name: string; setName(text: string): void;
}) {
  // Very large text gives each switch its own line, so no word is ever split.
  const alone = useRoom().scale > 1.6 && styles.alone;
  return (
    <View style={styles.details}>
      <View style={styles.switches}>
        {may.map(detail => (
          <View key={detail} style={[styles.switch, alone]}>
            <ShareToggle theme={theme} {...switches[detail]} on={on.includes(detail)} change={next => flip(detail, next)} />
          </View>
        ))}
        {on.includes('name') && <View style={[styles.switch, alone]}><Field theme={theme} label="Name to show" value={name} change={setName} most={nameMost} testID="outside-name" /></View>}
      </View>
      <Field theme={theme} label="Add a few words of your own" value={words} change={setWords} most={wordsMost} testID="outside-words" />
    </View>
  );
}

/** Two or three small pictures of a choice, side by side. */
export function Picks<T extends OutsideGlyphName>({ theme, label, items, selected, choose }: {
  theme: Theme; label: string; items: readonly { id: T; label: string }[]; selected: T; choose(id: T): void;
}) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.picks, { backgroundColor: theme.card }]}>
      {items.map(item => {
        const on = item.id === selected;
        return (
          <PressFeedback key={item.id} accessibilityLabel={item.label} {...choiceProps('radio', on, () => choose(item.id))}
            style={[styles.pick, on && { backgroundColor: theme.soft }]}>
            <OutsideGlyph name={item.id} color={on ? theme.action : theme.muted} />
          </PressFeedback>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  shrink: { flexShrink: 1, minWidth: 0 },
  contents: { gap: page.gapSmall },
  seen: { flexDirection: 'row', gap: page.gapSmall },
  steady: { minHeight: page.twoLines },
  seenIcon: { paddingTop: page.line },
  details: { gap: page.gapRow },
  switches: { flexDirection: 'row', flexWrap: 'wrap', gap: page.gapRow },
  switch: { flexGrow: 1, flexBasis: page.half },
  alone: { flexBasis: page.full },
  field: { minHeight: page.row, borderRadius: page.pill, borderWidth: page.line, paddingHorizontal: page.pad + page.gapSmall },
  // The border itself shows the focus.
  focus: { outlineStyle: 'solid', outlineWidth: 0, borderWidth: page.lineOn },
  picks: { flexDirection: 'row', borderRadius: page.pill },
  pick: { width: page.icon, height: page.icon, borderRadius: page.icon / 2, alignItems: 'center', justifyContent: 'center' },
});
