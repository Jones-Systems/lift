import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type ReactElement } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MotionProvider } from './features/shared/motionProvider';
import {
  DEFAULT_PREVIEW,
  PreviewEnvironmentProvider,
  type ExperienceMode,
  type PreviewEnvironment,
  type PreviewMotion,
  type PreviewTextScale,
} from './features/shared/previewEnvironment';
import { DIRECTION_LABELS, DIRECTION_NOTES, GENERIC_NOTE, PAGE_NOTES } from './gallery/notes';
import { findGalleryPage, galleryPages, GalleryPageView, galleryReachable } from './gallery/registry';
import { ReviewFrame } from './gallery/ReviewBar';
import { galleryColor as C, galleryFont as F, galleryLayout as L, galleryType as T } from './gallery/tokens';
import type { DirectionId, ScreenId, VariantProps } from './types';
import VariantA from './variants/a';
import VariantB from './variants/b';
import VariantC from './variants/c';

const VARIANTS: Record<DirectionId, ComponentType<VariantProps>> = { a: VariantA, b: VariantB, c: VariantC };
const DIRECTIONS: readonly DirectionId[] = ['a', 'b', 'c'];
const SCREENS: readonly ScreenId[] = ['today', 'plan', 'workout', 'coach', 'progress'];
const SCREEN_LABELS: Record<ScreenId, string> = {
  today: 'Today',
  plan: 'Plan',
  workout: 'Workout',
  coach: 'Coach',
  progress: 'Progress',
};
const TOKEN_SOURCES: Record<DirectionId, string> = {
  a: 'src/variants/a/tokens.ts',
  b: 'src/variants/b/generatedtokens.ts',
  c: 'src/variants/c/generatedtokens.ts',
};

/**
 * `page` opens a registered gallery page (`?gallery=1&page=<id>`); an unknown or empty id lists the pages.
 * `preview` carries the review bar's Experience mode, text scale and motion (`mode`, `text`, `motion` params).
 * `bare` (`chrome=0`) shows the screen alone, with no review bar, notice or way to bring them back.
 */
export type Route = {
  direction: DirectionId | null;
  screen: ScreenId;
  showcase: boolean;
  state?: string;
  page?: string;
  preview?: PreviewEnvironment;
  bare?: true;
};

const HUB: Route = { direction: null, screen: 'today', showcase: false };
const IS_WEB = Platform.OS === 'web' && typeof window !== 'undefined';

export function isDirectionId(value: unknown): value is DirectionId {
  return typeof value === 'string' && (DIRECTIONS as readonly string[]).includes(value);
}

export function isScreenId(value: unknown): value is ScreenId {
  return typeof value === 'string' && (SCREENS as readonly string[]).includes(value);
}

function decode(value: string): string {
  try {
    return decodeURIComponent(value.replace(/\+/g, ' '));
  } catch {
    return value;
  }
}

function flag(value: string | undefined): boolean {
  const lower = (value ?? '').toLowerCase();
  return lower === '1' || lower === 'true';
}

// Review-bar choices. `dt=accessibility-large` (B) and `dynamic_type=accessibility1` (C) predate the bar and
// still open at Large AX2.
function parsePreview(query: Map<string, string>): PreviewEnvironment {
  const mode = (query.get('mode') ?? '').toLowerCase();
  const text = (query.get('text') ?? '').toLowerCase();
  const motion = (query.get('motion') ?? '').toLowerCase();
  const legacyLarge = (query.get('dt') ?? '').toLowerCase() === 'accessibility-large'
    || (query.get('dynamic_type') ?? '').toLowerCase() === 'accessibility1';
  const experience: ExperienceMode = mode === 'advanced' ? 'advanced' : 'basic';
  const textScale: PreviewTextScale = text === 'ax2' || legacyLarge ? 'ax2' : 'standard';
  const reduced: PreviewMotion = motion === 'reduced' || motion === 'reduce' ? 'reduced' : 'full';
  return { experience, textScale, motion: reduced };
}

function previewQuery(preview: PreviewEnvironment | undefined): string {
  if (!preview) return '';
  const mode = preview.experience === DEFAULT_PREVIEW.experience ? '' : `&mode=${preview.experience}`;
  const text = preview.textScale === DEFAULT_PREVIEW.textScale ? '' : `&text=${preview.textScale}`;
  const motion = preview.motion === DEFAULT_PREVIEW.motion ? '' : `&motion=${preview.motion}`;
  return `${mode}${text}${motion}`;
}

function hidesChrome(value: string | undefined): boolean {
  const lower = (value ?? '').toLowerCase();
  return lower === '0' || lower === 'false';
}

/**
 * Tells the page this preview is framed in which screen is showing, so a review page can keep its own label in step.
 * Web only, framed only, and the message is nothing but the screen's name.
 */
export function announceScreen(screen: string): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || window.parent === window) return;
  window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
}

// Accepts web URLs (?gallery=1&direction=a&screen=today&showcase=1) and native deep links
// (form2directions://design-preview/a/today, or Expo Go's exp://host/--/design-preview/a/today).
// An unknown direction opens the hub; an unknown screen falls back to Today.
export function parseRoute(url: string | null | undefined): Route {
  const { route, bare } = readRoute(url);
  return bare ? { ...route, bare: true } : route;
}

function readRoute(url: string | null | undefined): { route: Route; bare: boolean } {
  if (!url) return { route: HUB, bare: false };
  const [beforeFragment] = url.split('#');
  const queryStart = beforeFragment.indexOf('?');
  const path = queryStart === -1 ? beforeFragment : beforeFragment.slice(0, queryStart);
  const query = new Map<string, string>();
  if (queryStart !== -1) {
    for (const pair of beforeFragment.slice(queryStart + 1).split('&')) {
      if (!pair) continue;
      const separator = pair.indexOf('=');
      const key = decode(separator === -1 ? pair : pair.slice(0, separator)).toLowerCase();
      if (!query.has(key)) query.set(key, decode(separator === -1 ? '' : pair.slice(separator + 1)));
    }
  }
  const deepLink = /(?:^|\/)design-preview\/([^/]+)(?:\/([^/]+))?/.exec(path);
  const direction = (query.get('direction') ?? deepLink?.[1] ?? '').toLowerCase();
  const segment = (deepLink?.[2] ?? '').toLowerCase();
  const screen = (query.get('screen') ?? segment).toLowerCase();
  const preview = parsePreview(query);
  const state = query.get('state') || undefined;
  const page = query.get('page');
  const bare = hidesChrome(query.get('chrome'));
  if (page !== undefined) {
    return { route: { ...HUB, page: page.trim().toLowerCase(), direction: isDirectionId(direction) ? direction : null, state, preview }, bare };
  }
  // `&foundation=1` predates the page registry and stays as an alias for `&page=foundation`.
  if (flag(query.get('foundation')) || direction === 'foundation') return { route: { ...HUB, page: 'foundation', preview }, bare };
  if (!isDirectionId(direction)) return { route: { ...HUB, preview }, bare };
  return { bare, route: {
    direction,
    screen: isScreenId(screen) ? screen : 'today',
    showcase: flag(query.get('showcase')) || segment === 'showcase',
    state,
    preview,
  } };
}

/** The web query for a route. Always keeps `gallery=1`, so in-gallery navigation never drops out of the gallery. */
export function routeQuery(route: Route): string {
  const preview = `${previewQuery(route.preview)}${route.bare ? '&chrome=0' : ''}`;
  const state = route.state ? `&state=${encodeURIComponent(route.state)}` : '';
  if (route.page !== undefined) {
    const direction = route.direction ? `&direction=${route.direction}` : '';
    return `?gallery=1&page=${encodeURIComponent(route.page)}${direction}${state}${preview}`;
  }
  if (!route.direction) return `?gallery=1${preview}`;
  const showcase = route.showcase ? '&showcase=1' : '';
  return `?gallery=1&direction=${route.direction}&screen=${route.screen}${showcase}${state}${preview}`;
}

function initialWebRoute(): Route | null {
  return IS_WEB ? parseRoute(window.location.href) : null;
}

/** Design gallery. Renders nothing in a release native build (see galleryReachable). */
export function GalleryShell() {
  return galleryReachable() ? <GalleryShellContent /> : null;
}

function GalleryShellContent() {
  // Native waits for the launch URL so a deep link never flashes the hub.
  const [route, setRoute] = useState<Route | null>(initialWebRoute);
  const [mount, setMount] = useState(0);
  // The screen the visible variant is on, so switching direction keeps the reviewer on the same screen.
  const [visibleScreen, setVisibleScreen] = useState<ScreenId>(route?.screen ?? 'today');
  const { width, height } = useWindowDimensions();
  // A page with screens of its own names the one showing; until it has, nothing is announced for it.
  const [pageScreen, setPageScreen] = useState<string | null>(null);
  const openPage = findGalleryPage(route?.page);
  const screenName = !route ? null
    : openPage ? (openPage.namesScreens ? pageScreen : openPage.title)
      : route.page === undefined && route.direction ? SCREEN_LABELS[visibleScreen] : 'Gallery';
  const announced = useRef<string | null>(null);
  useEffect(() => {
    if (screenName === null || announced.current === screenName) return;
    announced.current = screenName;
    announceScreen(screenName);
  }, [screenName]);

  const show = useCallback((next: Route) => {
    setVisibleScreen(next.screen);
    setPageScreen(null);
    setRoute(next);
    setMount((value) => value + 1);
  }, []);

  useEffect(() => {
    if (IS_WEB) {
      const onPopState = () => show(parseRoute(window.location.href));
      window.addEventListener('popstate', onPopState);
      return () => window.removeEventListener('popstate', onPopState);
    }
    let active = true;
    const launch = (url: string | null) => {
      if (active) setRoute((existing) => existing ?? parseRoute(url));
    };
    Linking.getInitialURL().then(launch, () => launch(null));
    const subscription = Linking.addEventListener('url', ({ url }) => show(parseRoute(url)));
    return () => {
      active = false;
      subscription.remove();
    };
  }, [show]);

  const open = useCallback(
    (next: Route) => {
      if (IS_WEB) window.history.pushState(null, '', routeQuery(next));
      show(next);
    },
    [show],
  );

  const onScreenChange = useCallback(
    (screen: string) => {
      if (!route?.direction || route.page !== undefined || !isScreenId(screen)) return;
      setVisibleScreen(screen);
      // Keep reload and share links on the visible screen without remounting the variant.
      if (IS_WEB) window.history.replaceState(null, '', routeQuery({ ...route, screen, state: undefined }));
    },
    [route],
  );

  // Review-bar choices restyle in place: no remount, so the reviewer keeps their scroll and any open state.
  const setPreview = useCallback((patch: Partial<PreviewEnvironment>) => {
    setRoute((current) => {
      if (!current) return current;
      const next: Route = { ...current, preview: { ...(current.preview ?? DEFAULT_PREVIEW), ...patch } };
      const visible = current.page === undefined && current.direction ? { ...next, screen: visibleScreen, state: undefined } : next;
      if (IS_WEB) window.history.replaceState(null, '', routeQuery(visible));
      return next;
    });
  }, [visibleScreen]);

  const preview = route?.preview ?? DEFAULT_PREVIEW;
  const motionOverride = preview.motion === 'reduced' ? true : undefined;
  const inspector = useMemo(() => {
    if (!route) return [];
    const visible = route.page === undefined && route.direction ? { ...route, screen: visibleScreen } : route;
    const rows: [string, string][] = [
      ['Route', routeQuery(visible)],
      ['Viewport', `${Math.round(width)} × ${Math.round(height)}`],
      ['Experience', preview.experience === 'advanced' ? 'Advanced' : 'Basic'],
      ['Text scale', preview.textScale === 'ax2' ? 'Large AX2 (2× text, display capped at 1.5×)' : 'Standard (follows system)'],
      ['Motion', preview.motion === 'reduced' ? 'Reduced (forced)' : 'Full (system Reduce Motion still applies)'],
    ];
    if (route.direction) rows.push(['Tokens', TOKEN_SOURCES[route.direction]]);
    rows.push(['Controls', 'src/features/shared/controls']);
    return rows;
  }, [route, visibleScreen, width, height, preview]);

  if (!route) return <View style={styles.fill} />;
  if (route.page === undefined && !route.direction) return <Hub onOpen={(next) => open({ ...next, preview: route.preview, bare: route.bare })} />;

  const frame = (content: ReactElement, options: { direction: DirectionId | null; pageTitle?: string; noteKey: string }) => (
    <ReviewFrame
      bare={route.bare}
      direction={options.direction}
      pageTitle={options.pageTitle}
      preview={preview}
      note={options.direction && route.page === undefined ? DIRECTION_NOTES[options.direction] : PAGE_NOTES[options.noteKey] ?? GENERIC_NOTE}
      inspector={inspector}
      onDirection={(direction) => open(route.page !== undefined
        ? { ...route, direction }
        : { ...route, direction, screen: visibleScreen, state: undefined })}
      onPreview={setPreview}
      onHub={() => open({ ...HUB, preview: route.preview })}
    >
      <PreviewEnvironmentProvider value={preview}>
        <MotionProvider reduceMotion={motionOverride}>{content}</MotionProvider>
      </PreviewEnvironmentProvider>
    </ReviewFrame>
  );

  if (route.page !== undefined) {
    const page = findGalleryPage(route.page);
    const onOpen = (id: string) => open({ ...HUB, page: id, preview: route.preview, bare: route.bare });
    if (!page) return <GalleryPageView key={`${route.page}:${mount}`} id={route.page} onOpen={onOpen} />;
    const direction = page.skinnable ? route.direction ?? 'a' : null;
    return frame(
      <GalleryPageView key={`${route.page}:${direction ?? ''}:${mount}`} id={route.page} onOpen={onOpen} direction={direction ?? 'a'} state={route.state} onScreen={setPageScreen} />,
      { direction, pageTitle: page.title, noteKey: page.id },
    );
  }

  const direction = route.direction as DirectionId;
  const Variant = VARIANTS[direction];
  return frame(
    <View style={styles.fill}>
      <Variant
        key={`${direction}:${route.screen}:${route.showcase ? 'showcase' : 'app'}:${mount}`}
        initialScreen={route.screen}
        initialState={route.state}
        showcase={route.showcase}
        onScreenChange={onScreenChange}
      />
    </View>,
    { direction, noteKey: direction },
  );
}

function Hub({ onOpen }: { onOpen: (route: Route) => void }) {
  return (
    <SafeAreaView style={styles.hub}>
      <ScrollView contentContainerStyle={styles.hubContent}>
        <Text accessibilityRole="header" style={styles.hubTitle}>
          Form 2 directions
        </Text>
        <Text style={styles.hubNote}>Choose a direction to open its design system or one of its five screens. The review bar on every screen switches direction, Experience mode, text scale and motion.</Text>
        {DIRECTIONS.map((direction) => (
          <View key={direction} style={styles.card}>
            <Text accessibilityRole="header" style={styles.cardTitle}>
              {DIRECTION_LABELS[direction].letter} · {DIRECTION_LABELS[direction].name}
            </Text>
            <Text style={styles.hubNote}>{DIRECTION_NOTES[direction].intent}</Text>
            <View style={styles.choices}>
              <Choice
                label="Design system"
                testID={`hub-${direction}-showcase`}
                onPress={() => onOpen({ direction, screen: 'today', showcase: true })}
              />
              {SCREENS.map((screen) => (
                <Choice
                  key={screen}
                  label={SCREEN_LABELS[screen]}
                  testID={`hub-${direction}-${screen}`}
                  onPress={() => onOpen({ direction, screen, showcase: false })}
                />
              ))}
            </View>
          </View>
        ))}
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.cardTitle}>Gallery pages</Text>
          <Text style={styles.hubNote}>Fixture-driven pages for shared components, flows and screens.</Text>
          <View style={styles.pages}>
            {galleryPages.map((page) => (
              <Pressable key={page.id} testID={`hub-page-${page.id}`} accessibilityRole="button" accessibilityLabel={page.title}
                accessibilityHint={page.description} onPress={() => onOpen({ ...HUB, page: page.id })}
                style={({ pressed }) => [styles.page, pressed && styles.choicePressed]}>
                <Text style={styles.pageTitle}>{page.title}</Text>
                <Text style={styles.pageNote}>{page.description}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.cardTitle}>Original Form 2 resources</Text>
          <Text style={styles.hubNote}>The recovered UI system, component library and clickable app that informed these directions.</Text>
          <View style={styles.choices}>
            <Choice label="Figma UI system" onPress={() => void Linking.openURL('https://www.figma.com/design/tKZECRfc60rfdO0XMdLlsB')} />
            <Choice label="Original components" onPress={() => void Linking.openURL('https://www.figma.com/design/tKZECRfc60rfdO0XMdLlsB?node-id=1-4')} />
            <Choice label="Clickable Today" onPress={() => void Linking.openURL('https://www.figma.com/design/tKZECRfc60rfdO0XMdLlsB?node-id=4-30')} />
            <Choice label="Expanded variations" onPress={() => void Linking.openURL('https://www.figma.com/design/pomD1Yc3w7GSs25gpqBsfQ')} />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Choice({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.choice, pressed && styles.choicePressed]}
    >
      <Text style={styles.choiceLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: C.card },
  hub: { flex: 1, backgroundColor: C.page },
  hubContent: { padding: L.hubPadding, gap: L.hubGap, maxWidth: L.hubMaxWidth, width: '100%', alignSelf: 'center' },
  hubTitle: { fontSize: T.hubTitle.fontSize, lineHeight: T.hubTitle.lineHeight, fontFamily: F.bold, color: C.ink },
  hubNote: { fontSize: T.body.fontSize, lineHeight: T.body.lineHeight, fontFamily: F.regular, color: C.muted },
  card: { gap: L.hubCardGap, padding: L.hubCardPadding, borderRadius: L.hubRadius, backgroundColor: C.card },
  cardTitle: { fontSize: T.section.fontSize, lineHeight: T.section.lineHeight, fontFamily: F.semibold, color: C.ink },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: L.gutter },
  choice: {
    minHeight: L.choiceMinHeight,
    paddingHorizontal: L.choicePaddingX,
    justifyContent: 'center',
    borderRadius: L.choiceRadius,
    borderWidth: L.hairline,
    borderColor: C.border,
    backgroundColor: C.card,
  },
  choicePressed: { backgroundColor: C.pressed },
  choiceLabel: { fontSize: T.body.fontSize, lineHeight: T.body.lineHeight, fontFamily: F.regular, color: C.ink },
  pages: { gap: L.gutter },
  page: {
    gap: L.hairline * 4, minHeight: L.choiceMinHeight, paddingVertical: L.choicePaddingY, paddingHorizontal: L.choicePaddingX,
    borderRadius: L.choiceRadius, borderWidth: L.hairline, borderColor: C.border, backgroundColor: C.card,
  },
  pageTitle: { fontSize: T.page.fontSize, lineHeight: T.page.lineHeight, fontFamily: F.semibold, color: C.ink },
  pageNote: { fontSize: T.small.fontSize, lineHeight: T.small.lineHeight, fontFamily: F.regular, color: C.muted },
});
