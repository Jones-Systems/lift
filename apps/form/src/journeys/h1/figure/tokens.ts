// The paint of the one 3D person, by the light it stands in. Everyday clothes, skin, steel, and the stage behind it when a screen asks for one.
export const STAGE = { friendly: ['#fbeccb', '#f6dfae'], clinical: ['#f3f7fa', '#ccd9e4'], night: ['#2a3a49', '#18242f'] } as const;
export const CLOTHES = {
  friendly: { shirt: '#2f7f72', legs: '#33474f', shoe: '#cbbfa9', sole: '#fbf7ee', hair: '#3f322c' },
  clinical: { shirt: '#6b90aa', legs: '#2d4153', shoe: '#93a9ba', sole: '#f7fafc', hair: '#33363c' },
  night: { shirt: '#7fa9c5', legs: '#3d566a', shoe: '#8ba2b4', sole: '#e9f0f5', hair: '#2a2d33' },
} as const;
export const SKIN = { friendly: '#c98e6f', clinical: '#c3957c', night: '#c3957c', eye: '#4b3a33' } as const;
export const BODY = { friendly: '#d9d2c6', clinical: '#c9d3db', night: '#8f9ba7' } as const;
export const STEEL = { person: { friendly: '#5d6a66', clinical: '#5d7384', night: '#5d7384' }, muscle: '#5d7384' } as const;
/** The light a clothed figure gives when a set is logged. */
export const ANSWER = { friendly: '#35a58f', clinical: '#6fa9d0', night: '#9fd0ee' } as const;
/** The keyboard's ring round a figure that turns. It lies inside the picture, which may reach the side of the screen. */
export const RING = { round: 22, inset: -6 } as const;
export const FLOOR = { friendly: '#5b4316' } as const;
/** Working and helping muscles from their quiet moments to their hardest, and the light they give off. Lightness only falls, so the order survives without colour. */
export const EFFORT = {
  friendly: { main: ['#f2a07c', '#d65a33', '#93300f'], help: ['#83c0b5', '#2f8f80', '#0b5a4c'], halo: ['#ef6a3c', '#2f9c8a'] },
  clinical: { main: ['#ee8f78', '#cb4327', '#8c1f0e'], help: ['#8badc8', '#43769e', '#1b4767'], halo: ['#e4512f', '#4a83ae'] },
  night: { main: ['#ffa48f', '#ea6244', '#a93019'], help: ['#93bcdc', '#5089b6', '#215a84'], halo: ['#ff6a48', '#5b9ccd'] },
} as const;
