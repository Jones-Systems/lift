// Shared preview blocks for gallery pages: the text-size, motion and device choices, URL sync on web, a device
// column that carries stand-in safe-area insets and a text-size override, and the one page chrome (`PreviewPage`)
// every lane gallery uses. A page that wants the same preview controls composes these instead of forking them
// (Foundation guidance: improve the shared block, not the page).
// Development surface only, like the rest of `src/gallery`. Nothing here sends or stores anything.
import { tokens as v3 } from '../features/shared/editions.tokens';
import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaFrameContext, SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { Icon } from '../features/shared/icons';
import { L, t } from '../features/shared/tokens';
import { selectionHaptic, Txt } from '../features/shared/ui';
import { TextScaleOverride } from '../variants/a/theme';

/* ---------------- the choices ---------------- */

/** Standard, the Accessibility 2 band (Standard layout with big text, the riskiest size for clipping) and Large. */
export type PreviewText = 'standard' | 'ax2' | 'large';
export const PREVIEW_TEXT_SCALE: Record<PreviewText, number> = { standard: 1, ax2: 1.94, large: 2.35 };
export const PREVIEW_TEXT_LABEL: Record<PreviewText, string> = { standard: 'Standard', ax2: 'AX2 ×1.94', large: 'Large ×2.35' };

/** `system` follows the OS; `reduced` and `full` force Reduce Motion on and off. */
export type PreviewMotion = 'system' | 'reduced' | 'full';
export const PREVIEW_MOTION_LABEL: Record<PreviewMotion, string> = { system: 'System motion', reduced: 'Reduced', full: 'Full' };

export type PreviewDevice = '17' | '17-pro-max';
/** Sizes in points. The insets are labelled stand-ins for a Dynamic Island iPhone, not measurements. */
export const PREVIEW_DEVICES: Record<PreviewDevice, { label: string; width: number; height: number; insets: { top: number; bottom: number } }> = {
  '17': { label: 'iPhone 17', width: v3.preview.phoneWidth, height: v3.preview.phoneHeight, insets: { top: v3.preview.islandInset, bottom: v3.preview.homeInset } },
  '17-pro-max': { label: 'iPhone 17 Pro Max', width: v3.preview.largeWidth, height: v3.preview.largeHeight, insets: { top: v3.preview.islandInset, bottom: v3.preview.homeInset } },
};

/* ---------------- URL parameters (web only) ---------------- */

function webQuery(): URLSearchParams | null {
  if (Platform.OS !== 'web') return null;
  try { return new URLSearchParams(window.location.search); } catch { return null; }
}

function readParams<T extends Record<string, string>>(defaults: T, allowed: { [K in keyof T]: readonly string[] }): T {
  const values: Record<string, string> = { ...defaults };
  const choices = allowed as Record<string, readonly string[]>;
  const query = webQuery();
  if (query) {
    for (const key of Object.keys(defaults)) {
      const raw = query.get(key)?.trim().toLowerCase();
      if (raw !== undefined && choices[key]?.includes(raw)) values[key] = raw;
    }
  }
  return values as T;
}

/**
 * Rewrites the address with `replaceState`: `gallery=1&page=<page>` first, any other parameter the page was opened
 * with (such as `capture`) kept, then every value that differs from its default.
 */
function writeParams(values: Record<string, string>, defaults: Record<string, string>): void {
  if (Platform.OS !== 'web') return;
  try {
    const current = new URLSearchParams(window.location.search);
    const next = new URLSearchParams();
    next.set('gallery', '1');
    next.set('page', current.get('page') ?? '');
    current.forEach((value, key) => { if (key !== 'gallery' && key !== 'page' && !(key in values)) next.append(key, value); });
    for (const key of Object.keys(values)) if (values[key] !== defaults[key]) next.set(key, values[key]);
    window.history.replaceState(null, '', `${window.location.pathname}?${next.toString()}`);
  } catch {
    // The address is a convenience: a page that cannot rewrite it still works.
  }
}

/**
 * A page's choices as one record. On web they start from the address (an unknown or missing value falls back to its
 * default) and every change rewrites it with `replaceState`. On native the record is plain state and nothing syncs.
 * `defaults` and `allowed` should be module constants.
 */
export function usePreviewParams<T extends Record<string, string>>(
  defaults: T,
  allowed: { [K in keyof T]: readonly string[] },
): [T, (patch: Partial<T>) => void] {
  const [values, setValues] = useState<T>(() => readParams(defaults, allowed));
  const latest = useRef(values);
  const update = useCallback((patch: Partial<T>) => {
    const next: Record<string, string> = { ...latest.current };
    const choices = allowed as Record<string, readonly string[]>;
    const changes = patch as Record<string, string | undefined>;
    for (const key of Object.keys(changes)) {
      const value = changes[key];
      if (typeof value === 'string' && choices[key]?.includes(value)) next[key] = value;
    }
    latest.current = next as T;
    setValues(next as T);
    writeParams(next, defaults);
  }, [allowed, defaults]);
  return [values, update];
}

/* ---------------- chips ---------------- */

export type PreviewOption<V extends string> = { value: V; label: string; disabled?: boolean };

/**
 * One labelled single-choice row. Chip ids are `${testIDPrefix}-${value}`. A disabled chip stays visible and says why:
 * `description` shows as a persistent line under the row, and is also the chips' accessible description (a hint on
 * native, `aria-describedby` on web).
 */
export function PreviewChips<V extends string>({ label, value, options, testIDPrefix, onChange, description }: {
  label: string; value: V; options: readonly PreviewOption<V>[]; testIDPrefix: string; onChange: (value: V) => void; description?: string;
}) {
  const descriptionID = `${testIDPrefix}-description`;
  const web = Platform.OS === 'web';
  return (
    <View style={s.group}>
      <Txt role="meta" tone="secondary">{label}</Txt>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={s.chips}>
        {options.map(option => {
          const selected = option.value === value;
          const disabled = !!option.disabled;
          const described = disabled && !!description;
          return (
            <Pressable key={option.value} testID={`${testIDPrefix}-${option.value}`} accessibilityRole="radio"
              accessibilityState={{ checked: selected, disabled }} accessibilityHint={described ? description : undefined}
              {...(web && described ? { 'aria-describedby': descriptionID } : {})}
              disabled={disabled} onPress={() => { selectionHaptic(); onChange(option.value); }}
              style={({ pressed }) => [s.chip, selected && s.chipSelected, disabled && s.chipDisabled, pressed && !disabled && s.chipPressed]}>
              {selected ? <Icon name="check" size={L.icon.inline} color={t.color.ink} /> : null}
              <Txt role="bodyStrong" tone={disabled ? 'secondary' : 'ink'}>{option.label}</Txt>
            </Pressable>
          );
        })}
      </View>
      {description ? <Txt role="meta" tone="secondary" testID={descriptionID} nativeID={descriptionID}>{description}</Txt> : null}
    </View>
  );
}

/* ---------------- device column ---------------- */

/**
 * The preview itself. It sizes a view to the device (or to `width` for a narrow window, or to the whole window with
 * `fill`), gives everything inside stand-in safe-area insets and frame, and renders it at the chosen text size. The
 * insets come from contexts, not a nested measuring provider: on web that would measure 0 and replace the stand-in.
 * The insets stay in `fill` mode so a capture has the device's geometry.
 */
export function PreviewDeviceColumn({ device, text, fill, width: widthOverride, testID, children }: {
  device: PreviewDevice; text: PreviewText; fill?: boolean; width?: number; testID?: string; children: ReactNode;
}) {
  const window = useWindowDimensions();
  const spec = PREVIEW_DEVICES[device];
  const width = fill ? window.width : widthOverride ?? spec.width;
  const height = fill ? window.height : spec.height;
  const frame = useMemo(() => ({ x: 0, y: 0, width, height }), [width, height]);
  const insets = useMemo(() => ({ top: spec.insets.top, bottom: spec.insets.bottom, left: 0, right: 0 }), [spec]);
  return (
    <View testID={testID} style={[s.device, !fill && s.deviceOutline, { width, height }]}>
      <SafeAreaFrameContext.Provider value={frame}>
        <SafeAreaInsetsContext.Provider value={insets}>
          <TextScaleOverride fontScale={PREVIEW_TEXT_SCALE[text]}>{children}</TextScaleOverride>
        </SafeAreaInsetsContext.Provider>
      </SafeAreaFrameContext.Provider>
    </View>
  );
}

/* ---------------- shared page chrome ---------------- */

/** Windows at least this wide put the controls beside the device; narrower ones stack them above it. */
export const PREVIEW_WIDE_WINDOW = 900;
const PREVIEW_CONTROLS_WIDTH = 360;
export const PREVIEW_NARROW_NOTE = 'This window is narrower than the device; the preview fills the width.';
export const PREVIEW_SCALE_NOTE = 'Text size is emulated on web. Text fields and sheets don’t scale; check them on a device.';
export const PREVIEW_TEXT_OPTIONS: readonly PreviewOption<PreviewText>[] =
  (Object.keys(PREVIEW_TEXT_LABEL) as PreviewText[]).map(value => ({ value, label: PREVIEW_TEXT_LABEL[value] }));
export const PREVIEW_MOTION_OPTIONS: readonly PreviewOption<PreviewMotion>[] =
  (Object.keys(PREVIEW_MOTION_LABEL) as PreviewMotion[]).map(value => ({ value, label: PREVIEW_MOTION_LABEL[value] }));

/** The choices every lane page shares. Each page keeps its own DEFAULTS literal: its key order is the URL's order. */
export type PreviewBaseParams = { text: PreviewText; motion: PreviewMotion; device: PreviewDevice; chrome: '1' | '0' };

/** FoundationProvider's `reduceMotion` for a motion choice: undefined follows the system. */
export const previewReduceMotion = (motion: PreviewMotion): boolean | undefined => (motion === 'system' ? undefined : motion === 'reduced');

/** True when the window is too narrow to put the controls beside the device. */
export function usePreviewNarrow(): boolean {
  return useWindowDimensions().width < PREVIEW_WIDE_WINDOW;
}

type CommonChoices = Pick<PreviewBaseParams, 'text' | 'motion' | 'device'>;
/** Text size, Motion and Device, in that order. On a narrow window Device is disabled and says why. */
export function PreviewCommonChips({ params, onChange, testIDPrefix }: {
  params: CommonChoices; onChange: (patch: Partial<CommonChoices>) => void; testIDPrefix: string;
}) {
  const narrow = usePreviewNarrow();
  return (
    <>
      <PreviewChips label="Text size" value={params.text} options={PREVIEW_TEXT_OPTIONS} testIDPrefix={`${testIDPrefix}-text`}
        onChange={text => onChange({ text })} />
      <PreviewChips label="Motion" value={params.motion} options={PREVIEW_MOTION_OPTIONS} testIDPrefix={`${testIDPrefix}-motion`}
        onChange={motion => onChange({ motion })} />
      <PreviewChips label="Device" value={params.device} testIDPrefix={`${testIDPrefix}-device`} onChange={device => onChange({ device })}
        options={(Object.keys(PREVIEW_DEVICES) as PreviewDevice[]).map(value => ({ value, label: PREVIEW_DEVICES[value].label, disabled: narrow }))}
        description={narrow ? PREVIEW_NARROW_NOTE : undefined} />
    </>
  );
}

/**
 * The one chrome every lane gallery uses: a header (title, one line, an optional action), the page's controls and the
 * device column with its captions. Wide windows put the controls beside the device; narrow ones stack header, controls
 * and preview in one scroll. `chrome=0` renders only the device column, filling the window, for captures.
 */
export function PreviewPage({ id, title, subtitle, params, action, controls, captionLead, limits, notes, children }: {
  /** Root is `${id}-gallery`; the device column, controls and captions share the prefix. */
  id: string;
  title: string;
  subtitle: string;
  params: PreviewBaseParams;
  action?: ReactNode;
  controls: ReactNode;
  /** Leads the caption; the text size, motion and device follow. */
  captionLead: string;
  /** What the page doesn't prove; always shown last. */
  limits: string;
  /** Extra caption lines between the scale note and the limits. */
  notes?: ReactNode;
  children: ReactNode;
}) {
  const window = useWindowDimensions();
  const narrow = window.width < PREVIEW_WIDE_WINDOW;
  const chrome = params.chrome === '1';
  const device = (
    <PreviewDeviceColumn testID={`${id}-gallery-device-column`} device={params.device} text={params.text} fill={!chrome}
      width={chrome && narrow ? window.width - 2 * t.space.s16 : undefined}>
      {children}
    </PreviewDeviceColumn>
  );
  if (!chrome) return <View testID={`${id}-gallery`} style={s.fill}>{device}</View>;

  const caption = [captionLead, PREVIEW_TEXT_LABEL[params.text], PREVIEW_MOTION_LABEL[params.motion], PREVIEW_DEVICES[params.device].label].join(' · ');
  const header = (
    <View style={s.header}>
      <View style={s.headerText}>
        <Txt role="sectionTitle" accessibilityRole="header">{title}</Txt>
        <Txt role="meta" tone="secondary">{subtitle}</Txt>
      </View>
      {action}
    </View>
  );
  const controlsBlock = <View testID={`${id}-gallery-controls`} style={s.controls}>{controls}</View>;
  const preview = (
    <View style={s.preview}>
      {device}
      <View style={s.captions}>
        <Txt role="meta" tone="secondary" testID={`${id}-gallery-caption`}>{caption}</Txt>
        {params.text === 'standard' ? null : <Txt role="meta" tone="secondary" testID={`${id}-gallery-caption-scale`}>{PREVIEW_SCALE_NOTE}</Txt>}
        {notes}
        <Txt role="meta" tone="secondary" testID={`${id}-gallery-limits`}>{limits}</Txt>
      </View>
    </View>
  );
  if (narrow) {
    return <ScrollView testID={`${id}-gallery`} contentContainerStyle={s.narrowContent}>{header}{controlsBlock}{preview}</ScrollView>;
  }
  return (
    <View testID={`${id}-gallery`} style={s.page}>
      {header}
      <View style={s.split}>
        <ScrollView style={s.controlsColumn} contentContainerStyle={s.columnContent}>{controlsBlock}</ScrollView>
        <ScrollView style={s.fill} contentContainerStyle={s.previewContent}>{preview}</ScrollView>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  group: { gap: t.space.s8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s8 },
  chip: {
    minHeight: L.prompt.minHeight, borderRadius: t.radius.message, borderCurve: 'continuous',
    borderWidth: t.stroke.control, borderColor: t.color.controlBorder, backgroundColor: t.color.surface,
    paddingVertical: L.prompt.paddingY, paddingHorizontal: L.prompt.paddingX,
    flexDirection: 'row', alignItems: 'center', gap: t.space.s8,
  },
  chipSelected: {
    borderWidth: t.stroke.selection, borderColor: t.color.ink, backgroundColor: t.color.selection,
    paddingVertical: t.space.s12, paddingHorizontal: t.space.s16,
  },
  chipDisabled: { backgroundColor: t.color.disabledSurface },
  chipPressed: { backgroundColor: t.color.selection },
  device: { overflow: 'hidden', backgroundColor: t.color.canvas },
  // The spec names `t.radius.card`, which this token set does not have; `sheet` is its largest, closest to a device corner.
  deviceOutline: { borderWidth: t.stroke.divider, borderColor: t.color.line, borderRadius: t.radius.sheet },
  fill: { flex: 1 },
  page: { flex: 1, paddingTop: t.space.s24, gap: t.space.s16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space.s16, paddingHorizontal: t.space.s24 },
  headerText: { flex: 1, gap: t.space.s4 },
  split: { flex: 1, flexDirection: 'row', borderTopWidth: t.stroke.divider, borderTopColor: t.color.line },
  controlsColumn: { width: PREVIEW_CONTROLS_WIDTH, flexGrow: 0, borderRightWidth: t.stroke.divider, borderRightColor: t.color.line },
  columnContent: { padding: t.space.s24 },
  controls: { gap: t.space.s16 },
  previewContent: { alignItems: 'center', padding: t.space.s24 },
  preview: { alignItems: 'center', gap: t.space.s12 },
  captions: { alignItems: 'center', gap: t.space.s4 },
  narrowContent: { padding: t.space.s16, paddingTop: t.space.s24, gap: t.space.s24 },
});
