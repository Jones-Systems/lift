// Colors and exact sizes of form review, credits and measurements. Good, a bit off, too far off and too close to call each have a color, a shape and words,
// so nothing depends on telling red from green.
export const looks = {
  good: { fill: '#0b6957', on: '#ffffff', soft: '#f6fbf8', ink: '#0b6957' },
  bit: { fill: '#f2c230', on: '#3d2c00', soft: '#fcf0c8', ink: '#6b4a00' },
  far: { fill: '#c2383c', on: '#ffffff', soft: '#f8e0de', ink: '#9d2f31' },
  close: { fill: '#6d7f7a', on: '#ffffff', soft: '#e9eeec', ink: '#4a665f' },
  unseen: { fill: '#c6d1cd', on: '#193d38', soft: '#e9eeec', ink: '#4a665f' },
  plain: { fill: '#193d38', on: '#ffffff', soft: '#f6fbf8', ink: '#193d38' },
} as const;
export const onFilm = { line: '#ffffff', edge: '#12302bb3', center: '#ffe27a', shade: '#193d3899', words: '#ffffff', record: '#d33a3a' } as const;
export const tape = { body: '#ffd25e', edge: '#b98712', tick: '#3d2c00', ring: '#f2b31b' } as const;

/** The clip's own size, and how thick things are drawn on it. */
export const clip = { width: 540, height: 960, line: 9, edge: 17, joint: 13, ring: 5, center: 5, dash: '4 16', level: '16 12', arrow: 9 } as const;
export const sizes = {
  film: 224, most: 0.56, mostRoomy: 0.44, filmShort: 156, filmRoomy: 200, ratio: 9 / 16, filmRadius: 20,
  mark: 22, markSmall: 18, markIcon: 14, markIconSmall: 12, square: 6, turn: '45deg', tag: { minHeight: 26, borderRadius: 13, gap: 3 }, side: 46, chip: 54,
  play: { width: 52, height: 52, borderRadius: 26 }, part: { height: 6, borderRadius: 3 }, partTap: { minHeight: 52 }, rep: { minHeight: 64 }, repEdge: 2, marks: { minHeight: 22, gap: 3 },
  ring: { width: 104, height: 104, borderRadius: 52, borderWidth: 5 }, ringShort: { width: 68, height: 68, borderRadius: 34, borderWidth: 4 }, dot: { width: 10, height: 10, borderRadius: 5 }, trail: { height: 8, borderRadius: 4 },
  cover: { width: 92, height: 124, borderRadius: 18 }, needle: { width: 4, height: 46, left: '50%', marginLeft: -2, borderRadius: 2 }, thumb: { width: 54, height: 72, borderRadius: 14 }, setup: 250, setupShort: 176, step: { width: 34, height: 34, borderRadius: 17 }, corner: 26, cornerLine: 4, full: { maxWidth: 300 },
  coins: { height: 14, borderRadius: 7 }, pack: { minHeight: 64 }, edge: 2, person: 206, personShort: 170, tape: 92, tapeStep: 11, tick: { small: 16, half: 24, whole: 36, width: 2, wide: 3, needle: 52, number: 58, font: 17 }, band: 7, table: { minWidth: 62 }, row: { minHeight: 34 },
} as const;
/** How long each moment stays, how long a look takes, and the count before filming, in milliseconds or seconds. */
export const times = { hold: { down: 2000, low: 3600, up: 2200 }, look: 3600, ready: 3, wait: 400, stuck: 450 } as const;
