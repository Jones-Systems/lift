// The parts all ten takes share: type, buttons, the microphone sign, the set controls that never move, and the talk itself.
import { useFonts } from 'expo-font';
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { MOVES, feelWord, line, reduce, shownChange, tapWord, understand, wordsOf, writtenAs, type Action, type Line, type LineId, type State, type Turn, type Via } from './model';
import { k, skins, sp, steps, type Skin, type Step, type Style } from './tokens';

const WEB = Platform.OS === 'web';
export const asked = (name: string): string | null => { if (!WEB) return null; try { return new URLSearchParams(window.location.search).get(name); } catch { return null; } };

/* ---------------- the page round a version ---------------- */

type Env = Readonly<{ skin: Skin; style: Style; short: boolean; height: number; width: number; scale: number; /** Little room for extras: a small phone, or larger text. */ tight: boolean; calm: boolean; aloud: boolean; setAloud: (on: boolean) => void }>;
const EnvContext = createContext<Env | null>(null);
export const useEnv = (): Env => { const env = useContext(EnvContext); if (!env) throw new Error('Outside a version'); return env; };
const TEXT: Record<string, number> = { ax2: 1.94, large: 2.35 };
const wantsCalm = (): boolean => { const wish = asked('motion'); if (wish) return wish === 'reduced'; return WEB && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches; };

export function VersionFrame({ style, children }: { style: Style; children: ReactNode }) {
  const [ready] = useFonts({ Newsreader500: require('./assets/Newsreader500.ttf'), NewsreaderItalic400: require('./assets/NewsreaderItalic400.ttf') });
  const screen = useWindowDimensions(), height = Math.min(k.maxHeight, screen.height), width = Math.min(k.maxWidth, screen.width), skin = skins[style] as Skin;
  const [calm, setCalm] = useState(wantsCalm);
  useEffect(() => { if (!WEB || typeof window.matchMedia !== 'function') return undefined; const q = window.matchMedia('(prefers-reduced-motion: reduce)'), on = () => setCalm(wantsCalm()); q.addEventListener('change', on); return () => q.removeEventListener('change', on); }, []);
  // Silent on every visit. Nothing is spoken until someone touches the speaker button.
  const [aloud, setAloud] = useState(false);
  const env = useMemo<Env>(() => ({ skin, style, short: height < k.short, height, width, scale: TEXT[asked('text') ?? ''] ?? 1, tight: height < k.short || (TEXT[asked('text') ?? ''] ?? 1) > 1.3, calm, aloud, setAloud }), [skin, style, height, width, calm, aloud, setAloud]);
  const fill = { backgroundColor: skin.paper };
  if (!ready) return <View style={[b.fill, fill]} />;
  return <EnvContext.Provider value={env}><View style={[b.stage, fill]}><View style={[b.phone, fill]}>{children}</View></View></EnvContext.Provider>;
}

/** Tells the page that frames this one that a screen changed. Sent a moment late, so it follows the gallery's own title. */
export function announce(title: string): void { if (WEB) setTimeout(() => window.parent.postMessage({ type: 'form-preview:screen', screen: title }, '*'), 0); }
const TitleContext = createContext('');
export const TitleProvider = TitleContext.Provider;
export function useScreen(name: string): void { const title = useContext(TitleContext); useEffect(() => { announce(title); }, [title, name]); }

/** A colour or place that changes does so once, then stops. Plain CSS on web; instant elsewhere and with reduced motion. */
export const ease = (calm: boolean, what = 'background-color', ms = 320): ViewStyle => (WEB && !calm ? ({ transitionProperty: what, transitionDuration: `${ms}ms`, transitionTimingFunction: 'ease-out' } as unknown as ViewStyle) : {});
/** New words arrive with one short move. */
export function Arrive({ children, style, from = 'below', testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; from?: 'below' | 'side'; testID?: string }) {
  const { calm } = useEnv(); return <View testID={testID} style={[style, WEB && !calm ? (from === 'side' ? b.arriveSide : b.arrive) : null]}>{children}</View>;
}

/* ---------------- type and buttons ---------------- */

type TProps = { k?: Step; tone?: 'ink' | 'soft' | 'main' | 'onMain' | 'warn' | 'onWarn'; strong?: boolean; quote?: boolean; centre?: boolean; style?: StyleProp<TextStyle>; children: ReactNode } & Omit<TextProps, 'style' | 'children'>;
const TITLE: readonly Step[] = ['far', 'title'], NUMBER: readonly Step[] = ['count', 'huge', 'num'];
export function T({ k: step = 'body', tone = 'ink', strong, quote, centre, style, children, ...rest }: TProps) {
  const { skin, scale, short } = useEnv(), { size, most } = steps[step], big = TITLE.includes(step) || NUMBER.includes(step);
  const fontSize = Math.round(size * Math.min(scale, most) * (short && step === 'far' ? 0.87 : short && step === 'count' ? 0.8 : 1));
  const fontFamily = NUMBER.includes(step) ? skin.numFont : TITLE.includes(step) ? skin.titleFont : step === 'sign' || strong ? skin.strong : quote ? skin.quote : skin.text;
  return <Text allowFontScaling={!WEB} maxFontSizeMultiplier={most} {...rest} style={[{ fontFamily, fontSize, lineHeight: Math.round(fontSize * (big ? skin.lead : step === 'sign' ? 1.15 : k.lineHeight)), color: skin[tone] }, NUMBER.includes(step) && b.tabular, centre && b.centre, style]}>{children}</Text>;
}

export type Kind = 'main' | 'quiet' | 'plain' | 'warn' | 'field' | 'white';
export function Btn({ label, onPress, kind = 'main', icon, small, testID, style, hint, disabled }: { label: string; onPress: () => void; kind?: Kind; icon?: IconName; small?: boolean; testID?: string; style?: StyleProp<ViewStyle>; hint?: string; disabled?: boolean }) {
  const { skin } = useEnv(), ink = kind === 'main' ? skin.onMain : kind === 'warn' ? skin.onWarn : kind === 'plain' ? skin.main : skin.ink;
  const fill = { main: skin.main, warn: skin.warn, quiet: skin.tint, field: skin.field2, white: skin.white, plain: skin.clear }[kind];
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [b.btn, { minHeight: small ? k.target : k.button, backgroundColor: fill, borderRadius: skin.key, paddingHorizontal: kind === 'plain' ? sp.s4 : small ? sp.s16 : sp.s20 }, pressed && b.pressed, disabled && b.faint, style]}>
      {icon ? <Icon name={icon} size={20} color={ink} /> : null}
      <T strong style={[{ color: ink }, b.shrink]} centre={kind !== 'plain'}>{label}</T>
    </Pressable>
  );
}
export function IconBtn({ icon, label, onPress, testID, fill, disabled }: { icon: IconName; label: string; onPress: () => void; testID?: string; fill?: string; disabled?: boolean }) {
  const { skin } = useEnv();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={({ pressed }) => [b.icon, { borderRadius: skin.key, backgroundColor: fill ?? skin.clear }, pressed && b.pressed, disabled && b.faint]}><Icon name={icon} size={22} color={skin.ink} /></Pressable>;
}

/* ---------------- the talk ---------------- */

export type Talk = Readonly<{ s: State; act: (a: Action) => void; /** Words heard, or spoken, so far. */ shown: number; say: (what: LineId | Line, via?: Via) => void; type: (text: string) => void; /** Stops Coach where it is. */ cut: () => void; again: () => void }>;
const HEAR_MS = 165, SPEAK_MS = 330;
/** The browser's own voice, only when someone turned Coach's sound on. */
const synth = () => (WEB && typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null);

/** One word aloud, only when someone turned the sound on. */
export const aloudNow = (text: string): void => { const v = synth(); if (v && v.getVoices().length) { v.cancel(); v.speak(new SpeechSynthesisUtterance(text)); } };

export function useTalk(start: State, holding = false): Talk {
  const { calm, aloud } = useEnv(), [s, act] = useReducer(reduce, start), [shown, setShown] = useState(999);
  const held = useRef(holding), latest = useRef(s), reached = useRef(shown); held.current = holding; latest.current = s; reached.current = shown;
  const { stage, saying, via, turn, counting, terse } = s, turnId = turn?.id, reply = turn?.reply;
  useEffect(() => {
    if (stage !== 'hearing' || !saying) return undefined;
    const n = saying.say.split(/\s+/).length, spoken = via === 'voice'; let i = spoken && !calm ? 0 : n; setShown(i);
    const id = setInterval(() => { i += 1; setShown(Math.min(n, i)); if (i >= n + (spoken ? 3 : 1) && !held.current) { clearInterval(id); act({ type: 'heard' }); } }, spoken ? HEAR_MS : 60);
    return () => clearInterval(id);
  }, [stage, saying, via, calm]);
  useEffect(() => {
    if (stage !== 'answering' || !reply) return undefined;
    const words = wordsOf(reply, terse), voice = aloud ? synth() : null, speaks = !!voice && voice.getVoices().length > 0; let i = calm ? words.length : 1, beat = 0, bounded = false, over = false; setShown(i);
    const finish = () => { if (over) return; over = true; setShown(999); act({ type: 'spoken' }); };
    if (voice && speaks) {
      const u = new SpeechSynthesisUtterance(words.join(' ')); u.lang = 'en-US'; u.onend = finish; u.onboundary = (e) => { bounded = true; if (!calm) setShown(words.join(' ').slice(0, e.charIndex + 1).split(/\s+/).length); };
      voice.cancel(); voice.speak(u);
    }
    const id = setInterval(() => { beat += 1; if (!bounded && !calm) { i = Math.min(words.length, i + 1); setShown(i); } if (beat > words.length * (speaks ? 2.4 : 1) + 1) finish(); }, SPEAK_MS);
    return () => { over = true; clearInterval(id); voice?.cancel(); };
    // A new answer starts the clock; its words do not change while it is spoken.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, turnId, reply?.big]);
  const running = counting !== null;
  useEffect(() => { if (!running) return undefined; const id = setInterval(() => act({ type: 'tick' }), 1000); return () => clearInterval(id); }, [running]);
  useEffect(() => { if (counting !== null && aloud) aloudNow(String(counting)); }, [counting, aloud]);
  const cut = useCallback(() => { act({ type: 'stop-count' }); act({ type: 'cut', words: reached.current }); }, []);
  const say = useCallback((what: LineId | Line, how: Via = 'voice') => act({ type: 'say', line: typeof what === 'string' ? line(what, latest.current.move) : what, via: how }), []);
  const type = useCallback((text: string) => { if (text.trim()) act({ type: 'say', line: understand(text, latest.current.move), via: 'typed' }); }, []);
  const again = useCallback(() => act({ type: 'resume' }), []);
  return { s, act, shown, say, type, cut, again };
}

/** Coach's answer: the short line reads from two metres, words darken as they are spoken, and a cut shows where. */
export function Spoken({ talk, far = 'far', more = 'lead', centre, resume = true }: { talk: Talk; far?: Step; more?: Step; centre?: boolean; resume?: boolean }) {
  const { s, shown } = talk, turn = s.turn; if (!turn) return null;
  const big = turn.reply.big.split(/\s+/), rest = turn.reply.more ? turn.reply.more.split(/\s+/) : [], upTo = turn.cut ?? (s.stage === 'answering' ? shown : 999);
  if (s.counting !== null || s.stoppedAt !== null) return (
    <View accessibilityLiveRegion="polite" style={centre ? b.middle : null} testID="tlc-count">
      <T k="huge" centre={centre}>{s.counting ?? s.stoppedAt}</T>
      <T k={more} centre={centre}>{s.counting !== null ? 'Say stop, or touch to stop.' : s.stoppedAt === turn.reply.count ? 'That’s the whole hold.' : `Stopped at ${s.stoppedAt}.`}</T>
    </View>
  );
  return (
    <View testID="tlc-answer" accessibilityLiveRegion="polite" accessible accessibilityLabel={`Coach: ${turn.reply.big} ${turn.reply.more}`} style={[b.answer, centre && b.middle]}>
      <T k={far} centre={centre}>{big.map((w, i) => <Text key={i} style={i < upTo ? null : b.waiting}>{`${i ? ' ' : ''}${w}`}</Text>)}</T>
      {rest.length ? <T k={more} centre={centre}>{rest.map((w, i) => <Text key={i} style={s.terse || i + big.length < upTo ? null : b.waiting}>{`${i ? ' ' : ''}${w}`}</Text>)}</T> : null}
      {resume && turn.cut !== undefined && turn.cut < big.length + rest.length ? <Btn small kind="plain" icon="play" label="Say the rest" onPress={talk.again} testID="tlc-resume" style={b.start} /> : null}
    </View>
  );
}
/** What was heard, as it is heard. */
export function Heard({ talk, k: step = 'lead', centre, plain }: { talk: Talk; k?: Step; centre?: boolean; plain?: boolean }) {
  const { s, shown } = talk, hearing = s.stage === 'hearing' && !!s.saying, said = hearing ? s.saying!.say.split(/\s+/).slice(0, shown).join(' ') : s.turn?.said; if (!said) return null;
  return <T k={step} quote centre={centre} tone={hearing ? 'ink' : 'soft'} accessibilityLabel={`You said: ${said}`} testID="tlc-heard">{plain ? said : `“${said}”`}</T>;
}
/** Two numbers that sound alike. Nothing is written until one is touched or said again. */
export function Unsure({ talk, style }: { talk: Talk; style?: StyleProp<ViewStyle> }) {
  const { skin } = useEnv(), pair = talk.s.turn?.reply.unsure; if (!pair) return null;
  return <View style={[b.row, style]} testID="tlc-unsure">{pair.map((n) => <Pressable key={n} testID={`tlc-pick-${n}`} accessibilityRole="button" accessibilityLabel={`${n} reps`} onPress={() => talk.act({ type: 'choose', n })} style={({ pressed }) => [b.grow, b.pick, { backgroundColor: skin.white, borderRadius: skin.radius, borderColor: skin.main }, pressed && b.pressed]}><T k="huge" centre>{n}</T></Pressable>)}</View>;
}

/* ---------------- the microphone, seen from two metres ---------------- */

/** On is large and says so in words; off is small. The tone behind it changes too, so it never depends on one colour. */
export function MicSign({ talk, off = 'Mic off', on = 'Mic on', onPress, small, style }: { talk: Talk; off?: string; on?: string; onPress?: () => void; small?: boolean; style?: StyleProp<ViewStyle> }) {
  const { skin } = useEnv(), { mic } = talk.s, live = mic === 'on', words = live ? on : mic === 'blocked' ? 'Mic not allowed' : off;
  const inside = <>{live ? <View style={[b.dot, { backgroundColor: skin.main, borderColor: skin.white }]} /> : <Icon name="mic-off" size={18} color={skin.soft} />}<T k={live && !small ? 'sign' : 'body'} strong tone={live ? 'ink' : 'soft'} style={b.shrink}>{words}</T></>;
  return onPress
    ? <Pressable testID="tlc-mic" accessibilityRole="button" accessibilityLiveRegion="polite" accessibilityLabel={`${words}. ${live ? 'Turn it off' : 'Turn it on'}`} onPress={onPress} style={({ pressed }) => [b.sign, pressed && b.pressed, style]}>{inside}</Pressable>
    : <View testID="tlc-mic" accessible accessibilityLiveRegion="polite" accessibilityLabel={words} style={[b.sign, style]}>{inside}</View>;
}
export function Sound() { const { aloud, setAloud } = useEnv(); return <IconBtn icon={aloud ? 'volume-2' : 'volume-x'} label={aloud ? 'Coach speaks aloud. Make it silent' : 'Coach is silent. Let it speak aloud'} onPress={() => { synth()?.cancel(); setAloud(!aloud); }} testID="tlc-sound" />; }

/** When the phone does not allow the microphone, everything else still works. */
export function Blocked({ talk, fill }: { talk: Talk; fill?: string }) {
  const { skin } = useEnv(), [told, setTold] = useState(false); if (talk.s.mic !== 'blocked') return null;
  return (
    <View style={[b.panel, { backgroundColor: fill ?? skin.tint, borderRadius: skin.radius }]} testID="tlc-blocked">
      <T strong>Your phone doesn’t allow Form to use the microphone.</T>
      <T tone="soft">Type or tap instead. Every answer here works without it.</T>
      <Btn small kind="plain" label={told ? 'Allowed. It stays off until you use it' : 'Allow it in Settings'} icon="settings" onPress={() => { if (told) return; setTold(true); setTimeout(() => talk.act({ type: 'allow' }), 900); }} testID="tlc-allow" style={b.start} />
    </View>
  );
}

/* ---------------- lines to tap, answers to tap, words to type ---------------- */

export function TypeBox({ talk, placeholder = 'Type to Coach', style }: { talk: Talk; placeholder?: string; style?: StyleProp<ViewStyle> }) {
  const { skin, scale } = useEnv(), [text, setText] = useState(''), send = () => { talk.type(text); setText(''); };
  return (
    <View style={[b.type, { backgroundColor: skin.white, borderColor: skin.line, borderRadius: skin.key }, style]}>
      <TextInput testID="tlc-type" accessibilityLabel={placeholder} value={text} onChangeText={setText} onSubmitEditing={send} placeholder={placeholder} placeholderTextColor={skin.soft} returnKeyType="send"
        style={[b.input, { fontFamily: skin.text, fontSize: Math.round(steps.body.size * Math.min(scale, 1.4)), color: skin.ink }]} />
      {text ? <IconBtn icon="arrow-right" label="Send" onPress={send} testID="tlc-send" /> : null}
    </View>
  );
}
export function Chip({ label, onPress, testID, on, quote, fill }: { label: string; onPress: () => void; testID?: string; on?: boolean; quote?: boolean; fill?: string }) {
  const { skin } = useEnv();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: !!on }} onPress={onPress} style={({ pressed }) => [b.chip, { borderRadius: skin.key, backgroundColor: on ? skin.field2 : fill ?? skin.tint }, pressed && b.pressed]}><T strong={!quote}>{quote ? `“${label}”` : label}</T></Pressable>;
}
/** Marks a row that goes sideways on purpose. */
export const sideways = { dataSet: { side: '1' } } as object;
/** The same, for lines that are not in the shared list. */
export function SampleRow({ lines, onSay, fill }: { lines: readonly Line[]; onSay: (l: Line) => void; fill?: string }) {
  return <ScrollView testID="tlc-samples" horizontal showsHorizontalScrollIndicator={false} {...sideways} contentContainerStyle={[b.side, { paddingHorizontal: k.gutter }]}>{lines.map((l, i) => <Chip key={l.say} quote fill={fill} label={l.say} testID={`tlc-line-${i}`} onPress={() => onSay(l)} />)}</ScrollView>;
}
/** Sample lines stand in for a voice: touching one says it. */
export function SampleLines({ talk, ids, onSay, label = 'Say, for example', fill, inset = k.gutter }: { talk: Talk; ids: readonly LineId[]; onSay?: (id: LineId) => void; label?: string | null; fill?: string; inset?: number }) {
  return (
    <View testID="tlc-samples">
      {label ? <T k="small" tone="soft" style={{ paddingHorizontal: inset, marginBottom: sp.s6 }}>{label}</T> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} {...sideways} contentContainerStyle={[b.side, { paddingHorizontal: inset }]}>
        {ids.map((id) => <Chip key={id} quote fill={fill} label={line(id, talk.s.move).say} testID={`tlc-say-${id}`} onPress={() => (onSay ? onSay(id) : talk.say(id))} />)}
      </ScrollView>
    </View>
  );
}
/** The two answers Coach offers, to tap. */
export function Answers({ talk, fill, onPick }: { talk: Talk; fill?: string; onPick?: (id: LineId) => void }) {
  const next = talk.s.turn?.reply.next; if (!next || talk.s.stage === 'hearing') return null;
  return <View style={b.answers} testID="tlc-answers">{next.map((id) => <Chip key={id} fill={fill} label={tapWord(id)} testID={`tlc-next-${id}`} onPress={() => (onPick ? onPick(id) : talk.say(id, 'tapped'))} />)}</View>;
}

/* ---------------- the set controls: one place, always ---------------- */

export function Stepper({ value, unit, name, lit, onStep, narrow, testID }: { value: number; unit: string; name: string; lit?: boolean; onStep: (by: 1 | -1) => void; narrow?: boolean; testID: string }) {
  const { skin, calm } = useEnv(), key = (by: 1 | -1) => (
    <Pressable testID={`${testID}-${by > 0 ? 'up' : 'down'}`} accessibilityRole="button" accessibilityLabel={`${by > 0 ? 'More' : 'Less'} ${name}`} onPress={() => onStep(by)} style={({ pressed }) => [b.stepKey, narrow && b.stepNarrow, pressed && b.pressed]}><Icon name={by > 0 ? 'plus' : 'minus'} size={20} color={skin.ink} /></Pressable>
  );
  return (
    <View style={[b.stepper, { backgroundColor: lit ? skin.field : skin.tint, borderRadius: skin.radius }, ease(calm)]}>
      {key(-1)}
      <View style={b.stepValue} accessible accessibilityLabel={`${value} ${unit}`} testID={testID}><T k="num" style={narrow ? b.numNarrow : null}>{value}</T><T k="small" tone="soft" maxFontSizeMultiplier={1.1} style={[b.unit, { fontSize: steps.small.size }]}>{unit}</T></View>
      {key(1)}
    </View>
  );
}
/** What Coach wrote, with Undo beside it, or what this set asks for. It always takes the same room. */
export function NoteLine({ talk, plain, right }: { talk: Talk; plain?: string; right?: ReactNode }) {
  const { s, act } = talk, m = MOVES[s.move], wrote = shownChange(s), row = s.sets[s.set];
  return (
    <View style={b.note} testID="tlc-note" accessibilityLiveRegion="polite">
      {wrote ? <><T k="small" strong style={b.grow}>{wrote.undone ? `Taken back. ${wrote.reply.change!.label}` : writtenAs(wrote.reply.change!.label)}</T><Btn small kind="plain" icon={wrote.undone ? 'redo-2' : 'undo-2'} label={wrote.undone ? 'Put back' : 'Undo'} onPress={() => act({ type: wrote.undone ? 'redo' : 'undo', id: wrote.id })} testID="tlc-undo" /></>
        : <><T k="small" tone="soft" style={b.grow}>{plain ?? (s.phase === 'done' ? 'Every set is done' : s.phase === 'rest' ? `Set ${s.set + 1} logged${row.feel ? `, ${feelWord[row.feel]}` : ''}` : `Set ${s.set + 1} of ${s.sets.length}, aim for ${m.reps}`)}</T>{right}</>}
    </View>
  );
}
export function Controls({ talk, slim: always, plain, right, onLog, onStart, onFinish, finish = 'Finish workout', style }: { talk: Talk; slim?: boolean; plain?: string; right?: ReactNode; onLog?: () => void; onStart?: () => void; onFinish?: () => void; finish?: string; style?: StyleProp<ViewStyle> }) {
  const { s, act } = talk, { short } = useEnv(), slim = always || short, row = s.sets[s.set], wrote = shownChange(s), patch = wrote && !wrote.undone && wrote.reply.change!.set === s.set ? wrote.reply.change!.patch : {};
  const go = () => { if (s.phase === 'set') { act({ type: 'log' }); onLog?.(); } else if (s.phase === 'rest') { act({ type: 'start-set' }); onStart?.(); } else { act({ type: 'finish' }); onFinish?.(); } };
  const label = s.phase === 'set' ? 'Log set' : s.phase === 'rest' ? `Start set ${s.set + 2}` : finish;
  const reps = <Stepper narrow={slim} testID="tlc-reps" value={row.reps} unit={row.reps === 1 ? 'rep' : 'reps'} name="reps" lit={'reps' in patch} onStep={(by) => act({ type: 'step', field: 'reps', by })} />;
  const kg = <Stepper narrow={slim} testID="tlc-kg" value={row.kg} unit="kg" name="weight" lit={'kg' in patch} onStep={(by) => act({ type: 'step', field: 'kg', by })} />;
  return (
    <View testID="tlc-controls" style={[b.controls, { paddingBottom: short ? k.bottomShort : k.bottomTall }, style]}>
      <NoteLine talk={talk} plain={plain} right={right} />
      {slim ? <View style={b.rowTight}>{reps}{kg}<Btn testID="tlc-log" label={s.phase === 'set' ? 'Log' : s.phase === 'rest' ? `Set ${s.set + 2}` : 'Finish'} hint={label} onPress={go} style={b.slimKey} /></View>
        : <><View style={b.row}>{reps}{kg}</View><Btn testID="tlc-log" label={label} icon={s.phase === 'set' ? 'check' : undefined} onPress={go} /></>}
    </View>
  );
}

/* ---------------- screens several takes need ---------------- */

export function Top({ left, right, style }: { left?: ReactNode; right?: ReactNode; style?: StyleProp<ViewStyle> }) { const { short } = useEnv(); return <View style={[b.top, { paddingTop: short ? k.topShort : k.topTall }, style]}><View style={b.grow}>{left}</View>{right}</View>; }
export function Body({ children, style, middle, testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; middle?: boolean; testID?: string }) { return <ScrollView testID={testID} style={b.fill} contentContainerStyle={[b.body, middle && b.centred, style]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">{children}</ScrollView>; }
export function Foot({ children }: { children: ReactNode }) { const { short } = useEnv(); return <View style={[b.stopKeys, { paddingBottom: short ? k.bottomShort : k.bottomTall }]}>{children}</View>; }

/** Warning signs end the talk about training. Nothing here suggests a way to carry on. */
export function StopScreen({ talk, onEnd }: { talk: Talk; onEnd?: () => void }) {
  const { skin, short } = useEnv(), [called, setCalled] = useState(false), { alert, turn } = talk.s; if (!alert || !turn) return null;
  return (
    <View testID="tlc-stop" accessibilityViewIsModal accessibilityLiveRegion="assertive" style={[StyleSheet.absoluteFill, { backgroundColor: skin.warnField, paddingTop: short ? k.topShort : k.topTall }]}>
      <Body middle>
        <T tone="soft">{`You said “${turn.said}”`}</T>
        <T k="far" tone="warn" accessibilityRole="header">{turn.reply.big}</T>
        <T k="lead">{turn.reply.more}</T>
        <T tone="soft">Your workout is paused. I’m software, not a doctor, and I can’t see you.</T>
      </Body>
      <Foot>
        {alert === 'now' ? <Btn kind="warn" label={called ? 'Not called: this is a preview' : 'Call emergency services'} onPress={() => setCalled(true)} testID="tlc-call" /> : null}
        <Btn kind={alert === 'now' ? 'white' : 'warn'} label="End the workout" onPress={() => { talk.act({ type: 'clear-alert' }); talk.act({ type: 'finish' }); onEnd?.(); }} testID="tlc-end" />
        <Btn kind="plain" label="That’s not what I said" onPress={() => { talk.act({ type: 'clear-alert' }); talk.act({ type: 'forget', id: turn.id }); }} testID="tlc-misheard" style={b.self} />
      </Foot>
    </View>
  );
}

/** One thing that was said, what Coach answered, and what it changed. */
export function SaidRow({ talk, turn }: { talk: Talk; turn: Turn }) {
  const { skin } = useEnv(), c = turn.reply.change;
  return (
    <View style={b.said} testID={`tlc-said-${turn.id}`}>
      <T quote>{`“${turn.said}”`}</T>
      <T strong>{turn.reply.big}</T>
      {c ? <View style={b.saidChange}><View style={[b.mark, { backgroundColor: turn.undone ? skin.line : skin.main }]} /><T tone="soft" style={b.grow}>{turn.undone ? `Taken back: ${c.label}` : c.label}</T><Btn small kind="plain" label={turn.undone ? 'Put back' : 'Undo'} onPress={() => talk.act({ type: turn.undone ? 'redo' : 'undo', id: turn.id })} /></View>
        : <Btn small kind="plain" label="Forget this" onPress={() => talk.act({ type: 'forget', id: turn.id })} style={b.start} />}
    </View>
  );
}
export function SaidList({ talk, empty = 'Nothing was said in this workout.' }: { talk: Talk; empty?: string }) {
  const { turns, sets } = talk.s; if (!turns.length) return <T k="lead" tone="soft">{empty}</T>;
  return <>{sets.map((_, i) => { const mine = turns.filter((x) => x.set === i); return mine.length ? <View key={i} style={b.saidSet}><T k="small" strong tone="soft">{`Set ${i + 1}`}</T>{mine.map((x) => <SaidRow key={x.id} talk={talk} turn={x} />)}</View> : null; })}</>;
}
/** The app's Today screen, where a version is found or comes back. */
export function Today({ day = 'Today', lead = '35 minutes, three movements', children, onStart, start = 'Start workout', second }: { day?: string; lead?: string; children?: ReactNode; onStart: () => void; start?: string; second?: ReactNode }) {
  return (
    <View style={b.fill} testID="tlc-today">
      <Top left={<T tone="soft" strong>{day}</T>} right={<Sound />} />
      <Body><View><T k="title" accessibilityRole="header">Full-body strength</T><T tone="soft">{lead}</T></View>{children}</Body>
      <Foot><Btn label={start} onPress={onStart} testID="tlc-start" />{second}</Foot>
    </View>
  );
}
/** Before a question leaves the phone for the first time. A no is a real no: everything the phone can do itself still works. */
export function ServiceQuestion({ question }: { question?: string }) {
  const { skin, short } = useEnv();
  return (
    <Arrive style={b.service} testID="tlc-service">
      {question && !short ? <T quote tone="soft">{`“${question}”`}</T> : null}
      <T k="title" accessibilityRole="header">May questions like this leave your phone?</T>
      <T>{short ? 'What the phone can’t answer by itself goes to an outside AI service.' : 'The phone answers questions about this movement, counts and writes numbers by itself. Anything else goes to an outside AI service.'}</T>
      <View style={[b.panel, { backgroundColor: skin.tint, borderRadius: skin.radius }]}><T><T strong>Sent: </T>the words of your question and the name of the movement.</T><T><T strong>Never sent: </T>your voice, name, weight, photos or health notes.</T></View>
    </Arrive>
  );
}
/** Its two answers, side by side and always in view, whatever the text above needs. */
export function ServiceKeys({ talk, onDone, fill = 'quiet' }: { talk: Talk; onDone: (yes: boolean) => void; fill?: Kind }) {
  const pick = (yes: boolean) => { talk.act({ type: 'service', yes }); onDone(yes); };
  return <View style={b.rowTight}><Btn kind={fill} style={b.grow} label="No, keep it here" hint="Everything stays on this phone" onPress={() => pick(false)} testID="tlc-service-no" /><Btn style={b.grow} label="Yes, send them" onPress={() => pick(true)} testID="tlc-service-yes" /></View>;
}
/** The phone's own question, drawn plainly. Both answers lead somewhere. */
export function PhoneAsks({ onAllow, onDeny, why }: { onAllow: () => void; onDeny: () => void; why: string }) {
  const { skin } = useEnv();
  return (
    <View style={[StyleSheet.absoluteFill, b.asks, { backgroundColor: `${skin.ink}${k.scrim}` }]} testID="tlc-permission" accessibilityViewIsModal>
      <Arrive style={[b.asksCard, { backgroundColor: skin.white, borderRadius: k.sheet }]}><T k="lead" strong>“Form” would like to use the microphone</T><T tone="soft">{why}</T><View style={b.row}><Btn style={b.grow} kind="quiet" label="Don’t allow" onPress={onDeny} testID="tlc-deny" /><Btn style={b.grow} label="Allow" onPress={onAllow} testID="tlc-permit" /></View></Arrive>
    </View>
  );
}

const moved = (axis: 'translateX' | 'translateY', by: number) => ({ animationKeyframes: [{ from: { opacity: 0, transform: [{ [axis]: by }] }, to: { opacity: 1, transform: [{ [axis]: 0 }] } }], animationDuration: '280ms', animationTimingFunction: 'ease-out' }) as unknown as ViewStyle;
export const b = StyleSheet.create({
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' }, phone: { flex: 1, width: '100%', maxWidth: k.maxWidth, maxHeight: k.maxHeight, overflow: 'hidden' },
  fill: { flex: 1 }, grow: { flex: 1 }, shrink: { flexShrink: 1 }, centre: { textAlign: 'center' }, middle: { alignItems: 'center' }, start: { alignSelf: 'flex-start' }, self: { alignSelf: 'center' }, tabular: { fontVariant: ['tabular-nums'] },
  arrive: moved('translateY', sp.s10), arriveSide: moved('translateX', sp.s24),
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp.s8, paddingVertical: sp.s8 }, icon: { width: k.target, height: k.target, alignItems: 'center', justifyContent: 'center' }, pressed: { opacity: k.pressed }, faint: { opacity: k.faint },
  answer: { gap: sp.s12 }, waiting: { opacity: k.waiting }, row: { flexDirection: 'row', gap: sp.s12 }, rowTight: { flexDirection: 'row', gap: sp.s8 },
  pick: { minHeight: sp.s96, alignItems: 'center', justifyContent: 'center', borderWidth: k.pickEdge },
  sign: { flexDirection: 'row', alignItems: 'center', gap: sp.s10, minHeight: k.target, alignSelf: 'flex-start' }, dot: { width: k.signDot, height: k.signDot, borderRadius: k.signDot, borderWidth: k.mark },
  panel: { padding: sp.s16, gap: sp.s8 }, type: { flexDirection: 'row', alignItems: 'center', minHeight: k.target, borderWidth: k.hair, paddingLeft: sp.s16, paddingRight: sp.s4 }, input: { flex: 1, minWidth: 0, minHeight: k.target, outlineStyle: 'none' } as unknown as TextStyle,
  chip: { minHeight: k.target, justifyContent: 'center', paddingHorizontal: sp.s16, paddingVertical: sp.s8 }, side: { gap: sp.s8 }, answers: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8 },
  controls: { paddingHorizontal: k.gutter, gap: sp.s8 }, note: { minHeight: k.noteLine, flexDirection: 'row', alignItems: 'center', gap: sp.s12 },
  stepper: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: k.stepper + sp.s4 }, stepKey: { width: k.target, minHeight: k.stepper, alignItems: 'center', justifyContent: 'center' }, stepNarrow: { width: k.narrowKey }, stepValue: { flex: 1, alignItems: 'center' }, unit: { marginTop: -sp.s4, lineHeight: sp.s18 }, numNarrow: { fontSize: k.slimNumber, lineHeight: k.slimLine },
  slimKey: { minWidth: k.slimKey, paddingHorizontal: sp.s10 },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: k.gutter, gap: sp.s8 }, body: { flexGrow: 1, paddingHorizontal: k.gutter, paddingVertical: sp.s12, gap: sp.s16 }, centred: { justifyContent: 'center' },
  stopKeys: { paddingHorizontal: k.gutter, paddingTop: sp.s8, gap: sp.s8 }, said: { gap: sp.s4, paddingVertical: sp.s6 }, saidSet: { gap: sp.s8, marginBottom: sp.s12 }, saidChange: { flexDirection: 'row', alignItems: 'center', gap: sp.s10 }, mark: { width: k.mark, alignSelf: 'stretch', borderRadius: k.mark },
  service: { gap: sp.s14 }, asks: { justifyContent: 'center', paddingHorizontal: k.gutter }, asksCard: { padding: sp.s20, gap: sp.s14 },
});
