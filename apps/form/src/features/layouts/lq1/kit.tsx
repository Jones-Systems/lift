// The parts all ten versions are built from: words, buttons, marks, small motion, and the pieces of the flow that read the
// same wherever they stand (rest, undo, other plans, the end).
import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTextScale } from '../../../variants/a/theme';
import { useReduceMotion } from '../../shared/motionProvider';
import { Figure } from './figure/Figure';
import type { FigureProps } from './figure/figureProps';
import {
  against, clock, didText, doneSets, isDone, liftedOf, logsOf, minutesLeft, minutesOf, moveOf, openAt, PLAN_IDS, PLANS, planText, reduce, restLeft, setText, totalSets, type Action, type Cue, type Move, type MoveId, type State, type Where,
} from './model';
import { at, bg, box, CLINIC, col, edge, flex, glide, high, least, pad, rad, row, see, type, up, wide, SP, Z, type Skin } from './tokens';

/* ---------------- the shared state ---------------- */

type Api = { s: State; act: (a: Action) => void; skin: Skin; now: number; calm: boolean; w: number; h: number; top: number; bottom: number; short: boolean; big: number; /** Text is set large enough that a row has to hold less. */ large: boolean };
const Context = createContext<Api | null>(null);
export function useFlow(): Api { const api = useContext(Context); if (!api) throw new Error('A version needs its flow'); return api; }

const web = Platform.OS === 'web';
export function Flow({ skin = CLINIC, opening, onScreen, children }: { skin?: Skin; opening: string | null; onScreen: () => void; children: ReactNode }) {
  const [s, act] = useReducer(reduce, opening, (name) => openAt(name, Date.now())), window = useWindowDimensions(), calm = useReduceMotion(), big = useTextScale().fontScale, [now, setNow] = useState(() => Date.now());
  const resting = !!s.rest; useEffect(() => { if (!resting) return undefined; setNow(Date.now()); const id = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(id); }, [resting, s.rest]);
  useEffect(() => { onScreen(); }, [s.stage, s.at, s.cue, s.panel, onScreen]);
  const w = Math.min(window.width, Z.wide), h = Math.min(window.height, Z.tall), short = h < Z.short, api = useMemo<Api>(() => ({ s, act, skin, now, calm, w, h, top: short ? 18 : 44, bottom: short ? 12 : 24, short, big, large: big > 1.2 }), [s, skin, now, calm, w, h, short, big]);
  return (
    <Context.Provider value={api}>
      <View style={[flex(), bg(skin.paper), { alignItems: 'center', justifyContent: 'center' }]}>
        <View style={[box('100%', '100%'), { maxWidth: Z.wide, maxHeight: Z.tall, overflow: 'hidden' }, bg(skin.paper)]}>{children}</View>
      </View>
    </Context.Provider>
  );
}

/* ---------------- words ---------------- */

export type Tone = 'ink' | 'soft' | 'steel' | 'onDeep' | 'onDeepSoft' | 'live' | 'liveInk' | 'onLive' | 'deep';
type Weight = 'text' | 'strong' | 'bold' | 'num';
/** Reading text grows with the person's own setting; words that are already large grow less. */
const grown = (size: number, by: number) => size * Math.min(by, size <= 20 ? 1.55 : size <= 30 ? 1.28 : 1.1);
export function T({ s = 17, w = 'text', c = 'ink', lines, tight, even, style, head, testID, children }: { s?: number; /** Figures of equal width, for a number that runs. */ even?: boolean; w?: Weight; c?: Tone; lines?: number; tight?: boolean; style?: StyleProp<TextStyle>; head?: boolean; testID?: string; children: ReactNode }) {
  const { skin, big } = useFlow(), size = grown(s, big), leading = tight || s >= 30 ? 1.08 : s >= 21 ? 1.2 : 1.36;
  return <Text testID={testID} allowFontScaling={false} accessibilityRole={head ? 'header' : undefined} numberOfLines={lines} style={[type(size, size * leading, skin.font[w], skin[c], s >= 26 ? skin.track * s / 34 : 0), even && st.tabular, style]}>{children}</Text>;
}

/* ---------------- marks ---------------- */

const PATHS = {
  minus: 'M5 12h14', plus: 'M12 5v14M5 12h14', check: 'M5 12.5l4.6 4.6L19 7.5', down: 'M6 9.5l6 6 6-6', up: 'M6 14.5l6-6 6 6', next: 'M9.5 6l6 6-6 6', back: 'M14.5 6l-6 6 6 6', close: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  undo: 'M9 7L4.5 11.5 9 16M5 11.5h9a5 5 0 015 5v1', play: 'M8.5 5.8v12.4L18.5 12z', list: 'M8 7h12M8 12h12M8 17h12M4 7h.01M4 12h.01M4 17h.01', words: 'M4 8h11l-3-3M20 16H9l3 3', send: 'M12 19V5M6 11l6-6 6 6', turn: 'M4 12c0-2.2 3.6-4 8-4s8 1.8 8 4-3.6 4-8 4M12 16l3-2.6M12 16l3 2.6', keep: 'M7 4.5h10v15l-5-3.6-5 3.6z', swap: 'M8 4v15M8 4L4.5 7.5M8 4l3.5 3.5M16 20V5M16 20l-3.5-3.5M16 20l3.5-3.5',
} as const;
export type Glyph = keyof typeof PATHS;
export function Icon({ g, size = 22, c = 'ink', color, fill }: { g: Glyph; size?: number; c?: Tone; color?: string; fill?: boolean }) {
  const { skin } = useFlow(), paint = color ?? skin[c];
  return <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={PATHS[g]} stroke={paint} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" fill={fill ? paint : 'none'} /></Svg>;
}

/* ---------------- buttons ---------------- */

export function Tap({ label, on, off, plain, children, style, role = 'button', chosen, testID, hint }: { label: string; on: () => void; off?: boolean; /** Looks the same when it cannot be tapped. */ plain?: boolean; children: ReactNode; style?: StyleProp<ViewStyle>; role?: 'button' | 'radio' | 'link'; chosen?: boolean; testID?: string; hint?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled: !!off, ...(chosen === undefined ? {} : role === 'radio' ? { checked: chosen } : { selected: chosen }) }} disabled={off} onPress={on}
      style={({ pressed }) => [least(44), style, pressed && see(Z.pressed), off && !plain && see(Z.off)]}>{children}</Pressable>
  );
}
/** The one main button of a screen: Form's own, whose face sinks into its lip while the finger is down. */
export function Main({ say, sub, on, style, off, testID = 'main', icon, tall = Z.button, s: size = 19 }: { say: string; sub?: string; on: () => void; style?: StyleProp<ViewStyle>; off?: boolean; testID?: string; icon?: Glyph; tall?: number; s?: number }) {
  const { skin } = useFlow(), round = rad(tall / 2);
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={sub ? `${say}, ${sub}` : say} accessibilityState={{ disabled: !!off }} disabled={off} onPress={on} style={style}>
      {({ pressed }) => (
        <View style={[round, bg(skin.lip), { paddingBottom: Z.lip }, off && see(Z.off)]}>
          <View style={[least(tall), round, bg(skin.deep), pad(8, 20), row(10, { justifyContent: 'center' }), pressed && { transform: [{ translateY: Z.lip }] }]}>
            {icon ? <Icon g={icon} c="onDeep" /> : null}<T s={size} w="strong" c="onDeep" lines={1}>{say}</T>{sub ? <T s={size} w="num" c="onDeepSoft" lines={1}>{sub}</T> : null}
          </View>
        </View>
      )}
    </Pressable>
  );
}
export function Quiet({ say, on, icon, style, tone = 'ink', fill = true, testID, chosen, small }: { say: string; on: () => void; icon?: Glyph; style?: StyleProp<ViewStyle>; tone?: Tone; fill?: boolean; testID?: string; chosen?: boolean; small?: boolean }) {
  const { skin } = useFlow();
  return (
    <Tap testID={testID} label={say} on={on} chosen={chosen} style={[least(small ? 44 : Z.target), rad(24), fill && bg(chosen ? skin.deep : skin.tint), pad(8, fill ? 18 : 4), row(8, { justifyContent: 'center' }), style]}>
      {icon ? <Icon g={icon} size={20} c={chosen ? 'onDeep' : tone} /> : null}<T s={17} w="strong" c={chosen ? 'onDeep' : tone}>{say}</T>
    </Tap>
  );
}
export function Round({ g, label, on, size = Z.target, fill = 'tint', c = 'ink', off, style, testID }: { g: Glyph; label: string; on: () => void; size?: number; fill?: 'tint' | 'panel' | 'deep' | 'live' | 'none'; c?: Tone; off?: boolean; style?: StyleProp<ViewStyle>; testID?: string }) {
  const { skin } = useFlow();
  return <Tap testID={testID} label={label} on={on} off={off} style={[box(size), rad(size / 2), fill !== 'none' && bg(skin[fill]), { alignItems: 'center', justifyContent: 'center' }, style]}><Icon g={g} c={fill === 'deep' ? 'onDeep' : fill === 'live' ? 'onLive' : c} /></Tap>;
}

/* ---------------- small motion ---------------- */

/** New words arrive from a few points away and stop. They change places without a crossfade, so nothing is ever read twice. */
export function Swap({ id, from = 'up', far = 10, style, children }: { id: string | number; from?: 'up' | 'side' | 'none'; far?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const { calm } = useFlow(), v = useRef(new Animated.Value(1)).current, was = useRef(id);
  useEffect(() => { if (was.current === id) return; was.current = id; if (calm) return; v.setValue(0); Animated.timing(v, { toValue: 1, duration: Z.calm, easing: Easing.out(Easing.cubic), useNativeDriver: !web }).start(); }, [id, calm, v]);
  const move = v.interpolate({ inputRange: [0, 1], outputRange: [far, 0] });
  return <Animated.View style={[style, { opacity: v, transform: from === 'side' ? [{ translateX: move }] : from === 'up' ? [{ translateY: move }] : [] }]}>{children}</Animated.View>;
}

/* ---------------- the pieces of the flow ---------------- */

/** What the cue on screen is, in the words chosen. */
export function useCue(): { move: Move; cue: Cue; index: number; say: string; sets: number; done: number } {
  const { s } = useFlow(), move = moveOf(s.at), cue = move.cues[s.cue]; return { move, cue, index: s.cue, say: s.other ? cue.other : cue.say, sets: s.slots.find((x) => x.id === s.at)?.sets ?? 0, done: logsOf(s, s.at).length };
}
/** Seen more from the side, where the person has little width. */
export const SIDE: Partial<Record<MoveId, readonly [number, number, number]>> = { 'back-squat': [0.94, 0.1, 0.94], 'bent-over-row': [1.3, 0.12, 0.98], 'reverse-lunge': [1.3, 0.1, 1] };
/** The person, standing at the moment of the cue. */
export function Person(props: Partial<FigureProps>) {
  const { s, calm, skin } = useFlow(), { move, cue } = useCue(); return <Figure move={move.id} at={cue.at} calm={calm} look={skin.look} label={`${move.name}, ${cue.when.toLowerCase()}`} {...props} key={s.stage === 'done' ? 'done' : 'live'} />;
}

/** Rest and undo share one line that is always there, so nothing below it ever moves. */
export function RestLine({ style, empty }: { style?: StyleProp<ViewStyle>; /** Stands here when there is no rest. */ empty?: ReactNode }) {
  const { s, now, act, skin } = useFlow(), left = restLeft(s, now), whole = s.rest?.whole ?? 1;
  return (
    <View style={[least(44), row(10, { justifyContent: 'space-between' }), style]}>
      {s.rest ? (
        <View style={[row(10), flex()]} accessibilityLabel={left ? `Rest, ${clock(left)} left` : 'Rested'}>
          <View style={[box(44, 5), rad(3), bg(skin.tint), { overflow: 'hidden' }]}><View style={[high(5), rad(3), bg(skin.steel), { width: `${Math.round(100 * left / whole)}%` }]} /></View>
          <T s={17} w="num" even c={left ? 'ink' : 'liveInk'} lines={1}>{left ? `Rest ${clock(left)}` : 'Rested, go when you like'}</T>
        </View>
      ) : <View style={flex()}>{empty}</View>}
      <Undo where="log" say={false} />
      {s.undo ? null : s.rest ? <Quiet say="End rest" fill={false} tone="steel" on={() => act({ type: 'rested' })} /> : null}
    </View>
  );
}
/** Says what just changed, right where it changed, with the way back beside it. */
export function Undo({ where, say = true, style }: { where: Where; say?: boolean; style?: StyleProp<ViewStyle> }) {
  const { s, act } = useFlow(); if (s.undo?.where !== where) return null;
  return (
    <View style={[row(10), style]} accessibilityLiveRegion="polite">
      {say ? <T s={16} c="soft" style={{ flexShrink: 1 }}>{s.undo.say}</T> : null}
      <Tap testID="undo" label={`Undo: ${s.undo.say}`} on={() => act({ type: 'undo' })} style={[row(6), pad(8, 6)]}><Icon g="undo" size={18} c="steel" /><T s={16} w="strong" c="steel">Undo</T></Tap>
    </View>
  );
}

/** Minus, the number, plus. The number ticks in the direction it went. */
export function Step({ of, size = 30, wideStep, style }: { of: 'reps' | 'load'; size?: number; wideStep?: boolean; style?: StyleProp<ViewStyle> }) {
  const { s, act } = useFlow(), m = moveOf(s.at), load = of === 'load', none = load && s.draft.load === null, value = load ? s.draft.load : s.draft.reps, by = load ? m.step : 1, was = useRef(value ?? 0), up_ = (value ?? 0) >= was.current;
  useEffect(() => { was.current = value ?? 0; }, [value]);
  const go = (n: number) => act(load ? { type: 'load', load: (value ?? 0) + n } : { type: 'reps', reps: (value ?? 0) + n });
  if (none) return <View style={[row(0, { justifyContent: 'center' }), least(56), flex(), style]}><T s={17} w="strong">Bodyweight</T></View>;
  return (
    <View style={[row(0, { justifyContent: 'space-between' }), least(56), flex(wideStep ? 1.15 : 1), style]}>
      <Round g="minus" label={load ? `${by} lb less` : 'One rep less'} on={() => go(-by)} testID={`${of}-less`} />
      <View style={{ alignItems: 'center' }} accessibilityLabel={load ? `${value} ${m.unit}` : `${value} reps`}><Swap id={String(value)} far={up_ ? 8 : -8}><T s={size} w="num" tight>{value}</T></Swap><T s={16} c="soft" tight lines={1}>{load ? (m.unit === 'lb' ? 'lb' : 'lb each') : 'reps'}</T></View>
      <Round g="plus" label={load ? `${by} lb more` : 'One rep more'} on={() => go(by)} testID={`${of}-more`} />
    </View>
  );
}

/** The same in one short line, for a screen whose main button already carries the numbers. */
export function Nudge({ of }: { of: 'reps' | 'load' }) {
  const { s, act } = useFlow(), m = moveOf(s.at), load = of === 'load', value = load ? s.draft.load : s.draft.reps, by = load ? m.step : 1; if (value === null) return <T s={17} c="soft">bodyweight</T>;
  const go = (n: number) => act(load ? { type: 'load', load: value + n } : { type: 'reps', reps: value + n });
  return <View style={row(0)}><Round g="minus" label={load ? `${by} lb less` : 'One rep less'} fill="none" size={46} on={() => go(-by)} testID={`${of}-less`} /><View style={{ minWidth: SP.valueSlot, alignItems: 'center' }}><T s={17} w="num">{value} {load ? 'lb' : 'reps'}</T></View><Round g="plus" label={load ? `${by} lb more` : 'One rep more'} fill="none" size={46} on={() => go(by)} testID={`${of}-more`} /></View>;
}
export const useLog = () => { const { s, act } = useFlow(), last = useRef(0); return () => { const now = Date.now(); if (now - last.current < 450) return; last.current = now; act({ type: 'log', now }); void s; }; };
/** Sets of this exercise side by side: what was done, what is now, what comes. */
export function Sets({ style, tall = 44 }: { style?: StyleProp<ViewStyle>; tall?: number }) {
  const { s, skin, large } = useFlow(), { move, sets, done } = useCue(), logs = logsOf(s, move.id);
  return (
    <View style={[row(8), style]} accessibilityLabel={`Set ${Math.min(done + 1, sets)} of ${sets}`}>
      {Array.from({ length: sets }, (_, i) => { const log = logs[i], now = i === done; return (
        <View key={i} style={[flex(now ? 1.5 : 1), least(tall), rad(tall / 2), row(7, { justifyContent: 'center' }), pad(4, 8), log ? bg(skin.tint) : now ? [bg(skin.panel), edge(skin.live, 2)] : edge(skin.line, 1.5), glide('flex-grow, background-color', Z.calm)]}>
          {log ? <Icon g="check" size={16} c="steel" /> : null}<T s={16} w={now || log ? 'num' : 'text'} c={now || log ? 'ink' : 'soft'} lines={1}>{log ? (large ? log.reps : setText(log)) : now && !large ? `Set ${i + 1} now` : `Set ${i + 1}`}</T>
        </View>); })}
    </View>
  );
}

/** The whole workout as one short line of marks: a group for each exercise, a mark for each set. */
export function Marks({ style, h = 5 }: { style?: StyleProp<ViewStyle>; h?: number }) {
  const { s, skin } = useFlow();
  return (
    <View style={[row(9), style]} accessibilityLabel={`${doneSets(s)} of ${totalSets(s)} sets done`}>
      {s.slots.map((x) => <View key={x.id} style={[row(3), flex(x.sets)]}>{Array.from({ length: x.sets }, (_, i) => { const n = logsOf(s, x.id).length; return <View key={i} style={[flex(), high(h), rad(h / 2), bg(i < n ? skin.steel : i === n && x.id === s.at && s.stage === 'work' ? skin.live : skin.line), glide('background-color', Z.slow)]} />; })}</View>)}
    </View>
  );
}

export const headline = (s: State, brief = false): string => `${minutesOf(s.slots)} min · ${brief ? '' : `${s.slots.length} exercises · `}${totalSets(s)} sets`;
export const halfDone = (s: State): boolean => doneSets(s) > 0;
export const leftLine = (s: State): string => `${doneSets(s)} of ${totalSets(s)} sets done · ${minutesLeft(s)} min left`;
/** Where a half-done workout goes on. */
export const goOn = (s: State): string => `${moveOf(s.at).name}, set ${logsOf(s, s.at).length + 1}`;

/** Other things to do today. Each version decides where this stands. */
export function Others({ style, onDone }: { style?: StyleProp<ViewStyle>; onDone?: () => void }) {
  const { s, act, skin } = useFlow(), half = halfDone(s), pick = (a: Action) => { act(a); onDone?.(); };
  return (
    <View style={[col(6), style]}>
      {(half ? [] : PLAN_IDS).map((id) => { const p = PLANS[id], on = id === s.plan; return (
        <Tap key={id} testID={`plan-${id}`} role="radio" chosen={on} label={`${p.name}, ${minutesOf(p.slots)} minutes`} on={() => pick({ type: 'plan', plan: id })} style={[row(14), pad(10, 16), rad(skin.round.m), least(62), on ? bg(skin.tint) : null]}>
          <View style={box(52)}><T s={26} w="num" tight c={on ? 'ink' : 'steel'}>{minutesOf(p.slots)}</T><T s={16} c="soft" tight>min</T></View>
          <View style={flex()}><T s={18} w="strong">{p.name}</T><T s={16} c="soft">{p.slots.map((x) => moveOf(x.id).name.replace('Bent-over row', 'Row').toLowerCase()).join(', ').replace(/^./, (x) => x.toUpperCase())}</T></View>
          {on ? <Icon g="check" c="steel" /> : null}
        </Tap>); })}
      {half ? <Quiet testID="restart" say="Start over from the first set" icon="undo" on={() => pick({ type: 'restart' })} fill={false} style={[pad(8, 16), { justifyContent: 'flex-start' }]} /> : null}
      <Quiet testID="later" say={half ? 'Finish the rest tomorrow' : 'Move it to tomorrow'} icon="next" on={() => pick({ type: 'later' })} fill={false} style={[pad(8, 16), { justifyContent: 'flex-start' }]} />
    </View>
  );
}

/** A sheet from the bottom. Tapping outside closes it; what is behind stays where it was. */
export function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const { skin, calm, bottom, h } = useFlow(), v = useRef(new Animated.Value(open ? 1 : 0)).current, [here, setHere] = useState(open);
  useEffect(() => { if (open) setHere(true); Animated.timing(v, { toValue: open ? 1 : 0, duration: calm ? 0 : Z.calm, easing: Easing.out(Easing.cubic), useNativeDriver: !web }).start(({ finished }) => { if (finished && !open) setHere(false); }); }, [open, calm, v]);
  if (!here) return null;
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Animated.View style={[StyleSheet.absoluteFill, bg(skin.dim), { opacity: v }]}><Pressable accessibilityLabel="Close" style={flex()} onPress={onClose} /></Animated.View>
      <Animated.View style={[at({ left: 0, right: 0, bottom: 0 }), wide('100%'), { maxHeight: h * 0.86, borderTopLeftRadius: skin.round.l, borderTopRightRadius: skin.round.l, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [h * 0.4, 0] }) }] }, bg(skin.panel)]}>
        <View style={[row(8, { justifyContent: 'space-between' }), { paddingTop: SP.head, paddingLeft: SP.wide, paddingRight: SP.side }]}><T s={22} w="bold" head>{title}</T><Round g="close" label="Close" on={onClose} fill="none" /></View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: SP.inset, paddingTop: SP.snug, paddingBottom: bottom + 10 }}>{children}</ScrollView>
      </Animated.View>
    </View>
  );
}

/** Everything in the workout, in order, with a way to do one now. */
export function Contents({ style, pick }: { style?: StyleProp<ViewStyle>; pick?: boolean }) {
  const { s, act, skin } = useFlow();
  return (
    <View style={[col(2), style]}>
      {s.slots.map((x) => { const m = moveOf(x.id), did = logsOf(s, x.id), now = x.id === s.at && s.stage !== 'done', over = isDone(s, x.id); return (
        <View key={x.id} style={[row(12), least(52), pad(6, 14), rad(skin.round.s), now && pick ? bg(skin.tint) : null]}>
          <View style={[box(8), rad(4), bg(over ? skin.steel : now ? skin.live : skin.line)]} />
          <View style={flex()}><T s={17} w={now ? 'strong' : 'text'} c={over ? 'soft' : 'ink'}>{m.name}</T><T s={16} w="num" c="soft">{did.length ? didText(did) : planText(m, x.sets)}</T></View>
          {pick && !now && !over ? <Quiet small say="Do now" fill={false} tone="steel" on={() => act({ type: 'first', move: x.id })} testID={`first-${x.id}`} /> : over ? <Icon g="check" c="steel" size={20} /> : null}
        </View>); })}
    </View>
  );
}

/** The end: what was done, against last time, and which cue to begin with next time. */
export function Finish({ children }: { children?: ReactNode }) {
  const { s, act, skin, top, bottom, short } = useFlow(), lifted = liftedOf(s), did = s.slots.filter((x) => logsOf(s, x.id).length);
  return (
    <View style={flex()} testID="finish">
      <ScrollView contentContainerStyle={{ paddingTop: top + (short ? 14 : 36), paddingHorizontal: Z.edge + 4, paddingBottom: SP.edge }}>
        <T s={17} c="soft">{PLANS[s.plan].name}</T>
        <T s={40 * skin.hero} w="bold" head style={up(4)}>Done for today</T>
        <View style={[row(28), up(22)]}>
          {[[String(doneSets(s)), 'sets'], [lifted.toLocaleString('en-US'), 'lb moved'], [String(minutesOf(s.slots)), 'min']].map(([n, what]) => <View key={what}><T s={34} w="num">{n}</T><T s={16} c="soft">{what}</T></View>)}
        </View>
        <View style={[col(short ? 8 : 12), up(short ? 20 : 30)]}>
          {did.map((x) => { const m = moveOf(x.id), logs = logsOf(s, x.id), more = (logs[logs.length - 1].load ?? 0) - (m.last.load ?? 0); return <View key={x.id} style={row(8, { alignItems: 'baseline', flexWrap: 'wrap' })}><T w="strong">{m.name}</T><View style={flex()}>{more > 0 ? <T s={16} w="num" c="steel">+{more} lb</T> : null}</View><T s={17} w="num">{didText(logs)}</T></View>; })}
        </View>
        <T s={19} w="strong" style={up(short ? 24 : 34)}>Which cue should open next time?</T>
        <View style={[col(8), up(12)]} accessibilityRole="radiogroup">
          {did.slice(0, 1).flatMap((x) => moveOf(x.id).cues.map((cue, i) => { const on = s.keep?.move === x.id && s.keep.cue === i; return (
            <Tap key={cue.say} role="radio" chosen={on} label={cue.say} on={() => act({ type: 'keep', move: x.id, cue: i })} style={[row(12), least(52), pad(10, 18), rad(26), bg(on ? skin.deep : skin.tint)]}><View style={flex()}><T w={on ? 'strong' : 'text'} c={on ? 'onDeep' : 'ink'}>{cue.say}</T></View>{on ? <Icon g="keep" c="onDeep" size={20} fill /> : null}</Tap>); }))}
        </View>
        {children}
      </ScrollView>
      <View style={[{ paddingHorizontal: Z.edge, paddingBottom: bottom, paddingTop: SP.near }, col(4)]}>
        <View style={row(0, { justifyContent: 'center' })}><Undo where="log" /></View>
        <Main say="Close" on={() => act({ type: 'close' })} />
      </View>
    </View>
  );
}

/** Tomorrow instead of today, with the way back. */
export function Later() {
  const { act, skin, top, bottom, s } = useFlow();
  return (
    <View style={[flex(), { paddingTop: top + 40, paddingHorizontal: Z.edge + 4, paddingBottom: bottom }]}>
      <T s={17} c="soft">Tomorrow</T><T s={40 * skin.hero} w="bold" head style={up(4)}>{PLANS[s.plan].name}</T><T style={up(12)} c="soft">{halfDone(s) ? `Your ${doneSets(s)} sets are kept. ${minutesLeft(s)} min left.` : 'Everything stays as it was. Today is free.'}</T>
      <Undo where="plan" style={up(18)} /><View style={flex()} /><Main say="Do it today after all" on={() => act({ type: 'today' })} />
    </View>
  );
}
/** Shows a version's own screens, or the two they share. */
export function Stages({ open, work, done }: { open: ReactNode; work: ReactNode; done?: ReactNode }) { const { s } = useFlow(); return <>{s.stage === 'later' ? <Later /> : s.stage === 'done' ? done ?? <Finish /> : s.stage === 'open' ? open : work}</>; }

export const st = StyleSheet.create({ tabular: { fontVariant: ['tabular-nums'] } });
