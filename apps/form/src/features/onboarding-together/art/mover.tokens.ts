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
    skin: '#E6BD9F', skinFar: '#C19174', skinShade: '#CD9E80', blush: '#EA7B55', hair: '#C5C4BD', hairShade: '#9C9D96', hairLight: '#DEDDD7',
    feature: '#3B2A20', lip: '#A8432F',
    top: '#B4623F', topFar: '#97502F', topFarShade: '#784026', topShade: '#97502F', topLight: '#BC704E', under: '#BC704E',
    legs: '#37617D', legsFar: '#27485E', legsShade: '#2D536C', legsLight: '#54809B',
    shoe: '#2F5D51', shoeFar: '#21463C', sole: '#F4ECD8', soleFar: '#D9CFB4', sock: '#EFE5CC',
    wrist: ['#C9B48A', '#3F5F54'], band: thread.fern, bandFar: '#2F4F3E',
  },
  sky: {
    skin: '#82593F', skinFar: '#5F3F2D', skinShade: '#684531', blush: '#BC5C3C', hair: '#2E2825', hairShade: '#211C1A', hairLight: '#524A45',
    feature: '#24150F', lip: '#57241C',
    top: '#4D6B7D', topFar: '#3D5767', topFarShade: '#2F4452', topShade: '#3D5767', topLight: '#5D7A8C', under: '#ECE5D7',
    legs: '#C9A871', legsFar: '#9F8252', legsShade: '#B5945D', legsLight: '#DDC08D',
    shoe: '#8A4431', shoeFar: '#6A3325', sole: '#F4ECD8', soleFar: '#D9CFB4', sock: '#EFE5CC',
    wrist: ['#C9B48A', '#3F5F54'], band: thread.fern, bandFar: '#2F4F3E',
  },
  fern: {
    skin: '#EBCBB3', skinFar: '#C89B81', skinShade: '#D4A98E', blush: '#F0926F', hair: '#8E5A3E', hairShade: '#6D432E', hairLight: '#A67556',
    feature: '#4A2C1E', lip: '#BA4E38',
    top: '#5A7359', topFar: '#485E48', topFarShade: '#374938', topShade: '#485E48', topLight: '#698167', under: '#EFE6D4',
    legs: '#4E6A78', legsFar: '#384F5B', legsShade: '#425C69', legsLight: '#718B98',
    shoe: '#A9683A', shoeFar: '#82502C', sole: '#F4ECD8', soleFar: '#D9CFB4', sock: '#EFE5CC',
    wrist: ['#C9B48A', '#8A5C46'], band: thread.marigold, bandFar: '#A07C3E',
  },
  marigold: {
    skin: '#D6B08B', skinFar: '#AF8663', skinShade: '#BB916C', blush: '#D97A4C', hair: '#E1DDD3', hairShade: '#B9B3A6', hairLight: '#F1EEE7',
    feature: '#3E2A1C', lip: '#95442E',
    top: '#BD9650', topFar: '#A07C3E', topFarShade: '#7D602F', topShade: '#A07C3E', topLight: '#C5A263', under: '#F0EADC',
    legs: '#5A6B5E', legsFar: '#414F45', legsShade: '#4D5D51', legsLight: '#7D8E80',
    shoe: '#7A4A33', shoeFar: '#5C3626', sole: '#F4ECD8', soleFar: '#D9CFB4', sock: '#EFE5CC',
    wrist: ['#C9B48A', '#3F5F54'], band: thread.fern, bandFar: '#2F4F3E',
  },
  plum: {
    skin: '#B98863', skinFar: '#8E6245', skinShade: '#9A6C4C', blush: '#D2673F', hair: '#955B49', hairShade: '#774638', hairLight: '#A9725F',
    feature: '#3A2015', lip: '#8C3A2B',
    top: '#B3BBA6', topFar: '#969F88', topFarShade: '#757E68', topShade: '#969F88', topLight: '#BFC5B3', under: '#BFC5B3',
    legs: '#3A5A54', legsFar: '#28433E', legsShade: '#304E48', legsLight: '#5F7F78',
    shoe: '#C4824A', shoeFar: '#976236', sole: '#F4ECD8', soleFar: '#D9CFB4', sock: '#EFE5CC',
    wrist: ['#C9B48A', '#3F5F54'], band: thread.fern, bandFar: '#2F4F3E',
  },
} as const satisfies Record<string, Wardrobe>;
export type MoverPerson = keyof typeof wardrobe;

export const scene = {
  ground: '#B98A3C', groundFade: 0.17, shadow: '#7A5A22', shadowFade: 0.26,
  mat: '#A9CC9C', matSide: '#7FAE78',
  wood: '#CF9A5F', woodDark: '#AC773F', woodDeep: '#8A5D30', woodLight: '#E8BE8A', cushion: '#5E9C74', cushionLight: '#84B98F',
  wall: '#EFE4CE', wallEdge: '#D9C5A0', cabinet: '#E3EFE0', cabinetShade: '#C7DDC2', cabinetLine: '#9DBF9B', fruit: thread.coral, fruitTwo: thread.marigold, bowl: thread.sky,
  steel: '#9DB0AE', steelDark: '#5C7672', steelDeep: '#3D5753', steelLight: '#D3DFDC', pad: '#A34E37', padDark: '#823A28', plate: thread.marigold,
  /** Weights, dark enough to read against every outfit, with a gold collar. */
  iron: '#24473F', ironLight: '#4E7A6E', collar: thread.marigold,
  arrow: '#0B6957', knob: thread.marigold,
} as const;

export const ghostFade = 0.22;
/** Below this width the still picture leaves its arrow out. */
export const arrowFrom = 84;
/** Ground covered in one walking loop, and the marks that show it going by. */
export const walk = { travel: 84, marks: 4, from: 34, span: 172 } as const;
/** How far the weight plates rise in a machine for each unit the hands travel. */
export const stackLift = 0.62;
