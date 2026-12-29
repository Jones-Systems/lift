import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { tokens as v3 } from '../../../../features/shared/editions.tokens';
import { Icon } from '../../../../features/shared/icons';
import { haptic } from '../../../../features/shared/motion';
import { displayLoad, formatNumber, kgFromDisplay, loadStep } from '../../../../features/training/model';
import { maxLoadDisplay, parseLoadEntry, parseRepsEntry } from '../../../../features/training/workoutView';
import type { Entry, Profile } from '../../../contract';
import { countOf } from '../model';
import { Tap } from '../motion';
import { face } from '../tokens';
import { Button, On, Sheet, Txt, useGround, useLarge } from '../ui';
import { d, w } from './tokens';

type Unit = Profile['unit'];
type Side = { label: string; add: boolean; off: boolean; onPress(): void };

function Side({ label, add, off, onPress }: Side) {
  const ground = useGround();
  const size = useWindowDimensions().width < 360 ? w.stepper.sideSmall : w.stepper.side;
  return (
    <Tap accessibilityLabel={label} accessibilityState={{ disabled: off }} disabled={off} onPress={onPress} depth={0.92}
      style={[s.side, { backgroundColor: ground.soft, width: size, height: size, borderRadius: size / 2 }, off && s.off]}>
      <Icon name={add ? 'plus' : 'minus'} size={26} color={ground.onSoft} />
    </Tap>
  );
}

function Dial({ head, value, spoken, hint, less, more, open }: {
  head: ReactNode; value: string; spoken: string; hint: string; less: Side; more: Side; open(): void;
}) {
  const large = useLarge();
  const tight = useWindowDimensions().width < 360 || value.length > 3;
  return (
    <View style={[s.dial, large && s.wide]}>
      {head}
      <View style={s.row}>
        <Side {...less} />
        <Tap accessibilityLabel={spoken} accessibilityHint={hint} onPress={open} style={s.value}>
          <Txt role="big" center figures style={tight && value.length > 2 ? w.type.valueSmall : w.type.value}>{value}</Txt>
        </Tap>
        <Side {...more} />
      </View>
    </View>
  );
}

/** Reps and weight side by side. A tap on either number opens it for typing, or for the weight wheel. */
export function SetControls({ draft, weighted, unit, update, setUnit, openReps, openWeight }: {
  draft: Entry; weighted: boolean; unit: Unit; update(entry: Entry): void; setUnit(unit: Unit): void; openReps(): void; openWeight(): void;
}) {
  const ground = useGround();
  const large = useLarge();
  const load = displayLoad(draft.kg, unit);
  const other = unit === 'lb' ? 'kg' : 'lb';
  const reps = (by: number) => { update({ ...draft, reps: Math.max(1, Math.min(100, draft.reps + by)) }); haptic('selection'); };
  const weight = (by: number) => {
    update({ ...draft, kg: Math.max(0, Math.min(500, kgFromDisplay(load + by * loadStep(unit), unit))) });
    haptic('selection');
  };
  return (
    <View style={[s.pair, large && s.stack]}>
      <Dial head={<View style={s.head}><Txt tone="muted">Reps</Txt></View>} value={String(draft.reps)}
        spoken={countOf(draft.reps, 'rep')} hint="Type a number" open={openReps}
        less={{ label: 'Decrease reps', add: false, off: draft.reps <= 1, onPress: () => reps(-1) }}
        more={{ label: 'Increase reps', add: true, off: draft.reps >= 100, onPress: () => reps(1) }} />
      {weighted ? (
        <Dial value={formatNumber(load)} spoken={`Weight, ${formatNumber(load)} ${unit}`} hint="Opens the weight wheel" open={openWeight}
          head={(
            <Tap accessibilityLabel={`Weight in ${unit}. Switch to ${other}`} onPress={() => setUnit(other)} style={s.head}>
              <Txt tone="muted">Weight</Txt>
              <Txt role="strong" tone="action">{unit}</Txt>
              <Icon name="chevrons-left-right" size={17} color={ground.action} />
            </Tap>
          )}
          less={{ label: 'Decrease weight', add: false, off: draft.kg <= 0, onPress: () => weight(-1) }}
          more={{ label: 'Increase weight', add: true, off: draft.kg >= 500, onPress: () => weight(1) }} />
      ) : (
        <View style={[s.dial, large && s.line]}>
          <View style={s.head}><Txt tone="muted">Weight</Txt></View>
          <View style={[s.row, !large && s.none]}><Txt role="lead" center>bodyweight</Txt></View>
        </View>
      )}
    </View>
  );
}

/** Typing one number. Done stays off until the number can be used, and says why. */
export function TypeNumber(props: TypeNumberProps) {
  return <On ground="leaf"><Typing {...props} /></On>;
}
type TypeNumberProps = { field: 'reps' | 'kg'; draft: Entry; unit: Unit; close(): void; update(entry: Entry): void };

function Typing({ field, draft, unit, close, update }: TypeNumberProps) {
  const ground = useGround();
  const reps = field === 'reps';
  const start = reps ? draft.reps : displayLoad(draft.kg, unit);
  const [text, setText] = useState(String(start));
  const input = useRef<TextInput>(null);
  // The sheet is still coming up. A browser would scroll the whole page to reach the field, so it is told not to.
  useEffect(() => { (input.current as { focus(options?: { preventScroll: boolean }): void } | null)?.focus({ preventScroll: true }); }, []);
  const parsed = reps ? parseRepsEntry(text) : parseLoadEntry(text, unit);
  // Half units are the smallest step that shows, so a finer number would be rounded without saying so.
  const typed = Number(text.replace(',', '.'));
  const valid = parsed.ok && (reps ? parsed.value >= 1 : Number.isInteger(typed * 2));
  const label = reps ? 'Reps' : `Weight in ${unit}`;
  const help = reps ? 'A whole number from 1 to 100.' : `Whole or half numbers from 0 to ${maxLoadDisplay(unit)} ${unit}.`;
  const apply = () => {
    if (!parsed.ok || !valid) return;
    if (typed !== start) update({ ...draft, [field]: parsed.value });
    close();
  };
  return (
    <Sheet title={label} detail={help} close={close} testID="type-number" footer={<Button label="Done" onPress={apply} disabled={!valid} hint={valid ? undefined : help} />}>
      <TextInput ref={input} selectTextOnFocus value={text} onChangeText={setText} accessibilityLabel={label} accessibilityHint={valid ? undefined : help}
        keyboardType={reps ? 'number-pad' : 'decimal-pad'} returnKeyType="done" onSubmitEditing={apply}
        style={[d.type.huge, s.input, { borderColor: valid ? ground.action : ground.accent, backgroundColor: ground.panel, color: ground.ink, outlineColor: ground.action }]} />
    </Sheet>
  );
}

const s = StyleSheet.create({
  pair: { flexDirection: 'row', gap: d.gap.lg },
  stack: { flexDirection: 'column', gap: d.gap.sm },
  dial: { flex: 1 },
  wide: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto' },
  line: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: d.gap.md },
  // The label keeps a full touch height. It tucks under its neighbours so the row stays low.
  head: { minHeight: v3.size.touchMinimum, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: d.gap.xs, marginTop: -d.gap.xs, marginBottom: -d.gap.sm },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  none: { minHeight: w.stepper.side, justifyContent: 'center' },
  side: { alignItems: 'center', justifyContent: 'center' },
  off: { opacity: v3.alpha.a50 },
  value: { flexGrow: 1, flexShrink: 1, minHeight: w.stepper.side, minWidth: w.stepper.value, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: w.stepper.side + d.gap.xxl, borderWidth: v3.stroke.focus, borderRadius: d.round.lg, fontFamily: face.medium, textAlign: 'center' },
});
