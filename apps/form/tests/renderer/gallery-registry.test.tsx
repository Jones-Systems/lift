import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Dimensions, Platform, StyleSheet } from 'react-native';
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

  test('registers the Body assessment page after v3 onboarding', () => {
    const ids = galleryPages.map((page) => page.id);
    expect(ids[0]).toBe('foundation');
    expect(ids.indexOf('body-assessment')).toBe(ids.indexOf('onboarding-v3') + 1);
    expect(findGalleryPage(' Body-Assessment ')).toMatchObject({ id: 'body-assessment', title: 'Body assessment' });
    expect(findGalleryPage('body-assessment')?.description).toMatch(/Measure page.*Results page/);
    expect(parseRoute('http://localhost/?gallery=1&page=body-assessment').page).toBe('body-assessment');
  });

  test('registers the three feature preview pages and the Progress charts page after Body assessment, in order', () => {
    const ids = galleryPages.map((page) => page.id);
    expect(ids.slice(ids.indexOf('body-assessment') + 1)).toEqual(['activity-voice', 'membership-health', 'community-feedback', 'progress-charts']);
    expect(findGalleryPage(' Activity-Voice ')).toMatchObject({ id: 'activity-voice', title: 'Activity and voice' });
    expect(findGalleryPage('membership-health')?.description).toMatch(/placeholder plan.*Apple Health/);
    expect(findGalleryPage('community-feedback')?.description).toMatch(/invented group.*request board.*bug report/);
    expect(findGalleryPage('progress-charts')?.description).toMatch(/Three Progress designs.*History.*invented/);
    for (const id of ['activity-voice', 'membership-health', 'community-feedback', 'progress-charts']) {
      expect(parseRoute(`http://localhost/?gallery=1&page=${id}`).page).toBe(id);
    }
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
    // Every page, four times over: the work grows with each page added, so it gets more than the default five seconds.
  }, 20_000);

  test('the lane pages expose <id>-gallery as their root', async () => {
    for (const id of ['shell-schedule', 'workout-delight', 'onboarding-v3', 'body-assessment', 'activity-voice', 'membership-health', 'community-feedback']) {
      await render(<GalleryPageView id={id} onOpen={() => undefined} />);
      expect(screen.getByTestId(`${id}-gallery`)).toBeTruthy();
      await cleanup();
    }
  });
});

describe('the shared preview controls on the lane pages', () => {
  // Each page keeps its own chip prefix; the choices behind them are the shared ones (gallery/GalleryPreview).
  const pages = [
    { id: 'shell-schedule', prefix: 'shell-schedule-gallery', first: 'All sections · Standard · System motion · iPhone 17' },
    { id: 'workout-delight', prefix: 'workout-delight', first: 'Fresh · Standard · System motion · iPhone 17' },
    { id: 'body-assessment', prefix: 'body-assessment-gallery', first: 'Measure with errors · Basic · Standard · System motion · iPhone 17' },
    { id: 'activity-voice', prefix: 'activity-voice-gallery', first: 'Activity calendar · Basic · Standard · System motion · iPhone 17' },
    { id: 'membership-health', prefix: 'membership-health-gallery', first: 'Membership plans · Standard · System motion · iPhone 17' },
    { id: 'community-feedback', prefix: 'community-feedback-gallery', first: 'Community · Standard · System motion · iPhone 17' },
  ] as const;
  const chip = (prefix: string, control: string, value: string) => `${prefix}-${control}-${value}`;
  const checked = (id: string) => (screen.getByTestId(id).props.accessibilityState as { checked?: boolean }).checked;
  const caption = (id: string) => {
    const children = screen.getByTestId(`${id}-gallery-caption`).props.children;
    return Array.isArray(children) ? children.join('') : String(children);
  };

  test('each page offers Standard, AX2 and Large text, System, Reduced and Full motion and both devices, with the shared caption', async () => {
    for (const { id, prefix, first } of pages) {
      await render(<GalleryPageView id={id} onOpen={() => undefined} />);
      for (const value of ['standard', 'ax2', 'large']) expect(screen.getByTestId(chip(prefix, 'text', value))).toBeTruthy();
      for (const value of ['system', 'reduced', 'full']) expect(screen.getByTestId(chip(prefix, 'motion', value))).toBeTruthy();
      for (const value of ['17', '17-pro-max']) expect(screen.getByTestId(chip(prefix, 'device', value))).toBeTruthy();
      expect(caption(id)).toBe(first);
      expect(screen.getByTestId(`${id}-gallery-limits`)).toBeTruthy();
      expect(screen.queryByTestId(`${id}-gallery-caption-scale`)).toBeNull();
      expect(screen.getByTestId(`${id}-gallery-device-column`)).toBeTruthy();
      await fireEvent.press(screen.getByTestId(chip(prefix, 'text', 'ax2')));
      await fireEvent.press(screen.getByTestId(chip(prefix, 'motion', 'reduced')));
      expect(checked(chip(prefix, 'text', 'ax2'))).toBe(true);
      expect(checked(chip(prefix, 'motion', 'reduced'))).toBe(true);
      expect(caption(id)).toContain('AX2 ×1.94 · Reduced');
      expect(screen.getByTestId(`${id}-gallery-caption-scale`)).toBeTruthy();
      await cleanup();
    }
  });

  test('the Body page puts the session pill in the header at Large text and back in the navigation at Standard, with no fetch', async () => {
    await render(<GalleryPageView id="body-assessment" onOpen={() => undefined} />);
    const column = () => screen.getByTestId('body-assessment-gallery-device-column');
    const pillStyle = () => StyleSheet.flatten(within(column()).getByTestId('body-session-pill').props.style) as Record<string, unknown>;
    // In the navigation the pill sits at its natural width; in the header (Large) it stretches under the title.
    expect(pillStyle().alignSelf).not.toBe('stretch');
    await fireEvent.press(screen.getByTestId('body-assessment-gallery-text-large'));
    expect(pillStyle()).toMatchObject({ alignSelf: 'stretch' });
    await fireEvent.press(screen.getByTestId('body-assessment-gallery-text-standard'));
    expect(pillStyle().alignSelf).not.toBe('stretch');
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });
});

describe('the feature preview pages show the real screens over synthetic stores', () => {
  // The stores answer from memory on timers and microtasks; let them land inside act.
  const settle = async () => {
    for (let i = 0; i < 6; i++) await act(async () => { await new Promise((resolve) => setImmediate(resolve)); });
  };
  const open = async (id: string) => {
    await render(<MotionProvider reduceMotion><GalleryPageView id={id} onOpen={() => undefined} /></MotionProvider>);
    await settle();
  };
  const choose = async (testID: string) => { await fireEvent.press(screen.getByTestId(testID)); await settle(); };
  const column = (id: string) => within(screen.getByTestId(`${id}-gallery-device-column`));

  test('Activity and voice: the calendar with its streak and week, then the voice parts', async () => {
    await open('activity-voice');
    const frame = () => column('activity-voice');
    expect(frame().getByTestId('activity-calendar-streak')).toBeTruthy();
    expect(frame().getByTestId('activity-calendar')).toBeTruthy();
    expect(frame().queryByTestId('feature-preview-preparing')).toBeNull();

    await choose('activity-voice-gallery-screen-voice');
    expect(frame().getByTestId('feature-preview-voice-ring')).toBeTruthy();
    expect(frame().getByTestId('feature-preview-voice-turn')).toBeTruthy();
    expect(frame().getByTestId('feature-preview-voice-confirm')).toBeTruthy();
    expect(frame().getByTestId('feature-preview-voice-reply')).toBeTruthy();
    expect(screen.getByTestId('activity-voice-gallery-caption').props.children).toContain('Voice coach');
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  test('Membership and health: a placeholder plan, an active sample member, and Health before and after connecting', async () => {
    await open('membership-health');
    const frame = () => column('membership-health');
    expect(frame().getByTestId('membership-plan-gallery.sample.yearly')).toBeTruthy();
    expect(frame().getAllByText('Sample price', { exact: false }).length).toBeGreaterThan(0);

    await choose('membership-health-gallery-screen-member');
    expect(frame().queryByTestId('membership-plan-gallery.sample.yearly')).toBeNull();
    expect(frame().getByTestId('membership-entitlement')).toBeTruthy();

    await choose('membership-health-gallery-screen-health');
    expect(frame().getByTestId('health-rationale')).toBeTruthy();
    expect(frame().getByTestId('health-request-access')).toBeTruthy();
    expect(frame().queryByTestId('health-summary')).toBeNull();

    await choose('membership-health-gallery-screen-health-connected');
    expect(frame().getByTestId('health-summary')).toBeTruthy();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  test('Community and feedback: the invented group, the request board and the bug report form', async () => {
    await open('community-feedback');
    const frame = () => column('community-feedback');
    expect(frame().getByText('Morning movers', { exact: false })).toBeTruthy();

    await choose('community-feedback-gallery-screen-board');
    expect(frame().getByText('Plate math helper', { exact: false })).toBeTruthy();
    expect(frame().getByText('Bigger timer digits', { exact: false })).toBeTruthy();

    await choose('community-feedback-gallery-screen-bug');
    expect(frame().getByTestId('bug-title-input')).toBeTruthy();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });
});

describe('one chrome: every lane page composes PreviewPage', () => {
  const root = join(__dirname, '..', '..');
  const lanes = [
    'src/features/onboarding/v3/gallery/OnboardingV3Gallery.tsx',
    'src/features/training/WorkoutDelightGallery.tsx',
    'src/body/BodyGalleryPage.tsx',
    'src/features/shell/ShellScheduleGallery.tsx',
    'src/gallery/FeaturePreviewPages.tsx',
  ];

  test('each lane page uses the shared page and chips and keeps no breakpoint of its own', () => {
    for (const file of lanes) {
      const source = readFileSync(join(root, file), 'utf8');
      expect(source).toMatch(/PreviewPage/);
      expect(source).toMatch(/PreviewCommonChips/);
      expect(source).not.toMatch(/WIDE_WINDOW\s*=/);
    }
  });
});

describe('the Shell and schedule page on the shared chrome', () => {
  const os = Platform.OS;
  const originalBrowser = (globalThis as { window?: unknown }).window;
  const originalWindow = Dimensions.get('window');
  const originalScreen = Dimensions.get('screen');
  const wideWindow = () => {
    const window = { width: 1280, height: 1000, scale: 2, fontScale: 1 };
    Dimensions.set({ window, screen: window });
  };
  afterEach(async () => {
    // Unmount first: a mounted page would see the restored window outside act().
    await cleanup();
    Object.defineProperty(Platform, 'OS', { value: os, configurable: true });
    Object.defineProperty(globalThis, 'window', { value: originalBrowser, configurable: true, writable: true });
    Dimensions.set({ window: originalWindow, screen: originalScreen });
  });
  const web = (search: string) => {
    Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
    const replaceState = jest.fn();
    Object.defineProperty(globalThis, 'window', {
      value: { location: { search, pathname: '/' }, history: { replaceState } }, configurable: true, writable: true,
    });
    return replaceState;
  };
  const settle = async () => { await act(async () => { await Promise.resolve(); await Promise.resolve(); }); };
  const caption = () => {
    const children = screen.getByTestId('shell-schedule-gallery-caption').props.children;
    return Array.isArray(children) ? children.join('') : String(children);
  };

  test('a Section chip filters the page, and every id stays unique', async () => {
    await render(<GalleryPageView id="shell-schedule" onOpen={() => undefined} />);
    await settle();
    expect(screen.getByTestId('a-week-strip')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('shell-schedule-gallery-section-today'));
    await settle();
    expect(screen.getByTestId('gallery-today-scheduled')).toBeTruthy();
    expect(screen.queryByTestId('a-week-strip')).toBeNull();
    expect(caption().startsWith('Today card · ')).toBe(true);
    expect(screen.getByTestId('shell-schedule-gallery')).toBeTruthy();
    expect(screen.getByTestId('shell-schedule-gallery-content')).toBeTruthy();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  test('every choice is a URL parameter: it opens on its section and text size, and a change rewrites the address', async () => {
    wideWindow();
    const replaceState = web('?gallery=1&page=shell-schedule&section=week&text=ax2');
    await render(<GalleryPageView id="shell-schedule" onOpen={() => undefined} />);
    await settle();
    expect(caption()).toBe('Week strip · AX2 ×1.94 · System motion · iPhone 17');
    expect(screen.getByTestId('a-week-strip')).toBeTruthy();
    expect(screen.queryByTestId('gallery-today-scheduled')).toBeNull();
    await fireEvent.press(screen.getByTestId('shell-schedule-gallery-section-today'));
    expect(replaceState).toHaveBeenLastCalledWith(null, '', '/?gallery=1&page=shell-schedule&section=today&text=ax2');
  });

  test('chrome=0 leaves only the full-window device column', async () => {
    wideWindow();
    web('?gallery=1&page=shell-schedule&chrome=0');
    await render(<GalleryPageView id="shell-schedule" onOpen={() => undefined} />);
    await settle();
    expect(screen.getByTestId('shell-schedule-gallery')).toBeTruthy();
    expect(screen.queryByTestId('shell-schedule-gallery-controls')).toBeNull();
    expect(screen.queryByTestId('shell-schedule-gallery-caption')).toBeNull();
    const column = StyleSheet.flatten(screen.getByTestId('shell-schedule-gallery-device-column').props.style) as Record<string, unknown>;
    expect(column).toMatchObject({ width: 1280, height: 1000 });
  });
});
