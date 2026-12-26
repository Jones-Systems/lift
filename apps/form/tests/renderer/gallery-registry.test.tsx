import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Platform } from 'react-native';
import { useFonts } from 'expo-font';
import { appFonts, galleryFonts } from '../../src/fonts';
import { GalleryShell, parseRoute, routeQuery } from '../../src/GalleryShell';
import { findGalleryPage, galleryPages, GalleryPageView, galleryReachable } from '../../src/gallery/registry';

import { tokens as tokensA } from '../../src/variants/a/tokens';
import { tokens as tokensB } from '../../src/variants/b/generatedtokens';
import { tokens as tokensC } from '../../src/variants/c/generatedtokens';

jest.mock('expo-font', () => ({ useFonts: jest.fn(() => [true, null]) }));
const mockFonts = jest.mocked(useFonts);

const os = Platform.OS;
const setOs = (value: string) => Object.defineProperty(Platform, 'OS', { value, configurable: true });
const globals = globalThis as unknown as { __DEV__?: boolean };
const dev = globals.__DEV__;

afterEach(() => {
  setOs(os);
  globals.__DEV__ = dev;
});

describe('gallery page registry', () => {
  test('registers unique page ids with foundation first and round-trips route queries', () => {
    expect(galleryPages[0].id).toBe('foundation');
    expect(findGalleryPage('figure')?.title).toBe('Paper figure');
    expect(findGalleryPage(' Foundation ')?.id).toBe('foundation');
    expect(findGalleryPage('missing')).toBeNull();
    expect(new Set(galleryPages.map((page) => page.id)).size).toBe(galleryPages.length);

    expect(parseRoute('http://localhost/?gallery=1&page=figure').page).toBe('figure');
    expect(parseRoute('http://localhost/?gallery=1&page=Foundation&capture=3').page).toBe('foundation');
    expect(parseRoute('http://localhost/?gallery=1&foundation=1').page).toBe('foundation');
    expect(parseRoute('http://localhost/?gallery=1&page=').page).toBe('');
    expect(parseRoute('http://localhost/?gallery=1&direction=a').page).toBeUndefined();
    expect(routeQuery(parseRoute('http://localhost/?gallery=1&page=figure'))).toBe('?gallery=1&page=figure');
  });

  test('renders registered ids and falls back to an interactive page index for unknown ids', async () => {
    const onOpen = jest.fn();
    const view = await render(<GalleryPageView id="figure" onOpen={onOpen} />);
    expect(screen.getByText('Paper figure')).toBeTruthy();
    expect(screen.getByTestId('figure-card-squat')).toBeTruthy();

    await view.rerender(<GalleryPageView id="nope" onOpen={onOpen} />);
    expect(screen.getByTestId('gallery-page-index')).toBeTruthy();
    expect(screen.getByText(/No page is registered as “nope”/)).toBeTruthy();
    for (const page of galleryPages) expect(screen.getByTestId(`gallery-page-${page.id}`)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('gallery-page-figure'));
    expect(onOpen).toHaveBeenCalledWith('figure');
  });
});

describe('release native builds', () => {
  test('gallery is unreachable in native release builds, renders null on iOS, and stays behind web ?gallery=1', async () => {
    expect(galleryReachable('web', false)).toBe(true);
    expect(galleryReachable('ios', true)).toBe(true);
    expect(galleryReachable('ios', false)).toBe(false);
    expect(galleryReachable('android', false)).toBe(false);

    setOs('ios');
    globals.__DEV__ = false;
    const { toJSON } = await render(<GalleryShell />);
    expect(toJSON()).toBeNull();

    const app = readFileSync(join(__dirname, '../../App.tsx'), 'utf8');
    expect(app).toMatch(/const query = Platform\.OS === 'web' && typeof window !== 'undefined'\s*\?\s*new URLSearchParams\(window\.location\.search\)\s*:\s*null;/);
    expect(app).toMatch(/const gallery = query\?\.get\('gallery'\) === '1';/);
    expect(app.match(/<GalleryShell \/>/g)).toHaveLength(1);
    expect(app).toMatch(/gallery \? <GalleryShell \/> :/);
  });
});

describe('font loading', () => {
  const families = (value: unknown): string[] => value && typeof value === 'object'
    ? Object.entries(value).flatMap(([key, item]) => key === 'fontFamily' ? [item as string] : families(item))
    : [];

  test('every family a design names is loaded before that design renders', () => {
    const app = Object.keys(appFonts);
    const gallery = [...app, ...Object.keys(galleryFonts)];
    const formal = ['SchibstedGrotesk_400Regular', 'SchibstedGrotesk_700Bold'];
    expect(new Set([...families(tokensA), ...formal])).toEqual(new Set(app));
    for (const family of formal) expect(Object.keys(galleryFonts)).not.toContain(family);
    for (const tokens of [tokensB, tokensC]) {
      expect(families(tokens).length).toBeGreaterThan(0);
      expect(families(tokens).filter((family) => !gallery.includes(family))).toEqual([]);
    }
  });

  test('nothing outside gallery directions B and C names a font that is absent at app start', () => {
    const src = join(__dirname, '../../src');
    const allowed = /^(fonts\.ts$|variants\/[bc]\/)/;
    const named = readdirSync(src, { recursive: true, encoding: 'utf8' })
      .filter((file) => /\.tsx?$/.test(file) && !allowed.test(file))
      .flatMap((file) => {
        const source = readFileSync(join(src, file), 'utf8');
        return Object.keys(galleryFonts).filter((family) => new RegExp(`\\b${family}\\b`).test(source))
          .map((family) => `${file}: ${family}`);
      });
    expect(named).toEqual([]);
  });

  test('the gallery stays blank until its own fonts load', async () => {
    mockFonts.mockReturnValue([false, null]);
    const view = await render(<GalleryShell />);
    expect(mockFonts).toHaveBeenCalledWith(galleryFonts);
    expect(screen.queryByText('Form 2 directions')).toBeNull();
    mockFonts.mockReturnValue([true, null]);
    await view.rerender(<GalleryShell />);
    expect(await screen.findByText('Form 2 directions')).toBeTruthy();
  });
});
