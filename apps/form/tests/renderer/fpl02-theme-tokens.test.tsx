// FPL-02 theme audit: every build-time variant keeps its semantic roles apart (success, warning and error never share
// ink or a surface, and never pass for a selection), keeps them legible, and ranks its elevation so cards, toasts and
// sheets sit at visibly different heights. The base AA sweep lives in light-contrast.test.tsx; this file adds the
// distinctness and hierarchy rules that a pure contrast check cannot see.
import { describe, expect, test } from '@jest/globals';
import { colorDifference, contrastRatio } from '../../src/features/shared/contrast';
import { controlState, resolveTheme } from '../../src/features/shared/tokens';
import { tokens as openMat } from '../../src/variants/a/tokens';

const ids = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10'] as const;
const roles = ['success', 'warning', 'error'] as const;

/** Clearly different at a glance, not merely measurably different (about 2.3 is the smallest visible step). */
const DISTINCT_INK = 20;
const DISTINCT_SURFACE = 6;

function variant(id: string) {
  const theme = resolveTheme(id).variant;
  if (!theme) throw new Error(`Missing variant ${id}`);
  return theme;
}

function pairs<T>(items: readonly T[]): [T, T][] {
  return items.flatMap((a, i) => items.slice(i + 1).map((b): [T, T] => [a, b]));
}

/** Splits a CSS box-shadow list on its top-level commas (rgba() keeps its own). */
function shadowLayers(shadow: string): string[] {
  const layers: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < shadow.length; i += 1) {
    if (shadow[i] === '(') depth += 1;
    else if (shadow[i] === ')') depth -= 1;
    else if (shadow[i] === ',' && depth === 0) { layers.push(shadow.slice(start, i).trim()); start = i + 1; }
  }
  layers.push(shadow.slice(start).trim());
  return layers;
}

function alphaOf(color: string): number {
  if (color.startsWith('rgba(')) return Number(color.slice(5, -1).split(',')[3]);
  const hex = color.slice(1);
  return hex.length === 8 ? parseInt(hex.slice(6), 16) / 255 : 1;
}

/**
 * How far an outer shadow reaches below its surface: vertical offset plus blur plus spread of its deepest visible
 * layer. Inset highlights and fully transparent placeholders reach nowhere.
 */
function reach(shadow: string): number {
  return Math.max(0, ...shadowLayers(shadow).flatMap((layer) => {
    const parts = layer.split(/\s+/);
    const color = parts.find((part) => part.startsWith('#') || part.startsWith('rgba('));
    if (parts.includes('inset') || (color && alphaOf(color) === 0)) return [];
    const [, y = 0, blur = 0, spread = 0] = parts.filter((part) => /^-?[\d.]+(px)?$/.test(part)).map((part) => parseFloat(part));
    return [Math.abs(y) + blur + Math.max(0, spread)];
  }));
}

describe('colorDifference', () => {
  test('matches the CIE76 reference points', () => {
    expect(colorDifference('#ffffff', '#ffffff')).toBe(0);
    expect(colorDifference('#000000', '#ffffff')).toBeCloseTo(100, 1);
    // A translucent wash composites over its base before it is compared.
    expect(colorDifference('#00000000', '#ffffff')).toBeCloseTo(0, 5);
    expect(colorDifference('#00000000', '#000000', '#000000')).toBeCloseTo(0, 5);
    // Symmetric, and a just-visible step is small.
    expect(colorDifference('#E2F0E5', '#E9F0E3')).toBeCloseTo(colorDifference('#E9F0E3', '#E2F0E5'), 10);
    expect(colorDifference('#E2F0E5', '#E9F0E3')).toBeLessThan(DISTINCT_SURFACE);
  });
});

describe('semantic roles stay distinct', () => {
  test.each(ids)('variant %s: success, warning and error inks differ from each other and from body ink', (id) => {
    const { color } = variant(id);
    const close = [
      ...pairs(roles).map(([a, b]) => [`${a} ~ ${b}`, colorDifference(color[a], color[b], color.canvas)] as const),
      ...roles.map((role) => [`${role} ~ ink`, colorDifference(color[role], color.ink, color.canvas)] as const),
    ].filter(([, difference]) => difference < DISTINCT_INK).map(([label, difference]) => `${label}: ΔE ${difference.toFixed(1)}`);
    expect(close).toEqual([]);
  });

  test.each(ids)('variant %s: semantic surfaces differ from each other and from the selection tint', (id) => {
    const { color } = variant(id);
    const surface = (role: (typeof roles)[number]) => color[`${role}Surface`];
    const close = [
      ...pairs(roles).map(([a, b]) => [`${a}Surface ~ ${b}Surface`, colorDifference(surface(a), surface(b), color.canvas)] as const),
      ...roles.map((role) => [`${role}Surface ~ selection`, colorDifference(surface(role), color.selection, color.canvas)] as const),
      ...roles.map((role) => [`${role}Surface ~ surface`, colorDifference(surface(role), color.surface, color.canvas)] as const),
    ].filter(([, difference]) => difference < DISTINCT_SURFACE).map(([label, difference]) => `${label}: ΔE ${difference.toFixed(1)}`);
    expect(close).toEqual([]);
  });

  test('the Open Mat core keeps its semantic inks apart too', () => {
    const { color } = openMat;
    for (const [a, b] of pairs(roles)) expect(colorDifference(color[a], color[b])).toBeGreaterThanOrEqual(DISTINCT_INK);
    for (const role of roles) expect(colorDifference(color[role], color.ink)).toBeGreaterThanOrEqual(DISTINCT_INK);
    for (const [a, b] of pairs(roles)) {
      expect(colorDifference(color[`${a}Surface`], color[`${b}Surface`])).toBeGreaterThanOrEqual(DISTINCT_SURFACE);
    }
  });
});

describe('semantic roles stay legible', () => {
  test.each(ids)('variant %s: status text reads on every surface it lands on, and body text reads on status surfaces', (id) => {
    const { color } = variant(id);
    const grounds = {
      canvas: color.canvas, paper: color.paper, surface: color.surface, surfaceRaised: color.surfaceRaised,
      surfaceSunken: color.surfaceSunken,
    };
    const checks: [string, string, string][] = [];
    for (const role of roles) {
      checks.push([`${role} on ${role}Surface`, color[role], color[`${role}Surface`]]);
      for (const [name, ground] of Object.entries(grounds)) checks.push([`${role} on ${name}`, color[role], ground]);
      for (const text of ['ink', 'secondary'] as const) checks.push([`${text} on ${role}Surface`, color[text], color[`${role}Surface`]]);
    }
    const failures = checks
      .map(([label, text, ground]) => [label, contrastRatio(text, ground, color.canvas)] as const)
      .filter(([, ratio]) => ratio < 4.5)
      .map(([label, ratio]) => `${label}: ${ratio.toFixed(2)}`);
    expect(failures).toEqual([]);
  });

  test.each(ids)('variant %s: the pressed action and Today hero keep their ink legible and visibly change', (id) => {
    const { color, native } = variant(id);
    expect(contrastRatio(color.onAction, color.actionPressed, color.canvas)).toBeGreaterThanOrEqual(4.5);
    if (native.hero) {
      const { action } = native.hero;
      expect(contrastRatio(action.ink, action.pressed, color.canvas)).toBeGreaterThanOrEqual(4.5);
      expect(colorDifference(action.fill, action.pressed, color.canvas)).toBeGreaterThan(2.3);
    }
  });
});

describe('elevation hierarchy', () => {
  // 06 is a deliberately flat, outlined theme: every level is a transparent placeholder and borders carry the depth.
  const shadowed = ids.filter((id) => id !== '06');

  test('06 stays flat at every level', () => {
    const { layers } = variant('06');
    for (const level of ['e1', 'e2', 'e3', 'sheet'] as const) expect(reach(layers.elevation[level])).toBe(0);
  });

  test.each(shadowed)('variant %s: e2 sits above e1 and e3 above e2', (id) => {
    const { elevation } = variant(id).layers;
    expect(reach(elevation.e2)).toBeGreaterThan(reach(elevation.e1));
    expect(reach(elevation.e3)).toBeGreaterThan(reach(elevation.e2));
    expect(reach(elevation.sheet)).toBeGreaterThan(0);
  });

  test.each(ids)('variant %s: panels lie flat or at e1, toasts float at e3, sheets use the sheet shadow', (id) => {
    const { layers: { elevation }, surfaces } = variant(id);
    expect(reach(surfaces.panel.boxShadow)).toBeLessThanOrEqual(reach(elevation.e1));
    expect(reach(surfaces.card.boxShadow)).toBeLessThanOrEqual(reach(elevation.e2));
    expect(reach(surfaces.card.boxShadow)).toBeGreaterThanOrEqual(reach(surfaces.panel.boxShadow));
    expect(surfaces.toast.boxShadow).toBe(elevation.e3);
    expect(surfaces.sheet.boxShadow).toBe(elevation.sheet);
    // A flat theme (06) has no shadow to rank; every other theme floats its toasts above its cards.
    if (reach(elevation.e3) > 0) expect(reach(surfaces.toast.boxShadow)).toBeGreaterThan(reach(surfaces.card.boxShadow));
  });

  test.each(['02', '10'])('dark variant %s lifts each level with a top-edge highlight instead of a lighter shadow', (id) => {
    const { appearance, layers: { elevation } } = variant(id);
    expect(appearance).toBe('dark');
    for (const level of ['e1', 'e2', 'e3', 'sheet'] as const) expect(elevation[level]).toMatch(/^inset 0 1px 0 rgba\(/);
  });

  test.each(ids)('variant %s: a pressed action glows tighter than a resting one', (id) => {
    const { glow } = variant(id).layers;
    if (reach(glow.action) === 0) {
      expect(reach(glow.actionPressed)).toBe(0);
      return;
    }
    expect(glow.actionPressed).not.toBe(glow.action);
    expect(reach(glow.actionPressed)).toBeLessThan(reach(glow.action));
  });
});

describe('control state tokens', () => {
  test('the press wash is a light translucent veil and the spinner turns at the shared busy pace', () => {
    expect(controlState.pressWash).toBeGreaterThan(0);
    expect(controlState.pressWash).toBeLessThan(1);
    expect(controlState.spinMs).toBe(900);
  });
});
