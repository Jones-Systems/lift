// The few parts every version is made of: words, one main button, quiet word buttons, a stepper, and colour that changes
// without hurry.
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { clock, load, moveOf, stepOf, words } from './model';
import { STATE_WORD, type Palette, type Tone } from './palette';
import { Session, useX } from './session';
import { U } from './tokens';

export const SERIF = 'Newsreader300', BOOK = 'Newsreader400', MEDIUM = 'Newsreader500', ITALIC = 'Newsreader400Italic', LIGHT_ITALIC = 'Newsreader300Italic', TEXT = 'AtkinsonNext400', STRONG = 'AtkinsonNext600';
const FACES = { serif: SERIF, book: BOOK, medium: MEDIUM, italic: ITALIC, lightItalic: LIGHT_ITALIC, text: TEXT, strong: STRONG } as const;
export type Face = keyof typeof FACES;

/** Reading sizes follow the reader's setting closely; large lettering is already large and grows less. */
export const grow = (size: number, scale: number): number => Math.round(size * (size <= 20 ? 1 + (scale - 1) * 0.55 : size <= 48 ? 1 + (scale - 1) * 0.28 : 1 + (scale - 1) * 0.08));
/** Web and new React Native both read these; elsewhere the change is simply immediate. */
export const ease = (what: string, ms: number, calm: boolean): ViewStyle => (calm ? {} : { transitionProperty: what, transitionDuration: `${ms}ms`, transitionTimingFunction: 'cubic-bezier(.45,.05,.25,1)' } as unknown as ViewStyle);
export const SLOW = 1100;

export function T({ size = 18, face = 'text', color, lh, center, style, header, children, ...rest }: TextProps & { size?: number; face?: Face; color?: string; lh?: number; center?: boolean; header?: boolean; children?: ReactNode }) {
  const x = useX(), fs = grow(size, x.scale), serif = face !== 'text' && face !== 'strong';
  return (
    <Text {...rest} allowFontScaling={false} accessibilityRole={header ? 'header' : rest.accessibilityRole}
      style={[{ fontFamily: FACES[face], fontSize: fs, lineHeight: Math.round(fs * (lh ?? (size >= 90 ? 0.98 : size >= 30 ? 1.18 : serif ? 1.32 : 1.42))), color: color ?? x.tone.ink, textAlign: center ? 'center' : undefined, letterSpacing: size >= 60 ? -fs * 0.02 : size >= 30 ? -fs * 0.008 : 0, fontVariant: ['lining-nums', 'tabular-nums'] }, ease('color', SLOW, x.calm) as TextStyle, style]}>
      {children}
    </Text>
  );
}

export function Btn({ label, onPress, tone, line, big, hint, id, style }: { label: string; onPress: () => void; tone?: Tone; line?: boolean; big?: boolean; hint?: string; id?: string; style?: StyleProp<ViewStyle> }) {
  const x = useX(), c = tone ?? x.tone;
  return (
    <Pressable testID={id} onPress={onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint}
      style={({ pressed }) => [k.btn, { minHeight: big ? 76 : 60, backgroundColor: line ? 'transparent' : c.button, borderColor: line ? c.ink : c.button, opacity: pressed ? 0.82 : 1 }, ease('background-color,border-color', SLOW, x.calm), style]}>
      <T size={big ? 23 : 20} face="medium" color={line ? c.ink : c.onButton} center>{label}</T>
    </Pressable>
  );
}
/** A quiet button that is only a word. */
export function Word({ label, onPress, color, id, style, size = 17, hint }: { label: string; onPress: () => void; color?: string; id?: string; style?: StyleProp<ViewStyle>; size?: number; hint?: string }) {
  const x = useX();
  return (
    <Pressable testID={id} onPress={onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} hitSlop={6} style={({ pressed }) => [k.word, { opacity: pressed ? 0.6 : 1 }, style]}>
      <T size={size} face="strong" color={color ?? x.tone.ink} style={[k.under, { textDecorationColor: x.tone.hair }]}>{label}</T>
    </Pressable>
  );
}
/** Less, the value, more. Its parts never move, whatever the value says. */
export function Stepper({ name, value, unit, less, more, tone, size = 34, id, style, plain, words: isWord }: { plain?: boolean; /** The value is a word, not a number. */ words?: boolean; name: string; value: string; unit?: string; less?: () => void; more?: () => void; tone?: Tone; size?: number; id?: string; style?: StyleProp<ViewStyle> }) {
  const x = useX(), c = tone ?? x.tone;
  const round = (sign: '−' | '+', act: () => void) => (
    <Pressable testID={id ? `${id}-${sign === '+' ? 'more' : 'less'}` : undefined} onPress={act} accessibilityRole="button" accessibilityLabel={`${sign === '+' ? 'More' : 'Less'} ${name}`} style={({ pressed }) => [k.round, { borderColor: plain ? 'transparent' : c.hair, backgroundColor: pressed ? c.hair : 'transparent' }]}>
      <T size={plain ? 32 : 24} face={plain ? 'serif' : 'book'} color={c.ink} lh={1.1}>{sign}</T>
    </Pressable>
  );
  return (
    <View style={[k.stepper, style]} accessibilityLabel={`${name}: ${value} ${unit ?? ''}`}>
      {less ? round('−', less) : null}
      <View style={k.value}>
        <T size={isWord ? 20 : size} face="book" color={c.ink} center lh={1.05} numberOfLines={1}>{value}</T>
        {unit ? <T size={16} color={c.soft} center lh={1.2}>{unit}</T> : null}
      </View>
      {more ? round('+', more) : null}
    </View>
  );
}
/** The repetitions and the weight of the set, side by side in one fixed row. Bodyweight has nothing to change. */
export function SetControls({ tone, stack, size, plain }: { tone?: Tone; stack?: boolean; size?: number; plain?: boolean }) {
  const { s, go } = useX(), m = moveOf(s);
  return (
    <View style={stack ? k.stack : k.pair}>
      <Stepper id="reps" name="repetitions" value={String(s.reps)} unit={m.each ? 'each leg' : 'reps'} less={() => go({ type: 'reps', by: -1 })} more={() => go({ type: 'reps', by: 1 })} tone={tone} size={size} plain={plain} style={k.half} />
      {s.weight === null
        ? <Stepper name="weight" value="Bodyweight" words tone={tone} size={size} plain={plain} style={k.half} />
        : <Stepper id="weight" name="weight" value={String(s.weight)} unit="lb each" less={() => go({ type: 'weight', by: -5 })} more={() => go({ type: 'weight', by: 5 })} tone={tone} size={size} plain={plain} style={k.half} />}
    </View>
  );
}
/** The same two controls as two lines of words, for a narrow page. */
export function SetRows({ tone }: { tone: Tone }) {
  const { s, go, scale } = useX(), m = moveOf(s);
  const row = (name: string, value: string, unit: string, change?: (by: number) => void) => (
    <View style={k.line}>
      <View style={k.said}><T size={30} face="book" color={tone.ink} lh={1.1}>{value}</T><T size={17} color={tone.soft}>{unit}</T></View>
      {change ? <Stepper id={name === 'weight' ? 'weight' : 'reps'} name={name} value="" tone={tone} less={() => change(-1)} more={() => change(1)} style={k.close} /> : null}
    </View>
  );
  return (
    <View style={k.rows}>
      {row('repetitions', String(s.reps), !m.each ? 'repetitions' : scale > 1 ? 'each leg' : m.each, (by) => go({ type: 'reps', by }))}
      {s.weight === null ? row('weight', 'Bodyweight', '') : row('weight', String(s.weight), 'lb each', (by) => go({ type: 'weight', by: by * 5 }))}
    </View>
  );
}
/** A very large number that sits close to the words above and below it. */
export function Big({ size, children, id, color }: { size: number; children: ReactNode; id?: string; color?: string }) {
  return <T size={size} face="serif" color={color} lh={0.8} testID={id} style={{ marginTop: Math.round(size * 0.09), marginBottom: Math.round(size * -0.1), marginLeft: Math.round(size * -0.03) }}>{children}</T>;
}
/** What just changed, with Undo beside it. It keeps its line even when there is nothing to say. */
export function Said({ color, center, keep = true }: { color?: string; center?: boolean; keep?: boolean }) {
  const { s, go, tone } = useX();
  if (!s.said) return keep ? <View style={k.said} /> : null;
  return (
    <View accessibilityLiveRegion="polite" style={[k.said, center && k.mid]}>
      <T size={17} color={color ?? tone.soft}>{s.said}</T>
      <Word id="undo" label="Undo" color={color} onPress={() => go({ type: 'undo' })} />
    </View>
  );
}
/** The line at the very top: what is happening, in words, and the choice of light. */
export function TopLine({ color, left }: { color?: string; left?: string }) {
  const { key, light, setLight, tone } = useX();
  return (
    <View style={k.top}>
      <T size={17} face="strong" color={color ?? tone.soft} style={k.shrink}>{left ?? STATE_WORD[key]}</T>
      <Word id="light" label={light === 'day' ? 'Full color' : 'Daylight'} color={color ?? tone.ink} size={16} hint="Changes how strong the colors are" onPress={() => setLight(light === 'day' ? 'full' : 'day')} />
    </View>
  );
}
/** The words for the main button in each state, and what it does. */
export function useMain(): { label: string; act: () => void } {
  const { s, go } = useX();
  if (s.held) return { label: 'Continue', act: () => go({ type: 'resume' }) };
  switch (s.phase) {
    case 'today': return { label: s.saved ? 'Do it again' : 'Get ready', act: () => go({ type: 'prepare' }) };
    case 'ready': return { label: 'Start the set', act: () => go({ type: 'start' }) };
    case 'work': return { label: `Save ${words(s.reps)}`, act: () => go({ type: 'log' }) };
    case 'rest': return { label: 'I am ready now', act: () => go({ type: 'next' }) };
    case 'done': return { label: 'Save and close', act: () => go({ type: 'save' }) };
  }
}
export const setLine = (x: ReturnType<typeof useX>): string => { const m = moveOf(x.s), st = stepOf(x.s); return `Set ${st.set} of ${m.sets}`; };
export const loadLine = (x: ReturnType<typeof useX>): string => load(x.s.weight);
export { clock };
/** Gives everything inside it other colours, so a version can be painted differently without other parts. */
export function Look({ full, day, children }: { full: Palette; day: Palette; children: ReactNode }) {
  const x = useX(), palette = x.light === 'day' ? day : full;
  return <Session.Provider value={{ ...x, palette, tone: palette[x.key] }}>{children}</Session.Provider>;
}

/** A question with two or three answers to tap, and a place to write. */
export function Ask({ question, answers, onAnswer, tone, id = 'ask', place = 'Or write it here' }: { question: string; answers: readonly string[]; onAnswer: (text: string) => void; tone?: Tone; id?: string; place?: string }) {
  const x = useX(), c = tone ?? x.tone, [text, setText] = useState('');
  return (
    <View style={k.ask}>
      <T size={24} face="book" color={c.ink}>{question}</T>
      <View style={k.answers}>
        {answers.map((a, i) => (
          <Pressable key={a} testID={`${id}-${i}`} onPress={() => onAnswer(a)} accessibilityRole="button" accessibilityLabel={a} style={({ pressed }) => [k.answer, { borderColor: c.ink, opacity: pressed ? 0.6 : 1 }]}><T size={18} face="strong" color={c.ink}>{a}</T></Pressable>
        ))}
      </View>
      <View style={[k.write, { borderColor: c.hair }]}>
        <TextInput testID={`${id}-text`} value={text} onChangeText={setText} placeholder={place} placeholderTextColor={c.soft} accessibilityLabel={question} onSubmitEditing={() => { if (text.trim()) onAnswer(text.trim()); }}
          style={[k.input, { color: c.ink, fontSize: grow(18, x.scale), fontFamily: TEXT }]} />
        {text.trim() ? <Word label="Send" color={c.ink} onPress={() => onAnswer(text.trim())} /> : null}
      </View>
    </View>
  );
}

export const k = StyleSheet.create({
  btn: { borderRadius: U.u32, borderWidth: U.line, paddingHorizontal: U.u24, paddingVertical: U.u10, alignItems: 'center', justifyContent: 'center' },
  word: { minWidth: U.u44, minHeight: U.u44, justifyContent: 'center' }, under: { textDecorationLine: 'underline' },
  stepper: { minHeight: U.u52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  round: { width: U.u46, height: U.u46, borderRadius: U.u23, borderWidth: U.line, alignItems: 'center', justifyContent: 'center' },
  value: { flex: 1, alignItems: 'center' }, line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: U.u48 }, rows: { gap: U.u6 }, close: { width: U.u104 },
  pair: { flexDirection: 'row', gap: U.u14 }, stack: { gap: U.u14 }, half: { flex: 1 },
  said: { minHeight: U.u44, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: U.u12 }, mid: { justifyContent: 'center' },
  shrink: { flexShrink: 1 },
  top: { flexDirection: 'row', gap: U.u12, justifyContent: 'space-between', alignItems: 'center', minHeight: U.u44 },
  ask: { gap: U.u14 }, answers: { gap: U.u10, alignItems: 'flex-start' }, answer: { minHeight: U.u48, borderRadius: U.u24, borderWidth: U.line, paddingHorizontal: U.u20, paddingVertical: U.u8, justifyContent: 'center' },
  write: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: U.line, minHeight: U.u52, gap: U.u12 }, input: { flex: 1, minHeight: U.u48, paddingVertical: U.u8, minWidth: 0 },
});
