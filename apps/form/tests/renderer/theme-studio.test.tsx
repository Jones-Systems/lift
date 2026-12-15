import { describe, expect, test } from '@jest/globals';
import { chooseTheme, resolveTheme, themeParam, variantThemeRegistry } from '../../src/features/shared/tokens';
import {
  CORE_ID, frameAddress, frameKey, neighbourThemes, STUDIO_KEEP_ALIVE, STUDIO_NOTES, STUDIO_TEXT, STUDIO_THEME_IDS, STUDIO_VIEWS,
  stepTheme, studioChecks, studioSwatches, studioThemeAppearance, studioThemeName, touchFrames,
  type StudioThemeId,
} from '../../src/gallery/themeStudioModel';

const VARIANTS = Object.keys(variantThemeRegistry).sort();

describe('runtime theme choice', () => {
  test('?theme= accepts two-digit ids, single digits and the core spellings, and nothing else', () => {
    expect(themeParam('04')).toBe('04');
    expect(themeParam('4')).toBe('04');
    expect(themeParam(' 10 ')).toBe('10');
    expect(themeParam('core')).toBe('core');
    expect(themeParam('CORE')).toBe('core');
    expect(themeParam('0')).toBe('core');
    expect(themeParam('00')).toBe('core');
    for (const bad of ['11', '99', 'constructor', '__proto__', '04x', '', '  ', null, undefined]) expect(themeParam(bad)).toBeNull();
  });

  test('a build that bakes a variant keeps it, whatever the address says', () => {
    expect(chooseTheme('05', '?theme=02')).toEqual({ id: '05', source: 'build' });
    expect(chooseTheme('05', '?theme=core')).toEqual({ id: '05', source: 'build' });
    // An unknown baked value is Core, and an address can still not re-theme a shipped build.
    expect(chooseTheme('99', '?theme=02')).toEqual({ id: 'core', source: 'build' });
  });

  test('an unbaked web bundle follows the address and otherwise stays Core', () => {
    expect(chooseTheme(undefined, '?gallery=1&theme=07&screen=today')).toEqual({ id: '07', source: 'address' });
    expect(chooseTheme('', '?theme=3')).toEqual({ id: '03', source: 'address' });
    expect(chooseTheme(undefined, '?theme=core')).toEqual({ id: 'core', source: 'address' });
    expect(chooseTheme(undefined, '?theme=bogus')).toEqual({ id: 'core', source: 'default' });
    expect(chooseTheme(undefined, '')).toEqual({ id: 'core', source: 'default' });
    expect(chooseTheme(undefined, null)).toEqual({ id: 'core', source: 'default' });
  });

  test('every registered theme resolves to its own layout without touching Open Mat', () => {
    const core = resolveTheme();
    for (const id of VARIANTS) {
      const theme = resolveTheme(id);
      expect(theme.variant?.id).toBe(id);
      expect(theme.t).not.toBe(core.t);
    }
  });
});

describe('Theme Studio model', () => {
  test('lists Core first, then all ten Form Lab themes in order', () => {
    expect(STUDIO_THEME_IDS).toEqual([CORE_ID, '01', '02', '03', '04', '05', '06', '07', '08', '09', '10']);
    expect(STUDIO_VIEWS.map((view) => view.id)).toEqual(['today', 'plan', 'workout', 'progress', 'onboarding', 'coach', 'logging']);
    expect(new Set(STUDIO_VIEWS.map((view) => view.key)).size).toBe(STUDIO_VIEWS.length);
  });

  test('a frame address is the view page with the theme and, only when not standard, the text size', () => {
    const today = frameAddress('/', { theme: '04', view: 'today', text: 'standard' });
    expect(today).toBe('/?gallery=1&direction=a&screen=today&theme=04');
    expect(frameAddress('/x/', { theme: 'core', view: 'workout', text: 'ax2' })).toBe('/x/?gallery=1&direction=a&screen=workout&theme=core&text=ax2');
    const onboarding = new URLSearchParams(frameAddress('/', { theme: '09', view: 'onboarding', text: 'large' }).split('?')[1]);
    expect(onboarding.get('page')).toBe('onboarding-v3');
    expect(onboarding.get('theme')).toBe('09');
    expect(onboarding.get('text')).toBe('large');
    // Every address the Studio can build is one theme/view/text, and every one is distinct.
    const keys = new Set<string>();
    const urls = new Set<string>();
    for (const theme of STUDIO_THEME_IDS) {
      for (const view of STUDIO_VIEWS) {
        for (const text of STUDIO_TEXT) {
          const choice = { theme, view: view.id, text };
          keys.add(frameKey(choice));
          urls.add(frameAddress('/', choice));
        }
      }
    }
    expect(keys.size).toBe(11 * 7 * 3);
    expect(urls.size).toBe(11 * 7 * 3);
  });

  test('every theme in an address resolves through the same selector the app uses', () => {
    for (const theme of STUDIO_THEME_IDS) {
      const url = frameAddress('/', { theme, view: 'today', text: 'standard' });
      expect(chooseTheme(undefined, url.slice(url.indexOf('?'))).id).toBe(theme);
    }
  });

  test('keep-alive moves a revisited frame to the front, never repeats, and reports what falls off', () => {
    expect(touchFrames([], 'a')).toEqual({ order: ['a'], evicted: [] });
    expect(touchFrames(['a', 'b', 'c'], 'c')).toEqual({ order: ['c', 'a', 'b'], evicted: [] });
    const full = Array.from({ length: STUDIO_KEEP_ALIVE }, (_, i) => `k${i}`);
    const next = touchFrames(full, 'new');
    expect(next.order).toHaveLength(STUDIO_KEEP_ALIVE);
    expect(next.order[0]).toBe('new');
    expect(next.evicted).toEqual([`k${STUDIO_KEEP_ALIVE - 1}`]);
    expect(touchFrames(full, 'k3', 4)).toEqual({ order: ['k3', 'k0', 'k1', 'k2'], evicted: full.filter((key) => !['k3', 'k0', 'k1', 'k2'].includes(key)) });
  });

  test('theme stepping wraps around the ends and its neighbours are the ones to warm up', () => {
    expect(stepTheme('core', -1)).toBe('10');
    expect(stepTheme('10', 1)).toBe('core');
    expect(stepTheme('04', 1)).toBe('05');
    expect(stepTheme('04', -4)).toBe('core');
    expect(stepTheme('04', 11)).toBe('04');
    expect(neighbourThemes('core')).toEqual(['01', '10']);
    expect(stepTheme('zz' as StudioThemeId, 1)).toBe('01');
  });

  test('every theme has a name, an appearance, swatches, a note and passing contrast rows', () => {
    for (const id of STUDIO_THEME_IDS) {
      expect(studioThemeName(id).length).toBeGreaterThan(3);
      expect(['light', 'dark']).toContain(studioThemeAppearance(id));
      expect(STUDIO_NOTES[id].length).toBeGreaterThan(20);
      expect(studioSwatches(id).length).toBeGreaterThanOrEqual(6);
      const rows = studioChecks(id);
      expect(rows).toHaveLength(6);
      expect(rows.filter((row) => !row.pass).map((row) => `${id} ${row.label}: ${row.ratio}`)).toEqual([]);
    }
    expect(studioThemeAppearance('02')).toBe('dark');
    expect(studioThemeAppearance('10')).toBe('dark');
    expect(studioThemeAppearance('01')).toBe('light');
    expect(studioSwatches('07').some((swatch) => swatch.name === 'Change')).toBe(true);
  });
});
