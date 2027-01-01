// The pieces of the chat: your words with what was understood lit up, the box you type in and the button you talk with,
// and a row that can be changed where it stands.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../../variants/a/art';
import { IS_WEB, t, useInputType } from '../../variants/a/theme';
import { k, skin } from '../../variants/d/tokens';
import { Link, Pill, Push, Txt, useRoomy } from '../../variants/d/ui';
import type { Row } from './about';
import type { Light } from './listen';
import type { Known } from './model';
import { c, hue } from './tokens';

export const MicGlyph = ({ size = c.micIcon, color = skin.onAction }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24"><Path d="M12 3.200C10.200 3.200 8.800 4.600 8.800 6.400V11.600C8.800 13.400 10.200 14.800 12 14.800C13.800 14.800 15.200 13.400 15.200 11.600V6.400C15.200 4.600 13.800 3.200 12 3.200Z" fill={color} /><Path d="M5.800 11.400C5.800 15 8.500 17.800 12 17.800C15.500 17.800 18.200 15 18.200 11.400M12 17.800V21" stroke={color} strokeWidth={2.2} strokeLinecap="round" fill="none" /></Svg>
);

/** Your own words, with every stretch that was understood lit up. */
export function Lit({ words, lights, role = 'body', lines }: { words: string; lights: readonly Light[]; role?: 'body' | 'sectionTitle'; lines?: number }) {
  const bits: { text: string; lit: boolean }[] = []; let at = 0;
  for (const l of lights) { if (l.start > at) bits.push({ text: words.slice(at, l.start), lit: false }); bits.push({ text: words.slice(l.start, l.end), lit: true }); at = l.end; }
  if (at < words.length) bits.push({ text: words.slice(at), lit: false });
  return <Txt role={role} numberOfLines={lines}>{bits.map((b, i) => (b.lit ? <Txt key={i} role={role} style={s.lit}>{b.text}</Txt> : b.text))}</Txt>;
}
/** A short quote of theirs, lit the same way. */
export const Yours = ({ children }: { children: string }) => <Txt role="body"><Txt role="body" style={s.lit}>{`“${children}”`}</Txt></Txt>;

/** A field set in the page's own type, so changing words feels like changing the page. */
export function Field({ value, onChange, label, role = 'body', autoFocus, onSubmit, placeholder, onFocus, onBlur, style, testID, lines = 1, most }: {
  value: string; onChange: (x: string) => void; label: string; role?: 'body' | 'sectionTitle' | 'pageTitle'; autoFocus?: boolean; onSubmit?: () => void; placeholder?: string; onFocus?: () => void; onBlur?: () => void; style?: StyleProp<ViewStyle>; testID?: string; lines?: number; most?: number;
}) {
  const { style: type, scaling } = useInputType(role), [high, setHigh] = useState(0), least = (type.lineHeight ?? 0) * lines;
  const ref = useRef<TextInput | null>(null);
  // On the web a text area never shrinks back by itself.
  useEffect(() => { if (value === '') setHigh(0); }, [value]);
  return (
    <TextInput ref={ref} testID={testID} accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={skin.soft} multiline autoFocus={autoFocus} onFocus={onFocus} onBlur={onBlur} {...scaling}
      onContentSizeChange={(e) => setHigh(e.nativeEvent.contentSize.height)} submitBehavior={onSubmit ? 'blurAndSubmit' : undefined} onSubmitEditing={onSubmit} scrollEnabled={!!most && high > most}
      onKeyPress={(e) => { const key = e.nativeEvent as unknown as { key: string; shiftKey?: boolean }; if (IS_WEB && onSubmit && key.key === 'Enter' && !key.shiftKey) { e.preventDefault(); onSubmit(); } }}
      style={[type, s.input, { minHeight: least, height: Math.min(most ?? Infinity, Math.max(least, high)) }, style as object, Platform.OS === 'web' ? WEB_INPUT : null]} />
  );
}
const WEB_INPUT = { outlineStyle: 'none', resize: 'none' } as object;

/** Typing and talking side by side, always there and the same size. */
export function Composer({ value, onChange, onSend, onTalk, onFocus, hint = 'Type here', disabled }: { value: string; onChange: (x: string) => void; onSend: () => void; onTalk: () => void; onFocus?: () => void; hint?: string; disabled?: boolean }) {
  const roomy = useRoomy(), [on, setOn] = useState(false), ready = value.trim() !== '';
  return (
    <View style={[s.composer, roomy && s.composerRoomy]} testID="on20-composer">
      <View style={[s.box, roomy && s.boxRoomy, on && s.boxOn]}>
        <Field testID="on20-type" value={value} onChange={onChange} label={hint} placeholder={hint} most={c.fieldMost} onSubmit={ready ? onSend : undefined} onFocus={() => { setOn(true); onFocus?.(); }} onBlur={() => setOn(false)} style={s.boxInput} />
        {ready ? <Pressable testID="on20-send" accessibilityRole="button" accessibilityLabel="Send" disabled={disabled} onPress={onSend} style={({ pressed }) => [s.send, pressed && s.pressed]}><Icon name="send" size={k.iconSmall} color={skin.onAction} /></Pressable> : null}
      </View>
      <Pressable testID="on20-talk" accessibilityRole="button" accessibilityLabel="Talk instead of typing" onPress={onTalk} style={({ pressed }) => [s.talk, pressed && s.pressed]}>
        <MicGlyph /><Txt role="button" maxFontSizeMultiplier={1.5} style={s.onAction}>Talk</Txt>
      </Pressable>
    </View>
  );
}

/** How much is covered, as eight small steps. */
export function Meter({ done, of }: { done: number; of: number }) {
  return <View style={s.meter} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{Array.from({ length: of }, (_, i) => <View key={i} style={[s.meterStep, i < done && s.meterDone]} />)}</View>;
}

/** One thing known about you. Tap it and it opens where it stands: your words, and the choices that go with it. */
export function AboutRow({ row, open, known, onOpen, onClose, onWords, onPick, onRemove, fresh, last }: {
  row: Row; open: boolean; known: Known; onOpen: () => void; onClose: () => void; /** False when nothing was understood. */ onWords: (words: string) => boolean; onPick: (next: Known) => void; onRemove: (next: Known) => void; /** Just learned. */ fresh?: boolean; last?: boolean;
}) {
  const start = row.said ?? (row.topic === 'moves' || row.id.startsWith('passed:') || row.id === 'nothing' ? '' : row.title), [words, setWords] = useState(start), [lost, setLost] = useState(false);
  useEffect(() => { if (open) { setWords(start); setLost(false); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = () => { if (words.trim() === '' || words.trim() === start) { onClose(); return; } if (onWords(words.trim())) onClose(); else setLost(true); };
  const body = (
    <>
      <View style={s.rowHead}>
        <Txt role="bodyStrong" style={s.shrink}>{row.title}</Txt>
        {open ? null : <Txt role="meta" style={s.change}>{row.id.startsWith('passed:') ? 'Add' : 'Change'}</Txt>}
      </View>
      {row.state ? <Txt role="body" style={s.soft}>{row.state}</Txt> : null}
      {!open && row.said && row.topic !== 'wants' ? <Yours>{row.said}</Yours> : null}
      {row.does ? <View style={s.does}><View style={[s.mark, row.heed && s.markHeed]} /><Txt role="meta" style={[s.fill, row.heed ? s.heed : s.soft]}>{row.does}</Txt></View> : null}
    </>
  );
  if (!open) return <Pressable testID={`on20-row-${row.id}`} accessibilityRole="button" accessibilityHint="Opens this to change it" onPress={onOpen} style={({ pressed }) => [s.row, last && s.rowLast, fresh && s.rowFresh, pressed && s.faded]}>{body}</Pressable>;
  const typed = row.id !== 'fine';
  return (
    <View testID={`on20-open-${row.id}`} style={[s.row, s.rowOpen]}>
      {body}
      {typed ? <View style={s.editBox}><Field testID="on20-row-words" value={words} onChange={(x) => { setWords(x); setLost(false); }} label={`Your words about: ${row.title}`} placeholder="Say it your way" autoFocus={!row.choices.length} onSubmit={save} /></View> : null}
      {lost ? <Txt role="meta" accessibilityLiveRegion="polite" style={s.heed}>I didn’t follow that, so I’ve changed nothing. Could you say it another way?</Txt> : null}
      {row.choices.map((choice) => (
        <View key={choice.name} style={s.choice} accessibilityRole={choice.many ? undefined : 'radiogroup'} accessibilityLabel={choice.name}>
          {row.choices.length > 1 || choice.many ? <Txt role="meta" style={s.soft}>{choice.name}</Txt> : null}
          <View style={s.pills}>{choice.options.map((o) => <Pill key={o.id} testID={`on20-pick-${o.id}`} label={o.label} selected={o.on} onPress={() => onPick(choice.pick(known, o.id))} />)}</View>
        </View>
      ))}
      <View style={s.editEnd}>
        <Push small label="Done" onPress={typed ? save : onClose} testID="on20-row-done" />
        {row.remove ? <Link label="Remove" onPress={() => onRemove(row.remove!(known))} testID="on20-row-remove" /> : null}
      </View>
    </View>
  );
}

/** A heading with a fine rule, for the parts of a page. */
export const Part = ({ title, aside, children }: { title: string; aside?: string; children: ReactNode }) => (
  <View style={s.part}><View style={s.partHead}><Txt role="sectionTitle" accessibilityRole="header" style={s.shrink}>{title}</Txt>{aside ? <Txt role="meta" style={s.soft}>{aside}</Txt> : null}</View>{children}</View>
);

const s = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexShrink: 1 }, soft: { color: skin.soft }, heed: { color: hue.heedInk }, faded: { opacity: k.faded }, pressed: { transform: [{ scale: k.pressed }] }, onAction: { color: skin.onAction },
  lit: { backgroundColor: hue.yours, color: hue.yoursInk },
  input: { color: skin.ink, padding: 0, width: '100%', textAlignVertical: 'top' },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: t.space.s8, paddingHorizontal: k.gutter, paddingTop: t.space.s8, paddingBottom: t.space.s8, backgroundColor: skin.panel, borderTopWidth: c.rule, borderTopColor: skin.line }, composerRoomy: { flexDirection: 'column', alignItems: 'stretch' },
  box: { flex: 1, minHeight: c.field, flexDirection: 'row', alignItems: 'flex-end', gap: t.space.s8, borderRadius: k.radius, borderWidth: c.line, borderColor: skin.soft, backgroundColor: hue.field, paddingLeft: t.space.s20, paddingRight: t.space.s8 }, boxRoomy: { flex: 0 }, boxOn: { borderColor: skin.action, borderWidth: c.heavy },
  boxInput: { flex: 1, marginVertical: t.space.s16 }, send: { width: c.send, height: c.send, borderRadius: k.radius, backgroundColor: skin.action, alignItems: 'center', justifyContent: 'center', marginBottom: c.gap },
  talk: { minHeight: c.mic, borderRadius: k.radius, backgroundColor: skin.action, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: t.space.s4, paddingLeft: t.space.s16, paddingRight: t.space.s20 },
  meter: { flexDirection: 'row', gap: c.meterGap }, meterStep: { width: c.meterWide, height: c.meter, borderRadius: k.radius, backgroundColor: skin.quietLip }, meterDone: { backgroundColor: skin.action },
  row: { paddingVertical: t.space.s12, gap: t.space.s2, borderBottomWidth: c.rule, borderBottomColor: skin.line, minHeight: k.target }, rowLast: { borderBottomWidth: 0 }, rowFresh: {}, rowOpen: { backgroundColor: skin.quiet, borderRadius: k.blob, paddingHorizontal: t.space.s16, paddingVertical: t.space.s16, marginVertical: t.space.s8, borderBottomWidth: 0, gap: t.space.s8 },
  rowHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: t.space.s12 }, change: { color: skin.action }, does: { flexDirection: 'row', alignItems: 'baseline', gap: t.space.s8, marginTop: t.space.s2 }, mark: { width: k.pageDot, height: k.pageDot, borderRadius: k.radius, backgroundColor: skin.action }, markHeed: { backgroundColor: skin.coral },
  editBox: { backgroundColor: hue.field, borderRadius: t.space.s16, borderWidth: c.line, borderColor: skin.soft, paddingHorizontal: t.space.s16, paddingVertical: t.space.s12 }, choice: { gap: t.space.s8 }, pills: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s8 }, editEnd: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: t.space.s20 },
  part: { marginTop: t.space.s24 }, partHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: t.space.s12 },
});
