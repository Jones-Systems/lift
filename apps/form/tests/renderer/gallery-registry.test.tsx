import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Platform } from 'react-native';
import { GalleryShell, parseRoute, routeQuery } from '../../src/GalleryShell';
import { findGalleryPage, galleryPages, GalleryPageView, galleryReachable } from '../../src/gallery/registry';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { TextScaleOverride } from '../../src/variants/a/theme';

const os = Platform.OS;
const setOs = (value: string) => Object.defineProperty(Platform, 'OS', { value, configurable: true });
const globals = globalThis as unknown as { __DEV__?: boolean };
const dev = globals.__DEV__;

afterEach(() => {
  setOs(os);
  globals.__DEV__ = dev;
});

describe('gallery page registry', () => {
  test('registers foundation first and the paper figure page, with unique ids', () => {
    expect(galleryPages[0].id).toBe('foundation');
    expect(findGalleryPage('figure')?.title).toBe('Paper figure');
    expect(findGalleryPage(' Foundation ')?.id).toBe('foundation');
    expect(findGalleryPage('missing')).toBeNull();
    expect(new Set(galleryPages.map((page) => page.id)).size).toBe(galleryPages.length);
  });

  test('registers the v3 onboarding page after workout delight, with foundation still first', () => {
    const ids = galleryPages.map((page) => page.id);
    expect(ids[0]).toBe('foundation');
    expect(ids.indexOf('onboarding-v3')).toBe(ids.indexOf('workout-delight') + 1);
    expect(findGalleryPage('Onboarding-V3')).toMatchObject({ id: 'onboarding-v3', title: 'Onboarding v3' });
    expect(findGalleryPage('onboarding-v3')?.description).toMatch(/Welcome to Ready/);
    expect(parseRoute('http://localhost/?gallery=1&page=onboarding-v3').page).toBe('onboarding-v3');
  });

  test('`page` routes to a page id; `foundation=1` stays an alias; links round-trip', () => {
    expect(parseRoute('http://localhost/?gallery=1&page=figure').page).toBe('figure');
    expect(parseRoute('http://localhost/?gallery=1&page=Foundation&capture=3').page).toBe('foundation');
    expect(parseRoute('http://localhost/?gallery=1&foundation=1').page).toBe('foundation');
    expect(parseRoute('http://localhost/?gallery=1&page=').page).toBe('');
    expect(parseRoute('http://localhost/?gallery=1&direction=a').page).toBeUndefined();
    expect(routeQuery(parseRoute('http://localhost/?gallery=1&page=figure'))).toBe('?gallery=1&page=figure');
  });

  test('a registered id renders its page', async () => {
    await render(<GalleryPageView id="figure" onOpen={() => undefined} />);
    expect(screen.getByText('Paper figure')).toBeTruthy();
    expect(screen.getByTestId('figure-card-squat')).toBeTruthy();
  });

  test('an unknown id lists the pages instead of a blank screen, and choosing one opens it', async () => {
    const onOpen = jest.fn();
    await render(<GalleryPageView id="nope" onOpen={onOpen} />);
    expect(screen.getByTestId('gallery-page-index')).toBeTruthy();
    expect(screen.getByText(/No page is registered as “nope”/)).toBeTruthy();
    for (const page of galleryPages) expect(screen.getByTestId(`gallery-page-${page.id}`)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('gallery-page-figure'));
    expect(onOpen).toHaveBeenCalledWith('figure');
  });
});

describe('release native builds', () => {
  test('the gallery is reachable on web and in native development only', () => {
    expect(galleryReachable('web', false)).toBe(true);
    expect(galleryReachable('ios', true)).toBe(true);
    expect(galleryReachable('ios', false)).toBe(false);
    expect(galleryReachable('android', false)).toBe(false);
  });

  test('GalleryShell renders nothing on iOS when __DEV__ is false', async () => {
    setOs('ios');
    globals.__DEV__ = false;
    const { toJSON } = await render(<GalleryShell />);
    expect(toJSON()).toBeNull();
  });

  test('the app mounts the gallery only behind the web-only ?gallery=1 query', () => {
    const app = readFileSync(join(__dirname, '../../App.tsx'), 'utf8');
    expect(app).toMatch(/const query = Platform\.OS === 'web' && typeof window !== 'undefined'\s*\?\s*new URLSearchParams\(window\.location\.search\)\s*:\s*null;/);
    expect(app).toMatch(/const gallery = query\?\.get\('gallery'\) === '1';/);
    expect(app.match(/<GalleryShell \/>/g)).toHaveLength(1);
    expect(app).toMatch(/gallery \? <GalleryShell \/> :/);
  });
});

describe('the parity contract every lane page meets', () => {
  const renders = [
    { text: 1, reduce: true }, { text: 1, reduce: false }, { text: 2.35, reduce: true }, { text: 2.35, reduce: false },
  ] as const;

  test('every registered page renders at Standard and Large text, with and without Reduce Motion, and never reaches the network', async () => {
    for (const page of galleryPages) {
      for (const { text, reduce } of renders) {
        await render(
          <MotionProvider reduceMotion={reduce}>
            <TextScaleOverride fontScale={text}>
              <GalleryPageView id={page.id} onOpen={() => undefined} />
            </TextScaleOverride>
          </MotionProvider>,
        );
        expect(screen.toJSON()).not.toBeNull();
        await cleanup();
      }
    }
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  test('the lane pages expose <id>-gallery as their root', async () => {
    for (const id of ['shell-schedule', 'workout-delight', 'onboarding-v3']) {
      await render(<GalleryPageView id={id} onOpen={() => undefined} />);
      expect(screen.getByTestId(`${id}-gallery`)).toBeTruthy();
      await cleanup();
    }
  });
});
