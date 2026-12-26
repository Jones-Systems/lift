import { Platform, StyleSheet } from 'react-native';
import type { Direction } from '../../port';
import { faceFor, fonts, palettes as shared } from '../../shared/tokens';

const { book: regular, medium, strong: semibold, bold, heavy } = fonts;
const serif = Platform.OS === 'android' ? 'serif' : fonts.serif;
function palette(variant: Direction) {
  const p = shared[variant];
  return { canvas: p.paper, ink: p.ink, quiet: p.muted, action: p.action, pressed: p.down,
    wash: p.tint, rule: p.rule, spark: p.pop, light: p.pale };
}

export const palettes = {
  harbor: {
    ...palette('harbor'), edge: '#70867E', distant: '#9EC6B3', near: '#659082', sea: '#D4E9E2',
  },
  tempo: {
    ...palette('tempo'), edge: '#6F867D', near: '#0F7D66', sea: '#D5ECEA',
  },
};
export const white = shared.harbor.white;
export const size = { icon: 22, check: 16, tap: 44, compactArt: 160, hero: 242, stage: 272, navMark: 36, narrow: 350, largeScale: 1.3 };
export const inset = { small: 8, medium: 16 };
const error = '#933D28';

function styles(variant: Direction) {
  const harbor = variant === 'harbor';
  const c = palettes[variant];
  const edge = shared[variant].inset;
  const control = harbor ? 16 : 12;
  const text = (family: string, fontSize: number, lineHeight: number, letterSpacing: number) =>
    ({ fontFamily: faceFor(variant, family), fontSize, lineHeight, letterSpacing: harbor ? letterSpacing : letterSpacing / 3 });
  const curve = shared[variant].buttonRadius;
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: c.canvas },
    content: { alignSelf: 'center', width: '100%', maxWidth: 560, flexGrow: 1 },
    gutter: { paddingHorizontal: edge },
    nav: { paddingHorizontal: edge, minHeight: size.tap, flexDirection: 'row', justifyContent: 'space-between',
      alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
    space: { gap: 8 },
    block: { gap: 16 },
    row: { flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' },
    side: { flex: 1, minWidth: 0, gap: 4 },
    lower: { marginTop: 'auto', paddingTop: 28, paddingHorizontal: edge, gap: 8 },
    brand: { ...text(harbor ? serif : heavy, 30, 38, -1.2), color: c.ink },
    title: { ...text(harbor ? serif : heavy, 36, harbor ? 42 : 44, harbor ? -1.05 : -1.55), color: c.ink },
    display: { ...text(harbor ? serif : heavy, harbor ? 46 : 42, harbor ? 51 : 49, -1.65), color: c.ink },
    narrowTitle: { ...text(harbor ? serif : heavy, 28, 34, -0.8), color: c.ink },
    subhead: { ...text(harbor ? semibold : bold, 21, 28, -0.55), color: c.ink },
    body: { ...text(harbor ? regular : medium, 17, 24, -0.22), color: c.ink },
    label: { ...text(semibold, 17, 24, -0.28), color: c.ink },
    meta: { ...text(medium, 15, 21, -0.16), color: c.quiet },
    step: { ...text(semibold, 15, 21, -0.16), color: c.action },
    digits: { ...text(harbor ? semibold : bold, 29, 38, -0.95), color: c.ink, fontVariant: ['tabular-nums'], textAlign: 'center' },
    quiet: { color: c.quiet },
    error: { color: error },
    center: { textAlign: 'center' },
    subtitle: { marginTop: 10, color: c.quiet },
    rail: { flexDirection: 'row', gap: 5, marginTop: 10, marginBottom: 20 },
    tick: { height: 5, flex: 1, borderRadius: 3, backgroundColor: c.rule },
    completed: { backgroundColor: c.action },
    button: { minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
      borderCurve: 'continuous', borderRadius: curve, gap: 8, paddingHorizontal: 20, paddingVertical: 14, backgroundColor: c.action },
    outline: { borderWidth: 1, borderColor: c.edge, backgroundColor: c.canvas },
    buttonLabel: { ...text(harbor ? semibold : bold, 18, 24, -0.28), textAlign: 'center', color: white, flexShrink: 1 },
    link: { minHeight: size.tap, minWidth: size.tap, paddingVertical: 8, justifyContent: 'center', alignItems: 'center', maxWidth: '100%' },
    linkLabel: { color: c.action, textAlign: 'center' },
    disabled: { backgroundColor: c.rule, borderColor: c.rule },
    pressed: { backgroundColor: c.pressed },
    feedback: { opacity: 0.66 },
    focus: { outlineWidth: 2, outlineOffset: 2, outlineColor: c.action, outlineStyle: 'solid' },
    choice: { flexDirection: 'row', alignItems: 'center', minHeight: 62, paddingVertical: 14, gap: 12,
      paddingHorizontal: harbor ? 16 : 12, borderRadius: control, borderCurve: 'continuous', borderWidth: 1, borderColor: c.rule },
    marker: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: c.edge, borderRadius: 12 },
    box: { borderRadius: 7 },
    marked: { backgroundColor: c.action, borderColor: c.action },
    chip: { minHeight: 46, minWidth: 58, paddingVertical: 10, paddingHorizontal: 14, gap: 6, flexDirection: 'row',
      justifyContent: 'center', alignItems: 'center', maxWidth: '100%', borderWidth: 1, borderColor: c.edge, borderRadius: harbor ? 24 : 12 },
    selected: { backgroundColor: c.wash, borderColor: c.action },
    chipLabel: { flexShrink: 1, textAlign: 'center' },
    boxField: { borderColor: c.edge, borderWidth: 1, borderCurve: 'continuous', borderRadius: control,
      minHeight: 58, backgroundColor: white, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 8 },
    input: { flexBasis: 120, flexGrow: 1, flexShrink: 1, minWidth: 0, minHeight: 54, paddingVertical: 12 },
    multiline: { minHeight: 88, textAlignVertical: 'top' },
    invalid: { borderColor: error, borderWidth: 2 },
    stepper: { paddingHorizontal: 8, paddingVertical: 6, backgroundColor: c.wash, borderRadius: control,
      flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
    iconButton: { backgroundColor: white, minWidth: size.tap, minHeight: size.tap, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    section: { marginTop: 24, gap: 12 },
    panel: { gap: 8, padding: 16, backgroundColor: c.wash, borderRadius: control, borderCurve: 'continuous' },
    hero: { width: '100%', overflow: 'hidden', marginVertical: 6 },
    floor: { position: 'absolute', bottom: 8, width: '84%', height: 32, alignSelf: 'center', borderRadius: 100, backgroundColor: c.wash },
    art: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
    note: { paddingTop: 12, gap: 6, borderTopWidth: 1, borderColor: c.rule },
  });
}

export const sheets = { harbor: styles('harbor'), tempo: styles('tempo') };
