// Gallery page registry: page id → fixture-driven page component. Each slice that adds or changes a screen
// registers one page here; on web it opens at `?gallery=1&page=<id>`. An unknown id lists the pages instead
// of showing a blank screen. Development surface only: never reachable in a release native build.
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { ComponentType } from 'react';
import { BodyGalleryPage } from '../body/BodyGalleryPage';
import { ShellScheduleGallery } from '../features/shell/ShellScheduleGallery';
import { FigureGallery } from '../features/shared/figure/FigureGallery';
import { FoundationGallery } from '../features/shared/FoundationGallery';
import { OnboardingV3Gallery } from '../features/onboarding/v3/gallery/OnboardingV3Gallery';
import { WorkoutDelightGallery } from '../features/training/WorkoutDelightGallery';
import { ActivityVoiceGallery, CommunityFeedbackGallery, MembershipHealthGallery } from './FeaturePreviewPages';
import { framedGalleryPage } from './FramedGalleryPage';
import { FirstCheckPage } from '../assess';
import { DaylightPage } from '../daylight';
import { TeachingPage } from '../teaching';
import { WholeAppPage } from '../whole';

export type GalleryPage = Readonly<{
  id: string;
  title: string;
  description: string;
  Component: ComponentType;
}>;

export const galleryPages: readonly GalleryPage[] = [
  {
    id: 'app',
    title: 'Form, the whole app',
    description: 'Every part of Form in one working app with one sample person, plan and history. Add `at=<screen>` to start on a screen.',
    Component: WholeAppPage,
  },
  {
    id: 'daylight',
    title: 'Form, five ways',
    description: 'Five versions of the whole app in the Daylight colors. `v=` names one: words, stage, tally, reasons or crew.',
    Component: DaylightPage,
  },
  {
    id: 'foundation',
    title: 'Foundation',
    description: 'Motion, toasts, inline errors, light layers, icons and a still paper figure.',
    Component: framedGalleryPage({
      id: 'foundation', title: 'Foundation preview', subtitle: 'Shared motion, feedback, light and icons · synthetic copy',
      captionLead: 'Foundation', Page: FoundationGallery,
      limits: 'Synthetic copy and inert actions. Toasts sit in the device column. This page doesn’t prove haptics, VoiceOver or native Dynamic Type.',
    }),
  },
  {
    id: 'first-check',
    title: 'The first check, four ways',
    description: 'Someone’s first assessment, from the end of first launch to a changed plan. `v=` picks a version, 1 to 4. Every result is a sample.',
    Component: FirstCheckPage,
  },
  {
    id: 'teaching',
    title: 'Form, four ways to teach',
    description: 'Four ways to teach inside the whole app. `v=` names one: show, find, fit or path.',
    Component: TeachingPage,
  },
  {
    id: 'figure',
    title: 'Paper figure',
    description: 'The paper rig: authored exercise loops, still poses, the fallback and the finish moment.',
    Component: framedGalleryPage({
      id: 'figure', title: 'Paper figure preview', subtitle: 'Authored loops, key poses and the finish moment',
      captionLead: 'Paper figure', Page: FigureGallery,
      limits: 'Rig drawing only. Frame pacing and haptics need a device; this page doesn’t prove VoiceOver or native Dynamic Type.',
    }),
  },
  {
    id: 'shell-schedule',
    title: 'Shell and schedule',
    description: 'The tab bar and stack transitions, schedule-driven Today (first plan included) and week, the Reschedule sheet, edit sheets, Coach and Progress.',
    Component: ShellScheduleGallery,
  },
  {
    id: 'workout-delight',
    title: 'Workout delight',
    description: 'The workout screen, rest timer, paper figure demo, set chips and the finish recap.',
    Component: WorkoutDelightGallery,
  },
  {
    id: 'onboarding-v3',
    title: 'Onboarding v3',
    description: 'Walk v3 onboarding from Welcome to Ready with a synthetic account, at any text size, with or without Reduce Motion.',
    Component: OnboardingV3Gallery,
  },
  {
    id: 'body-assessment',
    title: 'Body assessment',
    description: 'The Body Measure page with rejected answers and the Results page with a ratio card and a gap card, from invented measurements, at any text size and motion setting.',
    Component: BodyGalleryPage,
  },
  {
    id: 'activity-voice',
    title: 'Activity and voice',
    description: 'The Activity calendar with a streak, a week of plan days and recorded entries, and the voice coach’s listening, transcript check and reply, from invented days and words.',
    Component: ActivityVoiceGallery,
  },
  {
    id: 'membership-health',
    title: 'Membership and health',
    description: 'Membership with a placeholder plan or an active sample member, and the Apple Health connection before and after connecting, over stand-in ports.',
    Component: MembershipHealthGallery,
  },
  {
    id: 'community-feedback',
    title: 'Community and feedback',
    description: 'Community with an invented group, the feature request board and the bug report flow, answered from memory.',
    Component: CommunityFeedbackGallery,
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
export function GalleryPageView({ id, onOpen }: { id: string; onOpen: (id: string) => void }) {
  const page = findGalleryPage(id);
  if (!page) return <GalleryPageIndex requested={id} onOpen={onOpen} />;
  const Page = page.Component;
  return <Page />;
}

export function GalleryPageIndex({ requested, onOpen }: { requested?: string; onOpen: (id: string) => void }) {
  return (
    <ScrollView testID="gallery-page-index" contentContainerStyle={styles.content}>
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

// Gallery chrome matches GalleryShell's hub, which is development chrome outside the product tokens.
const styles = StyleSheet.create({
  content: { padding: 24, gap: 12, maxWidth: 720, width: '100%', alignSelf: 'center' },
  title: { fontSize: 28, fontFamily: 'AtkinsonNext700', color: '#1A1A1A' },
  note: { fontSize: 16, lineHeight: 22, fontFamily: 'AtkinsonNext400', color: '#4A4A4A' },
  page: { gap: 4, minHeight: 44, padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#C9C9C4', backgroundColor: '#FFFFFF' },
  pressed: { backgroundColor: '#EDEDE9' },
  pageTitle: { fontSize: 18, fontFamily: 'AtkinsonNext600', color: '#1A1A1A' },
  spacer: { height: 24 },
});
