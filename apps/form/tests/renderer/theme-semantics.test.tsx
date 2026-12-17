import { describe, expect, test } from '@jest/globals';
import { contrastRatio } from '../../src/features/shared/contrast';
import { resolveTheme, variantThemeRegistry } from '../../src/features/shared/tokens';
import { initialState, reducer } from '../../src/variants/a/model';
import {
  barsFor, entriesFrom, grouped, inRange, kgText, KG_PER_SET, rangeLabel, totalsOf, weightLifted, type RecordLike,
} from '../../src/variants/a/progressModel';

const VARIANTS = Object.keys(variantThemeRegistry).sort();

describe('Editorial Progress figures', () => {
  const history: RecordLike[] = [
    { id: 'h1', day: 'Mon, Oct 5', min: 31, sets: 11, week: 3 },
    { id: 'h2', day: 'Mon, Sep 28', min: 35, sets: 11, week: 2 },
  ];

  test('4-week, 12-week and all-time ranges grow, and the bars match the range', () => {
    const entries = entriesFrom(history);
    const four = inRange(entries, '4w');
    const twelve = inRange(entries, '12w');
    const all = inRange(entries, 'all');
    expect(four.length).toBeGreaterThan(0);
    expect(twelve.length).toBeGreaterThan(four.length);
    expect(all.length).toBeGreaterThan(twelve.length);
    expect(four.every((entry) => entry.weeksAgo < 4)).toBe(true);
    expect(twelve.every((entry) => entry.weeksAgo < 12)).toBe(true);
    expect(barsFor(entries, '4w')).toHaveLength(4);
    expect(barsFor(entries, '12w')).toHaveLength(12);
    expect(barsFor(entries, 'all')).toHaveLength(12);
    expect(barsFor(entries, '4w').reduce((sum, bar) => sum + bar.count, 0)).toBe(four.length);
    expect(barsFor(entries, '12w').reduce((sum, bar) => sum + bar.count, 0)).toBe(twelve.length);
    expect(rangeLabel('4w')).toBe('4 weeks');
    expect(rangeLabel('all')).toBe('All time');
  });

  test('totals add up and weight lifted widens from workout to month to year to all time', () => {
    const entries = entriesFrom(history);
    const totals = totalsOf(inRange(entries, '4w'));
    expect(totals.workouts).toBe(inRange(entries, '4w').length);
    expect(totals.kg).toBe(inRange(entries, '4w').reduce((sum, entry) => sum + entry.kg, 0));
    const lifted = weightLifted(entries);
    expect(lifted.workout).toBe(Math.round(11 * KG_PER_SET));
    expect(lifted.month).toBeGreaterThanOrEqual(lifted.workout);
    expect(lifted.year).toBeGreaterThanOrEqual(lifted.month);
    expect(lifted.all).toBeGreaterThanOrEqual(lifted.year);
    expect(lifted.all).toBe(totalsOf(inRange(entries, 'all')).kg);
    // A workout saved with measured weight counts those kilograms, not the plan average.
    const measured = weightLifted(entriesFrom([{ id: 'w9', day: 'Wed, Oct 7', min: 18, sets: 3, week: 3, kg: 1234 }, ...history]));
    expect(measured.workout).toBe(1234);
    expect(measured.all).toBe(lifted.all + 1234);
  });

  test('numbers are grouped without a locale', () => {
    expect(grouped(0)).toBe('0');
    expect(grouped(999)).toBe('999');
    expect(grouped(1100)).toBe('1,100');
    expect(grouped(1234567.4)).toBe('1,234,567');
    expect(kgText(49200)).toBe('49,200 kg');
  });

  test('the demo reducer remembers the range and a saved workout records its lifted weight', () => {
    const start = initialState();
    expect(start.range).toBe('4w');
    const twelve = reducer(start, { type: 'select-range', range: '12w' });
    expect(twelve.range).toBe('12w');
    expect(reducer(twelve, { type: 'select-range', range: '12w' })).toBe(twelve);
    const confirmed = { ...start, confirmed: [{ move: 0, set: 0, reps: 10, kg: 20 }, { move: 0, set: 1, reps: 8, kg: 25 }] };
    const saved = reducer(confirmed, { type: 'save' });
    expect(saved.history[0].kg).toBe(10 * 20 + 8 * 25);
    expect(saved.history).toHaveLength(start.history.length + 1);
  });

  test('only the period in progress is marked current, in every range', () => {
    const entries = entriesFrom(history);
    for (const range of ['4w', '12w', 'all'] as const) {
      const bars = barsFor(entries, range);
      expect(bars.filter((bar) => bar.current)).toHaveLength(1);
      expect(bars[bars.length - 1].current).toBe(true);
    }
    expect(barsFor(entries, '4w').map((bar) => bar.label)).toEqual(['Sep 14', 'Sep 21', 'Sep 28', 'Oct 5']);
    expect(barsFor(entries, 'all')[11]).toMatchObject({ label: 'Oct', current: true });
  });
});

/** The hue family a hex sits in, coarse enough to tell saved / change / problem apart. */
function hue(hex: string): number {
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === min) return -1;
  const d = max - min;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (Math.round(h * 60) + 360) % 360;
}

describe('every theme tells saved, change and problem apart', () => {
  test.each(VARIANTS)('theme %s: saved and problem never share a colour, and each reads on its own surface', (id) => {
    const { color } = variantThemeRegistry[id];
    // The three states must not collapse into the ink colour or into each other (05, 06, 07, 09 and 10 once did).
    expect(color.success.toLowerCase()).not.toBe(color.error.toLowerCase());
    expect(color.success.toLowerCase()).not.toBe(color.warning.toLowerCase());
    expect(color.error.toLowerCase()).not.toBe(color.warning.toLowerCase());
    // Precision Grid is deliberately monochrome: its problem state is ink with a heavy rule and an alert glyph, and the
    // destructive action is black too, so red stays the one primary colour.
    if (id !== '06') expect(color.error.toLowerCase()).not.toBe(color.ink.toLowerCase());
    expect(color.warning.toLowerCase()).not.toBe(color.ink.toLowerCase());
    for (const [label, fg, bg] of [
      ['saved', color.success, color.successSurface], ['warning', color.warning, color.warningSurface],
      ['problem', color.error, color.errorSurface],
    ] as const) {
      expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(fg, color.canvas)).toBeGreaterThanOrEqual(4.5);
      expect(`${id} ${label}`).toBeTruthy();
    }
    // Colour is never the only cue, but the three should still be visibly different hues.
    const hues = [hue(color.success), hue(color.error)];
    if (hues.every((value) => value >= 0)) {
      const gap = Math.abs(hues[0] - hues[1]);
      expect(Math.min(gap, 360 - gap)).toBeGreaterThan(20);
    }
  });

  test.each(VARIANTS)('theme %s: every set-chip number reads at 4.5:1 or better in every state', (id) => {
    const { variant } = resolveTheme(id);
    if (!variant) throw new Error(`Missing ${id}`);
    const { color, native } = variant;
    const solid = native.setChip?.done === 'solid';
    const states: [string, string, string[]][] = [
      ['done', solid ? color.selectedInk : color.success, solid ? [color.selectedFill] : [color.successSurface, color.canvas, color.surface]],
      ['unconfirmed', color.warning, [color.warningSurface]],
      ['current', color.ink, [color.canvas, color.surface]],
      ['pending and not started', color.secondary, [color.canvas, color.surface, color.surfaceSunken]],
    ];
    const failures = states.flatMap(([state, ink, backgrounds]) => backgrounds.flatMap((background) => {
      const ratio = contrastRatio(ink, background);
      return ratio >= 4.5 ? [] : [`${id} ${state} ${ink} on ${background}: ${ratio.toFixed(2)}`];
    }));
    expect(failures).toEqual([]);
  });

  test.each(VARIANTS)('theme %s: an unconfirmed set never borrows the logged look', (id) => {
    const { color, native } = variantThemeRegistry[id];
    // A set that failed to save is drawn with the warning colours; only an acknowledged set uses the done colours.
    expect(color.warning.toLowerCase()).not.toBe(color.success.toLowerCase());
    expect(color.warningSurface.toLowerCase()).not.toBe(color.successSurface.toLowerCase());
    if (native.setChip?.done === 'solid') {
      expect(color.warningSurface.toLowerCase()).not.toBe(color.selectedFill.toLowerCase());
      expect(color.warning.toLowerCase()).not.toBe(color.selectedInk.toLowerCase());
    }
  });

  test('theme 04: every set number clears 4.5:1 on every chip fill and the ochre rings have a dark twin', () => {
    const { color } = variantThemeRegistry['04'];
    // The ochre action colour fails 3:1 as a ring on cream, so "today", "next" and "current" markers use actionBorder.
    expect(contrastRatio(color.action, color.canvas)).toBeLessThan(3);
    expect(contrastRatio(color.actionBorder, color.canvas)).toBeGreaterThanOrEqual(3);
    for (const fill of [color.canvas, color.surface, color.surfaceRaised, color.surfaceTint, color.selection, color.successSurface, color.warningSurface]) {
      for (const ink of [color.success, color.warning, color.ink, color.secondary]) expect(contrastRatio(ink, fill)).toBeGreaterThanOrEqual(4.5);
    }
  });

  test('themes 05 and 06: a destructive action is its own colour and carries white or black ink at 4.5:1', () => {
    for (const id of ['05', '06', '07']) {
      const { native, color } = variantThemeRegistry[id];
      const destructive = native.destructiveAction;
      if (!destructive) throw new Error(`Missing destructive action for ${id}`);
      expect(contrastRatio(destructive.ink, destructive.fill)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(destructive.ink, destructive.pressed)).toBeGreaterThanOrEqual(4.5);
      expect(destructive.fill.toLowerCase()).not.toBe(color.action.toLowerCase());
      expect(contrastRatio(destructive.fill, color.canvas)).toBeGreaterThanOrEqual(3);
    }
  });

  test('theme 07: a change is tangerine, a save is blue and a problem is crimson, each readable and distinct', () => {
    const { color, native, layers } = variantThemeRegistry['07'];
    const { changeAccent, changeSurface, changeInk, success, error } = color;
    if (!changeAccent || !changeSurface || !changeInk) throw new Error('07 needs change colours');
    expect(contrastRatio(changeInk, changeSurface)).toBeGreaterThanOrEqual(4.5);
    expect(new Set([hue(changeAccent), hue(success), hue(error)]).size).toBe(3);
    expect(Math.abs(hue(changeAccent) - hue(success))).toBeGreaterThan(90);
    if (!native.changeAction) throw new Error('07 needs a change action');
    expect(contrastRatio(native.changeAction.ink, native.changeAction.fill)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(native.changeAction.ink, native.changeAction.pressed)).toBeGreaterThanOrEqual(4.5);
    // The old tangerine focus ring read as "change"; the ring is now ink.
    expect(color.focus.toLowerCase()).toBe(color.ink.toLowerCase());
    expect(layers.color.focus.toLowerCase()).toBe(color.ink.toLowerCase());
    // Chart marks are graphics: they need 3:1 on the card they sit on.
    expect(contrastRatio(color.chart, color.surface)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(color.chartSelected, color.surface)).toBeGreaterThanOrEqual(3);
  });

  test('theme 10 keeps its glow soft and gives the warning and problem states their own hues', () => {
    const { layers, color } = variantThemeRegistry['10'];
    const alpha = Number(/rgba\([^)]*,\s*([0-9.]+)\)/.exec(layers.glow.action)?.[1] ?? 1);
    expect(alpha).toBeLessThanOrEqual(0.25);
    expect(hue(color.warning)).not.toBe(hue(color.error));
    expect(contrastRatio(color.secondary, color.canvas)).toBeGreaterThanOrEqual(7);
  });

  test('theme 09 draws crisp control edges at 3:1 and a thicker focus ring', () => {
    const theme = variantThemeRegistry['09'];
    for (const [name, surface] of Object.entries(theme.surfaces)) {
      if (!surface.borderWidth) continue;
      expect(`${name} ${contrastRatio(surface.borderColor, theme.color.canvas) >= 3}`).toBe(`${name} true`);
    }
    expect(theme.stroke.focus).toBeGreaterThanOrEqual(3);
    expect(theme.stroke.control).toBeGreaterThanOrEqual(2);
    expect(contrastRatio(theme.color.controlBorder, theme.color.surface)).toBeGreaterThanOrEqual(3);
  });

  test('per-theme layout overrides reach the layout tokens of that theme only', () => {
    const core = resolveTheme();
    const clear = resolveTheme('09');
    expect(clear.L.frame.minimumTarget).toBeGreaterThan(core.L.frame.minimumTarget);
    expect(clear.L.setChips.target).toBeGreaterThan(core.L.setChips.target);
    expect(clear.L.button.minHeight).toBeGreaterThan(core.L.button.minHeight);
    expect(clear.L.field.controlTarget).toBeGreaterThanOrEqual(52);
    expect(resolveTheme('02').L.frame.minimumTarget).toBe(core.L.frame.minimumTarget);
    expect(clear.L.frame.gutter).toBe(22);
  });

  test('theme 02 separates cards from the page with a visible edge', () => {
    const theme = variantThemeRegistry['02'];
    expect(contrastRatio(theme.surfaces.card.borderColor, theme.color.canvas)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(theme.color.success, theme.color.successSurface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(theme.color.focus, theme.color.canvas)).toBeGreaterThanOrEqual(7);
  });

  test.each(VARIANTS)('theme %s: chart marks read as graphics and the selected week stands apart from the rest', (id) => {
    const { color } = variantThemeRegistry[id];
    // Both marks are graphics on the page and on cards (3:1). The selected or current week is told apart by its own
    // colour as well as its ink label: 01 once drew both in one green, and 02 drew lime on white (1.1:1).
    for (const mark of [color.chart, color.chartSelected]) {
      expect(`${id} ${mark} on canvas ${contrastRatio(mark, color.canvas) >= 3}`).toBe(`${id} ${mark} on canvas true`);
      expect(`${id} ${mark} on surface ${contrastRatio(mark, color.surface) >= 3}`).toBe(`${id} ${mark} on surface true`);
    }
    expect(contrastRatio(color.chartSelected, color.chart)).toBeGreaterThanOrEqual(2.3);
    // Recorded workouts never borrow the hue of a plan change (10's lavender once drew both).
    if (color.changeAccent) {
      const gap = Math.abs(hue(color.chart) - hue(color.changeAccent));
      expect(Math.min(gap, 360 - gap)).toBeGreaterThan(30);
    }
  });

  test('theme 10 lifts its cards, sheets and bars off the night page with a visible rim', () => {
    const theme = variantThemeRegistry['10'];
    for (const role of ['card', 'panel', 'sheet', 'toast', 'tabBar', 'footer'] as const) {
      expect(`${role} ${contrastRatio(theme.surfaces[role].borderColor, theme.color.canvas) >= 2}`).toBe(`${role} true`);
    }
    expect(contrastRatio(theme.color.line, theme.color.surface)).toBeGreaterThanOrEqual(1.7);
    expect(theme.layers.color.hairline).toBe(theme.color.hairline);
  });

  test('theme 01 keeps its primary action quiet and theme 02 keeps its lime glow mature', () => {
    const editorial = variantThemeRegistry['01'];
    // A flat ink-green fill and a print-like shadow, no glossy gradient or halo.
    expect(new Set(editorial.layers.gradient.action.map(([, stop]) => stop.toLowerCase()))).toEqual(new Set([editorial.color.action.toLowerCase()]));
    for (const shadow of [editorial.layers.glow.action, editorial.layers.glow.actionPressed]) {
      const blur = Number(/^\S+\s+\S+\s+(\d+)px/.exec(shadow)?.[1] ?? Infinity);
      expect(blur).toBeLessThanOrEqual(4);
    }
    const lab = variantThemeRegistry['02'];
    for (const glow of [lab.layers.glow.action, lab.layers.glow.actionPressed]) {
      const alpha = Number(/rgba\([^)]*,\s*([0-9.]+)\)/.exec(glow)?.[1] ?? 1);
      expect(alpha).toBeLessThanOrEqual(0.25);
    }
  });

  test('themes that opt into editorial Progress ask for ranges, weight and a date-first history together', () => {
    const opted = VARIANTS.filter((id) => variantThemeRegistry[id].native.progress);
    expect(opted).toContain('01');
    for (const id of opted) expect(variantThemeRegistry[id].native.progress).toEqual({ ranges: true, weight: true, dateFirst: true });
  });
});
