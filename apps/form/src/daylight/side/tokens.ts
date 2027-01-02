// Exact sizes and lettering of Side by side. Colors come from `useLook().c` and the shared Daylight tokens.
import { crisp, type Letters } from '../shared/lettering/tokens';
import { wash } from '../shared/tokens';

const S = 'SchibstedGrotesk_';
/** Numbers sit as close as the letters around them, so a comma never leaves a hole. Clocks and columns ask for even digits themselves. */
const snug = { fontVariant: ['lining-nums', 'proportional-nums'] as ('lining-nums' | 'proportional-nums')[] };
export const letters: Letters = {
  ...crisp,
  display: { fontFamily: `${S}800ExtraBold`, fontSize: 36, lineHeight: 39, letterSpacing: -1.2 }, pageTitle: { fontFamily: `${S}800ExtraBold`, fontSize: 27, lineHeight: 31, letterSpacing: -0.8 },
  exerciseTitle: { fontFamily: `${S}800ExtraBold`, fontSize: 25, lineHeight: 28, letterSpacing: -0.75 }, sectionTitle: { fontFamily: `${S}700Bold`, fontSize: 20, lineHeight: 25, letterSpacing: -0.4 },
  stat: { fontFamily: `${S}800ExtraBold`, fontSize: 54, lineHeight: 56, letterSpacing: -2.6, ...snug }, value: { fontFamily: `${S}700Bold`, fontSize: 28, lineHeight: 32, letterSpacing: -0.9, ...snug },
  body: { fontFamily: `${S}400Regular`, fontSize: 16, lineHeight: 22 }, bodyStrong: { fontFamily: `${S}600SemiBold`, fontSize: 16, lineHeight: 21, letterSpacing: -0.15 },
  button: { fontFamily: `${S}700Bold`, fontSize: 17, lineHeight: 22, letterSpacing: -0.2 }, meta: { fontFamily: `${S}400Regular`, fontSize: 14, lineHeight: 18 }, caption: { fontFamily: `${S}600SemiBold`, fontSize: 12.5, lineHeight: 16 },
};

/** Every page has a tone of its own, all from the shared Daylight colors. Read when drawn, so a richer set reaches every page. */
export const tone = {
  /** Behind the person on Today. */ get today() { return wash.leafDeep; }, get work() { return wash.aquaDeep; }, get rest() { return wash.sun; }, get restFull() { return wash.glow; }, get move() { return wash.sun; }, get edit() { return wash.leafDeep; },
  get days() { return wash.sun; }, get numbers() { return wash.aquaDeep; }, get done() { return wash.glow; }, get more() { return wash.glow; }, get steps() { return wash.leafDeep; },
  /** A control that waits, a thin line, and what is still to do. */ get control() { return wash.leafDeep; }, get hair() { return wash.leafDeep; }, get todo() { return wash.glow; },
};
export const SAFE = { top: 62, bottom: 34 } as const;
/** Plain numbers, for what is worked out on the spot. */
export const k = {
  /** Where the words begin, as a share of the width. */ seam: 0.49, seamNarrow: 0.44, seamRoomy: 0.4, gap: 14, edge: 18, edgeNarrow: 12,
  row: 58, bar: 62, barRoomy: 70, track: 34,
  /** The field behind the person. */ round: 34, inset: 18, feet: 38, feetShare: 0.12, head: 14, side: 6, poke: 6, band: 0.37, bandLeast: 206, bandShort: 104, bandMost: 290, most: 1.3, wide: 1.12, turn: 34, turnStep: 6, turnBent: 60, lift: 0.4,
  gut: 7, corner: 104, cornerNarrow: 84, cornerRoomy: 76, cornerRound: 24,
  glide: 460, pass: 900, tick: 50, dot: 4.5, lead: 1.5, elbow: 7, leadGap: 4, bend: 6, over: 5, hollow: 0.52, spare: 0.84,
  peek: 92, heroLess: 70, least: 300, stageMost: 640, days: 116, daysNarrow: 78, daysRoomy: 104, dayRow: 44, dayTall: 58, foot: 68, footRoomy: 44, stageLeast: 300, detail: 142, readyPic: 98, weekHead: 48, shortRows: 150, shortLeast: 400, acrossLeast: 156, monthCell: 48, editHigh: 0.56, editShort: 0.46, editMost: 330, plan: 190, planNarrow: 168, planRound: 24,
  lineUp: 84, stairs: 330, stairDates: 24, stairWords: 48, stairLow: 34, stairPerson: 96, barRow: 34, barRowTall: 46, barThick: 18, barMost: 1, stepHigh: 132, line: 116, still: 0.5, drain: 250,
  nameLead: 1.1, cue: 1.35, words: 1.5, digit: 0.585, big: 1.3, chrome: 1.2, hold: 450, notice: 8000, said: 4500, week: 124, weekLeast: 10, sheetRise: 70, mini: 48, finish: 900, feel: 52, answered: 420, actorLeast: 180, askLeast: 240, index: 0.34, goal: 400, remind: 132, libraryPic: 72, bodyRow: 44, bodyName: 20, status: 190,
} as const;
/** Ready-made styles. */
export const sizes = {
  heavy: { fontFamily: `${S}800ExtraBold` }, bold: { fontFamily: `${S}700Bold` }, half: { fontFamily: `${S}600SemiBold` }, when: { width: 56 }, whenNarrow: { width: 38 }, dayLine: { minHeight: 44 }, stripDay: { width: 62, minHeight: 78 }, setShort: { width: 18 }, setRow: { borderRadius: 14 }, weekWide: { width: 30 }, weekNone: { height: 4, borderRadius: 2 }, hard: { width: 38, height: 38, borderRadius: 19 }, picTall: 96, picRow: 64, stepNumber: { width: 20 }, worksWord: { width: 70 }, stair: { borderTopLeftRadius: 10, borderTopRightRadius: 10 }, block: { borderBottomLeftRadius: 34, borderBottomRightRadius: 34 }, choice: { borderRadius: 20 }, nameLess: { fontSize: 27, lineHeight: 31 }, half2: { width: '50%' }, pin: { width: 3, height: 44, borderRadius: 1.5 }, stepBar: { height: 8, borderTopRightRadius: 4, borderBottomRightRadius: 4 }, logLine: { minHeight: 36 },
  name: { fontSize: 27, lineHeight: 30, letterSpacing: -1 }, figure: { fontSize: 60, lineHeight: 62, letterSpacing: -3 }, figureNarrow: { fontSize: 44, lineHeight: 46, letterSpacing: -2 }, times: { fontSize: 34, lineHeight: 62 }, clock: { fontSize: 72, lineHeight: 74, letterSpacing: -3.6 }, clockNarrow: { fontSize: 52, lineHeight: 54, letterSpacing: -2.4 }, time: { fontSize: 24, lineHeight: 30, letterSpacing: -0.6 },
  cue: { fontSize: 20, lineHeight: 26, letterSpacing: -0.25 }, cueNarrow: { fontSize: 17, lineHeight: 22, letterSpacing: -0.1 }, giant: { fontSize: 88, lineHeight: 88, letterSpacing: -4.6 }, giantNarrow: { fontSize: 62, lineHeight: 64, letterSpacing: -3 }, total: { fontSize: 46, lineHeight: 48, letterSpacing: -2.2 }, totalNarrow: { fontSize: 32, lineHeight: 35, letterSpacing: -1.4 }, lesser: { fontSize: 24, lineHeight: 28, letterSpacing: -0.7 }, dial: { fontSize: 38, lineHeight: 42, letterSpacing: -1.6 }, dialNarrow: { fontSize: 30, lineHeight: 34, letterSpacing: -1.1 },
  bar: { borderTopWidth: 1 }, tabWord: { fontSize: 14.5, lineHeight: 19 }, tabNarrow: { fontSize: 13, lineHeight: 17 }, workTab: { height: 40, borderRadius: 20 }, workTall: { height: 54, borderRadius: 18 }, liveDot: { width: 8, height: 8, borderRadius: 4, top: 4, right: 6 }, tabMark: { height: 2.5, borderRadius: 1.5, width: 18 }, start: { height: 48, borderRadius: 24 },
  coach: { height: 44, borderRadius: 22 }, dayMark: { width: 32, height: 32, borderRadius: 16 }, dayMarkNarrow: { width: 30, height: 30, borderRadius: 15 }, lengths: { borderRadius: 22 }, lengthOne: { minWidth: 44, height: 44, borderRadius: 22 }, lengthOn: { minWidth: 72 }, nameDot: { width: 8, height: 8, borderRadius: 4 }, dayDot: { width: 5, height: 5, borderRadius: 2.5 }, dayFoot: { height: 9 }, weekName: { minWidth: 82 }, monthName: { minWidth: 122 }, date: { width: 42, height: 42, borderRadius: 21 }, ring: { borderWidth: 2 }, sample: { width: 16, height: 16, borderRadius: 8 },
  lit: { minHeight: 46 }, name1: { minHeight: 36 }, litNarrow: { minHeight: 32 }, sheet: { borderTopLeftRadius: 30, borderTopRightRadius: 30 }, grab: { width: 36, height: 4, borderRadius: 2 }, notice: { borderRadius: 26, minHeight: 52 },
  mark: { height: 5, borderRadius: 2.5 }, markGap: { gap: 3 }, groupGap: { gap: 10 }, stop: { width: 4, height: 15, borderRadius: 2 }, stops: { gap: 4 }, step: { width: 44, height: 44, borderRadius: 22 }, hair: { height: 1 }, hairSide: { width: 1 },
  face: { width: 40, height: 40, borderRadius: 20 }, faceMark: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, right: -4, bottom: -3 }, dim: { opacity: 0.45 }, faint: { opacity: 0.3 }, under: { height: 2.5, borderRadius: 1.5 }, play: { left: 10, bottom: 8 }, dotPage: { width: 6, height: 6, borderRadius: 3 }, tapWord: { minHeight: 44 }, hairline: { borderTopWidth: 1 }, chosenDay: { borderTopLeftRadius: 16, borderBottomLeftRadius: 16 }, barEnd: { borderTopRightRadius: 9, borderBottomRightRadius: 9 }, barLabel: { width: 46 }, setName: { width: 46 }, weekBar: { borderRadius: 10 }, goalStep: { height: 10, borderRadius: 5 }, knob: { width: 26, height: 26, borderRadius: 13 }, pic: 54, input: { borderRadius: 14, minHeight: 46 }, fieldEnd: { borderTopRightRadius: 34, borderBottomRightRadius: 34 }, prose: { lineHeight: 24 }, tone: { width: 8, height: 8, borderRadius: 4 }, restPage: { minHeight: 96 }, body: { width: 128 }, fieldStart: { borderTopRightRadius: 0, borderBottomRightRadius: 0, borderTopLeftRadius: 34, borderBottomLeftRadius: 34 }, partOn: { borderTopLeftRadius: 16, borderBottomLeftRadius: 16 }, partTop: { borderBottomWidth: 3 }, welcome: { minHeight: 44 }, restWhen: { width: 64 }, bodyTall: { minHeight: 44 }, bodyShort: { minHeight: 44 }, setDot: { width: 9, height: 5, borderRadius: 2.5 }, textSample: { standard: { fontSize: 16, lineHeight: 22 }, medium: { fontSize: 20, lineHeight: 26 }, large: { fontSize: 24, lineHeight: 30 }, largest: { fontSize: 30, lineHeight: 36 } }, price: { fontSize: 32, lineHeight: 38, letterSpacing: -1.4 }, kitArt: { width: 38, height: 38 },
} as const;
