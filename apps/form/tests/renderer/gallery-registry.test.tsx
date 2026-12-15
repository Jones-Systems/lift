import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Platform } from 'react-native';
import { GalleryShell, parseRoute, routeQuery } from '../../src/GalleryShell';
import { findGalleryPage, galleryPages, GalleryPageView, galleryReachable } from '../../src/gallery/registry';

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
