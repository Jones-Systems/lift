// form-onboarding v1 components OB-01…OB-12 on Open Mat primitives. Values come from tokens only.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, TextInput, useWindowDimensions, View,
  type KeyboardTypeOptions, type StyleProp, type TextInputProps, type ViewStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { OpenMatArt } from '../../variants/a/art';
import { MetaLine, Notice, PlainAction, PrimaryAction, Txt } from '../../variants/a/primitives';
import { typeStyles, useEssentialOutline, useTextScale, wordFitMultiplier, type TypeRole } from '../../variants/a/theme';
import { useFitText } from './fitText';
import { Icon, type IconName } from './icons';
import { FieldError } from './inline';
import { ScreenTitleFocus, useScreenTitle, useSheetFocus } from './screenFocus';
import { useReduceMotion } from './motionProvider';
import { L, t } from './tokens';
import { formalFonts } from './customization/tokens';
import { useUiCustomization } from './customization/provider';

export { UiCustomizationProvider, WorkoutLayoutGuard, useShowWorkoutCues, useUiCustomization } from './customization/provider';

export { MetaLine, Notice, PlainAction, PrimaryAction, Txt };
export { FoundationProvider, ShellStack } from './foundation';
export { PaperFigure, PoseFigure, figureMovementFor, type FigureMovement, type FigureState } from './illustration';
export { FieldError, InlineStatus, StatusBadge, BusyIndicator, useInlineTask } from './inline';
export { TabTransition } from './motionTransitions';
export { useReduceMotion } from './motionProvider';
export { HiddenScreens, SheetHost, useScreenTitle } from './screenFocus';
export { useToast, type ToastApi, type ToastOptions } from './toast';

export function selectionHaptic() {
  if (Platform.OS === 'ios') void Haptics.selectionAsync().catch(() => undefined);
}

/* ---------------- screen scaffold: nav, scrolling page, bottom accessory ---------------- */

type ScreenProps = { nav?: ReactNode; children: ReactNode; footer?: ReactNode; testID?: string; onTouchStart?: () => void };

/**
 * One page. VoiceOver goes to its title once for each new `testID`; pass `page` where one testID covers several
 * pages, and `focusTitle={false}` where an urgent spoken message must not be interrupted.
 */
export function Screen({ page, focusTitle, ...props }: ScreenProps & { page?: string; focusTitle?: boolean }) {
  return <ScreenTitleFocus page={`${props.testID ?? ''}|${page ?? ''}`} enabled={focusTitle}><ScreenFrame {...props} /></ScreenTitleFocus>;
}

/** `nav` undefined reserves the nav row; null means the screen draws its own nav inside its content. */
function ScreenFrame({ nav, children, footer, testID, onTouchStart }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const { theme } = useUiCustomization();
  const { large } = useTextScale();
  const paper = theme && { backgroundColor: theme.paper };
  // A floating footer needs its full height reserved. At accessibility sizes it can
  // fill the whole viewport, so let it scroll with the last question instead.
  const [footerHeight, setFooterHeight] = useState(0);
  const buttons = footer ? (
    <View testID={testID ? `${testID}-footer` : undefined} onLayout={large ? undefined : e => setFooterHeight(e.nativeEvent.layout.height)}
      style={[s.footer, !large && s.floating, paper, { paddingBottom: insets.bottom + L.footer.paddingBottom }]}>{footer}</View>
  ) : null;
  return (
    <KeyboardAvoidingView testID={testID} onTouchStart={onTouchStart} style={[s.fill, paper]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* The status bar handles taps above the safe area, even when Back scrolls underneath it. */}
      <ScrollView style={[s.fill, paper, { marginTop: insets.top }]} contentContainerStyle={[s.page, { paddingTop: L.frame.navGap }]}
        keyboardShouldPersistTaps="handled" contentInsetAdjustmentBehavior="never">
        {nav === undefined ? <View style={s.navSpacer} /> : nav}
        {children}
        {large ? buttons : null}
        {!large || !footer ? <View testID={testID ? `${testID}-end` : undefined} style={[s.scrollPad, !!footer && footerHeight > SCROLL_PAD && { height: footerHeight }]} /> : null}
      </ScrollView>
      {!large ? buttons : null}
    </KeyboardAvoidingView>
  );
}

/** OB-05 BackNav: chevron + previous title; with a trailing action, large text collapses Back to a 44 pt chevron. */
export function Nav({ back, onBack, trailing, leading }: { back?: string; onBack?: () => void; trailing?: ReactNode; leading?: ReactNode }) {
  const { large } = useTextScale();
  const { theme } = useUiCustomization();
  const collapse = large && !!trailing;
  return (
    <View style={[s.nav, collapse && s.navCollapsed]}>
      {back ? (
        <Pressable testID="a-back" accessibilityRole="button" accessibilityLabel={back === 'Back' || back === 'Cancel' ? back : `Back to ${back}`} onPress={onBack}
          style={({ pressed }) => [s.back, collapse && s.backCollapsed, pressed && s.pressed]}>
          <Icon name="chevron-left" size={L.icon.standard} color={theme?.actionText ?? t.color.action} />
          {collapse ? null : <Txt role="body" tone="action" style={s.shrink}>{back}</Txt>}
        </Pressable>
      ) : leading ?? <View />}
      {trailing ?? null}
    </View>
  );
}

export function Wordmark() {
  return <Txt role="sectionTitle" testID="a-wordmark">form</Txt>;
}

export function Gutter({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.gutter, style]}>{children}</View>;
}

/** A page heading grows with the phone's text size until its longest word fills the line. `beside` is the width other things take from that line. */
export function useHeadingCap(text: string, role: TypeRole, beside = 0): number {
  const { width } = useWindowDimensions();
  const { theme } = useUiCustomization();
  return wordFitMultiplier(text, t.type[role].fontSize * (theme?.fontScale ?? 1), width - 2 * L.frame.gutter - beside);
}

export function Title({ text, display, testID }: { text: string; display?: boolean; testID?: string }) {
  const role = display ? 'display' : 'pageTitle';
  return <Txt ref={useScreenTitle()} maxFontSizeMultiplier={useHeadingCap(text, role)} role={role} accessibilityRole="header" testID={testID ?? 'a-question'} style={s.title}>{text}</Txt>;
}

/** The one line of a page that only waits. VoiceOver goes to it, because there is no title. */
export function WaitText({ text }: { text: string }) {
  return <Txt ref={useScreenTitle()} role="body">{text}</Txt>;
}

export function Subtitle({ text }: { text: string }) {
  return <Txt role="body" tone="secondary" style={s.subtitle}>{text}</Txt>;
}

export function StepMeta({ n }: { n: number }) {
  return <Txt role="meta" tone="secondary" testID="a-step" style={s.stepMeta}>{`Question ${n} of 8`}</Txt>;
}

export function Eyebrow({ text }: { text: string }) {
  return <Txt role="meta" tone="secondary" style={s.stepMeta}>{text}</Txt>;
}

export function Section({ children, tight, style }: { children: ReactNode; tight?: boolean; style?: StyleProp<ViewStyle> }) {
  const { theme } = useUiCustomization();
  const spacing = tight ? s.sectionTight : s.section;
  return <View style={[s.gutter, spacing, theme && {
    marginTop: spacing.marginTop * theme.spacing, gap: spacing.gap * theme.spacing,
  }, style]}>{children}</View>;
}

export function Art({ style }: { style?: StyleProp<ViewStyle> }) {
  return <OpenMatArt variant="today" testID="a-open-mat-art" style={[s.art, style]} />;
}

/* ---------------- OB-07 StepFooter ---------------- */

export function StepFooter({ label, onPress, disabled, loading, testID = 'a-continue', secondary, onSecondary }: {
  label: string; onPress: () => void; disabled?: boolean; loading?: boolean; testID?: string;
  secondary?: string; onSecondary?: () => void;
}) {
  return (
    <View testID="a-footer" style={s.footerStack}>
      <PrimaryAction label={label} captureId={testID} onPress={onPress} disabled={disabled} loading={loading} />
      {secondary ? <PlainAction label={secondary} captureId="a-footer-secondary" onPress={onSecondary} chevron={null} placement="centered" /> : null}
    </View>
  );
}

/* ---------------- OB-01 OutlineAction ---------------- */

export function OutlineAction({ label, onPress, disabled, loading, testID, icon, wrapLabel }: {
  label: string; onPress?: () => void; disabled?: boolean; loading?: boolean; testID?: string; icon?: IconName; wrapLabel?: boolean;
}) {
  const outline = useEssentialOutline();
  const { theme } = useUiCustomization();
  const inactive = !!disabled || !!loading;
  const glyph: IconName | undefined = loading ? 'loader-circle' : icon;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ disabled: inactive, busy: !!loading }}
      disabled={inactive} onPress={onPress}
      style={({ pressed }) => [s.outline, outline, theme && { backgroundColor: theme.surface, borderColor: theme.controlBorder, borderRadius: theme.radius.button }, disabled && s.outlineDisabled, pressed && s.pressed]}>
      {glyph ? <Icon name={glyph} size={L.icon.standard} color={disabled ? t.color.secondary : t.color.ink} /> : null}
      <Txt role="button" tone={disabled ? 'secondary' : 'ink'} style={wrapLabel ? s.wrappedLabel : s.shrink}>{label}</Txt>
    </Pressable>
  );
}

/* ---------------- OB-02 TextAnswer ---------------- */

export type TextAnswerProps = {
  label?: string;
  /** What VoiceOver says instead of `label`, where the same label appears more than once on a page. */
  spokenLabel?: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  onMic?: () => void;
  error?: boolean;
  /** Inline message under the field. Also applies the error styling; the typed value is never touched. */
  errorMessage?: string | null;
  testID?: string;
  micTestID?: string;
  secure?: boolean;
  keyboardType?: KeyboardTypeOptions;
  autoComplete?: TextInputProps['autoComplete'];
  textContentType?: TextInputProps['textContentType'];
  autoCapitalize?: TextInputProps['autoCapitalize'];
  trailing?: ReactNode;
  multiline?: boolean;
  maxLength?: number;
  onSubmitEditing?: () => void;
};

export function TextAnswer(props: TextAnswerProps) {
  const { appearance } = useUiCustomization();
  const [focused, setFocused] = useState(false);
  const outline = useEssentialOutline();
  const { label, value, onChangeText, placeholder, onMic, error, errorMessage, testID, micTestID = 'a-mic' } = props;
  const invalid = !!error || !!errorMessage;
  return (
    <View>
      {label ? <Txt role="meta" tone="secondary">{label}</Txt> : null}
      <View testID={testID} style={[s.answer, outline, !onMic && s.answerNoMic, focused && s.answerFocused, invalid && s.answerError,
        !onMic && !props.trailing && { paddingVertical: t.space.s4 }, label ? s.answerLabelled : null]}>
        <TextInput
          testID={testID ? `${testID}-input` : undefined}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={t.color.secondary}
          accessibilityLabel={props.spokenLabel ?? label ?? placeholder}
          accessibilityHint={errorMessage || undefined}
          secureTextEntry={props.secure}
          keyboardType={props.keyboardType}
          autoComplete={props.autoComplete}
          textContentType={props.textContentType}
          autoCapitalize={props.autoCapitalize}
          autoCorrect={!props.secure}
          multiline={props.multiline}
          maxLength={props.maxLength}
          onSubmitEditing={props.onSubmitEditing}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          selectionColor={t.color.action}
          style={[typeStyles.body, s.answerInput, appearance.lettering === 'formal' && { fontFamily: formalFonts.regular }]}
        />
        {props.trailing ?? null}
        {onMic ? (
          <Pressable testID={micTestID} accessibilityRole="button" accessibilityLabel="Answer with your voice" onPress={onMic}
            style={({ pressed }) => [s.mic, pressed && s.micPressed]}>
            <Icon name="mic" size={L.icon.standard} color={t.color.ink} />
          </Pressable>
        ) : null}
      </View>
      <FieldError message={errorMessage} testID={testID ? `${testID}-error` : undefined} />
    </View>
  );
}

/* ---------------- OB-03 ChoiceRow ---------------- */

// Choices say what is chosen with `aria-checked`: phones and browsers both read it, and browsers ignore `accessibilityState`.

export function ChoiceRow({ title, detail, selected, onPress, multi, testID, disabled, state }: {
  title: string; detail?: string | null; selected: boolean; onPress: () => void; multi?: boolean; testID?: string;
  disabled?: boolean; state?: 'pending' | 'unknown';
}) {
  const outline = useEssentialOutline();
  const { theme } = useUiCustomization();
  const pending = state === 'pending';
  const inactive = !!disabled || pending;
  return (
    <Pressable testID={testID} accessibilityRole={multi ? 'checkbox' : 'radio'}
      aria-checked={selected} aria-busy={pending} disabled={inactive}
      onPress={() => { if (inactive) return; selectionHaptic(); onPress(); }}
      style={({ pressed }) => [s.choice, outline, selected && s.choiceSelected,
        theme && { borderRadius: theme.radius.card, borderColor: selected ? theme.actionText : theme.controlBorder,
          backgroundColor: selected ? theme.selection : theme.surface }, pressed && !selected && s.pressed]}>
      <View style={s.choiceText}>
        <Txt role="bodyStrong">{title}</Txt>
        {detail ? <Txt role="meta" tone="secondary">{detail}</Txt> : null}
        {state === 'unknown' ? <Txt role="caption" tone="warning">Not confirmed</Txt> : null}
      </View>
      <View style={[s.indicator, selected && s.indicatorSelected, pending && s.indicatorPending]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {pending ? <Icon name="loader-circle" size={L.icon.standard} color={t.color.ink} />
          : selected ? <Icon name="check" size={L.icon.inline} color={t.color.surface} /> : null}
      </View>
    </Pressable>
  );
}

export function Choices({ children, multi, label }: { children: ReactNode; multi?: boolean; label?: string }) {
  return <View accessibilityLabel={label} accessibilityRole={multi ? undefined : 'radiogroup'} style={s.choices}>{children}</View>;
}

/* ---------------- OB-04 ChipChoice ---------------- */

/** iPhone never reads a name set on a group, so each short choice says its group's name after its own. */
const ChipGroup = createContext<string | undefined>(undefined);
const inGroup = (label: string, group: string | undefined) => (group ? `${label}, ${group}` : undefined);

export function ChipChoice({ label, selected, onPress, testID, disabled }: {
  label: string; selected: boolean; onPress: () => void; testID?: string; disabled?: boolean;
}) {
  const outline = useEssentialOutline();
  const group = useContext(ChipGroup);
  return (
    <Pressable testID={testID} accessibilityRole="checkbox" accessibilityLabel={inGroup(label, group)} aria-checked={selected}
      disabled={!!disabled} onPress={() => { selectionHaptic(); onPress(); }}
      style={({ pressed }) => [s.chip, outline, selected && s.chipSelected, pressed && s.pressed]}>
      {selected ? <Icon name="check" size={L.icon.inline} color={t.color.ink} /> : null}
      <Txt role="bodyStrong" style={s.shrink}>{label}</Txt>
    </Pressable>
  );
}

export function ChipSet({ children, label }: { children: ReactNode; label?: string }) {
  return <ChipGroup.Provider value={label}><View accessibilityLabel={label} style={s.chipSet}>{children}</View></ChipGroup.Provider>;
}

/* ---------------- unit toggle ---------------- */

/** `fill` shares the full row equally, so three or four short labels fit a narrow phone. */
export function Segmented<T extends string>({ items, selected, onSelect, testID, label, disabled, fill, wrap }: {
  /** The question the bar answers. */
  label?: string; disabled?: boolean; fill?: boolean;
  /** For a bar whose choices together are wider than a phone. */
  wrap?: boolean;
  items: readonly { value: T; label: string }[]; selected: T; onSelect: (value: T) => void; testID?: string;
}) {
  // Most labels only need more room once text is larger than normal; then they wrap instead of running off the screen.
  const scaled = useTextScale().fontScale > 1 || !!wrap;
  return (
    <View testID={testID} accessibilityRole="radiogroup" style={[s.segmented, fill && s.segmentedFill, scaled && s.segmentedScaled]}>
      {items.map((item) => {
        const on = item.value === selected;
        return (
          <Pressable key={item.value} testID={testID ? `${testID}-${item.value}` : undefined} accessibilityLabel={inGroup(item.label, label)} disabled={disabled}
            accessibilityRole="radio" aria-checked={on} hitSlop={scaled ? undefined : { top: L.segmented.padding, bottom: L.segmented.padding }}
            onPress={() => { selectionHaptic(); onSelect(item.value); }}
            style={[s.segment, fill && (scaled ? s.segmentFillScaled : s.segmentFill), scaled && s.segmentScaled, on && s.segmentSelected]}>
            <Txt role="bodyStrong">{item.label}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------------- OB-11 NumericStepper ---------------- */

/** Two buttons, their gaps and the smallest readable value: what one field has to fit inside its border. */
const FIELD_CONTENT = 2 * (L.field.controlTarget + L.field.innerGap) + L.field.valueMinWidth;
/** On a screen narrower than this, a side-by-side pair pushes its buttons through the field borders. */
const PAIR_MIN_SCREEN = 2 * (L.frame.gutter + L.field.padding + FIELD_CONTENT) + L.field.pairGap;

/** Paired fields stack at large text and on very narrow screens, such as a phone with zoomed display. */
function useStackedFields() {
  const { large } = useTextScale();
  const { width } = useWindowDimensions();
  return large || width < PAIR_MIN_SCREEN;
}

export function StepperField({ label, value, onStep, testID, focused, error, errorMessage, full, disabled }: {
  label: string; value: string; onStep: (delta: -1 | 1) => void; testID?: string; focused?: boolean; error?: boolean; disabled?: boolean;
  /** Inline message under the field. Also applies the error styling. */
  errorMessage?: string | null; full?: boolean;
}) {
  const outline = useEssentialOutline();
  const stacked = useStackedFields();
  const { large } = useTextScale();
  const fit = useFitText();
  const withMessage = !!errorMessage;
  const step = (delta: -1 | 1) => { if (!disabled) onStep(delta); };
  // With a message the field sits in a wrapper that takes over the row sizing, so the message stays outside the box.
  const sizing = [!stacked && !full && s.fieldFill, full && s.fieldFull];
  const field = (
    <View testID={testID} accessibilityLabel={`${label}, ${value}`} accessibilityHint={errorMessage || undefined}
      style={[s.field, outline, ...(withMessage ? [] : sizing), focused && s.fieldFocused, (error || withMessage) && s.fieldError]}>
      <Txt role="meta" tone="secondary">{label}</Txt>
      <View style={s.fieldRow}>
        <StepButton icon="minus" label={`Decrease ${label}`} disabled={disabled} onPress={() => step(-1)} />
        {/* Only the value is adjustable, so both buttons stay reachable for VoiceOver and Voice Control. */}
        <View ref={large ? undefined : fit} testID={testID ? `${testID}-value` : undefined} style={s.fieldValue} accessible accessibilityRole="adjustable"
          accessibilityLabel={label} accessibilityValue={{ text: value }} accessibilityState={{ disabled: !!disabled }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === 'increment') step(1);
            else if (e.nativeEvent.actionName === 'decrement') step(-1);
          }}>
          <Txt role="value" style={s.fieldValueText} numberOfLines={large ? undefined : 1} adjustsFontSizeToFit={!large}>{value}</Txt>
        </View>
        <StepButton icon="plus" label={`Increase ${label}`} disabled={disabled} onPress={() => step(1)} />
      </View>
    </View>
  );
  if (!withMessage) return field;
  return (
    <View style={sizing}>
      {field}
      <FieldError message={errorMessage} testID={testID ? `${testID}-error` : undefined} />
    </View>
  );
}

/** Holding a step button waits, then repeats single steps that quicken to a steady top speed. */
const HOLD = { delayMs: 400, firstMs: 160, fastestMs: 50, quicken: 0.85 } as const;

function useHoldRepeat(step: () => void) {
  // Each repeat needs the newest closure: callers work out the next value from what they last rendered.
  const latest = useRef(step);
  latest.current = step;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stop = () => { if (timer.current !== null) clearTimeout(timer.current); timer.current = null; };
  const start = () => {
    stop();
    let wait: number = HOLD.firstMs;
    const repeat = () => {
      timer.current = setTimeout(repeat, wait);
      wait = Math.max(HOLD.fastestMs, wait * HOLD.quicken);
      latest.current();
    };
    repeat();
  };
  useEffect(() => stop, []);
  return { start, stop };
}

function StepButton({ icon, label, onPress, disabled }: { icon: 'minus' | 'plus'; label: string; onPress: () => void; disabled?: boolean }) {
  const hold = useHoldRepeat(onPress);
  // A button that becomes unavailable while held gets no release, so the repeat ends here.
  useEffect(() => { if (disabled) hold.stop(); }, [disabled]);
  return (
    // A long press suppresses onPress on release, so a hold never adds an extra step.
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={!!disabled} onPress={onPress} delayLongPress={HOLD.delayMs}
      onLongPress={hold.start} onPressOut={hold.stop} style={({ pressed }) => [s.step, pressed && s.stepPressed]}>
      <Icon name={icon} size={L.icon.standard} color={t.color.ink} />
    </Pressable>
  );
}

export function Fields({ children }: { children: ReactNode }) {
  const stacked = useStackedFields();
  return <View style={[s.fields, stacked && s.fieldsStacked]}>{children}</View>;
}

/* ---------------- switch row (native UISwitch) ---------------- */

/** `waiting` says why the switch does nothing for now. Disabling the native switch would also dim it. */
export function ToggleRow({ label, detail, value, onValueChange, testID, waiting }: {
  waiting?: boolean;
  label: string; detail?: string; value: boolean; onValueChange: (value: boolean) => void; testID?: string;
}) {
  return (
    <View testID={testID} style={s.toggleRow}>
      <View style={s.choiceText}>
        <Txt role="bodyStrong">{label}</Txt>
        {detail ? <Txt role="meta" tone="secondary">{detail}</Txt> : null}
      </View>
      <Switch accessibilityLabel={label} accessibilityRole="switch" accessibilityState={{ checked: value, disabled: !!waiting }}
        hitSlop={{ top: SWITCH_SLOP, bottom: SWITCH_SLOP }} accessibilityHint={waiting ? 'Not available until the last change is saved.' : undefined}
        value={value} onValueChange={waiting ? undefined : onValueChange} trackColor={{ true: t.color.action, false: t.color.line }} />
    </View>
  );
}

/* ---------------- OB-10 AccountRow ---------------- */

export function AccountRow({ label, value, detail, onPress, danger, testID, last, disabled }: {
  disabled?: boolean;
  label: string; value?: string | null; detail?: string | null; onPress?: () => void; danger?: boolean; testID?: string; last?: boolean;
}) {
  const { large } = useTextScale();
  const { theme } = useUiCustomization();
  const row = theme && { borderBottomColor: theme.line, paddingVertical: t.space.s12 * theme.spacing };
  // Always label, detail, value: a pressable row is read as one line, in this order.
  const texts = (
    <>
      <View style={!large && s.rowText}>
        <Txt role="bodyStrong" tone={danger ? 'error' : 'ink'}>{label}</Txt>
        {detail ? <Txt role="meta" tone="secondary">{detail}</Txt> : null}
      </View>
      {value ? <Txt role="meta" tone="secondary" style={!large && s.rowValue}>{value}</Txt> : null}
    </>
  );
  const body = (
    <>
      {large ? <View style={s.rowText}>{texts}</View> : texts}
      {onPress ? <Icon name="chevron-right" size={L.icon.inline} color={t.color.secondary} /> : null}
    </>
  );
  if (!onPress) return <View testID={testID} style={[s.arow, row, last && s.arowLast]}>{body}</View>;
  return (
    <Pressable testID={testID} accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => [s.arow, row, last && s.arowLast, pressed && (theme ? { backgroundColor: theme.selection } : s.pressed)]}>
      {body}
    </Pressable>
  );
}

export function RowGroup({ heading, children }: { heading?: string; children: ReactNode }) {
  return (
    <Section tight>
      {heading ? <Txt role="meta" tone="secondary">{heading}</Txt> : null}
      <View>{children}</View>
    </Section>
  );
}

/* ---------------- OB-06 evidence source block ---------------- */

export function SourceNote({ text, onSources }: { text: string; onSources: () => void }) {
  return (
    <View testID="a-source" style={s.source}>
      <Txt role="meta" tone="secondary">{text}</Txt>
      <PlainAction label="See sources" captureId="a-sources" onPress={onSources} />
    </View>
  );
}

export function Panel({ children, testID, style }: { children: ReactNode; testID?: string; style?: StyleProp<ViewStyle> }) {
  return <View testID={testID} style={[s.panel, style]}>{children}</View>;
}

/* ---------------- system sheet ---------------- */

export function Sheet({ visible, title, onClose, children, actions, closeTestID, testID, large }: {
  visible: boolean; title: string; onClose: () => void; children: ReactNode; actions?: ReactNode;
  closeTestID?: string; testID?: string; large?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const reduced = useReduceMotion();
  const focus = useSheetFocus(visible);
  const titleCap = useHeadingCap(title, 'sectionTitle', L.sheet.closeTarget + t.space.s12);
  return (
    <Modal visible={visible} animationType={reduced ? 'none' : 'slide'} presentationStyle={large ? 'pageSheet' : 'formSheet'}
      onShow={focus.onShow} onDismiss={focus.onDismiss} onRequestClose={onClose}>
      <ScrollView testID={testID} style={s.sheet} contentContainerStyle={[s.sheetContent, { paddingBottom: insets.bottom + L.sheet.paddingBottom }]}
        accessibilityViewIsModal onAccessibilityEscape={onClose} keyboardShouldPersistTaps="handled">
        <View style={s.handle} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
        <View style={s.sheetHead}>
          <Txt ref={focus.title} maxFontSizeMultiplier={titleCap} role="sectionTitle" accessibilityRole="header" style={s.sheetTitle}>{title}</Txt>
          <Pressable testID={closeTestID} accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={s.close}>
            <Icon name="x" size={L.icon.standard} color={t.color.ink} />
          </Pressable>
        </View>
        <View style={s.sheetSection}>{children}</View>
        {actions ? <View style={s.sheetActions}>{actions}</View> : null}
      </ScrollView>
    </Modal>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.row, style]}>{children}</View>;
}

export function Stack({ children, gap, style }: { children: ReactNode; gap?: keyof typeof t.space; style?: StyleProp<ViewStyle> }) {
  return <View style={[gap ? { gap: t.space[gap] } : null, style]}>{children}</View>;
}

/* ---------------- settings-training v2 ST-04 StatusLine and group footnote ---------------- */

/** Non-actionable unavailable-feature row: leading info glyph, secondary text, no chevron, no button trait. */
export function StatusLine({ text, testID, last }: { text: string; testID?: string; last?: boolean }) {
  return (
    <View testID={testID} accessible accessibilityRole="text" accessibilityLabel={text} style={[s.statusLine, last && s.statusLineLast]}>
      <View style={s.statusIcon}><Icon name="info" size={L.icon.notice} color={t.color.secondary} /></View>
      <Txt role="body" tone="secondary" style={s.statusText}>{text}</Txt>
    </View>
  );
}

export function Footnote({ text, testID }: { text: string; testID?: string }) {
  return <Txt role="meta" tone="secondary" testID={testID} style={s.footnote}>{text}</Txt>;
}

/** Beside text that explains the wait, leave out `label`; on its own, the spinner has to say what it waits for. */
export function Spinner({ label }: { label?: string }) {
  const icon = <Icon name="loader-circle" size={L.icon.standard} color={t.color.secondary} />;
  if (!label) return icon;
  return <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityState={{ busy: true }}>{icon}</View>;
}

/** Space after a page's content: a gap and one button. */
const SCROLL_PAD = L.frame.scrollBottomGap + L.button.minHeight + L.footer.paddingTop + L.footer.paddingBottom;

const SWITCH_SLOP = Math.ceil((L.frame.minimumTarget - L.switch.height) / 2);
const s = StyleSheet.create({
  shrink: { flexShrink: 1 },
  fill: { flex: 1, backgroundColor: t.color.canvas },
  page: { flexGrow: 1 },
  navSpacer: { minHeight: L.frame.navHeight },
  scrollPad: { height: SCROLL_PAD },
  floating: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  footer: {
    backgroundColor: t.color.canvas,
    paddingTop: L.footer.paddingTop, paddingHorizontal: L.frame.gutter,
  },
  footerStack: { gap: L.footer.gap },
  nav: {
    minHeight: L.frame.navHeight, paddingHorizontal: L.frame.gutter, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', gap: t.space.s12, flexWrap: 'wrap',
  },
  navCollapsed: { gap: t.space.s16, flexWrap: 'nowrap' },
  back: {
    flexDirection: 'row', alignItems: 'center', gap: t.space.s4, minHeight: L.frame.minimumTarget,
    paddingRight: L.plainAction.paddingX, marginLeft: -t.space.s4, borderRadius: t.radius.small,
  },
  backCollapsed: { minWidth: L.frame.minimumTarget, justifyContent: 'center', paddingRight: t.space.s0, marginLeft: -(L.frame.minimumTarget - L.icon.standard) / 2 },
  pressed: { backgroundColor: t.color.selection },
  gutter: { paddingHorizontal: L.frame.gutter },
  title: { marginTop: L.header.titleGap },
  subtitle: { marginTop: L.header.subtitleGap },
  stepMeta: { marginTop: L.header.titleGap, marginBottom: -L.header.titleGap + t.space.s4 },
  section: { marginTop: t.space.s32, gap: t.space.s12 },
  sectionTight: { marginTop: t.space.s24, gap: t.space.s8 },
  art: { alignSelf: 'center' },
  outline: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: L.button.iconGap,
    minHeight: L.button.minHeight, paddingVertical: L.button.paddingY, paddingHorizontal: L.button.paddingX,
    borderRadius: t.radius.button, borderCurve: 'continuous', backgroundColor: t.color.surface,
    borderWidth: t.stroke.control, borderColor: t.color.controlBorder, alignSelf: 'stretch',
  },
  outlineDisabled: { backgroundColor: t.color.disabledSurface, borderColor: t.color.line },
  wrappedLabel: { textAlign: 'center', flexShrink: 1 },
  answer: {
    minHeight: L.textAnswer.minHeight, borderRadius: t.radius.button, borderCurve: 'continuous',
    borderWidth: t.stroke.control, borderColor: t.color.controlBorder, backgroundColor: t.color.surface,
    paddingVertical: L.composer.paddingY, paddingLeft: L.composer.paddingX, paddingRight: t.space.s8,
    flexDirection: 'row', alignItems: 'center', gap: t.space.s8,
  },
  answerLabelled: { marginTop: t.space.s8 },
  answerNoMic: { paddingRight: L.composer.paddingX },
  answerFocused: {
    borderWidth: t.stroke.focus, borderColor: t.color.ink,
    paddingVertical: L.composer.paddingY - t.stroke.control, paddingLeft: L.composer.paddingX - t.stroke.control,
  },
  answerError: {
    borderWidth: t.stroke.focus, borderColor: t.color.error,
    paddingVertical: L.composer.paddingY - t.stroke.control, paddingLeft: L.composer.paddingX - t.stroke.control,
  },
  answerInput: { flex: 1, minWidth: L.frame.minimumTarget, minHeight: L.frame.minimumTarget, color: t.color.ink, paddingVertical: t.space.s0 },
  mic: {
    width: L.textAnswer.micTarget, height: L.textAnswer.micTarget, borderRadius: t.radius.capsule,
    backgroundColor: t.color.selection, alignItems: 'center', justifyContent: 'center',
  },
  micPressed: { backgroundColor: t.color.line },
  choices: { gap: L.choice.gap },
  choice: {
    minHeight: L.choice.minHeight, borderRadius: t.radius.message, borderCurve: 'continuous',
    borderWidth: t.stroke.control, borderColor: t.color.controlBorder, backgroundColor: t.color.surface,
    paddingVertical: L.choice.paddingY, paddingHorizontal: L.choice.paddingX,
    flexDirection: 'row', alignItems: 'center', gap: t.space.s12,
  },
  choiceSelected: {
    borderWidth: t.stroke.selection, borderColor: t.color.ink, backgroundColor: t.color.selection,
    paddingVertical: L.choice.paddingY - t.stroke.control, paddingHorizontal: L.choice.paddingX - t.stroke.control,
  },
  choiceText: { flex: 1, gap: t.space.s2 },
  indicator: {
    width: L.choice.indicator, height: L.choice.indicator, borderRadius: t.radius.capsule,
    borderWidth: t.stroke.focus, borderColor: t.color.controlBorder, alignItems: 'center', justifyContent: 'center',
  },
  indicatorSelected: { borderColor: t.color.ink, backgroundColor: t.color.ink },
  indicatorPending: { borderColor: t.color.transparent },
  chipSet: { flexDirection: 'row', flexWrap: 'wrap', gap: L.chipChoice.gap },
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
  segmented: {
    minHeight: L.segmented.height, borderRadius: t.radius.capsule, backgroundColor: t.color.selection,
    padding: L.segmented.padding, flexDirection: 'row', alignSelf: 'flex-start',
  },
  segment: { minWidth: L.segmented.segmentMinWidth, borderRadius: t.radius.capsule, alignItems: 'center', justifyContent: 'center', paddingHorizontal: t.space.s16 },
  segmentedFill: { alignSelf: 'stretch' },
  segmentFill: { flex: 1, minWidth: t.space.s0, paddingHorizontal: t.space.s0 },
  segmentFillScaled: { flexGrow: 1 },
  segmentedScaled: { flexWrap: 'wrap', flexShrink: 1 },
  segmentScaled: { minHeight: L.frame.minimumTarget, flexShrink: 1 },
  segmentSelected: { backgroundColor: t.color.surface, borderWidth: t.stroke.selection, borderColor: t.color.ink },
  fields: { flexDirection: 'row', gap: L.field.pairGap },
  fieldsStacked: { flexDirection: 'column' },
  field: {
    minHeight: L.field.minHeight, borderWidth: t.stroke.control, borderColor: t.color.controlBorder,
    borderRadius: t.radius.field, borderCurve: 'continuous', padding: L.field.padding,
    backgroundColor: t.color.surface, gap: L.field.labelGap,
  },
  fieldFill: { flex: 1, minWidth: 0 },
  fieldFull: { alignSelf: 'stretch' },
  fieldFocused: { borderWidth: t.stroke.focus, borderColor: t.color.ink, padding: t.space.s12 },
  fieldError: { borderWidth: t.stroke.focus, borderColor: t.color.error, padding: t.space.s12 },
  fieldRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: L.field.innerGap },
  fieldValue: { flex: 1, minWidth: L.field.valueMinWidth, minHeight: L.frame.minimumTarget, justifyContent: 'center' },
  fieldValueText: { textAlign: 'center' },
  step: {
    width: L.field.controlTarget, height: L.field.controlTarget, borderRadius: t.radius.capsule,
    backgroundColor: t.color.selection, alignItems: 'center', justifyContent: 'center',
  },
  stepPressed: { backgroundColor: t.color.line },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: t.space.s12, minHeight: L.choice.minHeight },
  arow: {
    flexDirection: 'row', alignItems: 'center', gap: t.space.s12, minHeight: L.choice.minHeight,
    paddingVertical: t.space.s8, borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line,
  },
  arowLast: { borderBottomWidth: 0 },
  // A long value wraps instead of pushing the label and the arrow out of the row.
  rowText: { flex: 1, minWidth: 2 * L.frame.minimumTarget, gap: t.space.s2 },
  rowValue: { textAlign: 'right', flexShrink: 1 },
  source: {
    marginTop: L.outcome.sourceGap, paddingTop: t.space.s16, borderTopWidth: t.stroke.divider,
    borderTopColor: t.color.line, gap: t.space.s4,
  },
  panel: {
    backgroundColor: t.color.atmosphere, borderRadius: t.radius.selectedPlan, borderCurve: 'continuous',
    paddingTop: L.planPanel.paddingTop, paddingHorizontal: L.planPanel.paddingX, paddingBottom: L.planPanel.paddingBottom,
    gap: t.space.s8,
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
  row: { flexDirection: 'row', alignItems: 'center' },
  statusLine: {
    flexDirection: 'row', alignItems: 'flex-start', gap: L.statusLine.iconGap, minHeight: L.statusLine.minHeight,
    paddingVertical: t.space.s12, paddingHorizontal: t.space.s0,
    borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line,
  },
  statusLineLast: { borderBottomWidth: 0 },
  statusIcon: { marginTop: t.space.s2, flexShrink: 0 },
  statusText: { flex: 1, minWidth: 0 },
  footnote: { marginTop: L.settings.footnoteGap },
});
