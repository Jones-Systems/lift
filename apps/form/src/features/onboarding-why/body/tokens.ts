// Every colour, size and duration of the 3D person. Quiet, natural and the same in every setting, so the page behind can
// be any one tone.
export const look = {
  skin: '#c09279', skinWarm: '#ab6a56', lip: '#a06a5e', hair: '#544b44', hairGrey: '#aba59c', brow: '#544a42', eye: '#3a302b', eyeWhite: '#ddd5cb',
  shirt: '#54705f', trousers: '#2c3534', shoe: '#8d877b', sole: '#d9d3c6', lace: '#b9b2a4',
  /** The one tone `focus` lays over the main muscles. */ focus: '#9fcbb2',
  iron: '#2c3331', handle: '#7d7a73', bench: '#3a4442', wood: '#b0906b', seat: '#c7bdab', worktop: '#b0906b', cabinet: '#c9c2b4',
  shadow: '#16302c', shade: 0.34,
} as const;
export type Look = { readonly [K in keyof typeof look]: (typeof look)[K] extends number ? number : string };

export const stage = {
  /** One repetition is played at this share of the file's own pace: easy to follow. */ speed: 0.62,
  /** From one movement to the next, out and in. */ changeMs: 380,
  /** The picture gives way to the live body. */ arriveMs: 260,
  /** Calm changes of position glide this fast instead of jumping. */ settleMs: 420,
  turnPerPixel: 0.011, tiltPerPixel: 0.005, tilt: [0.02, 0.6] as const,
  layerCss: { position: 'absolute', inset: '0', overflow: 'hidden' },
  canvasCss: { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y', cursor: 'grab', background: 'transparent' },
} as const;
