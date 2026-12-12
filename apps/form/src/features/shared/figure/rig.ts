// The Open Mat paper rig: 15 rigid paper cards on pivots, seen from the side and facing right. Renderer
// agnostic: this file owns joints, anatomical limits, card geometry and forward kinematics, and every
// renderer (the default SVG renderer, a later Skia or Rive one) draws the same solved transforms.
//
// Units are rig units (the default renderer's viewBox is RIG_BOX wide). Angles are anatomical degrees:
// 0 is standing upright with arms at the sides; each joint's `sign` maps its anatomical direction to an
// on-screen clockwise rotation, so pose data reads like a coach's description ("knee 110").
// Motion is hinge-only: a card is rotated about its pivot and carried by its parent. Nothing scales,
// stretches, fades or morphs.

export const JOINTS = [
  'pelvis', 'spine', 'neck',
  'shoulderNear', 'elbowNear', 'wristNear', 'shoulderFar', 'elbowFar', 'wristFar',
  'hipNear', 'kneeNear', 'ankleNear', 'hipFar', 'kneeFar', 'ankleFar',
] as const;
export type Joint = (typeof JOINTS)[number];
export type JointAngles = Readonly<Record<Joint, number>>;

/**
 * Anatomical limits in degrees (inclusive). Positive is flexion (forward); pelvis is whole-body forward
 * tilt from upright (the root card's orientation, not a joint): 90 lies the figure face down, -90 lies it on
 * its back with the head to the left; ankle positive is dorsiflexion (shin over toes). Generous adult ranges
 * for exercise demonstration, not clinical norms.
 */
export const JOINT_LIMITS: Readonly<Record<Joint, readonly [number, number]>> = {
  pelvis: [-120, 100],
  spine: [-25, 45],
  neck: [-45, 50],
  shoulderNear: [-60, 180],
  elbowNear: [0, 150],
  wristNear: [-90, 90],
  shoulderFar: [-60, 180],
  elbowFar: [0, 150],
  wristFar: [-90, 90],
  hipNear: [-30, 140],
  kneeNear: [0, 150],
  ankleNear: [-50, 45],
  hipFar: [-30, 140],
  kneeFar: [0, 150],
  ankleFar: [-50, 45],
};

/**
 * Default renderer canvas in rig units, and the floor line inside it. The floor sits low enough that a standing figure
 * can press both hands overhead and still keep RIG_HEADROOM clear above its fingertips (the mat still fits the canvas).
 */
export const RIG_BOX = { width: 240, height: 240, ground: 229 } as const;
/** Clear space every card keeps below the top of the canvas, so hands overhead never crowd or clip its edge. */
export const RIG_HEADROOM = 4;

export type PaperTone = 'skin' | 'shirt' | 'trousers' | 'shoe';

export type RigPart = Readonly<{
  id: string;
  /** Index of the parent card in RIG_PARTS (parents come first), or -1 for the root. */
  parent: number;
  joint: Joint;
  /** Anatomical-to-screen sign: +1 rotates clockwise on screen for a positive angle. */
  sign: 1 | -1;
  /** Pivot in rest-pose rig space (hip at the origin, y down). */
  pivot: readonly [number, number];
  /** Radius around the pivot that contains the whole card, for renderers that clip per card. */
  reach: number;
  tone: PaperTone;
  /** Card outline in rest-pose rig space: a hand-cut shape, slightly uneven on purpose. */
  path: string;
  side: 'near' | 'far' | 'center';
}>;

/**
 * Cards in parent-first order. Paint order is separate (RIG_PAINT_ORDER) so far limbs sit behind the body.
 * Original Form-authored shapes; no third-party art.
 */
export const RIG_PARTS: readonly RigPart[] = [
  { id: 'pelvis', parent: -1, joint: 'pelvis', sign: 1, pivot: [0, 0], reach: 20, tone: 'trousers', side: 'center',
    path: 'M-12 -8 L12 -8 C14 -2 13.5 6 9.5 10.5 L-10 10 C-14 4 -14.5 -2 -12 -8 Z' },
  { id: 'torso', parent: 0, joint: 'spine', sign: 1, pivot: [0, -6], reach: 62, tone: 'shirt', side: 'center',
    path: 'M-11 -2 C-13.5 -20 -14 -44 -10 -58 C-4 -63.5 6 -63 10.5 -57 C14.5 -46 13 -24 11.5 -2 Z' },
  { id: 'head', parent: 1, joint: 'neck', sign: 1, pivot: [0, -56], reach: 30,
    tone: 'skin', side: 'center',
    path: 'M-5 -53 L-4.5 -58.5 C-14.5 -61 -13.5 -82.5 0.5 -82 C12 -81.5 14 -71 12.5 -67 L14.5 -63.5 L11.5 -62 C10.5 -58.5 7 -57.5 4.5 -57.5 L5 -53 Z' },
  { id: 'upperArmNear', parent: 1, joint: 'shoulderNear', sign: -1, pivot: [0, -52], reach: 42, tone: 'shirt', side: 'near',
    path: 'M-6 -56 C-7 -44 -6.5 -28 -5 -17 L5.5 -17 C6 -30 7 -44 6.5 -56 C3 -59.5 -3 -59 -6 -56 Z' },
  { id: 'forearmNear', parent: 3, joint: 'elbowNear', sign: -1, pivot: [0, -18], reach: 36, tone: 'skin', side: 'near',
    path: 'M-4.5 -21 C-1.5 -22.5 2.5 -22 4.5 -20.5 C4.5 -8 4.2 4 3.8 12.5 L-4 12.5 C-4.4 4 -4.7 -8 -4.5 -21 Z' },
  { id: 'handNear', parent: 4, joint: 'wristNear', sign: -1, pivot: [0, 12], reach: 16, tone: 'skin', side: 'near',
    path: 'M-4 10.5 C-6 16 -5 22 -1 25 C3 25.5 6 21 5 16 L4 10.5 Z' },
  { id: 'upperArmFar', parent: 1, joint: 'shoulderFar', sign: -1, pivot: [0, -52], reach: 42, tone: 'shirt', side: 'far',
    path: 'M-6 -56 C-7 -44 -6.5 -28 -5 -17 L5.5 -17 C6 -30 7 -44 6.5 -56 C3 -59.5 -3 -59 -6 -56 Z' },
  { id: 'forearmFar', parent: 6, joint: 'elbowFar', sign: -1, pivot: [0, -18], reach: 36, tone: 'skin', side: 'far',
    path: 'M-4.5 -21 C-1.5 -22.5 2.5 -22 4.5 -20.5 C4.5 -8 4.2 4 3.8 12.5 L-4 12.5 C-4.4 4 -4.7 -8 -4.5 -21 Z' },
  { id: 'handFar', parent: 7, joint: 'wristFar', sign: -1, pivot: [0, 12], reach: 16, tone: 'skin', side: 'far',
    path: 'M-4 10.5 C-6 16 -5 22 -1 25 C3 25.5 6 21 5 16 L4 10.5 Z' },
  { id: 'thighNear', parent: 0, joint: 'hipNear', sign: -1, pivot: [0, 2], reach: 52, tone: 'trousers', side: 'near',
    path: 'M-9 -3 C-10.5 14 -8.5 34 -7 50 L7.5 50 C8.5 34 10.5 14 9.5 -3 Z' },
  { id: 'shinNear', parent: 9, joint: 'kneeNear', sign: 1, pivot: [0, 48], reach: 48, tone: 'trousers', side: 'near',
    path: 'M-6.5 45.5 L7 45.5 C6.2 62 5.6 80 5.2 93 L-5 93 C-5.6 80 -6.2 62 -6.5 45.5 Z' },
  { id: 'footNear', parent: 10, joint: 'ankleNear', sign: -1, pivot: [0, 92], reach: 30, tone: 'shoe', side: 'near',
    path: 'M-6 87.5 L5.5 87.5 C9 91.5 18 91.5 23 93.5 C26.5 95 26 98 24 98 L-7 98 C-8.5 95 -8 91 -6 87.5 Z' },
  { id: 'thighFar', parent: 0, joint: 'hipFar', sign: -1, pivot: [0, 2], reach: 52, tone: 'trousers', side: 'far',
    path: 'M-9 -3 C-10.5 14 -8.5 34 -7 50 L7.5 50 C8.5 34 10.5 14 9.5 -3 Z' },
  { id: 'shinFar', parent: 12, joint: 'kneeFar', sign: 1, pivot: [0, 48], reach: 48, tone: 'trousers', side: 'far',
    path: 'M-6.5 45.5 L7 45.5 C6.2 62 5.6 80 5.2 93 L-5 93 C-5.6 80 -6.2 62 -6.5 45.5 Z' },
  { id: 'footFar', parent: 13, joint: 'ankleFar', sign: -1, pivot: [0, 92], reach: 30, tone: 'shoe', side: 'far',
    path: 'M-6 87.5 L5.5 87.5 C9 91.5 18 91.5 23 93.5 C26.5 95 26 98 24 98 L-7 98 C-8.5 95 -8 91 -6 87.5 Z' },
];

/** Back to front: far arm, far leg, torso, head, pelvis (waistband over the shirt), near leg, near arm. */
export const RIG_PAINT_ORDER: readonly number[] = [6, 7, 8, 12, 13, 14, 1, 2, 0, 9, 10, 11, 3, 4, 5];

const PART_JOINT = RIG_PARTS.map((part) => JOINTS.indexOf(part.joint));

/** Rest-pose contact points, in rig space, relative to their card's pivot. */
export const RIG_CONTACTS = {
  /** Sole under the toe tip and under the heel (near foot card). */
  nearToe: { part: 11, offset: [24, 6] },
  nearHeel: { part: 11, offset: [-7, 6] },
  nearAnkle: { part: 11, offset: [0, 0] },
  farToe: { part: 14, offset: [24, 6] },
  farHeel: { part: 14, offset: [-7, 6] },
  /** Palm side of each hand card (meets the floor when the hand is turned flat, fingers forward). */
  nearPalm: { part: 5, offset: [-4, 10] },
  farPalm: { part: 8, offset: [-4, 10] },
  /** Underside of each forearm card at the elbow (meets the floor when the forearm lies flat, palm down: a forearm plank). */
  nearElbow: { part: 4, offset: [-4.6, 2] },
  farElbow: { part: 7, offset: [-4.6, 2] },
  /** Back of the pelvis card and the torso card's back at shoulder-blade level: the floor contacts lying supine. */
  sacrum: { part: 0, offset: [-13.5, 0] },
  upperBack: { part: 1, offset: [-12.7, -34] },
  /** The torso card's back just below the shoulders: what stays on the floor when the hips lift off it (a bridge). */
  shoulders: { part: 1, offset: [-11.5, -45] },
  headTop: { part: 2, offset: [0, -26] },
  /** Front of each shin just below the knee: what meets the floor when kneeling face down (a kneeling plank). */
  nearKnee: { part: 10, offset: [7, 2] },
  farKnee: { part: 13, offset: [7, 2] },
  /** Tip of each hand card: the highest point of a hand pressed overhead. */
  nearFingertip: { part: 5, offset: [1, 13.3] },
  farFingertip: { part: 8, offset: [1, 13.3] },
} as const satisfies Record<string, { part: number; offset: readonly [number, number] }>;
export type RigContact = keyof typeof RIG_CONTACTS;
export type RigAnchor = 'nearAnkle' | 'nearToe' | 'sacrum';

export const PART_COUNT = RIG_PARTS.length;

/** Angles in JOINTS order, clamped to JOINT_LIMITS. */
export function clampAngles(angles: readonly number[]): number[] {
  'worklet';
  const out: number[] = [];
  for (let i = 0; i < JOINTS.length; i += 1) {
    const [low, high] = JOINT_LIMITS[JOINTS[i]];
    out.push(Math.min(high, Math.max(low, angles[i])));
  }
  return out;
}

// Worklets capture the functions they call when they are defined, so helpers come before their callers.
/** Canvas position of a point given relative to a card's pivot in rest-pose orientation. */
export function contactPoint(solved: readonly number[], part: number, offset: readonly [number, number]): [number, number] {
  'worklet';
  const radians = (solved[part * 3 + 2] * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return [
    solved[part * 3] + offset[0] * cos - offset[1] * sin,
    solved[part * 3 + 1] + offset[0] * sin + offset[1] * cos,
  ];
}

/**
 * Forward kinematics. Returns, per card in RIG_PARTS order, [pivotX, pivotY, rotationDegrees] in canvas
 * space: rotation is the card's absolute on-screen rotation (clockwise positive), and the whole figure is
 * translated so the anchor contact sits at `at`. A planted anchor therefore never slides.
 */
export function solveRig(angles: readonly number[], anchor: RigAnchor, at: readonly [number, number]): number[] {
  'worklet';
  const out: number[] = new Array(PART_COUNT * 3);
  for (let i = 0; i < PART_COUNT; i += 1) {
    const part = RIG_PARTS[i];
    const local = part.sign * angles[PART_JOINT[i]];
    if (part.parent < 0) {
      out[i * 3] = part.pivot[0];
      out[i * 3 + 1] = part.pivot[1];
      out[i * 3 + 2] = local;
      continue;
    }
    const p = part.parent;
    const parentRotation = out[p * 3 + 2];
    const radians = (parentRotation * Math.PI) / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    const dx = part.pivot[0] - RIG_PARTS[p].pivot[0];
    const dy = part.pivot[1] - RIG_PARTS[p].pivot[1];
    out[i * 3] = out[p * 3] + dx * cos - dy * sin;
    out[i * 3 + 1] = out[p * 3 + 1] + dx * sin + dy * cos;
    out[i * 3 + 2] = parentRotation + local;
  }
  const contact = RIG_CONTACTS[anchor];
  const [ax, ay] = contactPoint(out, contact.part, contact.offset);
  const shiftX = at[0] - ax;
  const shiftY = at[1] - ay;
  for (let i = 0; i < PART_COUNT; i += 1) {
    out[i * 3] += shiftX;
    out[i * 3 + 1] += shiftY;
  }
  return out;
}

/** Named contact position in canvas space. */
export function contactAt(solved: readonly number[], name: RigContact): [number, number] {
  'worklet';
  const contact = RIG_CONTACTS[name];
  return contactPoint(solved, contact.part, contact.offset);
}
