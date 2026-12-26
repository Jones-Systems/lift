export const themePresets = {
  open_mat: { label: 'Open Mat',   primary: '#0b6957', accent: '#ffe7b3', paper: '#fcfbf7', surface: '#ffffff', ink: '#193d38', secondary: '#506d65' },
  citrus:   { label: 'Citrus',     primary: '#ffb81f', accent: '#ff8a5c', paper: '#fffaf0', surface: '#ffffff', ink: '#3b2508', secondary: '#6f5530' },
  coral:    { label: 'Coral',      primary: '#c8324b', accent: '#ffc2a8', paper: '#fff7f4', surface: '#ffffff', ink: '#431d27', secondary: '#7a4f59' },
  lagoon:   { label: 'Lagoon',     primary: '#00708a', accent: '#86e3d6', paper: '#f3fcfd', surface: '#ffffff', ink: '#0f3540', secondary: '#476a74' },
  big_sky:  { label: 'Big Sky',    primary: '#1f5fd6', accent: '#ffd75e', paper: '#f5f9ff', surface: '#ffffff', ink: '#16294d', secondary: '#4d6086' },
  grape:    { label: 'Grape Soda', primary: '#6f40d6', accent: '#ffb8df', paper: '#faf7ff', surface: '#ffffff', ink: '#2c1f4f', secondary: '#655885' },
  meadow:   { label: 'Meadow',     primary: '#8fd14f', accent: '#ffe45c', paper: '#f9fdf2', surface: '#ffffff', ink: '#20381a', secondary: '#4f6847' },
  berry:    { label: 'Berry Pop',  primary: '#ba1c7a', accent: '#7fe0ec', paper: '#fff6fb', surface: '#ffffff', ink: '#451639', secondary: '#7a4c6d' },
};
/** The web look that carries each phone preset. Presets without one use Daylight. */
export const webLooks = { open_mat: 'daylight', coral: 'terracotta', lagoon: 'coastal', big_sky: 'swiss', meadow: 'citrus', berry: 'sunrise' };
export const semantic = { success: '#2d6147', warning: '#795013', error: '#a52e32' };

const rgb = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lin = (c) => (c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const lum = (h) => { const [r, g, b] = rgb(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** `amount` of `top` over `under`, rounded per channel, so every client gets the same hex. */
export const mix = (top, under, amount) =>
  '#' + rgb(top).map((c, i) => Math.round(c * amount + rgb(under)[i] * (1 - amount)).toString(16).padStart(2, '0')).join('');
/** Darkens in 2% steps until `color` reaches `min` on every background. */
export const darkenTo = (color, backgrounds, min) => {
  for (let i = 0; i <= 50; i++) { const c = mix('#000000', color, i * 0.02); if (backgrounds.every(b => contrast(c, b) >= min)) return c; }
  return '#000000';
};
const blendTo = (from, under, backgrounds, min) => {
  for (let i = 5; i <= 100; i++) { const c = mix(from, under, i / 100); if (backgrounds.every(b => contrast(c, b) >= min)) return c; }
  return from;
};
export function resolveUiTheme({ preset = 'open_mat', colors = {} } = {}) {
  const p = themePresets[preset];
  const primary = colors.primary ?? p.primary, accent = colors.accent ?? p.accent, paper = colors.paper ?? p.paper, surface = colors.surface ?? p.surface;
  const { ink, secondary } = p;
  const white = '#ffffff';
  const useWhite = contrast(white, primary) >= 4.5;
  const onAction = useWhite ? white : ink, actionPressed = useWhite ? mix('#000000', primary, 0.22) : mix(white, primary, 0.25);
  const selection = mix(primary, surface, 0.12), atmosphere = mix(accent, surface, 0.35);
  const actionText = darkenTo(primary, [paper, surface, selection], 4.5);
  const onAccent = contrast(ink, accent) >= 4.5 ? ink : white;
  return { ink, secondary, primary, accent, paper, surface, action: primary, actionPressed, onAction, actionText, onAccent, selection, atmosphere,
    line: mix(ink, surface, 0.16), controlBorder: blendTo(ink, surface, [paper, surface], 3), focus: ink,
    chart: darkenTo(primary, [surface], 3), chartSecond: darkenTo(accent, [surface], 3), chartSelected: ink, ...semantic };
}
export function contrastPairs(input) {
  const t = resolveUiTheme(input);
  const pair = (id, label, a, b, field, required = 4.5) => ({ id, label, ratio: contrast(a, b), required, field });
  return [
    pair('ink-paper', 'Text on paper', t.ink, t.paper, 'paper'), pair('ink-surface', 'Text on cards', t.ink, t.surface, 'surface'),
    pair('secondary-paper', 'Quiet text on paper', t.secondary, t.paper, 'paper'), pair('secondary-surface', 'Quiet text on cards', t.secondary, t.surface, 'surface'),
    pair('on-action', 'Button label', t.onAction, t.action, 'primary'), pair('on-action-pressed', 'Pressed button label', t.onAction, t.actionPressed, 'primary'),
    pair('ink-selection', 'Text on selected item', t.ink, t.selection, 'primary'), pair('on-accent', 'Text on accent', t.onAccent, t.accent, 'accent'),
    pair('ink-atmosphere', 'Text on soft accent', t.ink, t.atmosphere, 'accent'),
    ...(['success', 'warning', 'error']).flatMap(k => [pair(`${k}-paper`, `${k} on paper`, t[k], t.paper, 'paper'), pair(`${k}-surface`, `${k} on cards`, t[k], t.surface, 'surface')]),
    pair('action-text-paper', 'Link on paper', t.actionText, t.paper, 'primary'), pair('action-text-surface', 'Link on cards', t.actionText, t.surface, 'primary'),
    pair('action-text-selection', 'Selected tab', t.actionText, t.selection, 'primary'),
    pair('border-paper', 'Field outline on paper', t.controlBorder, t.paper, 'paper', 3), pair('border-surface', 'Field outline on cards', t.controlBorder, t.surface, 'surface', 3),
    pair('chart-surface', 'Chart on cards', t.chart, t.surface, 'primary', 3), pair('chart2-surface', 'Second chart color', t.chartSecond, t.surface, 'accent', 3),
  ];
}
export const contrastFailures = (input) => contrastPairs(input).filter(x => x.ratio < x.required);

// A fixed background has one constraint. Theme fields can affect several derived pairs.
export function suggestReadableColor(hex, bgHex, targetRatio = 4.5) {
  const theme = typeof hex === 'object' ? hex : null;
  const from = theme ? resolveUiTheme(theme)[bgHex] : hex;
  const passes = color => {
    if (!theme) return contrast(color, bgHex) >= targetRatio;
    const colors = { ...theme.colors, [bgHex]: color };
    return !contrastFailures({ ...theme, colors }).some(pair => pair.field === bgHex);
  };
  if (passes(from)) return from;
  for (let step = 1; step <= 50; step++) {
    for (const toward of ['#ffffff', '#000000']) {
      const candidate = mix(toward, from, step / 50);
      if (passes(candidate)) return candidate;
    }
  }
  return null;
}
