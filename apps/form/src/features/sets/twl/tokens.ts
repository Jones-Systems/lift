// The three looks of the set, the shapes of Apple's surfaces, and Apple's own watch text sizes. Every visual value lives here.
import { tokens as openMat } from '../../../variants/a/tokens';

export type Look = Readonly<{
  id: 'standard' | 'refined' | 'clinical';
  paper: string; ink: string; soft: string; quiet: string; line: string; action: string; onAction: string; card: string;
  /** On the watch, which is always black. */ glow: string; onGlow: string; face: string; faceSoft: string; faceQuiet: string; fill: string; onFill: string;
  title: string; titleHigh: number; text: string; strong: string; bold: string; num: string; corner: number;
}>;
export const STANDARD: Look = {
  id: 'standard', paper: '#fcfbf7', ink: '#193d38', soft: '#4a6761', quiet: '#e4ecee', line: '#cfdcdc', action: '#0b6957', onAction: '#ffffff', card: '#ffffff',
  glow: '#a8d3c6', onGlow: '#0a2f28', face: '#fcfbf7', faceSoft: '#b9c8c4', faceQuiet: '#24312e', fill: '#0b6957', onFill: '#ffffff',
  title: 'Bricolage700', titleHigh: 1.12, text: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700', num: 'Bricolage700', corner: 24,
};
export const REFINED: Look = {
  id: 'refined', paper: '#f7f3ec', ink: '#26352f', soft: '#58665f', quiet: '#ebe5d9', line: '#d9d1c3', action: '#2c4d43', onAction: '#fbf8f1', card: '#fdfbf6',
  glow: '#d5cfb9', onGlow: '#1f2f29', face: '#f8f4ea', faceSoft: '#c4beae', faceQuiet: '#2b2f2a', fill: '#3a5e52', onFill: '#fbf8f1',
  title: 'TwlNewsreader500', titleHigh: 1.18, text: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700', num: 'TwlNewsreader500', corner: 20,
};
export const CLINICAL: Look = {
  id: 'clinical', paper: '#f4f8fb', ink: '#1b3040', soft: '#4e6678', quiet: '#dfe9f1', line: '#c8d6e1', action: '#1f659c', onAction: '#ffffff', card: '#ffffff',
  glow: '#a9c9e2', onGlow: '#0d2638', face: '#f4f8fb', faceSoft: '#b1c3d1', faceQuiet: '#1f2c36', fill: '#1f659c', onFill: '#ffffff',
  title: 'SchibstedGrotesk_700Bold', titleHigh: 1.14, text: 'SchibstedGrotesk_400Regular', strong: 'SchibstedGrotesk_600SemiBold', bold: 'SchibstedGrotesk_700Bold', num: 'SchibstedGrotesk_600SemiBold', corner: 20,
};

/** The ground round a version's surfaces, and its lock and home screens: plain, light and quiet in all ten. */
export type Ground = Readonly<{ wrist: string; lock: string; home: string; band: string }>;
export const GROUNDS: Readonly<Record<number, Ground>> = {
  1: { wrist: '#e4ecee', lock: '#e4ecee', home: '#e4ecee', band: '#a9bab9' },
  2: { wrist: '#eef1ec', lock: '#e3ebe6', home: '#eef1ec', band: '#b9c4bd' },
  3: { wrist: '#dfeae5', lock: '#edf1ee', home: '#edf1ee', band: '#9fb5ac' },
  4: { wrist: '#f3f1ea', lock: '#f3f1ea', home: '#f3f1ea', band: '#b7bdb3' },
  5: { wrist: '#f1ebe0', lock: '#efe8dc', home: '#f1ebe0', band: '#c2b8a4' },
  6: { wrist: '#e9e6dc', lock: '#eeeae1', home: '#eeeae1', band: '#b1ae9d' },
  7: { wrist: '#f4efe6', lock: '#ece6da', home: '#ece6da', band: '#bcb5a6' },
  8: { wrist: '#dfe9f1', lock: '#dfe9f1', home: '#dfe9f1', band: '#9fb3c3' },
  9: { wrist: '#edf3f7', lock: '#e4ecf2', home: '#e4ecf2', band: '#b0c0cc' },
  10: { wrist: '#e6eef4', lock: '#e6eef4', home: '#e6eef4', band: '#a7b9c7' },
};
export const metal = { case: '#23262a', caseEdge: '#4a4f55', crown: '#5a6067', crownEdge: '#2c3035', groove: '#33383d', black: '#000000', ring: '#ffffff' } as const;
/** A Live Activity on the light lock screen, the island (always black: Apple draws it), and quiet stand-ins for other apps. */
export const activity = { card: '#fffffff2', island: '#000000', shade: '#1b3a3a1a', icon: '#ffffff8c', wash: '#1d3b3812', pick: '#ffffffe6', scrim: '#1c2b2c33' } as const;

/** Form's own spacing and divider, and how far things step back: a control under a finger, and the whole watch when the wrist drops. */
export const space = openMat.space, stroke = openMat.stroke;
export const state = { pressed: 0.7, lowered: 0.6 } as const;

/** Apple's watchOS text sizes for 44 to 49 mm (xLarge), then at the AX2 accessibility size. Human Interface Guidelines, Typography. */
export const WATCH_TEXT = {
  hero: [[64, 64], [70, 70]], large: [[40, 42.5], [45, 47.5]], title1: [[38, 40.5], [43, 46]], title2: [[30, 32.5], [35, 37.5]], title3: [[20, 22.5], [25, 27.5]],
  body: [[17, 19.5], [22, 24.5]], cap1: [[16, 18.5], [19, 21.5]], cap2: [[15, 17.5], [18, 20.5]], foot1: [[14, 16.5], [17, 19.5]],
} as const;
export type WatchSize = keyof typeof WATCH_TEXT;
/** Text on the phone, in points. Nothing meant to be read is under 16. */
export const PHONE_TEXT = { board: [75, 75], giant: [84, 84], hero: [56, 58], big: [40, 44], title: [30, 35], head: [23, 28], lead: [19, 26], body: [17, 24], small: [16, 21], clock: [92, 92] } as const;
export type PhoneSize = keyof typeof PHONE_TEXT;
export const PHONE_LARGER = { app: 1.32, tight: 1.12 } as const;

/** Sizes in points from Apple's tables. The 46 mm watch; a Live Activity 11 points in from each side and 84 to 160 tall. */
export const S = {
  watch: { w: 208, h: 248, r: 52, rim: 13, caseR: 64, crownW: 11, crownH: 42, crownTop: 62, band: 172, card: [194, 80.5] },
  phone: { w: 402, h: 874 }, activity: { side: 11, least: 84, most: 160, pad: 14, r: 28 },
  island: { w: 126, h: 37, top: 11, part: 58, openR: 42 }, small: [162, 148], medium: [346, 321], target: 44, narrow: 390,
} as const;
