// Exact sizes of this version, and its lettering: the sporty set, a step smaller, so headings are strong and the app's own screens still fit.
import { sporty, type Letters } from '../../daylight/shared/lettering/tokens';
import { round } from '../../daylight/shared/tokens';
import { field as shared } from '../tokens';

export const letters: Letters = {
  display: { ...sporty.display, fontSize: 42, lineHeight: 44 }, pageTitle: { ...sporty.pageTitle, fontSize: 35, lineHeight: 37 }, sectionTitle: { ...sporty.sectionTitle, fontSize: 25, lineHeight: 28 },
  exerciseTitle: { ...sporty.exerciseTitle, fontSize: 32, lineHeight: 35 }, stat: { ...sporty.stat, fontSize: 70, lineHeight: 72 }, value: { ...sporty.value, fontSize: 32, lineHeight: 36 },
};
/** The soft color at the top says which part of the workout this is: loosening up, standing steady, or the first sets. */
export const field = { moving: shared.move, balance: shared.steady, strength: shared.strong, done: shared.found, plan: shared.plan, room: shared.room, plain: shared.move } as const;
export type Field = keyof typeof field;
/** Behind the line that has just changed, and behind the two equal choices. */
export const soft = { changed: shared.found, back: shared.room, door: shared.plan, easy: shared.move } as const;
export const k = {
  mini: 116, miniShort: 76, pic: 56, door: 76, doorShort: 56, /** The person never gets less room than this. */ person: 150, personShort: 96, /** The most of the screen the lower part takes. */ most: 0.66, mostTall: 0.78,
  /** How long the old line shows before the new one takes its place. */ hold: 900, swap: 420, field: 500, /** A count starts after this many seconds. */ lead: 3, tick: 200, fill: 1500, digitsMost: 1.15,
} as const;
export const sizes = {
  trail: { height: 8, borderRadius: 4, gap: 2 }, later: { flex: 0.45 }, panel: { borderTopLeftRadius: round.sheet, borderTopRightRadius: round.sheet }, step: { width: 28, height: 28, borderRadius: 14 }, stepWords: { fontSize: 18, lineHeight: 25 },
  digits: { fontSize: 190, lineHeight: 176 }, digitsShort: { fontSize: 120, lineHeight: 112 }, stop: { minHeight: 112, borderRadius: round.sheet }, stopShort: { minHeight: 84 }, stopWords: { fontSize: 34, lineHeight: 38 },
  pill: { minHeight: 50, borderRadius: 25 }, pillShort: { minHeight: 44, borderRadius: 22 }, door: { borderRadius: round.card, minHeight: 112 }, doorShort: { minHeight: 84 }, row: { borderRadius: round.card }, reach: { height: 8, borderRadius: 4 }, old: { textDecorationLine: 'line-through' as const },
  sum: { fontSize: 104, lineHeight: 100 }, sumShort: { fontSize: 76, lineHeight: 76 }, finish: { height: 300 }, finishShort: { height: 190 }, start: { minHeight: 190 }, startShort: { minHeight: 120 }, faint: { opacity: 0.55 }, pause: { gap: 4 }, pauseBar: { width: 5, height: 18, borderRadius: 2 },
  ring: { width: 26, height: 26, borderRadius: 13, borderWidth: 2 }, dot: { width: 8, height: 8, borderRadius: 4, marginTop: 8 }, mirror: { borderRadius: round.card }, scan: { height: 330 }, scanShort: { height: 200 }, said: { position: 'absolute' as const, width: 1, height: 1 }, day: { width: '36%' as const }, values: { width: '46%' as const }, thing: { width: '48%' as const, borderRadius: round.card }, thingPic: 132, number: { borderRadius: round.sheet, minHeight: 104 },
  /** The drawn figure of the body lengths: rough proportions only, never someone's own. */
  figure: { box: '0 0 240 250', head: { cx: 120, cy: 36, r: 16 }, arms: 'M32 76H208', trunk: 'M120 78V136', legs: 'M109 138L104 228M131 138L136 228', limb: 15, body: 42, leg: 20, span: 'M34 10H206', spanEnds: 'M18 10H34M206 10H222', leg2: 'M182 140V220', legEnds: 'M182 220V238', line: 4, end: 12 }, figureBox: { height: 250 }, figureShort: { height: 150 },
} as const;
