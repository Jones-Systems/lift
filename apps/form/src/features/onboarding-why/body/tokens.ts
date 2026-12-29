// Every colour, size and duration of the 3D person. The clothes are oat, taupe and stone, so the person stands clear of a
// deep green page and still holds on paper.
export const look = {
  skin: '#c09279', skinWarm: '#ab6a56', lip: '#a06a5e', hair: '#544b44', hairGrey: '#aba59c', brow: '#544a42', eye: '#3a302b', eyeWhite: '#ddd5cb',
  shirt: '#beb29b', trousers: '#7f7567', shoe: '#aaa294', sole: '#d0cabc', lace: '#8f897d',
  /** The one tone `focus` lays over the main muscles. */ focus: '#2f8a6c',
  iron: '#474d4a', handle: '#a39f96', bench: '#5a625f', wood: '#b0906b', seat: '#b9ad98', worktop: '#b0906b', cabinet: '#86917f', gap: '#5b665a', band: '#a8755c', towel: '#cfc8ba', door: '#93998a',
  shadow: '#16302c', shade: 0.4,
} as const;
export type Look = { readonly [K in keyof typeof look]: (typeof look)[K] extends number ? number : string };

export const stage = {
  /** One repetition is played at this share of the file's own pace: easy to follow. */ speed: 0.62,
  /** From one movement to the next, out and in. */ changeMs: 380,
  /** The picture gives way to the live body. */ arriveMs: 260,
  /** Calm changes of position glide this fast instead of jumping. */ settleMs: 420,
  /** A frame later than this is late. Above 33 ms, so a phone that saves power at 30 frames a second stays sharp. */ lateMs: 40,
  turnPerPixel: 0.011, tiltPerPixel: 0.005, tilt: [0.02, 0.6] as const,
  canvasCss: { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y', cursor: 'grab', background: 'transparent' },
} as const;
