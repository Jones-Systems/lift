// Saving is the person's own choice, made here before the first save. The switch is off until they turn it on, and what
// saving means stands right above it. Save stays beside its reason until then.
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptic } from '../../shared/motion';
import { useFlowEnv } from '../kit';
import { useDialReady, useDialValue, type Dial } from './measureDial';
import { formatDay, formatValue, SAMPLE_TODAY, type LengthUnit } from './measureModel';
import { measure } from './measure.tokens';
import { Button, Sheet, W } from './ui';

const C = measure.color;
/** Web only: the switch there is small unless its size is given. On iPhone it is the system's own. */
const webSwitch = Platform.OS === 'web' ? { activeThumbColor: C.onPine, style: { width: measure.consent.switchWidth, height: measure.consent.switchHeight } } as object : null;

export function MeasureConsent({ on, onChange, dial, unit, typing, onSave }: { on: boolean; onChange: (on: boolean) => void; dial: Dial; unit: LengthUnit; /** A number is being typed and not done yet. */ typing: boolean; onSave: () => void }) {
  const { height, large, compact, gutter } = useFlowEnv(), { bottom } = useSafeAreaInsets();
  // On a small screen or with large text the short version stands beside the switch, and the rest opens on a tap.
  const tight = large || height < measure.consent.roomyFrom;
  const [open, setOpen] = useState(!tight);
  const shown = open || !tight, ready = useDialReady(dial);
  // One plain reason at a time: what is still missing before there is something to save.
  const reason = typing ? 'Tap Done to use this number.' : !ready ? (large ? 'Set your number first.' : on ? 'Slide to your number or type it first.' : 'Set your number and turn on saving first.') : on ? null : large ? 'Turn on saving first.' : 'Turn on saving first to keep this number.';
  const change = (next: boolean) => { haptic('selection'); onChange(next); };
  const meaning = shown ? (
    <View testID="measure-consent-points" style={s.points}>
      <W kind={compact ? 'small' : 'body'} ink="ink">Form saves the number, the unit and the date. Only you can see them.</W>
      <W kind={compact ? 'small' : 'body'} ink="inkSoft">They never change your plan or show in your group, and you can delete any of them later.</W>
    </View>
  ) : <Button kind="word" on="sheet" small label="What saving means" testID="measure-consent-more" onPress={() => setOpen(true)} style={s.more} />;
  return (
    <Sheet testID="measure-consent" style={[s.sheet, tight && s.sheetTight, { paddingHorizontal: gutter, paddingBottom: (tight ? measure.space.s12 : measure.space.s16) + bottom }]}>
      <View style={s.row} testID="measure-consent-toggle">
        <Pressable accessible={false} onPress={() => change(!on)} style={s.words}>
          <W kind={tight ? 'strong' : 'heading'} ink="ink" cap={1.45}>{large ? 'Allow saving' : 'Save my measurements'}</W>
          {shown && !large ? null : <W kind="small" ink="inkSoft" cap={1.45}>{large ? 'Private to you' : 'The number, unit and date. Only you can see them.'}</W>}
        </Pressable>
        <Switch testID="measure-consent-toggle-switch" accessibilityLabel="Save my measurements" accessibilityHint="Off until you turn it on." value={on}
          onValueChange={change} trackColor={{ true: C.pine, false: C.inkLine }} thumbColor={C.onPine} {...webSwitch} />
      </View>
      {large ? null : meaning}
      <View style={s.save}>
        <SaveButton dial={dial} unit={unit} disabled={reason !== null} onSave={onSave} onSheet />
        <W kind="small" ink="inkSoft" center cap={1.6} testID={reason ? 'measure-save-reason' : 'measure-save-day'}>{reason ?? `It is kept with today\u2019s date, ${formatDay(SAMPLE_TODAY)}.`}</W>
      </View>
      {large ? meaning : null}
    </Sheet>
  );
}

/** Always says exactly what it will keep. Until the person has set a number there is nothing to keep, and it says so. */
export function SaveButton({ dial, unit, disabled, onSave, onSheet }: { dial: Dial; unit: LengthUnit; disabled?: boolean; onSave: () => void; onSheet?: boolean }) {
  const { large } = useFlowEnv(), value = useDialValue(dial), ready = useDialReady(dial), off = disabled || !ready;
  return <Button testID="measure-save" label={ready ? `Save ${formatValue(value)} ${unit}` : large ? 'Save' : 'Save today\u2019s number'} on={onSheet ? 'sheet' : 'ground'} disabled={off} onPress={onSave}
    accessibilityHint={off ? 'Not available yet. The reason is beside it.' : undefined} />;
}

const s = StyleSheet.create({
  sheet: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0, paddingTop: measure.space.s16, gap: measure.space.s8 }, sheetTight: { paddingTop: measure.space.s10, gap: measure.space.s6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: measure.space.s12, minHeight: measure.target },
  words: { flex: 1, minWidth: 0, minHeight: measure.target, justifyContent: 'center' },
  points: { gap: measure.space.s6 }, more: { alignSelf: 'flex-start', paddingHorizontal: measure.space.s0 },
  save: { gap: measure.space.s8, marginTop: measure.space.s8 },
});
