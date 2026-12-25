// The looks and the builds. Every one shows the same named muscles on the same body, with one colour for the muscles
// that do the work and another for the muscles that help. They only read the pose, so they cannot change a movement.
import type { Shape } from './surface';
type Ramp = [string, string, string];
export type Look = {
  id: string; name: string; line: string;
  bg: [string, string]; ink: string; dim: string; primary: string; secondary: string; dark?: boolean;
  /** The colour of a main and a helping muscle: barely working, working, working hardest. Lightness always moves one way, so the order survives without colour. */
  main: Ramp; help: Ramp; /** The light that spills from a muscle working its hardest. On a light page it has to be a colour, since white cannot shine. */ halo: [string, string];
  /** The line round a muscle at its peak. Dark in both looks, since a light line on orange or blue is too faint; a thin light edge inside it keeps it visible over the shorts. */ ring: string;
  /** Colour and strength of the shadow on the floor, and the light that falls round it. A dark floor needs the light, or no shadow can show. */
  shadow: string; shade: number; pool: string;
  body: string; shorts: string; /** Strength of the line between resting muscles, 0 to 1. Worked muscles get more. */ seam: number; /** 0 is soft studio light, 1 is hard. */ contrast: number; shine: number;
  prop: { color: string; flat: number };
};
export type Build = { id: string; name: string; shape: Shape };

export const LOOKS: Look[] = [
  { id: 'chart', name: 'Muscle chart', line: 'The gym-poster figure, in soft light', bg: ['#eef6fb', '#d3e5f0'], ink: '#1d2a33', dim: '#566874', primary: '#f0622d', secondary: '#4a97dc', main: ['#f2b599', '#ec5d2a', '#991a0a'], help: ['#a8cfe9', '#3d8bd4', '#13488f'], halo: ['#ff5a1f', '#2f8dff'], ring: '#1d2a33',
    shadow: '#2b4252', shade: 0.34, pool: '#000000', body: '#ccd1d5', shorts: '#4a5159', seam: 0.1, contrast: 0.6, shine: 0.12, prop: { color: '#6b7780', flat: 0.1 } },
  { id: 'evening', name: 'Evening', line: 'The muscle chart for dark mode', bg: ['#1a212a', '#1d252f'], ink: '#eef3f7', dim: '#93a1ae', primary: '#ff7a45', secondary: '#5cb3ff', dark: true, main: ['#8c4330', '#d94e22', '#ff7b3b'], help: ['#2f4d6b', '#3b88d1', '#74c7ff'], halo: ['#ff8a3c', '#4fb0ff'], ring: '#0b1016',
    shadow: '#05080b', shade: 0.72, pool: '#27323d', body: '#8f9ba7', shorts: '#38424d', seam: 0.12, contrast: 0.55, shine: 0.14, prop: { color: '#5d6a77', flat: 0.1 } },
];
export const BUILDS: Build[] = [
  { id: 'lean', name: 'Lean', shape: { definition: 0.8, mass: -0.35 } },
  { id: 'athletic', name: 'Athletic', shape: { definition: 1, mass: 0.35 } },
  { id: 'strong', name: 'Strong', shape: { definition: 1.15, mass: 1.25 } },
];
