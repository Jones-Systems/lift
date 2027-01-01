// The look of the consultation in one place. Two sides of a table: the person's side is light, the trainer's side is
// a light sage. LETTERING swaps the whole flow between the formal serif and Form's house face without other edits.
import { createContext, useContext } from 'react';
import { useWindowDimensions } from 'react-native';
import { useReduceMotion } from '../shared/motionProvider';
import { usePreviewTextScale } from '../shared/previewEnvironment';

export const LETTERING: 'formal' | 'house' = 'formal';

const FACES = {
  formal: { voice: 'SourceSerif4_400Regular', voiceStrong: 'SourceSerif4_600SemiBold', aside: 'SourceSerif4_400Regular_Italic' },
  house: { voice: 'Bricolage700', voiceStrong: 'Bricolage700', aside: 'AtkinsonNext400' },
} as const;
export const face = { ...FACES[LETTERING], text: 'AtkinsonNext400', medium: 'AtkinsonNext600', bold: 'AtkinsonNext700' } as const;

export const fontFiles = {
  SourceSerif4_400Regular: require('./fonts/SourceSerif4_400Regular.ttf'),
  SourceSerif4_600SemiBold: require('./fonts/SourceSerif4_600SemiBold.ttf'),
  SourceSerif4_400Regular_Italic: require('./fonts/SourceSerif4_400Regular_Italic.ttf'),
};

const STANDARD = {
  wall: '#f8f5ec', wallEdge: '#eaf1ea', light: '#fff3d6', paper: '#fcfbf7', raised: '#fffefb',
  ink: '#193d38', soft: '#4a6761', faint: '#d6dfd4', edge: '#a9bcaf', green: '#0b6957', wash: '#dcebe2', onGreen: '#ffffff', mark: '#ffe9b8',
  deep: '#dbe8e0', deepLift: '#cbddd3', onDeep: '#193d38', onDeepSoft: '#3f5d56', glow: '#0b6957', onGlow: '#ffffff', deepLine: '#9db8ab',
  lamp: '#f1f6ee', pool: '#cfe0d6', poolFoot: '#d6e5dc', poolEdge: '#fffdf4',
  warn: '#fdf0dc', warnInk: '#6b3f0c', veil: 'rgba(10,32,28,0.45)',
};
export type Palette = typeof STANDARD;
const EASIER: Palette = {
  ...STANDARD, wall: '#ffffff', wallEdge: '#ffffff', light: '#ffffff', paper: '#ffffff', raised: '#ffffff', ink: '#071f1b', soft: '#24423c', faint: '#7b928b', edge: '#7b928b',
  green: '#075245', wash: '#cfe6da', deep: '#dcebe2', deepLift: '#c3dacd', onDeep: '#071f1b', onDeepSoft: '#24423c', glow: '#075245', deepLine: '#5f7f75',
};

export const gutter = 22;

/** Text roles, before scaling. The voice is the trainer's; everything a person reads to act on is Atkinson. */
const ROLES = {
  display: { family: face.voice, size: 38, line: 43, spacing: -0.6 },
  question: { family: face.voice, size: 30, line: 35, spacing: -0.35 },
  heading: { family: face.voiceStrong, size: 22, line: 28, spacing: -0.1 },
  voice: { family: face.voice, size: 20, line: 29, spacing: 0 },
  note: { family: face.voice, size: 18, line: 25, spacing: 0 },
  aside: { family: face.aside, size: 17, line: 24, spacing: 0 },
  answer: { family: face.medium, size: 19, line: 25, spacing: 0 },
  body: { family: face.text, size: 17, line: 25, spacing: 0 },
  strong: { family: face.medium, size: 17, line: 24, spacing: 0 },
  detail: { family: face.text, size: 16, line: 22, spacing: 0 },
  label: { family: face.medium, size: 15, line: 20, spacing: 0 },
  button: { family: face.medium, size: 18, line: 24, spacing: 0 },
} as const;
export type Role = keyof typeof ROLES;

export type Look = {
  c: Palette; easier: boolean; scale: number; large: boolean; reduce: boolean; width: number; height: number; short: boolean;
  text: (role: Role) => { fontFamily: string; fontSize: number; lineHeight: number; letterSpacing: number };
};

export function useMakeLook(easier: boolean): Look {
  const { width, height, fontScale } = useWindowDimensions();
  const reduce = useReduceMotion();
  const preview = usePreviewTextScale() ?? 1;
  const scale = preview * (easier ? 1.16 : 1);
  const w = Math.min(width, 402);
  const narrow = w < 350 || (w < 390 && scale > 1.6) ? 0.92 : 1;
  return {
    c: easier ? EASIER : STANDARD, easier, scale, reduce, width: w, height, short: height < 700, large: scale * fontScale > 1.3,
    text: (role) => {
      const r = ROLES[role];
      // Display sizes grow less than reading sizes, so large text never pushes a question off the screen.
      const big = r.size >= 28;
      const k = (big ? 1 + (Math.min(scale, 2) - 1) * 0.42 : scale) * (big ? narrow : 1);
      // Easier to see: everything a size step heavier, the serif too, so emphasis stays where it was.
      const bold = !easier || big ? r.family : r.family === face.text ? face.medium : r.family === face.voice ? face.voiceStrong : r.family;
      return { fontFamily: bold, fontSize: Math.round(r.size * k), lineHeight: Math.round(r.line * k), letterSpacing: r.spacing };
    },
  };
}

export const LookContext = createContext<Look | null>(null);
export function useLook(): Look {
  const look = useContext(LookContext);
  if (!look) throw new Error('useLook needs the consultation');
  return look;
}
