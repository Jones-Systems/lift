// Every color, type role and size of the whole app. Change the look here and every screen follows.
// Screens read it through `useLook()` or `makeStyles`, never from constants, so a palette or text size can change live.
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, type TextStyle, type ImageStyle, type ViewStyle } from 'react-native';
import { t, TextScaleOverride } from '../variants/a/theme';

export type Palette = {
  /** Page behind everything, and a raised surface on it. */ page: string; panel: string;
  ink: string; soft: string; line: string;
  /** A control that waits, and one that is chosen. */ quiet: string; quietDown: string; chosen: string; /** A switch that is off. Without one, the soft ink. */ off?: string;
  action: string; actionDown: string; onAction: string;
  /** The one calm full-screen color: Today's top, the workout, the finish. */ stage: string; stageDeep: string;
  care: string; careSoft: string; stop: string; stopSoft: string; scrim: string;
};
export type PaletteId = 'day' | 'clear' | 'evening';
export const palettes: Record<PaletteId, Palette> = {
  day: {
    page: '#fcfbf7', panel: '#ffffff', ink: '#193d38', soft: '#4a665f', line: '#e3e7e1',
    quiet: '#edf1ee', quietDown: '#dee6e1', chosen: '#dcebe5',
    action: '#0b6957', actionDown: '#08594a', onAction: '#ffffff',
    stage: '#dfe9e6', stageDeep: '#c9d9d4',
    care: '#7a4a12', careSoft: '#f7eddd', stop: '#9d2f31', stopSoft: '#f8e7e4', scrim: '#193d3859',
  },
  clear: {
    page: '#ffffff', panel: '#ffffff', ink: '#08211d', soft: '#2a453f', line: '#4f6862',
    quiet: '#e6ecea', quietDown: '#d3ddd9', chosen: '#c9e0d8',
    action: '#064f41', actionDown: '#033c31', onAction: '#ffffff',
    stage: '#e6efec', stageDeep: '#b9cdc6',
    care: '#5f3606', careSoft: '#fbeed6', stop: '#861d20', stopSoft: '#fbe3df', scrim: '#08211d80',
  },
  // Warm and light, with less glare. Never a dark one.
  evening: {
    page: '#f8ecd4', panel: '#fff8e9', ink: '#2f3626', soft: '#484632', line: '#dcc9a4',
    quiet: '#efe3c4', quietDown: '#e4d5ae', chosen: '#e6e9cc',
    action: '#3f6a4b', actionDown: '#33573d', onAction: '#ffffff',
    stage: '#ece5c6', stageDeep: '#d9cfa4',
    care: '#654008', careSoft: '#ffe3b0', stop: '#8a2729', stopSoft: '#f9ddd0', scrim: '#2f362673',
  },
};

export const space = t.space;
export const size = {
  gutter: 20, target: 48, button: 56, buttonSmall: 44, radius: 28, card: 22, chip: 22, small: 14, icon: 22, iconSmall: 18,
  tabs: 58, coach: 56, strip: 56, thumb: 60, step: 48, line: 1, mini: 116, sheetTop: 44,
} as const;
export const motion = { quick: 180, move: 420, settle: 260 } as const;
/** From this text size up, things that sit side by side go under each other. */
export const ROOMY = 1.4;
/** About how wide some words come out, so a row can turn into a list before anything is cut short. */
export const wordsWide = (words: string, scale: number, letter = 8.2) => words.length * letter * scale;

export type TextSize = 'standard' | 'medium' | 'large' | 'largest';
export const textScale: Record<TextSize, number> = { standard: 1, medium: 1.12, large: 1.35, largest: 1.94 };

export type Look = { c: Palette; palette: PaletteId; scale: number; roomy: boolean; /** A small phone: little height, little width. */ short: boolean; narrow: boolean; width: number; /** Less motion asked for. */ calm: boolean };
const LookContext = createContext<Look>({ c: palettes.day, palette: 'day', scale: 1, roomy: false, short: false, narrow: false, width: t.layout.viewport.width, calm: false });
export const useLook = () => useContext(LookContext);

export function LookProvider({ palette, scale, calm, children }: { palette: PaletteId; scale: number; calm: boolean; children: ReactNode }) {
  const { width, height } = useWindowDimensions(), short = height < 700, narrow = width < 360;
  const look = useMemo<Look>(() => ({ c: palettes[palette], palette, scale, roomy: scale >= ROOMY, short, narrow, width, calm }), [palette, scale, short, narrow, width, calm]);
  return <LookContext.Provider value={look}><TextScaleOverride fontScale={scale === 1 ? null : scale}>{children}</TextScaleOverride></LookContext.Provider>;
}

type Styles<T> = { [K in keyof T]: ViewStyle | TextStyle | ImageStyle };
/** Styles that follow the palette and text size: `const useStyles = makeStyles(({ c }) => ({ … }))`. */
export function makeStyles<T extends Styles<T>>(make: (look: Look) => T): () => T {
  const made = new Map<string, T>();
  return () => {
    const look = useLook(), key = `${look.palette}|${look.scale}|${look.calm}|${look.short}|${look.width}`;
    let styles = made.get(key);
    if (!styles) { styles = StyleSheet.create(make(look) as never) as T; made.set(key, styles); }
    return styles;
  };
}
