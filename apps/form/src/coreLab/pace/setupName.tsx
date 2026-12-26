import { useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';
import { p, Txt } from './kit';
import { Room, SunScene } from './setupParts';
import { u } from './setup.tokens';
import { previewText } from './textSize';

/** A nickname, in the lettering it will have on Today. The athlete nods when it is being written. */
export function NameField({ name, change, next }: { name: string; change(name: string): void; next(): void }) {
  const [focused, setFocused] = useState(false);
  return (
    <>
      <Room least={u.sun.least} most={u.sun.most}>{size => <SunScene {...size} reaction={Number(focused)} />}</Room>
      <TextInput value={name} onChangeText={change} accessibilityLabel="Nickname, optional" testID="intake-name-field"
        autoCorrect={false} autoCapitalize="words" maxLength={32} placeholder="Nickname" placeholderTextColor={p.theme.muted} returnKeyType="done" onSubmitEditing={next}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} maxFontSizeMultiplier={1.4}
        style={[s.input, { borderColor: focused ? p.theme.action : p.color.sky, fontSize: u.sun.name * Math.min(1.4, previewText) }]} />
      <Txt role="detail" color={p.theme.muted} center>Leave it blank if you’d rather not say.</Txt>
    </>
  );
}

const s = StyleSheet.create({
  input: {
    minHeight: p.size.big, minWidth: 0, borderRadius: p.radius.xl, borderWidth: p.size.ring, backgroundColor: p.theme.card, color: p.theme.ink,
    fontFamily: p.font.figure, textAlign: 'center', paddingHorizontal: p.space.l, paddingVertical: p.space.s,
  },
});
