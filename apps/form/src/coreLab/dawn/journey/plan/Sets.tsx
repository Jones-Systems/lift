import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { haptic } from '../../../../features/shared/motion';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { webChoice } from '../../../../features/shared/webChoice';
import { displayLoad, formatNumber, kgFromDisplay } from '../../../../features/training/model';
import type { Move, Profile } from '../../../contract';
import { useStudioFontScale } from '../../../typeScale';
import { countOf, dumbbellStep, loadText, targetsOf, type Target } from '../model';
import { Rise, Tap } from '../motion';
import { Button, d, Stepper, Txt, useGround, useGutter, useLarge } from '../ui';
import { Fold, useFold } from './fold';
import { p } from './tokens';

const reps = { least: 1, most: 100 }, kg = { least: 0, most: 500 }, sets = { least: 1, most: 6 };

/** Every set of an exercise side by side. Tap one to change its reps and weight right below it. */
export function Sets({ move, unit, change }: { move: Move; unit: Profile['unit']; change(targets: Target[], text: string): void }) {
  const ground = useGround();
  const gutter = useGutter();
  const large = useLarge();
  const reduced = useReduceMotion();
  const targets = targetsOf(move);
  // Three sets fill the row exactly; more of them run on to the side.
  const page = useWindowDimensions().width - gutter * 2;
  const [room, setRoom] = useState(page);
  const words = Math.ceil(p.set.words * Math.max(1, useStudioFontScale())) + d.gap.hair * 2, even = Math.floor((room - d.gap.sm * 2) / 3);
  // In a narrower place the words keep their room and the space beside them gives way.
  const side = even >= words + d.gap.sm * 2 ? d.gap.sm : d.gap.xs;
  const third = Math.max(words + side * 2, even);
  const [chosen, choose] = useState<number>();
  const at = chosen !== undefined && chosen < targets.length ? chosen : undefined;
  const editor = useFold(at !== undefined);
  // The editor keeps showing its last set while it closes.
  const last = useRef(0);
  if (at !== undefined) last.current = at;
  const shown = Math.min(last.current, targets.length - 1);
  const strip = useRef<ScrollView>(null);
  const grown = useRef(false);
  const put = (index: number, next: Partial<Target>) => {
    const after = targets.map((target, i) => i === index ? { ...target, ...next } : target);
    change(after, `Set ${index + 1} is ${countOf(after[index].reps, 'rep')}, ${loadText(after[index].kg, unit)}.`);
  };
  const add = () => {
    haptic('selection');
    grown.current = true;
    choose(targets.length);
    change([...targets, { ...targets[targets.length - 1] }], `${countOf(targets.length + 1, 'set')} now.`);
  };
  const differ = targets.some(target => target.reps !== targets[shown].reps || target.kg !== targets[shown].kg);
  return (
    <View onLayout={event => setRoom(event.nativeEvent.layout.width)}>
      <View style={s.words}>
        <View style={s.count}>
          <Txt role="strong">{countOf(targets.length, 'set')}</Txt>
          <Txt role="small" tone="muted">Tap a set to change it</Txt>
        </View>
        {targets.length < sets.most && <Button kind="plain" icon="plus" label="Add a set" onPress={add} style={[s.add, large && s.under]} />}
      </View>
      <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => { if (grown.current) { grown.current = false; strip.current?.scrollToEnd({ animated: !reduced }); } }}
        contentContainerStyle={[s.strip, { paddingHorizontal: gutter }]} style={{ marginHorizontal: -gutter }}>
        {targets.map((target, i) => {
          const on = at === i, load = loadText(target.kg, unit);
          return (
            <Rise key={i} index={i} from="side">
              <Tap depth={0.96} accessibilityLabel={`Set ${i + 1}, ${countOf(target.reps, 'rep')}, ${load}`} accessibilityHint="Opens the reps and weight of this set"
                accessibilityState={{ expanded: on }} {...webChoice('button', { expanded: on })} onPress={() => { haptic('selection'); choose(on ? undefined : i); }}
                style={[s.set, { width: third, paddingHorizontal: side }, { backgroundColor: on ? ground.panelOn : ground.soft, borderColor: on ? ground.action : ground.soft }]}>
                <Txt role="small" tone="muted">{`Set ${i + 1}`}</Txt>
                <Txt role="title">{countOf(target.reps, 'rep')}</Txt>
                <Txt role="small">{load}</Txt>
              </Tap>
            </Rise>
          );
        })}
      </ScrollView>
      <Fold fold={editor}>
        <Editor number={shown + 1} target={targets[shown]} weighted={move.weighted} unit={unit} put={next => put(shown, next)}
          same={differ ? () => {
            haptic('light');
            change(targets.map(() => ({ ...targets[shown] })), `Every set is ${countOf(targets[shown].reps, 'rep')}, ${loadText(targets[shown].kg, unit)}.`);
          } : undefined}
          remove={targets.length > sets.least ? () => {
            haptic('light');
            choose(undefined);
            change(targets.filter((_, i) => i !== shown), `${countOf(targets.length - 1, 'set')} now.`);
          } : undefined} />
      </Fold>
    </View>
  );
}

function Editor({ number, target, weighted, unit, put, same, remove }: {
  number: number; target: Target; weighted: boolean; unit: Profile['unit'];
  put(next: Partial<Target>): void; same?(): void; remove?(): void;
}) {
  const large = useLarge();
  const shown = displayLoad(target.kg, unit);
  // Held down, a button repeats. Only its first ticks are felt.
  const ticks = useRef({ at: 0, run: 0 });
  const feel = () => {
    const at = Date.now();
    ticks.current = { at, run: at - ticks.current.at < 200 ? ticks.current.run + 1 : 0 };
    if (ticks.current.run < 3) haptic('selection');
  };
  /** On to the next dumbbell, up or down, also from a weight between two. */
  const step = (way: 1 | -1) => {
    feel();
    const size = dumbbellStep(unit), next = (way > 0 ? Math.floor(shown / size) + 1 : Math.ceil(shown / size) - 1) * size;
    put({ kg: Math.min(kg.most, Math.max(kg.least, kgFromDisplay(Math.max(0, next), unit))) });
  };
  const count = (by: number) => { feel(); put({ reps: Math.min(reps.most, Math.max(reps.least, target.reps + by)) }); };
  return (
    <View style={s.editor}>
      <View style={[s.steppers, large && s.stack]}>
        <Stepper hold label={`Reps in set ${number}`} noun="reps" value={`${target.reps}`} spoken={countOf(target.reps, 'rep')}
          onLess={() => count(-1)} onMore={() => count(1)} lessOff={target.reps <= reps.least} moreOff={target.reps >= reps.most} />
        {weighted && (
          <Stepper hold label={target.kg ? `Weight in ${unit}` : 'Weight, bodyweight'} noun="weight" value={formatNumber(shown)} spoken={loadText(target.kg, unit)}
            onLess={() => step(-1)} onMore={() => step(1)} lessOff={target.kg <= kg.least} moreOff={target.kg >= kg.most} />
        )}
      </View>
      {(same || remove) && (
        <View style={s.actions}>
          {same && <Button kind="plain" label="Use for every set" onPress={same} />}
          {remove && <Button kind="plain" label={`Remove set ${number}`} onPress={remove} />}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  words: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: d.gap.md },
  add: { paddingRight: 0 },
  under: { paddingLeft: 0 },
  count: { flexShrink: 1 },
  strip: { gap: d.gap.sm, paddingVertical: d.gap.sm },
  set: { minHeight: p.set.height, justifyContent: 'center', gap: d.gap.hair, borderRadius: d.round.md, borderWidth: d.gap.hair },
  editor: { paddingTop: d.gap.sm },
  steppers: { flexDirection: 'row', gap: d.gap.xl },
  stack: { flexDirection: 'column', alignItems: 'stretch', gap: d.gap.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: d.gap.md },
});
