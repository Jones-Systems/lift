// The gallery's own chrome on web: one bar that switches instantly between the four directions and the review pages,
// the Basic/Advanced and Standard/Large (AX2) toggles, and a dismissible "Preview only" notice. The bar sits above the
// preview in the page flow and never overlays it. Pages read `useGalleryChrome()` to decide how much of their own chrome
// to show: Basic shows the device alone, fitted to the window, with its notes collapsed; Advanced adds the page's
// controls. `chrome=0` captures render no bar at all.
// Development surface only, like the rest of `src/gallery`. Nothing here sends or stores anything beyond the address and
// the notice's dismissal in this browser.
import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Icon, semanticIcon } from '../features/shared/icons';
import { L, t } from '../features/shared/tokens';
import { selectionHaptic, Txt } from '../features/shared/ui';
import type { DirectionId } from '../types';

/* ---------------- shell-level choices ---------------- */

/** Basic: the device alone. Advanced: the page's own controls as well. */
export type GalleryDetail = 'basic' | 'advanced';
/** The shell's text toggle. `large` (×2.35) stays reachable from a page's own Text size chips in Advanced. */
export type GalleryText = 'standard' | 'ax2' | 'large';

export type GalleryChrome = Readonly<{ detail: GalleryDetail }>;
const GalleryChromeContext = createContext<GalleryChrome | null>(null);
export const GalleryChromeProvider = GalleryChromeContext.Provider;
/** The shell's chrome choices, or null outside the gallery shell (tests and direct renders keep the full page chrome). */
export const useGalleryChrome = (): GalleryChrome | null => useContext(GalleryChromeContext);

/** The address parameters the shell owns. They carry across every destination; a page's own choices do not. */
export const SHELL_PARAMS = ['text', 'detail'] as const;
export type ShellParams = { text: GalleryText; detail: GalleryDetail };
export const SHELL_DEFAULTS: ShellParams = { text: 'standard', detail: 'basic' };

export function parseShellParams(search: string): ShellParams {
  const query = new URLSearchParams(search);
  const text = query.get('text')?.trim().toLowerCase();
  const detail = query.get('detail')?.trim().toLowerCase();
  return {
    text: text === 'ax2' || text === 'large' ? text : 'standard',
    detail: detail === 'advanced' ? 'advanced' : 'basic',
  };
}

/** Appends the shell parameters that differ from their defaults to a route query (`?gallery=1&…`). */
export function withShellParams(query: string, params: ShellParams): string {
  if (!query) return query;
  const extra = (Object.keys(SHELL_DEFAULTS) as (keyof ShellParams)[])
    .filter(key => params[key] !== SHELL_DEFAULTS[key])
    .map(key => `&${key}=${params[key]}`)
    .join('');
  return `${query}${extra}`;
}

/** Pages rewrite the address with `replaceState`; this event tells the shell to re-read its choices from it. */
export const GALLERY_PARAMS_EVENT = 'lift-gallery-params';
export function announceParamsChanged(): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new Event(GALLERY_PARAMS_EVENT));
  } catch {
    // An environment without Event still updates the address; the shell re-reads it on the next navigation.
  }
}

/* ---------------- destinations ---------------- */

export type GalleryDestination = Readonly<
  | { key: string; label: string; kind: 'direction'; direction: DirectionId }
  | { key: string; label: string; kind: 'page'; page: string }
>;

/** The switcher's order: the four directions, the V3 review pages, then the shared foundations. */
export const GALLERY_DESTINATIONS: readonly GalleryDestination[] = [
  { key: 'a', label: 'A · Open Mat', kind: 'direction', direction: 'a' },
  { key: 'b', label: 'B · Club Circuit', kind: 'direction', direction: 'b' },
  { key: 'c', label: 'C · Margin', kind: 'direction', direction: 'c' },
  { key: 'd', label: 'D · Open Mat 3D', kind: 'direction', direction: 'd' },
  { key: 'onboarding-v3', label: 'Onboarding v3', kind: 'page', page: 'onboarding-v3' },
  { key: 'workout-delight', label: 'Workout delight', kind: 'page', page: 'workout-delight' },
  { key: 'shell-schedule', label: 'Shell & schedule', kind: 'page', page: 'shell-schedule' },
  { key: 'body-assessment', label: 'Body assessment', kind: 'page', page: 'body-assessment' },
  { key: 'figure', label: 'Paper figure', kind: 'page', page: 'figure' },
  { key: 'foundation', label: 'Foundation', kind: 'page', page: 'foundation' },
];

/* ---------------- the "Preview only" notice ---------------- */

const NOTICE_KEY = 'lift-gallery-preview-notice';

/** True once the notice was dismissed in this browser. Storage that cannot be read shows the notice again. */
export function previewNoticeDismissed(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  try { return window.localStorage?.getItem(NOTICE_KEY) === 'dismissed'; } catch { return false; }
}

export function rememberPreviewNoticeDismissed(): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try { window.localStorage?.setItem(NOTICE_KEY, 'dismissed'); } catch { /* the dismissal lasts this visit only */ }
}

export const PREVIEW_NOTICE = 'Preview only · nothing is saved or sent';
const PREVIEW_NOTICE_SHORT = 'Preview only · nothing is saved';
const PREVIEW_NOTICE_LABEL = 'Preview only. Synthetic data; nothing here is saved or sent.';
/** Below this window width the Large toggle reads just “AX2”, so both toggles share one row. */
const COMPACT_WINDOW = 360;

/* ---------------- the bar ---------------- */

export function GalleryBar({ current, params, onNavigate, onIndex, onChange, notice, onDismissNotice }: {
  /** The destination on screen, or null on the index. */
  current: string | null;
  params: ShellParams;
  onNavigate: (destination: GalleryDestination) => void;
  onIndex: () => void;
  onChange: (patch: Partial<ShellParams>) => void;
  notice: boolean;
  onDismissNotice: () => void;
}) {
  const large = params.text !== 'standard';
  const compact = useWindowDimensions().width < COMPACT_WINDOW;
  const largeLabel = params.text === 'large' ? 'Large ×2.35' : compact ? 'AX2' : 'Large (AX2)';
  // Keep the selected destination in view. A chip that already fits leaves the row at its start, so the first chips
  // are never cropped; one past the edge is centred, so the chips either side of it stay readable.
  const scroller = useRef<ScrollView>(null);
  const chips = useRef(new Map<string, { x: number; width: number }>());
  const visible = useRef(0);
  const reveal = (key: string | null) => {
    const chip = chips.current.get(key ?? 'index');
    if (!chip || visible.current <= 0) return;
    const fits = chip.x + chip.width + t.space.s16 <= visible.current;
    const x = fits ? 0 : Math.max(0, chip.x + chip.width / 2 - visible.current / 2);
    scroller.current?.scrollTo({ x, animated: false });
  };
  useEffect(() => { reveal(current); }, [current]); // eslint-disable-line react-hooks/exhaustive-deps
  const measured = (key: string) => (chip: { x: number; width: number }) => {
    chips.current.set(key, chip);
    if (key === (current ?? 'index')) reveal(current);
  };
  const measuredRow = (width: number) => {
    visible.current = width;
    reveal(current);
  };
  return (
    <View testID="gallery-bar" style={s.bar}>
      <View style={s.row}>
        <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} style={s.scroll} contentContainerStyle={s.destinations}
          onLayout={({ nativeEvent }) => measuredRow(nativeEvent.layout.width)} accessibilityRole="tablist" accessibilityLabel="Gallery destinations">
          <BarChip testID="gallery-bar-index" label="Index" icon="list" selected={current === null} onPress={onIndex} onX={measured('index')} />
          {GALLERY_DESTINATIONS.map(destination => (
            <BarChip key={destination.key} testID={`gallery-bar-${destination.key}`} label={destination.label}
              selected={current === destination.key} onPress={() => onNavigate(destination)} onX={measured(destination.key)} />
          ))}
        </ScrollView>
      </View>
      <View style={s.row}>
        <View style={s.toggles}>
          <GalleryToggle testID="gallery-bar-detail" label="Detail" value={params.detail}
            options={[{ value: 'basic', label: 'Basic' }, { value: 'advanced', label: 'Advanced' }]}
            onChange={detail => onChange({ detail })} />
          <GalleryToggle testID="gallery-bar-text" label="Text size" value={large ? 'ax2' : 'standard'}
            options={[{ value: 'standard', label: 'Standard' }, { value: 'ax2', label: largeLabel }]}
            onChange={text => onChange({ text })} />
        </View>
      </View>
      {notice ? (
        <View testID="gallery-preview-notice" style={s.notice} accessibilityRole="summary" accessibilityLabel={PREVIEW_NOTICE_LABEL}>
          <Icon name={semanticIcon.info} size={L.icon.inline} color={t.color.secondary} />
          <Txt role="caption" tone="secondary" style={s.noticeText}>{compact ? PREVIEW_NOTICE_SHORT : PREVIEW_NOTICE}</Txt>
          <Pressable testID="gallery-preview-notice-dismiss" accessibilityRole="button" accessibilityLabel="Dismiss preview notice"
            hitSlop={t.space.s4} onPress={onDismissNotice} style={({ pressed }) => [s.dismiss, pressed && s.pressed]}>
            <Icon name={semanticIcon.dismiss} size={L.icon.inline} color={t.color.ink} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function BarChip({ label, icon, selected, onPress, onX, testID }: {
  label: string; icon?: 'list'; selected: boolean; onPress: () => void; onX: (chip: { x: number; width: number }) => void; testID: string;
}) {
  return (
    <Pressable testID={testID} accessibilityRole="tab" accessibilityState={{ selected }} accessibilityLabel={label}
      onLayout={({ nativeEvent }) => onX({ x: nativeEvent.layout.x, width: nativeEvent.layout.width })}
      onPress={() => { if (!selected) { selectionHaptic(); onPress(); } }}
      style={({ pressed }) => [s.chip, selected && s.chipSelected, pressed && !selected && s.pressed]}>
      {icon ? <Icon name={icon} size={L.icon.inline} color={selected ? t.color.onAction : t.color.ink} /> : null}
      <Txt role="caption" tone={selected ? 'onAction' : 'ink'} numberOfLines={1}>{label}</Txt>
    </Pressable>
  );
}

export function GalleryToggle<V extends string>({ label, value, options, onChange, testID }: {
  label: string; value: V; options: readonly { value: V; label: string }[]; onChange: (value: V) => void; testID: string;
}) {
  return (
    <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel={label} style={s.segmented}>
      {options.map(option => {
        const selected = option.value === value;
        return (
          <Pressable key={option.value} testID={`${testID}-${option.value}`} accessibilityRole="radio" hitSlop={t.space.s4}
            accessibilityState={{ checked: selected }} accessibilityLabel={`${label}: ${option.label}`}
            onPress={() => { if (!selected) { selectionHaptic(); onChange(option.value); } }}
            style={({ pressed }) => [s.segment, selected && s.segmentSelected, pressed && !selected && s.pressed]}>
            <Txt role="caption" tone={selected ? 'ink' : 'secondary'} numberOfLines={1}>{option.label}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The bar above the destination, which takes the rest of the window. */
export function GalleryFrame({ bar, children }: { bar: ReactNode; children: ReactNode }) {
  return (
    <View style={s.frame}>
      {bar}
      <View style={s.body}>{children}</View>
    </View>
  );
}

const s = StyleSheet.create({
  frame: { flex: 1, backgroundColor: t.color.canvas },
  body: { flex: 1, minHeight: 0 },
  bar: {
    gap: t.space.s4, paddingVertical: t.space.s4, backgroundColor: t.color.surface,
    borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line,
  },
  row: { flexDirection: 'row', alignItems: 'center' },
  scroll: { flexGrow: 1 },
  destinations: { gap: t.space.s8, paddingHorizontal: t.space.s8, alignItems: 'center' },
  chip: {
    minHeight: L.frame.minimumTarget, paddingHorizontal: t.space.s14, borderRadius: t.radius.capsule,
    borderWidth: t.stroke.control, borderColor: t.color.line, backgroundColor: t.color.surface,
    flexDirection: 'row', alignItems: 'center', gap: t.space.s4,
  },
  chipSelected: { backgroundColor: t.color.ink, borderColor: t.color.ink },
  pressed: { backgroundColor: t.color.selection },
  toggles: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s8, paddingHorizontal: t.space.s8 },
  segmented: {
    flexDirection: 'row', padding: t.space.s2, gap: t.space.s2, borderRadius: t.radius.capsule,
    backgroundColor: t.color.disabledSurface,
  },
  segment: {
    minHeight: L.frame.minimumTarget - 2 * t.space.s4, paddingHorizontal: t.space.s12, borderRadius: t.radius.capsule,
    alignItems: 'center', justifyContent: 'center',
  },
  segmentSelected: { backgroundColor: t.color.surface, borderWidth: t.stroke.control, borderColor: t.color.line },
  notice: {
    flexDirection: 'row', alignItems: 'center', gap: t.space.s8, marginHorizontal: t.space.s8,
    paddingLeft: t.space.s12, paddingRight: t.space.s2, minHeight: L.frame.minimumTarget - 2 * t.space.s4,
    borderRadius: t.radius.small, backgroundColor: t.color.selection,
  },
  noticeText: { flex: 1 },
  dismiss: {
    width: L.frame.minimumTarget - 2 * t.space.s4, height: L.frame.minimumTarget - 2 * t.space.s4, borderRadius: t.radius.capsule,
    alignItems: 'center', justifyContent: 'center',
  },
});
