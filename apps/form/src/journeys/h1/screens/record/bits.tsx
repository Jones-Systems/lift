// Small controls the record screens share: a row where one of a few is chosen, and loose chips to narrow things down.
import React from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Icon, type Glyph } from '../../../shared/Icon';
import { useCalm } from '../../motion';
import { cast, useLight } from '../../theme';
import { fixed, round, size, space } from '../../tokens';
import { Press, T } from '../../ui';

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
  return <Press role={role} selected={on} label={name} onPress={onPress} testID={testID} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.snug, paddingHorizontal: space.page, borderRadius: l.id === 'friendly' ? round.pill : round.medium, backgroundColor: on ? l.action : plain ? l.plate : l.actionSoft }}>
    {icon && <Icon name={icon} color={ink} size={size.icon} />}<T kind="label" color={ink}>{name}</T></Press>;
}
/** Chips in one sideways row that runs to the edges of the screen. */
export function ChipRow({ label, children }: { label: string; children: React.ReactNode }) {
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup" accessibilityLabel={label} style={{ marginHorizontal: -space.page, marginVertical: -space.cosy, flexGrow: 0 }} contentContainerStyle={{ gap: space.small, paddingHorizontal: space.page, paddingVertical: space.cosy }}>{children}</ScrollView>;
}
/** A bar that shows one part of a whole. It grows from the left when it first comes on screen. */
export function Share({ part, seen, order = 0, color, height }: { part: number; seen: boolean; order?: number; color: string; height: number }) {
  const l = useLight(), travel = useTravel();
  return <View style={{ height, borderRadius: round.pill, backgroundColor: l.track, overflow: 'hidden' }}><Animated.View style={{ height, width: `${seen ? Math.max(part > 0 ? 3 : 0, part * 100) : 0}%`, borderRadius: round.pill, backgroundColor: color, transitionProperty: 'width', transitionDelay: order * 60, ...travel }} /></View>;
}
