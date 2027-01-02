// The pieces of the chat: your words with what was understood marked, the box you type in and the button you talk with,
// a row that can be changed where it stands, and the sheet. The app's own colors, type and controls throughout.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, ScrollView, TextInput, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import { IS_WEB, useInputType } from '../../../variants/a/theme';
import { Button, Chip, Chips, Icon, IconButton, Tap, Txt } from '../../kit';
import { makeStyles, motion, size, space, useLook } from '../../look';
import type { Row } from './about';
import type { Light } from './listen';
import type { Known } from './model';
import { z } from './tokens';

/** Your own words, with every stretch that was understood marked. */
/** In a browser, the space at the end of a line would be highlighted too. */
const WRAP = IS_WEB ? ({ whiteSpace: 'pre-line' } as object) : undefined;
export function Lit({ words, lights, role = 'body' }: { words: string; lights: readonly Light[]; role?: 'body' | 'sectionTitle' }) {
  const s = useStyles(), bits: { text: string; lit: boolean }[] = []; let at = 0;
  for (const l of lights) { if (l.start > at) bits.push({ text: words.slice(at, l.start), lit: false }); bits.push({ text: words.slice(l.start, l.end), lit: true }); at = l.end; }
  if (at < words.length) bits.push({ text: words.slice(at), lit: false });
  return <Txt role={role} style={WRAP}>{bits.map((b, i) => (b.lit ? <Txt key={i} role={role} style={s.lit}>{b.text}</Txt> : b.text))}</Txt>;
}
/** A short quote of theirs, marked the same way wherever it appears. */
export const Yours = ({ children }: { children: string }) => <Txt style={[useStyles().lit, WRAP]}>{`“${children}”`}</Txt>;

/** A field set in the page's own type, so changing words feels like changing the page. */
export function Words({ value, onChange, label, role = 'body', autoFocus, onSubmit, placeholder, onFocus, onBlur, style, testID, most }: {
  value: string; onChange: (x: string) => void; label: string; role?: 'body' | 'pageTitle'; autoFocus?: boolean; onSubmit?: () => void; placeholder?: string; onFocus?: () => void; onBlur?: () => void; style?: StyleProp<ViewStyle>; testID?: string; most?: number;
}) {
  const s = useStyles(), { c } = useLook(), { style: type, scaling } = useInputType(role), [high, setHigh] = useState(0), least = type.lineHeight ?? 0;
  // On the web a text area never shrinks back by itself.
  useEffect(() => { if (value === '') setHigh(0); }, [value]);
  return <TextInput testID={testID} accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={c.soft} multiline autoFocus={autoFocus} onFocus={onFocus} onBlur={onBlur} {...scaling}
    onContentSizeChange={(e) => setHigh(e.nativeEvent.contentSize.height)} submitBehavior={onSubmit ? 'blurAndSubmit' : undefined} onSubmitEditing={onSubmit} scrollEnabled={!!most && high > most}
    onKeyPress={(e) => { const key = e.nativeEvent as unknown as { key: string; shiftKey?: boolean }; if (IS_WEB && onSubmit && key.key === 'Enter' && !key.shiftKey) { e.preventDefault(); onSubmit(); } }}
    style={[type, s.input, { minHeight: least, height: Math.min(most ?? Infinity, Math.max(least, high)) }, style as object, IS_WEB ? BARE : null]} />;
}
const BARE = { outlineStyle: 'none', resize: 'none' } as object;

/** Typing and talking side by side, always there and the same size. */
export function Composer({ value, onChange, onSend, onTalk, onFocus, onBlur, hint = 'Type here', bare }: { /** Inside a page's own footer, which already has the line and the margins. */ bare?: boolean; value: string; onChange: (x: string) => void; onSend: () => void; onTalk: () => void; onFocus?: () => void; onBlur?: () => void; hint?: string }) {
  const s = useStyles(), [on, setOn] = useState(false), ready = value.trim() !== '';
  return <View style={[s.composer, bare && s.bare]} testID="on20-composer">
    <View style={[s.box, on && s.boxOn]}>
      <Words testID="on20-type" value={value} onChange={onChange} label={hint} placeholder={hint} most={z.most} onSubmit={ready ? onSend : undefined} onFocus={() => { setOn(true); onFocus?.(); }} onBlur={() => { setOn(false); onBlur?.(); }} style={s.boxInput} />
      {ready ? <Tap testID="on20-send" label="Send" onPress={onSend} style={s.send}><Icon name="send" tone="onAction" box={size.iconSmall} /></Tap> : null}
    </View>
    <Tap testID="on20-talk" label="Talk instead of typing" onPress={onTalk} style={s.talk} down={s.talkDown}><Icon name="mic" tone="onAction" /><Txt role="button" tone="onAction">Talk</Txt></Tap>
  </View>;
}

/** How much is covered, as eight small steps. */
export function Meter({ done, of }: { done: number; of: number }) {
  const s = useStyles();
  return <View style={s.meter} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{Array.from({ length: of }, (_, i) => <View key={i} style={[s.step, i < done && s.stepDone]} />)}</View>;
}

/** One thing known about you. Tap it and it opens where it stands: your words, and the choices that go with it. */
export function AboutRow({ row, open, known, onOpen, onClose, onWords, onPick, onRemove }: {
  row: Row; open: boolean; known: Known; onOpen: () => void; onClose: () => void; /** False when nothing was understood. */ onWords: (words: string) => boolean; onPick: (next: Known) => void; onRemove: (next: Known) => void;
}) {
  const s = useStyles(), start = row.said ?? (row.topic === 'moves' || row.id.startsWith('passed:') || row.id === 'nothing' ? '' : row.title), [words, setWords] = useState(start), [lost, setLost] = useState(false);
  useEffect(() => { if (open) { setWords(start); setLost(false); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = () => { if (words.trim() === '' || words.trim() === start) { onClose(); return; } if (onWords(words.trim())) onClose(); else setLost(true); };
  const body = <>
    <View style={s.rowHead}><Txt role="bodyStrong" style={s.shrink}>{row.title}</Txt>{open ? null : <Txt role="meta" tone="action">{row.id.startsWith('passed:') ? 'Add' : 'Change'}</Txt>}</View>
    {!open && row.said && row.topic !== 'wants' ? <Txt><Yours>{row.said}</Yours></Txt> : null}
    {row.state ? <Txt tone="soft">{row.state}</Txt> : null}
    {row.does ? <Txt role="meta" tone={row.heed ? 'care' : 'soft'}>{row.does}</Txt> : null}
  </>;
  if (!open) return <Tap testID={`on20-row-${row.id}`} hint="Opens this to change it" onPress={onOpen} style={s.row} down={s.rowDown}>{body}</Tap>;
  const typed = row.id !== 'fine';
  return <View testID={`on20-open-${row.id}`} style={[s.row, s.rowOpen]}>
    {body}
    {typed ? <View style={s.edit}><Words testID="on20-row-words" value={words} onChange={(x) => { setWords(x); setLost(false); }} label={`Your words about: ${row.title}`} placeholder="Say it your way" autoFocus={!row.choices.length} onSubmit={save} /></View> : null}
    {lost ? <Txt role="meta" tone="care" accessibilityLiveRegion="polite">I didn’t follow that, so I’ve changed nothing. Could you say it another way?</Txt> : null}
    {row.choices.map((choice) => <View key={choice.name} style={s.choice}>
      {row.choices.length > 1 || choice.many ? <Txt role="meta" tone="soft">{choice.name}</Txt> : null}
      <Chips label={choice.name}>{choice.options.map((o) => <Chip key={o.id} testID={`on20-pick-${o.id}`} role={choice.many ? 'checkbox' : 'radio'} label={o.label} on={o.on} onPress={() => onPick(choice.pick(known, o.id))} />)}</Chips>
    </View>)}
    <View style={s.ends}><Button small label="Done" onPress={typed ? save : onClose} testID="on20-row-done" />{row.remove ? <Button small kind="plain" label="Remove" onPress={() => onRemove(row.remove!(known))} testID="on20-row-remove" /> : null}</View>
  </View>;
}

export function Part({ title, aside, children }: { title: string; aside?: string; children: ReactNode }) {
  const s = useStyles();
  return <View style={s.part}><View style={s.rowHead}><Txt role="sectionTitle" accessibilityRole="header" style={s.shrink}>{title}</Txt>{aside ? <Txt role="meta" tone="soft">{aside}</Txt> : null}</View>{children}</View>;
}
export function Bullets({ lines, tone }: { lines: readonly string[]; tone?: 'stop' }) {
  const s = useStyles();
  return <View style={s.bullets}>{lines.map((x) => <View key={x} style={s.bulletLine}><View style={[s.bullet, tone === 'stop' && s.bulletStop]} /><Txt style={s.fill}>{x}</Txt></View>)}</View>;
}
/** A plain strip behind the clock, so what scrolls up never runs through it. */
export function Clock({ top, stage }: { top: number; stage?: boolean }) { const s = useStyles(); return <View pointerEvents="none" style={[s.clock, { height: top - space.s4 }, stage && s.clockStage]} />; }
/** What just changed, with the way to put it back. */
export function Changed({ text, onUndo }: { text: string; onUndo: () => void }) {
  const s = useStyles();
  return <View testID="on20-changed" accessibilityLiveRegion="polite" style={s.changed}><Txt style={s.fill}>{text}</Txt><Button small kind="quiet" label="Undo" onPress={onUndo} testID="on20-undo" style={s.undo} /></View>;
}

/** The app's sheet, for the questions around the conversation. */
export function Sheet({ title, children, onClose, testID }: { title: string; children: ReactNode; onClose: () => void; testID: string }) {
  const s = useStyles(), { calm } = useLook(), { height } = useWindowDimensions(), [at] = useState(() => new Animated.Value(0));
  useEffect(() => { const run = Animated.timing(at, { toValue: 1, duration: motion.settle, useNativeDriver: false }); run.start(); return () => run.stop(); }, [at]);
  return <View testID={testID} style={s.over} accessibilityViewIsModal role="dialog" aria-modal aria-label={title}>
    <Animated.View style={[s.cover, { opacity: at }]}><Tap label="Close" onPress={onClose} style={s.scrim} down={null}><View /></Tap></Animated.View>
    <Animated.View style={[s.sheet, { maxHeight: height - z.sheetTop, opacity: calm ? at : 1, transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [calm ? 0 : 320, 0] }) }] }]}>
      <View style={s.sheetHead}><Txt role="sectionTitle" accessibilityRole="header" style={s.fill}>{title}</Txt><IconButton icon="x" label="Close" testID={`${testID}-close`} onPress={onClose} /></View>
      <ScrollView style={s.sheetScroll} contentContainerStyle={s.sheetBody}>{children}</ScrollView>
    </Animated.View>
  </View>;
}

const useStyles = makeStyles(({ c, roomy }) => ({
  fill: { flex: 1, minWidth: 0 }, shrink: { flexShrink: 1 }, lit: { backgroundColor: c.chosen, color: c.ink },
  input: { color: c.ink, padding: 0, width: '100%', textAlignVertical: 'top' },
  composer: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'stretch' : 'flex-end', gap: space.s8, paddingHorizontal: size.gutter, paddingVertical: space.s8, backgroundColor: c.page, borderTopWidth: size.line, borderTopColor: c.line },
  bare: { paddingHorizontal: 0, paddingVertical: 0, borderTopWidth: 0 },
  box: { flexGrow: roomy ? 0 : 1, flexShrink: 1, flexBasis: roomy ? 'auto' : 0, ...z.field, flexDirection: 'row', alignItems: 'flex-end', gap: space.s8, borderRadius: size.radius, borderWidth: z.line, borderColor: c.soft, backgroundColor: c.panel, paddingLeft: space.s20, paddingRight: space.s4 }, boxOn: { borderColor: c.action, borderWidth: z.edge },
  boxInput: { flex: 1, marginVertical: space.s14 }, send: { ...z.send, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center', marginBottom: space.s4 },
  talk: { ...z.talk, backgroundColor: c.action, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s8, paddingHorizontal: space.s20 }, talkDown: { backgroundColor: c.actionDown },
  meter: { flexDirection: 'row', ...z.meter }, step: { ...z.step, backgroundColor: c.stageDeep }, stepDone: { backgroundColor: c.action },
  row: { paddingHorizontal: space.s16, paddingVertical: space.s12, gap: space.s2, minHeight: size.target }, rowDown: { backgroundColor: c.quiet }, rowOpen: { paddingVertical: space.s16, gap: space.s12 }, rowHead: { flexDirection: 'row', flexWrap: roomy ? 'wrap' : 'nowrap', justifyContent: 'space-between', alignItems: 'baseline', gap: space.s12 },
  edit: { backgroundColor: c.panel, borderRadius: size.small + space.s4, borderWidth: z.line, borderColor: c.soft, paddingHorizontal: space.s16, paddingVertical: space.s12 }, choice: { gap: space.s8 }, ends: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s12 },
  part: { gap: space.s12, marginTop: space.s24 }, bullets: { gap: space.s8 }, bulletLine: { flexDirection: 'row', alignItems: 'baseline', gap: space.s12 }, bullet: { ...z.bullet, backgroundColor: c.action }, bulletStop: { backgroundColor: c.stop },
  changed: { flexDirection: 'row', alignItems: 'center', gap: space.s12, backgroundColor: c.chosen, borderRadius: size.card, paddingLeft: space.s16, paddingRight: space.s8, paddingVertical: space.s8, marginTop: space.s12 }, undo: { backgroundColor: c.panel },
  clock: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: c.page }, clockStage: { backgroundColor: c.stage },
  over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' }, cover: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, scrim: { flex: 1, backgroundColor: c.scrim },
  sheet: { backgroundColor: c.page, borderTopLeftRadius: size.radius, borderTopRightRadius: size.radius, overflow: 'hidden' }, sheetHead: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingLeft: size.gutter, paddingRight: space.s12, paddingVertical: space.s12 }, sheetScroll: { flexGrow: 0, flexShrink: 1 }, sheetBody: { paddingHorizontal: size.gutter, paddingBottom: space.s48, gap: space.s12 },
}));
