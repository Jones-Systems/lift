// The few steps the movement page needs beyond the shared scales.
/** Share of the window's height the figure takes, and its limits. From `pin` up the figure stays in place while the rest scrolls; from `wide` up the page has room for its own title. */
export const stage = { share: 0.37, least: 190, most: 380, pin: 620, pinLarge: 780, wide: 380, wideLarge: 460 } as const;
/** One muscle's strip through the rep: the width its name gets, its height, and the ends of the drawing. */
export const strip = { name: 122, nameLarge: 150, height: 34, gap: 14, inset: 2, head: 2, steps: 48 } as const;
/** How a curve is drawn, by what it rests on: a full line, long dashes, or dots, each on a paler ground than the last. */
export const curve = { measured: { line: 1.5, dash: undefined, fill: 1 }, calculated: { line: 1.5, dash: '8 4', fill: 0.72 }, estimated: { line: 2.2, dash: '0.1 4.4', fill: 0.42 } } as const;
export const key = { width: 30, height: 16, fill: 0.4 } as const;
export const bead = { dot: 9, number: 26 } as const;
