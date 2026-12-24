// The looks. Every one shows the same named muscles on the same body, with one colour for the muscles that do the work
// and another for the muscles that help. A look only reads the pose, so it cannot change how a movement goes.
import type { Shape } from './surface';
export type Look = {
  id: string; name: string; line: string;
  bg: [string, string]; ink: string; dim: string; primary: string; secondary: string; dark?: boolean;
  shape: Shape; /** How far a working muscle swells at full effort, in metres. */ flex: number; /** Width of a drawn outline in pixels. */ outline?: number;
  body: string; shorts: string; hair: string; /** Strength of the line between muscles, 0 to 1. */ seam: number; /** 0 is soft studio light, 1 is hard. */ contrast: number; shine: number; /** Steps of flat shade, for a drawn look. */ steps?: number;
  prop: { color: string; flat: number };
};

export const LOOKS: Look[] = [
  { id: 'chart', name: 'Muscle chart', line: 'The classic gym-poster figure, in softer light', bg: ['#eef6fb', '#d3e5f0'], ink: '#1d2a33', dim: '#566874', primary: '#f0622d', secondary: '#4a97dc',
    shape: { definition: 1 }, flex: 0.002, body: '#ccd1d5', shorts: '#32373e', hair: '#565b62', seam: 0.25, contrast: 0.6, shine: 0.14, prop: { color: '#6b7780', flat: 0.1 } },
  { id: 'warm', name: 'Warm studio', line: 'Calm clay tones and gentler muscle lines', bg: ['#fbf5ec', '#efe3d3'], ink: '#33291f', dim: '#7b6d5d', primary: '#e8553a', secondary: '#3d8f9c',
    shape: { definition: 0.75 }, flex: 0.002, body: '#e2d5c4', shorts: '#8c7a68', hair: '#b09c86', seam: 0.22, contrast: 0.4, shine: 0.04, prop: { color: '#a89883', flat: 0.2 } },
  { id: 'natural', name: 'Everyday athlete', line: 'Natural skin and hair, so it reads as a person first', bg: ['#f3f5ee', '#dde4d3'], ink: '#23291f', dim: '#66705d', primary: '#e2472f', secondary: '#2f86c9',
    shape: { definition: 0.85 }, flex: 0.002, body: '#cfa184', shorts: '#3f5a55', hair: '#33241d', seam: 0.2, contrast: 0.45, shine: 0.08, prop: { color: '#5d665c', flat: 0.15 } },
  { id: 'textbook', name: 'Textbook', line: 'Drawn lines and flat shades, like a printed guide', bg: ['#ffffff', '#f3f4f6'], ink: '#2a3038', dim: '#69717c', primary: '#f2633a', secondary: '#58a6e8',
    shape: { definition: 1.05 }, flex: 0.002, outline: 1.3, body: '#e9ecef', shorts: '#4b5563', hair: '#6b7480', seam: 0.8, contrast: 0.35, shine: 0, steps: 3, prop: { color: '#8a939e', flat: 0.6 } },
  { id: 'evening', name: 'Evening', line: 'The muscle chart for dark mode', bg: ['#1c232c', '#10151b'], ink: '#eef3f7', dim: '#93a1ae', primary: '#ff7a45', secondary: '#5cb3ff', dark: true,
    shape: { definition: 1 }, flex: 0.002, body: '#8794a1', shorts: '#2a323c', hair: '#3a444f', seam: 0.25, contrast: 0.55, shine: 0.16, prop: { color: '#55626f', flat: 0.1 } },
];
