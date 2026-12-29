// Every visual value of the crew flow. Paper, ink, one green and a quiet blue-grey; the accent marks only what is waiting
// for an answer. Reading text is 17 and nothing people read is under 16; the week's initials are a picture of what the day
// below says in words.
import { StyleSheet } from 'react-native';

export const c = {
  paper: '#fcfbf7', ink: '#193d38', soft: '#48615c', green: '#0b6957', deep: '#0b4b3f', onDeep: '#fcfbf7', onDeepSoft: '#cfe0da',
  quiet: '#e4ecee', quietPage: '#dbe5e8', press: '#d3dfe1', tint: '#dcebe5', accent: '#a3471d', line: '#d5dedd', edge: '#6f8783', disc: '#c3d3d3',
  clear: '#ffffff00', white: '#ffffff',
} as const;
const font = { title: 'Bricolage700', text: 'AtkinsonNext400', semi: 'AtkinsonNext600', bold: 'AtkinsonNext700' } as const;
export const ms = { fade: 200, page: 420 } as const;
export const size = { icon: 20, iconSmall: 18, maxWidth: 440, short: 720, top: 10, bigText: 1.35 } as const;

/** The styles at a text scale. Titles and the week's own marks grow less, so words get the room. */
export function makeStyles(scale: number, short: boolean) {
  const big = scale >= size.bigText;
  const f = (px: number, high: number, cap = scale) => ({ fontSize: px * Math.min(scale, cap), lineHeight: high * Math.min(scale, cap) });
  const gutter = 20;
  return StyleSheet.create({
    fill: { flex: 1 }, under: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
    app: { flex: 1, width: '100%', maxWidth: size.maxWidth, alignSelf: 'center' },
    // Type
    display: { fontFamily: font.title, color: c.ink, ...f(34, 39, 1.35) },
    title: { fontFamily: font.title, color: c.ink, ...f(27, 32, 1.4) },
    name: { fontFamily: font.bold, color: c.ink, ...f(18, 23) },
    lead: { fontFamily: font.semi, color: c.ink, ...f(18, 24) },
    body: { fontFamily: font.text, color: c.ink, ...f(17, 24) },
    small: { fontFamily: font.text, color: c.soft, ...f(16, 22) },
    smallSemi: { fontFamily: font.semi, color: c.green, ...f(16, 22) },
    accent: { fontFamily: font.semi, color: c.accent, ...f(16, 22) },
    onDeep: { color: c.onDeep }, onDeepSoft: { color: c.onDeepSoft }, green: { color: c.green }, soft: { color: c.soft },
    // Buttons
    button: { minHeight: 52, borderRadius: 26, paddingHorizontal: 24, paddingVertical: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: c.green },
    buttonPaper: { backgroundColor: c.paper }, buttonQuiet: { backgroundColor: c.quiet }, buttonOnQuiet: { backgroundColor: c.paper }, buttonPlain: { backgroundColor: c.clear },
    buttonText: { fontFamily: font.bold, color: c.white, textAlign: 'center', ...f(18, 23) },
    buttonTextInk: { color: c.ink },
    pressed: { opacity: 0.72 }, off: { opacity: 0.5 },
    act: { minHeight: 44, minWidth: big ? 44 : 88, borderRadius: 22, paddingHorizontal: 18, paddingVertical: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: c.tint },
    actOnQuiet: { backgroundColor: c.paper },
    actText: { fontFamily: font.bold, color: c.green, ...f(17, 22) },
    actUndo: { backgroundColor: c.clear }, actUndoText: { fontFamily: font.semi, textDecorationLine: 'underline' },
    link: { minHeight: 44, justifyContent: 'center' },
    linkText: { fontFamily: font.semi, color: c.green, ...f(17, 22) },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: { minHeight: 44, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 8, justifyContent: 'center', borderWidth: 1, borderColor: c.edge, backgroundColor: c.clear, flexDirection: 'row', alignItems: 'center', gap: 6 },
    chipOn: { backgroundColor: c.green, borderColor: c.green }, chipOnText: { color: c.white },
    // Header
    head: { minHeight: 52, paddingHorizontal: gutter, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' },
    headTitle: { flexShrink: 1 },
    back: { minHeight: 44, minWidth: 44, flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: -4 },
    // The week
    week: { flexDirection: 'row', paddingHorizontal: gutter - 8, paddingTop: short ? 0 : 6, paddingBottom: short ? 6 : 12 },
    day: { flex: 1, borderRadius: 20, paddingTop: 8, paddingBottom: 8, alignItems: 'center', gap: 6 },
    dayOn: { backgroundColor: c.quiet }, dayOnQuiet: { backgroundColor: c.paper },
    dayText: { fontFamily: font.text, color: c.soft, ...f(16, 20, 1.12) }, dayTextOn: { fontFamily: font.bold, color: c.ink }, dayToday: { color: c.green, fontFamily: font.bold },
    seats: { flexDirection: 'row', flexWrap: 'wrap', width: 46, gap: 2, justifyContent: 'center', minHeight: 46 }, seatsFull: { minHeight: 70 },
    seat: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: c.disc, backgroundColor: c.disc },
    seatPlan: { backgroundColor: c.clear, borderColor: c.edge }, seatYou: { backgroundColor: c.green, borderColor: c.green }, seatYouPlan: { backgroundColor: c.clear, borderColor: c.green },
    seatText: { fontFamily: font.bold, color: c.ink, fontSize: 12, lineHeight: 15 }, seatTextYou: { color: c.white }, seatTextYouPlan: { color: c.green },
    // The day
    scroll: { flex: 1 }, scrollIn: { paddingHorizontal: gutter, paddingBottom: 16, flexGrow: 1 },
    dayHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12, paddingTop: 2, paddingBottom: short ? 0 : 4 },
    key: { flexDirection: 'row', alignItems: 'center', gap: 6 }, keyMark: { width: 12, height: 12, borderRadius: 6, backgroundColor: c.disc, borderWidth: 1.5, borderColor: c.disc }, keyPlan: { backgroundColor: c.clear, borderColor: c.edge }, keyGap: { width: 6 },
    person: { paddingVertical: short ? 7 : 11 },
    personTop: { flexDirection: big ? 'column' : 'row', alignItems: big ? 'flex-start' : 'center', gap: big ? 6 : 12 },
    personWords: { flex: big ? undefined : 1, minHeight: 44, justifyContent: 'center', alignSelf: 'stretch' },
    nameLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8 }, moreMark: { alignSelf: 'center' },
    more: { paddingTop: 10, paddingBottom: 8, gap: 12 }, tight: { gap: 2 },
    said: { flexDirection: 'row', alignItems: 'center', gap: 5 }, saidText: { flexShrink: 1 },
    ask: { backgroundColor: c.quiet, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 12, marginTop: 4, marginBottom: 8, gap: 10 }, askOnQuiet: { backgroundColor: c.paper },
    askTop: { flexDirection: big ? 'column' : 'row', alignItems: big ? 'flex-start' : 'center', gap: 12 }, askWords: { flex: big ? undefined : 1 },
    write: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    input: { flex: 1, minWidth: 0, minHeight: 48, borderRadius: 16, borderWidth: 1, borderColor: c.edge, backgroundColor: c.paper, paddingHorizontal: 14, paddingVertical: 10, color: c.ink, fontFamily: font.text, fontSize: 17 * scale, outlineColor: c.green },
    inputAlone: { flex: undefined, alignSelf: 'stretch' },
    // Your place
    dock: { backgroundColor: c.quiet, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: gutter, paddingTop: 14, paddingBottom: 6 },
    dockQuiet: { backgroundColor: c.paper }, dockLoose: { marginHorizontal: -gutter, marginTop: 12 },
    dockScroll: { flexGrow: 0, maxHeight: short ? 330 : 430 },
    dockLinks: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 26, marginTop: 4 },
    dockEntry: { paddingBottom: 4 }, undoLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12 },
    // Pages
    page: { paddingHorizontal: gutter, paddingBottom: 24, gap: short ? 14 : 20, flexGrow: 1 },
    pageFoot: { paddingHorizontal: gutter, paddingTop: 10, paddingBottom: 14, gap: 4 },
    group: { gap: 6 }, groupWide: { gap: 14 }, spread: { flexGrow: 1, justifyContent: 'space-between' }, grow: { flexGrow: 1 },
    invite: { paddingHorizontal: 28, paddingTop: short ? 36 : 84, paddingBottom: 18, flexGrow: 1, justifyContent: 'space-between', gap: 28 },
    inviteWords: { gap: short ? 22 : 34 }, inviteTitle: { ...f(42, 46, 1.25) }, points: { gap: short ? 14 : 20 },
    glimpse: { backgroundColor: c.quiet, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 14, gap: 10 }, glimpseHold: { marginHorizontal: big ? 0 : gutter - 4, marginBottom: short ? 10 : 16 }, glimpseOnQuiet: { backgroundColor: c.paper }, glimpseRow: { minHeight: 47 }, /** Room for the exercises, so the switches below never move. */ glimpseLast: { minHeight: big ? 47 : 91 * scale },
    toggle: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14, paddingVertical: 6 }, toggleWords: { flex: 1 },
    track: { width: 52, height: 32, borderRadius: 16, backgroundColor: c.edge, padding: 3, justifyContent: 'center' }, trackOn: { backgroundColor: c.green, alignItems: 'flex-end' }, knob: { width: 26, height: 26, borderRadius: 13, backgroundColor: c.white },
    member: { minHeight: 52, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12 },
    row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 8 }, rowWords: { flex: 1 },
  });
}
export type Styles = ReturnType<typeof makeStyles>;
