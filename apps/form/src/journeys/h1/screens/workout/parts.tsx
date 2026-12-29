// What the workout screens share: the frame with the running time, the strip of exercises and sets, and the weight and reps controls.
import React, { useEffect, useRef, useState } from 'react';
import { Platform, Text, TextInput, useWindowDimensions, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { type CSSAnimationKeyframes } from 'react-native-reanimated';
import { Icon } from '../../../shared/Icon';
import { clock, MOVES, type SetDone, type SetPlan, type Workout } from '../../data';
import { useCalm, useNow } from '../../motion';
import { elapsed, key, useForm, type Live, type Spot } from '../../store';
import { LightContext, tabular, useLight, wash, type Light } from '../../theme';
import { border, fade, round, size, space, type as lettering } from '../../tokens';
import { Button, Press, Round, Screen, T, useSay, type Kind } from '../../ui';
import { edge, level, mark, room } from './tokens';

/** A set as it was really done. How hard it was and which movement it was travel with it, so a later swap cannot rename it. */
export type Done = SetDone;
/** What someone last said about a set: typed, else logged, else planned. */
export const said = (live: Live, w: Workout, at: Spot = live.at): Done => live.draft[key(at)] ?? live.log[key(at)] ?? w.items[at.item].sets[at.set];
/** The movement of a set: the one it was done with, or the one that is planned. */
export const moveAt = (live: Live, w: Workout, at: Spot = live.at) => (live.log[key(at)] as Done | undefined)?.move ?? w.items[at.item].move;
export const brief = (x: SetPlan) => x.lb === null ? `${x.reps}` : `${x.reps} × ${x.lb}`;
export const full = (x: SetPlan) => x.lb === null ? `${x.reps} reps` : `${x.reps} × ${x.lb} lb`;
export const EFFORT = ['None', '1', '2', '3', '4+'];
export const leftWords = (n: number) => n === 0 ? 'nothing left' : n >= 4 ? '4 or more reps left' : `${n} rep${n === 1 ? '' : 's'} left`;
/** Which set was logged a moment ago, and the rest that had already passed when it was corrected. Only for the screen that follows. */
export const recent = { run: 0, at: '', ran: 0 };
export const lastDone = (live: Live) => recent.run === live.started && live.log[recent.at] ? recent.at : Object.keys(live.log).pop() ?? '';
export const spotOf = (k: string): Spot => { const [item, set] = k.split('.').map(Number); return { item, set }; };

/** A large number whose digits keep still while it changes. The colon or comma between them keeps its own narrow width. */
export function Digits({ text, kind, testID, label }: { text: string; kind: Kind; testID?: string; label?: string }) { return <T kind={kind} testID={testID} numberOfLines={1} accessibilityLabel={label}>{text.split(/([:,])/).map((c, n) => n % 2 ? <Text key={n} style={PLAIN}>{c}</Text> : c)}</T>; }
const PLAIN: TextStyle = { fontVariant: ['proportional-nums'] };

const UP: CSSAnimationKeyframes = { from: { opacity: fade.arriving, transform: [{ translateY: 12 }] }, to: { opacity: 1, transform: [{ translateY: 0 }] } };
const DOWN: CSSAnimationKeyframes = { from: { opacity: fade.arriving, transform: [{ translateY: -12 }] }, to: { opacity: 1, transform: [{ translateY: 0 }] } };
const NEXT: CSSAnimationKeyframes = { from: { opacity: fade.arriving, transform: [{ translateX: 26 }] }, to: { opacity: 1, transform: [{ translateX: 0 }] } };
const PREV: CSSAnimationKeyframes = { from: { opacity: fade.arriving, transform: [{ translateX: -26 }] }, to: { opacity: 1, transform: [{ translateX: 0 }] } };
const SWELL: CSSAnimationKeyframes = { from: { transform: [{ scale: 1.14 }] }, '55%': { transform: [{ scale: 0.97 }] }, to: { transform: [{ scale: 1 }] } };
const WAYS = { up: UP, down: DOWN, next: NEXT, prev: PREV, swell: SWELL };
/** Something was replaced: the new one comes from the side it was asked from. Nothing plays the first time. */
export function Turn({ of, way, style, children }: { of: string | number; way: keyof typeof WAYS; style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const calm = useCalm(), warm = useLight().id === 'friendly', first = useRef(of), moved = useRef(false); if (first.current !== of) moved.current = true;
  return <Animated.View key={of} style={[style, moved.current && !calm && { animationName: WAYS[way], animationDuration: warm ? 340 : 170, animationTimingFunction: 'cubic-bezier(0.2, 0.9, 0.25, 1)' as never }]}>{children}</Animated.View>;
}

/** The figure takes whatever height the rest of a screen leaves it, within reason. */
export const roomFor = (tall: number, left: number | null) => { const least = tall < 700 ? room.short : room.least; return Math.max(least, Math.min(room.most, left ?? Math.min(room.guess, tall - 560))); };
/** The page of a running workout. `filled` from 0 to 1 raises the screen's colour behind everything. */
export function Frame({ live, filled, status, children, foot }: { live: Live; filled?: number; /** Said by a screen reader when it changes. */ status: string; children: React.ReactNode; foot: React.ReactNode }) {
  const { s, act } = useForm(), l = useLight(), now = useNow(500), { height: tall, width } = useWindowDimensions(), on = filled !== undefined, at = l.night ? 'night' : l.id, soft = edge[l.id], time = clock(elapsed(live, now)), tight = s.large && width < 380;
  const clear: Light = on ? { ...l, page: 'linear-gradient(transparent, transparent)', pageFlat: 'transparent', soft: l.id === 'clinical' && !l.night ? l.onActionSoft : l.soft } : l;
  return <View style={[{ flex: 1, overflow: 'hidden' }, wash(l.page, l.pageFlat)]}>
    {on && <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: tall + soft, transform: [{ translateY: (1 - filled) * tall - filled * soft }], transitionProperty: 'transform', transitionDuration: 600, transitionTimingFunction: 'linear' }, wash(`linear-gradient(180deg, ${level[at][0]} 0px, ${level[at][1]} ${soft}px, ${level[at][1]} 100%)`)]} />}
    <View accessibilityLiveRegion="polite" style={{ position: 'absolute', width: border.thin, height: border.thin, overflow: 'hidden' }}><T kind="small">{status}</T></View>
    <LightContext.Provider value={clear}>
      <Screen title={tight ? ' ' : time} tabs={false} scroll={false} right={<Round icon="pause" label="Pause the workout" tone="plate" onPress={() => { act({ do: 'pause' }); act({ do: 'go', screen: 'coach' }); }} />} foot={foot}>{tight && <T kind="label">{time}</T>}{children}</Screen>
    </LightContext.Provider>
  </View>;
}

const FILL: CSSAnimationKeyframes = { from: { transform: [{ scaleX: 0 }] }, to: { transform: [{ scaleX: 1 }] } };
const DROP: CSSAnimationKeyframes = { from: { transform: [{ scaleX: 0 }, { scaleY: 0.6 }] }, '60%': { transform: [{ scaleX: 1 }, { scaleY: 2.4 }] }, to: { transform: [{ scaleX: 1 }, { scaleY: 1 }] } };
/** Large marks are exercises, the small steps after each are its sets. A mark takes you there. `fresh` is the set that was just logged. */
export function Strip({ w, live, fresh }: { w: Workout; live: Live; fresh?: string }) {
  const { act } = useForm(), l = useLight(), calm = useCalm(), warm = l.id === 'friendly';
  return <View style={{ flexDirection: 'row', gap: space.small }}>{w.items.map((it, item) => {
    const done = it.sets.filter((_, set) => live.log[key({ item, set })]).length, all = done === it.sets.length, here = live.at.item === item, open = it.sets.findIndex((_, set) => !live.log[key({ item, set })]);
    return <Press key={item} testID={`mark-${item}`} selected={here} label={`${MOVES[it.move].name}, ${done} of ${it.sets.length} sets done`} onPress={() => act({ do: 'spot', at: { item, set: Math.max(0, open) } })} style={{ flex: it.sets.length + 2.4, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space.tight }}>
      <View style={{ width: size.mark + border.firm * 2, height: size.mark + border.firm * 2, borderRadius: round.pill, alignItems: 'center', justifyContent: 'center', borderWidth: border.firm, borderColor: all || here ? l.action : 'transparent', backgroundColor: all ? l.action : l.plate }}>
        {all ? <Icon name="check" color={l.onAction} size={16} /> : <T kind="note" color={here ? l.ink : l.soft} style={{ fontFamily: l.font.bold }}>{item + 1}</T>}
      </View>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: mark.gap }}>{it.sets.map((_, set) => {
        const k = key({ item, set }), filled = !!live.log[k], now = k === key(live.at);
        return <View key={set} style={{ flex: 1, height: now ? mark.now : mark.rest, borderRadius: round.pill, backgroundColor: now ? l.signal : 'transparent', borderWidth: now || filled ? 0 : border.thin, borderColor: l.soft, overflow: warm ? 'visible' : 'hidden' }}>
          {filled && !now && <Animated.View style={[{ flex: 1, borderRadius: round.pill, backgroundColor: l.mark, transformOrigin: 'left center' }, k === fresh && !calm && { animationName: warm ? DROP : FILL, animationDuration: warm ? 760 : 420, animationDelay: 120, animationFillMode: 'both', animationTimingFunction: 'cubic-bezier(0.2, 0.9, 0.25, 1)' as never }]} />}
        </View>; })}</View>
    </Press>; })}</View>;
}

/** One number someone can step or type. `wide` gives it a row of its own with larger targets. */
export function Stepper({ label, value, planned, by, least, wide, parts, onChange, style }: { /** Takes halves, as plates come in 2.5 lb. */ parts?: boolean; label: string; value: number; planned?: number; by: number; least: number; wide?: boolean; onChange: (n: number) => void; style?: StyleProp<ViewStyle> }) {
  const { s } = useForm(), l = useLight(), [typed, setTyped] = useState<string | null>(null), [turn, setTurn] = useState(0), across = useWindowDimensions().width, kind = wide ? across < 350 ? 'big' : 'giant' : across < 380 && across >= 350 && !s.large ? 'number' : 'clock', k = s.large ? 1.05 : 1, side = wide ? size.field : size.touch, name = label.split(',')[0].toLowerCase();
  useEffect(() => { setTyped(null); }, [value]);
  const step = (d: number) => { setTurn(t => d > 0 ? Math.abs(t) + 1 : -Math.abs(t) - 1); onChange(Math.max(least, d > 0 ? Math.floor(value / by) * by + by : Math.ceil(value / by) * by - by)); };
  const nudge = (icon: 'minus' | 'plus') => <Press label={`${icon === 'plus' ? 'More' : 'Less'} ${name}`} testID={`${icon}-${name}`} onPress={() => step(icon === 'plus' ? by : -by)} style={{ width: side, minHeight: side, alignSelf: wide ? 'stretch' : 'center', borderRadius: l.id === 'friendly' ? round.pill : l.round.inner, alignItems: 'center', justifyContent: 'center', backgroundColor: l.actionSoft }}><Icon name={icon} color={l.onActionSoft} size={wide ? 28 : 22} /></Press>;
  return <View style={[{ flex: 1, borderRadius: l.round.plate, backgroundColor: l.plate, paddingVertical: space.snug, paddingHorizontal: across < 380 && !wide ? space.hair : space.snug, justifyContent: 'center' }, style]}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space.small }}><T kind="note" soft>{label}</T>{planned !== undefined && planned !== value && <T kind="note" soft>plan {planned}</T>}</View>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexGrow: wide ? 1 : 0, paddingTop: wide ? space.tight : space.none }}>
      {nudge('minus')}
      <Turn of={turn} way={l.id === 'friendly' ? 'swell' : turn > 0 ? 'up' : 'down'} style={{ flex: 1, minWidth: 0 }}>
        <TextInput accessibilityLabel={label} testID={`type-${name}`} value={typed ?? String(value)} inputMode={parts ? 'decimal' : 'numeric'} selectTextOnFocus maxLength={parts ? 5 : 3} returnKeyType="done"
          onChangeText={t => { const c = (parts ? t.replace(',', '.') : t.split(/[.,]/)[0]).replace(/[^\d.]/g, '').replace(/^(\d{0,3})\d*(\.\d?)?.*$/, '$1$2'); setTyped(c); if (/\d/.test(c) && Number(c) >= least && Number(c) !== value) onChange(Number(c)); }} onBlur={() => setTyped(null)}
          style={[{ width: '100%', padding: space.none, textAlign: 'center', color: l.ink, fontFamily: l.font.number, fontSize: lettering[kind].fontSize * k * ((typed ?? String(value)).length > 3 ? 0.76 : 1), lineHeight: lettering[kind].lineHeight * k, height: Math.max(size.touch, lettering[kind].lineHeight * k) }, tabular, Platform.OS === 'web' && { outlineStyle: 'none' } as never]} />
      </Turn>
      {nudge('plus')}
    </View>
  </View>;
}
/** Weight and reps side by side, or one under the other when there is room to grow or no room beside. */
export function Numbers({ set, plan, tall, onChange }: { set: Done; plan: SetPlan; tall?: boolean; onChange: (x: Done) => void }) {
  const { s } = useForm(), narrow = useWindowDimensions().width < 350 || s.large, l = useLight(), stack = tall || narrow, body = set.lb === null, grow: ViewStyle = tall ? { flexGrow: 1, flexBasis: 'auto', minHeight: size.picture, maxHeight: size.stage } : stack ? { flexGrow: 0, flexBasis: 'auto' } : {}, lead: ViewStyle = tall || stack ? grow : { flex: 1.15 };
  return <View key={stack ? 'under' : 'beside'} style={[{ flexDirection: stack ? 'column' : 'row', gap: space.small }, tall && { flexGrow: 1 }]}>
    {body ? <View style={[{ borderRadius: l.round.plate, paddingHorizontal: space.page, minHeight: size.touch, justifyContent: 'center', alignItems: 'center', backgroundColor: l.actionSoft }, !stack && { flex: 1 }]}><T kind="button" color={l.onActionSoft}>Bodyweight</T></View>
      : <Stepper label="Weight, lb" value={set.lb!} planned={plan.lb ?? undefined} by={5} least={0} parts wide={tall} onChange={n => onChange({ ...set, lb: n })} style={lead} />}
    <Stepper label="Reps" value={set.reps} planned={plan.reps} by={1} least={1} wide={tall} onChange={n => onChange({ ...set, reps: n })} style={grow} />
  </View>;
}
/** Seen when a workout screen is opened with nothing running. */
export function Nothing() {
  const { act } = useForm(), say = useSay();
  return <Screen title="Workout" foot={<Button label="See today’s workout" onPress={() => act({ do: 'go', screen: 'confirm', replace: true })} />}><T kind="hero">{say('Nothing running right now', 'No workout running')}</T><T soft>Start one whenever you like.</T></Screen>;
}
