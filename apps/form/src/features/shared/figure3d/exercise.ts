// The exercise file format. An exercise is numbers only: how the body is supported, what the hands do, a few
// joint channels across the rep, and timing. Adding one never needs new code, art or video.
// parseExercise is the only way in: every file is checked before the engine will touch it.

/** A value across the rep. A number holds; [a, b] goes start to end; [[depth, value], ...] adds points between. */
export type Channel = number | [number, number] | [number, number][];
/**
 * Where the hands are. `hang` and `lockout` are straight arms below and above the shoulders, `back` is the
 * high-bar shelf, `chest` is a point on the front of the trunk ([metres up from T12/L1, metres off the skin]).
 */
export type Anchor = 'hang' | 'lockout' | 'back' | { chest: [number, number] };
/** `trail` is how many metres a bent elbow stays behind the hands, as in a pull. */
/** Three channels: metres or a direction as [out from the middle of the body, up, ahead]. The right hand is the mirror of the left. */
export type Path = [Channel, Channel, Channel];
/** How an empty hand looks: hanging loosely, softly closed as round a handle, or laid flat. */
export type HandLook = 'relaxed' | 'soft' | 'flat';
/**
 * Where one empty hand is. `on` names what `at` is measured from: the middle of the line between the shoulders with the axes
 * of the room (`shoulders`) or of the chest (`chest`), the floor (`floor`), or the hip and the line of the thigh (`thigh`).
 * A place out of reach is brought in until the arm is nearly straight.
 */
export type HandPlace = {
  on: 'shoulders' | 'chest' | 'floor' | 'thigh'; at: Path; /** The way the thumb points, on the axes of `on`. */ thumb: Path;
  /** The way the fingers point. Without it the hand goes on in line with the forearm, bent back by `wrist`. */ fingers?: Path; wrist?: Channel;
  /** Elbow direction in the trunk frame. */ elbow: Path; retract?: Channel; elevate?: Channel; grasp?: HandLook;
};
export type LegAngles = { hip: Channel; knee: Channel; ankle: Channel };
export type Hands =
  | { mode: 'bar'; grip: number; trail?: Channel; underhand?: boolean; from: Anchor; to: Anchor; /** Metres the bar swings forward mid-path. */ bow?: number; /** Share of the lift before the bar starts to drift back. */ late?: number }
  | { mode: 'floor'; grip: number; trail?: Channel }
  | { mode: 'fixedBar'; grip: number; trail?: Channel; underhand?: boolean }
  | { mode: 'free'; elevation: Channel; plane: Channel; rotation?: Channel; bend: Channel; pronation: Channel; grasp?: HandLook }
  | { mode: 'sides'; grasp?: HandLook }
  /** Empty hands, each at its own place. Without `right` both do the same. */
  | { mode: 'placed'; grasp?: HandLook; left: HandPlace; right?: HandPlace };
export type Root =
  /**
   * On the feet. Height comes from the knee channel. `over` names what stays above the middle of the foot, or above the
   * ball of the foot with the heels up. A channel instead moves the hips by hand, in metres
   * forward of where they stand; a lone number is how far they have gone by the end.
   */
  | { mode: 'stand'; over: 'load' | 'balance' | Channel }
  /** Straight body pivoting on the toes. Pitch comes from the elbow channel. */
  | { mode: 'plank' }
  /** Hanging from a fixed bar. Height comes from the elbow channel. */
  | { mode: 'hang' }
  /** Face up on a bench, feet on the floor. The bench sets the pelvis angle; `lumbar` sets the arch. */
  | { mode: 'bench'; height: number }
  /**
   * Face up on the floor. `heels` is how far in front of the hips the feet stand, in metres; `lift` tilts the hips off the
   * floor over the upper back, in degrees. With `legs` the feet are in the air instead.
   */
  | { mode: 'lie'; heels: number; lift?: Channel; legs?: { left: LegAngles; right: LegAngles } }
  /** Straight body leaning from flat feet onto an upright surface, `away` metres in front of the ankles, with the hands `height` metres up it. The lean comes from the elbow channel. */
  | { mode: 'lean'; away: number; height: number }
  /** Straight body held on the toes and forearms, elbows below the shoulders. `feet.heel` rocks it. */
  | { mode: 'forearms' };
export type Exercise = {
  id: string; version: 2; name: string; group: string;
  root: Root; hands: Hands; load: { kind: 'barbell' | 'dumbbells' | 'none'; share: number };
  /** Seconds. `first` is the direction the rep opens with; `start` and `end` are the pauses. */
  tempo: { first: 'lower' | 'lift'; start: number; out: number; end: number; back: number; /** Where a heavy lift slows on the way up, as a share of the lift's time, and by how much. */ stick?: [number, number]; /** Plays the rep once for each side of the body. */ alternate?: boolean };
  /** Width in hip widths, toe-out in degrees. `rear` is the right foot stepping back, in leg lengths; `shift` is how many metres the hips move over the front foot meanwhile, and `weight` the share of the way the body's weight has gone from the front foot to the rear one. */
  feet: { width: number; toeOut: number; heel?: Channel; rear?: { back: Channel; lift: number; heel: Channel; shift?: Channel; weight?: Channel } };
  pose: Partial<Record<PoseChannel, Channel>>;
  /** Elbow direction in the trunk frame [out, up, forward], at the start and end. */
  elbows?: [[number, number, number], [number, number, number]];
  muscles: { primary: string[]; secondary: string[]; stabilizer: string[] };
  cues: string[];
  targets: Record<string, { range: [number, number]; /** An estimate is our own figure and has no source to point to. */ basis: 'measured' | 'coaching' | 'estimate'; source?: number }>;
  sources: { title: string; url: string; kind: string }[];
};
/** Allowed range of each joint channel, in degrees. Wide adult limits, not clinical norms. */
export const POSE_LIMITS = {
  knee: [0, 150], elbow: [0, 150], pelvis: [-100, 100], lumbar: [-35, 60], neck: [-60, 60], chin: [-15, 25], retract: [-25, 30],
  elevate: [-10, 30], wrist: [-20, 75], hip: [-25, 135], abduction: [-20, 60], ankle: [-50, 35],
} as const;
export type PoseChannel = keyof typeof POSE_LIMITS;
export const MUSCLES = ['abs', 'adductors', 'biceps', 'calves', 'cuff', 'deltFront', 'deltRear', 'deltSide', 'erectors', 'forearm', 'gluteMax', 'gluteMed', 'hams', 'hipflex', 'lats', 'neck', 'obliques', 'pecs', 'quads', 'rhomboids', 'serratus', 'shin', 'trapLower', 'trapMid', 'trapUpper', 'triceps'] as const;

/** Reads a channel at depth 0..1. Three or more points use a monotone cubic, which never overshoots them. */
export function read(c: Channel | undefined, d: number, fallback = 0): number {
  if (c === undefined) return fallback;
  if (typeof c === 'number') return c;
  if (typeof c[0] === 'number') { const [a, b] = c as [number, number]; return a + (b - a) * d; }
  const p = c as [number, number][];
  if (d <= p[0][0]) return p[0][1];
  const n = p.length - 1;
  if (d >= p[n][0]) return p[n][1];
  let i = 0;
  while (d > p[i + 1][0]) i += 1;
  const slope = (j: number) => (p[j + 1][1] - p[j][1]) / (p[j + 1][0] - p[j][0]);
  const tangent = (j: number) => {
    if (j === 0) return slope(0);
    if (j === n) return slope(n - 1);
    const a = slope(j - 1), b = slope(j);
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  const h = p[i + 1][0] - p[i][0], t = (d - p[i][0]) / h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p[i][1] + (t3 - 2 * t2 + t) * h * tangent(i) + (3 * t2 - 2 * t3) * p[i + 1][1] + (t3 - t2) * h * tangent(i + 1);
}

export type Parsed = { ok: true; exercise: Exercise } | { ok: false; errors: string[] };
/** Checks an untrusted file. Returns every problem at once, in words an exercise author can act on. */
export function parseExercise(raw: unknown): Parsed {
  const errors: string[] = [];
  const obj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
  const num = (v: unknown, lo: number, hi: number, at: string) => { if (typeof v !== 'number' || !Number.isFinite(v)) errors.push(`${at} must be a number`); else if (v < lo || v > hi) errors.push(`${at} is ${v}; allowed ${lo} to ${hi}`); };
  const text = (v: unknown, at: string, max = 160) => { if (typeof v !== 'string' || !v.trim() || v.length > max) errors.push(`${at} must be text up to ${max} characters`); };
  const pick = (v: unknown, options: readonly string[], at: string) => { if (!options.includes(v as string)) errors.push(`${at} must be one of ${options.join(', ')}`); };
  const channel = (v: unknown, lo: number, hi: number, at: string) => {
    if (typeof v === 'number') return num(v, lo, hi, at);
    if (!Array.isArray(v) || v.length < 2 || v.length > 12) return void errors.push(`${at} must be a number, [start, end] or up to 12 [depth, value] points`);
    if (v.every((x) => typeof x === 'number')) { if (v.length !== 2) errors.push(`${at} needs exactly [start, end]`); v.forEach((x, i) => num(x, lo, hi, `${at}[${i}]`)); return; }
    let last = -1;
    v.forEach((p, i) => {
      if (!Array.isArray(p) || p.length !== 2) return void errors.push(`${at}[${i}] must be [depth, value]`);
      num(p[0], 0, 1, `${at}[${i}] depth`); num(p[1], lo, hi, `${at}[${i}] value`);
      if (p[0] <= last) errors.push(`${at} depths must increase`);
      last = p[0];
    });
  };
  const path = (v: unknown, lo: number, hi: number, at: string) => { if (!Array.isArray(v) || v.length !== 3) errors.push(`${at} must be [out, up, ahead]`); else v.forEach((c, i) => channel(c, lo, hi, `${at}[${i}]`)); };
  const place = (v: unknown, at: string) => {
    if (!obj(v)) return void errors.push(`${at} is missing`);
    pick(v.on, ['shoulders', 'chest', 'floor', 'thigh'], `${at}.on`);
    path(v.at, -3, 3, `${at}.at`); path(v.thumb, -1, 1, `${at}.thumb`); path(v.elbow, -2, 2, `${at}.elbow`);
    if (v.fingers !== undefined) path(v.fingers, -1, 1, `${at}.fingers`);
    for (const k of ['wrist', 'retract', 'elevate'] as const) if (v[k] !== undefined) channel(v[k], POSE_LIMITS[k][0], POSE_LIMITS[k][1], `${at}.${k}`);
    grasp(v.grasp, `${at}.grasp`);
  };
  const grasp = (v: unknown, at: string) => { if (v !== undefined) pick(v, ['relaxed', 'soft', 'flat'], at); };
  if (!obj(raw)) return { ok: false, errors: ['The file is not an exercise object'] };
  const e = raw;
  if (typeof e.id !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(e.id)) errors.push('id must be lowercase words joined by hyphens');
  if (e.version !== 2) errors.push('version must be 2');
  text(e.name, 'name', 60); text(e.group, 'group', 40);
  if (!obj(e.root)) errors.push('root is missing');
  else {
    pick(e.root.mode, ['stand', 'plank', 'hang', 'bench', 'lie', 'lean', 'forearms'], 'root.mode');
    if (e.root.mode === 'stand' && e.root.over !== 'load' && e.root.over !== 'balance') channel(e.root.over, -0.6, 0.6, 'root.over');
    if (e.root.mode === 'bench') num(e.root.height, 0.2, 0.7, 'root.height');
    if (e.root.mode === 'lean') { num(e.root.away, 0.3, 1, 'root.away'); num(e.root.height, 0.8, 1.6, 'root.height'); }
    if (e.root.mode === 'lie') {
      num(e.root.heels, 0.15, 0.8, 'root.heels');
      if (e.root.lift !== undefined) channel(e.root.lift, 0, 40, 'root.lift');
      if (e.root.legs !== undefined) for (const side of ['left', 'right']) {
        const leg = obj(e.root.legs) ? e.root.legs[side] : null;
        if (!obj(leg)) errors.push(`root.legs.${side} is missing`); else for (const k of ['hip', 'knee', 'ankle'] as const) channel(leg[k], POSE_LIMITS[k][0], POSE_LIMITS[k][1], `root.legs.${side}.${k}`);
      }
    }
  }
  if (!obj(e.hands)) errors.push('hands is missing');
  else {
    const h = e.hands;
    pick(h.mode, ['bar', 'floor', 'fixedBar', 'free', 'sides', 'placed'], 'hands.mode');
    grasp(h.grasp, 'hands.grasp');
    if (h.mode === 'placed') { place(h.left, 'hands.left'); if (h.right !== undefined) place(h.right, 'hands.right'); if (obj(e.load) && e.load.kind !== 'none') errors.push('placed hands are empty, so load.kind must be none'); }
    if (['bar', 'floor', 'fixedBar'].includes(h.mode)) { num(h.grip, 0.5, 2.6, 'hands.grip'); if (h.trail !== undefined) channel(h.trail, -0.1, 0.1, 'hands.trail'); }
    if (h.mode === 'bar') {
      for (const end of ['from', 'to']) {
        if (obj(h[end])) { const c = h[end].chest; if (!Array.isArray(c) || c.length !== 2) errors.push(`hands.${end}.chest must be [up, out]`); else { num(c[0], -0.25, 0.4, `hands.${end}.chest[0]`); num(c[1], -0.05, 0.4, `hands.${end}.chest[1]`); } }
        else pick(h[end], ['hang', 'lockout', 'back'], `hands.${end}`);
      }
      if (h.bow !== undefined) num(h.bow, -0.2, 0.2, 'hands.bow');
      if (h.late !== undefined) num(h.late, 0, 0.9, 'hands.late');
      if ((h.from === 'back') !== (h.to === 'back')) errors.push('a bar on the back must stay there for the whole rep');
    }
    if (h.mode === 'free') { channel(h.elevation, 0, 175, 'hands.elevation'); channel(h.plane, -60, 130, 'hands.plane'); channel(h.bend, 0, 150, 'hands.bend'); channel(h.pronation, 0, 175, 'hands.pronation'); if (h.rotation !== undefined) channel(h.rotation, -90, 100, 'hands.rotation'); }
    if (obj(e.root)) {
      if ((e.root.mode === 'plank') !== (h.mode === 'floor')) errors.push('a plank needs hands on the floor, and hands on the floor need a plank');
      if ((e.root.mode === 'lean' || e.root.mode === 'forearms') && h.mode !== 'placed') errors.push(`root "${e.root.mode}" needs placed hands`);
      if (e.root.mode === 'lie' && !['placed', 'free'].includes(h.mode)) errors.push('lying on the floor needs placed or free hands');
      if ((e.root.mode === 'hang') !== (h.mode === 'fixedBar')) errors.push('hanging needs a fixed bar, and a fixed bar needs hanging');
      if (e.root.mode === 'stand' && e.root.over === 'load' && !(h.mode === 'bar')) errors.push('root.over "load" needs a bar');
    }
  }
  if (!obj(e.load)) errors.push('load is missing'); else { pick(e.load.kind, ['barbell', 'dumbbells', 'none'], 'load.kind'); num(e.load.share, 0, 4, 'load.share'); }
  if (!obj(e.tempo)) errors.push('tempo is missing');
  else { pick(e.tempo.first, ['lower', 'lift'], 'tempo.first'); num(e.tempo.start, 0, 20, 'tempo.start'); num(e.tempo.out, 0.25, 20, 'tempo.out'); num(e.tempo.end, 0, 20, 'tempo.end'); num(e.tempo.back, 0.25, 20, 'tempo.back'); if (e.tempo.alternate !== undefined && typeof e.tempo.alternate !== 'boolean') errors.push('tempo.alternate must be true or false'); if (e.tempo.stick !== undefined) { if (!Array.isArray(e.tempo.stick) || e.tempo.stick.length !== 2) errors.push('tempo.stick must be [when, how much]'); else { num(e.tempo.stick[0], 0.15, 0.85, 'tempo.stick[0]'); num(e.tempo.stick[1], 0, 0.75, 'tempo.stick[1]'); } } }
  if (!obj(e.feet)) errors.push('feet is missing');
  else {
    num(e.feet.width, 0.2, 3.2, 'feet.width'); num(e.feet.toeOut, -15, 50, 'feet.toeOut');
    if (e.feet.heel !== undefined) channel(e.feet.heel, 0, 70, 'feet.heel');
    if (e.feet.rear !== undefined) { if (!obj(e.feet.rear)) errors.push('feet.rear must be an object'); else { channel(e.feet.rear.back, 0, 1.3, 'feet.rear.back'); num(e.feet.rear.lift, 0, 0.3, 'feet.rear.lift'); channel(e.feet.rear.heel, 0, 75, 'feet.rear.heel'); if (e.feet.rear.shift !== undefined) channel(e.feet.rear.shift, 0, 0.12, 'feet.rear.shift'); if (e.feet.rear.weight !== undefined) channel(e.feet.rear.weight, 0, 0.6, 'feet.rear.weight'); } }
  }
  if (!obj(e.pose)) errors.push('pose is missing');
  else {
    for (const [k, v] of Object.entries(e.pose)) { const lim = (POSE_LIMITS as Record<string, readonly [number, number]>)[k]; if (!lim) errors.push(`pose.${k} is not a channel`); else channel(v, lim[0], lim[1], `pose.${k}`); }
    if (obj(e.root)) { const need = e.root.mode === 'stand' ? 'knee' : ['plank', 'hang', 'lean'].includes(e.root.mode) ? 'elbow' : null; if (need && e.pose[need] === undefined) errors.push(`root "${e.root.mode}" needs pose.${need}`); }
  }
  if (e.elbows !== undefined) { if (!Array.isArray(e.elbows) || e.elbows.length !== 2 || !e.elbows.every((v: unknown) => Array.isArray(v) && v.length === 3)) errors.push('elbows must be two [out, up, forward] directions'); else e.elbows.forEach((v: number[], i: number) => { v.forEach((x, j) => num(x, -2, 2, `elbows[${i}][${j}]`)); if (Math.hypot(...v) < 0.2) errors.push(`elbows[${i}] has no direction`); }); }
  if (!obj(e.muscles)) errors.push('muscles is missing');
  else { const seen = new Set<string>(); for (const role of ['primary', 'secondary', 'stabilizer']) { const list = e.muscles[role]; if (!Array.isArray(list)) { errors.push(`muscles.${role} must be a list`); continue; } for (const m of list) { if (!(MUSCLES as readonly string[]).includes(m)) errors.push(`muscles.${role}: unknown muscle "${m}"`); if (seen.has(m)) errors.push(`${m} is listed twice in muscles`); seen.add(m); } } if (Array.isArray(e.muscles.primary) && !e.muscles.primary.length) errors.push('muscles.primary is empty'); }
  if (!Array.isArray(e.cues) || !e.cues.length || e.cues.length > 5) errors.push('cues needs 1 to 5 lines'); else e.cues.forEach((c: unknown, i: number) => text(c, `cues[${i}]`, 120));
  if (!Array.isArray(e.sources)) errors.push('sources must be a list'); else e.sources.forEach((s: any, i: number) => { if (!obj(s) || typeof s.url !== 'string' || !/^https:\/\//.test(s.url)) errors.push(`sources[${i}] needs an https url`); });
  if (!obj(e.targets)) errors.push('targets is missing'); else for (const [k, t] of Object.entries(e.targets)) { if (!obj(t) || !Array.isArray(t.range) || t.range.length !== 2 || !(t.range[0] < t.range[1])) errors.push(`targets.${k} needs a [low, high] range`); else { pick(t.basis, ['measured', 'coaching', 'estimate'], `targets.${k}.basis`); if (t.basis !== 'estimate' && Array.isArray(e.sources) && !e.sources[t.source]) errors.push(`targets.${k} points to a missing source`); } }
  return errors.length ? { ok: false, errors } : { ok: true, exercise: e as unknown as Exercise };
}
