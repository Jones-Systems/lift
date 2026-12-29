/** How far apart the feet stand, in hip widths, and how far they turn out, in degrees. */
export const feet = { squat: { width: 1.6, toeOut: 14 }, press: { width: 1.7, toeOut: 8 }, row: { width: 1.3, toeOut: 6 } };
/** Where free arms go, in degrees: at the start and the far end of the rep, or held. */
export const arms = {
  reach: { mode: 'free', elevation: [14, 78], plane: [40, 84], bend: [16, 14], pronation: [80, 84], rotation: 0 },
  goblet: { mode: 'free', elevation: 34, plane: 88, bend: 112, pronation: 60, rotation: -34 },
  row: { mode: 'free', elevation: [60, 9], plane: [90, 60], bend: [6, 68], pronation: 88, rotation: 0 },
  lean: { mode: 'free', elevation: 80, plane: 88, bend: 12, pronation: 172, rotation: 0 },
  loose: { mode: 'free', elevation: 9, plane: 20, bend: 14, pronation: 84 },
} satisfies Record<string, { mode: 'free'; elevation: number | [number, number]; plane: number | [number, number]; bend: number | [number, number]; pronation: number | [number, number]; rotation?: number }>;
/** A mat under the back, in metres. */
export const mat = { height: 0.035 };
