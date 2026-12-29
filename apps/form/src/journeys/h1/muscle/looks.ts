// The looks and the builds. Every one shows the same named muscles on the same body, with one colour for the muscles
// that do the work and another for the muscles that help. They only read the pose, so they cannot change a movement.
import type { Shape } from './surface';
/** The colour of a muscle in its quiet moments, half way, and at its hardest. Lightness always moves one way, so the order survives without colour. */
type Ramp = [string, string, string];
/** Where a scale starts, turns and ends, as shares of a muscle's own hardest moment. Working muscles hardly ever drop below a third. */
export const QUIET = 0.32, MIDDLE = 0.72, HARDEST = 0.95;
/** A muscle really pushes from 0.85 of its own hardest moment. Light and swelling grow round that point, so nothing snaps on. */
export const PUSHES = 0.85, PUSH = 0.78, PUSHING = 0.92;
/** One way of showing how hard each muscle works. */
export type Show = {
  id: string; name: string; /** One plain colour for the whole rep. */ flat?: boolean;
  /** How solid the colour is while a muscle is only lightly at work. The body shows through the rest. */ solid: number;
  /** A muscle that really pushes throws light on what is round it. */ glow?: boolean;
  /** A muscle that really pushes swells, and catches the light. */ flex?: boolean;
  /** Each name carries a small meter, and fills with colour while its muscle really pushes. */ tags?: boolean;
};
export const PLAIN: Show = { id: 'flat', name: 'As now', flat: true, solid: 1 };
export const SHOWS: Show[] = [
  { id: 'both', name: 'Glow + tags', solid: 0.3, glow: true, tags: true },
  { id: 'glow', name: 'Glow', solid: 0.3, glow: true },
  { id: 'tags', name: 'Tags', solid: 0.3, tags: true },
  { id: 'flex', name: 'Flex', solid: 0.3, flex: true },
  { id: 'light', name: 'Lighter start', solid: 0.3 },
  { id: 'before', name: 'Last version', solid: 1 },
];
export type Look = {
  id: string; name: string; line: string;
  bg: [string, string]; ink: string; dim: string; primary: string; secondary: string; dark?: boolean;
  /**
   * How deep a muscle's colour is as it works harder. Main muscles are the same red and helping muscles the same blue all the way through:
   * only the depth changes, never the colour. Darker means harder on a dark page as well.
   */
  effort: { main: Ramp; help: Ramp }; /** What shows through a colour that is not solid. Paler than the body in dark mode, or a quiet muscle would only look grey. */ veil: string; /** The same for a colour that starts see-through. */ clear: { main: Ramp; help: Ramp }; /** The same when the hardest moment also gives off light, and the light itself. */ lit: { main: Ramp; help: Ramp; halo: [string, string] };
  /** Colour and strength of the shadow on the floor, and the light that falls round it. A dark floor needs the light, or no shadow can show. */
  shadow: string; shade: number; pool: string;
  /** Everyday clothes instead of plain shorts. Then no muscle is coloured. */ dress?: { top: string; legs: string; shoe: string; hair: string };
  body: string; shorts: string; /** Strength of the line between resting muscles, 0 to 1. Worked muscles get more. */ seam: number; /** 0 is soft studio light, 1 is hard. */ contrast: number; shine: number;
  prop: { color: string; flat: number };
};
export type Build = { id: string; name: string; shape: Shape };

export const LOOKS: Look[] = [
  { id: 'chart', name: 'Muscle chart', line: 'The gym-poster figure, in soft light', bg: ['#eef6fb', '#d3e5f0'], ink: '#1d2a33', dim: '#566874', primary: '#f0622d', secondary: '#4a97dc', effort: { main: ['#f98075', '#d41920', '#7b0007'], help: ['#7db1fb', '#2976dc', '#0a4185'] },
    veil: '#d6dbdf', clear: { main: ['#ff6a5f', '#e02a26', '#8a0009'], help: ['#5e9ef8', '#2f7be0', '#0a4590'] }, lit: { main: ['#ff6a5f', '#e02a26', '#98000b'], help: ['#5e9ef8', '#2f7be0', '#09489c'], halo: ['#ff3b30', '#2f86ff'] },
    shadow: '#2b4252', shade: 0.34, pool: '#000000', body: '#ccd1d5', shorts: '#4a5159', seam: 0.1, contrast: 0.6, shine: 0.12, prop: { color: '#6b7780', flat: 0.1 } },
  { id: 'evening', name: 'Evening', line: 'The muscle chart for dark mode', bg: ['#1a212a', '#1d252f'], ink: '#eef3f7', dim: '#93a1ae', primary: '#ff7a45', secondary: '#5cb3ff', dark: true, effort: { main: ['#f47f73', '#d02526', '#7d0008'], help: ['#7caef5', '#2f77d7', '#0b4288'] },
    veil: '#c6ced6', clear: { main: ['#ff6a5f', '#dc2b28', '#8a0009'], help: ['#5e9ef8', '#2f7be0', '#0b4590'] }, lit: { main: ['#ff6a5f', '#dc2b28', '#9c000c'], help: ['#5e9ef8', '#2f7be0', '#0a49a0'], halo: ['#ff3026', '#2a80ff'] },
    shadow: '#05080b', shade: 0.72, pool: '#27323d', body: '#8f9ba7', shorts: '#38424d', seam: 0.12, contrast: 0.55, shine: 0.14, prop: { color: '#5d6a77', flat: 0.1 } },
];
/** The colours a look uses for a way of showing timing. */
export function scaleOf(look: Look, show: Show): { main: Ramp; help: Ramp } {
  return show.flat ? { main: [look.primary, look.primary, look.primary], help: [look.secondary, look.secondary, look.secondary] } : show.glow ? look.lit : show.solid < 1 ? look.clear : look.effort;
}
/** The colour of a level, worked out just as the figure does it. */
export function toneAt(look: Look, show: Show, ramp: Ramp, level: number): string {
  const part = (v: string, i: number) => parseInt(v.slice(1 + i * 2, 3 + i * 2), 16), up = (a: number, b: number) => Math.min(1, Math.max(0, (level - a) / (b - a))), x = up(QUIET, MIDDLE), y = up(MIDDLE, HARDEST);
  return `rgb(${[0, 1, 2].map((i) => { const low = part(ramp[0], i) + (part(ramp[1], i) - part(ramp[0], i)) * x; const full = low + (part(ramp[2], i) - low) * y, under = part(look.veil, i); return Math.round(under + (full - under) * (show.solid + (1 - show.solid) * up(QUIET, PUSH) ** 1.6)); }).join(' ')})`;
}
export const BUILDS: Build[] = [
  { id: 'lean', name: 'Lean', shape: { definition: 0.8, mass: -0.35 } },
  { id: 'athletic', name: 'Athletic', shape: { definition: 1, mass: 0.35 } },
  { id: 'strong', name: 'Strong', shape: { definition: 1.15, mass: 1.25 } },
];
