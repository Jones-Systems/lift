// Who stands where in every scene. Three companies are drawn with equal care: a friend, a group, and one person who
// fills the picture alone.
import type { PersonId } from './castArt';
import type { Spot } from './cast.tokens';

type Company = 'friend' | 'group' | 'solo' | null;
export type Cast = Partial<Record<PersonId, Spot>>;

/** The welcome photo: everyone close together with their arms round each other. */
const photo: readonly Spot[] = [
  { id: 'fern', x: 0.12, size: 0.84, z: 3, pose: 'hug', side: 'right', line: 262, tilt: 6 },
  { id: 'sky', x: 0.32, size: 0.92, z: 1, pose: 'hug', side: 'right', line: 292, tilt: 3 },
  { id: 'coral', x: 0.52, size: 0.94, z: 4, pose: 'rest', line: 250, tilt: -3, held: ['sky', 'right'] },
  { id: 'marigold', x: 0.73, size: 0.9, z: 1, pose: 'hug', side: 'right', line: 288, tilt: -4 },
  { id: 'plum', x: 0.91, size: 0.86, z: 3, pose: 'rest', line: 252, tilt: -6 },
];
/** Three people, for a low picture or the calmer look. */
const three: readonly Spot[] = [
  { id: 'sky', x: 0.2, size: 0.94, z: 2, pose: 'hug', side: 'right', line: 270, tilt: 5 },
  { id: 'coral', x: 0.5, size: 1, z: 4, pose: 'rest', line: 250, tilt: -2, held: ['sky', 'right'] },
  { id: 'plum', x: 0.81, size: 0.96, z: 3, pose: 'rest', line: 258, tilt: -6 },
];

const lean = (id: Spot['id'], x: number, size: number, dip: number, more: Partial<Spot> = {}): Spot => ({ id, x, size, dip, z: 3, pose: 'lean', ...more });

const alone = {
  front: [lean('coral', 0.5, 1, 84, { tilt: -3 })],
  read: [lean('coral', 0.46, 1, 92, { gaze: 'down', tilt: 4 })],
  bird: [lean('coral', 0.44, 1, 84, { gaze: 'right', tilt: 3 })],
  mug: [lean('coral', 0.54, 1, 88, { gaze: 'left', side: 'left', tilt: -2 })],
  kind: [lean('coral', 0.48, 1, 86, { mood: 'kind', gaze: 'down', tilt: 5 })],
  joy: [lean('coral', 0.5, 1, 80, { mood: 'joy', tilt: 5 })],
  hands: [{ id: 'coral', x: 0.5, size: 1, z: 3, pose: 'cheer', line: 236 }],
} as const satisfies Record<string, readonly Spot[]>;

const pair = {
  close: [lean('coral', 0.31, 0.92, 78, { tilt: 5, side: 'left' }), lean('friend', 0.69, 0.92, 74, { z: 2, tilt: -5 })],
  chat: [lean('coral', 0.3, 0.92, 74, { gaze: 'right', side: 'left' }), lean('friend', 0.7, 0.92, 78, { z: 2, gaze: 'left' })],
  read: [lean('coral', 0.34, 0.94, 88, { gaze: 'down', tilt: 4, side: 'left' }), lean('friend', 0.7, 0.88, 70, { z: 2, gaze: 'left', tilt: -2 })],
  peer: [lean('coral', 0.29, 0.88, 70, { gaze: 'right', tilt: 3, side: 'left' }), lean('friend', 0.67, 0.94, 90, { z: 4, gaze: 'down', tilt: -4 })],
  arm: [
    lean('coral', 0.38, 0.94, 80, { tilt: 5, held: ['friend', 'left'], side: 'left' }),
    { id: 'friend', x: 0.66, size: 0.86, z: 2, pose: 'hug', side: 'left', line: 240, tilt: -7 },
  ],
  kind: [
    lean('coral', 0.38, 0.92, 84, { tilt: 7, gaze: 'down', mood: 'kind', held: ['friend', 'left'], side: 'left' }),
    { id: 'friend', x: 0.66, size: 0.88, z: 2, pose: 'hug', side: 'left', line: 240, tilt: -8, gaze: 'down', mood: 'kind' },
  ],
  hello: [lean('coral', 0.32, 0.92, 80, { side: 'left' }), { id: 'friend', x: 0.68, size: 0.86, z: 2, pose: 'wave', side: 'right', line: 236, tilt: -4, high: true }],
  hands: [
    { id: 'coral', x: 0.31, size: 0.86, z: 3, pose: 'cheer', line: 262, tilt: 4, high: true },
    { id: 'friend', x: 0.7, size: 0.86, z: 2, pose: 'cheer', line: 266, tilt: -4, high: true },
  ],
} as const satisfies Record<string, readonly Spot[]>;

// Five faces side by side with every face in view; the two rows only differ in height.
const crowd = {
  close: [
    lean('fern', 0.11, 0.66, 70, { side: 'left', tilt: 5 }), { id: 'sky', x: 0.28, size: 0.68, z: 1, pose: 'rest', line: 262, tilt: 2 },
    lean('coral', 0.485, 0.7, 78, { z: 4 }), { id: 'marigold', x: 0.71, size: 0.67, z: 1, pose: 'rest', line: 264, tilt: -2 },
    lean('plum', 0.895, 0.67, 72, { tilt: -5 }),
  ],
  read: [
    lean('sky', 0.1, 0.68, 70, { side: 'left', gaze: 'right', tilt: 3 }), { id: 'fern', x: 0.27, size: 0.64, z: 1, pose: 'rest', line: 250, gaze: 'down' },
    lean('coral', 0.47, 0.71, 92, { z: 4, gaze: 'down', tilt: 3 }), { id: 'plum', x: 0.685, size: 0.68, z: 1, pose: 'rest', line: 260, gaze: 'left' },
    lean('marigold', 0.89, 0.67, 76, { gaze: 'left', tilt: -4 }),
  ],
  chat: [
    lean('plum', 0.105, 0.68, 68, { side: 'left', gaze: 'right', tilt: 3 }), { id: 'marigold', x: 0.305, size: 0.67, z: 1, pose: 'rest', line: 258, gaze: 'right' },
    lean('coral', 0.525, 0.7, 76, { z: 4, gaze: 'right' }), { id: 'fern', x: 0.73, size: 0.64, z: 1, pose: 'rest', line: 250, gaze: 'left' },
    lean('sky', 0.9, 0.68, 72, { gaze: 'left', tilt: -3 }),
  ],
  kind: [
    lean('fern', 0.11, 0.66, 72, { side: 'left', tilt: 6, gaze: 'down', mood: 'kind' }),
    { id: 'sky', x: 0.285, size: 0.68, z: 1, pose: 'rest', line: 260, tilt: 5, gaze: 'down', mood: 'kind' },
    lean('coral', 0.49, 0.7, 84, { z: 4, gaze: 'down', tilt: 3, mood: 'kind', held: ['marigold', 'right'] }),
    { id: 'marigold', x: 0.71, size: 0.67, z: 1, pose: 'hug', side: 'left', line: 262, tilt: -5, gaze: 'down', mood: 'kind' },
    lean('plum', 0.895, 0.67, 74, { tilt: -7, gaze: 'down', mood: 'kind' }),
  ],
  hello: [
    { id: 'fern', x: 0.155, size: 0.62, z: 2, pose: 'wave', side: 'left', line: 234, high: true }, { id: 'sky', x: 0.31, size: 0.66, z: 1, pose: 'rest', line: 258, mood: 'joy' },
    lean('coral', 0.49, 0.69, 80, { z: 4 }), { id: 'marigold', x: 0.69, size: 0.65, z: 1, pose: 'rest', line: 258 },
    { id: 'plum', x: 0.85, size: 0.64, z: 3, pose: 'wave', side: 'right', line: 232, high: true },
  ],
  hands: [
    { id: 'fern', x: 0.155, size: 0.62, z: 3, pose: 'wave', side: 'left', line: 236, mood: 'joy', tilt: 4, high: true },
    lean('sky', 0.29, 0.62, 62, { z: 4, mood: 'joy', tilt: 5, side: 'left' }), { id: 'coral', x: 0.49, size: 0.7, z: 1, pose: 'cheer', line: 262, high: true },
    lean('marigold', 0.7, 0.62, 62, { z: 4, mood: 'joy', tilt: -5 }), { id: 'plum', x: 0.85, size: 0.62, z: 3, pose: 'wave', side: 'right', line: 234, mood: 'joy', tilt: -4, high: true },
  ],
} as const satisfies Record<string, readonly Spot[]>;

/** The calmer look shows three of the group, larger. */
const trio = {
  close: [lean('sky', 0.18, 0.84, 74, { side: 'left', tilt: 5 }), lean('coral', 0.5, 0.88, 80, { z: 4 }), lean('plum', 0.82, 0.84, 76, { tilt: -5 })],
  read: [lean('sky', 0.18, 0.84, 72, { side: 'left', gaze: 'right' }), lean('coral', 0.49, 0.88, 92, { z: 4, gaze: 'down', tilt: 3 }), lean('plum', 0.82, 0.84, 78, { gaze: 'left' })],
  chat: [lean('sky', 0.17, 0.84, 76, { side: 'left', gaze: 'right' }), lean('coral', 0.51, 0.88, 78, { z: 4, gaze: 'left' }), lean('plum', 0.83, 0.84, 74, { gaze: 'left' })],
  kind: [
    { id: 'sky', x: 0.2, size: 0.82, z: 2, pose: 'hug', side: 'right', line: 250, tilt: 7, gaze: 'down', mood: 'kind' },
    lean('coral', 0.5, 0.88, 86, { z: 4, gaze: 'down', tilt: -2, mood: 'kind', held: ['sky', 'right'] }), lean('plum', 0.82, 0.84, 76, { tilt: -7, gaze: 'down', mood: 'kind' }),
  ],
  hello: [
    { id: 'sky', x: 0.2, size: 0.8, z: 2, pose: 'wave', side: 'left', line: 240, high: true }, lean('coral', 0.5, 0.86, 80, { z: 4 }),
    lean('plum', 0.81, 0.82, 74, { tilt: -5 }),
  ],
  hands: [
    { id: 'sky', x: 0.2, size: 0.8, z: 2, pose: 'wave', side: 'left', line: 246, mood: 'joy', high: true }, lean('coral', 0.5, 0.86, 72, { z: 4, mood: 'joy' }),
    { id: 'plum', x: 0.8, size: 0.8, z: 2, pose: 'wave', side: 'right', line: 244, mood: 'joy', high: true },
  ],
} as const satisfies Record<string, readonly Spot[]>;

type Scene = 'welcome' | 'company' | 'sharing' | 'note' | 'goal' | 'experience' | 'week' | 'place' | 'care' | 'feel' | 'look' | 'plan' | 'invite' | 'keep' | 'door' | 'cheer';
/** Arrangement for each scene: alone, with a friend, in a group. */
const plan: Record<Scene, readonly [keyof typeof alone, keyof typeof pair, keyof typeof crowd]> = {
  welcome: ['front', 'close', 'close'],
  company: ['front', 'hello', 'hello'],
  sharing: ['mug', 'chat', 'chat'],
  note: ['read', 'read', 'read'],
  goal: ['bird', 'peer', 'close'],
  experience: ['front', 'chat', 'chat'],
  week: ['read', 'read', 'read'],
  place: ['mug', 'arm', 'close'],
  care: ['kind', 'kind', 'kind'],
  feel: ['joy', 'peer', 'read'],
  look: ['bird', 'read', 'close'],
  plan: ['hands', 'hands', 'hands'],
  invite: ['front', 'hello', 'hello'],
  keep: ['mug', 'arm', 'close'],
  door: ['joy', 'arm', 'hello'],
  cheer: ['hands', 'hands', 'hands'],
};

export function places(scene: Scene, company: Company, friend: PersonId, few: boolean): Cast {
  const [solo, duo, five] = plan[scene];
  let spots: readonly Spot[] = (few ? trio : crowd)[five];
  if (scene === 'welcome') spots = few ? three : photo;
  else if (company === 'solo') spots = alone[solo];
  else if (company === 'friend') spots = pair[duo];
  const cast: Cast = {};
  for (const spot of spots) cast[spot.id === 'friend' ? friend : spot.id] = spot;
  return cast;
}
