// Draws the pictures kept with the app again. Open the web build with `&draw=1` and run scripts/draw-form-movements.cjs against it
// after anything that changes how a person looks or moves. Without that address this file does nothing.
import { checkMoves } from '../data/checkMoves';
import { movements as library } from '../data/movements';
import { lens } from './athlete/space';
import { wardrobe } from './body/cast';
import { stillPhase } from './clips';
import { COLUMNS, FRAMES, phaseOf, ROWS } from './loops';
import { portrait } from './studio.web';

const STILL = 420, movements = [...library, ...checkMoves];
function sheet(item: (typeof movements)[number], side: number, quality: number) {
  const page = document.createElement('canvas'), pen = page.getContext('2d')!;
  page.width = COLUMNS * side; page.height = ROWS * side; pen.imageSmoothingQuality = 'high';
  for (let i = 0; i < FRAMES; i += 1) pen.drawImage(portrait(item, phaseOf(item.id, i), side * 2, { plain: true })!, (i % COLUMNS) * side, Math.floor(i / COLUMNS) * side, side, side);
  return page.toDataURL('image/webp', quality);
}
function still(item: (typeof movements)[number], phase: number) {
  const page = document.createElement('canvas'), pen = page.getContext('2d')!;
  page.width = page.height = STILL; pen.imageSmoothingQuality = 'high';
  pen.drawImage(portrait(item, phase, STILL * 2)!, 0, 0, STILL, STILL);
  return page.toDataURL('image/webp', 0.86);
}
if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('draw') === '1') {
  Object.assign(window, { drawMovements: {
    ids: movements.map(m => m.id), wardrobe, lens, portrait, item: (id: string) => movements.find(m => m.id === id)!,
    ready: () => !!portrait(movements[0], 0, 64),
    /** One movement's four files, as data addresses. */
    draw(id: string) {
      const item = movements.find(m => m.id === id)!;
      return { still: still(item, stillPhase[id]), start: still(item, 0), small: sheet(item, 128, 0.8), large: sheet(item, 256, 0.8) };
    },
  } });
}
