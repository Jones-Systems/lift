// The few steps the movement page needs beyond the shared scales.
/** Share of the window's height the figure takes, and its limits. From `pin` up the figure stays in place while the rest scrolls; from `wide` up the page has room for its own title. */
export const stage = { share: 0.37, least: 190, most: 380, pin: 620, pinLarge: 780, wide: 380, wideLarge: 460 } as const;
/** One muscle's strip through the rep: the width its name gets, its height, and the ends of the drawing. */
export const strip = { name: 122, nameLarge: 150, height: 34, gap: 14, inset: 2, head: 2, line: 1.5, dash: '3 3', steps: 48 } as const;
export const bead = { dot: 9, number: 26 } as const;
