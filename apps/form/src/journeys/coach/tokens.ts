import { Platform, StyleSheet } from 'react-native';
import type { Direction } from '../port';
import { d, fonts, moods, palettes, type Mood } from '../shared/tokens';

export const decorativeBands = 2;

function styles(variant: Direction, p: (typeof palettes)[Direction]) {
  const harbor = variant === 'harbor';
  const display = harbor && Platform.OS === 'android' ? 'serif' : p.headline;
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: p.page },
    content: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: p.inset,
      paddingTop: d.top, paddingBottom: 36, gap: 24 },
    title: { fontFamily: display, fontSize: harbor ? 36 : 42, lineHeight: harbor ? 42 : 50, letterSpacing: harbor ? p.titleSpacing : -1.9 },
    hero: { gap: 12, paddingHorizontal: harbor ? 0 : 18, paddingVertical: harbor ? 0 : 18,
      backgroundColor: harbor ? p.page : p.tint, borderRadius: p.radius, borderCurve: 'continuous' },
    art: { width: 108, height: 84 },
    cue: { fontFamily: display, fontSize: harbor ? 29 : 26, lineHeight: harbor ? 36 : 32,
      letterSpacing: harbor ? -0.7 : -0.85 },
    section: { fontFamily: display, fontSize: harbor ? 26 : 23, lineHeight: 32, letterSpacing: p.subtitleSpacing },
    accent: { width: 26, height: 7, backgroundColor: p.pop, transform: [{ skewX: '-22deg' }] },
    label: { fontFamily: harbor ? fonts.strong : fonts.bold },
    foot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12 },
    guide: { alignSelf: 'flex-start' },
    divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: p.rule },
    prompt: { minHeight: 56, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
    answer: { paddingBottom: 16, gap: 6 },
    quote: { borderColor: harbor ? p.rule : p.action },
    input: { borderWidth: 1, borderColor: p.muted, backgroundColor: harbor ? p.light : p.paper, color: p.ink, fontSize: 17,
      minHeight: 54, textAlignVertical: 'top' },
    largeInput: { fontSize: 22 },
    focus: { borderWidth: 2, borderColor: p.action },
    blocked: { backgroundColor: p.light, borderRadius: p.buttonRadius, borderColor: p.rule, borderWidth: 1 },
  });
}

export const coach = { harbor: styles('harbor', moods.day), tempo: styles('tempo', palettes.tempo) };
const deep = { work: styles('harbor', moods.work), rest: styles('harbor', moods.rest), done: styles('harbor', moods.done) };
/** Harbor's coach keeps the color of the workout it was opened from. */
export const coachFor = (variant: Direction, mood: Mood | undefined) =>
  variant === 'harbor' && mood && mood !== 'day' ? deep[mood] : coach[variant];
export type Styles = (typeof coach)['harbor'];
