// The controls: words you can tap, a button, a question mark that explains, and a sheet. Selection is shown as light
// falling across the words, plus a filled mark, so it never depends on colour alone.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Icon, iconSize, type IconName, type IconSize } from '../shared/icons';
import { rescueFocus, useDialogFocus } from './keys';
import { Arrive, LookProvider, Say, Set, useLook } from './look';
import type { Option, Reply } from './model';
import { SOURCES, type SourceId } from './sources';
import { color, g, markFace, motion } from './tokens';

export type OpenSource = (id: SourceId) => void;

/* ---------------- buttons and marks ---------------- */

/** An icon that keeps pace with the reading size. */
export function Glyph({ name, size = 'inline', color: ink }: { name: IconName; size?: IconSize; color: string }) {
  const { grow } = useLook();
  return <Icon name={name} size={Math.round(iconSize[size] * grow)} color={ink} />;
}

export function Button({ label, onPress, kind = 'main', disabled, waiting, figures, testID, icon, style }: {
  label: string; onPress: () => void; kind?: 'main' | 'quiet' | 'soft'; disabled?: boolean; /** Outlined until the question has an answer. It can still be tapped, and says what is missing. */ waiting?: boolean; /** The label is a number, set in the page's figures. */ figures?: boolean;
  testID?: string; icon?: IconName; style?: StyleProp<ViewStyle>;
}) {
  const look = useLook();
  const main = kind === 'main';
  const ink = main && !waiting ? look.onFill : look.ink;
  const full = useSharedValue(waiting ? 0 : 1);
  useEffect(() => { full.value = withTiming(waiting ? 0 : 1, { duration: look.still ? 0 : motion.fill, easing: Easing.out(Easing.cubic) }); }, [waiting, look.still, full]);
  const fill = useAnimatedStyle(() => ({ opacity: full.value }));
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.button, main ? s.buttonMain : kind === 'soft' ? s.buttonSoft : s.buttonQuiet,
        main && { borderColor: waiting ? look.line : look.fill },
        kind === 'soft' && { backgroundColor: look.wash, borderColor: look.line },
        disabled && s.off, pressed && s.pressed, style]}>
      {icon ? <Glyph name={icon} size="inline" color={ink} /> : null}
      <Say role={figures ? 'answer' : 'strong'} tone="ink" style={kind === 'quiet' ? s.quietText : undefined} center>{label}</Say>
      {/* The words change colour with the fill that carries them, never before it. */}
      {main ? (
        <Reanimated.View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={[s.buttonFill, { backgroundColor: look.fill }, fill]}>
          <Say role={figures ? 'answer' : 'strong'} tone="onFill" center>{label}</Say>
        </Reanimated.View>
      ) : null}
    </Pressable>
  );
}

export function TextButton({ label, onPress, testID, icon, tone = 'accent', spoken }: {
  label: string; onPress: () => void; testID?: string; icon?: IconName; tone?: 'accent' | 'ink'; spoken?: string;
}) {
  const look = useLook();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={spoken ?? label} onPress={onPress} style={({ pressed }) => [s.textButton, pressed && s.pressed]}>
      {icon ? <Glyph name={icon} size="inline" color={look[tone]} /> : null}
      <Say role="strong" tone={tone} style={s.underlined}>{label}</Say>
    </Pressable>
  );
}

/** The small filled question mark. It always opens a short explanation. */
export function Help({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) {
  const look = useLook();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={g.s4} style={({ pressed }) => [s.help, pressed && s.pressed]}>
      <View style={[s.helpMark, look.grow > 1 && round(g.helpMark * look.grow), { backgroundColor: look.accent }]}>
        <Say role="small" style={[s.helpText, look.grow > 1 && { fontSize: g.s16 * look.grow, lineHeight: g.s20 * look.grow }, { color: look.deep ? color.ink : color.paper }]}>?</Say>
      </View>
    </Pressable>
  );
}

export const round = (size: number, square?: boolean) => ({ width: size, height: size, borderRadius: square ? g.s6 : size / 2 });

function Mark({ on, square }: { on: boolean; square?: boolean }) {
  const look = useLook();
  return (
    <View style={[square ? s.markSquare : s.mark, look.grow > 1 && round((square ? g.markSmall : g.mark) * look.grow, square), { borderColor: on ? look.accent : look.line, backgroundColor: on ? look.accent : undefined }]}>
      {on ? <Glyph name="check" size="inline" color={look.deep ? color.ink : color.paper} /> : null}
    </View>
  );
}

/** Light falling across the words of a chosen answer, from left to right, with a soft far edge. */
function Fall({ on, id }: { on: boolean; id: string }) {
  const look = useLook();
  const t = useSharedValue(on ? 1 : 0);
  useEffect(() => { t.value = withTiming(on ? 1 : 0, { duration: look.still ? 0 : on ? motion.sweep : motion.reduced, easing: Easing.out(Easing.cubic) }); }, [on, look.still, t]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, t.value * 3), transform: [{ scaleX: 0.3 + 0.7 * t.value }] }));
  const glow = look.deep ? color.onDeepAccent : '#ffffff';
  return (
    <Reanimated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.fall, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 10" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={`fall-${id}`} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={glow} stopOpacity={look.deep ? 0.22 : 0.95} />
            <Stop offset="0.72" stopColor={glow} stopOpacity={look.deep ? 0.14 : 0.8} />
            <Stop offset="1" stopColor={glow} stopOpacity={look.deep ? 0.07 : 0.62} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="10" fill={`url(#fall-${id})`} />
      </Svg>
    </Reanimated.View>
  );
}

/* ---------------- answers ---------------- */

export function ReplyLine({ reply, onSource, testID }: { reply: Reply; onSource: OpenSource; testID?: string }) {
  const source = reply.source;
  const under = useLook().reading > 1.5;
  return (
    <View style={[s.reply, under && s.replyUnder]} testID={testID} accessibilityLiveRegion="polite">
      <Arrive soon key={reply.text} style={under ? undefined : s.fill}><Say role="body">{reply.text}</Say></Arrive>
      {source ? <View style={under ? s.helpUnder : s.replyHelp}><Help label={`Where this comes from: ${SOURCES[source].topic}`} onPress={() => onSource(source)} testID={`q-source-${source}`} /></View> : null}
    </View>
  );
}

/** Opens and closes smoothly, so what sits below moves aside instead of jumping. */
function Grow({ open, onOpen, children }: { open: boolean; onOpen?: () => void; children: ReactNode }) {
  const [held, setHeld] = useState(open);
  const begun = useRef(open);
  useEffect(() => { if (open) setHeld(true); else begun.current = false; }, [open]);
  return open || held ? <Fold open={open} begun={begun.current} onOpen={onOpen} onShut={() => setHeld(false)}>{children}</Fold> : null;
}
/** Mounted shut, so its first painted frame already has no height. */
function Fold({ open, begun, onOpen, onShut, children }: { open: boolean; begun: boolean; onOpen?: () => void; onShut: () => void; children: ReactNode }) {
  const { still } = useLook();
  const h = useSharedValue(0);
  /** Once open, the content decides its own height. Kept apart from the height, which can dip under zero on a first frame. */
  const free = useSharedValue(begun);
  const full = useRef(0);
  const settled = useRef(begun);
  const shut = useRef(onShut);
  shut.current = onShut;
  const rise = (height: number) => {
    settled.current = true;
    if (still) { free.value = true; return; }
    h.value = withTiming(height, { duration: motion.grow, easing: Easing.out(Easing.cubic) }, (done) => { if (done) free.value = true; });
  };
  useEffect(() => {
    if (open) { if (!settled.current && full.current) rise(full.current); return undefined; }
    settled.current = false;
    if (still) { shut.current(); return undefined; }
    if (free.value) h.value = full.current;
    free.value = false;
    h.value = withTiming(0, { duration: motion.grow, easing: Easing.out(Easing.cubic) });
    const id = setTimeout(() => shut.current(), motion.grow);
    return () => clearTimeout(id);
    // Only opening and closing move it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, still]);
  const measure = (height: number) => {
    full.current = height;
    if (!open || settled.current) return;
    rise(height);
    onOpen?.();
  };
  const style = useAnimatedStyle(() => (free.value ? { height: 'auto' as const } : { height: Math.max(0, h.value) }));
  return <Reanimated.View style={[s.grow, begun ? undefined : s.shut, style]}><View style={s.natural} onLayout={(e) => measure(e.nativeEvent.layout.height)}>{children}</View></Reanimated.View>;
}

/** One choice from several, set as lines of type. The chosen line answers back underneath itself. */
export function Lines<T extends string>({ options, value, onChange, replies, onSource, name, onPlace, specimen }: {
  options: readonly Option<T>[]; /** Sets one option in its own type, so it can be compared by eye. */ specimen?: Partial<Record<T, TextStyle>>; value: T | null; onChange: (id: T) => void; replies?: Partial<Record<T, Reply>>; onSource: OpenSource; name: string;
  /** Reports where the chosen line ends, so the page can keep its reply in view. */
  onPlace?: (top: number, bottom: number) => void;
}) {
  const look = useLook();
  const root = useRef(0);
  const places = useRef<Partial<Record<T, { y: number; height: number }>>>({});
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={name} onLayout={(e) => { root.current = e.nativeEvent.layout.y; }}>
      {options.map((option, i) => {
        const on = option.id === value;
        const reply = replies?.[option.id];
        return (
          <Arrive key={option.id} index={i} onPlace={(y, height) => { places.current[option.id] = { y, height }; }}>
            <Fall on={on} id={`${name.replace(/\W/g, '')}-${option.id}`} />
            <Pressable testID={`q-${option.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={`${option.title}. ${option.detail}`}
              onPress={() => onChange(option.id)} style={({ pressed }) => [s.line, pressed && s.pressed]}>
              <Mark on={on} />
              <View style={s.fill}>
                <Say role="answer" style={specimen?.[option.id]}>{option.title}</Say>
                <Grow open={!on || !reply}><Say role="small" tone="soft">{option.detail}</Say></Grow>
              </View>
            </Pressable>
            {reply ? (
              <Grow open={on} onOpen={() => { setTimeout(() => { const at = places.current[option.id]; if (at) onPlace?.(root.current + at.y, root.current + at.y + at.height); }, look.still ? 0 : motion.grow + 40); }}>
                <View style={[s.lineReply, look.reading > 1.5 ? s.lineReplyWide : look.grow > 1 && { paddingLeft: g.mark * look.grow + g.s14 }]}><ReplyLine reply={reply} onSource={onSource} testID={on ? 'q-reply' : undefined} /></View>
              </Grow>
            ) : null}
          </Arrive>
        );
      })}
    </View>
  );
}

/** Several choices, set as a run of words. */
export function Words<T extends string>({ options, selected, onToggle, name, single }: {
  options: readonly { id: T; title: string }[]; selected: readonly T[]; onToggle: (id: T) => void; name: string; single?: boolean;
}) {
  const look = useLook();
  return (
    <View style={s.words} accessibilityRole={single ? 'radiogroup' : undefined} accessibilityLabel={name}>
      {options.map((option, i) => {
        const on = selected.includes(option.id);
        return (
          <Arrive key={option.id} index={i} style={s.wordHold}>
            <Pressable testID={`q-${option.id}`} accessibilityRole={single ? 'radio' : 'checkbox'} accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={option.title}
              onPress={() => onToggle(option.id)}
              style={({ pressed }) => [s.word, { backgroundColor: on ? look.fill : look.wash }, pressed && s.pressed]}>
                            <Say role="strong" tone={on ? 'onFill' : 'ink'} style={s.shrink}>{option.title}</Say>
            </Pressable>
          </Arrive>
        );
      })}
    </View>
  );
}

/* ---------------- pieces of a page ---------------- */

export function Question({ text, note, help }: { text: string; note?: string; help?: { label: string; onPress: () => void } }) {
  const under = useLook().reading > 1.5;
  return (
    <View style={s.question}>
      <Set text={text} testID="q-title" />
      {note || help ? (
        <Arrive style={under ? undefined : s.note}>
          {note ? <Say role="body" tone="soft" style={under ? undefined : s.fill}>{note}</Say> : null}
          {help ? <View style={under ? s.helpUnder : s.replyHelp}><Help label={help.label} onPress={help.onPress} testID="q-why" /></View> : null}
        </Arrive>
      ) : null}
    </View>
  );
}

/** Undo, right beside what changed. */
export function Undo({ text, onUndo, onClose, quiet }: { text: string; onUndo: () => void; onClose?: () => void; /** Never takes focus, where a second press could undo by accident. */ quiet?: boolean }) {
  const look = useLook();
  useEffect(() => { if (!quiet) rescueFocus('q-undo'); return () => rescueFocus('q-title'); }, [quiet]);
  return (
    <Arrive soon>
      <View style={[s.undo, { backgroundColor: look.deep ? look.wash : color.undo }]} accessibilityLiveRegion="polite" testID="q-undo-line">
        <Say role="body" style={look.reading > 1.5 ? s.undoWide : s.fill}>{text}</Say>
        <TextButton label="Undo" tone={look.deep ? 'ink' : undefined} onPress={onUndo} testID="q-undo" />
        {onClose ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Keep this change" onPress={onClose} style={s.close}><Glyph name="x" size="standard" color={look.ink} /></Pressable>
        ) : null}
      </View>
    </Arrive>
  );
}

/* ---------------- sheet ---------------- */

export function Sheet({ title, onClose, children, testID, clear }: { title: string; onClose: () => void; children: ReactNode; testID?: string; clear: boolean }) {
  return <LookProvider clear={clear} deep={false}><SheetBody title={title} onClose={onClose} testID={testID}>{children}</SheetBody></LookProvider>;
}
function SheetBody({ title, onClose, children, testID }: { title: string; onClose: () => void; children: ReactNode; testID?: string }) {
  const look = useLook();
  const insets = useSafeAreaInsets();
  const t = useSharedValue(look.still ? 1 : 0);
  const [closing, setClosing] = useState(false);
  useEffect(() => { t.value = withTiming(1, { duration: look.still ? motion.reduced : motion.sheet, easing: Easing.out(Easing.cubic) }); }, [look.still, t]);
  const close = () => {
    if (closing) return;
    setClosing(true);
    if (look.still) { onClose(); return; }
    t.value = withTiming(0, { duration: motion.sheet / 2 });
    setTimeout(onClose, motion.sheet / 2);
  };
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.addEventListener) return undefined;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') latest.current(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  const box = useRef<View>(null);
  useDialogFocus(box);
  const back = useAnimatedStyle(() => ({ opacity: t.value * g.scrim }));
  const up = useAnimatedStyle(() => ({ opacity: look.still ? t.value : 1, transform: [{ translateY: look.still ? 0 : (1 - t.value) * 420 }] }));
  return (
    <View style={s.sheetRoot} testID={testID}>
      <Reanimated.View style={[StyleSheet.absoluteFill, { backgroundColor: color.scrim }, back]} />
      <Pressable style={StyleSheet.absoluteFill} accessible={false} tabIndex={-1} aria-hidden onPress={close} />
      <Reanimated.View ref={box as never} role="dialog" aria-modal accessibilityLabel={title} style={[s.sheet, up]} accessibilityViewIsModal>
        <View style={[s.sheetHead, { paddingHorizontal: look.gutter }]}>
          <Say role="heading" header style={s.fill}>{title}</Say>
          <Pressable testID="q-sheet-close" accessibilityRole="button" accessibilityLabel="Close" onPress={close} style={({ pressed }) => [s.close, pressed && s.pressed]}>
            <Glyph name="x" size="standard" color={look.ink} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={[s.sheetBody, { paddingHorizontal: look.gutter, paddingBottom: insets.bottom + g.s32 }]}>{children}</ScrollView>
      </Reanimated.View>
    </View>
  );
}

/** One study, from what it found to what it changed in the plan. */
export function SourceBody({ id }: { id: SourceId }) {
  const source = SOURCES[id];
  const part = (label: string, text: string) => (
    <View style={s.part}><Say role="small" tone="soft">{label}</Say><Say role="body">{text}</Say></View>
  );
  return (
    <View style={s.source}>
      <Say role="heading">{source.finding}</Say>
      {part('What kind of study', source.kind)}
      {part('What it cannot tell you', source.limit)}
      {part('What we do with it in your plan', source.choice)}
      <View style={s.cites}>
        {source.cite.map((c) => <Cite key={c.url} text={c.text} url={c.url} />)}
      </View>
      <Say role="small" tone="soft">These figures come from studies. They are not results of Form, and not a promise.</Say>
    </View>
  );
}
export function Cite({ text, url }: { text: string; url: string }) {
  const look = useLook();
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`Open the source: ${text}`} onPress={() => { void Linking.openURL(url); }} style={({ pressed }) => [s.cite, pressed && s.pressed]}>
      <Say role="body" tone="accent" style={[s.fill, s.underlined]}>{text}</Say>
      <Glyph name="arrow-right" size="inline" color={look.accent} />
    </Pressable>
  );
}

export const s = StyleSheet.create({
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  off: { opacity: g.off },
  pressed: { opacity: g.dim },
  underlined: { textDecorationLine: 'underline' },
  button: { minHeight: g.button, borderRadius: g.radius, paddingHorizontal: g.s24, paddingVertical: g.s12, flexDirection: 'row', gap: g.s8, alignItems: 'center', justifyContent: 'center' },
  buttonMain: { borderWidth: g.stroke },
  buttonFill: { position: 'absolute', top: -g.stroke, right: -g.stroke, bottom: -g.stroke, left: -g.stroke, borderRadius: g.radius, paddingHorizontal: g.s24, alignItems: 'center', justifyContent: 'center' },
  buttonSoft: { borderWidth: g.stroke },
  buttonQuiet: { minHeight: g.target, paddingVertical: g.s8 },
  quietText: { textDecorationLine: 'underline' },
  textButton: { minHeight: g.target, minWidth: g.target, flexDirection: 'row', gap: g.s6, alignItems: 'center' },
  /** With very large words the question mark goes below them, where it is never squeezed off the page. */
  replyUnder: { flexDirection: 'column', alignItems: 'flex-start' },
  helpUnder: { marginLeft: -g.s6 },
  help: { width: g.target, height: g.target, alignItems: 'center', justifyContent: 'center' },
  helpMark: { width: g.helpMark, height: g.helpMark, borderRadius: g.s12, alignItems: 'center', justifyContent: 'center' },
  helpText: { fontFamily: markFace, fontSize: g.s16, lineHeight: g.s20 },
  mark: { width: g.mark, height: g.mark, borderRadius: g.mark / 2, borderWidth: g.stroke, alignItems: 'center', justifyContent: 'center', marginTop: g.s2 },
  markSquare: { width: g.markSmall, height: g.markSmall, borderRadius: g.s6, borderWidth: g.stroke, alignItems: 'center', justifyContent: 'center' },
  fall: { borderRadius: g.washRadius, overflow: 'hidden', transformOrigin: 'left center', marginHorizontal: -g.s12 },
  line: { minHeight: g.target, flexDirection: 'row', gap: g.s14, alignItems: 'flex-start', paddingTop: g.s10, paddingBottom: g.s8 },
  lineReplyWide: { paddingLeft: g.s0 },
  /** A little wider than the words, so nothing at their edge is clipped while it opens. */
  grow: { overflow: 'hidden', marginRight: -g.s8 },
  shut: { height: g.s0 },
  natural: { flexShrink: 0, paddingRight: g.s8 },
  lineReply: { paddingLeft: g.s40, paddingBottom: g.s12 },
  reply: { flexDirection: 'row', alignItems: 'flex-start', gap: g.s4 },
  replyHelp: { marginTop: -g.s10, marginRight: -g.s12 },
  words: { flexDirection: 'row', flexWrap: 'wrap', gap: g.s10 },
  word: { maxWidth: g.full, minHeight: g.target, borderRadius: g.s24, paddingHorizontal: g.s16, paddingVertical: g.s10, justifyContent: 'center' },
  wordHold: { maxWidth: g.full },
  question: { gap: g.s8 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: g.s4 },
  undoWide: { width: g.full },
  undo: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: g.s8, borderRadius: g.s20, paddingHorizontal: g.s16, paddingVertical: g.s4 },
  close: { width: g.target, height: g.target, alignItems: 'center', justifyContent: 'center', marginRight: -g.s12 },
  sheetRoot: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { width: g.full, maxWidth: g.maxWidth, maxHeight: g.sheetMax, backgroundColor: color.paper, borderTopLeftRadius: g.sheetRadius, borderTopRightRadius: g.sheetRadius, paddingTop: g.s12 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: g.s8 },
  sheetBody: { paddingTop: g.s4, gap: g.s16 },
  source: { gap: g.s16 },
  part: { gap: g.s2 },
  cites: { gap: g.s0 },
  cite: { minHeight: g.target, flexDirection: 'row', gap: g.s8, alignItems: 'center' },
});
