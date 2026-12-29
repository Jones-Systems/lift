// Makes the files the live person is drawn from: assets/<person>.bin and assets/<movement>.bin. The app never runs this. Run it
// again after a change to the model, the clothes or a movement, then draw the still pictures again.
import anatomy from '../../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader } from '../../../shared/figure3d/body';
import { parseExercise } from '../../../shared/figure3d/exercise';
import { compileTrack, sampleTrack, STRIDE, type Track } from '../../../shared/figure3d/track';
import { openHands } from '../../moves3d';
import { writeClip } from '../clip';
import { exerciseFile, type MoveId } from '../moves';
import { writePerson } from '../person';
import type { Age } from '../tokens';
import { readFigure, type FigureHeader } from './asset';
import { buildSurface, SHAPES } from './surface';

const body = createBody(anatomy as unknown as AnatomyHeader);

/** `bin` is assets/figure/figure.bin of the app. */
export function makePerson(age: Age, bin: ArrayBuffer): ArrayBuffer {
  const figure = readFigure(figureHeader as unknown as FigureHeader, bin); if (figure.joints.join() !== body.names.join()) throw new Error('The figure does not match the skeleton');
  return writePerson(buildSurface(figure, body.names, age), SHAPES[age].narrow);
}
/** Metres a joint may stray from the engine's own path. */
const STRAY = 0.002;
/** The same repetition in fewer rows. */
function thin(track: Track, samples: number): Track {
  const data = new Float32Array(samples * track.row); for (let s = 0; s < samples; s += 1) sampleTrack(track, s / samples, data.subarray(s * track.row, (s + 1) * track.row));
  return { ...track, samples, data };
}
function strays(a: Track, b: Track): number {
  const [p, q] = [new Float32Array(a.row), new Float32Array(a.row)]; let worst = 0;
  for (let i = 0; i < a.samples * 2; i += 1) { const t = i / a.samples / 2; sampleTrack(a, t, p); sampleTrack(b, t, q); for (let o = 4; o < a.bones * STRIDE; o += STRIDE) worst = Math.max(worst, Math.hypot(p[o] - q[o], p[o + 1] - q[o + 1], p[o + 2] - q[o + 2])); }
  return worst;
}
export function makeClip(id: MoveId): ArrayBuffer {
  const read = parseExercise(exerciseFile(id)); if (!read.ok) throw new Error(`${id}: ${read.errors.join(', ')}`);
  // Half the engine's rows do for all but quick steps, such as a foot that lands.
  const track = openHands(body, compileTrack(body, read.exercise)), half = thin(track, Math.ceil(track.samples / 2));
  return writeClip(strays(track, half) < STRAY ? half : track);
}
