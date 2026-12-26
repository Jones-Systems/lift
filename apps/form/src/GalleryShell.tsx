import { useCallback, useEffect, useState, type ComponentType } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { L, t } from './features/shared/tokens';
import { Txt } from './features/shared/ui';
import {
  GALLERY_PARAMS_EVENT, GalleryBar, GalleryChromeProvider, GalleryFrame, GalleryToggle, SHELL_DEFAULTS, parseShellParams,
  previewNoticeDismissed, rememberPreviewNoticeDismissed, withShellParams, type GalleryDestination, type ShellParams,
} from './gallery/GalleryChrome';
import { PREVIEW_TEXT_SCALE } from './gallery/GalleryPreview';
import { galleryPages, GalleryPageView, galleryReachable } from './gallery/registry';
import type { DirectionId, ScreenId, VariantProps } from './types';
import VariantA from './variants/a';
import { TextScaleOverride } from './variants/a/theme';
import VariantB from './variants/b';
import VariantC from './variants/c';
import VariantD from './variants/d';

const VARIANTS: Record<DirectionId, ComponentType<VariantProps>> = { a: VariantA, b: VariantB, c: VariantC, d: VariantD };
const DIRECTIONS: readonly DirectionId[] = ['a', 'b', 'c', 'd'];
const DIRECTION_NAMES: Record<DirectionId, string> = { a: 'Open Mat', b: 'Club Circuit', c: 'Margin', d: 'Open Mat 3D' };
const SCREENS: readonly ScreenId[] = ['today', 'plan', 'workout', 'coach', 'progress'];
const SCREEN_LABELS: Record<ScreenId, string> = {
  today: 'Today',
  plan: 'Plan',
  workout: 'Workout',
  coach: 'Coach',
  progress: 'Progress',
};

/** `page` opens a registered gallery page (`?gallery=1&page=<id>`); an unknown or empty id lists the pages. */
export type Route = { direction: DirectionId | null; screen: ScreenId; showcase: boolean; state?: string; page?: string };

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

// Accepts web URLs (?gallery=1&direction=a&screen=today&showcase=1) and native deep links
// (form2directions://design-preview/a/today, or Expo Go's exp://host/--/design-preview/a/today).
// An unknown direction opens the hub; an unknown screen falls back to Today.
export function parseRoute(url: string | null | undefined): Route {
  if (!url) return HUB;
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
  const showcaseFlag = (query.get('showcase') ?? '').toLowerCase();
  const page = query.get('page');
  if (page !== undefined) return { ...HUB, page: page.trim().toLowerCase() };
  // `&foundation=1` predates the page registry and stays as an alias for `&page=foundation`.
  const foundationFlag = (query.get('foundation') ?? '').toLowerCase();
  if (foundationFlag === '1' || foundationFlag === 'true' || direction === 'foundation') return { ...HUB, page: 'foundation' };
  if (!isDirectionId(direction)) return HUB;
  return {
    direction,
    screen: isScreenId(screen) ? screen : 'today',
    showcase: showcaseFlag === '1' || showcaseFlag === 'true' || segment === 'showcase',
    state: query.get('state') || undefined,
  };
}

/**
 * The address of a route. Every gallery address leads with `gallery=1`: the app mounts the gallery only behind it, so a
 * direction address without it would reload into the product runtime instead of the direction.
 */
export function routeQuery(route: Route): string {
  if (route.page !== undefined) return `?gallery=1&page=${encodeURIComponent(route.page)}`;
  if (!route.direction) return '';
  const showcase = route.showcase ? '&showcase=1' : '';
  const state = route.state ? `&state=${encodeURIComponent(route.state)}` : '';
  return `?gallery=1&direction=${route.direction}&screen=${route.screen}${showcase}${state}`;
}

function initialWebRoute(): Route | null {
  if (!IS_WEB) return null;
  const route = parseRoute(window.location.href);
  // The `foundation=1` alias opens as the canonical `page=foundation` address, so the page's preview choices (which
  // rewrite the address around `page`) reload where they were.
  try {
    const current = new URLSearchParams(window.location.search);
    if (route.page !== undefined && !current.has('page')) {
      const next = new URLSearchParams({ gallery: '1', page: route.page });
      current.forEach((value, key) => { if (!['gallery', 'page', 'foundation', 'direction'].includes(key)) next.append(key, value); });
      window.history.replaceState(null, '', `${window.location.pathname}?${next.toString()}`);
    }
  } catch {
    // The address is a convenience: a page that cannot rewrite it still opens.
  }
  return route;
}

/** `chrome=0` and `capture=3` are capture addresses: the preview alone, with no gallery bar. */
function captureAddress(): boolean {
  if (!IS_WEB) return false;
  try {
    const query = new URLSearchParams(window.location.search);
    return query.get('chrome') === '0' || query.get('capture') === '3';
  } catch {
    return false;
  }
}

const initialShellParams = (): ShellParams => (IS_WEB ? parseShellParams(window.location.search) : SHELL_DEFAULTS);

/** Rewrites only the shell's own parameters in the current address, keeping the destination's own choices. */
function replaceShellParams(params: ShellParams) {
  try {
    const query = new URLSearchParams(window.location.search);
    for (const key of Object.keys(SHELL_DEFAULTS) as (keyof ShellParams)[]) {
      if (params[key] === SHELL_DEFAULTS[key]) query.delete(key);
      else query.set(key, params[key]);
    }
    window.history.replaceState(null, '', `${window.location.pathname}?${query.toString()}`);
  } catch {
    // The address is a convenience: the toggles still apply without it.
  }
}

/** The name people read for what is on screen now. */
function screenName(route: Route, visible: ScreenId, overlay: string | null): string {
  if (route.page !== undefined) return galleryPages.find((page) => page.id === route.page)?.title ?? 'Gallery pages';
  if (!route.direction) return 'All directions';
  return overlay ?? (route.showcase ? 'Design system' : SCREEN_LABELS[visible]);
}

/** Tells a page that frames the gallery which screen shows: its name and nothing else, so it is safe for any parent. */
export function announceScreen(screen: string) {
  if (!IS_WEB || !window.parent || window.parent === window) return;
  window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
}

/** Design gallery. Renders nothing in a release native build (see galleryReachable). */
export function GalleryShell() {
  return galleryReachable() ? <GalleryShellContent /> : null;
}

function GalleryShellContent() {
  // Native waits for the launch URL so a deep link never flashes the hub.
  const [route, setRoute] = useState<Route | null>(initialWebRoute);
  const [mount, setMount] = useState(0);
  const [shell, setShell] = useState<ShellParams>(initialShellParams);
  const [notice, setNotice] = useState(() => !previewNoticeDismissed());
  const [capture] = useState(captureAddress);
  // The screen a direction is on now. `route.screen` is only where it opened.
  const [visibleScreen, setVisibleScreen] = useState<ScreenId>(route?.screen ?? 'today');

  // Something a direction shows over its screen, by name.
  const [overlay, setOverlay] = useState<string | null>(null);

  const show = useCallback((next: Route) => {
    setOverlay(null);
    setVisibleScreen(next.screen);
    setRoute(next);
    setMount((value) => value + 1);
  }, []);

  useEffect(() => {
    if (IS_WEB) {
      const onPopState = () => {
        setShell(parseShellParams(window.location.search));
        show(parseRoute(window.location.href));
      };
      // A page's own Text size or Detail chips rewrite the address; keep the bar's toggles in step without a remount.
      const onParams = () => setShell(parseShellParams(window.location.search));
      window.addEventListener('popstate', onPopState);
      window.addEventListener(GALLERY_PARAMS_EVENT, onParams);
      return () => {
        window.removeEventListener('popstate', onPopState);
        window.removeEventListener(GALLERY_PARAMS_EVENT, onParams);
      };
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
      if (IS_WEB) window.history.pushState(null, '', withShellParams(routeQuery(next), shell) || window.location.pathname);
      show(next);
    },
    [show, shell],
  );

  const changeShell = useCallback(
    (patch: Partial<ShellParams>) => {
      const next = { ...shell, ...patch };
      setShell(next);
      if (IS_WEB) replaceShellParams(next);
      // Pages read their choices from the address when they mount, so a remount applies the new text size or detail.
      // A direction takes them live, and a remount would send the reviewer back to the screen it opened on.
      if (route?.page !== undefined) setMount((value) => value + 1);
    },
    [route, shell],
  );

  const onScreenChange = useCallback(
    (screen: string) => {
      if (!route?.direction || !isScreenId(screen)) return;
      setVisibleScreen(screen);
      if (!IS_WEB) return;
      // Keep reload and share links on the visible screen without remounting the variant.
      window.history.replaceState(null, '', withShellParams(routeQuery({ ...route, screen, state: undefined }), shell));
    },
    [route, shell],
  );

  const shownName = route ? screenName(route, visibleScreen, overlay) : null;
  useEffect(() => { if (shownName) announceScreen(shownName); }, [shownName]);

  const navigate = useCallback(
    (destination: GalleryDestination) => {
      if (destination.kind === 'page') open({ ...HUB, page: destination.page });
      else open({ direction: destination.direction, screen: route?.direction ? visibleScreen : 'today', showcase: false });
    },
    [open, route, visibleScreen],
  );

  if (!route) return <View style={styles.fill} />;
  const content = renderRoute(route, visibleScreen, mount, shell, open, onScreenChange, setOverlay);
  if (capture || !IS_WEB) return content;
  const current = route.page !== undefined ? (galleryPages.some((page) => page.id === route.page) ? route.page : null) : route.direction;
  return (
    <GalleryChromeProvider value={{ detail: shell.detail }}>
      <GalleryFrame bar={(
        <GalleryBar current={current} params={shell} onNavigate={navigate} onIndex={() => open(HUB)} onChange={changeShell}
          notice={notice} onDismissNotice={() => { rememberPreviewNoticeDismissed(); setNotice(false); }} />
      )}>
        {content}
      </GalleryFrame>
    </GalleryChromeProvider>
  );
}

function renderRoute(route: Route, visibleScreen: ScreenId, mount: number, shell: ShellParams, open: (route: Route) => void, onScreenChange: (screen: string) => void, onOverlayChange: (name: string | null) => void) {
  if (route.page !== undefined) {
    return <GalleryPageView key={`${route.page}:${mount}`} id={route.page} onOpen={(page) => open({ ...HUB, page })} />;
  }
  if (!route.direction) return <Hub onOpen={open} />;
  const direction = route.direction;
  const Variant = VARIANTS[direction];
  const advanced = shell.detail === 'advanced';
  // The gallery has the whole window on web; a direction is an app, so it previews in the reference phone frame.
  return (
    <View style={IS_WEB ? [styles.fill, styles.stage] : styles.fill}>
      {IS_WEB && advanced ? (
        <View style={styles.directionControls}>
          <GalleryToggle testID="gallery-direction-view" label="View" value={route.showcase ? 'system' : 'app'}
            options={[{ value: 'app', label: 'App' }, { value: 'system', label: 'Design system' }]}
            onChange={(view) => open({ direction, screen: visibleScreen, showcase: view === 'system' })} />
        </View>
      ) : null}
      <View testID="gallery-direction-frame" style={IS_WEB ? styles.phone : styles.fill}>
        <TextScaleOverride fontScale={shell.text === 'standard' ? null : PREVIEW_TEXT_SCALE[shell.text]}>
          <Variant
            key={`${direction}:${route.screen}:${route.showcase ? 'showcase' : 'app'}:${mount}`}
            initialScreen={route.screen}
            initialState={route.state}
            showcase={route.showcase}
            onScreenChange={onScreenChange}
            onOverlayChange={onOverlayChange}
          />
        </TextScaleOverride>
      </View>
    </View>
  );
}

function Hub({ onOpen }: { onOpen: (route: Route) => void }) {
  return (
    <SafeAreaView style={styles.hub}>
      <ScrollView contentContainerStyle={styles.hubContent}>
        <Txt role="pageTitle" accessibilityRole="header">Form 2 directions</Txt>
        <Txt tone="secondary">Choose a direction to open its design system or one of its five screens.</Txt>
        {DIRECTIONS.map((direction) => (
          <View key={direction} style={styles.direction}>
            <Txt role="sectionTitle" accessibilityRole="header">
              {direction.toUpperCase()} · {DIRECTION_NAMES[direction]}
            </Txt>
            <View style={styles.choices}>
              <Choice
                label="Design system"
                onPress={() => onOpen({ direction, screen: 'today', showcase: true })}
              />
              {SCREENS.map((screen) => (
                <Choice
                  key={screen}
                  label={SCREEN_LABELS[screen]}
                  onPress={() => onOpen({ direction, screen, showcase: false })}
                />
              ))}
            </View>
          </View>
        ))}
        <View style={styles.direction}>
          <Txt role="sectionTitle" accessibilityRole="header">Gallery pages</Txt>
          <Txt tone="secondary">Fixture-driven pages for shared components and screens.</Txt>
          <View style={styles.choices}>
            {galleryPages.map((page) => (
              <Choice key={page.id} label={page.title} onPress={() => onOpen({ ...HUB, page: page.id })} />
            ))}
          </View>
        </View>
        <View style={styles.direction}>
          <Txt role="sectionTitle" accessibilityRole="header">Original Form 2 resources</Txt>
          <Txt tone="secondary">The recovered UI system, component library and clickable app that informed these directions.</Txt>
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

function Choice({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.choice, pressed && styles.choicePressed]}
    >
      <Txt>{label}</Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: t.color.canvas },
  stage: { alignItems: 'center', justifyContent: 'center' },
  phone: { flex: 1, width: '100%', maxWidth: L.viewport.width, maxHeight: L.viewport.height, overflow: 'hidden' },
  directionControls: { paddingVertical: t.space.s8 },
  hub: { flex: 1, backgroundColor: t.color.canvas },
  hubContent: { padding: t.space.s24, gap: t.space.s20, maxWidth: L.viewport.width * 2, width: '100%', alignSelf: 'center' },
  direction: {
    gap: t.space.s12, padding: t.space.s16, borderRadius: t.radius.small, backgroundColor: t.color.surface,
    borderWidth: t.stroke.divider, borderColor: t.color.line,
  },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s8 },
  choice: {
    minHeight: L.frame.minimumTarget,
    paddingHorizontal: t.space.s16,
    justifyContent: 'center',
    borderRadius: t.radius.capsule,
    borderWidth: t.stroke.control,
    borderColor: t.color.controlBorder,
    backgroundColor: t.color.surface,
  },
  choicePressed: { backgroundColor: t.color.selection },
});
