// Colours, body sizes and scene geometry for the moving exercise figure. Figure units: the box is `box.w` wide.
import { thread } from '../tokens';

export const box = { w: 240, h: 214, ground: 198 } as const;
export const moverRatio = box.h / box.w;

/** Segment lengths between joints, in figure units. */
export const bone = {
  waist: 20, chest: 28.6, neck: 36.4, skull: 7.4, upper: 27, fore: 22, palm: 7, thigh: 41, shin: 39,
  /** Ball of the foot from the ankle: forward and down. */
  toe: 14, ankle: 8,
} as const;

/** The far arm and leg sit a touch higher on the page, so both sides read. */
export const depth = { legX: 3, leg: 3, arm: 2 } as const;

export type Wardrobe = Readonly<{
  skin: string; skinFar: string; skinShade: string; blush: string; hair: string; hairShade: string; hairLight: string; feature: string; lip: string;
  top: string; topFar: string; topFarShade: string; topShade: string; topLight: string; under: string;
  legs: string; legsFar: string; legsShade: string; legsLight: string;
  shoe: string; shoeFar: string; sole: string; soleFar: string; sock: string;
  wrist: readonly [string, string]; band: string; bandFar: string;
}>;

/** Skin, hair and tops match the same people in the cast. */
export const wardrobe = {
  coral: {
    skin: '#F5C49C', skinFar: '#DD9D74', skinShade: '#E2A47C', blush: '#EA7B55', hair: '#EBEAE3', hairShade: '#BDBEB2', hairLight: '#FCFBF6',
    feature: '#3B2A20', lip: '#A8432F',
    top: thread.coral, topFar: '#C4592F', topFarShade: '#A84A26', topShade: '#CD5F33', topLight: '#F4946A', under: '#F4946A',
    legs: '#3C6A87', legsFar: '#2A4D66', legsShade: '#315977', legsLight: '#5B8AA6',
    shoe: '#F6B638', shoeFar: '#CC9020', sole: '#FFF9EA', soleFar: '#E3D8BC', sock: '#FFF6DF',
    wrist: [thread.marigold, '#0B6957'], band: thread.fern, bandFar: '#2C6848',
  },
  sky: {
    skin: '#8A5B41', skinFar: '#643C29', skinShade: '#6F4430', blush: '#BC5C3C', hair: '#2E211B', hairShade: '#1F1612', hairLight: '#4F3C32',
    feature: '#24150F', lip: '#57241C',
    top: thread.sky, topFar: '#34627E', topFarShade: '#294F67', topShade: '#376784', topLight: '#6496B3', under: '#FBF7EA',
    legs: '#D9B77E', legsFar: '#AF8F58', legsShade: '#C5A268', legsLight: '#EACD9C',
    shoe: thread.plum, shoeFar: '#7C3727', sole: '#FFF9EA', soleFar: '#E3D8BC', sock: '#FFF6DF',
    wrist: ['#EC8758', thread.marigold], band: '#EC8758', bandFar: '#C4622F',
  },
} as const satisfies Record<string, Wardrobe>;
export type MoverPerson = keyof typeof wardrobe;

export const scene = {
  ground: '#B98A3C', groundFade: 0.17, shadow: '#7A5A22', shadowFade: 0.26,
  mat: '#A9CC9C', matSide: '#7FAE78',
  wood: '#CF9A5F', woodDark: '#AC773F', woodDeep: '#8A5D30', woodLight: '#E8BE8A', cushion: '#5E9C74', cushionLight: '#84B98F',
  wall: '#FFE2B8', wallEdge: '#F1C68F', cabinet: '#E3EFE0', cabinetShade: '#C7DDC2', cabinetLine: '#9DBF9B', fruit: '#EC8758', fruitTwo: '#F6B638', bowl: '#467C9B',
  steel: '#9DB0AE', steelDark: '#5C7672', steelDeep: '#3D5753', steelLight: '#D3DFDC', pad: '#A34E37', padDark: '#823A28', plate: '#F6B638',
  /** Weights, dark enough to read against every outfit, with a gold collar. */
  iron: '#24473F', ironLight: '#4E7A6E', collar: '#F6B638',
  arrow: '#0B6957', knob: '#F6B638',
} as const;

export const ghostFade = 0.22;
/** Below this width the still picture leaves its arrow out. */
export const arrowFrom = 84;
/** Ground covered in one walking loop, and the marks that show it going by. */
export const walk = { travel: 84, marks: 4, from: 34, span: 172 } as const;
/** How far the weight plates rise in a machine for each unit the hands travel. */
export const stackLift = 0.62;
