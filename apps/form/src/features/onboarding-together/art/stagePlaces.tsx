// Who stands where in every scene. Three companies are drawn with equal care: a friend, a group, and one person who
// fills the picture alone.
import type { PersonId } from './castArt';
import type { Spot } from './cast.tokens';

type Company = 'friend' | 'group' | 'solo' | null;
export type Cast = Partial<Record<PersonId, Spot>>;

/** The welcome photo: everyone close together with their arms round each other. */
const photo: readonly Spot[] = [
  { id: 'fern', x: 0.13, size: 0.78, z: 3, pose: 'hug', side: 'right', line: 262, tilt: 6, held: ['sky', 'right'] },
  { id: 'sky', x: 0.33, size: 0.84, z: 1, pose: 'rest', line: 292, tilt: 3 },
  { id: 'coral', x: 0.52, size: 0.86, z: 4, pose: 'rest', line: 250, tilt: -3, held: ['sky', 'left'] },
  { id: 'marigold', x: 0.72, size: 0.84, z: 1, pose: 'rest', line: 290, tilt: -4 },
  { id: 'plum', x: 0.9, size: 0.8, z: 3, pose: 'hug', side: 'left', line: 252, tilt: -6, held: ['marigold', 'left'] },
];

const lean = (id: Spot['id'], x: number, size: number, dip: number, more: Partial<Spot> = {}): Spot => ({ id, x, size, dip, z: 3, pose: 'lean', ...more });

const alone = {
  front: [lean('coral', 0.5, 1, 84, { tilt: -3 })],
  read: [lean('coral', 0.46, 1, 92, { gaze: 'down', tilt: 4 })],
  bird: [lean('coral', 0.44, 1, 84, { gaze: 'right', tilt: 3 })],
  mug: [lean('coral', 0.54, 1, 88, { gaze: 'left', side: 'left', tilt: -2 })],
  joy: [lean('coral', 0.5, 1, 80, { joy: true, tilt: 5 })],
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
  hello: [lean('coral', 0.32, 0.92, 80, { side: 'left' }), { id: 'friend', x: 0.68, size: 0.86, z: 2, pose: 'wave', side: 'right', line: 236, tilt: -4 }],
  hands: [
    { id: 'coral', x: 0.31, size: 0.9, z: 3, pose: 'cheer', line: 232, tilt: 4 },
    { id: 'friend', x: 0.7, size: 0.9, z: 2, pose: 'cheer', line: 238, tilt: -4 },
  ],
} as const satisfies Record<string, readonly Spot[]>;

const crowd = {
  close: [
    lean('fern', 0.17, 0.72, 78, { side: 'left', tilt: 5 }), { id: 'sky', x: 0.34, size: 0.72, z: 1, pose: 'rest', line: 252 },
    lean('coral', 0.5, 0.78, 84, { z: 4 }), { id: 'marigold', x: 0.67, size: 0.72, z: 1, pose: 'rest', line: 248 },
    lean('plum', 0.84, 0.72, 78, { tilt: -5 }),
  ],
  read: [
    lean('sky', 0.17, 0.72, 76, { side: 'left', gaze: 'right' }), { id: 'fern', x: 0.35, size: 0.68, z: 1, pose: 'rest', line: 252, gaze: 'down' },
    lean('coral', 0.52, 0.78, 92, { z: 4, gaze: 'down', tilt: 3 }), { id: 'plum', x: 0.69, size: 0.72, z: 1, pose: 'rest', line: 250, gaze: 'left' },
    lean('marigold', 0.85, 0.72, 78, { gaze: 'left' }),
  ],
  chat: [
    lean('plum', 0.16, 0.72, 74, { side: 'left', gaze: 'right' }), { id: 'marigold', x: 0.32, size: 0.72, z: 1, pose: 'rest', line: 246, gaze: 'right' },
    lean('coral', 0.47, 0.78, 80, { z: 4, gaze: 'right' }), { id: 'fern', x: 0.65, size: 0.68, z: 1, pose: 'rest', line: 250, gaze: 'left' },
    lean('sky', 0.82, 0.74, 78, { gaze: 'left' }),
  ],
  hello: [
    { id: 'fern', x: 0.15, size: 0.7, z: 2, pose: 'wave', side: 'left', line: 236 }, { id: 'sky', x: 0.34, size: 0.72, z: 1, pose: 'rest', line: 252, joy: true },
    lean('coral', 0.5, 0.78, 84, { z: 4 }), { id: 'marigold', x: 0.67, size: 0.72, z: 1, pose: 'rest', line: 248 },
    { id: 'plum', x: 0.86, size: 0.72, z: 2, pose: 'wave', side: 'right', line: 236 },
  ],
  hands: [
    { id: 'fern', x: 0.14, size: 0.72, z: 2, pose: 'cheer', line: 226 }, { id: 'sky', x: 0.32, size: 0.72, z: 1, pose: 'cheer', line: 240 },
    { id: 'coral', x: 0.5, size: 0.78, z: 4, pose: 'cheer', line: 216 }, { id: 'marigold', x: 0.68, size: 0.72, z: 1, pose: 'cheer', line: 240 },
    { id: 'plum', x: 0.87, size: 0.72, z: 2, pose: 'cheer', line: 226 },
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
  care: ['front', 'close', 'chat'],
  feel: ['joy', 'peer', 'read'],
  look: ['bird', 'read', 'close'],
  plan: ['hands', 'hands', 'hands'],
  invite: ['front', 'hello', 'hello'],
  keep: ['mug', 'arm', 'close'],
  door: ['joy', 'arm', 'hello'],
  cheer: ['hands', 'hands', 'hands'],
};

export function places(scene: Scene, company: Company, friend: PersonId, calm: boolean): Cast {
  const [solo, duo, five] = plan[scene];
  let spots: readonly Spot[] = crowd[five];
  if (scene === 'welcome') spots = photo;
  else if (company === 'solo') spots = alone[solo];
  else if (company === 'friend') spots = pair[duo];
  // The calmer look keeps three faces instead of five.
  if (calm && spots.length > 3) spots = spots.filter((spot) => spot.id !== 'fern' && spot.id !== 'plum');
  const cast: Cast = {};
  for (const spot of spots) cast[spot.id === 'friend' ? friend : spot.id] = spot;
  return cast;
}
