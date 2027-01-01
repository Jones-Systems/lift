// Your own words, typed or spoken, edited right where they are: tap a word and the cursor lands there. Under them, in
// words and a tick, whether they have answered the question yet.
import { useState, type Ref } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';
import { Icon } from '../shared/icons';
import type { HeardNow } from './hear';
import { T, useTalk, useTypeScale } from './parts';
import { Mark } from './Sentence';
import { phrase, type Slot } from './told';
import { talkLayout as L, talkSpace as sp, talkStroke as stroke, talkType } from './tokens';

export function WordsBox({ value, onChange, onFocus, onBlur, placeholder, label, big, testID, inputRef }: {
  value: string; onChange: (text: string) => void; onFocus?: () => void; onBlur?: () => void; placeholder: string; label: string; /** Large words, for talking. */ big?: boolean; testID: string; inputRef?: Ref<TextInput>;
}) {
  const { c, forced, large } = useTalk();
  const role = big ? 'title' : 'body', { cap, ...spec } = talkType[role];
  const scale = useTypeScale(role);
  const [focused, setFocused] = useState(false);
  const face = { ...spec, fontSize: spec.fontSize * scale, lineHeight: spec.lineHeight * scale };
  const pencil = !!value && !focused;
  return (
    <View style={[s.box, big && s.bigBox, { backgroundColor: c.paper, borderColor: focused ? c.action : c.chipLine, borderWidth: focused ? stroke.strong + 0.5 : stroke.strong }]}>
      {/* The same words, unseen, give the box its height, so it grows with them and nothing scrolls out of sight. */}
      <T role={role} style={s.ghost} numberOfLines={big ? (large ? 4 : 5) : large ? 2 : 3} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{value ? `${value} ` : placeholder}</T>
      <TextInput ref={inputRef} testID={testID} value={value} onChangeText={(text) => onChange(text.replace(/\n/g, ' '))} multiline placeholder={placeholder} placeholderTextColor={c.soft} accessibilityLabel={label} accessibilityHint="Tap a word to change it"
        allowFontScaling={!forced} maxFontSizeMultiplier={cap / Math.min(scale, cap)} maxLength={400} submitBehavior="blurAndSubmit" returnKeyType="done"
        onKeyPress={(e) => { if (Platform.OS === 'web' && e.nativeEvent.key === 'Enter') { e.preventDefault(); (e.target as unknown as HTMLElement).blur?.(); } }}
        onFocus={() => { setFocused(true); onFocus?.(); }} onBlur={() => { setFocused(false); onBlur?.(); }}
        style={[s.input, face, { color: c.ink }]} />
      {pencil ? <View style={s.pencil} pointerEvents="none"><Icon name="pencil" size={sp.lg + 2} color={c.action} /></View> : null}
    </View>
  );
}

/** Received or not, always in words. */
export function Understood({ heard, missed, waiting }: { heard: HeardNow; missed: string; /** They are still speaking, so nothing has been missed yet. */ waiting?: boolean }) {
  const { c } = useTalk();
  const words = heard.slots.flatMap((slot): { slot: Slot; text: string }[] => { const text = phrase(slot, heard.told, true); return text ? [{ slot, text }] : []; });
  const got = heard.answers;
  return (
    <View style={s.words} testID="talk-heard" accessibilityLiveRegion="polite">
      <View style={s.state}><Icon name={got ? 'circle-check' : waiting ? 'mic' : 'info'} size={sp.xl} color={got ? c.action : c.soft} />
        <T role="smallStrong" color={got ? c.action : c.soft} style={s.shrink} testID={got ? 'talk-got' : 'talk-missed'}>{got ? 'We’ve got it' : words.length ? 'Noted, but this question is still open' : waiting ? 'Not answered yet' : missed}</T></View>
      {words.map((w) => <Mark key={w.slot} slot={w.slot} text={w.text} />)}
      {heard.note ? <T role="small">{heard.note}</T> : null}
    </View>
  );
}

const s = StyleSheet.create({
  box: { flex: 1, minWidth: 0, minHeight: L.mic - sp.xs, borderRadius: L.radius.look, justifyContent: 'center' },
  bigBox: { flex: 0, flexBasis: 'auto', minHeight: L.mic * 1.6, justifyContent: 'flex-start' },
  ghost: { opacity: 0, paddingVertical: sp.md + 2, paddingLeft: sp.lg + 2, paddingRight: sp.xxl + sp.md, pointerEvents: 'none' },
  input: { ...StyleSheet.absoluteFill, paddingVertical: sp.md + 2, paddingLeft: sp.lg + 2, paddingRight: sp.xxl + sp.md, outlineStyle: 'none', borderWidth: 0, textAlignVertical: 'top', resize: 'none' } as object,
  pencil: { position: 'absolute', right: sp.md, top: sp.lg },
  words: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: sp.sm, rowGap: sp.xs },
  state: { flexDirection: 'row', alignItems: 'center', gap: sp.xs + 2, flexShrink: 1 },
  shrink: { flexShrink: 1 },
});
