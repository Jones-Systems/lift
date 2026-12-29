import type { Family } from './contract';

/** What the person wears, and the panel they stand on. The same for every body area: colour never codes a muscle here. */
export type Paper = { sheet: string; pale: string; deep: string; shirt: number; trim: number };
/** People are shown on the deep ground, like a gallery. Words are read on the light one, like a page. */
export type Tone = 'light' | 'deep';
export type Skin = {
  name: 'paper' | 'harbor'; tone: Tone;
  /** The ground, and the slightly lighter tone it starts from at the top of a screen. */
  page: string; wash: string;
  /** A panel lying on the ground. */
  surface: string;
  ink: string; soft: string; action: string; press: string; onAction: string;
  /** Quiet fill for fields and unselected controls. */
  quiet: string; line: string; /** A control that is off. Dark enough to find. */ idle: string; veil: string; alert: string;
  /** Working muscles, and the one mark of colour a screen may carry. */ heat: string; shade: string;
  /** Warm light, for what is chosen or current, with ink on top. */
  sun: string; sunPale: string;
  /** Chart bars: the chosen one, the others, and the same two for short sessions. */
  bar: string; barQuiet: string; brief: string; briefQuiet: string;
  display: string; displaySpace: number; /** For reading at length. */ read: string;
  book: string; strong: string; bold: string;
  papers: Record<Family, Paper>;
};

const same = (paper: Paper): Record<Family, Paper> => ({ legs: paper, hips: paper, chest: paper, back: paper, arms: paper, middle: paper });
const ours = { display: 'Literata500', displaySpace: -0.3, read: 'Literata400', book: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700' };
const clothes = { shirt: 0xd9d2c5, trim: 0x8a9299 };

const light: Skin = {
  name: 'paper', tone: 'light',
  page: '#F6F7F3', wash: '#DCE8E6', surface: '#FFFFFF',
  ink: '#14343A', soft: '#48636A', action: '#17505A', press: '#103D45', onAction: '#FFFFFF',
  quiet: '#E5ECE9', line: '#CFDCD9', idle: '#76908F', veil: '#0D2A2F8C', alert: '#9B3A24', heat: '#C4683A', shade: '#14343A14',
  sun: '#F0C9A4', sunPale: '#F8EADB', bar: '#0B7F92', barQuiet: '#A9CBCF', brief: '#C4683A', briefQuiet: '#E6C4AF', ...ours,
  papers: same({ sheet: '#E1EAE7', pale: '#EDF2EF', deep: '#14343A', ...clothes }),
};
const deep: Skin = {
  name: 'paper', tone: 'deep',
  page: '#12343A', wash: '#24595F', surface: '#1D484E',
  ink: '#F7F3EA', soft: '#BDD0CF', action: '#F4E2CC', press: '#E7CFB1', onAction: '#14343A',
  quiet: '#285358', line: '#3A666A', idle: '#87A5A5', veil: '#07191CA6', alert: '#F5B39B', heat: '#E58A56', shade: '#07191C33',
  sun: '#F0C9A4', sunPale: '#33595A', bar: '#7FC4CD', barQuiet: '#3F767C', brief: '#E58A56', briefQuiet: '#8A6A55', ...ours,
  papers: same({ sheet: '#2A5A60', pale: '#1D484E', deep: '#F7F3EA', ...clothes }),
};
export const skins = { paper: { light, deep }, harbor: harborSkins() };
export type Look = keyof typeof skins;

/** The same design in Harbor's lettering and greens, to show that it drops in and survives a change of typeface. */
function harborSkins(): Record<Tone, Skin> {
  const theirs = { name: 'harbor' as const, display: 'Georgia', displaySpace: -0.7, read: 'Georgia',
    book: 'SchibstedGrotesk_400Regular', strong: 'SchibstedGrotesk_600SemiBold', bold: 'SchibstedGrotesk_700Bold' };
  return {
    light: { ...light, ...theirs, page: '#FBFAF4', wash: '#E3EDE4', ink: '#123D35', soft: '#49665E', action: '#075A47', press: '#054335', quiet: '#E8EFE9', line: '#D3DFD8', bar: '#1B7F63', barQuiet: '#A9CDBD' },
    deep: { ...deep, ...theirs, page: '#0E3B31', wash: '#1C5E4D', surface: '#194D41', quiet: '#22594B', line: '#356B5D', onAction: '#123D35', bar: '#7FCDB0', barQuiet: '#3B7A66',
      papers: same({ sheet: '#256052', pale: '#194D41', deep: '#F7F3EA', ...clothes }) },
  };
}

/** Sizes before the reader's own text setting. Body text never drops under 17. */
export const type = {
  display: { size: 32, line: 38 },
  title: { size: 25, line: 31 },
  heading: { size: 20, line: 26 },
  body: { size: 17, line: 25 },
  label: { size: 17, line: 22 },
  small: { size: 15, line: 20 },
} as const;
export const textScale = [1, 1.14, 1.3] as const;
/** Corners: soft, and larger on larger things. */
export const round = { control: 18, tile: 22, sheet: 28 } as const;
export const space = { edge: 20, gap: 12, tight: 6, wide: 28, target: 48, bar: 66, coach: 52 } as const;
