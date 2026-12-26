import { Platform, StyleSheet } from 'react-native';
import type { Direction } from '../port';
import { d, faceFor, fonts, palettes } from '../shared/tokens';

export const decorativeBands = 2;

function styles(variant: Direction) {
  const p = palettes[variant];
  const harbor = variant === 'harbor';
  const display = harbor && Platform.OS === 'android' ? 'serif' : p.headline;
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: p.paper },
    content: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: p.inset,
      paddingTop: d.top, paddingBottom: 36, gap: 24 },
    title: { fontFamily: display, fontSize: harbor ? 46 : 42, lineHeight: 50, letterSpacing: harbor ? -1.65 : -0.7 },
    hero: { gap: 12, paddingHorizontal: harbor ? 0 : 18, paddingVertical: harbor ? 0 : 18,
      backgroundColor: harbor ? p.paper : p.tint, borderRadius: p.radius, borderCurve: 'continuous' },
    art: { width: 108, height: 84 },
    sunrise: { width: 96, height: 96, borderTopLeftRadius: 48, borderTopRightRadius: 48, borderBottomLeftRadius: 12,
      borderBottomRightRadius: 12 },
    cue: { fontFamily: display, fontSize: harbor ? 29 : 26, lineHeight: harbor ? 36 : 32,
      letterSpacing: harbor ? -0.7 : -0.3 },
    section: { fontFamily: display, fontSize: harbor ? 26 : 23, lineHeight: 32, letterSpacing: p.subtitleSpacing },
    accent: { width: 26, height: 7, backgroundColor: p.pop, transform: [{ skewX: '-22deg' }] },
    label: { fontFamily: harbor ? fonts.strong : faceFor(variant, fonts.bold) },
    foot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12 },
    guide: { alignSelf: 'flex-start' },
    divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: p.rule },
    prompt: { minHeight: 56, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
    answer: { paddingBottom: 16, gap: 6 },
    quote: { borderColor: harbor ? p.pop : p.action },
    input: { borderWidth: 1, borderColor: p.muted, backgroundColor: p.paper, color: p.ink, fontSize: 17,
      minHeight: 54, textAlignVertical: 'top' },
    largeInput: { fontSize: 22 },
    focus: { borderWidth: 2, borderColor: p.action },
    blocked: { backgroundColor: p.light, borderRadius: p.buttonRadius, borderColor: p.rule, borderWidth: 1 },
  });
}

export const coach = { harbor: styles('harbor'), tempo: styles('tempo') };
export type Styles = (typeof coach)['harbor'];
