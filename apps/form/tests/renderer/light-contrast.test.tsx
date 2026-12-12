import { describe, expect, test } from '@jest/globals';
import { contrastRatio, meetsAA, parseColor, relativeLuminance } from '../../src/features/shared/contrast';
import { light, lightTextColor, lightTextPairs, resolveTheme, t } from '../../src/features/shared/tokens';
import { tokens as openMat } from '../../src/variants/a/tokens';

describe('contrast helpers', () => {
  test('match the WCAG reference values', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 5);
    // #767676 is the lightest grey that passes AA on white; #777777 is the first that fails.
    expect(meetsAA('#767676', '#ffffff')).toBe(true);
    expect(meetsAA('#777777', '#ffffff')).toBe(false);
    expect(meetsAA('#777777', '#ffffff', { large: true })).toBe(true);
    expect(relativeLuminance('#fff')).toBeCloseTo(1, 5);
  });

  test('composite translucent layers before measuring', () => {
    expect(parseColor('#193d3817').a).toBeCloseTo(23 / 255, 5);
    // A 9% ink hairline over white is still near white, so ink text on it keeps nearly full contrast.
    expect(contrastRatio(t.color.ink, light.color.hairline)).toBeGreaterThan(9);
    expect(() => parseColor('rgb(1,2,3)')).toThrow(TypeError);
  });
});

describe('luminous light tokens', () => {
  test('every supported text pair meets WCAG AA for body text', () => {
    const failures = lightTextPairs
      .map((pair) => ({ ...pair, ratio: contrastRatio(lightTextColor(pair.text), pair.background) }))
      .filter((pair) => pair.ratio < t.accessibility.minimumTextContrast)
      .map((pair) => `${pair.text} on ${pair.on}: ${pair.ratio.toFixed(2)}`);
    expect(failures).toEqual([]);
  });

  test('covers each text role on every light layer, including glows and the action gradient', () => {
    const layers = new Set(lightTextPairs.map((pair) => pair.on));
    for (const layer of ['paper', 'paperDeep', 'surface', 'surfaceRaised', 'surfaceSunken', 'surfaceTint', 'glowSun', 'glowWarm', 'glowAqua']) {
      expect(layers.has(layer)).toBe(true);
    }
    expect(lightTextPairs.filter((pair) => pair.text === 'onAction')).toHaveLength(
      light.gradient.action.length + light.gradient.actionPressed.length);
  });

  test('text over translucent glass on paper keeps AA', () => {
    for (const role of ['ink', 'secondary', 'action', 'error'] as const) {
      expect(contrastRatio(lightTextColor(role), light.color.glass, light.color.paper)).toBeGreaterThanOrEqual(4.5);
    }
  });

  test('graphics-only colours are kept out of the text pairs', () => {
    // actionLight fails AA on warm glows, so it must never be offered as a text colour.
    expect(contrastRatio(light.color.actionLight, light.color.glowWarm)).toBeLessThan(4.5);
    expect(lightTextPairs.some((pair) => (pair.text as string) === 'actionLight')).toBe(false);
  });
});

describe('numbered variant contrast', () => {
  test('the unset and empty selectors retain the original Open Mat values by reference', () => {
    const core = resolveTheme();
    expect(core.variant).toBeNull();
    expect(core.t).toBe(openMat);
    expect(resolveTheme('')).toBe(core);
    expect(resolveTheme('constructor')).toBe(core);
  });

  const ids = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10'];
  test.each(ids)('variant %s meets AA for text, controls and essential graphics', (id) => {
    const { variant, lightTextPairs } = resolveTheme(id);
    if (!variant) throw new Error(`Missing variant ${id}`);
    const { color, layers, surfaces, native } = variant;
    const { chrome } = color;
    const bodyText: [label: string, foreground: string, background: string][] = lightTextPairs
      .map(({ text, on, background }) => [`${text} on ${on}`, text === 'action' ? color.actionText : color[text], background]);
    bodyText.push(
      ['selected choice text', color.selectedInk, color.selectedFill],
      ['unselected tab label', chrome.tabUnselected, surfaces.tabBar.fill],
      ['selected tab label', chrome.tabSelectedLabel, surfaces.tabBar.fill],
    );
    for (const [surface, { fill }] of Object.entries(surfaces)) {
      bodyText.push([`ink on ${surface}`, color.ink, fill], [`secondary on ${surface}`, color.secondary, fill]);
    }
    for (const [layer, stops] of Object.entries({ page: layers.gradient.page, card: layers.gradient.surface })) {
      for (const [, background] of stops) bodyText.push([`secondary on ${layer} gradient`, color.secondary, background]);
    }

    const controls: typeof bodyText = [
      ['selected tab icon', chrome.tabSelected, chrome.tabPill],
      ['unselected tab icon', chrome.tabUnselected, surfaces.tabBar.fill],
      ['selected choice check', color.selectedFill, color.selectedInk],
      ['large values on raised surface', color.ink, color.surfaceRaised],
    ];
    for (const background of [color.canvas, color.surface, color.surfaceRaised, color.surfaceSunken, color.surfaceTint, color.selection]) {
      controls.push([`control border on ${background}`, color.controlBorder, background]);
      controls.push([`action border on ${background}`, color.actionBorder, background]);
    }
    if (native.tabMarker.height) controls.push(['selected tab marker', chrome.tabMarker, surfaces.tabBar.fill]);
    if (native.hero) {
      const { hero } = native;
      bodyText.push(['Today hero copy', hero.ink, hero.fill], ['Today action', hero.action.ink, hero.action.fill],
        ['Today action pressed', hero.action.ink, hero.action.pressed]);
    }
    if (native.workout) {
      const { workout } = native;
      bodyText.push(['workout heading', workout.ink, workout.fill], ['workout metadata', workout.secondary, workout.fill],
        ['workout and pause numerals', workout.numeral, workout.fill], ['pressed workout numerals', workout.numeral, workout.topBar]);
      controls.push(['workout control border', workout.controlBorder, workout.fill], ['status bar ink', workout.ink, workout.topBar],
        ['workout error border', workout.error, workout.fill]);
    }
    if (native.forestAction) {
      const { forestAction } = native;
      bodyText.push(['forest action', forestAction.ink, forestAction.fill],
        ['forest action pressed', forestAction.ink, forestAction.pressed]);
    }

    const failures = ([[4.5, bodyText], [3, controls]] as const).flatMap(([minimum, pairs]) =>
      pairs.flatMap(([label, foreground, background]) => {
        const ratio = contrastRatio(foreground, background, color.canvas);
        return ratio < minimum ? [`${label}: ${ratio.toFixed(2)} < ${minimum}`] : [];
      }));
    expect(failures).toEqual([]);
  });
});
