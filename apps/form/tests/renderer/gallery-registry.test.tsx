import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Platform, Text } from 'react-native';
import { announceScreen, GalleryShell, parseRoute, routeQuery } from '../../src/GalleryShell';
import { DIRECTION_NOTES } from '../../src/gallery/notes';
import { findGalleryPage, galleryPages, GalleryPageView, galleryReachable } from '../../src/gallery/registry';
import { ReviewFrame } from '../../src/gallery/ReviewBar';
import { DEFAULT_PREVIEW } from '../../src/features/shared/previewEnvironment';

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

describe('review gallery routes and preview controls', () => {
  test('every route keeps gallery=1 and carries only the preview settings that differ from the defaults', () => {
    const roundTrip = (url: string) => routeQuery(parseRoute(url));
    expect(roundTrip('http://localhost/?gallery=1')).toBe('?gallery=1');
    expect(roundTrip('http://localhost/?gallery=1&direction=b&screen=workout&text=AX2&mode=advanced&motion=reduce'))
      .toBe('?gallery=1&direction=b&screen=workout&mode=advanced&text=ax2&motion=reduced');
    expect(roundTrip('http://localhost/?gallery=1&page=workout-controls&direction=c&state=reschedule'))
      .toBe('?gallery=1&page=workout-controls&direction=c&state=reschedule');
    expect(roundTrip('http://localhost/?gallery=1&text=standard&mode=basic&motion=full')).toBe('?gallery=1');
    // Earlier capture links asked for large text with dt= or dynamic_type=; both still open Large AX2.
    expect(parseRoute('http://localhost/?gallery=1&direction=a&screen=today&dt=accessibility-large').preview?.textScale).toBe('ax2');
    expect(parseRoute('http://localhost/?gallery=1&direction=a&screen=today&dynamic_type=accessibility1').preview?.textScale).toBe('ax2');
    expect(parseRoute('http://localhost/?gallery=1&direction=a').preview).toEqual(DEFAULT_PREVIEW);
  });

  test('registers the two showcase pages, with the controls page skinnable by direction', () => {
    expect(findGalleryPage('onboarding-v4')?.skinnable).toBeFalsy();
    expect(findGalleryPage('workout-controls')?.skinnable).toBe(true);
  });

  test('the review bar switches direction and preview settings and folds notes into a drawer', async () => {
    const onDirection = jest.fn();
    const onPreview = jest.fn();
    await render(
      <ReviewFrame direction="a" preview={DEFAULT_PREVIEW} note={DIRECTION_NOTES.a} inspector={[['Route', '?gallery=1&direction=a']]}
        onDirection={onDirection} onPreview={onPreview} onHub={() => {}}>
        <Text testID="canvas">Canvas</Text>
      </ReviewFrame>,
    );
    expect(screen.getByTestId('canvas')).toBeTruthy();
    expect(screen.queryByTestId('review-drawer')).toBeNull();
    await fireEvent.press(screen.getByTestId('review-direction-c'));
    expect(onDirection).toHaveBeenCalledWith('c');
    await fireEvent.press(screen.getByTestId('review-experience-advanced'));
    await fireEvent.press(screen.getByTestId('review-text-ax2'));
    await fireEvent.press(screen.getByTestId('review-motion-reduced'));
    expect(onPreview.mock.calls).toEqual([[{ experience: 'advanced' }], [{ textScale: 'ax2' }], [{ motion: 'reduced' }]]);

    await fireEvent.press(screen.getByTestId('review-preview-dismiss'));
    expect(screen.queryByTestId('review-preview-notice')).toBeNull();

    await fireEvent.press(screen.getByTestId('review-notes'));
    expect(screen.getByTestId('review-drawer')).toBeTruthy();
    expect(screen.getByText(DIRECTION_NOTES.a.intent)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('review-hide'));
    expect(screen.queryByTestId('review-bar')).toBeNull();
    expect(screen.getByTestId('canvas')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('review-show'));
    expect(screen.getByTestId('review-bar')).toBeTruthy();
  });
});

describe('a design shown on its own', () => {
  test('chrome=0 survives navigation and leaves the review bar, its notice and its way back out', async () => {
    const url = 'http://localhost/?gallery=1&page=onboarding-v4&state=week&chrome=0';
    expect(parseRoute(url).bare).toBe(true);
    expect(routeQuery(parseRoute(url))).toBe('?gallery=1&page=onboarding-v4&state=week&chrome=0');
    expect(parseRoute('http://localhost/?gallery=1&page=onboarding-v4').bare).toBeUndefined();
    expect(parseRoute('http://localhost/?gallery=1&page=onboarding-v4&chrome=1').bare).toBeUndefined();

    await render(
      <ReviewFrame bare direction="a" preview={DEFAULT_PREVIEW} note={DIRECTION_NOTES.a} inspector={[]} onDirection={() => {}} onPreview={() => {}} onHub={() => {}}>
        <Text testID="canvas">Canvas</Text>
      </ReviewFrame>,
    );
    expect(screen.getByTestId('canvas')).toBeTruthy();
    for (const id of ['review-bar', 'review-preview-notice', 'review-show']) expect(screen.queryByTestId(id)).toBeNull();
  });

  test('the screen name is sent to a framing page and to nobody else', () => {
    const host = globalThis as unknown as { window: Record<string, unknown> };
    const parent = Object.getOwnPropertyDescriptor(host.window, 'parent');
    const postMessage = jest.fn();
    const frameIn = (value: unknown) => Object.defineProperty(host.window, 'parent', { value, configurable: true, writable: true });
    try {
      frameIn({ postMessage });
      announceScreen('Goal');
      expect(postMessage).not.toHaveBeenCalled();
      setOs('web');
      announceScreen('Goal');
      expect(postMessage).toHaveBeenCalledWith({ type: 'form-preview:screen', screen: 'Goal' }, '*');
      frameIn(host.window);
      announceScreen('Welcome');
      expect(postMessage).toHaveBeenCalledTimes(1);
    } finally {
      if (parent) Object.defineProperty(host.window, 'parent', parent);
      else delete host.window.parent;
    }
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
