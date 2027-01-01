// The few sizes and colours the chat adds to Open Mat 3D's own skin and scale.
import { skin, worldPalette } from '../../variants/d/tokens';

export const hue = {
  /** One meaning, everywhere: these are your own words. */ yours: worldPalette.sun.sky[0], yoursInk: skin.ink, edge: skin.quietLip, field: '#ffffff', heed: worldPalette.coral.sky[0], heedInk: '#7a2415', stop: '#a3261a', stopLip: '#771a11',
  facebook: '#1877F2', onFacebook: '#ffffff', google: '#ffffff', googleEdge: '#747775', onGoogle: '#1f1f1f', dim: '#193d3814',
} as const;
export const c = {
  mic: 60, micIcon: 26, field: 60, fieldMost: 132, send: 44, line: 1.5, heavy: 2.5, meter: 5, meterWide: 9, meterGap: 3, rule: 1, mark: 12, face: 44, faceArt: 40, brand: 54, brandIcon: 22, brandRadius: 27, appleWide: 358, appleHigh: 54,
  bar: 5, barGap: 3, bars: 40, wave: 84, waveLeast: 6, tick: 22, underline: 2, column: '48%', heroWords: '78%', wide: 560, coachHigh: 300, hero: 236, heroArt: 210, heroWide: 150, thumb: 54, thumbArt: 64, backTop: 52, gap: 6, heading: 0.94, wordsMost: 4,
} as const;
/** How the sample voice comes in, and how long a silence lasts before we say so. */
export const pace = { beat: 90, calmBeat: 450, letters: 4, silence: 2600, settle: 420 } as const;
