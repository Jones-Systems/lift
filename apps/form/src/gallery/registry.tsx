// Gallery page registry: page id → fixture-driven page component. Each slice that adds or changes a screen
// registers one page here; on web it opens at `?gallery=1&page=<id>`. An unknown id lists the pages instead
// of showing a blank screen. Development surface only: never reachable in a release native build.
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { ComponentType } from 'react';
import { EntryGallery } from '../features/shared/entry/EntryGallery';
import { FigureGallery } from '../features/shared/figure/FigureGallery';
import { FoundationGallery } from '../features/shared/FoundationGallery';
import { SystemGallery } from '../features/shared/system/SystemGallery';

export type GalleryPage = Readonly<{
  id: string;
  title: string;
  description: string;
  Component: ComponentType;
}>;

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
    id: 'entry',
    title: 'Entry',
    description: 'Snapping wheel, number field, step indicator and permission primer, at Standard and Large size.',
    Component: EntryGallery,
  },
  {
    id: 'system',
    title: 'System',
    description: 'Open Mat 4 buttons, cards, rows, chips, segments, header, tab bar and workout strip, with Mode and Text size switches.',
    Component: SystemGallery,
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
