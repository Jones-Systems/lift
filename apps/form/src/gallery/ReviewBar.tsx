// Gallery review bar: Direction, Experience mode, Text scale and Motion in two slim rows above a full-bleed canvas;
// designer notes and the inspector live in a drawer that opens on demand; a dismissible "Preview only" strip; and
// a way to hide all chrome for a clean canvas. Studio colours keep chrome visibly separate from product.
import { useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Icon, type IconName } from '../features/shared/icons';
import type { PreviewEnvironment } from '../features/shared/previewEnvironment';
import type { DirectionId } from '../types';
import { DIRECTION_LABELS, type DesignerNote } from './notes';
import { galleryColor as C, galleryFont as F, galleryLayout as L, galleryType as T } from './tokens';

const DIRECTIONS: readonly DirectionId[] = ['a', 'b', 'c'];
const NOTICE_KEY = 'lift-gallery-preview-notice-dismissed';

function readDismissed(): boolean {
  if (Platform.OS !== 'web') return false;
  try {
    return globalThis.sessionStorage?.getItem(NOTICE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeDismissed() {
  if (Platform.OS !== 'web') return;
  try {
    globalThis.sessionStorage?.setItem(NOTICE_KEY, '1');
  } catch {
    // Storage can be unavailable (private windows); the notice simply returns next time.
  }
}

/** `&chrome=0` opens a page with only the app showing: no bars, no notice and no button to bring them back. */
function chromeOff(): boolean {
  if (Platform.OS !== 'web') return false;
  try {
    return new URLSearchParams(globalThis.location?.search ?? '').get('chrome') === '0';
  } catch {
    return false;
  }
}

export type ReviewBarProps = {
  /** Selected direction, or null on pages that are not skinnable. */
  direction: DirectionId | null;
  /** Page title shown instead of the direction control. */
  pageTitle?: string;
  preview: PreviewEnvironment;
  note: DesignerNote;
  inspector: readonly (readonly [string, string])[];
  onDirection: (direction: DirectionId) => void;
  onPreview: (patch: Partial<PreviewEnvironment>) => void;
  onHub: () => void;
  children: ReactNode;
};

export function ReviewFrame({ direction, pageTitle, preview, note, inspector, onDirection, onPreview, onHub, children }: ReviewBarProps) {
  const [drawer, setDrawer] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [noticeDismissed, setNoticeDismissed] = useState(readDismissed);
  const [bare] = useState(chromeOff);
  const { width } = useWindowDimensions();
  // Phone widths: unselected directions show their letter, toggles use short labels (spoken labels stay full).
  const narrow = width < L.compactBelow;
  const tiny = width < L.tinyBelow;
  const noticeText = tiny ? 'Preview only · nothing is sent.' : narrow ? 'Preview only · fictional data, nothing sent.' : 'Preview only · fictional data, nothing is saved or sent.';

  if (bare) return <View style={s.fill}>{children}</View>;
  if (hidden) {
    return (
      <View style={s.fill}>
        {children}
        <Pressable testID="review-show" accessibilityRole="button" accessibilityLabel="Show review bar" onPress={() => setHidden(false)}
          style={({ pressed }) => [s.pill, pressed && s.pillPressed]}>
          <Icon name="settings-2" size="inline" color={C.barText} />
          <ChromeText style={s.pillText}>Review</ChromeText>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={s.fill}>
      <View testID="review-bar" style={s.bar} accessibilityRole="toolbar">
        <View style={s.row}>
          <ChromeIcon icon="house" label="All directions and pages" onPress={onHub} testID="review-hub" />
          {direction ? (
            <View style={[s.segments, s.grow]} accessibilityRole="radiogroup" accessibilityLabel="Direction">
              {DIRECTIONS.map((id) => {
                const on = id === direction;
                const label = DIRECTION_LABELS[id];
                const text = narrow && !on ? label.letter : `${label.letter} · ${label.name}`;
                return (
                  <Pressable key={id} testID={`review-direction-${id}`} accessibilityRole="radio" accessibilityState={{ checked: on }}
                    accessibilityLabel={`Direction ${label.letter}, ${label.name}`} onPress={() => onDirection(id)}
                    style={({ pressed }) => [s.segment, narrow && on && s.segmentWide, on ? s.segmentOn : pressed ? s.segmentPressed : null]}>
                    <ChromeText numberOfLines={1} style={[s.segmentText, on && s.segmentTextOn]}>{text}</ChromeText>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <View style={[s.grow, s.pageTitle]}>
              <ChromeText numberOfLines={1} style={s.pageTitleText} accessibilityRole="header">{pageTitle ?? 'Gallery'}</ChromeText>
            </View>
          )}
          <ChromeIcon icon={drawer ? 'x' : 'info'} label={drawer ? 'Close notes' : 'Designer notes and inspector'} onPress={() => setDrawer((d) => !d)}
            testID="review-notes" active={drawer} />
        </View>
        <View style={s.row}>
          <Toggle testID="review-experience" label="Experience" value={preview.experience}
            options={[{ id: 'basic', text: 'Basic' }, { id: 'advanced', text: narrow ? 'Adv.' : 'Advanced', spoken: 'Advanced' }]}
            onChange={(id) => onPreview({ experience: id as PreviewEnvironment['experience'] })} />
          <Toggle testID="review-text" label="Text scale" value={preview.textScale}
            options={[{ id: 'standard', text: narrow ? 'Std' : 'Standard', spoken: 'Standard' }, { id: 'ax2', text: 'AX2', spoken: 'Large AX2' }]}
            onChange={(id) => onPreview({ textScale: id as PreviewEnvironment['textScale'] })} />
          <Toggle testID="review-motion" label="Motion" value={preview.motion}
            options={[{ id: 'full', text: 'Full' }, { id: 'reduced', text: tiny ? 'Less' : narrow ? 'Reduce' : 'Reduced', spoken: 'Reduced' }]}
            onChange={(id) => onPreview({ motion: id as PreviewEnvironment['motion'] })} />
        </View>
      </View>
      {noticeDismissed ? null : (
        <View testID="review-preview-notice" style={s.notice} accessibilityRole="summary">
          <Icon name="eye" size="inline" color={C.noticeText} />
          <ChromeText style={s.noticeText} numberOfLines={2}>{noticeText}</ChromeText>
          <Pressable testID="review-preview-dismiss" accessibilityRole="button" accessibilityLabel="Dismiss preview notice" hitSlop={L.gutter}
            onPress={() => { setNoticeDismissed(true); writeDismissed(); }} style={s.noticeClose}>
            <Icon name="x" size="inline" color={C.noticeText} />
          </Pressable>
        </View>
      )}
      <View style={s.fill}>
        {children}
        {drawer ? (
          <Drawer note={note} inspector={inspector} onClose={() => setDrawer(false)} onHide={() => { setDrawer(false); setHidden(true); }}
            onReset={() => onPreview({ experience: 'basic', textScale: 'standard', motion: 'full' })} />
        ) : null}
      </View>
    </View>
  );
}

function Drawer({ note, inspector, onClose, onHide, onReset }: {
  note: DesignerNote; inspector: readonly (readonly [string, string])[]; onClose: () => void; onHide: () => void; onReset: () => void;
}) {
  return (
    <View style={s.drawerLayer} testID="review-drawer">
      <Pressable style={s.scrim} accessibilityRole="button" accessibilityLabel="Close notes" onPress={onClose} />
      <View style={s.drawer} accessibilityViewIsModal>
        <ScrollView contentContainerStyle={s.drawerContent}>
          <ChromeText style={s.drawerTitle} accessibilityRole="header">{note.title}</ChromeText>
          <ChromeText style={s.drawerBody}>{note.intent}</ChromeText>
          {note.changed.length ? <NoteList title="In this upgrade" items={note.changed} /> : null}
          {note.tryThis.length ? <NoteList title="Try this" items={note.tryThis} /> : null}
          <ChromeText style={s.drawerHeading} accessibilityRole="header">Inspector</ChromeText>
          <View style={s.table}>
            {inspector.map(([key, value]) => (
              <View key={key} style={s.tableRow}>
                <ChromeText style={s.tableKey}>{key}</ChromeText>
                <ChromeText style={s.tableValue} selectable>{value}</ChromeText>
              </View>
            ))}
          </View>
          <View style={s.drawerActions}>
            <ChromeButton icon="rotate-ccw" label="Reset preview" onPress={onReset} testID="review-reset" />
            <ChromeButton icon="eye-off" label="Hide review bar" onPress={onHide} testID="review-hide" />
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

function NoteList({ title, items }: { title: string; items: readonly string[] }) {
  return (
    <View style={s.noteList}>
      <ChromeText style={s.drawerHeading} accessibilityRole="header">{title}</ChromeText>
      {items.map((item) => (
        <View key={item} style={s.noteItem}>
          <View style={s.bullet} />
          <ChromeText style={s.drawerBody}>{item}</ChromeText>
        </View>
      ))}
    </View>
  );
}

function Toggle({ label, value, options, onChange, testID }: {
  label: string; value: string; options: readonly { id: string; text: string; spoken?: string }[]; onChange: (id: string) => void; testID: string;
}) {
  return (
    <View style={[s.segments, s.grow]} accessibilityRole="radiogroup" accessibilityLabel={label} testID={testID}>
      {options.map((option) => {
        const on = option.id === value;
        return (
          <Pressable key={option.id} testID={`${testID}-${option.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }}
            accessibilityLabel={`${label}: ${option.spoken ?? option.text}`} onPress={() => onChange(option.id)}
            style={({ pressed }) => [s.segment, on ? s.segmentOn : pressed ? s.segmentPressed : null]}>
            <ChromeText numberOfLines={1} style={[s.segmentText, on && s.segmentTextOn]}>{option.text}</ChromeText>
          </Pressable>
        );
      })}
    </View>
  );
}

function ChromeIcon({ icon, label, onPress, testID, active }: { icon: IconName; label: string; onPress: () => void; testID: string; active?: boolean }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded: active }} onPress={onPress}
      style={({ pressed }) => [s.iconButton, (pressed || active) && s.iconButtonOn]}>
      <Icon name={icon} size="notice" color={active ? C.onSelected : C.barText} />
    </Pressable>
  );
}

function ChromeButton({ icon, label, onPress, testID }: { icon: IconName; label: string; onPress: () => void; testID: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.chromeButton, pressed && s.chromeButtonPressed]}>
      <Icon name={icon} size="inline" color={C.ink} />
      <ChromeText style={s.chromeButtonText}>{label}</ChromeText>
    </Pressable>
  );
}

function ChromeText(props: React.ComponentProps<typeof Text>) {
  return <Text maxFontSizeMultiplier={L.chromeMaxScale} {...props} />;
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  grow: { flex: 1 },
  bar: { backgroundColor: C.bar, paddingHorizontal: L.gutter, paddingVertical: L.rowGap, gap: L.rowGap, borderBottomWidth: L.hairline, borderBottomColor: C.barBorder },
  row: { flexDirection: 'row', alignItems: 'center', gap: L.rowGap },
  segments: { flexDirection: 'row', backgroundColor: C.barRaised, borderRadius: L.radius, padding: L.hairline * 2, gap: L.hairline * 2 },
  segment: { flex: 1, minHeight: L.segment, borderRadius: L.innerRadius, alignItems: 'center', justifyContent: 'center', paddingHorizontal: L.rowGap },
  segmentWide: { flex: 2.4 },
  segmentOn: { backgroundColor: C.selected },
  segmentPressed: { backgroundColor: C.barBorder },
  segmentText: { color: C.barMuted, fontFamily: F.semibold, fontSize: T.label.fontSize, lineHeight: T.label.lineHeight },
  segmentTextOn: { color: C.onSelected, fontFamily: F.bold },
  pageTitle: { minHeight: L.segment, justifyContent: 'center', paddingHorizontal: L.rowGap },
  pageTitleText: { color: C.barText, fontFamily: F.bold, fontSize: T.page.fontSize, lineHeight: T.page.lineHeight },
  iconButton: { width: L.iconButton, height: L.iconButton, borderRadius: L.radius, alignItems: 'center', justifyContent: 'center' },
  iconButtonOn: { backgroundColor: C.selected },
  notice: {
    flexDirection: 'row', alignItems: 'center', gap: L.gutter, minHeight: L.noticeMinHeight, paddingLeft: L.drawerPadding - L.gutter / 2,
    backgroundColor: C.notice, borderBottomWidth: L.hairline, borderBottomColor: C.noticeBorder,
  },
  noticeText: { flex: 1, color: C.noticeText, fontFamily: F.semibold, fontSize: T.label.fontSize, lineHeight: T.label.lineHeight },
  noticeClose: { width: L.iconButton + L.gutter / 2, height: L.noticeMinHeight, alignItems: 'center', justifyContent: 'center' },
  drawerLayer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: L.drawerLayer },
  scrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: C.scrim },
  drawer: {
    backgroundColor: C.card, maxHeight: L.drawerMaxHeight, width: '100%', maxWidth: L.drawerMaxWidth, alignSelf: 'center',
    borderBottomLeftRadius: L.hubRadius, borderBottomRightRadius: L.hubRadius,
  },
  drawerContent: { padding: L.drawerPadding, gap: L.gutter + L.rowGap },
  drawerTitle: { color: C.ink, fontFamily: F.bold, fontSize: T.section.fontSize, lineHeight: T.section.lineHeight },
  drawerHeading: { color: C.ink, fontFamily: F.bold, fontSize: T.label.fontSize, lineHeight: T.label.lineHeight, textTransform: 'uppercase', marginTop: L.rowGap },
  drawerBody: { flex: 1, color: C.muted, fontFamily: F.regular, fontSize: T.small.fontSize, lineHeight: T.small.lineHeight },
  noteList: { gap: L.rowGap },
  noteItem: { flexDirection: 'row', gap: L.gutter, alignItems: 'flex-start' },
  bullet: { width: L.rowGap, height: L.rowGap, borderRadius: L.rowGap / 2, backgroundColor: C.ink, marginTop: L.gutter },
  table: { borderTopWidth: L.hairline, borderTopColor: C.border },
  tableRow: { flexDirection: 'row', flexWrap: 'wrap', gap: L.gutter, paddingVertical: L.rowGap, borderBottomWidth: L.hairline, borderBottomColor: C.border },
  tableKey: { width: L.hubCardPadding * 6, color: C.muted, fontFamily: F.semibold, fontSize: T.label.fontSize, lineHeight: T.label.lineHeight },
  tableValue: { flex: 1, minWidth: L.hubCardPadding * 8, color: C.ink, fontFamily: F.regular, fontSize: T.label.fontSize, lineHeight: T.label.lineHeight },
  drawerActions: { flexDirection: 'row', flexWrap: 'wrap', gap: L.gutter, marginTop: L.rowGap },
  chromeButton: {
    flexDirection: 'row', alignItems: 'center', gap: L.rowGap, minHeight: L.choiceMinHeight, paddingHorizontal: L.choicePaddingX,
    borderRadius: L.choiceRadius, borderWidth: L.hairline, borderColor: C.border, backgroundColor: C.card,
  },
  chromeButtonPressed: { backgroundColor: C.pressed },
  chromeButtonText: { color: C.ink, fontFamily: F.semibold, fontSize: T.small.fontSize, lineHeight: T.small.lineHeight },
  pill: {
    position: 'absolute', top: L.gutter, right: L.gutter, flexDirection: 'row', alignItems: 'center', gap: L.rowGap, minHeight: L.pill,
    paddingHorizontal: L.gutter + L.rowGap, borderRadius: L.pill / 2, backgroundColor: C.bar, zIndex: L.pillLayer,
  },
  pillPressed: { backgroundColor: C.barRaised },
  pillText: { color: C.barText, fontFamily: F.semibold, fontSize: T.label.fontSize, lineHeight: T.label.lineHeight },
});
