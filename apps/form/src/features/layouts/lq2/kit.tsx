// The look, the lettering and the few controls all ten layouts share. A layout decides only where things stand.
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode, type Ref } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReduceMotion } from '../../shared/motionProvider';
import { useTextScale } from '../../../variants/a/theme';
import { Figure } from './figure/Figure';
import type { Camera, FigureProps, Moment } from './figure/figureProps';
import { DAYLIGHT, type Person } from './figure/person';
import { clockText, cueOf, inWords, logsOf, minutesOf, moveOf, reduce, startIn, type Action, type Move, type MoveId, type PlanId, type State } from './model';

/* ---------------- look ---------------- */

export type Look = {
  room: string; /** A quiet area that lies on the room. */ tint: string; ink: string; soft: string; /** The one accent. */ deep: string; onDeep: string; softOnDeep: string;
  /** One calm tone that may fill the screen for a single moment, and an area that lies on it. */ calm: string; calmTint: string; calmSoft: string;
  serif: string; serifStrong: string; italic: string; text: string; strong: string; /** Corners of buttons and areas. */ round: number; /** Numbers stand in larger letters without an area round them. */ bare?: boolean; person: Person;
};
export const PAPER: Look = {
  // Open Mat's own paper, ink and green, with the green a little deeper and a neutral in place of its mint.
  room: '#FFFAF0', tint: '#F3EBDA', ink: '#193D38', soft: '#4C6A63', deep: '#0F5F4E', onDeep: '#FFFDF8', softOnDeep: '#D3E6DE', calm: '#D9E6DE', calmTint: '#C3D6CB', calmSoft: '#3D5A53',
  serif: 'Lq2Newsreader400', serifStrong: 'Lq2Newsreader500', italic: 'Lq2NewsreaderItalic400', text: 'AtkinsonNext400', strong: 'AtkinsonNext600', round: 29, person: DAYLIGHT,
};
const LookContext = createContext<Look>(PAPER);
export const LookProvider = LookContext.Provider;
export const useLook = () => useContext(LookContext);
/** Everything inside stands on the calm tone, which fills the screen for this moment. With `on` false it is the usual ground. */
export function Calm({ children, on = true }: { children: ReactNode; on?: boolean }) { const look = useLook(), value = useMemo(() => (on ? { ...look, room: look.calm, tint: look.calmTint, soft: look.calmSoft } : look), [look, on]); return <LookContext.Provider value={value}>{children}</LookContext.Provider>; }

/** Size, line height, and how far a larger text setting may take it. */
const SIZE = {
  poster: [68, 70, 1.12], display: [46, 50, 1.25], title: [38, 43, 1.3], cue: [33, 40, 1.4], heading: [26, 32, 1.45], lead: [21, 30, 1.7], body: [18, 27, 2], label: [18, 24, 1.6], small: [16, 23, 1.8], credit: [11, 14, 1.2],
} as const;
export type Size = keyof typeof SIZE;
const SERIF: readonly Size[] = ['poster', 'display', 'title', 'cue', 'heading', 'lead'];
export function Txt({ size = 'body', face, color, soft, style, children, lines, header, testID }: { size?: Size; face?: 'serif' | 'serifStrong' | 'italic' | 'text' | 'strong'; color?: string; soft?: boolean; style?: StyleProp<TextStyle>; children: ReactNode; lines?: number; header?: boolean; testID?: string }) {
  const look = useLook(), { fontScale } = useTextScale(), [px, line, most] = SIZE[size], k = Math.min(Math.max(1, fontScale), most);
  return (
    <Text testID={testID} allowFontScaling={false} numberOfLines={lines} accessibilityRole={header ? 'header' : undefined}
      style={[{ fontFamily: look[face ?? (SERIF.includes(size) ? 'serif' : 'text')], fontSize: Math.round(px * k), lineHeight: Math.round(line * k), color: color ?? (soft ? look.soft : look.ink) }, size === 'poster' || size === 'display' ? st.tight : null, style]}>{children}</Text>
  );
}

/* ---------------- the flow ---------------- */

export type Room = { w: number; h: number; top: number; bottom: number; side: number; /** A shorter phone. */ low: boolean; /** The words are set large. */ big: boolean; still: boolean };
export type Flow = { s: State; act: (a: Action) => void; room: Room };
const FlowContext = createContext<Flow | null>(null);
export function useFlow(): Flow { const flow = useContext(FlowContext); if (!flow) throw new Error('A layout needs its flow'); return flow; }

/** Holds the state, measures the phone and gives both to a layout. */
export function FlowRoot({ opening, look = PAPER, onScreen, children }: { opening: string | null; look?: Look; onScreen: () => void; children: ReactNode }) {
  const [s, act] = useReducer(reduce, opening, (name) => startIn(name, Date.now())), [size, setSize] = useState({ w: 402, h: 874 }), insets = useSafeAreaInsets(), { fontScale } = useTextScale(), still = useReduceMotion();
  const low = size.h < 740, where = `${s.screen}:${s.choosing}:${s.at.move}:${s.at.set}:${s.lifting}`;
  const tell = useRef(onScreen); tell.current = onScreen;
  useEffect(() => { tell.current(); }, [where]);
  const flow = useMemo<Flow>(() => ({ s, act, room: { ...size, top: low ? 26 : Math.max(insets.top, 20), bottom: low ? 14 : Math.max(insets.bottom - 8, 16), side: size.w < 390 ? 22 : 26, low, big: fontScale >= 1.4, still } }), [s, size, insets.top, insets.bottom, low, fontScale, still]);
  return (
    <LookContext.Provider value={look}><FlowContext.Provider value={flow}>
      <View testID="lq2" style={[st.root, { backgroundColor: look.room }]} onLayout={({ nativeEvent: { layout } }) => setSize((was) => (was.w === layout.width && was.h === layout.height ? was : { w: layout.width, h: layout.height }))}>{children}</View>
    </FlowContext.Provider></LookContext.Provider>
  );
}

/* ---------------- controls ---------------- */

/** A button in one complete phrase. `deep` is the one thing to do, `quiet` another way, `plain` only words. */
export function Btn({ label, spoken, note, onPress, kind = 'deep', testID, style, tall, left }: { label: string; /** Read aloud instead of a sign. */ spoken?: string; note?: string; onPress: () => void; kind?: 'deep' | 'quiet' | 'plain'; testID?: string; style?: StyleProp<ViewStyle>; tall?: boolean; left?: boolean }) {
  const look = useLook(), color = kind === 'deep' ? look.onDeep : look.deep, back = kind === 'deep' ? look.deep : kind === 'quiet' ? look.tint : 'transparent';
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={spoken ?? (note ? `${label}. ${note}` : label)} onPress={onPress}
      style={({ pressed }) => [st.btn, { backgroundColor: back, borderRadius: look.round, minHeight: kind === 'plain' ? 48 : tall ? 72 : 58, alignItems: left ? 'flex-start' : 'center' }, kind === 'plain' ? st.plain : null, pressed && st.pressed, style]}>
      <Txt size="label" face="strong" color={color} style={left ? null : st.centre}>{label}</Txt>
      {note ? <Txt size="small" color={kind === 'deep' ? look.softOnDeep : look.soft} style={left ? null : st.centre}>{note}</Txt> : null}
    </Pressable>
  );
}

/** One number with less and more on either side. It keeps its place and its size whatever the number is. */
export function Stepper({ what, value, onLess, onMore, style, tall }: { what: string; value: string; onLess?: () => void; onMore?: () => void; style?: StyleProp<ViewStyle>; tall?: boolean }) {
  const look = useLook(), high = tall ? 68 : 54;
  const side = (sign: '−' | '+', press: () => void) => (
    <Pressable testID={`lq2-${what}-${sign === '+' ? 'more' : 'less'}`} accessibilityRole="button" accessibilityLabel={sign === '+' ? `More ${what}` : `Less ${what}`} onPress={press} style={({ pressed }) => [st.step, { height: high }, look.bare && !tall ? st.stepNear : null, pressed && st.pressed]}>
      <Txt size="heading" face="text" color={look.deep}>{sign}</Txt>
    </Pressable>
  );
  return (
    <View style={[st.stepper, { minHeight: high, borderRadius: look.round, backgroundColor: look.bare ? 'transparent' : look.tint }, style]}>
      {onLess ? side('−', onLess) : null}
      <View style={st.value} accessible accessibilityLabel={`${what}: ${value}`}><Txt testID={`lq2-${what}`} size={tall ? 'heading' : look.bare ? 'lead' : 'label'} face={tall || look.bare ? 'serif' : 'strong'} lines={1} style={st.centre}>{value}</Txt></View>
      {onMore ? side('+', onMore) : null}
    </View>
  );
}
type Dial = { style?: StyleProp<ViewStyle>; tall?: boolean };
export function RepsStepper(p: Dial) { const { s, act } = useFlow(); return <Stepper what="reps" value={`${s.draft.reps} reps`} onLess={() => act({ type: 'reps', by: -1 })} onMore={() => act({ type: 'reps', by: 1 })} {...p} />; }
export function LoadStepper(p: Dial) {
  const { s, act } = useFlow(); if (s.draft.load === null) return <Stepper what="weight" value="bodyweight" {...p} />;
  return <Stepper what="weight" value={`${s.draft.load} lb`} onLess={() => act({ type: 'load', by: -1 })} onMore={() => act({ type: 'load', by: 1 })} {...p} />;
}
/** The numbers and the log button. The bar has one place and one height for the whole workout. */
export function LogBar({ label, style }: { label?: string; style?: StyleProp<ViewStyle> }) {
  const { s, act, room } = useFlow();
  return (
    <View style={[st.bar, style]}>
      <View style={room.big ? st.barBig : st.row}><RepsStepper style={room.big ? null : st.fill} /><LoadStepper style={room.big ? null : st.fill} /></View>
      <Btn testID="lq2-log" label={label ?? `Log set ${s.at.set + 1}`} onPress={() => act({ type: 'log', now: Date.now() })} />
    </View>
  );
}

/** What just changed, with Undo beside it. */
export function Undo({ style, small, brief }: { style?: StyleProp<ViewStyle>; small?: boolean; /** Leaves out the numbers where they already stand beside it. */ brief?: boolean }) {
  const { s, act, room } = useFlow(), look = useLook(); if (!s.note) return null;
  return (
    <View style={[st.undo, style]} accessibilityLiveRegion="polite">
      <Txt testID="lq2-note" size={small ? 'small' : 'body'} soft style={st.shrink}>{brief || room.big ? s.note.replace(/:.*$/, '.') : s.note}</Txt>
      {s.before ? (
        <Pressable testID="lq2-undo" accessibilityRole="button" accessibilityLabel="Undo" onPress={() => act({ type: 'undo' })} style={({ pressed }) => [st.undoTap, pressed && st.pressed]}>
          <Txt size={small ? 'small' : 'label'} face="strong" color={look.deep} style={st.line}>Undo</Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

/** The sets of the current movement, sideways. Done sets say what was done; the current one stands out. */
export function Sets({ style }: { style?: StyleProp<ViewStyle> }) {
  const { s, room } = useFlow(), look = useLook(), m = moveOf(s), done = logsOf(s, m.id);
  return (
    <View testID="lq2-sets" style={[st.sets, room.big && st.wrap, style]}>
      {Array.from({ length: m.sets }, (_, i) => {
        const log = done.find((l) => l.set === i), now = !log && i === s.at.set;
        return (
          <View key={i} style={[st.set, now && st.setNow]} accessible accessibilityLabel={`Set ${i + 1}: ${log ? `done, ${log.reps} reps` : now ? 'now' : 'to come'}`}>
            <View style={[st.mark, { backgroundColor: log || now ? look.deep : look.tint }]} />
            <Txt size={now ? 'label' : 'small'} face={now ? 'strong' : 'text'} soft={!now && !log}>{`Set ${i + 1}`}</Txt>
            <Txt size="small" soft>{log ? (log.load === null || room.big ? `${log.reps} done` : `${log.reps} × ${log.load} lb`) : now ? 'now' : `${m.reps} reps`}</Txt>
          </View>
        );
      })}
    </View>
  );
}

/* ---------------- words the layouts share ---------------- */

/** Minutes and seconds since the last set. It only counts; nothing starts by itself. */
export function useRest(): string | null {
  const { s } = useFlow(), [now, setNow] = useState(() => Date.now()), from = s.restFrom;
  useEffect(() => { if (from === null) return undefined; setNow(Date.now()); const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, [from]);
  return from === null ? null : clockText(now - from);
}
export type Way = { id: string; label: string; note: string; act: Action };
/** The ways to do something else today. */
export function waysOf(plan: PlanId): Way[] {
  const all: Way[] = [
    { id: 'full', label: 'The whole workout', note: `Four movements, about ${minutesOf('full')} minutes`, act: { type: 'plan', to: 'full' } },
    { id: 'short', label: 'Only the first two movements', note: `About ${minutesOf('short')} minutes`, act: { type: 'plan', to: 'short' } },
    { id: 'nobar', label: 'A workout without a barbell', note: `Legs and arms, about ${minutesOf('nobar')} minutes`, act: { type: 'plan', to: 'nobar' } },
    { id: 'later', label: 'Do it tomorrow instead', note: 'Today stays free', act: { type: 'later' } },
  ];
  return all.filter((w) => w.id !== plan);
}
export const resumeLine = (s: State): string => { const m = moveOf(s), n = logsOf(s, m.id).length; return `You stopped after ${inWords(n)} ${n === 1 ? 'set' : 'sets'} of the ${m.name.toLowerCase()}.`; };
export function doneLine(s: State): string {
  const sets = s.logs.length, moves = new Set(s.logs.map((l) => l.move)).size;
  return sets ? `You did ${inWords(sets)} ${sets === 1 ? 'set' : 'sets'} across ${inWords(moves)} ${moves === 1 ? 'movement' : 'movements'}.` : 'No sets were logged this time.';
}

/* ---------------- movement and motion ---------------- */

/** The person, showing the current cue: one whole rep from where the cue applies, then still there again. */
export function Mover({ move, at, person, camera, plate, again, quiet, onPlaces, style }: { onPlaces?: FigureProps['onPlaces']; move?: MoveId; at?: number; person?: Person; camera?: Camera; plate?: readonly Moment[]; again?: number; quiet?: boolean; style?: StyleProp<ViewStyle> }) {
  const { s, room } = useFlow(), look = useLook(), id = move ?? moveOf(s).id;
  return <View pointerEvents="none" style={[st.mover, style]}><Figure move={id} at={at ?? cueOf(s).at} person={person ?? look.person} camera={camera} plate={plate} again={again} quiet={quiet} onPlaces={onPlaces} still={room.still} label={`A person showing the ${id.replace(/-/g, ' ')}`} /></View>;
}
/** Shows the movement again when asked. */
export function useAgain() { const [again, set] = useState(0); return { again, show: useCallback(() => set((n) => n + 1), []) }; }

/** Words that change arrive softly in place. With reduced motion they are simply there. */
export function Arrive({ id, children, style, rise = 10, slow }: { id: string; children: ReactNode; style?: StyleProp<ViewStyle>; rise?: number; slow?: boolean }) {
  const { room } = useFlow(), v = useRef(new Animated.Value(1)).current, first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return undefined; }
    if (room.still) { v.setValue(1); return undefined; }
    v.setValue(0); const run = Animated.timing(v, { toValue: 1, duration: slow ? 620 : 360, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop();
  }, [id, room.still, slow, v]);
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [rise, 0] }) }] }]}>{children}</Animated.View>;
}

/** Everything above the fixed controls. It only scrolls when the words need more room than the phone has. */
export function Body({ children, style, refTo }: { children: ReactNode; style?: StyleProp<ViewStyle>; refTo?: Ref<ScrollView> }) {
  return <ScrollView ref={refTo} style={st.fill} contentContainerStyle={[st.grow, style]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">{children}</ScrollView>;
}
/** The part of a screen above its controls. With large text it scrolls; the controls stay where they are. */
export function Upper({ children }: { children: ReactNode }) { const { room } = useFlow(); return room.big ? <Body style={st.upper}>{children}</Body> : <View style={st.fill}>{children}</View>; }
export const CREDIT = '3D body: BodyParts3D, © The Database Center for Life Science, CC BY 4.0';

export const st = StyleSheet.create({
  upper: { paddingBottom: 16 }, root: { flex: 1, overflow: 'hidden' }, fill: { flex: 1 }, grow: { flexGrow: 1 }, row: { flexDirection: 'row', gap: 10 }, wrap: { flexWrap: 'wrap' }, shrink: { flexShrink: 1 }, tight: { letterSpacing: -0.6 }, centre: { textAlign: 'center' }, line: { textDecorationLine: 'underline' },
  btn: { justifyContent: 'center', paddingHorizontal: 20, paddingVertical: 10 }, plain: { paddingHorizontal: 8, paddingVertical: 6 }, pressed: { opacity: 0.7 },
  stepper: { flexDirection: 'row', alignItems: 'center' }, step: { width: 48, alignItems: 'center', justifyContent: 'center' }, stepNear: { width: 44 }, value: { flex: 1, minWidth: 0, justifyContent: 'center' },
  bar: { gap: 10 }, barBig: { gap: 8 },
  undo: { flexDirection: 'row', alignItems: 'center', columnGap: 12, minHeight: 44, flexWrap: 'wrap' }, undoTap: { minHeight: 44, minWidth: 48, justifyContent: 'center' },
  sets: { flexDirection: 'row', gap: 10 }, set: { flex: 1, minWidth: 84 }, setNow: { flex: 1.25 }, mark: { height: 4, borderRadius: 2, marginBottom: 8 },
  mover: { overflow: 'hidden' },
});
