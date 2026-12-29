// What the ten layouts share: type, buttons, steppers, the change line with its Undo, and what a swap, a pause or a
// question says. Where these stand is each layout's own business.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import figureHeader from '../../../../assets/figure/figure.json';
import { useTextScale } from '../../../variants/a/theme';
import type { MoveId } from '../../../variants/d/moves';
import { Icon, type IconName } from '../../shared/icons';
import { MOVES, moveOf, SWAPS } from './data';
import { Figure } from './Figure';
import { c, font, gutter, lift, sheetLift } from './look';
import { answer, clock, current, following, isDone, logsOf, logText, minutesLeft, planText, plural, QUESTIONS, restLeft, setNumber, setsDone, setsLeft, useApi, weightText, type Answer, type Item, type Panel, type Where, inText } from './state';
import { Still } from './Still';

/* ---- words ---- */
const TYPE = {
  hero: [44, 46, font.display], title: [32, 36, font.display], name: [26, 31, font.display], head: [21, 27, font.bold], value: [30, 36, font.bold], strong: [18, 25, font.strong], body: [18, 26, font.regular], small: [16, 22, font.regular], smallStrong: [16, 22, font.strong],
} as const;
export type Voice = keyof typeof TYPE;
export function T({ v = 'body', color = c.ink, cap, size, header, live, lines, style, children, testID }: { v?: Voice; color?: string; /** Most this may grow with the text size. */ cap?: number; size?: number; header?: boolean; live?: boolean; lines?: number; style?: StyleProp<TextStyle>; children: ReactNode; testID?: string }) {
  const { fontScale } = useTextScale(), [base, high, family] = TYPE[v], most = cap ?? (family === font.display ? 1.4 : 2), k = Math.min(fontScale, most) * (size ? size / base : 1);
  return <Text testID={testID} allowFontScaling={false} numberOfLines={lines} accessibilityRole={header ? 'header' : undefined} accessibilityLiveRegion={live ? 'polite' : undefined} style={[{ color, fontFamily: family, fontSize: base * k, lineHeight: high * k, letterSpacing: family === font.display ? -0.4 : 0 }, style]}>{children}</Text>;
}

/** Comes in once, a short way, then rests. Nothing moves with Reduce Motion. */
export function Rise({ children, from = 'below', style, id }: { children: ReactNode; from?: 'below' | 'right' | 'none'; style?: StyleProp<ViewStyle>; id?: string | number }) {
  const { calm } = useApi(), v = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { if (calm) { v.setValue(1); return; } v.setValue(0); Animated.timing(v, { toValue: 1, duration: 260, easing: Easing.bezier(0.16, 1, 0.3, 1), useNativeDriver: false }).start(); }, [calm, v, id]);
  const by = v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] });
  return <Animated.View style={[style, { opacity: v, transform: from === 'none' ? [] : from === 'right' ? [{ translateX: by }] : [{ translateY: by }] }]}>{children}</Animated.View>;
}

/* ---- things to press ---- */
export function Btn({ label, onPress, kind = 'main', icon, style, hint, testID, slim }: { label: string; onPress: () => void; kind?: 'main' | 'quiet' | 'line'; icon?: IconName; style?: StyleProp<ViewStyle>; hint?: string; testID?: string; slim?: boolean }) {
  const ink = kind === 'main' ? c.onGreen : c.green;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} onPress={onPress}
      style={({ pressed }) => [b.btn, slim && b.slim, kind === 'main' ? { backgroundColor: pressed ? c.greenDown : c.green } : kind === 'quiet' ? { backgroundColor: pressed ? c.mistDeep : c.wash } : [b.line, pressed && { backgroundColor: c.wash }], style]}>
      {icon ? <Icon name={icon} size={20} color={ink} /> : null}
      <T v="strong" cap={1.45} color={ink} style={b.center}>{label}</T>
    </Pressable>
  );
}
export function Link({ label, onPress, icon, style, color = c.green, testID }: { label: string; onPress: () => void; icon?: IconName; style?: StyleProp<ViewStyle>; color?: string; testID?: string }) {
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [b.link, pressed && b.faded, style]}>{icon ? <Icon name={icon} size={20} color={color} /> : null}<T v="strong" cap={1.5} color={color} style={b.shrink}>{label}</T></Pressable>;
}
export function IconBtn({ icon, label, onPress, style, tone = c.wash, size = 48, testID }: { icon: IconName; label: string; onPress: () => void; style?: StyleProp<ViewStyle>; tone?: string; size?: number; testID?: string }) {
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [b.round, { width: size, height: size, borderRadius: size / 2, backgroundColor: tone }, pressed && b.faded, style]}><Icon name={icon} size={22} color={c.ink} /></Pressable>;
}
/** Pause and help. They stand in the same corner on every screen of a layout. */
export function Tools({ tone }: { tone?: string }) {
  const { act, now } = useApi();
  return <View style={b.tools}><IconBtn tone={tone} icon="message-circle" label="Ask for help" testID="lw3-help" onPress={() => act({ type: 'panel', to: 'help', now })} /><IconBtn tone={tone} icon="pause" label="Pause" testID="lw3-pause" onPress={() => act({ type: 'panel', to: 'pause', now: Date.now() })} /></View>;
}

/** The value someone changes before logging. The buttons never move: only the number between them changes. */
export function Stepper({ what, dir = 'row', tone = c.wash, size = 52, valueSize = 30, style, bare }: { what: 'reps' | 'weight'; dir?: 'row' | 'col'; tone?: string; size?: number; valueSize?: number; style?: StyleProp<ViewStyle>; /** No name under the number. */ bare?: boolean }) {
  const { s, act, width } = useApi(), item = current(s), none = what === 'weight' && s.draft.weight <= 0;
  const value = what === 'reps' ? String(s.draft.reps) : none ? 'Body' : String(s.draft.weight), unit = what === 'reps' ? 'reps' : none ? 'weight' : item.bodyweight ? 'kg added' : item.each ? 'kg each' : 'kg';
  const step = (by: number) => act({ type: what, by }), name = what === 'reps' ? 'rep' : 'weight';
  const less = <IconBtn key="less" testID={`lw3-${what}-less`} tone={tone} size={size} icon="minus" label={`Less: ${name}`} onPress={() => step(-1)} />, more = <IconBtn key="more" testID={`lw3-${what}-more`} tone={tone} size={size} icon="plus" label={`More: ${name}`} onPress={() => step(1)} />;
  const middle = <View key="value" style={b.value} accessible accessibilityLiveRegion="polite" accessibilityLabel={what === 'reps' ? `${value} reps` : weightText(item, s.draft.weight)}><T v="value" size={none ? Math.min(valueSize, 20) : dir === 'row' && width < 390 && value.length > 3 ? 25 : valueSize} cap={1.25} lines={1} testID={`lw3-${what}`}>{value}</T>{bare ? null : <T v="small" cap={1.15} color={c.soft} lines={1}>{unit}</T>}</View>;
  return <View style={[dir === 'row' ? b.row : b.col, style]}>{dir === 'row' ? [less, middle, more] : [more, middle, less]}</View>;
}

/** What the main button does now. It stands in one place for the whole workout. */
export function useMain(): { label: string; press: () => void } {
  const { s, act } = useApi(), item = current(s), n = setNumber(s);
  if (s.phase === 'rest') return { label: n === 1 ? `Start ${inText(item.name)}` : `Start set ${n}`, press: () => act({ type: 'next' }) };
  return { label: `Log set ${n}`, press: () => act({ type: 'log', now: Date.now() }) };
}
export function MainBtn({ style }: { style?: StyleProp<ViewStyle> }) { const { label, press } = useMain(); return <Btn testID="lw3-main" label={label} onPress={press} style={style} />; }

/** One line of a kept height: what just changed, with Undo beside it, or the words that usually stand here. */
export function ChangeLine({ where, children, style, tall = 48 }: { where: readonly Where[]; children?: ReactNode; style?: StyleProp<ViewStyle>; tall?: number }) {
  const { s, act } = useApi(), change = s.change && where.includes(s.change.where) ? s.change : null;
  return (
    <View style={[b.change, { minHeight: tall }, style]}>
      {change ? <Rise id={change.text} from="none" style={b.changed}><T v="smallStrong" cap={1.5} live style={b.shrink}>{change.text}</T><Pressable testID="lw3-undo" accessibilityRole="button" accessibilityLabel={`Undo: ${change.text}`} onPress={() => act({ type: 'undo' })} style={({ pressed }) => [b.undo, pressed && b.faded]}><Icon name="undo-2" size={20} color={c.green} /><T v="smallStrong" cap={1.5} color={c.green}>Undo</T></Pressable></Rise> : children}
    </View>
  );
}

/* ---- the movement ---- */
/** The body, two reps, then still. Tap it or its button to see it again; drag to turn it. */
export function Movement({ tone = c.mist, zoom, style, corner = 'right', control = true, playAtFirst = true }: { tone?: string; zoom?: number; style?: StyleProp<ViewStyle>; corner?: 'left' | 'right'; control?: boolean; playAtFirst?: boolean }) {
  const { s, calm } = useApi(), move = current(s).move, name = moveOf(move).name, [playing, setPlaying] = useState(playAtFirst && !calm), was = useRef(move);
  useEffect(() => { if (was.current !== move) { was.current = move; setPlaying(!calm); } }, [move, calm]);
  useEffect(() => { if (s.panel === 'pause') setPlaying(false); }, [s.panel]);
  return (
    <View style={[b.stage, { backgroundColor: tone }, style]}>
      <Figure move={move} tone={tone} zoom={zoom} playing={playing} onDone={() => setPlaying(false)} onTap={() => setPlaying((p) => !p)} label={`3D figure doing a ${inText(name)}`} />
      {control ? <IconBtn testID="lw3-play" tone="#ffffffd9" size={46} icon={playing ? 'pause' : 'play'} label={playing ? 'Stop the movement' : 'Show the movement'} onPress={() => setPlaying((p) => !p)} style={[b.play, corner === 'left' ? { left: 12 } : { right: 12 }]} /> : null}
    </View>
  );
}
export const Thumb = ({ move, size = 60, tone = c.mist }: { move: MoveId; size?: number; tone?: string }) => <View style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: tone, overflow: 'hidden', padding: 3 }}><Still move={move} moment={move === 'deadlift' ? 'start' : 'far'} style={b.fill} /></View>;

/* ---- what panels say ---- */
export function SwapBody() {
  const { s, act, now } = useApi(), item = current(s), left = item.sets - logsOf(s, item).length;
  return (
    <View style={b.gap}>
      <T color={c.soft}>{logsOf(s, item).length ? `Your logged sets stay. This changes the ${left === 1 ? 'last set' : `${left} sets left`}.` : `Same place in the workout, ${plural(left, 'set')}.`}</T>
      {(SWAPS[item.move] ?? []).map(({ id, why }) => { const m = moveOf(id); return (
        <Pressable key={id} testID={`lw3-swap-${id}`} accessibilityRole="button" accessibilityLabel={`${m.name}. ${why}`} onPress={() => act({ type: 'swap', to: id })} style={({ pressed }) => [b.option, pressed && b.faded]}>
          <Thumb move={id} size={72} /><View style={b.fill}><T v="strong">{m.name}</T><T v="small" color={c.soft}>{`${why}. ${m.reps} reps, ${weightText(m, m.weight)}`}</T></View><Icon name="chevron-right" size={20} color={c.soft} />
        </Pressable>
      ); })}
      {following(s) ? <Link icon="clock" label="Do this one later instead" onPress={() => act({ type: 'later' })} testID="lw3-later" /> : null}
      <Link label={`Keep ${inText(item.name)}`} onPress={() => act({ type: 'panel', to: null, now })} />
    </View>
  );
}
/** A button that does what the coach suggested. */
export function Offers({ offers, onDone }: { offers: Answer['offers']; onDone?: () => void }) {
  const { s, act } = useApi(), item = current(s), lower = Math.max(0, s.draft.weight - 2 * item.step), run = (f: () => void) => () => { f(); onDone?.(); };
  const all: Record<Answer['offers'][number], [string, () => void] | null> = {
    lighter: s.draft.weight > 0 ? [`Use ${weightText(item, lower)}`, () => act({ type: 'lighter' })] : null, swap: ['Swap movement', () => act({ type: 'panel', to: 'swap', now: Date.now() })],
    'more-rest': s.phase === 'rest' ? ['Rest 30 seconds more', () => { act({ type: 'more-rest', now: Date.now() }); act({ type: 'panel', to: null, now: Date.now() }); }] : null,
    finish: ['Finish here', () => act({ type: 'finish' })], cue: ['Show me the cues', () => { act({ type: 'cue', to: 0 }); act({ type: 'panel', to: null, now: Date.now() }); }],
  };
  return <View style={b.wrap}>{offers.map((o) => { const x = all[o]; return x ? <Btn key={o} slim kind="quiet" label={x[0]} onPress={run(x[1])} /> : null; })}</View>;
}
export function Ask({ onSend, placeholder = 'Ask in your own words' }: { onSend: (text: string) => void; placeholder?: string }) {
  const [text, setText] = useState(''), { fontScale } = useTextScale(), send = () => { const q = text.trim(); if (q) { onSend(q); setText(''); } };
  return (
    <View style={b.ask}>
      <TextInput testID="lw3-ask" value={text} onChangeText={setText} onSubmitEditing={send} placeholder={placeholder} placeholderTextColor={c.soft} accessibilityLabel={placeholder} maxLength={280} allowFontScaling={false} style={[b.input, { fontSize: 18 * Math.min(1.5, fontScale) }]} />
      <IconBtn testID="lw3-send" tone={c.wash} icon="send" label="Send" onPress={send} />
    </View>
  );
}
export function HelpBody() {
  const { s } = useApi(), [asked, setAsked] = useState<string | null>(null), reply = asked ? answer(asked, s) : null;
  return (
    <View style={b.gap}>
      {reply ? <Rise id={asked!} style={b.gap}><T v="strong" color={c.soft}>{asked}</T><T live>{reply.text}</T><Offers offers={reply.offers} /></Rise> : null}
      <View style={b.wrap}>{QUESTIONS.filter((q) => q !== asked).map((q) => <Btn key={q} slim kind="line" label={q} onPress={() => setAsked(q)} />)}</View>
      <Ask onSend={setAsked} />
      <Credit />
    </View>
  );
}
export function PauseBody() {
  const { s, act } = useApi(), n = setsLeft(s), go = () => act({ type: 'panel', to: null, now: Date.now() });
  return (
    <View style={b.gap}>
      <T color={c.soft}>{`The clock has stopped. ${plural(setsDone(s), 'set')} logged, ${n} to go.`}</T>
      <Btn label="Carry on" onPress={go} testID="lw3-resume" />
      {minutesLeft(s) > 15 ? <Btn kind="quiet" label="I only have 15 minutes left" onPress={() => { go(); act({ type: 'fit', minutes: 15 }); }} testID="lw3-fit" /> : null}
      <Btn kind="quiet" label="Leave and come back later" onPress={() => act({ type: 'leave' })} testID="lw3-leave" />
      <Link label="Finish here" onPress={() => act({ type: 'finish' })} style={b.mid} testID="lw3-finish" />
    </View>
  );
}
/** The rest of the workout. Tap a movement to do it now. */
export function LeftBody() {
  const { s, act } = useApi();
  return (
    <View>
      <T color={c.soft} style={{ marginBottom: 8 }}>{`${plural(setsLeft(s), 'set')} left, about ${minutesLeft(s)} minutes.`}</T>
      {s.items.map((item, i) => <LeftRow key={item.key} item={item} now={i === s.at} onPress={() => act({ type: 'go-to', key: item.key })} />)}
      {minutesLeft(s) > 15 ? <Link icon="clock" label="I only have 15 minutes" onPress={() => act({ type: 'fit', minutes: 15 })} /> : null}
    </View>
  );
}
export function LeftRow({ item, now, onPress }: { item: Item; now: boolean; onPress?: () => void }) {
  const { s } = useApi(), done = isDone(s, item), had = logsOf(s, item).length, dead = done || now || !onPress;
  const note = done ? 'Done' : had ? `${had} of ${item.sets} sets done` : planText(item);
  return (
    <Pressable disabled={dead} accessibilityRole={dead ? undefined : 'button'} accessibilityLabel={`${item.name}. ${now ? 'Now. ' : ''}${note}`} onPress={onPress} style={({ pressed }) => [b.left, pressed && b.faded]}>
      <Thumb move={item.move} size={56} tone={now ? c.mistDeep : c.mist} />
      <View style={b.fill}><T v={now ? 'strong' : 'body'}>{item.name}</T><T v="small" color={c.soft}>{note}</T></View>
      {done ? <Icon name="check" size={22} color={c.green} /> : now ? <T v="smallStrong" color={c.green}>Now</T> : null}
    </Pressable>
  );
}
export const PANEL_TITLE: Record<Panel, string> = { swap: 'Swap this movement', help: 'What do you need?', pause: 'Paused', left: 'What’s left' };
export function PanelBody({ panel }: { panel: Panel }) { return panel === 'swap' ? <SwapBody /> : panel === 'help' ? <HelpBody /> : panel === 'pause' ? <PauseBody /> : <LeftBody />; }

/** The usual home of a panel: a sheet over the lower part of the screen, so what it is about stays in view. */
export function Sheet({ tone = c.paper }: { tone?: string }) {
  const { s, act, height, bottom, calm } = useApi(), v = useRef(new Animated.Value(0)).current, open = s.panel, close = () => act({ type: 'panel', to: null, now: Date.now() });
  useEffect(() => { if (!open) { v.setValue(0); return; } if (calm) { v.setValue(1); return; } Animated.timing(v, { toValue: 1, duration: 300, easing: Easing.bezier(0.16, 1, 0.3, 1), useNativeDriver: false }).start(); }, [open, calm, v]);
  if (!open) return null;
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal testID={`lw3-panel-${open}`}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.scrim, opacity: v }]}><Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={close} style={b.fill} /></Animated.View>
      <Animated.View style={[b.sheet, { backgroundColor: tone, maxHeight: height * 0.84, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [60, 0] }) }], opacity: v }]}>
        <View style={b.sheetTop}><T v="name" header style={b.fill}>{PANEL_TITLE[open]}</T><IconBtn icon="x" label="Close" onPress={close} testID="lw3-close" /></View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: bottom + 16 }} keyboardShouldPersistTaps="handled"><PanelBody panel={open} /></ScrollView>
      </Animated.View>
    </View>
  );
}

/* ---- the end ---- */
export function DoneList() {
  const { s } = useApi(), did = s.items.filter((i) => logsOf(s, i).length);
  return <View style={{ gap: 14 }}>{did.map((item) => { const logs = logsOf(s, item), same = logs.every((l) => l.reps === logs[0].reps && l.weight === logs[0].weight); return (
    <View key={item.key} style={b.option}><Thumb move={item.move} size={56} /><View style={b.fill}><T v="strong">{item.name}</T><T v="small" color={c.soft}>{same ? `${plural(logs.length, 'set')}, ${logText(item, logs[0])}` : logs.map((l) => logText(item, l)).join(', then ')}</T></View></View>
  ); })}</View>;
}
export function DoneActions({ style }: { style?: StyleProp<ViewStyle> }) {
  const { s, act } = useApi();
  return <View style={[{ gap: 4 }, style]}>{s.saved ? <Btn kind="quiet" label="See the workout again" onPress={() => act({ type: 'again' })} testID="lw3-again" /> : <><ChangeLine where={['log']} /><Btn label="Save workout" onPress={() => act({ type: 'save' })} testID="lw3-save" /></>}</View>;
}
export function useDone() {
  const { s } = useApi(), n = setsDone(s), total = n + setsLeft(s);
  return { title: s.saved ? 'Saved' : n === total ? 'That’s the workout' : 'Finished for today', line: s.saved ? 'It’s in your history now.' : n === total ? `All ${total} sets logged.` : `${plural(n, 'set')} logged. The rest can wait.` };
}
/** Who made the 3D body. Its licence asks for this where it is used. */
export const Credit = () => <T v="small" size={13} color={c.soft} cap={1.2}>{`3D body: ${figureHeader.body}. Muscle map: ${figureHeader.attribution}, adapted.`}</T>;
/** Thirty seconds more, beside the clock it changes. */
export const MoreRest = ({ tone }: { tone?: string }) => { const { s, act, now } = useApi(); return restLeft(s, now) > 0 ? <Pressable testID="lw3-more-rest" accessibilityRole="button" accessibilityLabel="30 seconds more" onPress={() => act({ type: 'more-rest', now: Date.now() })} style={({ pressed }) => [b.more, { backgroundColor: tone ?? c.wash }, pressed && b.faded]}><T v="smallStrong" cap={1.3}>+30 sec</T></Pressable> : null; };
export const restWords = (left: number): string => (left > 0 ? clock(left) : 'Ready when you are');
export const hasMove = (id: MoveId): boolean => id in MOVES;

export const b = StyleSheet.create({
  btn: { minHeight: 58, borderRadius: 29, paddingHorizontal: 22, paddingVertical: 10, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' }, slim: { minHeight: 48, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 8 }, line: { borderWidth: 1.5, borderColor: c.edge },
  center: { textAlign: 'center', flexShrink: 1 }, shrink: { flexShrink: 1 }, faded: { opacity: 0.6 }, fill: { flex: 1 }, mid: { alignSelf: 'center' },
  link: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8 }, round: { alignItems: 'center', justifyContent: 'center' }, tools: { flexDirection: 'row', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, col: { alignItems: 'center', gap: 6 }, value: { alignItems: 'center', justifyContent: 'center', minWidth: 50 },
  change: { justifyContent: 'center' }, changed: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, undo: { minHeight: 48, minWidth: 76, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'flex-end' },
  stage: { overflow: 'hidden' }, play: { position: 'absolute', bottom: 12 }, gap: { gap: 14 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }, option: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60 }, left: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 72, paddingVertical: 8 },
  ask: { flexDirection: 'row', gap: 8, alignItems: 'center' }, input: { flex: 1, minWidth: 0, minHeight: 52, borderRadius: 26, borderWidth: 1.5, borderColor: c.edge, backgroundColor: c.white, paddingHorizontal: 18, color: c.ink, fontFamily: font.regular },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 28, borderTopRightRadius: 28, boxShadow: sheetLift }, sheetTop: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: gutter, paddingRight: 16, paddingTop: 18, paddingBottom: 8 },
  more: { minHeight: 48, borderRadius: 24, paddingHorizontal: 16, justifyContent: 'center' }, clock: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  card: { backgroundColor: c.white, borderRadius: 28, boxShadow: lift },
});
