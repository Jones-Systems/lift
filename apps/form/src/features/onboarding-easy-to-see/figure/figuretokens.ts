// What the figure wears and stands on, per light. Near and far limbs are two steps of one colour, so the picture
// still reads when it is small, dim or seen without glasses.
import type { LightId } from '../tokens';
import type { LayerId } from './solve';

type Prop = 'wood' | 'woodDeep' | 'cushion' | 'wall' | 'wallEdge' | 'mat' | 'floor' | 'mark' | 'seam' | 'frame';

const day: Readonly<Record<LayerId | Prop, string>> = {
  farLeg: '#345E78', farShoe: '#17594C', farArm: '#B4644C', farSleeve: '#93361F', farWeight: '#8F5F12',
  neck: '#B4644C', torso: '#C9502F', head: '#E3A084', bun: '#4A2F1E', hair: '#4A2F1E', ear: '#D48769', cheek: '#E9785A', eye: '#193D38', smile: '#8A3322',
  nearLeg: '#5C9FBC', nearShoe: '#2F8573', sole: '#FFF9E9', band: '#2F8573', nearArm: '#E3A084', nearSleeve: '#C9502F', bar: '#8C5E38', plates: '#F0A23A', hand: '#E3A084',
  wood: '#C48F58', woodDeep: '#8C5E38', cushion: '#65A551', wall: '#DDB77C', wallEdge: '#A87A43', mat: '#65A551', floor: '#193D3826', mark: '#193D3859', seam: '#93361F', frame: '#345E78',
};

export const wear: Readonly<Record<LightId, Readonly<Record<LayerId | Prop, string>>>> = {
  sunny: day,
  clear: { ...day, floor: '#0A1F1B', mark: '#FFFFFF' },
  evening: { ...day, torso: '#DB6540', nearSleeve: '#DB6540', farSleeve: '#A8452B', seam: '#A8452B', frame: '#8FB9CB', farLeg: '#3F738F', nearLeg: '#79B9D2', nearShoe: '#45A591', farShoe: '#2A7566', hair: '#8C5E38', bun: '#8C5E38', floor: '#FFF5DA2E', mark: '#FFF5DA59', eye: '#0C211D', smile: '#8A3322' },
};

export const figureInk = {
  /** Picture outline in clear light, in figure units, and its thinnest size on screen. */
  outline: 3.6, outlineLeast: 1.7,
  seam: 1.9, smile: 2.5, sole: 3.8, band: 6.5, cable: 3.4, mortar: 2.4,
} as const;
