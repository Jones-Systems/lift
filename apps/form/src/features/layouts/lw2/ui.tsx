// The controls and the detail panels the ten versions share. A version decides where they stand and how they open.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, ScrollView, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import header from '../../../../assets/figure/figure.json';
import type { MoveId } from '../../../variants/d/moves';
import type { IconName } from '../../shared/icons';
import { capital, current, isOver, kilos, logged, moveOf, planned, QUESTIONS, setNumber, setsAll, setsDone, setsLeft, weight, word, WORKOUT, type Action, type Panel, type State, type Undo } from './data';
import { Figure } from './Figure';
import { Icon, T, useCalm, useGrow } from './text';
import { c, type, z } from './tokens';

export type Api = { s: State; act: (a: Action) => void; /** Space the phone itself needs. */ top: number; bottom: number; /** A low screen, such as 375 by 667. */ short: boolean; width: number; height: number };
const ApiContext = createContext<Api | null>(null);
export const ApiProvider = ApiContext.Provider;
export const useApi = (): Api => useContext(ApiContext)!;
/** True when text is so large that things side by side should stand below each other. */
export const useBig = () => useGrow() >= 1.4;

/** Comes in once with a short rise, or at once with reduced motion. */
export function Come({ children, style, from = 10, side = 0, ms = 420, delay = 0 }: { children: ReactNode; style?: StyleProp<ViewStyle>; from?: number; side?: number; ms?: number; delay?: number }) {
  const calm = useCalm(), v = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { if (calm) { v.setValue(1); return undefined; } const a = Animated.timing(v, { toValue: 1, duration: ms, delay, easing: Easing.bezier(0.2, 0.7, 0.2, 1), useNativeDriver: true }); a.start(); return () => a.stop(); }, [calm, v, ms, delay]);
  return <Animated.View style={[{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }, { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [side, 0] }) }] }, style]}>{children}</Animated.View>;
}

type Press = { label: string; onPress: () => void; testID?: string; style?: StyleProp<ViewStyle>; disabled?: boolean; icon?: IconName; hint?: string };
/** The one main button of a screen: the app's green pill. */
export function Main({ label, onPress, testID, style, icon, disabled, hint }: Press) {
  return <Pressable accessibilityRole="button" accessibilityLabel={hint ? `${label}. ${hint}` : label} disabled={disabled} onPress={onPress} testID={testID} style={({ pressed }) => [{ minHeight: z.n60, borderRadius: z.n30, backgroundColor: pressed ? c.accentDown : c.accent, alignItems: 'center', justifyContent: 'center', paddingHorizontal: z.n22, paddingVertical: z.n12, flexDirection: 'row', gap: z.n10 }, disabled && { opacity: z.n0_45 }, style]}>{icon ? <Icon name={icon} color={c.onAccent} /> : null}<T k="strong" color={c.onAccent} center style={{ flexShrink: 1 }}>{label}</T></Pressable>;
}
/** A second choice: a soft pill, or plain green words with `bare`. */
export function Soft({ label, onPress, testID, style, icon, bare, on, disabled, left }: Press & { bare?: boolean; on?: boolean; left?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: on, disabled }} disabled={disabled} onPress={onPress} testID={testID} style={({ pressed }) => [{ minHeight: z.n48, borderRadius: z.n24, alignItems: 'center', justifyContent: left ? 'flex-start' : 'center', flexDirection: 'row', gap: z.n8, paddingHorizontal: bare ? 0 : 18, paddingVertical: z.n8, backgroundColor: bare ? c.clear : on ? c.accent : pressed ? c.washDown : c.wash }, pressed && bare && { opacity: z.n0_6 }, disabled && { opacity: z.n0_45 }, style]}>{icon ? <Icon name={icon} size={20} color={on ? c.onAccent : c.accent} /> : null}<T k="strong" color={on ? c.onAccent : c.accent} style={{ flexShrink: 1 }}>{label}</T></Pressable>;
}
export function Round({ label, icon, onPress, testID, size = 48, tone = c.wash, color = c.accent, disabled }: Press & { icon: IconName; size?: number; tone?: string; color?: string }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} testID={testID} style={({ pressed }) => [{ width: size, height: size, borderRadius: z.n40, backgroundColor: pressed ? c.washDown : tone, alignItems: 'center', justifyContent: 'center' }, disabled && { opacity: z.n0_4 }]}><Icon name={icon} color={color} /></Pressable>;
}
export const Gap = ({ h = 0, w = 0, flex }: { h?: number; w?: number; flex?: number }) => <View style={flex ? { flex } : { height: h, width: w }} />;

/** Reports a change where it happened, with Undo beside it. It always takes the same height, so nothing else moves. */
export function UndoLine({ where, style, high = 48, rest, tone }: { where: Undo['where'] | readonly Undo['where'][]; style?: StyleProp<ViewStyle>; high?: number; rest?: ReactNode; tone?: string }) {
  const { s, act } = useApi(), u = s.undo, here = u && (typeof where === 'string' ? [where] : where).includes(u.where) ? u : null;
  return (
    <View accessibilityLiveRegion="polite" style={[{ minHeight: high, justifyContent: 'center' }, style]}>
      {here ? <Come key={here.text} from={4}><View style={{ flexDirection: 'row', alignItems: 'center', gap: z.n14 }}><T k="note" color={tone ?? c.ink} style={{ flex: 1 }} testID="lw2-changed">{here.text}</T><Soft bare label="Undo" icon="undo-2" onPress={() => act({ type: 'undo' })} testID="lw2-undo" /></View></Come> : rest ?? null}
    </View>
  );
}

/** One number with less and more beside it. */
export function Step({ what, big, down }: { what: 'reps' | 'kg'; big?: boolean; /** Stands upright, more on top. */ down?: boolean }) {
  const { s, act } = useApi(), m = moveOf(current(s).move), kg = what === 'kg', n = kg ? s.draft.kg : s.draft.reps, by = kg ? m.step : 1, unit = kg ? (m.each ? 'kg each' : 'kg') : 'reps';
  if (n === null) return <View style={{ alignItems: 'center', justifyContent: 'center', minHeight: down ? 148 : 76, flex: down ? undefined : 1 }}><T k="strong" center>Bodyweight</T></View>;
  const set = (to: number) => act(kg ? { type: 'kg', to } : { type: 'reps', to }), size = big ? 56 : 48;
  const less = <Round icon="minus" size={size} label={`Less ${kg ? 'weight' : 'reps'}`} onPress={() => set(n - by)} testID={`lw2-${what}-less`} />, more = <Round icon="plus" size={size} label={`More ${kg ? 'weight' : 'reps'}`} onPress={() => set(n + by)} testID={`lw2-${what}-more`} />;
  const number = <View accessible accessibilityLabel={`${n} ${unit}`} style={{ alignItems: 'center', minWidth: z.n50 }}><T k="number" testID={`lw2-${what}`} style={{ fontVariant: ['tabular-nums'] }}>{n}</T><T k="note" quiet center numberOfLines={1} style={{ marginTop: -z.n2 }}>{unit}</T></View>;
  return <View style={down ? { alignItems: 'center', gap: z.n2 } : { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: z.n76 }}>{down ? <>{more}{number}{less}</> : <>{less}{number}{more}</>}</View>;
}
/** Reps and weight side by side, or below each other when text is large. */
export function Steps() { const big = useBig(), { width } = useApi(); return <View style={{ flexDirection: big ? 'column' : 'row', gap: big ? 4 : width < 390 ? 10 : 22 }}><Step what="reps" /><Step what="kg" /></View>; }

/** The sets of one exercise, side by side. Done sets carry their result. */
export function SetsRow({ onPaper = true, align = 'flex-start' }: { onPaper?: boolean; align?: ViewStyle['justifyContent'] }) {
  const { s } = useApi(), i = current(s);
  return (
    <View accessible accessibilityLabel={`Set ${setNumber(s)} of ${i.sets}`} style={{ flexDirection: 'row', gap: z.n8, justifyContent: align }}>
      {Array.from({ length: i.sets }, (_, n) => { const done = i.done[n], now = n === i.done.length; return <View key={n} style={{ minWidth: z.n44, minHeight: z.n32, borderRadius: z.n24, paddingHorizontal: z.n12, alignItems: 'center', justifyContent: 'center', backgroundColor: now ? c.accent : done ? c.sage : onPaper ? c.deep : c.glass }}><T k="note" color={now ? c.onAccent : done ? c.ink : c.soft} style={{ fontVariant: ['tabular-nums'] }}>{done ? `${done.reps}` : n + 1}</T></View>; })}
    </View>
  );
}

/** A way into the panels: help, what is left, another exercise, a pause. */
export function useOpen() { const { act } = useApi(); return { open: (to: Panel) => act({ type: 'panel', to }), pause: () => act({ type: 'pause' }) }; }

export const PANEL_TITLE: Record<Exclude<Panel, null>, string> = { swap: 'Use another exercise', coach: 'How can I help?', plan: 'What is left', end: 'Would you like to finish here?' };
/** The words and choices of a panel, without any frame round them. */
export function PanelBody({ ground = c.white }: { ground?: string }) {
  const { s } = useApi();
  return s.panel === 'swap' ? <Swap ground={ground} /> : s.panel === 'coach' ? <Coach /> : s.panel === 'plan' ? <Plan /> : s.panel === 'end' ? <End /> : null;
}
function Swap({ ground }: { ground: string }) {
  const { s, act } = useApi(), m = moveOf(current(s).move), big = useBig(), taken = s.items.map((x) => x.move), choices = m.swaps.filter(([id]) => !taken.includes(id));
  return (
    <View style={{ gap: z.n6 }}>
      <T quiet>{choices.length ? 'These train much the same muscles. Your sets so far stay saved.' : 'This is already the replacement. You can move it to the end instead.'}</T>
      {choices.map(([id, why]) => (
        <Pressable key={id} accessibilityRole="button" accessibilityLabel={`Use ${moveOf(id).name}. ${why}`} onPress={() => act({ type: 'swap', to: id })} testID={`lw2-swap-${id}`} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: z.n16, paddingVertical: z.n8, minHeight: z.n92 }, pressed && { opacity: z.n0_6 }]}>
          {big ? null : <View pointerEvents="none"><Figure move={id} ground={ground} at={moveOf(id).far} tap={false} style={{ width: z.n92, height: z.n92 }} /></View>}
          <View style={{ flex: 1 }}><T k="head">{moveOf(id).name}</T><T k="note" quiet>{why}</T></View><Icon name="chevron-right" color={c.accent} />
        </Pressable>
      ))}
      <Soft bare left label="Do this one later instead" icon="chevron-down" onPress={() => act({ type: 'later' })} testID="lw2-later" />
    </View>
  );
}
export function Plan({ all = true }: { all?: boolean }) {
  const { s, act } = useApi();
  return (
    <View style={{ gap: z.n16 }}>
      <T quiet>{`${setsLeft(s)}. You can stop at any point and keep what you have done.`}</T>
      {s.items.map((i, n) => {
        const m = moveOf(i.move), over = isOver(i), now = n === s.at; if (!all && !now && over) return null;
        return <View key={`${i.move}-${n}`} style={{ flexDirection: 'row', gap: z.n14, alignItems: 'flex-start' }}><View style={{ width: z.n24, height: z.n28, alignItems: 'center', justifyContent: 'center' }}>{over ? <Icon name="check" color={c.accent} /> : <View style={{ width: now ? 12 : 8, height: now ? 12 : 8, borderRadius: z.n8, backgroundColor: now ? c.accent : c.faint }} />}</View><View style={{ flex: 1 }}><T k={now ? 'head' : 'strong'} color={over ? c.soft : c.ink}>{m.name}</T><T k="note" quiet>{i.done.length ? `${i.done.length} of ${i.sets} sets done` : planned(i)}</T></View></View>;
      })}
      <Soft bare left label="Finish the workout here" onPress={() => act({ type: 'panel', to: 'end' })} testID="lw2-end" />
      <Credit />
    </View>
  );
}
/** Who made the 3D body. Its licence asks for this wherever the body is shown. */
export const Credit = () => <T k="note" quiet>{`3D body: ${header.body}. Muscle map: ${header.attribution}, adapted.`}</T>;
function End() {
  const { act, s } = useApi(), n = s.items.reduce((k, i) => k + i.done.length, 0);
  return <View style={{ gap: z.n12 }}><T quiet>{n ? `The ${n === 1 ? 'set' : `${n} sets`} you have done will be kept, and the rest can wait for another day.` : 'You have not saved a set yet. You can come back to this workout at any time.'}</T><Main label="Finish here" onPress={() => act({ type: 'finish' })} testID="lw2-finish" /><Soft label="Carry on" onPress={() => act({ type: 'panel', to: null })} testID="lw2-carry-on" /></View>;
}
/** Help from the coach: a few answers to tap and a box for your own words. */
export function Coach() {
  const { s, act } = useApi(), [text, setText] = useState(''), send = (words: string) => { const w = words.trim(); if (w) { act({ type: 'ask', text: w }); setText(''); } }, latest = s.said.slice(-2);
  return (
    <View style={{ gap: z.n12 }}>
      {latest.length ? <Come key={s.said.length} from={6}><T k="note" quiet>{`You asked: “${latest[0].text}”`}</T><T k="body" style={{ marginTop: z.n6 }} testID="lw2-answer">{latest[1].text}</T></Come> : <T quiet>Your place is kept while we talk.</T>}
      {latest.length ? <Soft label="Use another exercise" icon="repeat" onPress={() => act({ type: 'panel', to: 'swap' })} testID="lw2-coach-swap" style={{ alignSelf: 'flex-start' }} /> : null}
      {QUESTIONS.filter((q) => q !== latest[0]?.text).slice(0, latest.length ? 2 : 3).map((q, n) => <Soft key={q} label={q} left onPress={() => (q === QUESTIONS[2] ? act({ type: 'panel', to: 'swap' }) : send(q))} testID={`lw2-ask-${n}`} style={{ alignSelf: 'flex-start' }} />)}
      <Ask value={text} onChange={setText} onSend={() => send(text)} label="Ask in your own words" />
    </View>
  );
}
export function Ask({ value, onChange, onSend, label }: { value: string; onChange: (t: string) => void; onSend: () => void; label: string }) {
  const by = Math.min(useGrow(), 1.6);
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: z.n8, backgroundColor: c.white, borderRadius: z.n28, borderWidth: z.n1_5, borderColor: c.faint, paddingLeft: z.n18, paddingRight: z.n5, minHeight: z.n56 }}><TextInput accessibilityLabel={label} placeholder={label} placeholderTextColor={c.soft} value={value} onChangeText={onChange} onSubmitEditing={onSend} testID="lw2-text" allowFontScaling={false} style={[{ flex: 1, minWidth: 0, minHeight: z.n48, color: c.ink, fontFamily: type.body.fontFamily, fontSize: type.body.fontSize * by }, { outlineStyle: 'none' } as object]} /><Round icon="arrow-right" label="Send" size={46} tone={c.accent} color={c.onAccent} onPress={onSend} testID="lw2-send" /></View>;
}

/** A panel that comes up from the foot of the screen. The rest stays visible and unmoved behind it. */
export function Sheet() {
  const { s, act, bottom, height, top } = useApi(); if (!s.panel) return null;
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'flex-end' }}>
      <Pressable accessibilityLabel="Close" onPress={() => act({ type: 'panel', to: null })} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: c.scrim }} />
      <Come key={s.panel} from={40}><View accessibilityViewIsModal style={{ backgroundColor: c.white, borderTopLeftRadius: z.n28, borderTopRightRadius: z.n28, maxHeight: height - top - 24, paddingBottom: bottom }}>
        <PanelTop /><ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: z.n24, paddingBottom: z.n18 }} keyboardShouldPersistTaps="handled"><PanelBody /></ScrollView>
      </View></Come>
    </View>
  );
}
export function PanelTop({ back }: { back?: boolean }) {
  const { s, act } = useApi(); if (!s.panel) return null;
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: z.n12, paddingLeft: z.n24, paddingRight: z.n14, paddingTop: z.n16, paddingBottom: z.n8 }}><T k="head" accessibilityRole="header" style={{ flex: 1 }}>{PANEL_TITLE[s.panel]}</T><Round icon={back ? 'chevron-down' : 'x'} label="Close" onPress={() => act({ type: 'panel', to: null })} testID="lw2-close" tone={c.clear} color={c.ink} /></View>;
}

/** A pause takes the whole screen in one calm tone and says where you were. */
export function Paused() {
  const { s, act, top, bottom } = useApi(), i = current(s), m = moveOf(i.move); if (!s.paused) return null;
  return (
    <View accessibilityViewIsModal style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}><Come from={0} style={{ flex: 1, backgroundColor: c.sage, paddingTop: top + 28, paddingBottom: bottom + 18, paddingHorizontal: z.n28 }}>
      <Gap flex={1} /><T k="display" accessibilityRole="header">Paused</T><T k="cue" style={{ marginTop: z.n12 }}>{`You are at ${m.name.toLowerCase()}, set ${setNumber(s)} of ${i.sets}. The clock has stopped, and your place is kept.`}</T>
      <Gap flex={2} /><Main label="Carry on" onPress={() => act({ type: 'resume' })} testID="lw2-resume" /><Soft bare label="Finish the workout here" onPress={() => act({ type: 'finish' })} testID="lw2-pause-finish" style={{ marginTop: z.n8 }} />
    </Come></View>
  );
}

/** What the workout came to, in sentences. */
export function Results({ gap = 14 }: { gap?: number }) {
  const { s } = useApi();
  return <View style={{ gap }}>{s.items.filter((i) => i.done.length).map((i, n) => { const m = moveOf(i.move), same = i.done.every((l) => l.kg === i.done[0].kg); return <View key={`${i.move}-${n}`}><T k="strong">{m.name}</T><T k="note" quiet>{same ? `${joined(i.done.map((l) => l.reps))} reps, ${weight(i.done[0].kg, m.each)}` : i.done.map((l) => logged(l, m.each)).join('; ')}</T></View>; })}</View>;
}
export const joined = (list: readonly (string | number)[]): string => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`);
export const doneLine = (s: State): string => { const n = s.items.reduce((k, i) => k + i.done.length, 0); return `${n === 1 ? 'One set' : `${capital(word(n))} sets`} in ${Math.max(1, Math.round(s.seconds / 60))} ${Math.round(s.seconds / 60) > 1 ? 'minutes' : 'minute'}.`; };

/** The end of a workout, and the page after it is saved. */
export function Finish({ ground = c.paper }: { ground?: string }) {
  const { s, act, top, bottom } = useApi(), saved = s.phase === 'saved', none = !setsDone(s);
  return (
    <View style={{ flex: 1, backgroundColor: ground }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: z.n26, paddingTop: top + 30, paddingBottom: z.n20 }}><Come key={String(saved)}>
        <T k="display" accessibilityRole="header">{saved ? 'Saved' : setsDone(s) === setsAll(s) ? 'That is the last set' : 'Good, that is enough'}</T><T k="cue" quiet style={{ marginTop: z.n8, marginBottom: z.n26 }}>{saved ? `${WORKOUT.name} is in your history.` : none ? 'No sets were saved. This workout will wait for you.' : doneLine(s)}</T><Results /><Gap h={28} /><Credit />
      </Come></ScrollView>
      <View style={{ paddingHorizontal: z.n26, paddingBottom: bottom + 12 }}>
        {saved ? <Soft label="Back to the beginning" onPress={() => act({ type: 'again' })} testID="lw2-again" /> : <><UndoLine where="log" />{none ? <Main label="Back to the beginning" onPress={() => act({ type: 'again' })} testID="lw2-again" /> : <Main label="Save workout" onPress={() => act({ type: 'save' })} testID="lw2-save" />}</>}
      </View>
    </View>
  );
}

/** One line for each exercise, for the page before a workout starts. */
export function Listing({ figures, large, size = 64, gap = 6, ground = c.paper }: { figures?: boolean; large?: boolean; size?: number; gap?: number; ground?: string }) {
  const { s } = useApi(), big = useBig();
  return <View style={{ gap }}>{s.items.map((i) => { const m = moveOf(i.move); return <View key={i.move} style={{ flexDirection: 'row', alignItems: 'center', gap: z.n16, minHeight: figures && !big ? size : 52 }}>{figures && !big ? <Figure move={i.move as MoveId} ground={ground} at={m.far} tap={false} style={{ width: size, height: size }} /> : null}<View style={{ flex: 1 }}><T k={large ? 'head' : 'strong'}>{m.name}</T><T k="note" quiet>{capital(planned(i))}</T></View></View>; })}</View>;
}
export const kgWord = (s: State): string => (s.draft.kg === null ? 'bodyweight' : kilos(s.draft.kg));
export const restWord = (n: number): string => (n > 0 ? 'Rest a little' : 'Ready when you are');
