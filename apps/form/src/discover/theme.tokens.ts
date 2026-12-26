import type { Family } from './contract';

/** One body area: its paper colour, a pale sheet for backgrounds, a deep tone for words, and a shirt that stands out on it. */
export type Paper = { sheet: string; pale: string; deep: string; shirt: number; trim: number };
export type Skin = {
  name: 'paper' | 'harbor';
  page: string; ink: string; soft: string; action: string; press: string; onAction: string;
  /** Quiet fill for fields and unselected controls. */
  quiet: string; line: string; /** A control that is off. Dark enough to find. */ idle: string; veil: string; alert: string; heat: string; shade: string;
  /** Bright paper for scraps, badges and accents. */
  sun: string; sunPale: string;
  display: string; displaySpace: number;
  book: string; strong: string; bold: string;
  papers: Record<Family, Paper>;
};

const reading = { book: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700' };

// The colours Open Mat, Harbor, Dawn and Grove share: evergreen ink on warm white, sunrise golds and embers,
// lake blue and moss. Here they are sheets of craft paper.
const paper: Skin = {
  name: 'paper',
  page: '#FEFDF9', ink: '#193D38', soft: '#4C6860', action: '#0B6957', press: '#084F42', onAction: '#FFFFFF',
  quiet: '#EDF4F0', line: '#D5E3DE', idle: '#7C968D', veil: '#193D3866', alert: '#A52E32', heat: '#E8502A', shade: '#193D3822',
  sun: '#F4C766', sunPale: '#FBF0D5',
  display: 'Bricolage700', displaySpace: -0.4, ...reading,
  papers: {
    legs: { sheet: '#F1C878', pale: '#FFF2D0', deep: '#674506', shirt: 0x0f7a65, trim: 0xd9f3e6 },
    hips: { sheet: '#E7A27A', pale: '#FFE9D8', deep: '#7A3513', shirt: 0x235a70, trim: 0xd6eeef },
    chest: { sheet: '#EDBFAF', pale: '#FDEBE4', deep: '#84341F', shirt: 0x0f7a65, trim: 0xd9f3e6 },
    back: { sheet: '#A5CDD1', pale: '#E0F3F4', deep: '#124D59', shirt: 0xeef5f4, trim: 0x0f7a65 },
    arms: { sheet: '#AFC1D6', pale: '#E7EFF7', deep: '#264A6A', shirt: 0xf6b638, trim: 0xfff5da },
    middle: { sheet: '#B2CBA0', pale: '#E8F4E1', deep: '#27582D', shirt: 0x2f4f86, trim: 0xffe3a6 },
  },
};

/** The same design wearing Harbor's more formal lettering and greens, to show it drops in and survives a change of typeface. */
const harbor: Skin = {
  ...paper, name: 'harbor',
  page: '#FFFEFA', ink: '#123D35', soft: '#49665E', action: '#075A47', press: '#054335', quiet: '#EFF5F0', line: '#D9E3DD', idle: '#7C968D',
  veil: '#12332C73', shade: '#12332C24', sun: '#F2B27F', sunPale: '#FBEEDF',
  display: 'Georgia', displaySpace: -0.9,
  book: 'SchibstedGrotesk_400Regular', strong: 'SchibstedGrotesk_600SemiBold', bold: 'SchibstedGrotesk_700Bold',
  papers: {
    legs: { sheet: '#F0C883', pale: '#FDF1DA', deep: '#6A4508', shirt: 0x178473, trim: 0x98eed2 },
    hips: { sheet: '#EDA77A', pale: '#FFEBDA', deep: '#7D3A08', shirt: 0x178473, trim: 0x98eed2 },
    chest: { sheet: '#ECBCAE', pale: '#FCE9E4', deep: '#7E2C1C', shirt: 0x178473, trim: 0x98eed2 },
    back: { sheet: '#A6CDD2', pale: '#E3F2F3', deep: '#134B53', shirt: 0xeef5f4, trim: 0x178473 },
    arms: { sheet: '#B9C8E6', pale: '#EAF0F9', deep: '#2B4270', shirt: 0x178473, trim: 0x98eed2 },
    middle: { sheet: '#A4D3B0', pale: '#E4F3E8', deep: '#1B5033', shirt: 0x2b4270, trim: 0xffe7c9 },
  },
};
export const skins = { paper, harbor };

/** Sizes before the reader's own text setting. Body text never drops under 17. */
export const type = {
  display: { size: 34, line: 37 },
  title: { size: 26, line: 30 },
  heading: { size: 20, line: 25 },
  body: { size: 17, line: 25 },
  label: { size: 17, line: 22 },
  small: { size: 15, line: 20 },
} as const;
export const textScale = [1, 1.14, 1.3] as const;
export const space = { edge: 20, gap: 12, tight: 6, wide: 28, target: 48, bar: 66, coach: 58 } as const;
