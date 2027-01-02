// The mark of a Form workout: one ray for each set, opening from a sun that says how many there were.
import { useEffect, useId, useRef, useState } from 'react';
import { Circle, Defs, G, Path, RadialGradient, Stop } from 'react-native-svg';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import type { Theme } from '../../contract';
import { out } from './outside.tokens';
import type { Shown } from './OutsideModel';
import { Lines, widthOf } from './OutsideType';

export type Beam = { key: string; group: number; angle: number; half: number; reps?: number; load?: string; colors: readonly [string, string] };

const mixed = (from: string, to: string, at: number) => `#${[1, 3, 5].map(i => {
  const [a, b] = [from, to].map(hex => parseInt(hex.slice(i, i + 2), 16));
  return Math.round(a + (b - a) * at).toString(16).padStart(2, '0');
}).join('')}`;
/** Ember at one end and gold at the other, the way light runs along a horizon. */
export function warmth(index: number, count: number): readonly [string, string] {
  const place = count > 1 ? index / (count - 1) * (out.warm.length - 1) : 1;
  const from = Math.min(out.warm.length - 2, Math.floor(place));
  return [0, 1].map(side => mixed(out.warm[from][side], out.warm[from + 1][side], place - from)) as [string, string];
}

/** Sets side by side, with a little air between two exercises. */
export function beamsOf(shown: Shown, spread = 172): Beam[] {
  const air = 0.42;
  const units = shown.sets + (shown.moves.length - 1) * air;
  const step = Math.min(46, spread / Math.max(1, units));
  let at = -units / 2;
  let index = 0;
  return shown.moves.flatMap((move, group) => move.sets.map((set, i) => {
    if (group && !i) at += air;
    const beam = { key: `${group}-${i}`, group, angle: (at + 0.5) * step, half: step * 0.45, ...set, colors: warmth(index, shown.sets) };
    at += 1;
    index += 1;
    return beam;
  }));
}

/** More reps is a longer ray. Until reps are on the picture every ray is the same, so the shape says nothing either. */
function reachesOf(beams: readonly Beam[]) {
  const of = (reps: number) => 0.24 + 0.76 * (1 - Math.exp(-reps / 11));
  const top = Math.max(...beams.map(beam => of(beam.reps ?? 1)));
  return beams.map(beam => beam.reps === undefined ? 1 : of(beam.reps) / top);
}

/** Moves numbers to new ones over a short moment. Reduce Motion goes straight there. */
export function useEased(target: readonly number[], from?: number, length = 520) {
  const reduced = useReduceMotion();
  const [now, set] = useState<readonly number[]>(() => from === undefined || reduced ? target : target.map(() => from));
  const last = useRef(now);
  const goal = target.join();
  useEffect(() => {
    const to = goal.split(',').map(Number);
    const begin = to.map((value, i) => last.current[i] ?? value);
    if (reduced || begin.every((value, i) => value === to[i])) { last.current = to; set(to); return; }
    const start = performance.now();
    let frame = 0;
    const tick = () => {
      const p = Math.min(1, (performance.now() - start) / length);
      const eased = 1 - (1 - p) ** 3;
      last.current = to.map((value, i) => begin[i] + (value - begin[i]) * eased);
      set(last.current);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [goal, reduced, length]);
  return now.length === target.length ? now : target;
}

const rad = Math.PI / 180;

/** Labels for the rays. Where rays are too thin for one each, equal neighbors of one exercise share theirs. */
function labels(beams: readonly Beam[], of: (beam: Beam) => string | undefined, shared: boolean) {
  const found: { key: string; text: string; angle: number; rays: number; at: number }[] = [];
  let before: Beam | undefined;
  beams.forEach((beam, i) => {
    const text = of(beam);
    const last = found.at(-1);
    if (text === undefined) { before = undefined; return; }
    if (shared && last && before && of(before) === text && before.group === beam.group) {
      last.angle = (last.angle * last.rays + beam.angle) / (last.rays + 1);
      last.rays += 1;
      last.at = i;
    } else found.push({ key: beam.key, text, angle: beam.angle, rays: 1, at: i });
    before = beam;
  });
  return found;
}
function petal(half: number, r: number) {
  const b = Math.tan(half * rad) * r;
  return {
    face: `M0 0L${-b * 0.9} ${-r * 0.95}Q${-b * 0.93} ${-r * 0.977} ${-b * 0.74} ${-r * 0.983}Q0 ${-r * 1.014} ${b * 0.74} ${-r * 0.983}Q${b * 0.93} ${-r * 0.977} ${b * 0.9} ${-r * 0.95}Z`,
    fold: `M0 0L${b * 0.26} ${-r * 0.997}Q${b * 0.52} ${-r * 0.992} ${b * 0.74} ${-r * 0.983}Q${b * 0.93} ${-r * 0.977} ${b * 0.9} ${-r * 0.95}Z`,
  };
}

/** `edge` cuts the whole mark out of paper, the way a sticker is. `open` runs from 0, behind the sun, to 1. */
export function SunMark({ theme, shown, beams, x, y, sun, reach, count, unit, edge = 0, tip, open = 1 }: {
  theme: Theme; shown: Shown; beams: readonly Beam[]; x: number; y: number; sun: number; reach: number;
  /** The size of the number in the sun, and of the word under it. With no word, the number stands alone. */
  count: number; unit: number; edge?: number;
  /** The color of the reps beyond each ray. */
  tip: string; open?: number;
}) {
  const id = useId().replace(/[^A-Za-z0-9_-]/g, '');
  const numbered = beams.some(beam => beam.reps !== undefined);
  // How much room one ray leaves for a number at its end, and for a weight on it.
  const thin = Math.min(...beams.map(beam => beam.half)) / 0.45 * rad;
  const crowded = thin * reach < 16;
  const tipSize = Math.max(crowded ? 11 : 12, Math.min(20, reach * 0.125, thin * reach / 1.15));
  const tips = labels(beams, beam => beam.reps === undefined ? undefined : String(beam.reps), crowded);
  const lengths = useEased(reachesOf(beams).map(length => (sun + (reach - (numbered ? tipSize * 0.9 : 0) - sun) * length)));
  const grown = lengths.map(length => sun * 0.9 + (length - sun * 0.9) * open);
  return (
    <G transform={`translate(${x} ${y})`}>
      <Defs>
        <RadialGradient id={`out-sun${id}`} cx="42%" cy="26%" r="78%">
          <Stop offset="0" stopColor={out.color.sunTop} /><Stop offset="0.55" stopColor={out.color.sun} /><Stop offset="1" stopColor={out.color.sunLow} />
        </RadialGradient>
      </Defs>
      {edge > 0 && (
        <G fill={out.color.cut} stroke={out.color.cut} strokeWidth={edge * 2} strokeLinejoin="round">
          {beams.map((beam, i) => <Path key={beam.key} d={petal(beam.half, grown[i]).face} transform={`rotate(${beam.angle})`} />)}
          <Circle r={sun} />
          {tips.map(({ key, angle, at: i }) => {
            const far = grown[i] + tipSize * 0.8;
            return <Circle key={key} cx={Math.sin(angle * rad) * far} cy={-Math.cos(angle * rad) * far} r={tipSize * 0.42} />;
          })}
        </G>
      )}
      {beams.map((beam, i) => {
        const { face, fold } = petal(beam.half, grown[i]);
        return (
          <G key={beam.key} transform={`rotate(${beam.angle})`}>
            <Path d={face} fill={beam.colors[0]} /><Path d={fold} fill={beam.colors[1]} />
          </G>
        );
      })}
      {labels(beams, beam => beam.load, thin * reach * 0.6 < 11).map(({ key, text, angle, rays, at: i }) => {
        const half = beams[i].half * rays;
        // Across the ray where it is wide enough, otherwise along it, always the right way up.
        const at = sun + (grown[i] - sun) * 0.6;
        const size = Math.max(9, Math.min(17, reach * 0.1, rays > 1 ? 17 : thin * at * 1.05));
        const across = 2 * Math.tan(Math.min(60, half) * rad) * at * 0.86 >= widthOf(text, 'bold', size);
        const lean = across ? 0 : angle < 0 ? 90 : -90;
        const turn = `rotate(${angle}) translate(0 ${-at}) rotate(${lean})`;
        return <Lines key={key} theme={theme} lines={[text]} size={size} lead={0} x={0} y={size * 0.35} color={out.color.ink} middle turn={turn} />;
      })}
      <Circle r={sun} fill={out.color.rim} /><Circle r={sun * 0.945} fill={`url(#out-sun${id})`} />
      <Lines theme={theme} lines={[String(shown.sets)]} cut="display" size={count} lead={0} x={0} y={unit ? count * 0.14 : count * 0.3} color={out.color.ink} middle />
      {unit > 0 && <Lines theme={theme} lines={[shown.sets === 1 ? 'set' : 'sets']} size={unit} lead={0} x={0} y={count * 0.14 + unit * 1.02} color={out.color.ink} middle />}
      {tips.map(({ key, text, angle, at: i }) => (
        <Lines key={key} theme={theme} lines={[text]} cut="display" size={tipSize} lead={0} middle color={tip}
          x={Math.sin(angle * rad) * (grown[i] + tipSize * 0.8)} y={-Math.cos(angle * rad) * (grown[i] + tipSize * 0.8) + tipSize * 0.34} />
      ))}
    </G>
  );
}
