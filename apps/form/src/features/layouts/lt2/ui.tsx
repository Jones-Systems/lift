// Pieces the ten versions share: lettering, buttons, the figure on the page, the set log, and the few panels any version can
// open (calendar, coach, recorded, the question before a workout). Each version decides where they stand.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { Icon } from '../../../variants/a/art';
import type { IconName } from '../../../variants/a/assets/generatedicons';
import { SimulatedChrome, TabBar } from '../../../variants/a/frame';
import { cuesOf } from '../../../variants/d/moves';
import { Figure } from './Figure';
import type { FigureProps } from './figureProps';
import {
  canStart, clock, hasRecords, isMissed, isOn, isRest, longDate, MONTH, NAME, planFor, recorded, say, setsIn, SNACK, startLabel, suggestions, weekday, weekOf, weight, type Action, type Place, type State,
} from './model';

/** One treatment: neutrals round the one green. */
export type Look = { page: string; raised: string; sunk: string; ink: string; soft: string; line: string; green: string; onGreen: string; tint: string; title: string; titleWeight?: 'normal'; pill: number; shadow?: string };
export const PAPER: Look = { page: '#fcfbf7', raised: '#ffffff', sunk: '#f4f2ec', ink: '#193d38', soft: '#506d65', line: '#e0e1d9', green: '#0b6957', onGreen: '#ffffff', tint: '#e9f0ea', title: 'Newsreader500', pill: 28 };

export type Ctx = { s: State; act: (a: Action) => void; look: Look; calm: boolean; scale: number; W: number; H: number; short: boolean; /** Text is large enough that side by side becomes one under the other. */ big: boolean; top: number; bottom: number; chrome: boolean };
export const Lt2Context = createContext<Ctx | null>(null);
export const useLt2 = (): Ctx => { const c = useContext(Lt2Context); if (!c) throw new Error('Outside the page'); return c; };

const ROLE = { hero: [40, 45, 1.25], title: [31, 36, 1.35], head: [24, 30, 1.45], lede: [21, 30, 1.6], body: [17, 25, 9], strong: [17, 25, 9], small: [16, 22, 9], label: [15, 20, 1.5], number: [34, 40, 1.4], button: [17, 23, 1.45] } as const;
export type Role = keyof typeof ROLE;
const SERIF: readonly Role[] = ['hero', 'title', 'head', 'number'];
export function T({ r = 'body', soft, green, center, it, size, style, ...rest }: TextProps & { r?: Role; soft?: boolean; green?: boolean; center?: boolean; it?: boolean; size?: number }) {
  const { look, scale } = useLt2(), [fs, lh, cap] = ROLE[r], k = Math.min(scale, cap) * (size ? size / fs : 1);
  const family = it ? 'NewsreaderItalic400' : r === 'lede' ? 'Newsreader400' : SERIF.includes(r) ? look.title : r === 'strong' || r === 'button' || r === 'label' ? 'AtkinsonNext600' : 'AtkinsonNext400';
  const own: TextStyle = { fontFamily: family, fontSize: fs * k, lineHeight: Math.round(lh * k), color: green ? look.green : soft ? look.soft : look.ink, letterSpacing: r === 'hero' || r === 'title' ? -0.3 : 0, textAlign: center ? 'center' : undefined, ...(SERIF.includes(r) || r === 'lede' ? { textWrap: r === 'lede' ? 'pretty' : 'balance' } as object : null) };
  return <Text accessibilityRole={r === 'hero' || r === 'title' ? 'header' : undefined} {...rest} style={[own, r === 'number' && { fontVariant: ['tabular-nums', 'lining-nums'] }, style]} />;
}

/** Comes in once, quietly, whenever `on` changes. Nothing moves with reduced motion. */
export function Ease({ on, children, style, from = 8, sideways }: { on?: string | number; children: ReactNode; style?: StyleProp<ViewStyle>; from?: number; sideways?: boolean }) {
  const { calm } = useLt2(), v = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { if (calm) { v.setValue(1); return; } v.setValue(0); Animated.timing(v, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [on, calm, v]);
  const shift = v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] });
  return <Animated.View style={[style, { opacity: v, transform: [sideways ? { translateX: shift } : { translateY: shift }] }]}>{children}</Animated.View>;
}

export function Tap({ onPress, label, children, style, on, role = 'button', testID, disabled }: { onPress: () => void; label?: string; children: ReactNode; style?: StyleProp<ViewStyle>; on?: boolean; role?: 'button' | 'radio' | 'tab'; testID?: string; disabled?: boolean }) {
  return <Pressable testID={testID} disabled={disabled} accessibilityRole={role} accessibilityLabel={label} accessibilityState={role === 'button' ? { disabled: !!disabled } : { selected: !!on, checked: role === 'radio' ? !!on : undefined }} onPress={onPress} style={({ pressed }) => [{ minHeight: 44, justifyContent: 'center' }, style, pressed && { opacity: 0.6 }]}>{children}</Pressable>;
}
export function Main({ label, onPress, style, testID = 'lt2-main' }: { label: string; onPress: () => void; style?: StyleProp<ViewStyle>; testID?: string }) {
  const { look } = useLt2();
  return <Tap testID={testID} onPress={onPress} style={[{ minHeight: 56, borderRadius: look.pill, backgroundColor: look.green, paddingHorizontal: 22, paddingVertical: 10, alignItems: 'center' }, style]}><T r="button" center size={18} style={{ color: look.onGreen }}>{label}</T></Tap>;
}
export function Quiet({ label, onPress, style, icon, testID, center }: { label: string; onPress: () => void; style?: StyleProp<ViewStyle>; icon?: IconName; testID?: string; center?: boolean }) {
  const { look } = useLt2();
  return <Tap testID={testID} onPress={onPress} style={[{ flexDirection: 'row', alignItems: 'center', justifyContent: center ? 'center' : 'flex-start', gap: 6, flexShrink: 1 }, style]}><T r="button" green style={{ flexShrink: 1 }}>{label}</T>{icon ? <View style={{ flexShrink: 0 }}><Icon name={icon} size={18} color={look.green} /></View> : null}</Tap>;
}
export function IconTap({ icon, label, onPress, style, testID }: { icon: IconName; label: string; onPress: () => void; style?: StyleProp<ViewStyle>; testID?: string }) {
  const { look } = useLt2();
  return <Tap testID={testID} label={label} onPress={onPress} style={[{ width: 48, height: 48, alignItems: 'center' }, style]}><Icon name={icon} size={24} color={look.ink} /></Tap>;
}
/** One of a few answers. */
export function Choice({ label, on, onPress, style, testID }: { label: string; on?: boolean; onPress: () => void; style?: StyleProp<ViewStyle>; testID?: string }) {
  const { look } = useLt2();
  return <Tap testID={testID} role={on === undefined ? 'button' : 'radio'} on={on} onPress={onPress} style={[{ minHeight: 46, borderRadius: 23, paddingHorizontal: 17, paddingVertical: 8, backgroundColor: on ? look.ink : look.tint }, style]}><T r="button" center style={on ? { color: '#ffffff' } : null}>{label}</T></Tap>;
}
/** What just changed, where it changed, with Undo beside it. */
export function Changed({ place, style }: { place: Place; style?: StyleProp<ViewStyle> }) {
  const { s, act } = useLt2(), n = s.notice; if (!n || n.place !== place) return null;
  return <View accessibilityLiveRegion="polite" style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }, style]}><T r="small" style={{ flexShrink: 1 }}>{n.text}</T><Tap testID="lt2-undo" onPress={() => act({ type: 'undo' })} style={{ paddingHorizontal: 6 }}><T r="strong" green style={{ textDecorationLine: 'underline' }}>Undo</T></Tap></View>;
}

/* ---------------- the page ---------------- */

export function Tabs() {
  const { s, act, bottom } = useLt2();
  return <TabBar register={false} current={s.panel === 'calendar' ? 'plan' : s.panel === 'coach' ? 'coach' : s.panel === 'recorded' ? 'progress' : 'today'} bottomInset={bottom}
    onSelect={(id) => (id === 'plan' ? act({ type: 'panel', panel: 'calendar' }) : id === 'coach' ? act({ type: 'panel', panel: 'coach' }) : id === 'progress' ? act({ type: 'panel', panel: 'recorded' }) : id === 'workout' ? act({ type: canStart(s) ? 'ask' : 'home' }) : act({ type: 'home' }))} />;
}
/** The wordmark and the two places most often opened, for versions without a tab bar. */
export function Masthead({ children }: { children?: ReactNode }) {
  const { act } = useLt2();
  return <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingLeft: 24, paddingRight: 12 }}><T r="head" style={{ flex: 1, fontFamily: 'Bricolage700', letterSpacing: -0.4 }}>{children ?? 'form'}</T><IconTap testID="lt2-calendar" icon="calendar-days" label="Open the calendar" onPress={() => act({ type: 'panel', panel: 'calendar' })} /><IconTap testID="lt2-coach" icon="message-circle" label="Ask the coach" onPress={() => act({ type: 'panel', panel: 'coach' })} /></View>;
}
export function Page({ children, tabs, foot, tone, scroll = true, pad = 24, topPad }: { children: ReactNode; tabs?: boolean; foot?: ReactNode; tone?: string; scroll?: boolean; pad?: number; topPad?: number }) {
  const { look, top, bottom, big } = useLt2(), inner = { paddingHorizontal: pad, paddingBottom: 16 };
  return (
    <View style={{ flex: 1, backgroundColor: tone ?? look.page }}>
      <View style={{ height: topPad ?? top }} />
      {scroll || big ? <ScrollView style={{ flex: 1 }} contentContainerStyle={[inner, { flexGrow: 1 }]} showsVerticalScrollIndicator={false}>{children}</ScrollView> : <View style={[{ flex: 1 }, inner]}>{children}</View>}
      {foot ? <View style={{ paddingHorizontal: pad, paddingTop: 8, paddingBottom: tabs ? 12 : Math.max(bottom, 14) }}>{foot}</View> : null}
      {tabs ? <Tabs /> : null}
    </View>
  );
}

/** Fills the screen; with large text it scrolls instead, so nothing is cut off. */
export function Fit({ children, style, tone }: { children: ReactNode; style?: StyleProp<ViewStyle>; tone?: string }) {
  const { big, look } = useLt2();
  return big ? <ScrollView style={{ flex: 1, backgroundColor: tone ?? look.page }} contentContainerStyle={[style, { flexGrow: 1 }]}>{children}</ScrollView> : <View style={[{ flex: 1, backgroundColor: tone ?? look.page }, style]}>{children}</View>;
}

/** Seven days in a line. Tapping one shows it where the version says. */
export function Week({ onPick, style, large }: { onPick?: (day: number) => void; style?: StyleProp<ViewStyle>; large?: boolean }) {
  const { s, act, look } = useLt2();
  return (
    <View accessibilityRole="tablist" accessibilityLabel="This week" style={[{ flexDirection: 'row' }, style]}>
      {weekOf(s.today).map((d) => { const e = s.days[d], on = s.selected === d, now = d === s.today; return (
        <Tap key={d} role="tab" on={on} testID={`lt2-day-${d}`} label={`${longDate(d)}. ${now ? 'Today. ' : ''}${e === 'done' ? 'Recorded' : e === 'planned' ? 'Workout planned' : e === 'missed' ? 'Not done' : 'Rest'}`} onPress={() => (onPick ? onPick(d) : act({ type: 'select', day: d }))} style={{ flex: 1, alignItems: 'center', paddingVertical: 4 }}>
          <T r="label" soft={!on} center>{weekday(d).slice(0, 3)}</T>
          <View style={{ width: large ? 44 : 38, height: large ? 44 : 38, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? look.ink : 'transparent' }}><T r="head" size={large ? 24 : 21} style={{ fontVariant: ['lining-nums'], color: on ? '#fff' : look.ink }}>{d}</T></View>
          <Mark day={d} />
        </Tap>); })}
    </View>
  );
}
/** Recorded is a tick, planned a short line, missed an open one. Never colour alone. */
export function Mark({ day }: { day: number }) {
  const { s, look } = useLt2(), e = s.days[day];
  return <View style={{ height: 16, alignItems: 'center', justifyContent: 'center' }}>{e === 'done' ? <Icon name="check" size={16} color={look.green} /> : e ? <View style={{ width: 14, height: e === 'planned' ? 4 : 6, borderRadius: 3, backgroundColor: e === 'planned' ? look.green : 'transparent', borderWidth: e === 'planned' ? 0 : 1.5, borderColor: look.soft }} /> : null}</View>;
}
/** The whole month. `under` opens beneath the week of the chosen day. */
export function Month({ onPick, under, cell = 44 }: { onPick: (day: number) => void; under?: ReactNode; cell?: number }) {
  const { s, look } = useLt2(), cells = [...Array<null>(MONTH.blank).fill(null), ...Array.from({ length: MONTH.days }, (_, i) => i + 1)], rows: (number | null)[][] = [];
  while (cells.length) { const row = cells.splice(0, 7); while (row.length < 7) row.push(null); rows.push(row); }
  return (
    <View>
      <View style={{ flexDirection: 'row' }}>{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <View key={d} style={{ flex: 1 }}><T r="label" soft center>{d}</T></View>)}</View>
      {rows.map((row, i) => (
        <View key={i}>
          <View style={{ flexDirection: 'row' }}>{row.map((d, k) => { if (!d) return <View key={k} style={{ flex: 1 }} />; const on = d === s.selected, e = s.days[d], now = d === s.today; return (
            <Tap key={k} testID={`lt2-month-${d}`} label={`${longDate(d)}. ${now ? 'Today. ' : ''}${e === 'done' ? 'Recorded' : e === 'planned' ? 'Workout planned' : e === 'missed' ? 'Not done' : 'Rest'}`} onPress={() => onPick(d)} style={{ flex: 1, height: Math.max(44, cell), alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? look.ink : e === 'done' ? look.tint : 'transparent', borderWidth: now && !on ? 1.5 : 0, borderColor: look.ink }}>
                <T r={e ? 'head' : 'body'} size={e ? 20 : 18} soft={!e && !on} style={{ fontVariant: ['lining-nums'], lineHeight: 24, ...(on ? { color: '#fff' } : null) }}>{d}</T>
                {e === 'planned' ? <View style={{ position: 'absolute', bottom: 4, width: 12, height: 3, borderRadius: 2, backgroundColor: on ? '#fff' : look.green }} /> : null}
              </View>
            </Tap>); })}</View>
          {under && row.includes(s.selected) ? under : null}
        </View>
      ))}
    </View>
  );
}
/** What a chosen day holds and what can be done with it. */
export function DayDetail({ day, move = true, style }: { day: number; move?: boolean; style?: StyleProp<ViewStyle> }) {
  const { s, act } = useLt2(), { title, line } = say(s, day), e = s.days[day], free = [1, 2, 3].map((n) => day + n).find((d) => !s.days[d]);
  return (
    <View style={style}>
      <T r="label" soft>{day === s.today ? `Today, ${longDate(day)}` : longDate(day)}</T>
      <T r="head">{title}</T><T soft>{line}</T>
      <Changed place="day" />
      {move && e === 'planned' && day >= s.today ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 20 }}>{free ? <Quiet testID="lt2-later" label={`Move to ${weekday(free)}`} onPress={() => act({ type: 'reschedule', from: day, to: free })} /> : null}{day > s.today && !s.days[s.today] ? <Quiet label="Bring to today" onPress={() => act({ type: 'reschedule', from: day, to: s.today })} /> : null}</View> : null}
    </View>
  );
}
/** The movements in the workout, in words. */
export function Contents({ style, onPick }: { style?: StyleProp<ViewStyle>; onPick?: (i: number) => void }) {
  const { s, big } = useLt2();
  return <View style={style}>{planFor(s.minutes).map((m, i) => { const row = <View style={{ flexDirection: big ? 'column' : 'row', justifyContent: 'space-between', gap: big ? 0 : 12, paddingVertical: 5 }}><T r="strong" style={{ flexShrink: 1 }}>{m.name}</T><T soft>{`${m.sets === 1 ? '1 set' : `${m.sets} sets`}, ${weight(m.kg, m.each)}`}</T></View>; return onPick ? <Tap key={m.id} onPress={() => onPick(i)}>{row}</Tap> : <View key={m.id}>{row}</View>; })}</View>;
}
/** The second thing one could do: a snack on a workout day, letting a missed one go, or training after all on a rest day. */
export function SnackLine({ style }: { style?: StyleProp<ViewStyle> }) {
  const { s, act } = useLt2();
  if (isRest(s)) return <Quiet testID="lt2-instead" style={style} icon="chevron-right" label={startLabel(s)} onPress={() => act({ type: 'ask' })} />;
  if (isMissed(s)) return <Quiet testID="lt2-let-go" style={style} label="Leave it out and carry on" onPress={() => act({ type: 'let-go' })} />;
  return <Quiet testID="lt2-snack" style={style} icon="chevron-right" label={s.snacks ? 'Another 3-minute snack' : isOn(s) ? 'Short of time? A 3-minute snack' : 'A 3-minute snack, if you like'} onPress={() => act({ type: 'snack' })} />;
}
/** The one thing to do now. A workout asks first; a snack starts at once. */
export function StartButton({ style }: { style?: StyleProp<ViewStyle> }) {
  const { s, act } = useLt2();
  if (!canStart(s)) return <Main testID="lt2-start" style={style} label="See what was recorded" onPress={() => act({ type: 'panel', panel: 'recorded' })} />;
  return isRest(s) ? <Main testID="lt2-snack" style={style} label={s.snacks ? 'Another 3-minute snack' : 'Start a 3-minute snack'} onPress={() => act({ type: 'snack' })} /> : <Main testID="lt2-start" style={style} label={startLabel(s)} onPress={() => act({ type: 'ask' })} />;
}
/** What fills the page when no workout waits: the snack on a rest day, otherwise the workout in question. */
export function DayBody({ style }: { style?: StyleProp<ViewStyle> }) {
  const { s, short, big } = useLt2(); if (isOn(s)) return null;
  if (!isRest(s)) return <View style={style}><T r="label" soft style={{ marginBottom: 4 }}>{isMissed(s) ? 'What it holds' : 'What you did'}</T><Contents /></View>;
  return <View style={[{ flex: 1 }, style]}>{big ? null : <Fig move="calf-raise" body turn={-1.9} style={{ flex: 1, minHeight: short ? 120 : 200, marginHorizontal: -20 }} />}<T r="head">If you feel like moving</T><T soft>{`${SNACK.map((m) => m.name).join(', ').replace(/, ([^,]*)$/, ' and $1').toLowerCase().replace(/^./, (x) => x.toUpperCase())}. About three minutes, no equipment.`}</T></View>;
}

/* ---------------- in a workout ---------------- */

export function useCurrent() {
  const { s } = useLt2(), plan = planFor(s.minutes), m = plan[s.move], done = s.log[s.move] ?? [], set = Math.min(done.length + 1, m.sets), complete = done.length >= m.sets;
  return { plan, m, done, set, complete, cues: cuesOf(m.id), all: setsIn(plan), count: recorded(s) };
}
/** Seconds since the last set was recorded, up to the suggested rest. */
export function useRest(seconds = 90): number | null {
  const { s, act } = useLt2(), [now, setNow] = useState(() => Date.now()), from = s.restFrom;
  useEffect(() => { if (from === null) return undefined; setNow(Date.now()); const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, [from]);
  const left = from === null ? null : Math.max(0, Math.ceil(seconds - (now - from) / 1000));
  useEffect(() => { if (left === 0) act({ type: 'rested' }); }, [left, act]);
  return left;
}
export const mmss = (n: number) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
export function Fig({ move, body, ...rest }: Partial<FigureProps> & { body?: boolean }) {
  const { look, calm, s } = useLt2(), at = move ?? planFor(s.minutes)[s.move].id;
  return <Figure calm={calm} ground={rest.ground ?? look.page} move={at} bodyweight={body} label={`A person doing the ${at.replaceAll('-', ' ')}`} {...rest} />;
}
function Step({ label, value, onLess, onMore, id, fill }: { fill: boolean; label: string; value: string; onLess: () => void; onMore: () => void; id: string }) {
  const { look, W, big } = useLt2(), narrow = W < 390 && !big;
  const round = { width: 48, height: 48, borderRadius: 24, alignItems: 'center' as const, backgroundColor: look.tint };
  return (
    <View style={{ flex: fill ? 1 : undefined }}>
      <T r="label" soft center>{label}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 }}>
        <Tap testID={`lt2-${id}-less`} label={`Less ${label.toLowerCase()}`} onPress={onLess} style={round}><Icon name="minus" size={22} color={look.ink} /></Tap>
        <T r="number" center size={value.length > 3 && !big ? (narrow ? 22 : 26) : narrow ? 29 : 33} accessibilityLiveRegion="polite">{value}</T>
        <Tap testID={`lt2-${id}-more`} label={`More ${label.toLowerCase()}`} onPress={onMore} style={round}><Icon name="plus" size={22} color={look.ink} /></Tap>
      </View>
    </View>
  );
}
/** Sets go sideways. Everything here keeps its place: the line above has its room whether or not it says something. */
export function Log({ style, sets = true, stack, words }: { /** Written as a sentence, in the letter. */ words?: boolean; style?: StyleProp<ViewStyle>; sets?: boolean; /** One control under the other, for a narrow column. */ stack?: boolean }) {
  const { s, act, look, big } = useLt2(), { m, done, set, complete } = useCurrent(), rest = useRest();
  return (
    <View style={style}>
      <View style={{ minHeight: 44, justifyContent: 'center' }}>
        {s.notice ? <Changed place="set" /> : <T r="small" soft>{complete ? 'Every set here is recorded.' : `${hasRecords(s) ? 'Last time' : 'To begin with'}, ${m.reps} at ${weight(m.kg, m.each)}.`}</T>}
      </View>
      {sets ? <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>{Array.from({ length: m.sets }, (_, i) => { const d = done[i], on = i === done.length; return (
        <View key={i} accessible accessibilityLabel={d ? `Set ${i + 1}, recorded, ${d.reps} at ${weight(d.kg)}` : `Set ${i + 1}${on ? ', now' : ''}`} style={{ flex: 1, minHeight: 34, justifyContent: 'flex-end' }}>
          <T r="label" center soft={!on && !d}>{d ? `${d.reps} × ${d.kg || 'body'}` : `Set ${i + 1}`}</T><View style={{ height: 4, borderRadius: 2, marginTop: 5, backgroundColor: d ? look.green : on ? look.ink : look.line }} />
        </View>); })}</View> : null}
      {words ? <View style={{ gap: 10 }}>{([['reps', `${s.reps} ${s.reps === 1 ? 'repetition' : 'repetitions'}`, 'repetitions', 1], ['kg', s.kg ? `at ${weight(s.kg, m.each)}` : 'at bodyweight', 'weight', m.each ? 1 : 2.5]] as const).map(([id, text, name, by]) => (
        <View key={id} style={{ flexDirection: 'row', alignItems: 'center' }}>{([-1, 0, 1] as const).map((k) => k === 0 ? <T key={k} r="title" center size={29} accessibilityLiveRegion="polite" style={{ flex: 1, fontVariant: ['lining-nums'] }}>{text}</T> : <Tap key={k} testID={`lt2-${id}-${k < 0 ? 'less' : 'more'}`} label={`${k < 0 ? 'Less' : 'More'} ${name}`} onPress={() => act({ type: id, by: k * by })} style={{ width: 52, height: 52, borderRadius: 26, alignItems: 'center', backgroundColor: look.tint }}><Icon name={k < 0 ? 'minus' : 'plus'} size={22} color={look.ink} /></Tap>)}</View>))}</View> : <View style={{ flexDirection: big || stack ? 'column' : 'row', gap: big || stack ? 8 : 26 }}>
        <Step fill={!big && !stack} id="reps" label="Repetitions" value={String(s.reps)} onLess={() => act({ type: 'reps', by: -1 })} onMore={() => act({ type: 'reps', by: 1 })} />
        <Step fill={!big && !stack} id="kg" label={m.each ? 'Kilograms each' : 'Kilograms'} value={s.kg ? String(s.kg) : '0'} onLess={() => act({ type: 'kg', by: m.each ? -1 : -2.5 })} onMore={() => act({ type: 'kg', by: m.each ? 1 : 2.5 })} />
      </View>}
      <Main testID="lt2-log" style={{ marginTop: 14 }} label={complete ? 'Finish' : `Record set ${set}`} onPress={() => (complete ? act({ type: 'finish' }) : act({ type: 'log', now: Date.now() }))} />
      <View style={{ minHeight: 44, justifyContent: 'center', alignItems: 'center' }}>{rest !== null ? <T r="small" soft>{`Rest, ${mmss(rest)}. Go on whenever you are ready.`}</T> : <T r="small" soft>Only recorded sets are kept.</T>}</View>
    </View>
  );
}
/** One cue at a time; the next one is a tap away. */
export function Cue({ style, large }: { style?: StyleProp<ViewStyle>; large?: boolean }) {
  const { m, cues } = useCurrent(), [at, setAt] = useState(0), i = at % cues.length;
  useEffect(() => setAt(0), [m.id]);
  return <Tap testID="lt2-cue" label={`${cues[i]}. Next cue`} onPress={() => setAt(at + 1)} style={style}><Ease on={`${m.id}${i}`} from={4}><T r={large ? 'title' : 'head'}>{`${cues[i]}.`}</T></Ease><T r="small" soft style={{ marginTop: 2 }}>{`Cue ${i + 1} of ${cues.length}. Tap for the next.`}</T></Tap>;
}
export function WorkoutBar({ children }: { children?: ReactNode }) {
  const { act } = useLt2(), { count, all } = useCurrent();
  return <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48 }}><View style={{ flex: 1 }}>{children ?? <T r="small" soft>{`${count} of ${all} sets recorded`}</T>}</View><Quiet testID="lt2-finish" label="Finish" onPress={() => act({ type: 'finish' })} /></View>;
}

/* ---------------- shared moments ---------------- */

/** Names the workout, lists it, and asks. */
export function Ask() {
  const { s, act, short } = useLt2(), sets = setsIn(planFor(s.minutes));
  return (
    <Page topPad={undefined} foot={<><Main testID="lt2-begin" label="Begin" onPress={() => act({ type: 'begin' })} /><Quiet testID="lt2-not-now" center label="Not now" onPress={() => act({ type: 'leave' })} /></>}>
      <Ease style={{ paddingTop: short ? 12 : 28 }}>
        <T soft>Ready when you are</T><T r="hero">{NAME}</T>
        <T r="lede" style={{ marginTop: 8 }}>{`About ${s.minutes} minutes and ${sets} sets. Shall we begin?`}</T>
        <Contents style={{ marginTop: 20 }} />
        <View style={{ marginTop: 14 }}><T r="label" soft style={{ marginBottom: 8 }}>Minutes today</T><Lengths /><Changed place="length" /></View>
      </Ease>
    </Page>
  );
}
export function Lengths({ style, tone }: { style?: StyleProp<ViewStyle>; /** For chips on a tinted page. */ tone?: string }) {
  const { s, act } = useLt2();
  return <View accessibilityRole="radiogroup" accessibilityLabel="Minutes today" style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, style]}>{([10, 20, 28, 35] as const).map((m) => <Choice key={m} testID={`lt2-min-${m}`} label={String(m)} on={s.minutes === m} onPress={() => act({ type: 'minutes', minutes: m })} style={[{ minWidth: 54, paddingHorizontal: 12 }, tone && s.minutes !== m ? { backgroundColor: tone } : null]} />)}</View>;
}
export function Finish() {
  const { act } = useLt2(), { count, all } = useCurrent(), left = all - count;
  return (
    <Page foot={<>{count ? <Main testID="lt2-save" label="Save the workout" onPress={() => act({ type: 'save' })} /> : <Main label="Leave without saving" onPress={() => act({ type: 'home' })} />}<Quiet testID="lt2-resume" center label="Go back to the workout" onPress={() => act({ type: 'resume' })} /></>}>
      <Ease style={{ flex: 1, justifyContent: 'center' }}><T r="hero">{left && count ? 'Stop here?' : count ? 'That is all of it.' : 'Nothing is recorded yet.'}</T>
        <T r="lede" soft style={{ marginTop: 10 }}>{count === 0 ? 'You can go back, or leave today as it was.' : left ? `${count} ${count === 1 ? 'set is' : 'sets are'} recorded and will be saved. The other ${left} will be left out.` : `All ${all} sets are recorded.`}</T></Ease>
    </Page>
  );
}
export function Saved() {
  const { s, act, look, short } = useLt2(), next = Object.keys(s.days).map(Number).filter((d) => d > s.today && s.days[d] === 'planned').sort((a, b) => a - b)[0], plan = planFor(s.minutes);
  return (
    <Page tone={look.tint} foot={<Main testID="lt2-home" label="Back to today" onPress={() => act({ type: 'home' })} />}>
      <Ease style={{ paddingTop: short ? 16 : 56 }}>
        <T r="hero">Well done, Alex.</T><T r="lede" style={{ marginTop: 10 }}>{`${NAME} is saved, with ${recorded(s)} sets.${next ? ` The next one is on ${weekday(next)}.` : ''}`}</T>
        <View style={{ marginTop: 24 }}>{plan.map((m, i) => (s.log[i]?.length ? <View key={m.id} style={{ paddingVertical: 5 }}><T r="strong">{m.name}</T><T soft>{s.log[i].map((l) => `${l.reps} at ${weight(l.kg, m.each)}`).filter((x, k, a) => a.indexOf(x) === k).map((x) => x).join(', ')}{`, ${s.log[i].length} ${s.log[i].length === 1 ? 'set' : 'sets'}`}</T></View> : null))}</View>
      </Ease>
    </Page>
  );
}
/** A snack someone taps starts at once. Three movements, no weights, no clock to chase. */
export function Snack() {
  const { s, act, look, H } = useLt2(), m = SNACK[s.snack];
  if (s.flow === 'snack-done') return (
    <Page tone={look.tint} foot={<><Main testID="lt2-home" label="Back to today" onPress={() => act({ type: 'home' })} /><Quiet center label="Once more" onPress={() => act({ type: 'snack' })} /></>}>
      <Ease style={{ flex: 1, justifyContent: 'center' }}><T r="hero">That was your snack.</T><T r="lede" soft style={{ marginTop: 10 }}>Three movements. The rest of your plan stays as it was.</T></Ease>
    </Page>);
  return (
    <Page pad={24} foot={<><Main testID="lt2-snack-next" label={s.snack < SNACK.length - 1 ? `Next: ${SNACK[s.snack + 1].name.toLowerCase()}` : 'That was the last one'} onPress={() => act({ type: 'snack-step', by: 1 })} /><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>{s.snack ? <Quiet label="Back" icon={undefined} onPress={() => act({ type: 'snack-step', by: -1 })} /> : <View />}<Quiet testID="lt2-snack-stop" label="Stop here" onPress={() => act({ type: 'home' })} /></View></>}>
      <T r="small" soft style={{ paddingTop: 8 }}>{`Three-minute snack, ${s.snack + 1} of ${SNACK.length}`}</T>
      <Fig move={m.id} body style={{ height: Math.max(200, H * 0.4), marginHorizontal: -24 }} />
      <Ease on={m.id}><T r="title">{m.name}</T><T r="strong" soft>{m.amount}</T><T r="lede" style={{ marginTop: 8 }}>{m.cue}</T></Ease>
    </Page>
  );
}

/* ---------------- panels ---------------- */

export function Panels() {
  const { s, act, look, top, calm } = useLt2(), at = s.panel; if (!at) return null;
  const close = () => act({ type: 'panel', panel: null });
  return (
    <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, { zIndex: 10, justifyContent: 'flex-end' }]}>
      <Pressable accessibilityLabel="Close" onPress={close} style={[StyleSheet.absoluteFill, { backgroundColor: '#193d3840' }]} />
      <Ease from={calm ? 0 : 40} style={{ maxHeight: '100%', flexShrink: 1, marginTop: Math.max(top, 16), backgroundColor: look.page, borderTopLeftRadius: 26, borderTopRightRadius: 26, overflow: 'hidden', height: at === 'coach' ? '82%' : undefined }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 24, paddingRight: 10, paddingTop: 12 }}><T r="title" style={{ flex: 1 }}>{at === 'calendar' ? MONTH.name : at === 'coach' ? 'Coach' : 'Recorded'}</T><IconTap testID="lt2-close" icon="x" label="Close" onPress={close} /></View>
        {at === 'coach' ? <Coach /> : <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ padding: 24, paddingTop: 8 }}>{at === 'calendar' ? <><Month onPick={(d) => act({ type: 'select', day: d })} /><DayDetail day={s.selected} style={{ marginTop: 16, minHeight: 150 }} /></> : <Record />}</ScrollView>}
      </Ease>
    </View>
  );
}
function Record() {
  const { s } = useLt2(), days = Object.keys(s.days).map(Number).filter((d) => s.days[d] === 'done').sort((a, b) => b - a);
  return hasRecords(s) ? <>{days.map((d) => <View key={d} style={{ paddingVertical: 10 }}><T r="head">{longDate(d)}</T><T soft>{d === s.today && recorded(s) ? `${NAME}, ${recorded(s)} sets.` : `${NAME}, 11 sets in 35 minutes.`}</T></View>)}</> : <T r="lede" soft>Nothing is recorded yet. Your first workout will appear here once you save it.</T>;
}
function Coach() {
  const { s, act, look, bottom } = useLt2(), [text, setText] = useState(''), list = useRef<ScrollView | null>(null), send = (x: string) => { if (x.trim()) act({ type: 'say', text: x.trim() }); setText(''); };
  return (
    <View style={{ flex: 1, paddingHorizontal: 24, paddingBottom: Math.max(16, bottom) }}>
      <ScrollView ref={list} style={{ flex: 1 }} onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}>{s.chat.map((l, i) => l.from === 'coach' ? <T key={i} r="lede" style={{ marginVertical: 8 }}>{l.text}</T> : <View key={i} style={{ alignSelf: 'flex-end', maxWidth: '85%', backgroundColor: look.tint, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8, marginVertical: 6 }}><T>{l.text}</T></View>)}</ScrollView>
      <Changed place="length" /><Changed place="day" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 10 }}>{suggestions(s).map((x) => <Choice key={x} label={x} onPress={() => send(x)} />)}</View>
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: look.raised, borderRadius: 26, borderWidth: 1, borderColor: '#759087', paddingLeft: 18 }}>
        <TextInput testID="lt2-say" accessibilityLabel="Write to the coach" placeholder="Write to the coach" placeholderTextColor={look.soft} value={text} onChangeText={setText} onSubmitEditing={() => send(text)} style={{ flex: 1, minWidth: 0, minHeight: 50, fontFamily: 'AtkinsonNext400', fontSize: 17, color: look.ink, outlineWidth: 0 } as TextStyle} />
        <IconTap icon="send" label="Send" onPress={() => send(text)} /></View>
    </View>
  );
}
export { clock, SimulatedChrome };
