import type { TextStyle } from 'react-native';

/**
 * The one setting for lettering. A version points at a lettering by name, and a
 * person can choose the other one in Settings. Nothing else names a typeface.
 */
export type LetteringName = 'formal' | 'casual';
export type Lettering = {
  /** Headings and large numbers. */
  display: string; displayStrong: string; displayItalic: string;
  text: string; textMedium: string; textStrong: string;
  /** Optical correction: a small-bodied serif is set larger to look the same size. */
  displayScale: number; displayLeading: number; displayTracking: number;
  numerals: TextStyle['fontVariant'];
};

export const lettering: Record<LetteringName, Lettering> = {
  formal: {
    display: 'EBGaramond500', displayStrong: 'EBGaramond600', displayItalic: 'EBGaramond500Italic',
    text: 'Commissioner400', textMedium: 'Commissioner500', textStrong: 'Commissioner600',
    displayScale: 1, displayLeading: 1.08, displayTracking: -0.2, numerals: ['lining-nums', 'proportional-nums'],
  },
  casual: {
    display: 'H8Bricolage700', displayStrong: 'H8Bricolage700', displayItalic: 'H8Atkinson600',
    text: 'H8Atkinson400', textMedium: 'H8Atkinson600', textStrong: 'H8Atkinson700',
    displayScale: 0.86, displayLeading: 1.12, displayTracking: -0.4, numerals: ['lining-nums'],
  },
};

/** Sizes before the person's own text-size setting. `leading` multiplies the size. */
export type Role = 'hero' | 'title' | 'heading' | 'subheading' | 'lead' | 'body' | 'label' | 'note' | 'figure' | 'figureLarge';
export type RoleSpec = { size: number; leading: number; face: 'display' | 'displayStrong' | 'displayItalic' | 'text' | 'textMedium' | 'textStrong' };
export const roles: Record<LetteringName, Record<Role, RoleSpec>> = {
  formal: {
    hero: { size: 46, leading: 1, face: 'display' },
    title: { size: 37, leading: 1.05, face: 'display' },
    heading: { size: 28, leading: 1.14, face: 'display' },
    subheading: { size: 23, leading: 1.2, face: 'displayStrong' },
    lead: { size: 21.5, leading: 1.32, face: 'displayItalic' },
    body: { size: 17.5, leading: 1.5, face: 'text' },
    label: { size: 17.5, leading: 1.3, face: 'textStrong' },
    note: { size: 15.5, leading: 1.42, face: 'textMedium' },
    figure: { size: 34, leading: 1.1, face: 'display' },
    figureLarge: { size: 64, leading: 1, face: 'display' },
  },
  casual: {
    hero: { size: 38, leading: 1.04, face: 'display' },
    title: { size: 31, leading: 1.08, face: 'display' },
    heading: { size: 24, leading: 1.16, face: 'display' },
    subheading: { size: 19, leading: 1.25, face: 'textStrong' },
    lead: { size: 18, leading: 1.35, face: 'textMedium' },
    body: { size: 17, leading: 1.42, face: 'text' },
    label: { size: 17, leading: 1.3, face: 'textStrong' },
    note: { size: 15.5, leading: 1.35, face: 'textMedium' },
    figure: { size: 29, leading: 1.1, face: 'display' },
    figureLarge: { size: 54, leading: 1, face: 'display' },
  },
};
export type TextSize = 'standard' | 'large' | 'largest';
export const textScale: Record<TextSize, number> = { standard: 1, large: 1.14, largest: 1.3 };
