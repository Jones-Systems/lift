import { useId, useState, type ComponentProps } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../../features/shared/icons';
import { selectionHaptic, type TextAnswerProps } from '../../../features/shared/ui';
import type * as Base from '../../../features/shared/ui';
import type { Direction } from '../../port';
import { inset, palettes, sheets, size, white } from './tokens';
import { Ground, Mark } from './Scenery';

type Action = ComponentProps<typeof Base.PrimaryAction> & { outlined?: boolean; reason?: string };

function controls(variant: Direction) {
  const s = sheets[variant], c = palettes[variant];

  function Screen({ testID, children, nav, footer }: ComponentProps<typeof Base.Screen>) {
    const insets = useSafeAreaInsets();
    return (
      <KeyboardAvoidingView testID={testID} style={s.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Ground variant={variant} />
        <ScrollView key={testID} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets={false} contentInsetAdjustmentBehavior="never"
          contentContainerStyle={[s.content, {
            paddingTop: insets.top + inset.small, paddingBottom: insets.bottom + inset.medium,
            paddingLeft: insets.left, paddingRight: insets.right,
          }]}>
          {nav}
          {children}
          {footer ? <View style={s.lower}>{footer}</View> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  function Gutter({ children, style }: ComponentProps<typeof Base.Gutter>) {
    return <View style={[s.gutter, style]}>{children}</View>;
  }
  function Section({ children, style }: ComponentProps<typeof Base.Section>) {
    return <Gutter style={[s.section, style]}>{children}</Gutter>;
  }
  function Title({ text, testID = 'a-question', display }: ComponentProps<typeof Base.Title>) {
    const { fontScale, width } = useWindowDimensions();
    const heading = fontScale > size.largeScale || width < size.narrow ? s.narrowTitle : display ? s.display : s.title;
    return <Text accessibilityRole="header" dynamicTypeRamp={display ? 'largeTitle' : 'title1'} testID={testID} style={heading}>{text}</Text>;
  }
  function Subtitle({ text }: ComponentProps<typeof Base.Subtitle>) {
    return <Text style={[s.body, s.subtitle]}>{text}</Text>;
  }
  function Txt({ role, tone, style, captureId, ...rest }: ComponentProps<typeof Base.Txt>) {
    const font = role === 'meta' ? s.meta : role === 'bodyStrong' ? s.label : role === 'sectionTitle' ? s.subhead : s.body;
    return <Text testID={captureId} {...rest} style={[font, tone === 'secondary' && s.quiet, style]} />;
  }
  function PlainAction({ label, captureId, accessibilityLabel, disabled, onPress, expanded, style }: ComponentProps<typeof Base.PlainAction>) {
    const [focused, setFocused] = useState(false);
    return (
      <Pressable testID={captureId} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ disabled: !!disabled, expanded }} disabled={disabled} onPress={disabled ? undefined : onPress}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        style={({ pressed }) => [s.link, pressed && s.feedback, focused && s.focus, style]}>
        <Text style={[s.label, s.linkLabel, disabled && s.quiet]}>{label}</Text>
      </Pressable>
    );
  }
  function Nav({ back, onBack, leading, trailing }: ComponentProps<typeof Base.Nav>) {
    return (
      <View style={s.nav}>
        {back ? <PlainAction label="Back" accessibilityLabel={`Back to ${back}`} captureId="a-back" onPress={onBack} disabled={!onBack} />
          : leading ?? <View style={s.row}><Mark variant={variant} /><Text testID="a-wordmark" style={s.brand}>Form</Text></View>}
        {trailing}
      </View>
    );
  }
  function StepMeta({ n }: ComponentProps<typeof Base.StepMeta>) {
    const chapter = n <= 3 ? 'About you' : n <= 6 ? 'Your training' : 'Your week';
    return (
      <View>
        <Text style={s.step} testID="a-step">{`${chapter}  ·  ${n} of 8`}</Text>
        <View style={s.rail} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {Array.from({ length: 8 }, (_, i) => <View key={i} style={[s.tick, i < n && s.completed]} />)}
        </View>
      </View>
    );
  }
  function PrimaryAction({ label, captureId, onPress, disabled, loading, accessibilityLabel, reason, outlined }: Action) {
    const [focused, setFocused] = useState(false);
    const id = useId();
    const off = !!disabled || !!loading;
    const hint = loading ? 'Please wait while this finishes.' : disabled ? reason : undefined;
    return (
      <View style={s.space}>
        <Pressable testID={captureId} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label}
          accessibilityHint={hint} accessibilityState={{ disabled: off, busy: !!loading }} disabled={off}
          {...(hint && Platform.OS === 'web' ? { 'aria-describedby': id, tabIndex: 0 as const } : {})}
          onPress={off ? undefined : onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          style={({ pressed }) => [s.button, outlined && s.outline, off && s.disabled,
            pressed && (outlined ? s.selected : s.pressed), focused && s.focus]}>
          {loading && <ActivityIndicator color={c.quiet} />}
          <Text style={[s.buttonLabel, outlined && s.linkLabel, off && s.quiet]}>{label}</Text>
        </Pressable>
        {hint && <Text nativeID={id} style={[s.meta, s.center]}>{hint}</Text>}
      </View>
    );
  }
  function OutlineAction({ label, testID, onPress, disabled, loading }: ComponentProps<typeof Base.OutlineAction>) {
    return <PrimaryAction outlined label={label} onPress={onPress} captureId={testID} disabled={disabled} loading={loading} />;
  }
  function StepFooter({ label, onPress, disabled, loading, testID = 'a-continue', secondary, onSecondary, reason, locked }:
    ComponentProps<typeof Base.StepFooter> & { reason?: string; locked?: boolean }) {
    return (
      <View testID="a-footer" style={s.space}>
        <PrimaryAction label={label} captureId={testID} disabled={locked || disabled} loading={loading} onPress={onPress}
          reason={locked ? 'Use Try again above to check your last save.' : reason} />
        {secondary && <PlainAction label={secondary} onPress={onSecondary} captureId="a-footer-secondary" disabled={loading || locked} />}
      </View>
    );
  }

  function TextAnswer(p: TextAnswerProps) {
    const [focused, setFocused] = useState(false);
    return (
      <View style={s.space}>
        {p.label && <Text style={s.label}>{p.label}</Text>}
        <View testID={p.testID} style={[s.boxField, focused && s.focus, p.error && s.invalid]}>
          <TextInput testID={p.testID && `${p.testID}-input`} accessibilityLabel={p.label ?? p.placeholder}
            value={p.value} onChangeText={p.onChangeText} onSubmitEditing={p.onSubmitEditing}
            onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
            secureTextEntry={p.secure} keyboardType={p.keyboardType} autoComplete={p.autoComplete}
            textContentType={p.textContentType} autoCapitalize={p.autoCapitalize} autoCorrect={p.secure === undefined && !p.keyboardType}
            multiline={p.multiline} maxLength={p.maxLength} placeholder={p.placeholder} placeholderTextColor={c.quiet}
            selectionColor={c.action} style={[s.body, s.input, p.multiline && s.multiline]} />
          {p.trailing}
          {p.onMic && <Pressable testID={p.micTestID ?? 'a-mic'} accessibilityRole="button" accessibilityLabel="Answer with your voice"
            onPress={p.onMic} style={({ pressed }) => [s.iconButton, pressed && s.feedback]}>
            <Icon name="mic" color={c.action} size={size.icon} />
          </Pressable>}
        </View>
      </View>
    );
  }

  function ChoiceRow({ title, detail, selected, multi, onPress, testID, disabled }: ComponentProps<typeof Base.ChoiceRow>) {
    const [focused, setFocused] = useState(false);
    return (
      <Pressable testID={testID} accessibilityRole={multi ? 'checkbox' : 'radio'}
        accessibilityState={{ checked: selected, disabled: !!disabled }} disabled={disabled}
        accessibilityHint={disabled ? 'Remove a goal to choose another.' : undefined}
        onPress={disabled ? undefined : () => { selectionHaptic(); onPress(); }}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        style={({ pressed }) => [s.choice, selected && s.selected, disabled && s.disabled, pressed && s.feedback, focused && s.focus]}>
        <View style={s.side}>
          <Text style={s.label}>{title}</Text>
          {detail && <Text style={s.meta}>{detail}</Text>}
        </View>
        <View style={[s.marker, multi && s.box, selected && s.marked]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {selected && <Icon name="check" color={white} size={size.check} />}
        </View>
      </Pressable>
    );
  }

  function ChipChoice({ label, selected, onPress, testID, single, disabled }: ComponentProps<typeof Base.ChipChoice> & {
    single?: boolean; disabled?: boolean;
  }) {
    const [focused, setFocused] = useState(false);
    return (
      <Pressable testID={testID} accessibilityRole={single ? 'radio' : 'checkbox'} accessibilityLabel={label}
        accessibilityState={{ checked: selected, disabled: !!disabled }} disabled={disabled}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        onPress={disabled ? undefined : () => { selectionHaptic(); onPress(); }}
        style={({ pressed }) => [s.chip, selected && s.selected, disabled && s.disabled, pressed && s.feedback, focused && s.focus]}>
        {selected && <Icon name="check" color={c.action} size={size.check} />}
        <Text style={[s.label, s.chipLabel]}>{label}</Text>
      </Pressable>
    );
  }
  function Segmented<T extends string>({ items, selected, onSelect, testID }: {
    items: readonly { value: T; label: string }[]; selected: T; onSelect: (value: T) => void; testID?: string;
  }) {
    return <View testID={testID} accessibilityRole="radiogroup" style={s.row}>
      {items.map(({ value, label }) => <ChipChoice key={value} label={label} single selected={selected === value}
        testID={testID && `${testID}-${value}`} onPress={() => onSelect(value)} />)}
    </View>;
  }
  function StepperField({ label, testID, value, onStep }: ComponentProps<typeof Base.StepperField>) {
    const step = (delta: -1 | 1) => (
      <Pressable accessibilityRole="button" accessibilityLabel={`${delta === 1 ? 'Increase' : 'Decrease'} ${label}`}
        onPress={() => { selectionHaptic(); onStep(delta); }} style={({ pressed }) => [s.iconButton, pressed && s.feedback]}>
        <Icon name={delta === 1 ? 'plus' : 'minus'} color={c.action} size={size.icon} />
      </Pressable>
    );
    return (
      <View testID={testID} style={s.space}>
        <Text style={s.label}>{label}</Text>
        <View style={s.stepper}>
          {step(-1)}
          <Text accessibilityLiveRegion="polite" accessibilityLabel={`${label}, ${value}`} style={s.digits}>{value}</Text>
          {step(1)}
        </View>
      </View>
    );
  }
  function Fields({ children }: ComponentProps<typeof Base.Fields>) { return <View style={s.block}>{children}</View>; }
  return { Screen, Nav, Title, Subtitle, Txt, StepMeta, Gutter, Section, PrimaryAction, PlainAction, OutlineAction,
    StepFooter, TextAnswer, ChoiceRow, ChipChoice, StepperField, Segmented, Fields };
}

export const intake = { harbor: controls('harbor'), tempo: controls('tempo') };
