// Exercise motion as data. Each exercise is a small renderer-agnostic JSON file of 3–6 key poses (joint
// angles plus timing); this module validates it against the rig's joint limits and compiles it into flat
// arrays that a worklet can sample every frame. New exercises need a JSON file, not code.
import {
  clampAngles, contactAt, JOINT_LIMITS, JOINTS, RIG_BOX, RIG_HEADROOM, solveRig, type Joint, type RigAnchor, type RigContact,
} from './rig';

export type FigureMovement =
  | 'squat' | 'hinge' | 'push' | 'press' | 'row' | 'calf' | 'split' | 'deadbug' | 'wallpush'
  | 'overhead' | 'bridge' | 'plank' | 'curl' | 'stand' | 'tpose' | 'side';
export const FIGURE_MOVEMENTS: readonly FigureMovement[] = [
  'squat', 'hinge', 'push', 'press', 'row', 'calf', 'split', 'deadbug', 'wallpush', 'overhead', 'bridge', 'plank', 'curl', 'stand', 'tpose', 'side',
];

export type ClipEase = 'linear' | 'in' | 'out' | 'inOut';
const EASES: readonly ClipEase[] = ['linear', 'in', 'out', 'inOut'];
const EASE_INDEX: Record<ClipEase, number> = { linear: 0, in: 1, out: 2, inOut: 3 };

/** Contacts that may be planted on the floor; validation checks each one at every key pose. */
export type PlantedContact = Extract<RigContact,
  'nearToe' | 'nearHeel' | 'farToe' | 'farHeel' | 'nearPalm' | 'farPalm' | 'nearElbow' | 'farElbow' | 'sacrum' | 'upperBack' | 'shoulders'>;
const PLANTABLE: readonly PlantedContact[] = [
  'nearToe', 'nearHeel', 'farToe', 'farHeel', 'nearPalm', 'farPalm', 'nearElbow', 'farElbow', 'sacrum', 'upperBack', 'shoulders',
];
/** Contacts that may be braced on a prop (the wall's face); validation checks each one at every key pose. */
export type BracedContact = Extract<RigContact, 'nearPalm' | 'farPalm'>;
const BRACEABLE: readonly BracedContact[] = ['nearPalm', 'farPalm'];
const ANCHORS: readonly RigAnchor[] = ['nearAnkle', 'nearToe', 'sacrum'];
/** Static scenery a clip can lean on. The wall's face is a vertical line at `x`, drawn like the mat. */
export type ClipProp = { kind: 'wall'; x: number };
/** Where a wall face may stand: right of centre (the figure faces right) and inside the canvas. */
export const WALL_RANGE = [120, 228] as const;

/** Joints that move a planted contact; a timing lag on them would let that contact slide. */
const SUPPORT_JOINTS: Record<PlantedContact, readonly Joint[]> = {
  nearToe: ['pelvis', 'hipNear', 'kneeNear', 'ankleNear'],
  nearHeel: ['pelvis', 'hipNear', 'kneeNear', 'ankleNear'],
  farToe: ['pelvis', 'hipFar', 'kneeFar', 'ankleFar'],
  farHeel: ['pelvis', 'hipFar', 'kneeFar', 'ankleFar'],
  nearPalm: ['pelvis', 'spine', 'shoulderNear', 'elbowNear', 'wristNear'],
  farPalm: ['pelvis', 'spine', 'shoulderFar', 'elbowFar', 'wristFar'],
  nearElbow: ['pelvis', 'spine', 'shoulderNear', 'elbowNear'],
  farElbow: ['pelvis', 'spine', 'shoulderFar', 'elbowFar'],
  sacrum: ['pelvis'],
  upperBack: ['pelvis', 'spine'],
  shoulders: ['pelvis', 'spine'],
};

/** Floor-contact tolerance in rig units: exact at key poses, and the bound between them for hands. */
export const CONTACT_TOLERANCE = 2;

export type ExerciseKey = {
  id: string;
  angles: JointAngles;
  /** Time held on this pose before moving on. */
  holdMs: number;
  /** Time to travel from this pose to the next one (the last key returns to the first). */
  toNextMs: number;
  ease: ClipEase;
};
type JointAngles = Record<Joint, number>;

/** The JSON file shape. `source` records who authored the angles and how; no third-party motion data. */
export type ExerciseClipData = {
  id: string;
  version: 1;
  movement: FigureMovement;
  label: string;
  source: string;
  anchor: { contact: RigAnchor; at: [number, number] };
  planted: PlantedContact[];
  /** Optional scenery (only `wall` today) and the hand contacts braced on it. */
  prop?: ClipProp;
  braced?: BracedContact[];
  /** Pose shown when motion is reduced or the figure is still: the first key, so the loop starts and ends on it. */
  stillKey: string;
  /**
   * Optional pose shown under Reduce Motion, when the figure will not move at all: the one frame that says what the
   * exercise is (a squat's bottom, a press's lockout). Defaults to `stillKey`. It changes nothing about the loop.
   */
  keyPoseKey?: string;
  /** Optional per-joint delay, as a fraction of each transition, so parts never move in unison. */
  lag?: Partial<Record<Joint, number>>;
  /** Optional narrower limits for this exercise. */
  limits?: Partial<Record<Joint, [number, number]>>;
  /** Optional number of loops a workout demo plays (1–3); screens use their own default when it is absent. */
  demoCycles?: number;
  keys: ExerciseKey[];
};

/** Validated, flattened clip. Plain arrays so worklets can read it on the UI thread. */
export type CompiledClip = Readonly<{
  id: string;
  movement: FigureMovement;
  label: string;
  anchor: RigAnchor;
  at: readonly [number, number];
  prop: Readonly<ClipProp> | null;
  /** Contacts the clip keeps in place: its planted floor contacts, then any hands braced on the prop. */
  contacts: readonly RigContact[];
  /** Key angles, one JOINTS-ordered array per key. */
  keys: readonly (readonly number[])[];
  holds: readonly number[];
  travels: readonly number[];
  eases: readonly number[];
  lag: readonly number[];
  cycleMs: number;
  stillIndex: number;
  /** Index of the Reduce Motion key pose (`keyPoseKey`, else the still pose). */
  keyPoseIndex: number;
  demoCycles: number | null;
}>;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** Every problem with a clip file, or an empty list. Checks shape, limits, timing, lag and floor contacts. */
export function validateClip(raw: unknown): string[] {
  const errors: string[] = [];
  if (!isRecord(raw)) return ['clip must be an object'];
  const name = typeof raw.id === 'string' && raw.id ? raw.id : '(unnamed)';
  const fail = (message: string) => errors.push(`${name}: ${message}`);
  if (typeof raw.id !== 'string' || !/^[a-z][a-z0-9-]*$/.test(raw.id)) fail('id must be a lowercase slug');
  if (raw.version !== 1) fail('version must be 1');
  if (!FIGURE_MOVEMENTS.includes(raw.movement as FigureMovement)) fail('movement is not a FigureMovement');
  if (typeof raw.label !== 'string' || !raw.label.trim()) fail('label is required');
  if (typeof raw.source !== 'string' || raw.source.trim().length < 12) fail('source must say who authored the angles and how');
  const anchor = raw.anchor;
  if (!isRecord(anchor) || !ANCHORS.includes(anchor.contact as RigAnchor)
    || !Array.isArray(anchor.at) || anchor.at.length !== 2 || !anchor.at.every(isFiniteNumber)
    || (anchor.at[0] as number) < 0 || (anchor.at[0] as number) > RIG_BOX.width
    || (anchor.at[1] as number) < 0 || (anchor.at[1] as number) > RIG_BOX.ground) {
    fail('anchor needs contact nearAnkle|nearToe|sacrum and an `at` point inside the canvas');
  }
  const planted = Array.isArray(raw.planted) ? raw.planted : null;
  if (!planted || !planted.every((item) => PLANTABLE.includes(item as PlantedContact))) fail('planted must list floor contacts');
  const prop = raw.prop;
  if (prop !== undefined && (!isRecord(prop) || prop.kind !== 'wall' || !isFiniteNumber(prop.x)
    || (prop.x as number) < WALL_RANGE[0] || (prop.x as number) > WALL_RANGE[1])) {
    fail(`prop must be { kind: 'wall', x } with x in ${WALL_RANGE[0]}..${WALL_RANGE[1]}`);
  }
  const braced = raw.braced === undefined ? [] : Array.isArray(raw.braced) ? raw.braced : null;
  if (!braced || !braced.every((item) => BRACEABLE.includes(item as BracedContact))) fail('braced must list hand contacts');
  else if (braced.length && prop === undefined) fail('braced contacts need a prop to brace on');
  const supported = [...(planted ?? []), ...(braced ?? [])] as PlantedContact[];

  const limits: Record<Joint, readonly [number, number]> = { ...JOINT_LIMITS };
  if (raw.limits !== undefined) {
    if (!isRecord(raw.limits)) fail('limits must be an object');
    else for (const [joint, range] of Object.entries(raw.limits)) {
      const base = JOINT_LIMITS[joint as Joint];
      if (!base) { fail(`limits: unknown joint ${joint}`); continue; }
      if (!Array.isArray(range) || range.length !== 2 || !range.every(isFiniteNumber) || range[0] > range[1]
        || range[0] < base[0] || range[1] > base[1]) {
        fail(`limits.${joint} must be a narrower [low, high] inside the rig limit`);
        continue;
      }
      limits[joint as Joint] = [range[0], range[1]];
    }
  }

  if (raw.lag !== undefined) {
    if (!isRecord(raw.lag)) fail('lag must be an object');
    else for (const [joint, value] of Object.entries(raw.lag)) {
      if (!JOINTS.includes(joint as Joint)) { fail(`lag: unknown joint ${joint}`); continue; }
      if (!isFiniteNumber(value) || value < 0 || value > 0.25) fail(`lag.${joint} must be 0–0.25`);
      for (const contact of supported) {
        if (SUPPORT_JOINTS[contact]?.includes(joint as Joint)) fail(`lag.${joint} would let planted ${contact} slide`);
      }
    }
  }

  const keys = Array.isArray(raw.keys) ? raw.keys : null;
  if (!keys || keys.length < 3 || keys.length > 6) {
    fail('keys must hold 3–6 key poses');
    return errors;
  }
  const ids = new Set<string>();
  keys.forEach((key, index) => {
    const at = `keys[${index}]`;
    if (!isRecord(key)) { fail(`${at} must be an object`); return; }
    if (typeof key.id !== 'string' || !key.id) fail(`${at}.id is required`);
    else if (ids.has(key.id)) fail(`${at}.id ${key.id} is repeated`);
    else ids.add(key.id);
    if (!isFiniteNumber(key.holdMs) || key.holdMs < 0 || key.holdMs > 5000) fail(`${at}.holdMs must be 0–5000`);
    if (!isFiniteNumber(key.toNextMs) || key.toNextMs < 120 || key.toNextMs > 6000) fail(`${at}.toNextMs must be 120–6000`);
    if (!EASES.includes(key.ease as ClipEase)) fail(`${at}.ease must be one of ${EASES.join(', ')}`);
    if (!isRecord(key.angles)) { fail(`${at}.angles must be an object`); return; }
    for (const joint of Object.keys(key.angles)) if (!JOINTS.includes(joint as Joint)) fail(`${at}.angles: unknown joint ${joint}`);
    for (const joint of JOINTS) {
      const value = key.angles[joint];
      if (!isFiniteNumber(value)) { fail(`${at}.angles.${joint} is missing`); continue; }
      const [low, high] = limits[joint];
      if (value < low || value > high) fail(`${at}.angles.${joint} ${value} is outside ${low}..${high}`);
    }
  });
  if (typeof raw.stillKey !== 'string' || !ids.has(raw.stillKey)) fail('stillKey must name a key');
  // The loop starts on the still pose, so a demo that ends on a cycle boundary (or a paused loop) shows exactly it.
  else if (isRecord(keys[0]) && keys[0].id !== raw.stillKey) fail('stillKey must be the first key');
  if (raw.keyPoseKey !== undefined && (typeof raw.keyPoseKey !== 'string' || !ids.has(raw.keyPoseKey))) fail('keyPoseKey must name a key');
  if (raw.demoCycles !== undefined && (!Number.isInteger(raw.demoCycles) || (raw.demoCycles as number) < 1 || (raw.demoCycles as number) > 3)) {
    fail('demoCycles must be 1, 2 or 3');
  }
  if (errors.length) return errors;

  // Floor contacts: every planted contact touches the floor at every key pose, and the body stays on canvas.
  const clip = compileUnchecked(raw as ExerciseClipData);
  clip.keys.forEach((angles, index) => {
    const solved = solveRig(angles, clip.anchor, clip.at);
    for (const contact of (raw as ExerciseClipData).planted) {
      const [, y] = contactAt(solved, contact);
      if (Math.abs(y - RIG_BOX.ground) > CONTACT_TOLERANCE) fail(`keys[${index}] ${contact} is ${(y - RIG_BOX.ground).toFixed(1)} off the floor`);
    }
    for (const contact of (raw as ExerciseClipData).braced ?? []) {
      const [x] = contactAt(solved, contact);
      if (clip.prop && Math.abs(x - clip.prop.x) > CONTACT_TOLERANCE) fail(`keys[${index}] ${contact} is ${(x - clip.prop.x).toFixed(1)} off the wall`);
    }
    if (clip.prop) for (let part = 0; part < solved.length / 3; part += 1) {
      if (solved[part * 3] > clip.prop.x) fail(`keys[${index}] passes through the wall`);
    }
    for (let part = 0; part < solved.length / 3; part += 1) {
      const x = solved[part * 3];
      const y = solved[part * 3 + 1];
      if (x < 0 || x > RIG_BOX.width || y < 0 || y > RIG_BOX.ground + CONTACT_TOLERANCE) fail(`keys[${index}] leaves the canvas`);
    }
    const [, headY] = contactAt(solved, 'headTop');
    if (headY < 0) fail(`keys[${index}] head leaves the canvas`);
    // Hands pressed overhead (and the head) keep clear headroom, so a lockout never crowds the top of the canvas.
    for (const top of ['headTop', 'nearFingertip', 'farFingertip'] as const) {
      const [, y] = contactAt(solved, top);
      if (y < RIG_HEADROOM) fail(`keys[${index}] ${top} is ${y.toFixed(1)} from the top of the canvas (needs ${RIG_HEADROOM})`);
    }
  });
  return errors;
}

function compileUnchecked(data: ExerciseClipData): CompiledClip {
  const keys = data.keys.map((key) => JOINTS.map((joint) => key.angles[joint]));
  const holds = data.keys.map((key) => key.holdMs);
  const travels = data.keys.map((key) => key.toNextMs);
  return {
    id: data.id,
    movement: data.movement,
    label: data.label,
    anchor: data.anchor.contact,
    at: [data.anchor.at[0], data.anchor.at[1]],
    prop: data.prop ? { kind: data.prop.kind, x: data.prop.x } : null,
    contacts: [...data.planted, ...(data.braced ?? [])],
    keys,
    holds,
    travels,
    eases: data.keys.map((key) => EASE_INDEX[key.ease]),
    lag: JOINTS.map((joint) => data.lag?.[joint] ?? 0),
    cycleMs: holds.reduce((sum, value) => sum + value, 0) + travels.reduce((sum, value) => sum + value, 0),
    stillIndex: Math.max(0, data.keys.findIndex((key) => key.id === data.stillKey)),
    keyPoseIndex: Math.max(0, data.keys.findIndex((key) => key.id === (data.keyPoseKey ?? data.stillKey))),
    demoCycles: data.demoCycles ?? null,
  };
}

/** Validates and compiles a clip; throws with every problem listed when it is invalid. */
export function compileClip(raw: unknown): CompiledClip {
  const errors = validateClip(raw);
  if (errors.length) throw new Error(`Invalid exercise clip:\n${errors.join('\n')}`);
  return compileUnchecked(raw as ExerciseClipData);
}

function ease(kind: number, u: number): number {
  'worklet';
  if (kind === 1) return u * u * u;
  if (kind === 2) return 1 - (1 - u) * (1 - u) * (1 - u);
  if (kind === 3) return u < 0.5 ? 4 * u * u * u : 1 - ((-2 * u + 2) ** 3) / 2;
  return u;
}

/**
 * Joint angles (JOINTS order) at `phase` through one cycle (0..1, wraps). Pure function of phase, so the
 * same input gives the same frame at any refresh rate. Holds sit on their key; travels ease between keys,
 * and lagged joints start a little later and catch up by the end of the travel. Lag applies only to a travel
 * that leaves a held key: through a pass-through key (no hold) a lagged joint keeps moving with the body
 * instead of stopping dead for the lag and restarting at speed.
 */
export function sampleClip(clip: CompiledClip, phase: number): number[] {
  'worklet';
  const wrapped = phase - Math.floor(phase);
  let t = wrapped * clip.cycleMs;
  const count = clip.keys.length;
  for (let i = 0; i < count; i += 1) {
    if (t < clip.holds[i]) return clip.keys[i].slice();
    t -= clip.holds[i];
    if (t < clip.travels[i]) {
      const from = clip.keys[i];
      const to = clip.keys[(i + 1) % count];
      const u = t / clip.travels[i];
      const lagged = clip.holds[i] > 0;
      const out: number[] = [];
      for (let j = 0; j < from.length; j += 1) {
        const lag = lagged ? clip.lag[j] : 0;
        const local = lag > 0 ? Math.min(1, Math.max(0, (u - lag) / (1 - lag))) : u;
        out.push(from[j] + (to[j] - from[j]) * ease(clip.eases[i], local));
      }
      return out;
    }
    t -= clip.travels[i];
  }
  return clip.keys[0].slice();
}

/** Mixes two poses; `amount` may overshoot past 1 for a settle (callers clamp to the joint limits). */
export function mixPoses(from: readonly number[], to: readonly number[], amount: number): number[] {
  'worklet';
  const out: number[] = [];
  for (let j = 0; j < from.length; j += 1) out.push(from[j] + (to[j] - from[j]) * amount);
  return out;
}

/** A pose moved by `amount` of a per-joint offset: how a nod rides on top of whatever pose the figure holds. */
export function nudgePose(pose: readonly number[], offset: readonly number[], amount: number): number[] {
  'worklet';
  const out: number[] = [];
  for (let j = 0; j < pose.length; j += 1) out.push(pose[j] + offset[j] * amount);
  return out;
}

/** Interior steps `blendKeepsContacts` checks along a blend. */
const BLEND_CHECKS = 8;

/**
 * Whether blending straight from `from` to `to` in joint space (a settle, outside the clip's own path) keeps every
 * contact the clip plants within CONTACT_TOLERANCE of where `to` puts it. A blend that would slide a planted hand
 * or foot, or lift it off the floor, fails, and the caller changes pose at once instead.
 */
export function blendKeepsContacts(clip: CompiledClip, from: readonly number[], to: readonly number[]): boolean {
  if (!clip.contacts.length) return true;
  const end = solveRig(clampAngles(to), clip.anchor, clip.at);
  const targets = clip.contacts.map((name) => contactAt(end, name));
  for (let step = 1; step < BLEND_CHECKS; step += 1) {
    const solved = solveRig(clampAngles(mixPoses(to, from, step / BLEND_CHECKS)), clip.anchor, clip.at);
    for (let index = 0; index < clip.contacts.length; index += 1) {
      const [x, y] = contactAt(solved, clip.contacts[index]);
      if (Math.abs(x - targets[index][0]) > CONTACT_TOLERANCE || Math.abs(y - targets[index][1]) > CONTACT_TOLERANCE) return false;
    }
  }
  return true;
}

/** A pose from a partial joint map (missing joints are 0, the upright rest pose). */
export function poseFrom(angles: Partial<Record<Joint, number>>): number[] {
  return JOINTS.map((joint) => angles[joint] ?? 0);
}
