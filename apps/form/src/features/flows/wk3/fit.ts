// Finds the largest lettering that fits a box, so a cue is always as readable from across the room as the screen allows.
import { Platform } from 'react-native';
import { font, z } from './tokens';

let pen: CanvasRenderingContext2D | null | undefined;
/** The width of a line at size 1. Without a canvas it is a careful guess. */
function wide(line: string): number {
  if (pen === undefined) pen = Platform.OS === 'web' && typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;
  if (!pen) return line.length * 0.58;
  pen.font = `100px ${font.cue}`;
  return pen.measureText(line).width / 100;
}
export function linesAt(words: readonly string[], size: number, width: number, measure = wide): number | null {
  let lines = 1, line = '';
  for (const word of words) {
    if (measure(word) * size > width) return null;
    const longer = line ? `${line} ${word}` : word;
    if (measure(longer) * size > width) { lines += 1; line = word; } else line = longer;
  }
  return lines;
}
export function fitSize(text: string, width: number, height: number, measure = wide): number {
  const words = text.split(' ');
  for (let size = z.cueMax; size > z.cueLeast; size -= 1) { const lines = linesAt(words, size, width * 0.98, measure); if (lines !== null && lines * size * z.cueLine <= height) return size; }
  return z.cueLeast;
}
