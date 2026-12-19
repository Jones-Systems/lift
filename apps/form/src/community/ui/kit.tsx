// Shared lane kit for Community, Feature requests and Bug reports: tone pills, audience-scope badges, raised cards
// with entrance and press feedback, section headings and disclosure fact rows. Every visual value is a token; motion
// comes from the shared foundation, so Reduce Motion is honoured without branching here.
import { useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Txt } from '../../variants/a/primitives';
import { useEssentialOutline, useInputType, type ColorRole } from '../../variants/a/theme';
import { FieldError } from '../../features/shared/inline';
import { Icon, type IconName } from '../../features/shared/icons';
import { elevationStyle, surfaceStyle } from '../../features/shared/light';
import { Entrance, PressFeedback } from '../../features/shared/motionPrimitives';
import { actionText, L, light, t } from '../../features/shared/tokens';

/* ---------------- tone pill ---------------- */

export type PillTone = 'neutral' | 'info' | 'action' | 'success' | 'warning' | 'error';

/** Every fill/ink pairing below is listed in `lightTextPairs` (WCAG AA). */
const PILL: Record<PillTone, { fill: string; ink: ColorRole; icon: string }> = {
  neutral: { fill: light.color.surfaceSunken, ink: 'secondary', icon: t.color.secondary },
  info: { fill: t.color.atmosphere, ink: 'ink', icon: t.color.ink },
  action: { fill: t.color.selection, ink: 'ink', icon: actionText },
  success: { fill: t.color.successSurface, ink: 'success', icon: t.color.success },
  warning: { fill: t.color.warningSurface, ink: 'warning', icon: t.color.warning },
  error: { fill: t.color.errorSurface, ink: 'error', icon: t.color.error },
};

/** A compact status capsule: optional leading glyph plus a caption. Icon and words carry the meaning, never colour alone. */
export function Pill({ label, tone = 'neutral', icon, testID, accessibilityLabel, style }: {
  label: string; tone?: PillTone; icon?: IconName; testID?: string; accessibilityLabel?: string; style?: StyleProp<ViewStyle>;
}) {
  const spec = PILL[tone];
  return (
    <View testID={testID} accessible accessibilityRole="text" accessibilityLabel={accessibilityLabel ?? label}
      style={[s.pill, { backgroundColor: spec.fill }, style]}>
      {icon ? <Icon name={icon} size="inline" color={spec.icon} /> : null}
      {/* Wraps inside the capsule when it must: a disclosure such as "Private until you share it" is never cut short. */}
      <Txt role="caption" tone={spec.ink} style={s.pillLabel}>{label}</Txt>
    </View>
  );
}

/* ---------------- audience scope badge ---------------- */

/**
 * Who can see a piece of information. One badge per disclosure, always with words: the person never has to infer the
 * audience from a colour or a lock alone.
 */
export type AudienceScope = 'group' | 'only_you' | 'matching' | 'members' | 'form_team' | 'not_shared';

const SCOPE: Record<AudienceScope, { icon: IconName; label: string; tone: PillTone }> = {
  group: { icon: 'users-round', label: 'Your group', tone: 'action' },
  only_you: { icon: 'lock', label: 'Only you', tone: 'neutral' },
  matching: { icon: 'eye', label: 'Matching only', tone: 'info' },
  members: { icon: 'users-round', label: 'Form members', tone: 'info' },
  form_team: { icon: 'shield-check', label: 'Form team only', tone: 'neutral' },
  not_shared: { icon: 'eye-off', label: 'Not shared', tone: 'neutral' },
};

export function scopeLabel(scope: AudienceScope): string {
  return SCOPE[scope].label;
}

/** Audience badge: "Visible to: Your group". `label` names a specific audience (for example a group's name). */
export function ScopeBadge({ scope, label, testID, style }: {
  scope: AudienceScope; label?: string; testID?: string; style?: StyleProp<ViewStyle>;
}) {
  const spec = SCOPE[scope];
  const text = label ?? spec.label;
  const hidden = scope === 'only_you' || scope === 'not_shared';
  return (
    <Pill testID={testID} label={text} tone={spec.tone} icon={spec.icon} style={style}
      accessibilityLabel={hidden ? `Private: ${text}` : `Visible to: ${text}`} />
  );
}

/* ---------------- raised card ---------------- */

/**
 * A raised, top-lit lane card. It arrives with the shared entrance (staggered by `index`, opacity-only under Reduce
 * Motion) and, when pressable, scales with card press feedback. Navigation cards carry no haptic.
 */
export function LaneCard({ children, onPress, index = 0, play = true, testID, accessibilityLabel, accessibilityHint, tone, style }: {
  children: ReactNode;
  onPress?: () => void;
  index?: number;
  play?: boolean;
  testID?: string;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  /** A quiet tinted card for status (unconfirmed, received); default is the plain raised surface. */
  tone?: 'tint' | 'success' | 'warning';
  style?: StyleProp<ViewStyle>;
}) {
  const surface = [s.card, elevationStyle('e1'), tone ? TINT[tone] : null, style];
  return (
    <Entrance index={index} play={play}>
      {onPress ? (
        <PressFeedback kind="card" testID={testID} onPress={onPress} accessibilityLabel={accessibilityLabel}
          accessibilityHint={accessibilityHint} style={surface}>
          {children}
        </PressFeedback>
      ) : (
        <View testID={testID} style={surface}>{children}</View>
      )}
    </Entrance>
  );
}

const TINT = StyleSheet.create({
  tint: { backgroundColor: light.color.surfaceTint },
  success: { backgroundColor: t.color.successSurface },
  warning: { backgroundColor: t.color.warningSurface },
});

/* ---------------- headings, facts, rows ---------------- */

export function SectionHeading({ title, detail, trailing, testID }: { title: string; detail?: string; trailing?: ReactNode; testID?: string }) {
  return (
    <View testID={testID} style={s.heading}>
      <View style={s.headingText}>
        <Txt role="sectionTitle" accessibilityRole="header">{title}</Txt>
        {detail ? <Txt role="meta" tone="secondary">{detail}</Txt> : null}
      </View>
      {trailing ?? null}
    </View>
  );
}

/** One disclosed field: what it is and the exact value that leaves the device. */
export function FactRow({ label, value, icon, testID, last }: { label: string; value: string; icon?: IconName; testID?: string; last?: boolean }) {
  return (
    <View testID={testID} accessible accessibilityLabel={`${label}: ${value}`} style={[s.fact, last && s.factLast]}>
      {icon ? <View style={s.factIcon}><Icon name={icon} size="inline" color={t.color.secondary} /></View> : null}
      <View style={s.factText}>
        <Txt role="caption" tone="secondary">{label}</Txt>
        <Txt role="body" selectable>{value}</Txt>
      </View>
    </View>
  );
}

/** Leading glyph in a soft round well, for card headers. Decorative. */
export function IconWell({ name, tone = 'action' }: { name: IconName; tone?: PillTone }) {
  const spec = PILL[tone];
  return (
    <View style={[s.well, { backgroundColor: spec.fill }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Icon name={name} size="standard" color={spec.icon} />
    </View>
  );
}

/** Row of wrapping pills/badges. */
export function BadgeRow({ children, style, testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  return <View testID={testID} style={[s.badges, style]}>{children}</View>;
}

/**
 * Wrapping chip group with real selection semantics: radios for one choice, checkboxes for several. A selection change
 * gives one selection haptic; the selected chip gains an ink outline and a check, so state never relies on colour.
 */
export function ChoiceChips<T extends string>({ items, selected, onToggle, multi, testID, accessibilityLabel }: {
  items: readonly { value: T; label: string }[];
  selected: readonly T[];
  onToggle: (value: T) => void;
  multi?: boolean;
  testID?: string;
  accessibilityLabel?: string;
}) {
  const outline = useEssentialOutline();
  return (
    <View testID={testID} accessibilityRole={multi ? undefined : 'radiogroup'} accessibilityLabel={accessibilityLabel} style={s.badges}>
      {items.map((item) => {
        const on = selected.includes(item.value);
        return (
          <PressFeedback key={item.value} testID={testID ? `${testID}-${item.value}` : undefined} haptic="selection"
            accessibilityRole={multi ? 'checkbox' : 'radio'} accessibilityState={{ checked: on }} accessibilityLabel={item.label}
            onPress={() => onToggle(item.value)} style={[s.chip, outline, on && s.chipOn]}>
            {on ? <Icon name="check" size="inline" color={t.color.ink} /> : null}
            <Txt role="bodyStrong">{item.label}</Txt>
          </PressFeedback>
        );
      })}
    </View>
  );
}

/** Quiet text action with any shared icon (min 44 pt target); pressed state is a selection wash plus press scale. */
export function QuietAction({ label, icon, onPress, testID, accessibilityLabel, tone = 'action', disabled }: {
  label: string; icon?: IconName; onPress: () => void; testID?: string; accessibilityLabel?: string; tone?: 'action' | 'ink'; disabled?: boolean;
}) {
  const color = disabled ? t.color.secondary : tone === 'ink' ? t.color.ink : actionText;
  return (
    <PressFeedback testID={testID} accessibilityLabel={accessibilityLabel ?? label} disabled={disabled} onPress={onPress} style={s.quiet}>
      {icon ? <Icon name={icon} size="inline" color={color} /> : null}
      <Txt role="bodyStrong" style={{ color }}>{label}</Txt>
    </PressFeedback>
  );
}

/**
 * The shared sheet's look with keyboard-safe scrolling for text entry: the scroll view insets itself above the keyboard,
 * keeps taps on controls while the keyboard is up, and lets a drag dismiss it. Actions scroll with the content so the
 * primary action is never hidden behind the keyboard.
 */
export function KeyboardSheet({ visible, title, onClose, children, actions, testID, closeTestID, onDismissed }: {
  visible: boolean; title: string; onClose: () => void; children: ReactNode; actions?: ReactNode;
  testID?: string; closeTestID?: string; onDismissed?: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose} onDismiss={onDismissed}>
      <ScrollView testID={testID} style={[s.sheet, surfaceStyle('sheet')]}
        contentContainerStyle={[s.sheetContent, { paddingBottom: insets.bottom + L.sheet.paddingBottom }]}
        accessibilityViewIsModal keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" automaticallyAdjustKeyboardInsets>
        <View style={s.handle} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
        <View style={s.sheetHead}>
          <Txt role="sectionTitle" accessibilityRole="header" style={s.sheetTitle}>{title}</Txt>
          <Pressable testID={closeTestID} accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={s.close}>
            <Icon name="x" size="standard" color={t.color.ink} />
          </Pressable>
        </View>
        <View style={s.sheetSection}>{children}</View>
        {actions ? <View style={s.sheetActions}>{actions}</View> : null}
      </ScrollView>
    </Modal>
  );
}

/**
 * Multi-line notes field that grows with its text (no inner scroll, so the sheet or page keeps it above the keyboard),
 * with a live character count of the trimmed text that will be sent and an announced inline error.
 */
export function NotesField({ label, value, onChangeText, placeholder, maxLength, editable = true, errorMessage, testID }: {
  label: string; value: string; onChangeText: (value: string) => void; placeholder?: string; maxLength: number;
  editable?: boolean; errorMessage?: string | null; testID?: string;
}) {
  const [focused, setFocused] = useState(false);
  const outline = useEssentialOutline();
  const notesType = useInputType('body');
  return (
    <View>
      <Txt role="meta" tone="secondary">{label}</Txt>
      <View style={[s.notes, outline, focused && s.notesFocused, errorMessage ? s.notesError : null]}>
        <TextInput testID={testID} value={value} multiline scrollEnabled={false} editable={editable} maxLength={maxLength}
          placeholder={placeholder} placeholderTextColor={t.color.secondary} accessibilityLabel={label}
          accessibilityHint={errorMessage || undefined} selectionColor={actionText} textAlignVertical="top"
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onChangeText={onChangeText}
          {...notesType.scaling} style={[notesType.style, s.notesInput]} />
      </View>
      <FieldError message={errorMessage} testID={testID ? `${testID}-error` : undefined} />
      <Txt role="caption" tone="secondary" style={s.count} testID={testID ? `${testID}-count` : undefined}>
        {`${[...value.trim()].length} / ${maxLength}`}
      </Txt>
    </View>
  );
}

/** Static placeholder for a loading card: calm, no shimmer (nothing moves under any motion setting). */
export function PlaceholderCard({ lines = 2, testID }: { lines?: number; testID?: string }) {
  return (
    <View testID={testID} style={[s.card, elevationStyle('e0')]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[s.bar, s.barShort]} />
      {Array.from({ length: lines }, (_, index) => <View key={index} style={s.bar} />)}
    </View>
  );
}

const s = StyleSheet.create({
  pill: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: t.space.s4, maxWidth: '100%',
    paddingVertical: t.space.s4, paddingHorizontal: t.space.s12, borderRadius: t.radius.capsule,
  },
  pillLabel: { flexShrink: 1 },
  card: {
    borderRadius: light.radius.card, borderCurve: 'continuous', padding: t.space.s20, gap: t.space.s12,
  },
  heading: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: t.space.s12 },
  headingText: { flex: 1, minWidth: t.space.s0, gap: t.space.s4 },
  fact: {
    flexDirection: 'row', alignItems: 'flex-start', gap: t.space.s12, paddingVertical: t.space.s12,
    borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line,
  },
  factLast: { borderBottomWidth: t.space.s0 },
  factIcon: { marginTop: t.space.s2 },
  factText: { flex: 1, minWidth: t.space.s0, gap: t.space.s2 },
  well: {
    width: L.frame.minimumTarget, height: L.frame.minimumTarget, borderRadius: t.radius.capsule,
    alignItems: 'center', justifyContent: 'center',
  },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s8 },
  chip: {
    minHeight: L.frame.minimumTarget, flexDirection: 'row', alignItems: 'center', gap: t.space.s4,
    paddingVertical: t.space.s8, paddingHorizontal: t.space.s16, borderRadius: t.radius.chip, borderCurve: 'continuous',
    borderWidth: t.stroke.control, borderColor: t.color.controlBorder, backgroundColor: t.color.surface,
  },
  chipOn: {
    borderWidth: t.stroke.selection, borderColor: t.color.ink, backgroundColor: t.color.selection,
    paddingVertical: t.space.s8 - t.stroke.control, paddingHorizontal: t.space.s16 - t.stroke.control,
  },
  sheet: { flex: 1, backgroundColor: t.color.surface },
  sheetContent: { paddingTop: L.sheet.paddingTop, paddingHorizontal: L.sheet.paddingX },
  handle: {
    width: L.sheet.handleWidth, height: L.sheet.handleHeight, borderRadius: t.radius.capsule,
    backgroundColor: t.color.line, alignSelf: 'center',
  },
  sheetHead: { marginTop: L.sheet.handleGap, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: t.space.s12 },
  sheetTitle: { flex: 1, paddingTop: t.space.s8 },
  close: {
    width: L.sheet.closeTarget, height: L.sheet.closeTarget, borderRadius: t.radius.capsule,
    backgroundColor: t.color.selection, alignItems: 'center', justifyContent: 'center',
  },
  sheetSection: { marginTop: L.sheet.sectionGap, gap: t.space.s12 },
  sheetActions: { marginTop: L.sheet.sectionGap, gap: L.sheet.actionGap },
  notes: {
    marginTop: t.space.s8, minHeight: L.voice.transcriptMinHeight, borderRadius: t.radius.field, borderCurve: 'continuous',
    borderWidth: t.stroke.control, borderColor: t.color.controlBorder, backgroundColor: t.color.surface,
    paddingVertical: t.space.s12, paddingHorizontal: t.space.s16,
  },
  notesFocused: {
    borderWidth: t.stroke.focus, borderColor: t.color.ink,
    paddingVertical: t.space.s12 - t.stroke.control, paddingHorizontal: t.space.s16 - t.stroke.control,
  },
  notesError: {
    borderWidth: t.stroke.focus, borderColor: t.color.error,
    paddingVertical: t.space.s12 - t.stroke.control, paddingHorizontal: t.space.s16 - t.stroke.control,
  },
  notesInput: { color: t.color.ink, minHeight: L.voice.transcriptMinHeight - t.space.s24, padding: t.space.s0 },
  count: { alignSelf: 'flex-end', marginTop: t.space.s4 },
  quiet: {
    minHeight: L.frame.minimumTarget, flexDirection: 'row', alignItems: 'center', gap: t.space.s8,
    paddingHorizontal: L.plainAction.paddingX, borderRadius: t.radius.small,
  },
  bar: { height: t.space.s12, borderRadius: t.radius.capsule, backgroundColor: light.color.surfaceSunken },
  barShort: { width: L.field.width / 2 + t.space.s32, height: t.space.s16 },
});
