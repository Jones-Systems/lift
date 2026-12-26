// Gallery page registry: page id → fixture-driven page component. Each slice that adds or changes a screen
// registers one page here; on web it opens at `?gallery=1&page=<id>`. An unknown id lists the pages instead
// of showing a blank screen. Development surface only: never reachable in a release native build.
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { ComponentType } from 'react';
import { OnboardingV4 } from '../features/onboarding-v4/OnboardingV4';
import { OnboardingTogether } from '../features/onboarding-together/OnboardingTogether';
import { WorkoutControlsGallery } from '../features/shared/controls/WorkoutControlsGallery';
import { FigureGallery } from '../features/shared/figure/FigureGallery';
import { FoundationGallery } from '../features/shared/FoundationGallery';
import type { DirectionId } from '../types';
import { galleryColor as C, galleryFont as F, galleryLayout as L, galleryType as T } from './tokens';

/** What the shell passes every page: the review bar's direction (skinnable pages restyle) and `&state=`. */
export type GalleryPageProps = { direction?: DirectionId; state?: string };

export type GalleryPage = Readonly<{
  id: string;
  title: string;
  description: string;
  Component: ComponentType<GalleryPageProps>;
  /** True when the page restyles for the review bar's Direction control. */
  skinnable?: boolean;
  /** True when `&chrome=0` opens the page alone, without the review bar and notes. */
  chromeless?: boolean;
}>;

function OnboardingV4Page({ state }: GalleryPageProps) {
  return <OnboardingV4 initialBeat={state} />;
}

function OnboardingTogetherPage({ state }: GalleryPageProps) {
  return <OnboardingTogether state={state} />;
}

export const galleryPages: readonly GalleryPage[] = [
  {
    id: 'foundation',
    title: 'Foundation',
    description: 'Motion, toasts, inline errors, light layers, icons and a still paper figure.',
    Component: FoundationGallery,
  },
  {
    id: 'figure',
    title: 'Paper figure',
    description: 'The paper rig: authored exercise loops, still poses, the fallback and the finish moment.',
    Component: FigureGallery,
  },
  {
    id: 'onboarding-v4',
    title: 'Onboarding V4',
    description: 'Twelve beats for ages 30–75: live week builder, movement stage, adapted first workout, a practice set, account last.',
    Component: OnboardingV4Page,
  },
  {
    id: 'onboarding-together',
    title: 'Onboarding: Better together',
    description: 'A first run that starts with someone, a small group or your own good company, with a private plan at its heart.',
    Component: OnboardingTogetherPage,
    chromeless: true,
  },
  {
    id: 'workout-controls',
    title: 'Workout controls',
    description: 'Weight wheel, cue selector, reschedule sheet, paired actions, inline toast with Retry and the progress ledger.',
    Component: WorkoutControlsGallery,
    skinnable: true,
  },
];

export function findGalleryPage(id: string | null | undefined): GalleryPage | null {
  if (!id) return null;
  const key = id.trim().toLowerCase();
  return galleryPages.find((page) => page.id === key) ?? null;
}

/**
 * The gallery opens on web (the app only mounts it behind `?gallery=1` there) and in native development
 * builds. A release native build (`__DEV__` false) never renders it.
 */
export function galleryReachable(os: string = Platform.OS, dev: boolean = typeof __DEV__ === 'boolean' ? __DEV__ : false): boolean {
  return os === 'web' || dev;
}

/** Renders a registered page, or the page list when `id` is unknown or empty. */
export function GalleryPageView({ id, onOpen, direction, state }: { id: string; onOpen: (id: string) => void } & GalleryPageProps) {
  const page = findGalleryPage(id);
  if (!page) return <GalleryPageIndex requested={id} onOpen={onOpen} />;
  const Page = page.Component;
  return <Page direction={direction} state={state} />;
}

export function GalleryPageIndex({ requested, onOpen }: { requested?: string; onOpen: (id: string) => void }) {
  return (
    <ScrollView testID="gallery-page-index" style={styles.screen} contentContainerStyle={styles.content}>
      <Text accessibilityRole="header" style={styles.title}>Gallery pages</Text>
      {requested ? <Text style={styles.note}>No page is registered as “{requested}”. Choose one:</Text> : null}
      {galleryPages.map((page) => (
        <Pressable key={page.id} testID={`gallery-page-${page.id}`} accessibilityRole="button"
          accessibilityLabel={page.title} accessibilityHint={page.description} onPress={() => onOpen(page.id)}
          style={({ pressed }) => [styles.page, pressed && styles.pressed]}>
          <Text style={styles.pageTitle}>{page.title}</Text>
          <Text style={styles.note}>{page.description}</Text>
        </Pressable>
      ))}
      <View style={styles.spacer} />
    </ScrollView>
  );
}

// Gallery chrome shares GalleryShell's studio tokens (src/gallery/tokens.ts), outside the product tokens.
const styles = StyleSheet.create({
  screen: { backgroundColor: C.page },
  content: { padding: L.hubPadding, gap: L.hubCardGap, maxWidth: L.hubMaxWidth, width: '100%', alignSelf: 'center' },
  title: { fontSize: T.hubTitle.fontSize, lineHeight: T.hubTitle.lineHeight, fontFamily: F.bold, color: C.ink },
  note: { fontSize: T.body.fontSize, lineHeight: T.body.lineHeight, fontFamily: F.regular, color: C.muted },
  page: {
    gap: L.hairline * 4, minHeight: L.choiceMinHeight, padding: L.hubCardPadding, borderRadius: L.hubRadius,
    borderWidth: L.hairline, borderColor: C.border, backgroundColor: C.card,
  },
  pressed: { backgroundColor: C.pressed },
  pageTitle: { fontSize: T.page.fontSize, lineHeight: T.page.lineHeight, fontFamily: F.semibold, color: C.ink },
  spacer: { height: L.hubPadding },
});
