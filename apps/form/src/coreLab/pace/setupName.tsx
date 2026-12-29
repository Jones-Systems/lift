import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { p, Txt } from './kit';
import { u } from './setup.tokens';
import { Fresh } from './setupParts';
import { previewText } from './textSize';

export function NameInput({ name, change, next }: { name: string; change(name: string): void; next?(): void }) {
  const [focused, setFocused] = useState(false);
  return (
    <TextInput value={name} onChangeText={change} accessibilityLabel="Nickname, optional" testID="intake-name-field"
      autoCorrect={false} autoCapitalize="words" maxLength={32} placeholder="Nickname" placeholderTextColor={p.theme.muted} returnKeyType="done" onSubmitEditing={next}
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} maxFontSizeMultiplier={1.4}
      style={[s.input, { borderColor: focused ? p.theme.action : p.theme.line, fontSize: p.type.title[0] * Math.min(1.4, previewText) }]} />
  );
}

/** A nickname, and how it will read at the top of Today. */
export function NameAnswer({ name, change, next }: { name: string; change(name: string): void; next(): void }) {
  const shown = name.trim();
  return (
    <>
      <NameInput name={name} change={change} next={next} />
      <Txt role="detail" color={p.theme.muted}>Leave it blank if you’d rather not say.</Txt>
      <View style={s.hello}>
        <Txt role="detail" color={p.theme.muted}>On Today you’ll read</Txt>
        <Fresh on={shown ? 1 : 0}><Txt role="display">{shown ? `Good morning, ${shown}` : 'Good morning'}</Txt></Fresh>
      </View>
    </>
  );
}

const s = StyleSheet.create({
  input: {
    minHeight: p.size.big, minWidth: 0, borderRadius: p.radius.l, borderWidth: p.size.hair * 1.5, backgroundColor: p.theme.card, color: p.theme.ink,
    fontFamily: p.font.strong, paddingHorizontal: p.space.ml, paddingVertical: p.space.s, outlineWidth: 0,
  },
  hello: { paddingTop: p.space.xl, gap: p.space.xs },
});
