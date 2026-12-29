// The one set of colours the body wears here. Cloth, hair and skin only; the page behind it is the design's own tone.
export const LOOK = {
  skin: '#c89a7e', hair: '#a39d93', eye: '#3a2c26', top: '#d2c6b1', trousers: '#55615f', shoe: '#6f665a', sole: '#8f8576',
  /** What light turns into where it does not reach: a deep warm tint, never grey. */ shade: '#6b5f63',
  /** Light that comes round the edge of the body from the room. */ rim: '#ffe6c4',
  shadow: '#0b1512', shadowStrength: 0.5,
  steel: '#b9b7ae', plate: '#2a3331', plateInner: '#8f8a7c',
  tape: '#e6b566', ghost: '#cfe3d2',
} as const;
export type Look = { [K in keyof typeof LOOK]: K extends 'shadowStrength' ? number : string };
/** How the feet stand when the body is at ease: apart in hip widths, and turned out in degrees. */
export const STANCE = { width: 1.1, toeOut: 10 };
