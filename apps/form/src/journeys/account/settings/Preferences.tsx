import { useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { Notice, selectionHaptic } from '../../../features/shared/ui';
import type { CommandState } from '../../../settings';
import type { Direction } from '../../port';
import { Icon } from '../../shared/Icon';
import { d, s } from '../../shared/tokens';
import { Copy, useColors } from '../../shared/ui';
import { sheets, size } from '../intake/tokens';
import { blockedReason, Group, type Model, Note } from './controls';

type Props = { model: Model; variant: Direction };

function Radio({ variant, label, detail, checked, reason, pending, unknown, onSelect, testID }: {
  variant: Direction; label: string; detail?: string; checked: boolean; reason?: string;
  pending?: boolean; unknown?: boolean; onSelect(): void; testID: string;
}) {
  const [focused, focus] = useState(false);
  const c = sheets[variant];
  const p = useColors();
  const check = checked && <Icon name="check" color={detail ? p.white : p.action} size={size.check} />;
  return <Pressable testID={testID} accessibilityRole="radio" accessibilityHint={reason} disabled={!!reason}
    accessibilityState={{ checked, disabled: !!reason, busy: !!pending }}
    onFocus={() => focus(true)} onBlur={() => focus(false)}
    onPress={reason ? undefined : () => {
      if (checked) return;
      selectionHaptic();
      onSelect();
    }}
    style={({ pressed }) => [detail ? c.choice : c.chip, checked && c.selected, !!reason && c.disabled,
      pressed && s.pressed, focused && c.focus]}>
    {detail ? <>
      <View style={c.side}>
        <Copy variant="action">{label}</Copy>
        <Copy muted variant="note">{detail}</Copy>
        {unknown && <Copy color={p.alert} variant="label">Not confirmed</Copy>}
      </View>
      <View style={[c.marker, checked && c.marked]}>{check}</View>
    </> : <>{check}<Copy center variant="label">{label}</Copy></>}
  </Pressable>;
}

function Feedback({ state, retry, mode }: { state?: CommandState; retry?: () => void; mode?: boolean }) {
  if (!state || state.status === 'idle' || state.status === 'pending') return null;
  return <Notice announce captureId={mode ? 'a-mode-unknown' : 'a-unit-notice'}
    kind={state.status === 'unknown' ? 'warning' : state.status === 'conflict' ? 'info' : 'error'}
    text={state.status === 'unknown' ? "We couldn't confirm the change."
      : state.status === 'conflict' ? "Your settings changed on another device. We've loaded the latest." : state.error.message}
    action={retry ? { label: 'Try again', captureId: mode ? 'a-mode-retry' : 'a-unit-retry', onPress: retry } : null} />;
}

export function Experience({ model, variant }: Props) {
  const { appModeControl: mode, facts, canRetry } = model.snapshot;
  const reason = blockedReason(model);
  return <Group title="App experience" testID="a-mode-group">
    <View accessibilityRole="radiogroup" accessibilityLabel="App experience" style={s.stack}>
      {(['basic', 'advanced'] as const).map(value => <Radio key={value} variant={variant} testID={`a-mode-${value}`}
        label={value === 'basic' ? 'Basic' : 'Advanced'}
        detail={value === 'basic' ? 'Your next workout, one movement at a time, simple totals.'
          : 'Set-by-set targets, cue controls and detailed stats.'}
        checked={!!facts?.appModeKnown && mode.value === value} reason={reason}
        pending={mode.requested === value && mode.state.status === 'pending'}
        unknown={mode.requested === value && mode.state.status === 'unknown'}
        onSelect={() => model.onSelectAppMode(value)} />)}
    </View>
    {reason && <Copy variant="note" live>{reason}</Copy>}
    <Feedback mode state={mode.state} retry={canRetry ? model.onRetryAppMode : undefined} />
    <Note testID="a-mode-footnote" text="Applies everywhere you use Form with this account. Switching never deletes plans, workouts or history." />
  </Group>;
}

export function Units({ model, variant }: Props) {
  const { width, fontScale } = useWindowDimensions();
  const { account, preferenceWrite, canRetry, intent } = model.snapshot;
  if (!account) return null;
  const reason = blockedReason(model);
  const state = preferenceWrite?.field !== 'appMode' ? preferenceWrite?.state : undefined;
  const requested = intent && ('loadUnit' in intent ? intent.loadUnit : 'heightUnit' in intent ? intent.heightUnit : undefined);
  return <Group title="Units">
    {([
      { label: 'Weight', field: 'loadUnit', id: 'a-unit-load', options: ['kg', 'lb'] },
      { label: 'Height', field: 'heightUnit', id: 'a-unit-height', options: ['cm', 'ft-in'] },
    ] as const).map(({ label, field, id, options }) =>
      <View key={field} style={width / fontScale < d.hero ? s.close : s.pair}>
        <Copy variant="action">{label}</Copy>
        <View testID={id} accessibilityRole="radiogroup" accessibilityLabel={label} style={s.wrap}>
          {options.map(value => <Radio key={value} variant={variant} label={value === 'ft-in' ? 'ft in' : value}
            checked={account.preferences[field] === value} reason={reason} testID={`${id}-${value}`}
            pending={state?.status === 'pending' && requested === value}
            onSelect={() => model.onSetPreference(field, value)} />)}
        </View>
      </View>)}
    {reason && <Copy variant="note">{reason}</Copy>}
    <Feedback state={state} retry={canRetry ? model.retryCommand : undefined} />
    <Note text="Form stores kilograms and centimetres and converts them for display." />
  </Group>;
}
