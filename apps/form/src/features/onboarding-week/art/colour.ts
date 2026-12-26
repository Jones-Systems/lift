// Small colour helpers for the artwork: lighter and darker versions of a tint, and which colours go with it.
import { artPalette } from './arttokens';

function parts(hex: string): [number, number, number] {
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(hex);
  const full = short ? `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}` : hex;
  const safe = /^#[0-9a-f]{6}/i.test(full) ? full : artPalette.ember;
  const value = parseInt(safe.slice(1, 7), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** `amount` 0 is `a`, 1 is `b`. */
export function mixColour(a: string, b: string, amount: number): string {
  const from = parts(a);
  const to = parts(b);
  return `#${from.map((v, i) => Math.round(v + (to[i] - v) * amount).toString(16).padStart(2, '0')).join('')}`;
}

/** The same colour in shade, without going grey. */
function shade(colour: string, light: number): string {
  return `#${parts(colour).map((v) => Math.round(v * light).toString(16).padStart(2, '0')).join('')}`;
}

function apart(a: string, b: string): number {
  const from = parts(a);
  const to = parts(b);
  return Math.hypot(...from.map((v, i) => v - to[i]));
}

/** Two colours closer than this read as the same piece of cloth. */
const ALIKE = 78;
const differentFrom = (tint: string, choices: readonly string[]): string => choices.find((colour) => apart(colour, tint) > ALIKE) ?? choices[0];

export type Wardrobe = Readonly<{
  top: string; topNear: string; topFar: string; shoe: string; shoeFar: string; tool: string; toolFar: string; pale: string; deep: string;
}>;

/** Everything that depends on the tint. Shoes and tools step aside when the top would match them. */
export function wardrobe(tint: string, clear: boolean): Wardrobe {
  const top = shade(tint, clear ? 1 : 0.95);
  const shoe = differentFrom(top, [artPalette.honey, artPalette.ember]);
  const tool = differentFrom(top, [artPalette.waterDeep, artPalette.honey]);
  return {
    top,
    topNear: mixColour(tint, artPalette.white, clear ? 0.2 : 0.14),
    topFar: shade(top, clear ? 0.6 : 0.74),
    shoe,
    shoeFar: shade(shoe, clear ? 0.62 : 0.8),
    tool: clear ? mixColour(tool, artPalette.white, 0.25) : tool,
    toolFar: shade(tool, clear ? 0.55 : 0.72),
    pale: mixColour(top, artPalette.white, 0.6),
    deep: shade(top, 0.62),
  };
}
