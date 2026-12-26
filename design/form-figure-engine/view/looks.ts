// The looks and the builds. Every one shows the same named muscles on the same body, with one colour for the muscles
// that do the work and another for the muscles that help. They only read the pose, so they cannot change a movement.
import type { Shape } from './surface';
/** The colour of a muscle in its quiet moments, half way, and at its hardest. Lightness always moves one way, so the order survives without colour. */
type Ramp = [string, string, string];
/** Where a scale starts, turns and ends, as shares of a muscle's own hardest moment. Working muscles hardly ever drop below a third. */
export const QUIET = 0.32, MIDDLE = 0.72, HARDEST = 0.95;
export type Look = {
  id: string; name: string; line: string;
  bg: [string, string]; ink: string; dim: string; primary: string; secondary: string; dark?: boolean;
  /**
   * How deep a muscle's colour is as it works harder. Main muscles are the same red and helping muscles the same blue all the way through:
   * only the depth changes, never the colour. Darker means harder on a dark page as well.
   */
  effort: { main: Ramp; help: Ramp };
  /** Colour and strength of the shadow on the floor, and the light that falls round it. A dark floor needs the light, or no shadow can show. */
  shadow: string; shade: number; pool: string;
  body: string; shorts: string; /** Strength of the line between resting muscles, 0 to 1. Worked muscles get more. */ seam: number; /** 0 is soft studio light, 1 is hard. */ contrast: number; shine: number;
  prop: { color: string; flat: number };
};
export type Build = { id: string; name: string; shape: Shape };

export const LOOKS: Look[] = [
  { id: 'chart', name: 'Muscle chart', line: 'The gym-poster figure, in soft light', bg: ['#eef6fb', '#d3e5f0'], ink: '#1d2a33', dim: '#566874', primary: '#f0622d', secondary: '#4a97dc', effort: { main: ['#f98075', '#d41920', '#7b0007'], help: ['#7db1fb', '#2976dc', '#0a4185'] },
    shadow: '#2b4252', shade: 0.34, pool: '#000000', body: '#ccd1d5', shorts: '#4a5159', seam: 0.1, contrast: 0.6, shine: 0.12, prop: { color: '#6b7780', flat: 0.1 } },
  { id: 'evening', name: 'Evening', line: 'The muscle chart for dark mode', bg: ['#1a212a', '#1d252f'], ink: '#eef3f7', dim: '#93a1ae', primary: '#ff7a45', secondary: '#5cb3ff', dark: true, effort: { main: ['#f47f73', '#d02526', '#7d0008'], help: ['#7caef5', '#2f77d7', '#0b4288'] },
    shadow: '#05080b', shade: 0.72, pool: '#27323d', body: '#8f9ba7', shorts: '#38424d', seam: 0.12, contrast: 0.55, shine: 0.14, prop: { color: '#5d6a77', flat: 0.1 } },
];
/** The colours a look uses for a way of showing timing. `flat` is one colour whatever the level. */
export function scaleOf(look: Look, show: 'effort' | 'flat'): { main: Ramp; help: Ramp } {
  return show === 'flat' ? { main: [look.primary, look.primary, look.primary], help: [look.secondary, look.secondary, look.secondary] } : look.effort;
}
/** The colour of a level, worked out just as the figure does it. */
export function toneAt(ramp: Ramp, level: number): string {
  const part = (v: string, i: number) => parseInt(v.slice(1 + i * 2, 3 + i * 2), 16), up = (a: number, b: number) => Math.min(1, Math.max(0, (level - a) / (b - a))), x = up(QUIET, MIDDLE), y = up(MIDDLE, HARDEST);
  return `rgb(${[0, 1, 2].map((i) => { const low = part(ramp[0], i) + (part(ramp[1], i) - part(ramp[0], i)) * x; return Math.round(low + (part(ramp[2], i) - low) * y); }).join(' ')})`;
}
export const BUILDS: Build[] = [
  { id: 'lean', name: 'Lean', shape: { definition: 0.8, mass: -0.35 } },
  { id: 'athletic', name: 'Athletic', shape: { definition: 1, mass: 0.35 } },
  { id: 'strong', name: 'Strong', shape: { definition: 1.15, mass: 1.25 } },
];
