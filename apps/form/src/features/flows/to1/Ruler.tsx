// The length of time you have, drawn to scale: 45 minutes from edge to edge, and today's movements filling the part you
// chose. Tap a length or drag the end. Anything past your time turns to the accent colour.
import { useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { FULL, kept, lineMinutes, optionOf, TIMES, total, warmUp, type Minutes, type Plan, type RowId } from './model';
import { c, d } from './tokens';
import { Txt, useBig, useRoom, useSlide } from './ui';

const ROWS: readonly (RowId | 'warm')[] = ['warm', 'squat', 'press', 'row', 'lunge', 'calf'];
function Piece({ width, color }: { width: number; color: string }) {
  const w = useSlide(width);
  return <Animated.View style={[s.piece, { width: w }]}><View style={[s.fill, { backgroundColor: color }]} /></Animated.View>;
}

export function Ruler({ plan, time, open, onTime }: { plan: Plan; time: Minutes; open: RowId | null; onTime: (time: Minutes) => void }) {
  const large = useBig(), room = useRoom(), [wide, setWide] = useState(room.width - 2 * d.gutter), narrow = room.width < d.narrow, sum = total(plan, time), scale = wide / Math.max(FULL, sum), x = (m: number) => m * scale;
  const latest = useRef({ scale, onTime }); latest.current = { scale, onTime };
  const from = useRef(0), start = useRef(time); start.current = time;
  const near = (px: number): Minutes => { const m = px / (latest.current.scale || 1); return TIMES.reduce((a, b) => (Math.abs(b - m) < Math.abs(a - m) ? b : a)); };
  const drag = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderGrant: () => { from.current = start.current * latest.current.scale; },
    onPanResponderMove: (_, g) => { latest.current.onTime(near(from.current + g.dx)); },
    onPanResponderTerminationRequest: () => false,
  }), []);
  const minutes = (row: RowId | 'warm') => { if (row === 'warm') return warmUp(plan, time); const l = plan.find((p) => p.row === row); return l ? lineMinutes(l) : 0; };
  const edge = useSlide(x(time)), past = useSlide(x(Math.max(0, sum - time)));
  // Each length owns the ground half way to its neighbours, so even 5 minutes is a wide target.
  const zones = TIMES.map((t, i) => { const a = i ? (TIMES[i - 1] + t) / 2 : 0, b = i < TIMES.length - 1 ? (t + TIMES[i + 1]) / 2 : Math.max(FULL, sum); return { t, left: x(a), width: x(b - a), at: x(t) - x(a) }; });
  return (
    <View {...drag.panHandlers} onLayout={(e) => setWide(e.nativeEvent.layout.width)} accessibilityRole="radiogroup" accessibilityLabel="How long have you got" style={[s.box, !room.tall && s.boxShort, large && s.boxBig]}>
      {wide ? (
        <>
          <View pointerEvents="none" style={[s.track, { top: large ? d.stopsBig + d.x8 : d.stops + d.x8 }]}>
            <View style={s.pieces}>{ROWS.map((row) => <Piece key={row} width={x(minutes(row))} color={row === 'warm' ? c.deepLine : row === open ? c.ink : c.green} />)}</View>
            <Animated.View style={[s.past, { left: edge, width: past }]} />
            <Animated.View style={[s.knob, { left: edge }]} />
          </View>
          {zones.map((z) => { const on = z.t === time, last = z.t === FULL; return (
            <Pressable key={z.t} testID={`to1-time-${z.t}`} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={last ? 'Full session, 45 minutes' : `${z.t} minutes`} onPress={() => onTime(z.t)} style={[s.zone, { left: z.left, width: z.width }]}>
              <View pointerEvents="none" style={[s.stop, last ? s.stopEnd : { left: z.at - d.button }]}><Txt role="stop" color={on ? c.green : c.soft} center={!last} numberOfLines={1}>{last && !large ? `Full ${z.t}` : on && !large && !narrow ? `${z.t} min` : `${z.t}`}</Txt></View>
            </Pressable>
          ); })}
        </>
      ) : null}
    </View>
  );
}
export const describePlan = (plan: Plan): string => kept(plan).map((l) => optionOf(l).name).join(', ');

const s = StyleSheet.create({
  box: { height: d.ruler }, boxShort: { height: d.rulerShort }, boxBig: { height: d.rulerBig },
  track: { position: 'absolute', left: 0, right: 0, height: d.band, borderRadius: d.bandRadius, backgroundColor: c.quietDeep },
  pieces: { flexDirection: 'row', height: d.band, borderRadius: d.bandRadius, overflow: 'hidden' }, piece: { height: d.band, paddingRight: d.bandGap }, fill: { flex: 1 },
  past: { position: 'absolute', top: 0, height: d.band, backgroundColor: c.accent, borderTopRightRadius: d.bandRadius, borderBottomRightRadius: d.bandRadius },
  knob: { position: 'absolute', top: (d.band - d.knob) / 2, marginLeft: -d.knob / 2, width: d.knob, height: d.knob, borderRadius: d.knob, backgroundColor: c.paper, borderWidth: d.knobRing, borderColor: c.green },
  zone: { position: 'absolute', top: 0, bottom: 0 }, stop: { position: 'absolute', top: 0, width: d.button * 2 }, stopEnd: { right: 0, alignItems: 'flex-end' },
});
