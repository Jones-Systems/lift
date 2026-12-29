// The clinical look: cool white, steel blue neutrals, blue-grey ink and the app's own green as the one accent. Type, spacing
// and button sizes come from the app (features/shared/tokens). The three design versions change these values, never the layout code.
import { createContext, useContext } from 'react';
import type { TextStyle, ViewStyle } from 'react-native';

export const figureCloth = {
  main: ['#a9c3d6', '#4f86ab', '#235c86'], help: ['#c9d9e4', '#8fb1c8', '#5f8dac'], halo: ['#4f86ab', '#8fb1c8'],
  skin: '#c99074', blush: '#c07f66', hair: '#3a2d2c', face: '#2b2326',
  top: '#8ba3b3', trim: '#dfe8ee', shorts: '#3d5566', sock: '#e8eef2', shoe: '#61778a', sole: '#eef3f6',
  shadeTint: '#93a5b3', shadow: '#23394a', shade: 0.22, steel: '#d9e1e7', plate: '#465d6e', plateInner: '#a9bac7', bench: '#5a7183',
} as const;

export type Look = {
  id: 'clinical' | 'field' | 'type' | 'layer';
  page: string; panel: string; tile: string; tileOn: string; line: string; mid: string; strong: string;
  ink: string; soft: string; accent: string; onAccent: string; accentSoft: string; scrim: string; sheet: string;
  /** Large numbers and headings. */ number: TextStyle; title: TextStyle; radius: number; card: ViewStyle; stage: string;
  /** Milliseconds for a value to arrive. */ pace: number;
  /** Other clothes for the person, where the screen's colour asks for them. */ cloth?: Partial<Record<'top' | 'trim' | 'shorts' | 'shoe' | 'shadow' | 'shadeTint', string>>;
  /** No panels: everything lies on the one colour. */ bare?: boolean;
};
const web = (v: Record<string, unknown>) => v as ViewStyle;
export const clinical: Look = {
  id: 'clinical', page: '#f3f7fa', panel: '#ffffff', tile: '#e5edf3', tileOn: '#cbdae6', line: '#d8e3eb', mid: '#8aa7bc', strong: '#466b87',
  ink: '#1a3040', soft: '#4a6275', accent: '#0f7a63', onAccent: '#ffffff', accentSoft: '#dceee9', scrim: '#1a304059', sheet: '#ffffff',
  number: { fontFamily: 'AtkinsonNext700', fontVariant: ['tabular-nums'], letterSpacing: -0.6 }, title: { fontFamily: 'Bricolage700', letterSpacing: -0.3 }, radius: 24, card: {}, stage: '#e5edf3', pace: 260,
};
/** One calm steel tone fills the screen; everything on it is white or ink. */
export const field: Look = {
  ...clinical, id: 'field', page: '#a9c3d4', panel: '#ffffff', tile: '#c9dae6', tileOn: '#8fafc4', line: '#8fafc4', mid: '#557b95', strong: '#1f4660', ink: '#0f2636', soft: '#24404f', accentSoft: '#d7ebe5', stage: '#a9c3d4', radius: 32, sheet: '#eaf1f6', pace: 420, bare: true,
  cloth: { top: '#f2f6f9', trim: '#d3dfe8', shorts: '#dde7ee', shoe: '#f2f6f9', shadow: '#1f4660', shadeTint: '#8ca6b8' },
};
/** White paper and lettering: numbers in a narrow face carry the page, almost no surfaces. */
export const lettering: Look = {
  ...clinical, id: 'type', page: '#ffffff', panel: '#ffffff', tile: '#f0f5f8', tileOn: '#d9e5ed', line: '#e2eaf0', stage: '#ffffff', number: { fontFamily: 'BarlowSemiCondensed600', fontVariant: ['tabular-nums'], letterSpacing: -0.5 },
  title: { fontFamily: 'BarlowSemiCondensed600', letterSpacing: -0.2 }, radius: 16, pace: 180,
};
/** Light through layers: frosted sheets with soft depth over a cool gradient. */
export const layer: Look = {
  ...clinical, id: 'layer', page: '#d9e5ee', panel: '#ffffffb3', tile: '#ffffff8c', tileOn: '#ffffff', line: '#ffffff', stage: '#d9e5ee', radius: 28, sheet: '#f4f8fbf2',
  card: web({ backdropFilter: 'blur(16px)', boxShadow: '0 12px 36px #2f566f2e, inset 0 1px 0 #ffffff' }), pace: 340,
};
export const LookContext = createContext<Look>(clinical);
export const useLook = () => useContext(LookContext);
