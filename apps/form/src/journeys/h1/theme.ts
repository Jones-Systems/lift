// Same room, two lights. Every token exists in both lights, under the same name, so a screen is written once.
// Friendly is morning sun on paper. Clinical is cool daylight on brushed steel and white, with a night version.
// `signal` is the one accent of the clinical light. It only ever marks what is working right now.
import { createContext, useContext } from 'react';
import { Platform, type TextStyle, type ViewStyle } from 'react-native';

export type Experience = 'friendly' | 'clinical';
export type Skin = 'person' | 'muscle';
export type Detail = 'basic' | 'advanced';

export type Light = {
  id: Experience; night: boolean;
  /** The light falling on the whole page. */ page: string; pageFlat: string;
  /** Raised surface, second surface, and a pressed-in one. */ plate: string; tint: string; well: string;
  /** A surface that carries today's most important thing. */ stage: string;
  ink: string; soft: string; action: string; onAction: string; actionSoft: string; onActionSoft: string;
  signal: string; signalSoft: string; onSignal: string;
  /** Chart marks: the one in focus, the rest, and the empty track. */ mark: string; markSoft: string; track: string; /** A second kind of thing in the same chart. */ second: string;
  edge: string; shadow: string; scrim: string;
  round: { plate: number; inner: number; button: number };
  font: { head: string; text: string; strong: string; bold: string; number: string };
};

const friendly: Light = {
  id: 'friendly', night: false,
  page: 'linear-gradient(172deg, #fff6e0 0%, #fcfbf7 38%, #f1f7f5 100%)', pageFlat: '#fcfbf7',
  plate: '#ffffff', tint: '#ddf3f5', well: '#f3f0e6', stage: 'linear-gradient(155deg, #fff3d6 0%, #ffe7b3 100%)',
  ink: '#193d38', soft: '#4c6660', action: '#0b6957', onAction: '#ffffff', actionSoft: '#ddf3f5', onActionSoft: '#0b5749',
  signal: '#0b6957', signalSoft: '#d6eee6', onSignal: '#ffffff',
  mark: '#0b6957', markSoft: '#4f9c96', track: '#ece8db', second: '#b0741a',
  edge: 'rgba(25,61,56,0.10)', shadow: '0 10px 30px rgba(120,92,28,0.10)', scrim: 'rgba(43,38,20,0.42)',
  round: { plate: 30, inner: 22, button: 999 },
  font: { head: 'Bricolage700', text: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700', number: 'Bricolage700' },
};

const steelFont = { head: 'SchibstedGrotesk_700Bold', text: 'SchibstedGrotesk_400Regular', strong: 'SchibstedGrotesk_600SemiBold', bold: 'SchibstedGrotesk_700Bold', number: 'SchibstedGrotesk_600SemiBold' };
const clinical: Light = {
  id: 'clinical', night: false,
  page: 'linear-gradient(168deg, #f6fafc 0%, #e6eef4 46%, #d8e3eb 100%)', pageFlat: '#e9f0f5',
  plate: '#ffffff', tint: '#edf3f8', well: '#dce6ee', stage: 'linear-gradient(160deg, #fbfdfe 0%, #dfe9f1 58%, #cddae5 100%)',
  ink: '#16293a', soft: '#475d6e', action: '#1f4b68', onAction: '#ffffff', actionSoft: '#d6e3ec', onActionSoft: '#1b425c',
  signal: '#a5301a', signalSoft: '#f7e4df', onSignal: '#ffffff',
  mark: '#2f6688', markSoft: '#6d94ae', track: '#d3dfe8', second: '#475d6e',
  edge: 'rgba(31,75,104,0.13)', shadow: '0 1px 0 #ffffff inset, 0 8px 24px rgba(35,66,92,0.10)', scrim: 'rgba(16,32,46,0.46)',
  round: { plate: 24, inner: 16, button: 18 }, font: steelFont,
};
const night: Light = {
  ...clinical, night: true,
  page: 'linear-gradient(168deg, #1a2733 0%, #131d27 55%, #0f1820 100%)', pageFlat: '#141f29',
  plate: '#1f2d3a', tint: '#263747', well: '#17232e', stage: 'linear-gradient(160deg, #2a3b4b 0%, #1d2a36 60%, #18242f 100%)',
  ink: '#ecf3f8', soft: '#a9bccb', action: '#a5cde6', onAction: '#0f2231', actionSoft: '#2d4357', onActionSoft: '#cfe5f3',
  signal: '#ff9078', signalSoft: '#47302f', onSignal: '#2a0f09',
  mark: '#86b9d8', markSoft: '#5e88a5', track: '#2c3e4e', second: '#a9bccb',
  edge: 'rgba(165,205,230,0.16)', shadow: '0 1px 0 rgba(255,255,255,0.05) inset, 0 10px 26px rgba(0,0,0,0.28)', scrim: 'rgba(5,10,15,0.62)',
};

export const lightOf = (as: Experience, dark: boolean): Light => as === 'friendly' ? friendly : dark ? night : clinical;
export const LightContext = createContext<Light>(friendly);
export const useLight = () => useContext(LightContext);

/** CSS paint that React Native names differently from the web. */
export const wash = (image: string, flat?: string) => ({ ...(flat ? { backgroundColor: flat } : {}), ...(Platform.OS === 'web' ? { backgroundImage: image } : { experimental_backgroundImage: image.startsWith('radial') ? undefined : image }) }) as ViewStyle;
export const cast = (shadow: string) => ({ boxShadow: shadow }) as ViewStyle;
export const tabular: TextStyle = { fontVariant: ['tabular-nums'] };
