// The few steps the workout needs beyond the shared scales, and the two whole-screen colour changes: the level that rises while
// someone rests, and the room a finished workout is told in.
export const room = { least: 176, short: 128, most: 400, guess: 300, preview: 184 } as const;
export const mark = { rest: 7, now: 16, gap: 3 } as const;
/** How wide someone's own words may run. */
export const bubble = '86%' as const;
export const pour = { from: 8, total: 26 } as const;
export const level = {
  friendly: ['rgba(255,231,179,0)', '#ffe7b3'], clinical: ['rgba(190,209,223,0)', '#bed1df'], night: ['rgba(43,65,82,0)', '#2b4152'],
} as const;
/** How soft the rising edge is, in points. Friendly spreads like light on a wall, clinical is nearly a line. */
export const edge = { friendly: 130, clinical: 26 } as const;
export const finale = {
  friendly: { page: 'linear-gradient(172deg, #ffe3a6 0%, #ffedc6 46%, #fcf6e6 100%)', flat: '#ffedc6', top: '#ffe3a6' },
  clinical: { page: 'linear-gradient(168deg, #1d4a67 0%, #173a52 50%, #12293a 100%)', flat: '#173a52', top: '#1d4a67' },
} as const;
