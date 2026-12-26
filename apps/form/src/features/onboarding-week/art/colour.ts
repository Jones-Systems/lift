// Small colour helpers for the artwork: soft lighter and darker versions of a tint.
import { artPalette } from './arttokens';

function parts(hex: string): [number, number, number] {
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(hex);
  const full = short ? `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}` : hex;
  const value = /^#[0-9a-f]{6}/i.test(full) ? parseInt(full.slice(1, 7), 16) : 0xff6b57;
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** `amount` 0 is `a`, 1 is `b`. */
export function mixColour(a: string, b: string, amount: number): string {
  const from = parts(a);
  const to = parts(b);
  return `#${from.map((v, i) => Math.round(v + (to[i] - v) * amount).toString(16).padStart(2, '0')).join('')}`;
}

/** The three strengths a garment needs: the body of it, the sleeve nearer to us and the one behind. */
export function tintOf(tint: string): { main: string; near: string; far: string; pale: string; deep: string } {
  return {
    main: mixColour(tint, tint, 0),
    near: mixColour(tint, artPalette.white, 0.2),
    far: mixColour(tint, artPalette.plum, 0.34),
    pale: mixColour(tint, artPalette.white, 0.6),
    deep: mixColour(tint, artPalette.plum, 0.4),
  };
}
