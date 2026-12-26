// Measures and colors that only the chat uses. Shared group colors stay in crew.tokens.ts.
import { crew } from './crew.tokens';

export const chat = {
  gutter: { narrow: 14, wide: 16 },
  gap: { faceToBubble: 10, afterMessage: 14, tight: 6 },
  bubble: { x: 15, y: 10, tailWidth: 7, tailHeight: 12, halo: -7, ring: -4, ringWidth: 2, ownInset: 36, ownShare: '86%' },
  thread: { width: 2.5, bend: 16, axis: 18.75, line: '#e3d5b4', indentNarrow: 38, indentWide: 44, gap: 8 },
  reply: { line: 23, letter: 7.1, x: 12, y: 10, name: 22, control: 44, faceDrop: 4, takeBack: 134, nameWidth: 75 },
  stack: { face: 22, overlap: 7, replyFace: 26, replyOverlap: 9, ring: 1.5 },
  composer: { y: 8, letter: 9, lines: 4, line: 23, share: 0.2, tight: 330, brief: 200, roomy: 380, roomyNarrow: 520, fill: 0.8, fieldY: 12.5, fieldClip: 7, fieldX: 16, send: 40, sendInset: 4, chip: 44, tileArt: 84, tileArtShort: 62, tile: 116 },
  heart: { rest: '#ec8758', bed: '#fff1cf', light: 2 },
  fade: 16,
  tray: { shadow: '0 -10px 30px rgba(25, 61, 56, 0.14)', lift: '0 8px 20px rgba(110, 80, 24, 0.16)' },
  offscreen: 1,
  scene: { width: 220, height: 104, short: 76 },
  color: { ...crew.color, unlit: '#ead9b0' },
} as const;
