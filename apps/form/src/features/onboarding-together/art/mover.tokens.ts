// Colours, body sizes and scene geometry for the moving exercise figure. Figure units: the box is `box.w` wide.
import { thread } from '../tokens';

export const box = { w: 240, h: 214, ground: 198 } as const;
export const moverRatio = box.h / box.w;

/** Segment lengths between joints, in figure units. */
export const bone = {
  waist: 20, chest: 28.6, neck: 36, skull: 11.4, upper: 27, fore: 22, palm: 7, thigh: 42.5, shin: 41,
  /** Ball of the foot from the ankle: forward and down. */
  toe: 14, ankle: 8,
} as const;

/** The head is drawn large for detail, then set to an adult size. */
export const headScale = 0.84;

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
    legs: '#37617D', legsFar: '#27485E', legsShade: '#2D536C', legsLight: '#54809B',
    shoe: '#2F5D51', shoeFar: '#21463C', sole: '#F4ECD8', soleFar: '#D9CFB4', sock: '#EFE5CC',
    wrist: ['#E3A62F', '#0B6957'], band: thread.fern, bandFar: '#2C6848',
  },
  sky: {
    skin: '#8A5B41', skinFar: '#643C29', skinShade: '#6F4430', blush: '#BC5C3C', hair: '#2E211B', hairShade: '#1F1612', hairLight: '#4F3C32',
    feature: '#24150F', lip: '#57241C',
    top: thread.sky, topFar: '#34627E', topFarShade: '#294F67', topShade: '#376784', topLight: '#6496B3', under: '#FBF7EA',
    legs: '#C9A871', legsFar: '#9F8252', legsShade: '#B5945D', legsLight: '#DDC08D',
    shoe: '#8A4431', shoeFar: '#6A3325', sole: '#F4ECD8', soleFar: '#D9CFB4', sock: '#EFE5CC',
    wrist: ['#D97445', '#E3A62F'], band: '#EC8758', bandFar: '#C4622F',
  },
  fern: {
    skin: '#F8D3B4', skinFar: '#DDA883', skinShade: '#E5B08C', blush: '#F0926F', hair: '#C9672C', hairShade: '#9F491B', hairLight: '#E08B4C',
    feature: '#4A2C1E', lip: '#BA4E38',
    top: thread.fern, topFar: '#2C6848', topFarShade: '#22533A', topShade: '#317050', topLight: '#62A17D', under: '#FFF3D9',
    legs: '#4E6A78', legsFar: '#384F5B', legsShade: '#425C69', legsLight: '#718B98',
    shoe: '#A9683A', shoeFar: '#82502C', sole: '#F4ECD8', soleFar: '#D9CFB4', sock: '#EFE5CC',
    wrist: ['#E3A62F', '#EC8758'], band: '#E3A62F', bandFar: '#B27C19',
  },
  marigold: {
    skin: '#DEB07F', skinFar: '#B98656', skinShade: '#C4925F', blush: '#D97A4C', hair: '#F4F0E4', hairShade: '#C9C2B0', hairLight: '#FFFFFF',
    feature: '#3E2A1C', lip: '#95442E',
    top: '#E3A62F', topFar: '#B27C19', topFarShade: '#936510', topShade: '#C68B1F', topLight: '#F0BE57', under: '#FBF7EA',
    legs: '#5A6B5E', legsFar: '#414F45', legsShade: '#4D5D51', legsLight: '#7D8E80',
    shoe: '#7A4A33', shoeFar: '#5C3626', sole: '#F4ECD8', soleFar: '#D9CFB4', sock: '#EFE5CC',
    wrist: ['#A04A36', '#467C9B'], band: thread.fern, bandFar: '#2C6848',
  },
  plum: {
    skin: '#BE8158', skinFar: '#93593A', skinShade: '#9D623F', blush: '#D2673F', hair: '#A9503A', hairShade: '#83392A', hairLight: '#C06A52',
    feature: '#3A2015', lip: '#8C3A2B',
    top: '#A9C49A', topFar: '#7F9C70', topFarShade: '#6A865C', topShade: '#8EAB7F', topLight: '#C3D8B7', under: '#C3D8B7',
    legs: '#3A5A54', legsFar: '#28433E', legsShade: '#304E48', legsLight: '#5F7F78',
    shoe: '#C4824A', shoeFar: '#976236', sole: '#F4ECD8', soleFar: '#D9CFB4', sock: '#EFE5CC',
    wrist: ['#EC8758', '#0B6957'], band: '#EC8758', bandFar: '#C4622F',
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
