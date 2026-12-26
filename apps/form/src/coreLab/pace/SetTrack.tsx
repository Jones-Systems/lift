import { memo } from 'react';
import Svg, { G, Path } from 'react-native-svg';
import type { Session } from '../contract';
import { laneFor } from './kit';
import type { PacePlan } from './model';
import { Lane } from './motion';
import { p } from './pace.tokens';
import { colors } from './print';
import { r } from './recap.tokens';

const inks = [colors.mustard, colors.tomato, colors.pool, colors.peach, colors.mint, colors.chalk];

/** The lane colours of the signed-in edition, which draws its own finish. */
export function laneColor(index: number) {
  return inks[index % inks.length];
}

export type TrackLane = { color: string; reps: number };
export type Track = { width: number; height: number; middle: number; bend: number; infield: number; wide: number; radii: number[] };

/** Every exercise that was done, as one broad lane in its own colour. */
export function lanesOf({ plan, entries }: Pick<Session, 'plan' | 'entries'>): TrackLane[] {
  return (plan as PacePlan).moves.flatMap(move => {
    const reps = entries.filter(entry => entry.moveId === move.id).reduce((sum, entry) => sum + entry.reps, 0);
    return reps ? [{ color: laneFor(move).fill, reps }] : [];
  });
}

/** Where the lap sits in its frame. More exercises make finer lanes, in the same bend. */
export function trackFor(count: number, width: number, height: number): Track {
  const outer = (height - r.lap.edge) / 2;
  const { split } = r.lap;
  const wide = Math.min(r.lap.pitch * outer / 130, (outer * r.lap.fill - (count - 1) * split) / Math.max(1, count));
  const radii = Array.from({ length: count }, (_, i) => outer - wide / 2 - i * (wide + split));
  return { width, height, middle: outer + r.lap.edge / 2, bend: outer + r.lap.edge, infield: (radii.at(-1) ?? outer) - wide / 2, wide, radii };
}

/**
 * The lap: one broad lane for each exercise, with a chalk mark for every rep. Lanes leave a staggered start, go
 * round the bend and run out along the home straight.
 */
export const SetTrack = memo(function SetTrack({ lanes, track, drawn }: {
  lanes: readonly TrackLane[]; track: Track;
  /** Already run: every lane is simply there. */
  drawn?: boolean;
}) {
  const { width, height, middle, bend, wide, radii } = track;
  const peak = Math.max(1, ...lanes.map(lane => lane.reps));
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      {lanes.map((lane, i) => {
        const radius = radii[i];
        const start = Math.min(width * 0.52, bend + radii[0] * 0.62) - i * wide * 0.9;
        const d = `M${start} ${middle - radius}H${bend}A${radius} ${radius} 0 0 0 ${bend} ${middle + radius}H${width + wide}`;
        const length = start - bend + Math.PI * radius + width + wide - bend;
        const marks = Array.from({ length: Math.min(lane.reps, 60) }, (_, rep) => {
          const angle = Math.PI * (0.5 + (rep + 0.5) / peak);
          return `M${bend + Math.cos(angle) * radius} ${middle - Math.sin(angle) * radius}h0.01`;
        }).join('');
        return (
          <G key={i}>
            {/* Paper under each lane, so the sun behind it stays behind it. */}
            <Path d={d} fill="none" stroke={p.theme.paper} strokeWidth={wide + r.lap.split * 2} strokeLinecap="round" />
            {drawn ? <Path d={d} fill="none" stroke={lane.color} strokeWidth={wide} strokeLinecap="round" />
              : <Lane d={d} length={length} width={wide} color={lane.color} delay={i * r.time.lanes / lanes.length} duration={r.time.lane} />}
            <Path d={marks} stroke={p.color.chalk} strokeOpacity={0.9} strokeWidth={Math.min(5, wide * 0.24)} strokeLinecap="round" />
          </G>
        );
      })}
    </Svg>
  );
});
