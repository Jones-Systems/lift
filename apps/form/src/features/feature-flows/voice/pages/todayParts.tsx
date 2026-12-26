// Small shared pieces for the Today and Plan pages: the scalloped paper seal, one day's mark (every state has its
// own shape and glyph, never only a colour), the seat row's main action, and a way to notice something has been
// scrolled into view.
import { useEffect, useState, type RefObject } from 'react';
import { Dimensions, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { typeStyles, type TypeRole } from '../../../../variants/a/theme';
import { Icon, type IconName } from '../../../shared/icons';
import { haptic } from '../../../shared/motion';
import { GradientFill, OverFill, T, useFlowEnv } from '../../kit';
import type { PlanDay } from '../model';
import { t, voice } from '../tokens';
import { today } from './today.tokens';

export const decor = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };

/** A paper seal: a circle cut with small round bumps. */
export function sealPath(size: number, bumps: number): string {
  const centre = size / 2;
  const reach = centre * 0.93;
  const at = (index: number) => {
    const angle = (index / bumps) * Math.PI * 2 - Math.PI / 2;
    return `${(centre + Math.cos(angle) * reach).toFixed(2)} ${(centre + Math.sin(angle) * reach).toFixed(2)}`;
  };
  const r = (reach * Math.sin(Math.PI / bumps) * 1.12).toFixed(2);
  return `M${at(0)}${Array.from({ length: bumps }, (_unused, index) => ` A${r} ${r} 0 0 1 ${at(index + 1)}`).join('')} Z`;
}

export function Seal({ size, color, bumps = today.week.bumps }: { size: number; color: string; bumps?: number }) {
  return <View style={StyleSheet.absoluteFill} {...decor}><Svg width={size} height={size}><Path d={sealPath(size, bumps)} fill={color} /></Svg></View>;
}

/** The state of a day in a word, for labels. */
export const dayWords = (day: PlanDay) =>
  `${day.long}: ${day.item ? `${day.item.title}${day.done ? ', done' : day.today ? ', today' : ''}` : 'free day'}`;

/** Done: a green disc with a tick. Today: a big yellow seal. Planned: an edged disc with its kind. Free: a small ring. */
export function DayMark({ day, done = day.done, scale = 1 }: { day: PlanDay; done?: boolean; scale?: number }) {
  const w = today.week;
  if (day.today && !done) {
    const size = w.today * scale;
    return (
      <View style={[s.mark, { width: size, height: size }]}>
        <Seal size={size} color={w.now} />
        <OverFill><Icon name="dumbbell" size={w.glyphBig * scale} color={w.nowInk} /></OverFill>
      </View>
    );
  }
  if (done) {
    const size = (day.today ? w.today : w.mark) * scale;
    return (
      <View style={[s.mark, { width: size, height: size }, day.today ? null : { borderRadius: size, backgroundColor: w.done }]}>
        {day.today ? <Seal size={size} color={w.done} /> : null}
        <OverFill><Icon name="check" size={w.glyph * scale} color={w.doneInk} /></OverFill>
      </View>
    );
  }
  if (day.item) {
    const size = w.mark * scale;
    return (
      <View style={[s.mark, { width: size, height: size, borderRadius: size, backgroundColor: w.next, borderWidth: w.stroke, borderColor: w.nextEdge }]}>
        <Icon name={day.item.kind === 'walk' ? 'footprints' : 'dumbbell'} size={w.glyph * scale} color={w.nextInk} />
      </View>
    );
  }
  const size = w.free * scale;
  return <View style={{ width: size, height: size, borderRadius: size, borderWidth: w.stroke, borderColor: w.rest, borderStyle: 'dashed' }} />;
}

/** Text that follows the reader's size up to `max`, for a band of fixed height such as the seat row. */
export function CappedText({ role, max, children, tone, center }: {
  role: TypeRole; max: number; children: string; tone?: 'ink' | 'onAction' | 'secondary' | 'action'; center?: boolean;
}) {
  const { fontScale, emulated } = useFlowEnv();
  const factor = Math.min(fontScale, max);
  const base = typeStyles[role];
  return (
    <T role={role} tone={tone} maxFontSizeMultiplier={max}
      style={[emulated ? { fontSize: (base.fontSize ?? 0) * factor, lineHeight: (base.lineHeight ?? 0) * factor } : null, center ? s.centered : null]}>
      {children}
    </T>
  );
}

/** The page's main action, in the seat row beside the coach. `quiet` is for a page whose main action only shows more. */
export function SeatAction({ label, full = label, hint, icon, quiet, onPress, testID }: {
  label: string; full?: string; hint?: string; icon?: IconName; quiet?: boolean; onPress: () => void; testID?: string;
}) {
  const { large, compact } = useFlowEnv();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={full} accessibilityHint={hint}
      onPress={() => { haptic('light'); onPress(); }} style={({ pressed }) => [s.seat, quiet && s.seatQuiet, quiet && pressed && s.seatQuietPressed]}>
      {({ pressed }) => (
        <>
          {quiet ? null : <GradientFill stops={pressed ? today.seat.press : today.seat.fill} radius={today.seat.radius} />}
          {icon && !(large && compact) ? <OverFill><Icon name={icon} size={today.seat.glyph} color={quiet ? t.color.action : today.week.doneInk} /></OverFill> : null}
          <View style={s.seatLabel}><CappedText role="button" max={today.seat.textMax} tone={quiet ? 'action' : 'onAction'} center>{label}</CappedText></View>
        </>
      )}
    </Pressable>
  );
}

/** True once the view has been far enough up the window to be seen. Looks a few times a second, then stops. */
export function useSeen(node: RefObject<View | null>): boolean {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (seen) return undefined;
    const look = () => node.current?.measureInWindow((_x, y, _width, height) => {
      if (height > 0 && y < Dimensions.get('window').height - today.group.seenBy) setSeen(true);
    });
    look();
    const id = setInterval(look, today.group.look);
    return () => clearInterval(id);
  }, [node, seen]);
  return seen;
}

const s = StyleSheet.create({
  mark: { alignItems: 'center', justifyContent: 'center' },
  centered: { textAlign: 'center' },
  seat: {
    flex: 1, minHeight: today.seat.height, borderRadius: today.seat.radius, paddingHorizontal: today.seat.paddingX, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: today.seat.gap, boxShadow: today.seat.shadow,
  },
  seatQuiet: { backgroundColor: voice.color.surface, boxShadow: voice.shadow.raised },
  seatQuietPressed: { backgroundColor: t.color.selection },
  seatLabel: { flexShrink: 1 },
});
