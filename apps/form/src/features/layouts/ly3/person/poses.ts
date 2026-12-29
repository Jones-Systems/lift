// How the 3D person of this flow stands and moves: a few standing postures that take on a person's own answers, and six
// small exercises. Everything starts from the shared figure engine's own solver. One-sided things, such as one shoulder
// higher or one leg lifted, turn whole limbs about their joints afterwards, so no bone ever changes length.
import { SIDES, type Body, type Side } from '../../../shared/figure3d/body';
import { parseExercise, type Channel, type Exercise } from '../../../shared/figure3d/exercise';
import { add, mul, rotate, sub, turn, unit, type Quat, type Vec } from '../../../shared/figure3d/math';
import { solveHelpers, type Bones } from '../../../shared/figure3d/solve';
import { compileTrack, phaseAt, sampleTrack, STRIDE, type Track } from '../../../shared/figure3d/track';

export type MoveId = 'side-leg' | 'one-leg' | 'small-bend' | 'chin-back' | 'blades' | 'heel-raise';
/** Shares from 0 to 1. A side is the person's own left or right. */
export type Posture = { head?: number; higher?: Side | null; lean?: Side | null; bend?: number; drift?: Side | null; /** Muscles to mark. */ marks?: readonly string[]; markSide?: Side | null };
export type Scene = { posture: Posture } | { move: MoveId; /** The side that works. */ side?: Side; /** Hold this moment, 0 to 1. */ at?: number };

type Spec = { hands?: Exercise['hands']; pose?: Exercise['pose']; heel?: Channel; tempo?: Exercise['tempo']; primary?: readonly string[]; width?: number };
const REST_ARMS: Exercise['hands'] = { mode: 'free', elevation: 9, plane: 8, rotation: 4, bend: 14, pronation: 82 };
const SLOW: Exercise['tempo'] = { first: 'lift', start: 0.35, out: 1.5, end: 0.9, back: 1.6 };
function file(id: string, x: Spec): Exercise {
  const made = parseExercise({
    id, version: 2, name: id, group: 'Small', root: { mode: 'stand', over: 'balance' }, hands: x.hands ?? REST_ARMS, load: { kind: 'none', share: 0 }, tempo: x.tempo ?? SLOW,
    feet: { width: x.width ?? 1.15, toeOut: 7, ...(x.heel === undefined ? {} : { heel: x.heel }) }, pose: { knee: 3, pelvis: 2, lumbar: 0, neck: 0, retract: 4, ...x.pose },
    muscles: { primary: x.primary?.length ? x.primary : ['shin'], secondary: [], stabilizer: [] }, cues: [id], targets: {}, sources: [],
  });
  if (!made.ok) throw new Error(made.errors.join('; '));
  return made.exercise;
}

const MOVES: Record<MoveId, Spec> = {
  'side-leg': { primary: ['gluteMed'] },
  'one-leg': { primary: ['gluteMed', 'calves'] },
  'small-bend': { primary: ['gluteMed'], pose: { knee: [4, 46], pelvis: [2, 20], lumbar: 0, neck: [0, -10] }, tempo: { first: 'lower', start: 0.35, out: 1.8, end: 0.7, back: 1.5 } },
  'chin-back': { primary: ['neck'], pose: { chin: [-11, 19], neck: [13, 1], retract: [-8, 6], lumbar: [5, 0] } },
  blades: { primary: ['trapMid', 'trapLower', 'rhomboids'], pose: { retract: [-10, 27], elevate: [5, -8] }, hands: { mode: 'free', elevation: 14, plane: [24, 2], rotation: [-6, 44], bend: 84, pronation: 84 } },
  'heel-raise': { primary: ['calves'], heel: [0, 34], pose: { knee: 5, neck: -4 }, tempo: { first: 'lift', start: 0.35, out: 1.1, end: 0.8, back: 1.6 } },
};

const ARM = ['clav', 'scap', 'hum', 'ulna', 'rad', 'hand', 'thA', 'thB', 'thC'], LEG = ['fem', 'pat', 'tib', 'foot', 'toe'], SHANK = ['tib', 'foot', 'toe'], FEET = ['footL', 'toeL', 'footR', 'toeR'];
const other = (s: Side): Side => (s === 'L' ? 'R' : 'L');
const Z: Vec = [0, 0, 1], X: Vec = [1, 0, 0];

/** The poses of one body, worked out once each. */
export class Poses {
  private readonly tracks = new Map<string, Track>();
  constructor(private readonly body: Body) {}

  private track(id: string, spec: Spec): Track {
    const hit = this.tracks.get(id); if (hit) return hit;
    const made = compileTrack(this.body, file(id, spec)); this.tracks.set(id, made); return made;
  }
  private put(row: Float32Array, bone: string, q: Quat, p: Vec): void { const o = this.body.names.indexOf(bone) * STRIDE; row.set(q, o); row.set(p, o + 4); }
  private get(row: Float32Array, bone: string): { q: Quat; p: Vec } { const o = this.body.names.indexOf(bone) * STRIDE; return { q: [row[o], row[o + 1], row[o + 2], row[o + 3]], p: [row[o + 4], row[o + 5], row[o + 6]] }; }
  private swing(row: Float32Array, bones: readonly string[], about: Vec, axis: Vec, degrees: number): void {
    const r = turn(axis, degrees);
    for (const bone of bones) { const { q, p } = this.get(row, bone); this.put(row, bone, mul(r, q), add(about, rotate(r, sub(p, about)))); }
  }
  private limb(list: readonly string[], S: Side): string[] { return this.body.names.filter((n) => n.endsWith(S) && (list.includes(n.slice(0, -1)) || (list === ARM && /^[imrl]\d/.test(n)))); }
  /** The whole body leans over one foot; the planted feet stay where they are. */
  private lean(row: Float32Array, S: Side, degrees: number, planted: readonly string[]): void {
    this.swing(row, this.body.names.filter((n) => !planted.includes(n)), this.get(row, `foot${S}`).p, Z, S === 'L' ? -degrees : degrees);
  }
  private standing(p: Posture): NonNullable<Spec['pose']> {
    const head = p.head ?? 0, bend = p.bend ?? 0;
    return { chin: -13 * head, neck: 17 * head, retract: 4 - 16 * head, lumbar: 7 * head, knee: 3 + 40 * bend, pelvis: 2 + 16 * bend };
  }
  private idOf(p: Posture, up: boolean): string { return ['stand', `${Math.round((p.head ?? 0) * 100)}`, `${Math.round((p.bend ?? 0) * 100)}`, up ? 'up' : (p.marks ?? []).join('-').toLowerCase() || 'plain'].join('-'); }

  /** The in-between bones at hips, knees, shoulders and elbows follow what was turned, so the skin folds as it should. */
  private helpers(row: Float32Array): void {
    const bones: Bones = {}; for (const n of this.body.names) { const { q, p } = this.get(row, n); bones[n] = { r: q, p }; }
    solveHelpers(this.body, bones); for (const n of this.body.names) if (/H[LR]$/.test(n)) this.put(row, n, bones[n].r, bones[n].p);
  }

  trackOf(scene: Scene): Track {
    if ('move' in scene) return this.track(scene.move, MOVES[scene.move]);
    return this.track(this.idOf(scene.posture, false), { primary: scene.posture.marks, pose: this.standing(scene.posture) });
  }
  /** Writes the pose of a scene at moment `t` of its rep. */
  write(scene: Scene, t: number, out: Float32Array): void {
    const track = this.trackOf(scene); sampleTrack(track, t, out);
    if ('move' in scene) {
      const stands = scene.side ?? 'R', S = other(stands), d = phaseAt(track.exercise, t).depth, sway = Math.min(1, d * 1.6), planted = [`foot${stands}`, `toe${stands}`];
      if (scene.move === 'side-leg') { this.lean(out, stands, 4.6 * sway, planted); this.swing(out, this.limb(LEG, S), this.get(out, `fem${S}`).p, Z, (S === 'L' ? 1 : -1) * 25 * d); }
      if (scene.move === 'one-leg') {
        this.lean(out, stands, 4.8 * sway, planted);
        this.swing(out, this.limb(LEG, S), this.get(out, `fem${S}`).p, X, -52 * d); this.swing(out, this.limb(SHANK, S), this.get(out, `tib${S}`).p, X, 74 * d);
      }
      if (scene.move === 'side-leg' || scene.move === 'one-leg') this.helpers(out);
      return;
    }
    const p = scene.posture;
    if (p.higher) {
      // The arm of the higher side is taken from the same body with its shoulders raised.
      const up = new Float32Array(out.length);
      sampleTrack(this.track(this.idOf(p, true), { pose: { ...this.standing(p), elevate: 13 } }), 0, up);
      for (const bone of this.limb(ARM, p.higher)) { const { q, p: at } = this.get(up, bone); this.put(out, bone, q, at); }
    }
    if (p.drift && p.bend) {
      // The knee turns inward about the line from hip to ankle, which is what a knee that drifts in does.
      const S = p.drift, hip = this.get(out, `fem${S}`).p, ankle = this.get(out, `foot${S}`).p;
      this.swing(out, this.limb(LEG, S).filter((n) => !FEET.includes(n)), hip, unit(sub(ankle, hip)), (S === 'L' ? 1 : -1) * 34);
    }
    if (p.lean) this.lean(out, p.lean, 2.6, FEET);
    if (p.higher || p.drift || p.lean) this.helpers(out);
  }
  /** Joint middles in metres, for lines and labels. */
  points(row: Float32Array): Record<string, Vec> {
    const head = this.get(row, 'head'), out: Record<string, Vec> = { ear: add(head.p, rotate(head.q, [0, 0.035, 0.005])), crown: add(head.p, rotate(head.q, [0, 0.2, 0])) };
    for (const S of SIDES) {
      const k = S === 'L' ? 1 : -1;
      out[`shoulder${S}`] = add(this.get(row, `hum${S}`).p, [0, 0.055, 0]); out[`hip${S}`] = add(this.get(row, `fem${S}`).p, [k * 0.075, 0.03, 0]);
      out[`knee${S}`] = this.get(row, `tib${S}`).p; out[`ankle${S}`] = this.get(row, `foot${S}`).p; out[`foot${S}`] = this.get(row, `toe${S}`).p;
    }
    return out;
  }
}
