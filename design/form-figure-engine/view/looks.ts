// The looks and the builds. Every one shows the same named muscles on the same body, with one colour for the muscles
// that do the work and another for the muscles that help. They only read the pose, so they cannot change a movement.
import type { Shape } from './surface';
export type Look = {
  id: string; name: string; line: string;
  bg: [string, string]; ink: string; dim: string; primary: string; secondary: string; dark?: boolean;
  /** Colour and strength of the shadow on the floor, and the light that falls round it. A dark floor needs the light, or no shadow can show. */
  shadow: string; shade: number; pool: string;
  body: string; shorts: string; hair: string; /** Strength of the line between resting muscles, 0 to 1. Worked muscles get more. */ seam: number; /** 0 is soft studio light, 1 is hard. */ contrast: number; shine: number;
  prop: { color: string; flat: number };
};
export type Build = { id: string; name: string; shape: Shape };

export const LOOKS: Look[] = [
  { id: 'chart', name: 'Muscle chart', line: 'The gym-poster figure, in soft light', bg: ['#eef6fb', '#d3e5f0'], ink: '#1d2a33', dim: '#566874', primary: '#f0622d', secondary: '#4a97dc',
    shadow: '#2b4252', shade: 0.34, pool: '#000000', body: '#ccd1d5', shorts: '#32373e', hair: '#565b62', seam: 0.2, contrast: 0.6, shine: 0.12, prop: { color: '#6b7780', flat: 0.1 } },
  { id: 'evening', name: 'Evening', line: 'The muscle chart for dark mode', bg: ['#1a212a', '#1d252f'], ink: '#eef3f7', dim: '#93a1ae', primary: '#ff7a45', secondary: '#5cb3ff', dark: true,
    shadow: '#05080b', shade: 0.72, pool: '#27323d', body: '#8f9ba7', shorts: '#2c343e', hair: '#3a444f', seam: 0.22, contrast: 0.55, shine: 0.14, prop: { color: '#5d6a77', flat: 0.1 } },
];
export const BUILDS: Build[] = [
  { id: 'lean', name: 'Lean', shape: { definition: 0.68, mass: -0.5 } },
  { id: 'athletic', name: 'Athletic', shape: { definition: 1, mass: 0.8 } },
  { id: 'strong', name: 'Strong', shape: { definition: 1.2, mass: 1.9 } },
];
