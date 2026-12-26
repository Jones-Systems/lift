import { memo } from 'react';
import Svg, { G, Path } from 'react-native-svg';
import type { Session } from '../contract';
import { laneOf } from './kit';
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

export type TrackSet = { color: string; bed: string; group: string; reps: number; done: boolean };
export type Track = { width: number; height: number; middle: number; bend: number; thick: number; infield: number; pitch: number; radii: number[] };

/** Every planned set as a lane, with the finished ones marked. */
export function lanesOf({ plan, entries }: Pick<Session, 'plan' | 'entries'>): TrackSet[] {
  const { moves } = plan as PacePlan;
  const slots = moves.flatMap(move => Array.from({ length: move.sets }, () => move.id));
  return Array.from({ length: Math.max(slots.length, entries.length) }, (_, i) => {
    const entry = entries[i];
    const id = entry?.moveId ?? slots[i];
    const tone = laneOf(Math.max(0, moves.findIndex(move => move.id === id)));
    return { color: tone.fill, bed: tone.bed, group: id, reps: entry?.reps ?? 0, done: !!entry };
  });
}

/** Where the lap sits in its frame. Few sets make wide lanes and many sets make fine ones, in the same bend. */
export function trackFor(sets: readonly TrackSet[], width: number, height: number): Track {
  const outer = (height - r.lap.edge) / 2;
  const splits = sets.filter((set, i) => i > 0 && set.group !== sets[i - 1].group).length;
  const pitch = Math.min(r.lap.pitch * outer / 130, (outer * r.lap.fill - splits * r.lap.split) / Math.max(1, sets.length));
  let at = outer;
  const radii = sets.map((set, i) => {
    if (i > 0 && set.group !== sets[i - 1].group) at -= r.lap.split;
    at -= pitch;
    return at + pitch / 2;
  });
  return { width, height, middle: outer + r.lap.edge / 2, bend: outer + r.lap.edge, thick: outer - at, infield: at, pitch, radii };
}

/**
 * The lap: one rounded lane for each set, in its exercise's colour, with a chalk footfall for every rep. Lanes leave
 * a staggered start, go round the bend and run out along the home straight.
 */
export const SetTrack = memo(function SetTrack({ sets, track, drawn }: {
  sets: readonly TrackSet[]; track: Track;
  /** Already run: every lane is simply there. */
  drawn?: boolean;
}) {
  const { width, height, middle, bend, pitch, radii, infield, thick } = track;
  const wide = pitch * r.lap.track;
  const peak = Math.max(1, ...sets.map(set => set.reps));
  const each = Math.min(90, r.time.lanes / Math.max(1, sets.length));
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      {/* Paper under the whole track, so a sun rising behind it stays behind it. */}
      <Path d={`M${bend} ${middle - infield - thick / 2}A${infield + thick / 2} ${infield + thick / 2} 0 0 0 ${bend} ${middle + infield + thick / 2}H${width}`}
        fill="none" stroke={p.theme.paper} strokeWidth={thick} />
      {sets.map((set, i) => {
        const radius = radii[i];
        const start = Math.min(width * 0.52, bend + radii[0] * 0.62) - i * Math.min(9, 54 / sets.length);
        const d = `M${start} ${middle - radius}H${bend}A${radius} ${radius} 0 0 0 ${bend} ${middle + radius}H${width + wide}`;
        const length = start - bend + Math.PI * radius + width + wide - bend;
        const falls = Array.from({ length: set.done && wide > 5 ? Math.min(set.reps, 40) : 0 }, (_, rep) => {
          const angle = Math.PI * (0.5 + (rep + 0.5) / peak);
          return `M${bend + Math.cos(angle) * radius} ${middle - Math.sin(angle) * radius}h0.01`;
        }).join('');
        return (
          <G key={i}>
            {drawn ? <Path d={d} fill="none" stroke={set.done ? set.color : set.bed} strokeWidth={wide} strokeLinecap="round" />
              : <Lane d={d} length={length} width={wide} color={set.color} bed={set.bed} share={set.done ? 1 : 0} delay={i * each} duration={r.time.lane} />}
            {!!falls && <Path d={falls} stroke={p.color.chalk} strokeOpacity={0.85} strokeWidth={wide * 0.34} strokeLinecap="round" />}
          </G>
        );
      })}
    </Svg>
  );
});
