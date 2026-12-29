// The pieces all ten layouts share: words, numbers, buttons, the week, the log controls and the change message with its Undo.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Icon } from '../../../variants/a/art';
import type { IconName } from '../../../variants/a/assets/generatedicons';
import { TABS } from '../../../variants/a/frame';
import { Txt, type TxtProps } from '../../../variants/a/primitives';
import { easeOut, t, TextScaleOverride, useTextScale } from '../../../variants/a/theme';
import { dayName, liftOf, longDay, MONTH, platesFor, TODAY, WEEK, WEEKDAY, weekdayOf, type DayKind, type Entry, type MoveId } from './data';
import { stillArt } from './figure/stills';
import { Figure } from './figure/Figure';
import type { FigureProps } from './figure/props';
import { useLook } from './look';
import { isLogged, kgText, mmss, restLeft, type Action, type Logged, type Place, type State } from './model';

export type App = { s: State; act: (a: Action) => void; now: number; size: { width: number; height: number }; /** A short phone. */ low: boolean; /** Large text: things side by side go under each other. */ big: boolean; calm: boolean; top: number; bottom: number };
export const AppContext = createContext<App | null>(null);
export function useApp(): App { const a = useContext(AppContext); if (!a) throw new Error('Today layouts need their app'); return a; }

/* ---------------- words and numbers ---------------- */

type Tone = 'ink' | 'soft' | 'accent' | 'strong' | 'on';
export function T({ role = 'body', c = 'ink', cap, style, center, ...rest }: Omit<TxtProps, 'tone'> & { c?: Tone; /** Largest text scale, for words inside a fixed shape. */ cap?: number; center?: boolean }) {
  const look = useLook(), { fontScale } = useTextScale(), color = c === 'ink' ? look.ink : c === 'soft' ? look.soft : c === 'accent' ? look.accent : c === 'strong' ? look.strong : look.onAccent;
  const title = role === 'sectionTitle' || role === 'pageTitle' || role === 'exerciseTitle' || role === 'display' ? look.title : null;
  const text = <Txt role={role} {...rest} style={[title, { color }, center && k.center, style]} />;
  return cap && fontScale > cap ? <TextScaleOverride fontScale={cap}>{text}</TextScaleOverride> : text;
}
export const H = (p: Omit<Parameters<typeof T>[0], 'accessibilityRole'>) => <T role="sectionTitle" accessibilityRole="header" {...p} />;
/** A number that matters, at any size. It grows with the reader's text up to 1.25. */
export function Num({ size, children, unit, c, style, label, wrapStyle }: { size: number; children: string | number; unit?: string; c?: Tone; style?: StyleProp<TextStyle>; label?: string; wrapStyle?: StyleProp<ViewStyle> }) {
  const look = useLook();
  return (
    <View style={[k.num, wrapStyle]} accessible accessibilityLabel={label ?? `${children}${unit ? ` ${unit}` : ''}`}>
      <T role="value" cap={1.25} c={c} numberOfLines={1} style={[look.number, { fontSize: size, lineHeight: Math.round(size * 1.08) }, style]}>{String(children)}</T>
      {unit ? <T role={size > 40 ? 'bodyStrong' : 'meta'} cap={1.25} c="soft" style={size > 40 ? k.unitBig : k.unit}>{unit}</T> : null}
    </View>
  );
}

/* ---------------- controls ---------------- */

export function Btn({ label, onPress, kind = 'main', icon, testID, style, disabled, small }: { label: string; onPress: () => void; kind?: 'main' | 'soft' | 'white'; icon?: IconName; testID?: string; style?: StyleProp<ViewStyle>; disabled?: boolean; small?: boolean }) {
  const look = useLook(), main = kind === 'main';
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [k.btn, small && k.btnSmall, { backgroundColor: main ? look.accent : kind === 'soft' ? look.tile : look.panel }, pressed && k.pressed, disabled && k.off, style]}>
      {icon ? <Icon name={icon} size={18} color={main ? look.onAccent : look.ink} /> : null}
      <T role={small ? 'bodyStrong' : 'button'} cap={1.4} c={main ? 'on' : 'ink'} center>{label}</T>
    </Pressable>
  );
}
export function Link({ label, onPress, testID, style, c = 'accent', icon }: { label: string; onPress: () => void; testID?: string; style?: StyleProp<ViewStyle>; c?: Tone; icon?: IconName }) {
  const look = useLook();
  return <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [k.link, pressed && k.pressed, style]}><T role="bodyStrong" cap={1.5} c={c}>{label}</T>{icon ? <Icon name={icon} size={16} color={c === 'accent' ? look.accent : look.ink} /> : null}</Pressable>;
}
export function Chip({ label, on, onPress, testID, role = 'button', style }: { label: string; on?: boolean; onPress: () => void; testID?: string; role?: 'button' | 'radio'; style?: StyleProp<ViewStyle> }) {
  const look = useLook();
  return (
    <Pressable testID={testID} accessibilityRole={role} accessibilityState={role === 'radio' ? { checked: !!on } : undefined} onPress={onPress} style={({ pressed }) => [k.chip, { backgroundColor: on ? look.strong : look.tile }, pressed && k.pressed, style]}>
      <T role="bodyStrong" cap={1.4} c={on ? 'on' : 'ink'} center>{label}</T>
    </Pressable>
  );
}
export function Round({ icon, label, onPress, testID, tone, size = 48, disabled }: { icon: IconName; label: string; onPress: () => void; testID?: string; tone?: string; size?: number; disabled?: boolean }) {
  const look = useLook();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [k.round, { width: size, height: size, borderRadius: size / 2, backgroundColor: tone ?? look.tile }, pressed && k.pressed, disabled && k.off]}><Icon name={icon} size={20} color={look.ink} /></Pressable>;
}
/** A line that fills to a share. It moves only when the share changes. */
export function Bar({ share, color, track, height = 6, style }: { share: number; color?: string; track?: string; height?: number; style?: StyleProp<ViewStyle> }) {
  const look = useLook(), { calm } = useApp(), w = useSharedValue(share);
  useEffect(() => { w.value = withTiming(share, { duration: calm ? 0 : look.pace, easing: easeOut }); }, [share, calm, look.pace, w]);
  const fill = useAnimatedStyle(() => ({ width: `${Math.max(0, Math.min(1, w.value)) * 100}%` }));
  return <View style={[{ height, borderRadius: height / 2, backgroundColor: track ?? look.tileOn, overflow: 'hidden' }, style]}><Reanimated.View style={[{ height, borderRadius: height / 2, backgroundColor: color ?? look.strong }, fill]} /></View>;
}
/** Arrives once when `id` changes: a short fade and a few points of travel, or only the fade with less motion. */
export function Arrive({ id, children, style, from = 'below' }: { id: string | number; children: ReactNode; style?: StyleProp<ViewStyle>; from?: 'below' | 'right' | 'left' }) {
  const look = useLook(), { calm } = useApp(), v = useSharedValue(1), seen = useRef(id);
  useEffect(() => { if (seen.current === id) return; seen.current = id; v.value = 0; v.value = withTiming(1, { duration: calm ? 120 : look.pace, easing: easeOut }); }, [id, calm, look.pace, v]);
  const a = useAnimatedStyle(() => { const d = calm ? 0 : (1 - v.value) * 14; return { opacity: 0.15 + 0.85 * v.value, transform: from === 'below' ? [{ translateY: d }] : [{ translateX: from === 'left' ? -d : d }] }; });
  return <Reanimated.View style={[style, a]}>{children}</Reanimated.View>;
}

/* ---------------- the week ---------------- */

export const KIND: Record<DayKind, string> = { done: 'done', planned: 'planned', rest: 'rest day', missed: 'not recorded', open: 'open' };
export const dayColor = (look: ReturnType<typeof useLook>, kind: DayKind, date: number): string => (kind === 'done' ? look.strong : date === TODAY && kind === 'planned' ? look.accent : kind === 'planned' ? look.mid : 'transparent');
/** Seven days across. The line under each says what it is: dark is done, green is today, light is to come, open is not recorded. */
export function Week({ picked, onPick, style, tile }: { picked?: number; onPick?: (date: number) => void; style?: StyleProp<ViewStyle>; tile?: string }) {
  const look = useLook(), { s, act } = useApp(), at = picked ?? s.picked;
  return (
    <View style={[k.week, style]} accessibilityRole="radiogroup" accessibilityLabel="This week">
      {WEEK.map((d) => {
        const kind = s.days[d], on = d === at;
        return (
          <Pressable key={d} testID={`day-${d}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${dayName(d)}${d === TODAY ? ', today' : ''}, ${KIND[kind]}`} onPress={() => (onPick ? onPick(d) : act({ type: 'pick', date: d }))}
            style={({ pressed }) => [k.day, on && { backgroundColor: tile ?? look.panel }, pressed && k.pressed]}>
            <T role="caption" cap={1.2} c="soft">{WEEKDAY[weekdayOf(d)]}</T>
            <T role="bodyStrong" cap={1.2} c={kind === 'rest' || kind === 'open' ? 'soft' : 'ink'} style={look.number}>{String(d)}</T>
            <View style={[k.mark, { backgroundColor: dayColor(look, kind, d) }, kind === 'missed' && { borderWidth: 1.5, borderColor: look.soft }]} />
          </Pressable>
        );
      })}
    </View>
  );
}
/** What a tapped day holds, in one line, with what can be done about it. Opens under the week. */
export function DayLine({ style }: { style?: StyleProp<ViewStyle> }) {
  const { s, act } = useApp(), d = s.picked, kind = s.days[d]; if (d === TODAY) return null;
  const words = kind === 'done' ? '12 sets, 36 min' : kind === 'planned' ? 'Full-body strength, 35 min' : kind === 'missed' ? 'Not recorded' : kind === 'open' ? (d < TODAY ? 'Nothing recorded' : 'Open') : 'Rest day';
  const can = d > TODAY && kind !== 'planned' && s.days[TODAY] === 'planned' && s.startedAt === null;
  return (
    <Arrive id={d} style={style}><View style={k.dayLine} testID="day-line">
      <View style={k.grow}><T role="bodyStrong">{dayName(d)}</T><T role="meta" c="soft">{words}</T></View>
      {can ? <Btn small kind="soft" label="Move today here" onPress={() => act({ type: 'move-to', date: d })} testID="move-here" /> : kind === 'missed' ? <Btn small kind="soft" label="Mark as rest" onPress={() => act({ type: 'let-go', date: d })} testID="let-go" /> : kind === 'done' ? <Btn small kind="soft" label="See sets" onPress={() => act({ type: 'sheet', sheet: 'record' })} testID="see-sets" /> : null}
      <Link label="Today" onPress={() => act({ type: 'pick', date: TODAY })} testID="back-today" />
    </View></Arrive>
  );
}

/* ---------------- changes ---------------- */

/** Says what changed, where it changed, with Undo beside it. */
export function Notice({ place, style }: { place: Place | readonly Place[]; style?: StyleProp<ViewStyle> }) {
  const look = useLook(), { s, act } = useApp(), n = s.notice; if (!n || !(typeof place === 'string' ? place === n.place : place.includes(n.place))) return null;
  return (
    <Arrive id={n.text} style={style}><View testID="notice" accessibilityLiveRegion="polite" style={[k.notice, { backgroundColor: look.accentSoft }]}>
      <Icon name="check" size={18} color={look.accent} /><T role="bodyStrong" style={k.grow}>{n.text}</T><Link label="Undo" onPress={() => act({ type: 'undo' })} testID="undo" />
    </View></Arrive>
  );
}

/* ---------------- movements ---------------- */

export function Thumb({ id, size = 56, far = true, tone }: { id: MoveId; size?: number; far?: boolean; tone?: string }) {
  const look = useLook();
  return <View style={[k.thumb, { width: size, height: size, borderRadius: size * 0.3, backgroundColor: tone ?? look.tile }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Image source={stillArt[id][far ? 1 : 0]} resizeMode="contain" style={k.fill} /></View>;
}
export const Fig = ({ under = 0, ...p }: Omit<FigureProps, 'label' | 'ground'> & { label?: string; ground?: string; /** Height of the status bar, when the figure runs up behind it. */ under?: number }) => {
  const look = useLook(), { calm } = useApp(), [asked, setAsked] = useState<string | null>(null), on = asked === p.move;
  const figure = <Figure ground={look.stage} cloth={look.cloth} label={p.label ?? `3D figure showing the ${liftOf(p.move).name.toLowerCase()}`} {...p} play={p.play && (!calm || on)} />;
  // With less motion nothing plays by itself; the movement is one tap away.
  return calm && p.play ? <View style={k.fill}>{figure}<View style={[k.playOnce, { top: under + 12 }]}><Btn small kind="white" label={on ? 'Stop' : 'Show me'} onPress={() => setAsked(on ? null : p.move)} testID="show-move" /></View></View> : figure;
};
export const work = (e: Entry): string => { const l = liftOf(e.id); return `${e.sets} × ${l.reps} · ${kgText(l.kg)}`; };
export const lastText = (id: MoveId): string => { const l = liftOf(id); return `Last ${l.last.join(', ')}${l.lastKg ? ` at ${l.lastKg}` : ''}`; };
export const Credit = ({ style }: { style?: StyleProp<ViewStyle> }) => <T role="tab" c="soft" style={[k.credit, style]}>3D body: Human Base Meshes, Blender Studio, CC0 1.0. Muscle map: BodyParts3D, © The Database Center for Life Science, CC BY-SA 2.1 JP, adapted.</T>;

/** The sets of one movement, sideways: what was logged, the one you are on, and what is left. Tap a movement elsewhere to change; here they only report. */
export function Sets({ move, style, tall }: { move: number; style?: StyleProp<ViewStyle>; tall?: boolean }) {
  const look = useLook(), { s } = useApp(), e = s.plan[move], l = liftOf(e.id);
  if (look.id === 'type') return (
    <View style={[k.letters, style]}>
      {Array.from({ length: e.sets }, (_, i) => { const got = isLogged(s, move, i), now = s.startedAt !== null && s.move === move && s.set === i && !got; return (
        <View key={i} accessible accessibilityLabel={`Set ${i + 1}, ${got ? `${got.reps} reps logged` : now ? 'now' : `${l.reps} reps to do`}`} style={k.letter}><T cap={1.2} c={got || now ? 'ink' : 'strong'} style={[look.number, k.letterText, now && { color: look.accent }]}>{String(got?.reps ?? l.reps)}</T><Bar share={got ? 1 : 0} height={3} color={look.ink} track={now ? look.accent : look.tileOn} /></View>
      ); })}
    </View>
  );
  return (
    <View style={[k.sets, style]}>
      {Array.from({ length: e.sets }, (_, i) => {
        const got = isLogged(s, move, i), now = s.startedAt !== null && s.move === move && s.set === i && !got;
        return (
          <View key={i} accessible accessibilityLabel={`Set ${i + 1}, ${got ? `${got.reps} reps logged` : now ? 'now' : `${l.reps} reps to do`}`} style={[k.set, tall && k.setTall, { backgroundColor: got ? look.strong : now ? look.panel : look.tile, borderColor: now ? look.accent : 'transparent' }]}>
            <T role="bodyStrong" cap={1.2} c={got ? 'on' : now ? 'ink' : 'soft'} style={look.number}>{String(got?.reps ?? l.reps)}</T>
          </View>
        );
      })}
    </View>
  );
}

/* ---------------- logging ---------------- */

/** Reps, weight and Log. These three keep their place and size whatever else the screen does. */
export function LogPad({ style, plain }: { style?: StyleProp<ViewStyle>; plain?: boolean }) {
  const look = useLook(), { s, act, bottom, big, size } = useApp(), l = liftOf(s.plan[s.move].id), paused = s.pausedAt !== null, last = s.first ? 0 : l.last[s.set];
  return (
    <View testID="log-pad" style={[k.pad, !plain && { backgroundColor: look.panel, paddingBottom: Math.max(12, bottom) }, !plain && look.card, style]}>
      <View style={big ? k.stepsBig : k.steps}>
        <Step value={String(s.reps)} unit={last && size.width >= 390 ? `reps, last ${last}` : 'reps'} name="reps" onStep={(by) => act({ type: 'step', field: 'reps', by })} />
        <Step value={s.kg ? String(s.kg) : '–'} unit={s.kg ? 'kg' : 'bodyweight'} name="weight" onStep={(by) => act({ type: 'step', field: 'kg', by })} />
      </View>
      <Btn label={paused ? 'Continue' : `Log set ${s.set + 1} of ${s.plan[s.move].sets}`} icon={paused ? undefined : 'check'} onPress={() => act(paused ? { type: 'resume', now: Date.now() } : { type: 'log', now: Date.now() })} testID="log" />
    </View>
  );
}
function Step({ value, unit, name, onStep }: { value: string; unit: string; name: string; onStep: (by: -1 | 1) => void }) {
  return (
    <View style={k.step}>
      <Round icon="minus" label={`Less ${name}`} onPress={() => onStep(-1)} testID={`${name}-less`} />
      <View style={k.stepMid} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${value === '–' ? 'Bodyweight' : `${value} ${name === 'reps' ? 'reps' : 'kilograms'}`}`}><Num size={30} style={k.center}>{value}</Num><T role="caption" cap={1.15} c="soft" numberOfLines={1} center>{unit}</T></View>
      <Round icon="plus" label={`More ${name}`} onPress={() => onStep(1)} testID={`${name}-more`} />
    </View>
  );
}
/** The rest, or what was just logged. It always takes the same room, so nothing under it moves. */
export function RestLine({ style }: { style?: StyleProp<ViewStyle> }) {
  const { s, act, now } = useApp(), left = restLeft(s, now), look = useLook();
  if (!s.rest) return <View style={[k.restLine, style]}>{s.notice?.place === 'log' ? <><T role="bodyStrong" style={k.grow}>{s.notice.text}</T><Link label="Undo" onPress={() => act({ type: 'undo' })} testID="undo" /></> : <T role="meta" c="soft" style={k.grow}>{s.first ? `Aim for ${liftOf(s.plan[s.move].id).reps} reps` : lastText(s.plan[s.move].id)}</T>}</View>;
  return (
    <View style={[k.restLine, style]} testID="rest">
      <View style={k.grow}><View style={k.row}><T role="bodyStrong" style={look.number}>{`Rest ${mmss(left)}`}</T>{s.notice ? <T role="meta" c="soft" numberOfLines={1} style={k.shrink}>{s.notice.text}</T> : null}</View><Bar share={left / s.rest.total} height={4} style={k.gap4} /></View>
      {s.back ? <Link label="Undo" onPress={() => act({ type: 'undo' })} testID="undo" /> : null}
      <Link label="Skip" onPress={() => act({ type: 'end-rest' })} testID="skip-rest" />
    </View>
  );
}
/** What to put on the bar, drawn as plates on one side. */
export function Plates({ kg, bar, style }: { kg: number; bar: boolean; style?: StyleProp<ViewStyle> }) {
  const look = useLook(); if (!bar) return null; const p = platesFor(kg);
  return (
    <View style={[k.row, style]} accessible accessibilityLabel={p.length ? `Each side: ${p.join(' and ')} kilograms` : 'Empty bar'} testID="plates">
      <T role="meta" c="soft">{p.length ? 'Each side' : 'Empty bar, 20 kg'}</T>
      {p.map((x, i) => <View key={i} style={[k.plate, { height: 26 + Math.min(20, x) * 0.7, backgroundColor: look.tileOn }]}><T role="bodyStrong" cap={1.15} style={look.number}>{String(x)}</T></View>)}
    </View>
  );
}

/* ---------------- app frame ---------------- */

export function Tabs({ tone }: { tone?: string }) {
  const look = useLook(), { s, act, bottom } = useApp();
  const open = { today: () => act({ type: 'sheet', sheet: null }), plan: () => act({ type: 'sheet', sheet: 'calendar' }), workout: () => (s.startedAt !== null ? act({ type: 'resume', now: Date.now() }) : act({ type: 'sheet', sheet: 'review' })), coach: () => act({ type: 'sheet', sheet: 'coach' }), progress: () => act({ type: 'sheet', sheet: 'record' }) } as const;
  const at = s.sheet === 'calendar' ? 'plan' : s.sheet === 'coach' ? 'coach' : s.sheet === 'record' ? 'progress' : s.sheet === 'review' ? 'workout' : 'today';
  return (
    <View accessibilityRole="tablist" style={[k.tabs, { paddingBottom: bottom, backgroundColor: tone ?? look.page }]}>
      {TABS.map((x) => (
        <Pressable key={x.id} testID={`tab-${x.id}`} accessibilityRole="tab" accessibilityState={{ selected: x.id === at }} accessibilityLabel={x.label} onPress={open[x.id as keyof typeof open]} style={({ pressed }) => [k.tab, pressed && k.pressed]}>
          <View style={[k.tabIcon, x.id === at && { backgroundColor: look.tileOn }]}><Icon name={x.icon} size={22} color={x.id === at ? look.ink : look.soft} /></View>
          <T role="tab" c={x.id === at ? 'ink' : 'soft'}>{x.label}</T>
        </Pressable>
      ))}
    </View>
  );
}
/** A page: what scrolls, what stays at the bottom, and the tabs. */
export function Page({ children, foot, tabs = true, tone, top: pad = true, scroll = true, testID }: { children: ReactNode; foot?: ReactNode; tabs?: boolean; tone?: string; top?: boolean; scroll?: boolean; testID?: string }) {
  const look = useLook(), { top } = useApp(), lead = pad ? { paddingTop: top } : null;
  return (
    <View testID={testID} style={[k.fill, { backgroundColor: tone ?? look.page }]}>
      {scroll ? <ScrollView style={k.grow} contentContainerStyle={[k.scroll, lead]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">{children}</ScrollView> : <View style={[k.grow, k.min, lead]}>{children}</View>}
      {foot}{tabs ? <Tabs tone={tone} /> : null}
    </View>
  );
}
/** The top of a workout: the time, the way out and the plan. */
export function WorkHead({ children, tone }: { children?: ReactNode; tone?: string }) {
  const { s, act, now, top } = useApp(), [asked, setAsked] = useState(false), look = useLook(), at = s.pausedAt ?? now;
  useEffect(() => { if (!asked) return undefined; const id = setTimeout(() => setAsked(false), 4000); return () => clearTimeout(id); }, [asked]);
  return (
    <View style={{ paddingTop: top }}>
      <View style={k.workHead}>
        <Round icon="chevron-left" label="Back to today" size={44} tone={tone ?? look.tile} onPress={() => act({ type: 'leave' })} testID="leave" />
        <Pressable testID="pause" accessibilityRole="button" accessibilityLabel={s.pausedAt === null ? 'Pause' : 'Continue'} onPress={() => act(s.pausedAt === null ? { type: 'pause', now: Date.now() } : { type: 'resume', now: Date.now() })} style={({ pressed }) => [k.timer, { backgroundColor: tone ?? look.tile }, pressed && k.pressed]}>
          <T role="bodyStrong" cap={1.3} style={look.number}>{mmss(Math.max(0, Math.floor((at - (s.startedAt ?? at)) / 1000)))}</T><T role="meta" cap={1.3} c="soft">{s.pausedAt === null ? 'Pause' : 'Paused'}</T>
        </Pressable>
        <View style={k.grow} />{children}
        <Link label={asked ? 'End now?' : 'End'} c="ink" onPress={() => { if (asked) act(s.log.length ? { type: 'finish' } : { type: 'close' }); else setAsked(true); }} testID="end" />
      </View>
    </View>
  );
}
export const when = (d: number): string => (d === TODAY ? 'Today' : `${longDay(d)} ${d} ${MONTH.name.slice(0, 3)}`);
export const loggedText = (x: Logged): string => `${x.reps} × ${x.kg ? `${x.kg} kg` : 'bodyweight'}`;

export const k = StyleSheet.create({
  fill: { width: '100%', height: '100%' }, grow: { flex: 1, minWidth: 0 }, min: { minHeight: 0 }, shrink: { flexShrink: 1 }, center: { textAlign: 'center' }, row: { flexDirection: 'row', alignItems: 'center', gap: 8 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  gutter: { paddingHorizontal: 20 }, gap4: { marginTop: 4 }, gap8: { marginTop: 8 }, gap12: { marginTop: 12 }, gap16: { marginTop: 16 }, gap24: { marginTop: 24 },
  num: { flexDirection: 'row', alignItems: 'baseline', gap: 4, justifyContent: 'flex-start' }, unit: { marginBottom: 1 }, unitBig: { marginBottom: 6 },
  btn: { minHeight: 56, borderRadius: 28, paddingHorizontal: 20, paddingVertical: 12, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' }, btnSmall: { minHeight: 44, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 8 },
  pressed: { transform: [{ scale: 0.97 }] }, off: { opacity: 0.45 }, link: { minHeight: 44, minWidth: 44, paddingHorizontal: 6, flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: 44, minWidth: 44, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 8, alignItems: 'center', justifyContent: 'center' }, round: { alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row', paddingHorizontal: 12 }, day: { flex: 1, minHeight: 60, minWidth: 44, borderRadius: 16, alignItems: 'center', justifyContent: 'center', paddingVertical: 6, gap: 1 }, mark: { width: 20, height: 5, borderRadius: 3, marginTop: 3 },
  dayLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingHorizontal: 20, paddingVertical: 8 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, borderRadius: 24, paddingLeft: 16, paddingRight: 12 },
  thumb: { overflow: 'hidden', padding: 2 }, playOnce: { position: 'absolute', right: 12 }, credit: { paddingHorizontal: 20, paddingVertical: 12 },
  sets: { flexDirection: 'row', gap: 6 }, set: { flex: 1, minHeight: 36, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' }, setTall: { minHeight: 48, borderRadius: 16 },
  letters: { flexDirection: 'row', gap: 14 }, letter: { width: 52 }, letterText: { fontSize: 34, lineHeight: 38 },
  pad: { paddingHorizontal: 16, paddingTop: 12, gap: 12, borderTopLeftRadius: 28, borderTopRightRadius: 28 }, steps: { flexDirection: 'row', gap: 10 }, stepsBig: { gap: 8 }, step: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, stepMid: { flex: 1, alignItems: 'center', minWidth: 0 },
  restLine: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 20 }, plate: { minWidth: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  tabs: { flexDirection: 'row', paddingTop: 6 }, tab: { flex: 1, minHeight: 50, alignItems: 'center', gap: 2 }, tabIcon: { width: 48, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  scroll: { flexGrow: 1 }, workHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, minHeight: 48 }, timer: { minHeight: 44, borderRadius: 22, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8 },
});
