// What the figure wears and stands on, per light: a deep green shirt, slate trousers, terracotta shoes. Near and far
// limbs are two steps of one colour, so the picture still reads when it is small, dim or seen without glasses.
import type { LightId } from '../tokens';
import type { LayerId } from './solve';

type Prop = 'wood' | 'woodDeep' | 'cushion' | 'wall' | 'wallEdge' | 'mat' | 'floor' | 'mark' | 'seam' | 'frame' | 'stack';
type Colours = Readonly<Record<LayerId | Prop, string>>;

const day: Colours = {
  farLeg: '#2C4757', farShoe: '#8A4632', farArm: '#A76751', farSleeve: '#1C4A40', farWeight: '#34566A',
  neck: '#A76751', torso: '#2F6B5D', head: '#CF9076', hair: '#77756C', ear: '#A76751', eye: '#193D38', smile: '#7A3F2E',
  midBar: '#34566A', midPlates: '#6F9DAE',
  nearLeg: '#46667A', nearShoe: '#B85F43', sole: '#FBF5E6', band: '#3A7A6B', nearArm: '#CF9076', nearSleeve: '#2F6B5D', bar: '#34566A', plates: '#6F9DAE', hand: '#CF9076',
  wood: '#B48657', woodDeep: '#7E5634', cushion: '#6C9060', wall: '#D9C3A0', wallEdge: '#B7976A', mat: '#6C9060', floor: '#193D3824', mark: '#193D3859', seam: '#1C4A40', frame: '#34566A', stack: '#7E5634',
};

export const wear: Readonly<Record<LightId, Colours>> = {
  sunny: day,
  clear: { ...day, floor: '#0A1F1B', mark: '#FFFFFF' },
  evening: {
    ...day, torso: '#5E9C8C', nearSleeve: '#5E9C8C', farSleeve: '#3C7365', seam: '#3C7365', farLeg: '#557488', nearLeg: '#83A3B5', nearShoe: '#D07A5C', farShoe: '#A9553C', hair: '#C0BBAC',
    head: '#D69A80', nearArm: '#D69A80', hand: '#D69A80', neck: '#B27560', farArm: '#B27560', ear: '#B27560',
    bar: '#C3D3D8', midBar: '#C3D3D8', plates: '#A9C6D0', midPlates: '#A9C6D0', farWeight: '#6F9DAE', band: '#7FBBA8', frame: '#9DB9C6', stack: '#C48A38', floor: '#FFF5DA2E', mark: '#FFF5DA59', eye: '#0C211D',
  },
};

export const figureInk = {
  /** Picture outline in clear light, in figure units, and its thinnest size on screen. */
  outline: 2.6, outlineLeast: 1.4,
  seam: 1.3, smile: 1.5, sole: 2.4, band: 4.6, cable: 2.6, mortar: 1.6,
} as const;
