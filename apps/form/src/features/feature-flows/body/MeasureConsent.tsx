// Saving is the person's own choice, made here before the first save. The switch is off until they turn it on, and what
// saving means stands right above it. Save stays beside its reason until then.
import { useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptic } from '../../shared/motion';
import { useFlowEnv } from '../kit';
import { useDialValue, type Dial } from './measureDial';
import { formatValue, type LengthUnit } from './measureModel';
import { measure } from './measure.tokens';
import { Button, Sheet, W } from './ui';

const C = measure.color;
/** Web only: the switch there is small unless its size is given. On iPhone it is the system's own. */
const webSwitch = Platform.OS === 'web' ? { activeThumbColor: C.onPine, style: { width: measure.consent.switchWidth, height: measure.consent.switchHeight } } as object : null;

export function MeasureConsent({ on, onChange, dial, unit, onSave }: { on: boolean; onChange: (on: boolean) => void; dial: Dial; unit: LengthUnit; onSave: () => void }) {
  const { height, large, compact, gutter } = useFlowEnv(), { bottom } = useSafeAreaInsets();
  // On a small screen or with large text the words open on a tap, or by themselves with the switch if they are still unread.
  const tight = large || height < measure.consent.roomyFrom;
  const [open, setOpen] = useState(!tight);
  const read = useRef(open); if (open) read.current = true;
  const shown = open || !tight;
  const change = (next: boolean) => { haptic('selection'); if (next && !read.current) setOpen(true); onChange(next); };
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
          {shown && !large ? null : <W kind="small" ink="inkSoft" cap={1.45}>Only you can see them</W>}
        </Pressable>
        <Switch testID="measure-consent-toggle-switch" accessibilityLabel="Save my measurements" accessibilityHint="Off until you turn it on." value={on}
          onValueChange={change} trackColor={{ true: C.pine, false: C.inkLine }} thumbColor={C.onPine} {...webSwitch} />
      </View>
      {large ? null : meaning}
      <View style={s.save}>
        <SaveButton dial={dial} unit={unit} disabled={!on} onSave={onSave} onSheet />
        {on ? null : <W kind="small" ink="inkSoft" center cap={1.6} testID="measure-save-reason">Turn on saving first to keep this number.</W>}
      </View>
      {large ? meaning : null}
    </Sheet>
  );
}

/** Always says exactly what it will keep. */
export function SaveButton({ dial, unit, disabled, onSave, onSheet }: { dial: Dial; unit: LengthUnit; disabled?: boolean; onSave: () => void; onSheet?: boolean }) {
  const value = useDialValue(dial);
  return <Button testID="measure-save" label={`Save ${formatValue(value)} ${unit}`} on={onSheet ? 'sheet' : 'ground'} disabled={disabled} onPress={onSave}
    accessibilityHint={disabled ? 'Turn on saving first.' : undefined} />;
}

const s = StyleSheet.create({
  sheet: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0, paddingTop: measure.space.s16, gap: measure.space.s8 }, sheetTight: { paddingTop: measure.space.s10, gap: measure.space.s6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: measure.space.s12, minHeight: measure.target },
  words: { flex: 1, minWidth: 0, minHeight: measure.target, justifyContent: 'center' },
  points: { gap: measure.space.s6 }, more: { alignSelf: 'flex-start', paddingHorizontal: measure.space.s0 },
  save: { gap: measure.space.s8, marginTop: measure.space.s8 },
});
