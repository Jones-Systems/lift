// Sizes, colours and springs for Report a problem: the miniature of the screen someone came from, the paper pieces they pick and
// the letter that goes. Colours come from the friendly set; `npm run check:tokens` scans the views and skips token modules.
import { hill } from '../friendly/bug-tokens';
import { friendly } from '../friendly/tokens';
import { t } from '../tokens';

const c = friendly.color;
/** How far a page slides in behind the hill's crest. */
const tuck = 26;

export const report = {
  /** Smallest text anywhere, the drawn screen included. */
  minText: 13,
  top: 12,
  /** Height of step 1's heading before it has been measured: two lines and the help under them. */
  headGuess: 96,
  topTight: 8,
  /** The ladybug never flies higher than this, however far a page is scrolled. */
  minCeiling: 8,
  /** Air above a piece that is brought into view. */
  revealTop: 8,
  gap: 12,
  gapWide: 18,
  gapShort: 10,
  /** Extra air around the letter on a tall screen. */
  tallScreen: 780,
  gapTall: 26,
  gapTight: 8,
  hair: 4,
  /** Shorter than this (iPhone SE class), pictures step down a size. */
  shortScreen: 700,
  /** A title beside Back steps down a size below this width, so it stays on one line. */
  headWidth: 385,

  /**
   * The hill: how far a page slides in behind its crest, the room at the page's foot that keeps its last line clear of the mist, and
   * the ladybug's size while it waits there.
   */
  hill: { tuck, clear: tuck + hill.mist.reach + 4, bug: 40 },

  /** Page light and the paper shapes in it. */
  sky: {
    light: [[0, c.dawn, 1], [0.55, c.day, 1], [1, c.day, 1]] as const,
    sun: { r: 78, ring: 112, right: -92, top: -84 },
    ringOpacity: 0.5,
    cloudWidth: 480, cloudHeight: 180, cloudLeft: -14, cloudTop: 96, cloudOpacity: 0.8,
    /** How far each layer moves per step, so going on feels like travelling. */
    sunDrift: 14, cloudDrift: 30, hillDrift: 54,
    hillLeft: '-6%', hillWidth: '150%', hillHeight: 360,
  },

  /**
   * The miniature, in its own units: a phone screen `width` × `height`, drawn at scale k. Every part's box is also its touch
   * area, so `minScale` is where the lowest box (60) still gives a 48-point target.
   */
  mini: {
    width: 300, height: 452, maxScale: 1.12, minScale: 0.8,
    /** Height the figure's panel may gain on a tall screen, or give up on a short one. */
    maxSpare: 80, minSpare: -26,
    tilt: -2.2,
    side: 26, sideTight: 20,
    radius: 38, rim: 5,
    timer: { x: 208, y: 8, w: 80, h: 80 },
    figure: { x: 14, y: 92, w: 272, h: 154 },
    sets: { x: 14, y: 250, w: 272, h: 62 },
    weight: { x: 14, y: 314, w: 272, h: 62 },
    button: { x: 14, y: 378, w: 272, h: 60 },
    titleX: 22, titleY: 22, titleSize: 23, metaSize: 15, titleGap: 2,
    ring: 72, ringWidth: 9, timeSize: 18,
    panelRadius: 26, figureSize: 158, figureDrop: 6,
    stone: 38, stoneGap: 6, stoneText: 17, bridge: 14, bridgeHeight: 6, stoneRing: 3,
    pillHeight: 46, pillText: 21, pillUnit: 15, pillGap: 10, pillRadiusA: 22, pillRadiusB: 17,
    doneHeight: 50, doneText: 19, doneRadius: 25,
    chosenWidth: 3, chosenInset: 2,
  },

  /** Where the ladybug lands on each part, in miniature units, and how far left its name tag may start. */
  perch: {
    timer: { x: 236, y: 15 },
    figure: { x: 176, y: 94 },
    sets: { x: 252, y: 254 },
    weight: { x: 252, y: 320 },
    button: { x: 252, y: 385 },
  },
  tag: { bug: 42, paddingX: 14, paddingY: 6, radius: 18, tail: 9, tailBottom: '40%', gap: 1, sink: 15, margin: 12, from: 0.55 },

  /** A cut-out picture of one part, used on the later steps. */
  picture: { width: 142, height: 122, widthTight: 106, heightTight: 90, tilt: -1, bug: 40, bugX: 0.78, bugY: 6, rise: 22, riseShort: 8, artScale: 1.05, artScaleTight: 0.84,
    /** Large text in a narrow column: the words need the room more. */
    widthSmall: 88, heightSmall: 80, artScaleSmall: 0.7,
    /** Size it sets off at from the miniature. */
    fromWidth: 84 },
  /** On the letter the picture is its stamp: a size smaller, in the corner a stamp goes in. */
  stamp: { width: 118, height: 106, widthTall: 136, heightTall: 122, artScaleTall: 1.06, widthTight: 98, heightTight: 90, tilt: 1, artScale: 0.96, artScaleTight: 0.82, widthSmall: 84, heightSmall: 78, artScaleSmall: 0.68 },
  pictureRadius: { borderTopLeftRadius: 30, borderTopRightRadius: 24, borderBottomRightRadius: 32, borderBottomLeftRadius: 22 },

  head: { gap: 8, backShift: -10 },

  phrase: {
    minHeight: 50, paddingX: 18, paddingY: 12, gap: 10, icon: 18,
    /** Paper tilts, words stay level. Each piece is cut a little differently. */
    tilts: [-1.4, 1.2, -0.8],
    cuts: [
      { borderTopLeftRadius: 26, borderTopRightRadius: 20, borderBottomRightRadius: 27, borderBottomLeftRadius: 19 },
      { borderTopLeftRadius: 19, borderTopRightRadius: 27, borderBottomRightRadius: 21, borderBottomLeftRadius: 26 },
      { borderTopLeftRadius: 25, borderTopRightRadius: 22, borderBottomRightRadius: 18, borderBottomLeftRadius: 28 },
    ],
  },

  words: {
    minHeight: 92, paddingX: 18, paddingY: 12, radius: 28, tailWidth: 26, tailHeight: 16, tailLeft: 34, focus: 2, idle: 2, showAfter: 60,
  },
  privacy: { icon: 16, iconTop: 2 },

  letter: {
    padding: 18, paddingTight: 14, gap: 12, tilt: -0.8,
    /** The envelope behind the sheet: how far its flap, its sides and its front pocket show past the paper. */
    flap: 40, wing: 9, pocket: 40, pocketUp: 18, dip: 26, corner: 26, foot: 14,
    radii: { borderTopLeftRadius: 26, borderTopRightRadius: 20, borderBottomRightRadius: 28, borderBottomLeftRadius: 22 },
    /** On a tall screen the letter is a full sheet with room to breathe. */
    tallMinHeight: 344, bareMinHeight: 282, paddingTall: 24, gapTall: 20,
    /** The paper runs on this far down inside the envelope. */
    tuck: 16,
    slipPaddingX: 12, slipPaddingY: 6, slipRadius: 14, slipTilt: 1.2,
    edit: 48, pencil: 28,
  },
  details: { gap: 8, chipX: 14, chipY: 8, rowGap: 8, control: 10 },

  /** Movement. A piece is laid down from the way you are heading; a touched piece nods from its base like grass. */
  motion: {
    travel: 30, lift: 8, tilt: 0.8, step: 40, settleMs: 420,
    /** The old words are gone, then the new ones come; the picture between them takes its own time. */
    leaveMs: 90, leaveTravel: 26, clearMs: 60, wordsMs: 80, wordsStep: 24, carryMs: 320,
    lay: { stiffness: 210, damping: 23, mass: 1 },
    nod: { stiffness: 230, damping: 9, mass: 1 },
    pop: { stiffness: 360, damping: 17, mass: 1 },
    nodMs: 90, nodAngle: 5, nodLand: 3.4, wave: 1.7, waveStep: 90, waveDelay: 520,
    ringMs: 1100, ringLeft: 0.62,
    press: 0.965,
    drift: { stiffness: 60, damping: 18, mass: 1 },
    reps: 2,
  },

  color: {
    screen: t.color.canvas,
    panel: c.sunSoft,
    panelSun: c.sun,
    panelHill: c.hillMid,
    track: c.aqua,
    chosen: c.coral,
    phrase: c.white,
    picked: c.sun,
    /** Sunrise-gold paper, a shade deeper on the inside. */
    envelope: '#ffdc94',
    envelopeInside: '#f7bd62',
    placeholder: c.secondary,
  },
  opacity: { sunDisc: 0.55, pressed: 0.9 },
} as const;
