import type { Appearance, UiCustomizationConfig } from '../../../api/uiCustomization';
import { black, cornerRadius, densityScale, fontScale, semantic, themePresets, white, type Hex } from './tokens';

// Same per-channel rounding and contrast thresholds as the v1 editor.
const rgb = (h: Hex) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lin = (c: number) => (c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const lum = (h: Hex) => { const [r, g, b] = rgb(h).map(lin); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!; };
export const contrast = (a: Hex, b: Hex) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };
/** `amount` of `top` over `under`, rounded per channel, so every client gets the same hex. */
const mix = (top: Hex, under: Hex, amount: number): Hex =>
  '#' + rgb(top).map((c, i) => Math.round(c * amount + rgb(under)[i]! * (1 - amount)).toString(16).padStart(2, '0')).join('');
/** Darkens in 2% steps until `color` reaches `min` on every background. */
const darkenTo = (color: Hex, backgrounds: Hex[], min: number): Hex => {
  for (let i = 0; i <= 50; i++) { const c = mix(black, color, i * 0.02); if (backgrounds.every(b => contrast(c, b) >= min)) return c; }
  return black;
};
const blendTo = (from: Hex, under: Hex, backgrounds: Hex[], min: number): Hex => {
  for (let i = 5; i <= 100; i++) { const c = mix(from, under, i / 100); if (backgrounds.every(b => contrast(c, b) >= min)) return c; }
  return from;
};
type ThemeInput = Pick<UiCustomizationConfig['theme'], 'preset' | 'colors'>;
function palette({ preset, colors }: ThemeInput) {
  const p = themePresets[preset];
  const primary = colors.primary ?? p.primary, accent = colors.accent ?? p.accent, paper = colors.paper ?? p.paper, surface = colors.surface ?? p.surface;
  const { ink } = p;
  const useWhite = contrast(white, primary) >= 4.5;
  const onAction = useWhite ? white : ink, actionPressed = useWhite ? mix(black, primary, 0.22) : mix(white, primary, 0.25);
  const selection = mix(primary, surface, 0.12), atmosphere = mix(accent, surface, 0.35);
  const secondary = darkenTo(p.secondary, [selection], 4.5);
  const actionText = darkenTo(primary, [paper, surface, selection], 4.5);
  const onAccent = contrast(ink, accent) >= 4.5 ? ink : white;
  return { ink, secondary, primary, accent, paper, surface, action: primary, actionPressed, onAction, actionText, onAccent, selection, atmosphere,
    line: mix(ink, surface, 0.16), controlBorder: blendTo(ink, surface, [paper, surface], 3), focus: ink,
    chart: darkenTo(primary, [surface], 3), chartSecond: darkenTo(accent, [surface], 3), chartSelected: ink, ...semantic };
}

function readable(t: ReturnType<typeof palette>) {
  const text = (fg: Hex, bg: Hex) => contrast(fg, bg) >= 4.5;
  return [t.paper, t.surface].every(bg =>
    [t.ink, t.secondary, t.actionText, ...Object.values(semantic)].every(fg => text(fg, bg))
    && contrast(t.controlBorder, bg) >= 3)
    && text(t.onAction, t.action) && text(t.onAction, t.actionPressed)
    && text(t.ink, t.selection) && text(t.secondary, t.selection) && text(t.actionText, t.selection)
    && text(t.onAccent, t.accent) && text(t.ink, t.atmosphere)
    && contrast(t.chart, t.surface) >= 3 && contrast(t.chartSecond, t.surface) >= 3;
}

/** Keep valid overrides. For unsafe combinations step back toward the verified preset. */
export function resolveTheme(theme: UiCustomizationConfig['theme'], experience: Appearance['experience'] = 'friendly') {
  const { preset, colors, corners, density } = theme;
  const base = themePresets[preset];
  let resolved = palette(theme);
  if (!readable(resolved)) {
    const safe: Record<keyof typeof colors, Hex> = {
      primary: base.primary, accent: base.accent, paper: base.paper, surface: base.surface,
    };
    for (const field of ['paper', 'surface', 'primary', 'accent'] as const) {
      const color = colors[field];
      if (color === null) continue;
      for (let step = 0; step <= 50; step++) {
        safe[field] = mix(base[field], color, step / 50);
        if (readable(palette({ preset, colors: safe }))) break;
      }
    }
    resolved = palette({ preset, colors: safe });
  }
  // Keep foreground and chart contrast intact. Only decorative fills change with experience.
  if (experience !== 'friendly') {
    const amount = experience === 'clinical' ? 0 : 0.5;
    resolved.atmosphere = mix(resolved.atmosphere, resolved.surface, amount);
    // A selected control still needs a visible fill when the decorative tint is reduced.
    resolved.selection = mix(resolved.selection, resolved.surface, experience === 'clinical' ? 0.5 : 0.75);
  }
  return { ...resolved, radius: cornerRadius[corners], spacing: densityScale[density], fontScale: fontScale[theme.fontScale] };
}
export type ResolvedTheme = ReturnType<typeof resolveTheme>;
