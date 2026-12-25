// Sizes for the live scan, which someone may read from 3 m away or in a mirror. Colours stay the app's own.
// At 3 m, 72 pt capitals are about as tall in the eye as the 20/40 line of an eye chart. Bigger is used when it fits.
export const scan = {
  prompt: { sizes: [96, 88, 80, 72, 64, 56, 48, 40], lineShare: 1.06, maxLines: 3, charShare: 0.56 },
  count: { size: 220, widthShare: 0.58, heightShare: 0.42 },
  /** Share of the space between the top bar and the bottom edge given to the camera. A short phone needs room for the voice switch. */
  camera: { ready: 0.4, readyShort: 0.32, readyLarge: 0.26, running: 0.46, shortRoom: 600, aspectRatio: 3 / 4, radius: 20 },
  action: { minHeight: 56, borderWidth: 2, maxTextScale: 2 },
  outline: { shadow: 6, idle: 2.5, posed: 4, shadowOpacity: 0.55, fillOpacity: 0.18 },
  /** One photo alone is kept small enough that what follows it shows on a small phone. */
  preview: { radius: 16, alone: '56%' },
} as const;
