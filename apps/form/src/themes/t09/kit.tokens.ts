// T9 Clear Access, "Daylight": the look in one table. Made for easier seeing: Atkinson Hyperlegible Next (drawn so
// letters are hard to confuse), nothing under 16 points except tab names, text at 7:1 or better, and every meaning carried
// by a word and a shape as well as a colour. Blue and yellow lead because they stay apart for every kind of colour vision.
import { StyleSheet, type TextStyle } from 'react-native';

export const c = {
  day: '#FBF7EE', white: '#FFFFFF', ink: '#11233C', soft: '#3B4C61', line: '#D9CFB8',
  blue: '#1B45C4', blueDeep: '#10307F', blueWash: '#DDE8FF', sky: '#B3CAF5',
  sun: '#F6BC45', sunDeep: '#C08A1C', sunWash: '#FBEBC8',
  leaf: '#125C39', leafDeep: '#0B4027', leafBright: '#3DBB74', leafWash: '#DDEEE1',
  coral: '#D9694C', coralDeep: '#B53A20', coralWash: '#F8E3D9',
  skin: '#B8734C', hair: '#2B1B14', scrim: '#11233C99', clear: '#11233C00',
} as const;

/** Each kind of movement has its own daylight: wash, bright shape, and a deep tone that holds text at 7:1 on the wash. */
export const areaTone = {
  Legs: { wash: c.sunWash, shape: c.sun, deep: '#5E3F00' },
  Push: { wash: c.blueWash, shape: '#92B3F3', deep: c.blueDeep },
  Pull: { wash: c.leafWash, shape: '#8CCBA5', deep: c.leafDeep },
  Core: { wash: c.coralWash, shape: '#EDA68F', deep: '#7D2410' },
} as const;

const face = { regular: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700' } as const;
type Face = TextStyle & { fontSize: number; lineHeight: number };
const type = (fontFamily: string, fontSize: number, lineHeight: number, letterSpacing = 0): Face => ({ fontFamily, fontSize, lineHeight, letterSpacing });
export const type09 = {
  hero: type(face.bold, 36, 39, -0.6),
  title: type(face.bold, 28, 32, -0.3),
  heading: type(face.bold, 22, 27),
  body: type(face.regular, 18, 25),
  strong: type(face.strong, 18, 25),
  label: type(face.strong, 16, 21),
  button: type(face.bold, 20, 25),
  number: { ...type(face.bold, 52, 56, -1), fontVariant: ['tabular-nums'] },
  giant: { ...type(face.bold, 88, 92, -2), fontVariant: ['tabular-nums'] },
  tab: type(face.strong, 14, 18),
} satisfies Record<string, Face>;
export type Role09 = keyof typeof type09;
/** The most a role grows with larger text. Reading text has no cap. */
export const cap09: Partial<Record<Role09, number>> = { button: 1.6, hero: 1.35, title: 1.45, number: 1.3, giant: 1.15, tab: 1.25 };

export const sp = { s2: 2, s4: 4, s6: 6, s8: 8, s10: 10, s12: 12, s16: 16, s20: 20, s24: 24, s28: 28, s32: 32, s40: 40 } as const;
export const size09 = { target: 56, big: 66, lip: 3, icon: 26, iconSmall: 22, gutter: 20, tab: 74, tabCompact: 64, tabFit: 22.5 } as const;
export const round09 = { pebble: 32, soft: 24, pill: 999 } as const;
/** Things come closer: a quick, springy approach with one small overshoot. */
export const spring09 = {
  closer: { damping: 13, stiffness: 190, mass: 0.8 },
  press: { damping: 18, stiffness: 420, mass: 0.6 },
  settle: { damping: 20, stiffness: 160, mass: 1 },
} as const;

export const k = StyleSheet.create({
  fill: { flex: 1 },
  gone: { display: 'none' },
  keep: { flexShrink: 0 },
  shade: { position: 'absolute', left: 0, right: 0, top: 0 },
  app: { flex: 1, backgroundColor: c.day },
  row: { flexDirection: 'row', alignItems: 'center' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  center: { alignItems: 'center', justifyContent: 'center' },
  gutter: { paddingHorizontal: size09.gutter },
  // Buttons stand on a darker lip, so anything you can press looks raised, and pressing it pushes it down.
  btn: { minHeight: size09.big, borderRadius: round09.pill, paddingHorizontal: sp.s28, paddingVertical: sp.s12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp.s10 },
  btnSmall: { minHeight: size09.target, paddingHorizontal: sp.s20, paddingVertical: sp.s8 },
  btnLip: { borderRadius: round09.pill, paddingBottom: size09.lip },
  round: { width: size09.target, height: size09.target, borderRadius: size09.target / 2, alignItems: 'center', justifyContent: 'center' },
  pebble: { borderRadius: round09.pebble, padding: sp.s20 },
  focus: { outlineColor: c.ink, outlineWidth: 3, outlineOffset: 3, outlineStyle: 'solid' },
  tabBar: { flexDirection: 'row', backgroundColor: c.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: sp.s6, paddingHorizontal: sp.s4, boxShadow: '0 -6px 24px rgba(17,35,60,0.10)' },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'flex-start', gap: sp.s2, minHeight: size09.target },
  tabDisc: { width: 46, height: 38, alignItems: 'center', justifyContent: 'center' },
  tabSun: { position: 'absolute', width: 46, height: 38, borderRadius: 19, backgroundColor: c.sun },
  tabLive: { position: 'absolute', right: 2, top: 0, width: 14, height: 14, borderRadius: 7, backgroundColor: c.coralDeep, borderWidth: 2, borderColor: c.white },
  aaRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  aaDot: { height: 4, borderRadius: 2 },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: c.scrim },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: c.day, borderTopLeftRadius: 36, borderTopRightRadius: 36, paddingTop: sp.s20, boxShadow: '0 -12px 40px rgba(17,35,60,0.25)' },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: sp.s12, paddingHorizontal: size09.gutter, paddingBottom: sp.s12 },
  noticeInline: { paddingTop: 10 },
  noticeEnd: { gap: sp.s4 },
  noticeTall: { flexDirection: 'column', alignItems: 'stretch', gap: sp.s6, paddingRight: sp.s20, paddingVertical: sp.s16 },
  notice: { marginHorizontal: sp.s16, flexDirection: 'row', alignItems: 'center', gap: sp.s12, backgroundColor: c.ink, borderRadius: round09.soft, paddingVertical: sp.s8, paddingLeft: sp.s20, paddingRight: sp.s8, minHeight: 64, boxShadow: '0 10px 28px rgba(17,35,60,0.3)' },
  scene: { overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' },
  absolute: { position: 'absolute' },
  cover: { ...StyleSheet.absoluteFill },
  tick: { alignItems: 'center', justifyContent: 'center', backgroundColor: c.leaf },
});
