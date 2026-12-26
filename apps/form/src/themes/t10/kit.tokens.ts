// T10 Luminous Pulse, "Twilight": the look in one table. Everything is light on a deep evening sky. There are no boxes or
// ruled lines: things are held by glow, distance and threads of light. Text stays bright (7:1 or better on the sky).
import { StyleSheet, type TextStyle } from 'react-native';

export const g = {
  night: '#0B0F22', dusk: '#141A36', haze: '#1D2447', veil: '#FFFFFF14', veilStrong: '#FFFFFF24', solid: '#1A2144',
  ink: '#F5F6FF', soft: '#C6CEE6', faint: '#5B6690', dark: '#08202A',
  mint: '#A5F4EC', mintDeep: '#3FB8AE', violet: '#BFB1FF', violetDeep: '#7B66E0', ember: '#FFB68A', rose: '#FF93B4', gold: '#FFDC8A', white: '#FFFFFF',
  scrim: '#05070FCC', clear: '#0B0F2200',
} as const;
/** The light each kind of movement gives off. */
export const areaLight = { Legs: g.mint, Push: g.violet, Pull: g.gold, Core: g.rose } as const;

const face = { regular: 'SchibstedGrotesk_400Regular', medium: 'SchibstedGrotesk_500Medium', strong: 'SchibstedGrotesk_600SemiBold', bold: 'SchibstedGrotesk_700Bold' } as const;
type Face = TextStyle & { fontSize: number; lineHeight: number };
const type = (fontFamily: string, fontSize: number, lineHeight: number, letterSpacing = 0): Face => ({ fontFamily, fontSize, lineHeight, letterSpacing });
export const type10 = {
  hero: type(face.medium, 36, 40, -0.9),
  title: type(face.medium, 28, 33, -0.6),
  heading: type(face.medium, 21, 27, -0.2),
  body: type(face.regular, 17, 24),
  strong: type(face.strong, 17, 24),
  label: type(face.medium, 15, 20, 0.1),
  button: type(face.bold, 18, 24),
  number: type(face.medium, 54, 58, -1.6),
  giant: { ...type(face.regular, 92, 96, -4), fontVariant: ['tabular-nums'] },
  tab: type(face.strong, 13, 16),
} satisfies Record<string, Face>;
export type Role10 = keyof typeof type10;
export const cap10: Partial<Record<Role10, number>> = { button: 1.6, hero: 1.35, title: 1.45, number: 1.3, giant: 1.1, tab: 1.25 };

export const sp = { s2: 2, s4: 4, s6: 6, s8: 8, s10: 10, s12: 12, s16: 16, s20: 20, s24: 24, s28: 28, s32: 32, s40: 40 } as const;
export const size10 = { target: 52, button: 60, icon: 24, iconSmall: 20, gutter: 22, dock: 64, dockGap: 8, tabFit: 24 } as const;
/** Light travels: smooth and unhurried, with no bounce. Only the figure and the sky use springs. */
export const time10 = { sweep: 900, travel: 700, ignite: 420, press: 520 } as const;
export const glow = {
  mint: '0 0 28px rgba(165,244,236,0.35)', mintSoft: '0 0 18px rgba(165,244,236,0.22)', violet: '0 0 26px rgba(191,177,255,0.35)', ember: '0 0 28px rgba(255,182,138,0.4)',
  dock: '0 10px 34px rgba(0,0,0,0.45)', none: '0 0 0 rgba(0,0,0,0)',
} as const;

/** Scrolled content dissolves into the sky under the clock and behind the dock. Web only; elsewhere it simply scrolls. */
export const dissolve = (top: number, bottom: number) => ({
  maskImage: `linear-gradient(to bottom, transparent ${Math.max(0, top - 22)}px, #000 ${top}px, #000 calc(100% - ${bottom + 34}px), transparent calc(100% - ${bottom}px))`,
}) as object;

export const k = StyleSheet.create({
  fill: { flex: 1 },
  gone: { display: 'none' },
  keep: { flexShrink: 0 },
  app: { flex: 1, backgroundColor: g.night },
  row: { flexDirection: 'row', alignItems: 'center' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  center: { alignItems: 'center', justifyContent: 'center' },
  gutter: { paddingHorizontal: size10.gutter },
  absolute: { position: 'absolute' },
  cover: { ...StyleSheet.absoluteFill },
  clip: { overflow: 'hidden' },
  noticeEnd: { gap: sp.s8 },
  unclipped: { overflow: 'visible' },
  focus: { outlineColor: g.white, outlineWidth: 2, outlineOffset: 3, outlineStyle: 'solid' },
  btn: { minHeight: size10.button, borderRadius: 999, paddingHorizontal: sp.s28, paddingVertical: sp.s12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp.s10 },
  btnSmall: { minHeight: size10.target, paddingHorizontal: sp.s20, paddingVertical: sp.s8 },
  round: { width: size10.target, height: size10.target, borderRadius: size10.target / 2, alignItems: 'center', justifyContent: 'center' },
  veil: { backgroundColor: g.veil, borderRadius: 28 },
  dock: { position: 'absolute', left: sp.s12, right: sp.s12, minHeight: size10.dock, borderRadius: 34, backgroundColor: g.solid, flexDirection: 'row', alignItems: 'center', paddingHorizontal: sp.s4, boxShadow: glow.dock },
  dockItem: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: size10.dock, gap: sp.s2 },
  dockLight: { ...StyleSheet.absoluteFill, borderRadius: 34, overflow: 'hidden' },
  dockSpot: { position: 'absolute', top: -20 },
  dockBar: { position: 'absolute', top: 0, width: 28, height: 3, borderRadius: 2, backgroundColor: g.mint },
  dockLive: { position: 'absolute', top: 8, right: '26%', width: 9, height: 9, borderRadius: 5, backgroundColor: g.ember },
  ring: { ...StyleSheet.absoluteFill, borderWidth: 2 },
  dawn: { position: 'absolute', top: -330 },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: g.scrim },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: g.dusk, borderTopLeftRadius: 40, borderTopRightRadius: 40, paddingTop: sp.s20, overflow: 'hidden' },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: sp.s12, paddingHorizontal: size10.gutter, paddingBottom: sp.s12 },
  noticeTall: { flexDirection: 'column', alignItems: 'stretch', gap: sp.s6, paddingRight: sp.s20, paddingVertical: sp.s16 },
  notice: { marginHorizontal: sp.s16, flexDirection: 'row', alignItems: 'center', gap: sp.s12, backgroundColor: g.haze, borderRadius: 32, paddingVertical: sp.s6, paddingLeft: sp.s20, paddingRight: sp.s6, minHeight: 60, boxShadow: glow.mintSoft },
});
