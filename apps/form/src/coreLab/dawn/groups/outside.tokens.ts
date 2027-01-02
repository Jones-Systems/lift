// Colors and measures for a workout's picture outside Form, and the page around it.
// A picture is drawn 360 units wide. Tall is the shape of a story, square is for a message.
export const out = {
  wide: 360, tall: 640, square: 360,
  /** A story covers this much of a tall picture with its own buttons, so no words ever go there. */
  clear: { top: 84, bottom: 82 }, edge: 26,
  color: {
    ink: '#193d38', soft: '#48645e', onLand: '#ffffff', onLandSoft: '#dcefe7', onLandWarm: '#ffe7ad', paper: '#fffaf0',
    sky: '#c9ecef', skyLow: '#fdf3d8', beam: '#fff8df', ridge: '#f99b6d', hill: '#43998d', land: '#17524f', landLow: '#113f3d', near: '#0d3533', path: '#fff0be', rim: '#fff9e3',
    sun: '#ffce5b', sunTop: '#ffe7a3', sunLow: '#ffb03e', cut: '#fffaf0', stage: '#f4ecd8', stageLow: '#fcfbf7', shadow: '#193d38', markFar: '#5fae9f', markNear: '#a9dccb', markFold: '#7cc4b2',
  },
  /** One pair for each ray, lit side and fold, from ember to gold. Every set keeps its color in all three pictures. */
  warm: [['#ee8455', '#dc6c40'], ['#f8a25c', '#ec8b45'], ['#fdc566', '#f4af4a']],
  sunrise: {
    tall: { x: 180, y: 344, sun: 76, reach: 166, title: 44, lead: 44, from: 474, lines: 2, meta: 18, metaLead: 25, count: 78, unit: 19, words: 30, wordsLead: 34, wordsAt: 112 },
    square: { x: 180, y: 204, sun: 54, reach: 150, title: 31, lead: 32, from: 299, lines: 1, meta: 16, metaLead: 20, count: 56, unit: 15, words: 21, wordsLead: 24, wordsAt: 31 },
    /** How much shorter the light is in a square when words stand above it. */
    under: 34,
  },
  photo: {
    tall: { title: 34, meta: 17, metaLead: 24, words: 21, wordsLead: 26, sun: 38, reach: 98, count: 44 },
    square: { title: 29, meta: 16, metaLead: 21, words: 18, wordsLead: 22, sun: 31, reach: 80, count: 36 },
    veil: 0.82, veilFar: 0.3, cut: 9, cutWords: 8,
  },
  list: {
    tall: { title: 44, top: 122, meta: 18, metaLead: 25, name: 25, disc: 18, dot: 10, row: 96, least: 38, figure: 76, words: 21, wordsLead: 26, number: 20, load: 17 },
    square: { title: 31, top: 50, meta: 16, metaLead: 20, name: 20, disc: 14, dot: 8, row: 68, least: 25, figure: 56, words: 17, wordsLead: 21, number: 16, load: 15.5 },
  },
  page: {
    stage: 300, stageDetails: 262, stageShort: 206, stageTight: 262, guess: 440, guessShort: 250, peek: 26, gap: 14, radius: 18, top: 8, bottom: 20,
    shadow: { opacity: 0.16, radius: 18, y: 8, lift: 6 },
    bar: 52, side: 88, title: 21, titleLead: 26, row: 48, twoLines: 40, gapSmall: 6, gapRow: 10, pill: 24, icon: 44, line: 1.5, lineOn: 2.5, pad: 14, round: 999, way: 62, waySmall: 52, wayMin: 74, wayMinSmall: 64,
    thread: { picture: 132, pad: 16, radius: 20, tail: 6, gap: 10 }, hidden: 1, half: '48%', full: '100%',
    settle: { stiffness: 150, damping: 22, mass: 1 },
  },
} as const;

/** How wide each letter is, in hundredths of its size, from the space onward. A picture's words are fitted with these. */
export const letters = {
  display: [23, 28, 35, 62, 63, 97, 74, 18, 32, 31, 44, 52, 19, 34, 23, 36, 65, 34, 59, 60, 62, 60, 64, 50, 64, 64, 24, 22, 52, 52, 52, 42, 97, 69, 67, 67, 68, 60, 57, 71, 70, 28, 36, 67, 50, 91, 76, 71, 63, 71, 66, 64, 56, 71, 66, 97, 68, 63, 56, 32, 35, 31, 56, 55, 28, 57, 62, 56, 62, 57, 39, 59, 61, 27, 27, 58, 26, 93, 61, 60, 62, 62, 42, 54, 39, 61, 56, 85, 56, 59, 51, 34, 26, 34, 52],
  body: [28, 29, 30, 65, 59, 92, 73, 16, 30, 30, 49, 61, 21, 36, 21, 39, 65, 41, 55, 58, 61, 59, 60, 51, 62, 60, 21, 21, 55, 63, 55, 48, 78, 63, 61, 65, 67, 57, 55, 69, 69, 39, 51, 63, 54, 82, 69, 71, 59, 72, 61, 59, 56, 69, 59, 86, 62, 57, 61, 32, 39, 34, 55, 37, 24, 53, 57, 49, 56, 54, 31, 56, 55, 25, 25, 49, 26, 85, 55, 55, 57, 57, 35, 47, 33, 54, 46, 68, 48, 45, 46, 34, 24, 34, 56],
  bold: [31, 30, 39, 77, 61, 97, 73, 21, 34, 34, 49, 60, 27, 37, 27, 44, 66, 44, 58, 60, 62, 61, 63, 54, 62, 57, 27, 27, 57, 61, 57, 55, 78, 68, 64, 66, 69, 60, 57, 72, 70, 42, 56, 66, 55, 86, 72, 75, 63, 76, 65, 61, 61, 69, 64, 89, 69, 65, 62, 34, 44, 34, 58, 40, 29, 55, 60, 51, 60, 56, 37, 59, 57, 30, 26, 56, 32, 88, 57, 58, 60, 60, 38, 51, 38, 57, 53, 74, 54, 52, 51, 38, 25, 38, 54],
  /** Any letter outside that range, such as one with an accent or from another alphabet. */
  other: 72,
} as const;

/** The drawn stand-in for someone's own photo: a room in the morning, with a mat rolled out. */
export const room = {
  wall: '#d9c3a2', wallLight: '#ecdcbe', wallShade: '#b99d7a', floor: '#b88556', floorLight: '#d9a871', floorLine: '#9c6c42', skirting: '#f0e4cd',
  frame: '#f6ecd9', frameShade: '#cdb693', sky: '#dcecf0', skyLow: '#fbe3bd', tree: '#7f9f84', treeFar: '#a9bfa4', light: '#fff1cb',
  mat: '#3d7f86', matLight: '#5d9fa3', matEdge: '#2a5f68', iron: '#33434a', ironLight: '#5b6d73', ironShine: '#8fa0a3', bottle: '#e08a5f', bottleCap: '#3a4c50',
  pot: '#c96f4b', potShade: '#a9583a', leaf: '#4d7a5a', leafLight: '#75a076', shade: '#5a3d22', stool: '#8d6240', towel: '#f3e9d6', towelFold: '#d9c9ab',
} as const;
