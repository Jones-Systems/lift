// Open Mat 3D: the friendlier skin. Open Mat's own ink, green, sun and aqua, turned up, plus the colour worlds the body
// moves in. Type, spacing and control sizes stay Open Mat's (see features/shared/tokens). Every visual value of this
// variant lives here.

/** The clothes and materials of the 3D body. They come from Open Mat's paper figure: yellow top, blue bottoms, dark shoes. */
export const bodyPalette = {
  main: ['#ff8d7c', '#ff4b55', '#e0123f'], help: ['#6fd6d2', '#1fb0b6', '#077f8f'], halo: ['#ff3b54', '#14b8c4'],
  skin: '#d99a78', blush: '#e8826a', hair: '#3b2a2c', face: '#2b2326',
  top: '#ffd062', trim: '#fff6df', shorts: '#3f74a3', sock: '#fffaf0', shoe: '#ff7a59', sole: '#fffaf0',
  shadeTint: '#b98a93', shadow: '#1d4a55', shade: 0.3,
  steel: '#dfe7ea', plate: '#2c5a63', plateInner: '#ffd062', bench: '#2c5a63',
} as const;

export type WorldId = 'aqua' | 'sun' | 'coral' | 'leaf' | 'sky';
/** One colour world per kind of movement. */
export const worldPalette = {
  aqua: { sky: ['#c4eef0', '#a5e2e6'], disc: '#e6fafa', mat: '#2fa9b2', matEdge: '#1f8791' },
  sun: { sky: ['#ffe9ac', '#ffdb85'], disc: '#fff6da', mat: '#f2a62c', matEdge: '#cf8618' },
  coral: { sky: ['#ffd9cc', '#ffc4b2'], disc: '#fff0ea', mat: '#ef7f63', matEdge: '#cd6249' },
  leaf: { sky: ['#d3f0d0', '#b5e3b6'], disc: '#effbec', mat: '#4aa86a', matEdge: '#338650' },
  sky: { sky: ['#d5e6fb', '#b9d4f6'], disc: '#eef5fe', mat: '#5b8fd6', matEdge: '#4272b3' },
} as const;
/** The disc while you rest: a sun that sets. */
export const sunset = '#ffbe3d';

/** The page round the worlds. */
export const skin = {
  paper: '#fffaf0', panel: '#fffdf8', ink: '#193d38', soft: '#4c6a63', line: '#eee4d0', cream: '#fff1d2',
  action: '#0f7a63', actionLip: '#095646', onAction: '#ffffff',
  quiet: '#e4f4ee', quietLip: '#c5e2d7', sun: '#ffd062', sunLip: '#eab236', sunInk: '#5b3d00', coral: '#ff7a59',
  main: '#e0123f', help: '#077f8f', scrim: '#193d3873', glass: '#ffffffd9', clear: '#ffffff00', homeBar: '#193d38',
  crew: ['#ffb39c', '#ffd062', '#a5dfe2', '#b5e3b6', '#e9e0d0'], coralLand: '#ffd9cc',
  /** Paper bits thrown when a workout is saved. */
  confetti: ['#ff7a59', '#ffd062', '#2fa9b2', '#4aa86a', '#5b8fd6'],
} as const;

/** Sizes and shapes this skin adds to Open Mat's own scale. */
export const k = {
  stage: { today: 0.5, workout: 0.5, moves: 0.47, progress: 0.4, plan: 0.3, done: 0.52, roomy: 0.42, least: 230 },
  hill: 30, hillLip: 2, head: 96,
  gutter: 22, target: 48, lip: 5, button: 58, buttonSmall: 46, radius: 30, blob: 26,
  pebble: 46, bubble: 52, thumb: 62, thumbArt: 78, thumbRow: 72, gridArt: 104, coach: 44,
  step: 48, dot: 12, stack: 42, stackHigh: 30, stackGap: 5, tabHigh: 62, tabBlob: 54, tabBlobHigh: 36, icon: 24, iconSmall: 18, play: 44,
  bit: 11, bitLong: 17, sheetTop: 28, meter: 8, shorthandWide: 96, stroke: 2.5, hair: 1.5, credit: 0.82, pressed: 0.94, faded: 0.45,
  legBase: 1.4, say: '86%', row: 54, rowSpot: 42, rowArt: 52, crew: 34, crewLap: -7, crewBig: 58, weekTop: 100, startStage: 0.32,  tourMs: 9000, greeting: 48, todaySpot: 50, todayArt: 64, meet: 42, planTop: 210, planArt: 130, planArtHigh: 190, coachBig: 92, coachFace: 84, grid: 108, record: 60, drop: 60, hintMs: 6000, swipe: 24, timer: 38, restPage: 92, nextSpot: 66, nextArt: 84, pick: 84, pickSpot: 60, pickArt: 76, partySpot: 46, partyArt: 58, confetti: 460, confettiMs: 2300, mark: 30, markNow: 36, stepDot: 9, stepNow: 13, chip: 40, stagger: 55, rise: 26, week: 38, unit: 34, unitGap: 4, pageDot: 8, small: 0.6, avatar: 46,
} as const;

/** How the live stage sits in its box and changes from one colour world to the next. The styles are plain CSS (web only). */
export const stage = {
  worldMs: 460, disc: 0.4, discTall: 0.5,
  /** During a rest the disc shrinks to a sun beside the body and sinks from `sunTop` by `sunFall`, in shares of the room. */
  sunX: 0.27, sunTop: -0.3, sunFall: 0.66, /** How far below its middle the land starts. */ ground: 0.2, sunShrink: 0.62, /** How much the sun grows with a breath in. */ breath: 0.07,
  tagTop: 6, tagBottom: 46, /** The turn and pause buttons stand here, up from the foot of the stage and in from the right. */ tagButtons: 144, tagAside: 56,
  layerCss: { position: 'absolute', inset: '0', overflow: 'hidden' },
  canvasCss: { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y', cursor: 'grab' },
} as const;

/** Name tags on the body, as plain CSS (web only). */
export const tagStyle = {
  margin: 12, high: 30, step: 37, lift: 34, bend: 22, pop: 1.07, dotRadius: '4.5', lineColour: '#ffffff', lineWidth: '2.5', ink: '#193d38', onColour: '#ffffff',
  layer: { position: 'absolute', inset: '0', pointerEvents: 'none' },
  lines: { position: 'absolute', inset: '0', width: '100%', height: '100%', overflow: 'visible' },
  pill: { position: 'absolute', left: '0', top: '0', height: '30px', padding: '0 13px', borderRadius: '15px', background: '#ffffff', overflow: 'hidden', whiteSpace: 'nowrap', transition: 'color 140ms, opacity 160ms', boxShadow: '0 2px 8px #193d3824' },
  fill: { position: 'absolute', inset: '0', transformOrigin: '0 50%', transform: 'scaleX(0)', transition: 'transform 240ms cubic-bezier(.16,1,.3,1)' },
  text: { position: 'relative', font: '600 14px/30px AtkinsonNext600, sans-serif' },
} as const;
