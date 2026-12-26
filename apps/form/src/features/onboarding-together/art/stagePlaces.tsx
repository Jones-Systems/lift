// Who stands where in every scene. Three companies are drawn with equal care: a friend, a group, and one person who
// fills the picture alone.
import type { PersonId } from './castArt';
import type { Spot } from './cast.tokens';

type Company = 'friend' | 'group' | 'solo' | null;
export type Cast = Partial<Record<PersonId, Spot>>;

/** The group photo: three in front, two standing behind them, one with an arm round the woman in the middle. */
const photo: readonly Spot[] = [
  { id: 'fern', x: 0.125, size: 1, z: 3, pose: 'rest', line: 226, tilt: 3 },
  { id: 'sky', x: 0.315, size: 1.02, z: 1, pose: 'hug', side: 'right', line: 292, tilt: 2 },
  { id: 'coral', x: 0.51, size: 1.05, z: 4, pose: 'rest', line: 232, tilt: -2, held: ['sky', 'right'] },
  { id: 'marigold', x: 0.7, size: 1.01, z: 1, pose: 'rest', line: 284, tilt: -2 },
  { id: 'plum', x: 0.88, size: 1, z: 3, pose: 'rest', line: 222, tilt: -3 },
];
/** Three people, for a low picture or the calmer look. */
const three: readonly Spot[] = [
  { id: 'sky', x: 0.22, size: 1.06, z: 2, pose: 'hug', side: 'right', line: 252, tilt: 3 },
  { id: 'coral', x: 0.5, size: 1.1, z: 4, pose: 'rest', line: 230, tilt: -2, held: ['sky', 'right'] },
  { id: 'plum', x: 0.79, size: 1.06, z: 3, pose: 'rest', line: 238, tilt: -3 },
];

const lean = (id: Spot['id'], x: number, size: number, dip: number, more: Partial<Spot> = {}): Spot => ({ id, x, size, dip, z: 3, pose: 'lean', ...more });
const stand = (id: Spot['id'], x: number, size: number, line: number, more: Partial<Spot> = {}): Spot => ({ id, x, size, line, z: 1, pose: 'rest', ...more });

const alone = {
  front: [lean('coral', 0.5, 1, 58, { tilt: -2 })],
  read: [lean('coral', 0.49, 1, 66, { gaze: 'down', tilt: 2 })],
  aside: [lean('coral', 0.49, 1, 60, { gaze: 'right', tilt: 2 })],
  mug: [lean('coral', 0.51, 1, 62, { gaze: 'left', side: 'left', tilt: -1 })],
  kind: [lean('coral', 0.49, 1, 64, { mood: 'kind', gaze: 'down', tilt: 3 })],
  thanks: [stand('coral', 0.5, 1, 262, { z: 3, pose: 'chest', side: 'right', tilt: 2 })],
} as const satisfies Record<string, readonly Spot[]>;

const pair = {
  close: [lean('coral', 0.31, 0.94, 56, { tilt: 3, side: 'left' }), lean('friend', 0.69, 0.94, 52, { z: 2, tilt: -3 })],
  chat: [lean('coral', 0.3, 0.94, 54, { gaze: 'right', side: 'left' }), lean('friend', 0.7, 0.94, 58, { z: 2, gaze: 'left' })],
  read: [lean('coral', 0.33, 0.96, 64, { gaze: 'down', tilt: 2, side: 'left' }), lean('friend', 0.7, 0.92, 50, { z: 2, gaze: 'left', tilt: -1 })],
  peer: [lean('coral', 0.3, 0.92, 50, { gaze: 'right', tilt: 2, side: 'left' }), lean('friend', 0.69, 0.95, 62, { z: 4, gaze: 'down', tilt: -2 })],
  arm: [
    stand('coral', 0.35, 0.95, 256, { z: 3, tilt: 3, held: ['friend', 'left'] }),
    stand('friend', 0.67, 0.93, 258, { z: 2, pose: 'hug', side: 'left', tilt: -3 }),
  ],
  kind: [
    stand('coral', 0.35, 0.94, 254, { z: 3, tilt: 3, gaze: 'down', mood: 'kind', held: ['friend', 'left'] }),
    stand('friend', 0.67, 0.92, 256, { z: 2, pose: 'hug', side: 'left', tilt: -4, gaze: 'down', mood: 'kind' }),
  ],
  hello: [stand('coral', 0.3, 0.94, 256, { z: 3, tilt: 2 }), stand('friend', 0.66, 0.92, 258, { z: 2, pose: 'wave', side: 'right', tilt: -2 })],
} as const satisfies Record<string, readonly Spot[]>;

// Five faces side by side with every face in view; the two rows only differ in height.
const crowd = {
  close: [
    lean('fern', 0.13, 0.7, 50, { side: 'left', tilt: 3 }), stand('sky', 0.297, 0.72, 262, { tilt: 1 }),
    lean('coral', 0.49, 0.75, 58, { z: 4 }), stand('marigold', 0.688, 0.72, 264, { tilt: -1 }), lean('plum', 0.885, 0.7, 52, { tilt: -3 }),
  ],
  read: [
    lean('sky', 0.125, 0.7, 52, { side: 'left', gaze: 'right', tilt: 2 }), stand('fern', 0.295, 0.72, 254, { gaze: 'down' }),
    lean('coral', 0.49, 0.75, 64, { z: 4, gaze: 'down', tilt: 2 }), stand('plum', 0.69, 0.72, 260, { gaze: 'left' }), lean('marigold', 0.885, 0.7, 54, { gaze: 'left', tilt: -2 }),
  ],
  chat: [
    lean('sky', 0.125, 0.7, 52, { side: 'left', gaze: 'right', tilt: 2 }), stand('fern', 0.295, 0.72, 254, { gaze: 'right' }),
    lean('coral', 0.49, 0.75, 56, { z: 4, gaze: 'left' }), stand('marigold', 0.688, 0.72, 262, { gaze: 'left' }), lean('plum', 0.885, 0.7, 50, { gaze: 'left', tilt: -2 }),
  ],
  kind: [
    lean('fern', 0.13, 0.7, 54, { side: 'left', tilt: 3, gaze: 'down', mood: 'kind' }), stand('sky', 0.297, 0.72, 260, { pose: 'hug', side: 'right', tilt: 2, gaze: 'down', mood: 'kind' }),
    lean('coral', 0.49, 0.75, 60, { z: 4, gaze: 'down', tilt: 2, mood: 'kind', held: ['sky', 'right'] }),
    stand('marigold', 0.688, 0.72, 262, { tilt: -2, gaze: 'down', mood: 'kind' }), lean('plum', 0.885, 0.7, 54, { tilt: -4, gaze: 'down', mood: 'kind' }),
  ],
  /** Arms round each other in the middle, the others close at the sides. */
  arm: [
    stand('fern', 0.12, 0.7, 250, { z: 3, tilt: 3 }), stand('sky', 0.3, 0.73, 266, { pose: 'hug', side: 'right', tilt: 2 }),
    stand('coral', 0.49, 0.76, 254, { z: 4, tilt: -1, held: ['sky', 'right'] }), stand('marigold', 0.69, 0.73, 266, { tilt: -2 }), stand('plum', 0.88, 0.7, 250, { z: 3, tilt: -3 }),
  ],
} as const satisfies Record<string, readonly Spot[]>;

/** The calmer look shows three of the group, larger. */
const trio = {
  close: [lean('sky', 0.18, 0.86, 54, { side: 'left', tilt: 3 }), lean('coral', 0.5, 0.9, 60, { z: 4 }), lean('plum', 0.82, 0.86, 56, { tilt: -3 })],
  read: [lean('sky', 0.18, 0.86, 52, { side: 'left', gaze: 'right' }), lean('coral', 0.49, 0.9, 66, { z: 4, gaze: 'down', tilt: 2 }), lean('plum', 0.82, 0.86, 58, { gaze: 'left' })],
  chat: [lean('sky', 0.17, 0.86, 56, { side: 'left', gaze: 'right' }), lean('coral', 0.51, 0.9, 58, { z: 4, gaze: 'left' }), lean('plum', 0.83, 0.86, 54, { gaze: 'left' })],
  kind: [
    stand('sky', 0.2, 0.84, 254, { z: 2, pose: 'hug', side: 'right', tilt: 3, gaze: 'down', mood: 'kind' }),
    lean('coral', 0.5, 0.9, 62, { z: 4, gaze: 'down', tilt: -1, mood: 'kind', held: ['sky', 'right'] }), lean('plum', 0.82, 0.86, 56, { tilt: -4, gaze: 'down', mood: 'kind' }),
  ],
  arm: [
    stand('sky', 0.2, 0.85, 262, { z: 2, pose: 'hug', side: 'right', tilt: 2 }), stand('coral', 0.5, 0.9, 252, { z: 4, tilt: -1, held: ['sky', 'right'] }),
    stand('plum', 0.8, 0.86, 254, { z: 3, tilt: -3 }),
  ],
} as const satisfies Record<string, readonly Spot[]>;

type Scene = 'welcome' | 'company' | 'sharing' | 'note' | 'goal' | 'experience' | 'week' | 'place' | 'care' | 'feel' | 'look' | 'plan' | 'invite' | 'keep' | 'door' | 'cheer';
/** Arrangement for each scene: alone, with a friend, in a group. */
const plan: Record<Scene, readonly [keyof typeof alone, keyof typeof pair, keyof typeof crowd]> = {
  welcome: ['front', 'close', 'close'],
  company: ['front', 'close', 'close'],
  sharing: ['mug', 'chat', 'chat'],
  note: ['read', 'read', 'read'],
  goal: ['aside', 'peer', 'close'],
  experience: ['front', 'chat', 'chat'],
  week: ['read', 'read', 'read'],
  place: ['mug', 'arm', 'close'],
  care: ['kind', 'kind', 'kind'],
  feel: ['front', 'peer', 'read'],
  look: ['aside', 'read', 'close'],
  plan: ['thanks', 'arm', 'arm'],
  invite: ['front', 'hello', 'close'],
  keep: ['mug', 'arm', 'close'],
  door: ['front', 'arm', 'arm'],
  cheer: ['thanks', 'arm', 'arm'],
};

export function places(scene: Scene, company: Company, friend: PersonId, few: boolean): Cast {
  const [solo, duo, five] = plan[scene];
  let spots: readonly Spot[] = (few ? trio : crowd)[five];
  if (scene === 'welcome' || (scene === 'cheer' && company === 'group')) spots = few ? three : photo;
  else if (company === 'solo') spots = alone[solo];
  else if (company === 'friend') spots = pair[duo];
  const cast: Cast = {};
  for (const spot of spots) cast[spot.id === 'friend' ? friend : spot.id] = spot;
  return cast;
}
