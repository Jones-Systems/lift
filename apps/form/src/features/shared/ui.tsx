// form-onboarding v1 components OB-01…OB-12 on Open Mat primitives. Values come from tokens only.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, TextInput, View, useWindowDimensions,
  type KeyboardTypeOptions, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type StyleProp, type TextInputProps,
  type TextStyle, type ViewStyle,
} from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { OpenMatArt } from '../../variants/a/art';
import { MetaLine, Notice, PlainAction, PrimaryAction, Txt } from '../../variants/a/primitives';
import { typeStyles, useEssentialOutline, useInputType, useTextScale, useTypeStyle } from '../../variants/a/theme';
import { Icon, type IconName } from './icons';
import { BusyIndicator, FieldError } from './inline';
import { motionDuration, motionEasing, motionScale, springConfig, timingConfig } from './motion';
import { PressFeedback } from './motionPrimitives';
import { useReduceMotion } from './motionProvider';
import { actionText, controlState, L, light, t, variantTheme } from './tokens';
import { LightBackdrop, surfaceStyle } from './light';

export { MetaLine, Notice, PlainAction, PrimaryAction, Txt };
export { FoundationProvider, ShellStack } from './foundation';
export { PaperFigure, PoseFigure, figureMovementFor, type FigureMovement, type FigureState } from './illustration';
export { FieldError, InlineStatus, StatusBadge, BusyIndicator, useInlineTask } from './inline';
export { TabTransition } from './motionTransitions';
export { PressFeedback, AnimatedNumber } from './motionPrimitives';
export { Highlight, Shake } from './motionFeedback';
export { ContinuitySource, ContinuityTarget, useContinuity } from './motionContinuity';
export { useToast, type ToastApi, type ToastOptions } from './toast';

export function selectionHaptic() {
  if (Platform.OS === 'ios') void Haptics.selectionAsync().catch(() => undefined);
}

/* ---------------- screen scaffold: nav, scrolling page, bottom accessory ---------------- */

/** `nav` undefined reserves the nav row; null means the screen draws its own nav inside its content. */
/**
 * The share of the page a pinned footer may cover. At the accessibility text sizes on a 4-inch phone a footer with a
 * reason line, the pill and a second action can reach two thirds of the screen and hide every answer above it; past
 * this share it scrolls with the content instead, after the last answer, so nothing is ever unreachable behind it.
 */
const FOOTER_MAX_SHARE = 0.5;
/**
 * The room a page keeps after its last answer for the pinned footer that covers it: one button and the footer's own
 * padding. A footer measured taller (the home-indicator inset, a label wrapped at accessibility sizes, a second
 * action) takes its measured height instead, so the last answer always scrolls clear of it and never shrinks below this.
 */
const FOOTER_RESERVE = L.frame.scrollBottomGap + L.button.minHeight + L.footer.paddingTop + L.footer.paddingBottom;

export function Screen({ nav, children, footer, testID, sticky, footerInset = 'safe-area', onScroll, scrollToTopKey, topInsetColor }: {
  nav?: ReactNode; children: ReactNode; footer?: ReactNode; testID?: string;
  /** Rendered as the child right after `nav` and pinned while the page scrolls. Omitted → no extra child. */
  sticky?: ReactNode;
  /** 'safe-area' (default) pads the footer by the bottom inset; 'none' when a TabBar below already owns it. */
  footerInset?: 'safe-area' | 'none';
  topInsetColor?: string;
  /** Reports the vertical scroll offset. Wired (with a 64 ms event throttle) only when provided. */
  onScroll?: (offsetY: number) => void;
  /** When this value changes (not on first render) the page scrolls back to the top; animated unless Reduce Motion is on. */
  scrollToTopKey?: string | number;
}) {
  const insets = useSafeAreaInsets();
  const scroller = useRef<ScrollView>(null);
  const hasSticky = !!sticky;
  const [pageHeight, setPageHeight] = useState(0);
  const [footerHeight, setFooterHeight] = useState(0);
  // The footer keeps its measured height in either place, so the choice settles and never flips back and forth.
  const footerInline = !!footer && pageHeight > 0 && footerHeight > pageHeight * FOOTER_MAX_SHARE;
  const reserve = footer ? Math.max(FOOTER_RESERVE, footerHeight + L.frame.scrollBottomGap) : FOOTER_RESERVE;
  const footerNode = footer ? (
    <View onLayout={(event) => setFooterHeight(event.nativeEvent.layout.height)}
      style={[footerInline ? s.footerInline : s.footer, { paddingBottom: (footerInset === 'none' ? 0 : insets.bottom) + L.footer.paddingBottom }]}>
      {footer}
    </View>
  ) : null;
  // React.Children.toArray drops a null (or boolean) nav, which moves the sticky child up to index 0.
  const stickyIndex = nav === null || typeof nav === 'boolean' ? 0 : 1;
  return (
    <KeyboardAvoidingView testID={testID} style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      onLayout={(event) => setPageHeight(event.nativeEvent.layout.height)}>
      {variantTheme ? <LightBackdrop /> : null}
      <ScrollView ref={scroller} style={variantTheme ? s.scroll : s.fill} contentContainerStyle={[s.page, { paddingTop: insets.top + L.frame.navGap }]}
        keyboardShouldPersistTaps="handled" contentInsetAdjustmentBehavior="never"
        {...(hasSticky ? { stickyHeaderIndices: [stickyIndex] } : null)}
        {...(onScroll ? {
          onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => onScroll(event.nativeEvent.contentOffset.y),
          scrollEventThrottle: 64,
        } : null)}>
        {nav === undefined ? <View style={s.navSpacer} /> : nav}
        {hasSticky ? sticky : null}
        {children}
        {footerInline ? footerNode : <View style={reserve > FOOTER_RESERVE ? [s.scrollPad, { height: reserve }] : s.scrollPad} />}
      </ScrollView>
      {scrollToTopKey === undefined ? null : <ScrollToTopOnChange scroller={scroller} changeKey={scrollToTopKey} />}
      {topInsetColor ? <View pointerEvents="none" style={[s.topInset, { height: insets.top, backgroundColor: topInsetColor }]} /> : null}
      {footerInline ? null : footerNode}
    </KeyboardAvoidingView>
  );
}

/** Mounted only when `scrollToTopKey` is given, so screens that omit it add no hook or Reduce Motion subscription. */
function ScrollToTopOnChange({ scroller, changeKey }: { scroller: { current: ScrollView | null }; changeKey: string | number }) {
  const reduceMotion = useReduceMotion();
  const seen = useRef(changeKey);
  useEffect(() => {
    if (seen.current === changeKey) return;
    seen.current = changeKey;
    scroller.current?.scrollTo({ y: 0, animated: !reduceMotion });
  }, [changeKey, reduceMotion, scroller]);
  return null;
}

/**
 * The accessible name of a Back control. The visible `back` is either the destination's title ("Today",
 * "Settings", "Sign in") or the generic word "Back" when the destination has no useful name (onboarding
 * steps, AuthFlow's v3 variants). VoiceOver adds ", button" itself.
 */
export function backAccessibilityLabel(back: string): string {
  const label = back.trim();
  if (/^back$/i.test(label)) return 'Back';
  if (/^back to\s/i.test(label)) return label;
  return `Back to ${label}`;
}

/**
 * OB-05 BackNav: chevron + previous title; with a trailing action, large text collapses Back to a 44 pt chevron.
 * The contract for callers (the accessible name comes from `backAccessibilityLabel`):
 *  1. Pass the destination's title when there is one. Its accessible name becomes "Back to {title}" and contains
 *     the visible text (WCAG 2.5.3, Label in Name).
 *  2. Pass "Back" when there is no meaningful destination. It reads "Back".
 *  3. Never pass a sentence. "Back to …" is tolerated, but it is not the house style.
 */
export function Nav({ back, onBack, trailing, leading }: { back?: string; onBack?: () => void; trailing?: ReactNode; leading?: ReactNode }) {
  const { large } = useTextScale();
  const collapse = large && !!trailing;
  return (
    <View style={[s.nav, collapse && s.navCollapsed]}>
      {back ? (
        <Pressable testID="a-back" accessibilityRole="button" accessibilityLabel={backAccessibilityLabel(back)} onPress={onBack}
          style={({ pressed }) => [s.back, collapse && s.backCollapsed, pressed && s.pressed]}>
          <Icon name="chevron-left" size={L.icon.standard} color={actionText} />
          {collapse ? null : <Txt role="body" tone="action">{back}</Txt>}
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

export function Title({ text, display, testID }: { text: string; display?: boolean; testID?: string }) {
  return <Txt role={display ? 'display' : 'pageTitle'} accessibilityRole="header" testID={testID ?? 'a-question'} style={s.title}>{text}</Txt>;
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
  return <View style={[s.gutter, tight ? s.sectionTight : s.section, style]}>{children}</View>;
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

/**
 * Secondary full-width action. Press scales it slightly (an opacity dip under Reduce Motion) and fills it with the
 * selection tint; loading swaps the icon for a spinner (still under Reduce Motion) and blocks presses; keyboard focus
 * draws the focus ring outside the border.
 */
export function OutlineAction({ label, onPress, disabled, loading, testID, icon }: {
  label: string; onPress?: () => void; disabled?: boolean; loading?: boolean; testID?: string; icon?: IconName;
}) {
  const outline = useEssentialOutline();
  const [down, setDown] = useState(false);
  const [focused, setFocused] = useState(false);
  const inactive = !!disabled || !!loading;
  const ink = disabled ? t.color.secondary : t.color.ink;
  return (
    <PressFeedback kind="button" testID={testID} accessibilityRole="button" accessibilityState={{ disabled: inactive, busy: !!loading }}
      disabled={inactive} onPress={onPress} onPressIn={() => setDown(true)} onPressOut={() => setDown(false)}
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      style={[s.outline, outline, disabled && s.outlineDisabled, down && !inactive && s.pressed]}>
      {loading ? <BusyIndicator decorative size={L.icon.standard} color={ink} />
        : icon ? <Icon name={icon} size={L.icon.standard} color={ink} /> : null}
      <Txt role="button" tone={disabled ? 'secondary' : 'ink'}>{label}</Txt>
      {focused ? <View pointerEvents="none" style={s.focusRing} /> : null}
    </PressFeedback>
  );
}

/* ---------------- OB-02 TextAnswer ---------------- */

export type TextAnswerProps = {
  label?: string;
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
  const [focused, setFocused] = useState(false);
  const outline = useEssentialOutline();
  const valueType = useInputType('body');
  const { label, value, onChangeText, placeholder, onMic, error, errorMessage, testID, micTestID = 'a-mic' } = props;
  const invalid = !!error || !!errorMessage;
  return (
    <View>
      {label ? <Txt role="meta" tone="secondary">{label}</Txt> : null}
      <View testID={testID} style={[s.answer, outline, !onMic && s.answerNoMic, focused && s.answerFocused, invalid && s.answerError, label ? s.answerLabelled : null]}>
        <TextInput
          testID={testID ? `${testID}-input` : undefined}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={t.color.secondary}
          accessibilityLabel={label ?? placeholder}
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
          selectionColor={actionText}
          {...valueType.scaling}
          style={[valueType.style, s.answerInput]}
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

export function ChoiceRow({ title, detail, selected, onPress, multi, testID, disabled, state, silent }: {
  title: string; detail?: string | null; selected: boolean; onPress: () => void; multi?: boolean; testID?: string;
  disabled?: boolean; state?: 'pending' | 'unknown';
  /** A tap that will be refused (for example a fourth goal): no selection haptic. */
  silent?: boolean;
}) {
  const outline = useEssentialOutline();
  const [down, setDown] = useState(false);
  const pending = state === 'pending';
  const inactive = !!disabled || pending;
  return (
    <PressFeedback kind="row" testID={testID} accessibilityRole={multi ? 'checkbox' : 'radio'}
      accessibilityState={{ checked: selected, disabled: inactive, busy: pending }} disabled={inactive}
      onPress={() => { if (inactive) return; if (!silent) selectionHaptic(); onPress(); }}
      onPressIn={() => setDown(true)} onPressOut={() => setDown(false)}
      style={[s.choice, outline, selected && s.choiceSelected, disabled && !selected && s.choiceDisabled, down && !selected && s.pressed]}>
      <View style={s.choiceText}>
        <Txt role="bodyStrong" tone={disabled ? 'secondary' : 'ink'}>{title}</Txt>
        {detail ? <Txt role="meta" tone="secondary">{detail}</Txt> : null}
        {state === 'unknown' ? <Txt role="caption" tone="warning">Not confirmed</Txt> : null}
      </View>
      <View style={[s.indicator, selected && s.indicatorSelected, pending && s.indicatorPending]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {pending ? <BusyIndicator decorative size={L.icon.standard} color={t.color.ink} />
          : selected ? <Icon name="check" size={L.icon.inline} color={t.color.surface} /> : null}
      </View>
    </PressFeedback>
  );
}

export function Choices({ children, multi }: { children: ReactNode; multi?: boolean }) {
  return <View accessibilityRole={multi ? undefined : 'radiogroup'} style={s.choices}>{children}</View>;
}

/* ---------------- OB-04 ChipChoice ---------------- */

/** Multi-select chip: check glyph plus ink edge when selected (never colour alone); `disabled` keeps it readable but inert. */
export function ChipChoice({ label, selected, onPress, testID, disabled }: {
  label: string; selected: boolean; onPress: () => void; testID?: string; disabled?: boolean;
}) {
  const outline = useEssentialOutline();
  const [down, setDown] = useState(false);
  return (
    <PressFeedback kind="button" testID={testID} accessibilityRole="checkbox" accessibilityState={{ checked: selected, disabled: !!disabled }}
      disabled={disabled} onPress={() => { if (disabled) return; selectionHaptic(); onPress(); }}
      onPressIn={() => setDown(true)} onPressOut={() => setDown(false)}
      style={[s.chip, outline, selected && s.chipSelected, disabled && s.chipDisabled, down && !disabled && s.pressed]}>
      {selected ? <Icon name="check" size={L.icon.inline} color={disabled ? t.color.secondary : t.color.ink} /> : null}
      <Txt role="bodyStrong" tone={disabled ? 'secondary' : 'ink'} style={s.chipLabel}>{label}</Txt>
    </PressFeedback>
  );
}

export function ChipSet({ children }: { children: ReactNode }) {
  return <View style={s.chipSet}>{children}</View>;
}

/* ---------------- segmented control ---------------- */

export type SegmentedItem<T extends string> = {
  value: T;
  label: string;
  /** This segment alone is unavailable. It stays in place, readable, and announced as dimmed. */
  disabled?: boolean;
  /** Spoken name when the visible label needs more context. Defaults to the label. */
  accessibilityLabel?: string;
};

type SegmentRect = { x: number; y: number; width: number; height: number };

const sameRect = (a: SegmentRect | undefined, b: SegmentRect) =>
  !!a && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

/** Thumb tone: a raised fill that reads above the track in both appearances (dark tracks lift to `surfaceRaised`). */
const thumbFill = variantTheme?.appearance === 'dark' ? variantTheme.color.surfaceRaised : t.color.surface;
const pressWash = controlState.pressWash;

/**
 * Segmented control. A raised thumb marks the selected segment and slides to a new one on the `snappy` spring; under
 * Reduce Motion it moves at once. Segments wrap onto further rows when they do not fit and stack one per row at large
 * text, so labels never truncate. Pressing an unselected segment previews the thumb with a surface wash; pressing the
 * selected one presses the thumb in. `disabled` (or an item's own `disabled`) keeps the control visible and readable
 * but inert, with `disabledReason` read as each unavailable segment's hint. `selected` null leaves every segment
 * unselected (a value that is none of the segments, such as an exact time). `onSelect` runs on every press, as before;
 * the selection haptic fires only when the value changes.
 */
export function Segmented<T extends string>({ items, selected, onSelect, testID, disabled, disabledReason, accessibilityLabel, onWrap }: {
  items: readonly SegmentedItem<T>[]; selected: T | null; onSelect: (value: T) => void; testID?: string;
  disabled?: boolean; disabledReason?: string; accessibilityLabel?: string;
  /** Told, once every segment has been laid out, whether they share one line or have wrapped onto several. */
  onWrap?: (wrapped: boolean) => void;
}) {
  const reduce = useReduceMotion();
  const { large } = useTextScale();
  const outline = useEssentialOutline();
  const [rects, setRects] = useState<Readonly<Record<string, SegmentRect>>>({});
  const [placed, setPlaced] = useState(false);
  const squeeze = useSharedValue(1);
  const target = selected === null ? undefined : rects[selected];
  const rows = new Set(items.flatMap((item) => {
    const rect = rects[item.value];
    return rect ? [rect.y] : [];
  }));
  const wrapped = rows.size > 1;
  const block = large || wrapped;
  const measured = items.every((item) => rects[item.value] !== undefined);

  // The first placement jumps into position; later changes animate from wherever the thumb is.
  useEffect(() => { if (target && !placed) setPlaced(true); }, [target, placed]);
  useEffect(() => { if (measured) onWrap?.(wrapped); }, [measured, wrapped, onWrap]);

  const spring = springConfig('snappy', reduce);
  const fadeMs = reduce ? motionDuration.reduced : motionDuration.quick;
  const tx = target?.x ?? 0;
  const ty = target?.y ?? 0;
  const tw = target?.width ?? 0;
  const th = target?.height ?? 0;
  const shown = target ? 1 : 0;
  const thumbMotion = useAnimatedStyle(() => ({
    opacity: placed ? withTiming(shown, { duration: fadeMs }) : shown,
    width: placed ? withSpring(tw, spring) : tw,
    height: placed ? withSpring(th, spring) : th,
    transform: [
      { translateX: placed ? withSpring(tx, spring) : tx },
      { translateY: placed ? withSpring(ty, spring) : ty },
      { scale: squeeze.value },
    ],
  }));

  const measure = (value: T, { nativeEvent: { layout } }: LayoutChangeEvent) => {
    const rect = { x: layout.x, y: layout.y, width: layout.width, height: layout.height };
    setRects((prev) => (sameRect(prev[value], rect) ? prev : { ...prev, [value]: rect }));
  };
  const press = (value: T) => {
    if (value !== selected) selectionHaptic();
    onSelect(value);
  };
  const pressThumb = (down: boolean) => {
    squeeze.value = down
      ? withTiming(reduce ? 1 : motionScale.button, timingConfig(motionDuration.press, reduce))
      : withSpring(1, springConfig('instant', reduce));
  };

  return (
    <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel}
      accessibilityState={disabled ? { disabled: true } : undefined}
      style={[s.segmented, block && s.segmentedBlock, large && s.segmentedStacked, disabled && s.segmentedDisabled]}>
      <Reanimated.View testID={testID ? `${testID}-thumb` : undefined} pointerEvents="none"
        accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        style={[s.thumb, block && s.segmentShapeBlock, disabled ? s.thumbDisabled : [s.thumbRaised, outline], thumbMotion]} />
      {items.map((item) => (
        <Segment key={item.value} item={item} on={item.value === selected} inactive={!!disabled || !!item.disabled} block={block}
          reduce={reduce} testID={testID ? `${testID}-${item.value}` : undefined} hint={disabledReason}
          onLayout={(event) => measure(item.value, event)} onPress={() => press(item.value)} onPressThumb={pressThumb} />
      ))}
    </View>
  );
}

function Segment<T extends string>({ item, on, inactive, block, reduce, testID, hint, onLayout, onPress, onPressThumb }: {
  item: SegmentedItem<T>; on: boolean; inactive: boolean; block: boolean; reduce: boolean; testID?: string; hint?: string;
  onLayout: (event: LayoutChangeEvent) => void; onPress: () => void; onPressThumb: (down: boolean) => void;
}) {
  const wash = useSharedValue(0);
  const washStyle = useAnimatedStyle(() => ({ opacity: wash.value * pressWash }));
  return (
    <Pressable testID={testID} accessibilityRole="radio" accessibilityLabel={item.accessibilityLabel}
      accessibilityState={{ checked: on, disabled: inactive }} accessibilityHint={inactive ? hint : undefined}
      disabled={inactive} onLayout={onLayout} onPress={inactive ? undefined : onPress}
      onPressIn={() => { if (on) onPressThumb(true); else wash.value = 1; }}
      onPressOut={() => {
        if (on) onPressThumb(false);
        wash.value = withTiming(0, timingConfig(motionDuration.press, reduce, motionEasing.out, true));
      }}
      style={[s.segment, block && s.segmentShapeBlock]}>
      {on ? null : <Reanimated.View pointerEvents="none" style={[s.segmentWash, block && s.segmentShapeBlock, washStyle]} />}
      <Txt role="bodyStrong" tone={inactive ? 'secondary' : 'ink'} style={s.segmentLabel}>{item.label}</Txt>
    </Pressable>
  );
}

/* ---------------- OB-11 NumericStepper ---------------- */

export function StepperField({ label, value, onStep, testID, focused, error, errorMessage, full }: {
  label: string; value: string; onStep: (delta: -1 | 1) => void; testID?: string; focused?: boolean; error?: boolean;
  /** Inline message under the field. Also applies the error styling. */
  errorMessage?: string | null; full?: boolean;
}) {
  const outline = useEssentialOutline();
  const { large } = useTextScale();
  const withMessage = !!errorMessage;
  // With a message the field sits in a wrapper that takes over the row sizing, so the message stays outside the box.
  const sizing = [!large && !full && s.fieldFill, full && s.fieldFull];
  const field = (
    <View testID={testID} accessibilityLabel={`${label}, ${value}`} accessibilityHint={errorMessage || undefined}
      style={[s.field, outline, ...(withMessage ? [] : sizing), focused && s.fieldFocused, (error || withMessage) && s.fieldError]}>
      <Txt role="meta" tone="secondary">{label}</Txt>
      <View style={s.fieldRow}>
        <StepButton icon="minus" label={`Decrease ${label}`} onPress={() => onStep(-1)} />
        <FitValue value={value} boxStyle={s.fieldValue} />
        <StepButton icon="plus" label={`Increase ${label}`} onPress={() => onStep(1)} />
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

/** The smallest a field figure shrinks to before it truncates, as a share of its type size. */
const FIT_VALUE_MIN_SCALE = 0.5;

/**
 * A field's figure ("12", "22.5") on one line that shrinks rather than truncates. iOS shrinks it to its box
 * (`adjustsFontSizeToFit`); the web has no such prop and would cut "22.5" to "2…" in a paired field on a 390 pt phone,
 * so there a hidden twin reads the figure's natural width and the shown figure is drawn at the size that fits. Only
 * the type size changes: the row keeps its height. The box stretches across its parent.
 */
export function FitValue({ value, style, boxStyle, testID, accessibilityLabel }: {
  value: string; style?: StyleProp<TextStyle>; boxStyle?: StyleProp<ViewStyle>; testID?: string; accessibilityLabel?: string;
}) {
  const web = Platform.OS === 'web';
  const { style: type } = useTypeStyle('value');
  const [box, setBox] = useState(0);
  const [natural, setNatural] = useState(0);
  // Layout widths come back rounded while the glyphs are not ("12" is 40.45 px in a 40 px box), and a fraction of a
  // pixel over is enough for an ellipsis, so the figure is fitted to the box less a small slack.
  const room = box - t.space.s2;
  const scale = web && box > 0 && natural > room ? Math.max(FIT_VALUE_MIN_SCALE, room / natural) : 1;
  const fitted = scale < 1 ? { fontSize: (type.fontSize ?? 0) * scale } : null;
  return (
    <View style={[s.fitBox, boxStyle]} onLayout={web ? (event) => setBox(event.nativeEvent.layout.width) : undefined}>
      <Txt role="value" testID={testID} accessibilityLabel={accessibilityLabel} numberOfLines={1} adjustsFontSizeToFit
        minimumFontScale={FIT_VALUE_MIN_SCALE} style={[s.fitText, style, fitted]}>{value}</Txt>
      {web ? (
        <Txt role="value" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden
          style={[style, s.fitMeasure]} onLayout={(event) => setNatural(event.nativeEvent.layout.width)}>{value}</Txt>
      ) : null}
    </View>
  );
}

function StepButton({ icon, label, onPress }: { icon: 'minus' | 'plus'; label: string; onPress: () => void }) {
  const [down, setDown] = useState(false);
  return (
    <PressFeedback kind="button" accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      onPressIn={() => setDown(true)} onPressOut={() => setDown(false)} style={[s.step, down && s.stepPressed]}>
      <Icon name={icon} size={L.icon.standard} color={t.color.ink} />
    </PressFeedback>
  );
}

export function Fields({ children }: { children: ReactNode }) {
  const { large } = useTextScale();
  return <View style={[s.fields, large && s.fieldsLarge]}>{children}</View>;
}

/* ---------------- switch row (native UISwitch) ---------------- */

export function ToggleRow({ label, detail, value, onValueChange, testID }: {
  label: string; detail?: string; value: boolean; onValueChange: (value: boolean) => void; testID?: string;
}) {
  return (
    <View testID={testID} style={s.toggleRow}>
      <View style={s.choiceText}>
        <Txt role="bodyStrong">{label}</Txt>
        {detail ? <Txt role="meta" tone="secondary">{detail}</Txt> : null}
      </View>
      <Switch accessibilityLabel={label} value={value} onValueChange={onValueChange} trackColor={{ true: actionText, false: variantTheme?.color.controlBorder ?? t.color.line }} />
    </View>
  );
}

/* ---------------- OB-10 AccountRow ---------------- */

export function AccountRow({ label, value, detail, onPress, danger, testID, last }: {
  label: string; value?: string | null; detail?: string | null; onPress?: () => void; danger?: boolean; testID?: string; last?: boolean;
}) {
  const [down, setDown] = useState(false);
  const body = (
    <>
      <View style={s.rowText}>
        <Txt role="bodyStrong" tone={danger ? 'error' : 'ink'}>{label}</Txt>
        {detail ? <Txt role="meta" tone="secondary">{detail}</Txt> : null}
      </View>
      {value ? <Txt role="meta" tone="secondary" style={s.rowValue}>{value}</Txt> : null}
      {onPress ? <Icon name="chevron-right" size={L.icon.inline} color={t.color.secondary} /> : null}
    </>
  );
  if (!onPress) return <View testID={testID} style={[s.arow, last && s.arowLast]}>{body}</View>;
  return (
    <PressFeedback kind="row" testID={testID} onPress={onPress} onPressIn={() => setDown(true)} onPressOut={() => setDown(false)}
      style={[s.arow, last && s.arowLast, down && s.pressed]}>
      {body}
    </PressFeedback>
  );
}

/** A titled group of rows. The heading is a VoiceOver header, so the rotor can jump between groups. */
export function RowGroup({ heading, children }: { heading?: string; children: ReactNode }) {
  return (
    <Section tight>
      {heading ? <Txt role="meta" tone="secondary" accessibilityRole="header">{heading}</Txt> : null}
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
  return <View testID={testID} style={[s.panel, surfaceStyle('panel'), style]}>{children}</View>;
}

/* ---------------- system sheet ---------------- */

export type SheetActionsPlacement = 'auto' | 'anchored' | 'inline';

export type SheetProps = {
  visible: boolean; title: string; onClose: () => void; children: ReactNode;
  /** The sheet's save/confirm actions. Pinned below the content by default (see `actionsPlacement`). */
  actions?: ReactNode;
  closeTestID?: string; testID?: string; large?: boolean;
  /** Called after the sheet has finished dismissing (the Modal's `onDismiss`; iOS only). */
  onDismissed?: () => void;
  /** Always pinned below the scrolling content, under the actions: a short note that must stay with them. */
  footer?: ReactNode;
  /**
   * `auto` (default) pins `actions` above the keyboard and home indicator at standard text sizes and lets them scroll
   * with the content at accessibility text sizes, where a pinned stack would crowd the content out. `anchored` always
   * pins them; `inline` always scrolls them.
   */
  actionsPlacement?: SheetActionsPlacement;
};

/**
 * The system sheet (iOS page or form sheet). It slides up, or crossfades when Reduce Motion is on. The handle, title
 * and Close stay at the top; the content scrolls between them and the pinned actions, with a hairline edge appearing
 * wherever content runs under either bar. The keyboard lifts the pinned actions instead of covering them, the
 * accessibility escape gesture closes it, and on web it opens over the theme's scrim (tap outside to close).
 */
export function Sheet({ visible, title, onClose, children, actions, closeTestID, testID, large, onDismissed, footer, actionsPlacement = 'auto' }: SheetProps) {
  const reduceMotion = useReduceMotion();
  if (Platform.OS === 'web') {
    return (
      <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} onDismiss={onDismissed}>
        <View style={s.webBackdrop}>
          <Pressable testID={testID ? `${testID}-scrim` : undefined} onPress={onClose} focusable={false}
            accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.webScrim} />
          <SheetBody title={title} onClose={onClose} actions={actions} closeTestID={closeTestID} testID={testID} footer={footer}
            actionsPlacement={actionsPlacement} web>{children}</SheetBody>
        </View>
      </Modal>
    );
  }
  return (
    <Modal visible={visible} animationType={reduceMotion ? 'fade' : 'slide'} presentationStyle={large ? 'pageSheet' : 'formSheet'}
      onRequestClose={onClose} onDismiss={onDismissed}>
      <SheetBody title={title} onClose={onClose} actions={actions} closeTestID={closeTestID} testID={testID} footer={footer}
        actionsPlacement={actionsPlacement}>{children}</SheetBody>
    </Modal>
  );
}

/** True while the software keyboard is up (iOS reports it as it starts to move, Android once it has). */
function useKeyboardShown(): boolean {
  const [shown, setShown] = useState(() => Keyboard.isVisible());
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const subscriptions = [
      Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setShown(true)),
      Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setShown(false)),
    ];
    return () => { for (const subscription of subscriptions) subscription.remove(); };
  }, []);
  return shown;
}

type ScrollEdges = { top: boolean; bottom: boolean };

/** Mounted only while the sheet is presented, so a closed sheet keeps no keyboard or dimension subscriptions. */
function SheetBody({ title, onClose, children, actions, closeTestID, testID, footer, actionsPlacement, web }: {
  title: string; onClose: () => void; children: ReactNode; actions?: ReactNode; closeTestID?: string; testID?: string;
  footer?: ReactNode; actionsPlacement: SheetActionsPlacement; web?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const { large: largeText } = useTextScale();
  const { height: windowHeight } = useWindowDimensions();
  const keyboardShown = useKeyboardShown();
  const [sheetHeight, setSheetHeight] = useState(0);
  const [edges, setEdges] = useState<ScrollEdges>({ top: false, bottom: false });
  const metrics = useRef({ offset: 0, viewport: 0, content: 0 });
  const pinActions = !!actions && (actionsPlacement === 'anchored' || (actionsPlacement === 'auto' && !largeText));
  const pinned = pinActions || !!footer;

  const updateEdges = () => {
    const { offset, viewport, content } = metrics.current;
    const next = { top: offset > t.stroke.divider, bottom: offset + viewport < content - t.stroke.divider };
    setEdges((prev) => (prev.top === next.top && prev.bottom === next.bottom ? prev : next));
  };
  // The sheet's frame is local to the presented sheet, which ends at the bottom of the screen; the distance from the
  // top of the window to the sheet is what the keyboard's screen position must be measured against.
  const keyboardOffset = sheetHeight > 0 ? Math.max(0, windowHeight - sheetHeight) : 0;
  const contentBottom = pinned || keyboardShown ? L.sheet.sectionGap : insets.bottom + L.sheet.paddingBottom;
  const footerBottom = keyboardShown ? L.footer.paddingTop : insets.bottom + L.footer.paddingBottom;

  return (
    <KeyboardAvoidingView testID={testID} accessibilityViewIsModal onAccessibilityEscape={onClose}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={keyboardOffset}
      onLayout={(event) => setSheetHeight(event.nativeEvent.layout.height)}
      style={[s.sheet, surfaceStyle('sheet'), web && [s.webSheet, { maxHeight: windowHeight - L.sheet.largeTop }]]}>
      <View testID={testID ? `${testID}-header` : undefined} style={[s.sheetTop, edges.top && s.sheetEdgeVisible]}>
        <View style={s.handle} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
        <View style={s.sheetHead}>
          <Txt role="sectionTitle" accessibilityRole="header" style={s.sheetTitle}>{title}</Txt>
          <SheetClose testID={closeTestID} onPress={onClose} />
        </View>
      </View>
      <ScrollView testID={testID ? `${testID}-scroll` : undefined} style={[s.sheetScroll, web && s.sheetScrollWeb]} contentContainerStyle={[s.sheetContent, { paddingBottom: contentBottom }]}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" scrollEventThrottle={16}
        onScroll={(event) => { metrics.current.offset = event.nativeEvent.contentOffset.y; updateEdges(); }}
        onLayout={(event) => { metrics.current.viewport = event.nativeEvent.layout.height; updateEdges(); }}
        onContentSizeChange={(_, height) => { metrics.current.content = height; updateEdges(); }}>
        <View style={s.sheetSection}>{children}</View>
        {actions && !pinActions ? <View style={s.sheetActions}>{actions}</View> : null}
      </ScrollView>
      {pinned ? (
        <View testID={testID ? `${testID}-footer` : undefined}
          style={[s.sheetFooter, edges.bottom && s.sheetEdgeVisible, { paddingBottom: footerBottom }]}>
          {pinActions ? actions : null}
          {footer ?? null}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

/** Close: a 44 pt round target that presses in like the other buttons. */
function SheetClose({ testID, onPress }: { testID?: string; onPress: () => void }) {
  const [down, setDown] = useState(false);
  return (
    <PressFeedback kind="button" testID={testID} accessibilityRole="button" accessibilityLabel="Close" onPress={onPress}
      onPressIn={() => setDown(true)} onPressOut={() => setDown(false)} style={[s.close, down && s.closePressed]}>
      <Icon name="x" size={L.icon.standard} color={t.color.ink} />
    </PressFeedback>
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

export function Spinner() {
  return <Icon name="loader-circle" size={L.icon.standard} color={t.color.secondary} />;
}

const ring = L.button.focusOffset + L.button.focusWidth;
const sheetFill = variantTheme?.surfaces.sheet.fill ?? t.color.surface;

const s = StyleSheet.create({
  topInset: { position: 'absolute', top: 0, left: 0, right: 0 },
  scroll: { flex: 1 },
  fill: { flex: 1, backgroundColor: t.color.canvas },
  page: { flexGrow: 1 },
  navSpacer: { minHeight: L.frame.navHeight },
  scrollPad: { height: FOOTER_RESERVE },
  footer: {
    position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: t.color.canvas,
    ...surfaceStyle('footer'),
    paddingTop: L.footer.paddingTop, paddingHorizontal: L.frame.gutter,
  },
  footerInline: { paddingTop: L.footer.paddingTop, paddingHorizontal: L.frame.gutter },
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
  focusRing: {
    position: 'absolute', top: -ring, right: -ring, bottom: -ring, left: -ring,
    borderWidth: L.button.focusWidth, borderColor: light.color.focus, borderRadius: t.radius.button + ring, borderCurve: 'continuous',
  },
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
  answerInput: { flex: 1, minWidth: 0, color: t.color.ink, paddingVertical: t.space.s0 },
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
  choiceDisabled: { backgroundColor: t.color.disabledSurface, borderColor: t.color.line },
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
    flexDirection: 'row', alignItems: 'center', gap: t.space.s8, maxWidth: '100%',
  },
  // A long label at an accessibility text size wraps inside its chip instead of running past the card edge.
  chipLabel: { flexShrink: 1 },
  chipSelected: {
    borderWidth: t.stroke.selection, borderColor: t.color.ink, backgroundColor: t.color.selection,
    paddingVertical: t.space.s12, paddingHorizontal: t.space.s16,
  },
  chipDisabled: { backgroundColor: t.color.disabledSurface, borderColor: t.color.line },
  segmented: {
    minHeight: L.segmented.height, borderRadius: t.radius.capsule, borderCurve: 'continuous', backgroundColor: t.color.selection,
    padding: L.segmented.padding, flexDirection: 'row', flexWrap: 'wrap', alignSelf: 'flex-start',
  },
  segmentedBlock: { borderRadius: t.radius.field },
  segmentedStacked: { flexDirection: 'column', flexWrap: 'nowrap', alignSelf: 'stretch' },
  segmentedDisabled: { backgroundColor: t.color.disabledSurface },
  segment: {
    flexGrow: 1, minWidth: L.segmented.segmentMinWidth, minHeight: L.segmented.height - 2 * L.segmented.padding,
    borderRadius: t.radius.capsule, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: t.space.s16, paddingVertical: t.space.s4,
  },
  segmentShapeBlock: { borderRadius: Math.max(0, t.radius.field - L.segmented.padding) },
  segmentWash: { ...StyleSheet.absoluteFill, borderRadius: t.radius.capsule, borderCurve: 'continuous', backgroundColor: t.color.surface },
  segmentLabel: { textAlign: 'center' },
  thumb: {
    position: 'absolute', left: 0, top: 0, borderRadius: t.radius.capsule, borderCurve: 'continuous',
    backgroundColor: thumbFill, borderWidth: t.stroke.selection, borderColor: t.color.ink,
  },
  thumbRaised: { boxShadow: light.elevation.e1 },
  thumbDisabled: { borderColor: t.color.controlBorder },
  fields: { flexDirection: 'row', gap: L.field.pairGap },
  fieldsLarge: { flexDirection: 'column' },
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
  fieldValue: { flex: 1, minWidth: L.field.valueMinWidth },
  fitBox: { alignSelf: 'stretch', justifyContent: 'center' },
  fitText: { textAlign: 'center' },
  /** Invisible twin used only to read the figure's natural width on web. */
  fitMeasure: { position: 'absolute', top: t.space.s0, left: t.space.s0, opacity: t.opacity.hidden },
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
  rowText: { flex: 1, minWidth: 0, gap: t.space.s2 },
  rowValue: { textAlign: 'right' },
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
  sheetTop: {
    paddingTop: L.sheet.paddingTop, paddingHorizontal: L.sheet.paddingX, paddingBottom: t.space.s12,
    borderBottomWidth: t.stroke.divider, borderColor: t.color.transparent,
  },
  sheetEdgeVisible: { borderColor: t.color.line },
  sheetScroll: { flex: 1 },
  sheetContent: { paddingTop: L.sheet.sectionGap - t.space.s12, paddingHorizontal: L.sheet.paddingX },
  sheetFooter: {
    paddingTop: L.footer.paddingTop, paddingHorizontal: L.sheet.paddingX, gap: L.sheet.actionGap, backgroundColor: sheetFill,
    borderTopWidth: t.stroke.divider, borderColor: t.color.transparent,
  },
  // A grabber that reads on light and dark sheets alike: the control border at the chrome-track opacity.
  handle: {
    width: L.sheet.handleWidth, height: L.sheet.handleHeight, borderRadius: t.radius.capsule,
    backgroundColor: t.color.controlBorder, opacity: t.opacity.chromeTrack, alignSelf: 'center',
  },
  sheetHead: { marginTop: L.sheet.handleGap, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: t.space.s12 },
  sheetTitle: { flex: 1, paddingTop: t.space.s8 },
  close: {
    width: L.sheet.closeTarget, height: L.sheet.closeTarget, borderRadius: t.radius.capsule,
    backgroundColor: t.color.selection, alignItems: 'center', justifyContent: 'center',
  },
  closePressed: { backgroundColor: t.color.line },
  sheetSection: { gap: t.space.s12 },
  sheetActions: { marginTop: L.sheet.sectionGap, gap: L.sheet.actionGap },
  webBackdrop: { flex: 1, justifyContent: 'flex-end' },
  webScrim: { ...StyleSheet.absoluteFill, backgroundColor: t.color.scrim },
  webSheet: {
    flex: 0, overflow: 'hidden', boxShadow: light.elevation.sheet,
    borderTopLeftRadius: L.sheet.topRadius, borderTopRightRadius: L.sheet.topRadius, borderBottomLeftRadius: 0, borderBottomRightRadius: 0,
  },
  sheetScrollWeb: { flexGrow: 0, flexShrink: 1 },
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
