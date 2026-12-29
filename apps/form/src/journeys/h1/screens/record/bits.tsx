// Small controls the record screens share: a row where one of a few is chosen, and loose chips to narrow things down.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, useWindowDimensions, View, type ScrollView as Scroller } from 'react-native';
import Animated from 'react-native-reanimated';
import { Icon, type Glyph } from '../../../shared/Icon';
import { useCalm } from '../../motion';
import { cast, useLight } from '../../theme';
import { fixed, round, size, space } from '../../tokens';
import { Press, quiet, T } from '../../ui';

const kept = new Map<string, unknown>();
/** State that is still there after a look at another screen, so that Back returns to the same place. */
export function useKept<A>(name: string, first: () => A) {
  const [value, set] = useState<A>(() => kept.has(name) ? kept.get(name) as A : first());
  return [value, useCallback((next: A) => { kept.set(name, next); set(next); }, [name])] as const;
}
/** Width of the content column, the same on a phone and in the preview. */
export const useWide = () => Math.min(402, useWindowDimensions().width) - space.page * 2;
/** How a changed mark travels to its new place: friendly settles a little past it, clinical goes there and stops. */
export function useTravel(ms = 1) {
  const warm = useLight().id === 'friendly', still = useCalm();
  return { transitionDuration: still ? 0 : (warm ? 620 : 340) * ms, transitionTimingFunction: (warm ? 'cubic-bezier(0.34, 1.4, 0.55, 1)' : 'cubic-bezier(0.16, 1, 0.3, 1)') as never };
}
export function Segments<A extends string>({ label, options, value, onChange }: { label: string; options: { id: A; name: string }[]; value: A; onChange: (id: A) => void }) {
  const l = useLight(), at = Math.max(0, options.findIndex(o => o.id === value)), travel = useTravel(0.7);
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', backgroundColor: l.well, borderRadius: l.round.button, padding: space.tight }}>
    <View pointerEvents="none" style={{ position: 'absolute', top: space.tight, bottom: space.tight, left: space.tight, right: space.tight }}>
      <Animated.View style={[{ width: `${100 / options.length}%`, height: '100%', left: `${at * 100 / options.length}%`, backgroundColor: l.night ? l.actionSoft : l.plate, borderRadius: l.id === 'friendly' ? round.pill : round.medium, transitionProperty: 'left', ...travel }, cast(fixed.liftShadow)]} /></View>
    {options.map(o => <Press key={o.id} role="radio" selected={o.id === value} label={o.name} testID={`pick-${o.id}`} onPress={() => onChange(o.id)} style={{ flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center' }}>
      <T kind="label" color={o.id === value ? l.ink : l.soft} numberOfLines={1}>{o.name}</T></Press>)}
  </View>;
}
export function Chip({ name, on, onPress, icon, testID, role = 'radio', plain }: { name: string; on: boolean; /** Sits on a surface of its own colour. */ plain?: boolean; onPress: () => void; icon?: Glyph; testID?: string; role?: 'radio' | 'button' }) {
  const l = useLight(), ink = on ? l.onAction : l.onActionSoft;
  return <Press role={role} selected={on} label={name} onPress={onPress} testID={testID} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.snug, paddingHorizontal: space.page, borderRadius: l.id === 'friendly' ? round.pill : round.medium, ...(on ? { backgroundColor: l.action } : plain ? { backgroundColor: l.plate } : quiet(l)) }}>
    {icon && <Icon name={icon} color={ink} size={size.icon} />}<T kind="label" color={ink}>{name}</T></Press>;
}
/** One sideways row that runs to the edges of what it is in. The chosen one is brought into view when it is out of it. */
export function ChipRow({ label, at, children }: { label: string; /** Place of the chosen one, when the row is a choice. */ at?: number; children: React.ReactNode }) {
  // Right edges of the items, and the width they are seen through.
  const still = useCalm(), scroll = useRef<Scroller>(null), places = useRef<number[]>([]), placed = useRef(false), port = useRef(0), reach = (n: number, animated: boolean) => scroll.current?.scrollTo({ x: Math.max(0, places.current[n] + space.vast - port.current), animated });
  useEffect(() => { if (at === undefined || !placed.current) return; const t = requestAnimationFrame(() => { if (places.current[at] !== undefined) reach(at, !still); }); return () => cancelAnimationFrame(t); }, [at, still]);
  return <ScrollView ref={scroll} horizontal onLayout={e => { port.current = e.nativeEvent.layout.width; if (at !== undefined && places.current[at]) reach(at, false); }} showsHorizontalScrollIndicator={false} accessibilityRole={at === undefined ? undefined : 'radiogroup'} accessibilityLabel={label} style={{ marginHorizontal: -space.page, marginVertical: -space.cosy, flexGrow: 0 }} contentContainerStyle={{ gap: space.small, paddingHorizontal: space.page, paddingVertical: space.cosy }}>
    {React.Children.toArray(children).map((c, n) => <View key={n} onLayout={e => { const { x, width } = e.nativeEvent.layout; places.current[n] = x + width; if (n === at && !placed.current) { placed.current = true; if (port.current) reach(n, false); } }} style={{ flexDirection: 'row' }}>{c}</View>)}</ScrollView>;
}
/** A bar that shows one part of a whole. It grows from the left when it first comes on screen. */
export function Share({ part, seen, order = 0, color, height }: { part: number; seen: boolean; order?: number; color: string; height: number }) {
  const l = useLight(), travel = useTravel();
  return <View style={{ height, borderRadius: round.pill, backgroundColor: l.track, overflow: 'hidden' }}><Animated.View style={{ height, width: `${seen ? Math.max(part > 0 ? 3 : 0, part * 100) : 0}%`, borderRadius: round.pill, backgroundColor: color, transitionProperty: 'width', transitionDelay: order * 60, ...travel }} /></View>;
}
