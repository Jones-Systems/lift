import React from 'react';
import { ScrollView, View } from 'react-native';
import { kgFromDisplay } from '../../features/training/model';
import type { Entry, Move, Unit } from '../port';
import { nextLoad, shownLoad } from './load';
import { displayNumber } from '../wheel/model';
import { Icon } from './Icon';
import { Pop, Squeeze } from './motion';
import { planStyle as p, step } from './plan.tokens';
import { Unroll } from './PlanMotion';
import { loadText, type SetTarget } from './store';
import { color, s } from './tokens';
import { Action, T, useLayout } from './ui';

/** Big keys need the full width on a narrow phone or with larger text. */
function useStacked() {
  const { large, width } = useLayout();
  return large || width < 385;
}
function Stepper({ label, value, suffix, min, max, by, change }: {
  label: string; value: number; suffix: string; min: number; max: number; by: number; change(value: number): void;
}) {
  const key = (sign: 1 | -1) => {
    const off = sign < 0 ? value <= min : value >= max;
    return <Squeeze accessibilityRole="button" accessibilityLabel={(sign > 0 ? 'More ' : label === 'reps' ? 'Fewer ' : 'Less ') + label} accessibilityState={{ disabled: off }} aria-disabled={off}
      disabled={off} onPress={() => change(Math.min(max, Math.max(min, nextLoad(value, by, sign))))} style={p.stepKey}>
      <Icon name={sign < 0 ? 'minus' : 'plus'} tint={off ? color.plan : color.action} />
    </Squeeze>;
  };
  return <View style={[p.stepper, useStacked() && p.stepperLarge]} testID={'stepper-' + label}>
    {key(-1)}
    <Pop mark={value} style={p.stepValue}>
      <T kind="action" accessibilityLiveRegion="polite" style={[s.tabular, s.centered]}>{displayNumber(value)}</T>
      <T kind="caption" style={[s.muted, s.centered]}>{suffix}</T>
    </Pop>
    {key(1)}
  </View>;
}

const describe = (set: SetTarget, unit: Unit) => `${set.reps} reps, ${loadText(set.kg, unit)}`;
/** Every set of one exercise, sideways. Tapping one opens its reps and weight right below. */
export function PlanSets({ move, targets, unit, logged, chosen, choose, change, add, remove, fixed, drawer, undo }: {
  move: Move; targets: SetTarget[]; unit: Unit; logged: Entry[]; chosen: number | null; choose(index: number | null): void;
  change(targets: SetTarget[]): void; add?: () => void; remove?: (index: number) => void;
  /** Why the numbers cannot change here, if they cannot. */
  fixed?: string; /** Takes back the last change to these sets. */ undo?: { text: string; run(): void }; drawer?: React.RefObject<View | null>;
}) {
  const stacked = useStacked();
  const target = chosen === null ? undefined : targets[chosen];
  const patch = (next: Partial<SetTarget>) => change(targets.map((set, i) => i === chosen ? { ...set, ...next } : set));
  const same = targets.every(set => set.reps === target?.reps && set.kg === target?.kg);
  return <View>
    <View style={p.sectionHead}>
      <T kind="label">Sets</T>
      {undo ? <View style={p.news}><T kind="small" accessibilityLiveRegion="polite" style={s.muted}>{undo.text}</T>
        <Action kind="link" icon="replay" label="Undo" onPress={undo.run} style={p.newsKey} /></View>
        : <T kind="small" style={[s.muted, s.shrink]}>{fixed ?? (target ? 'Changing set ' + (chosen! + 1) : 'Tap a set to change it')}</T>}
    </View>
    <ScrollView horizontal style={[p.bleedIn, s.fit]} contentContainerStyle={p.sideways} showsHorizontalScrollIndicator={false}>
      {targets.map((plan, i) => {
        const done = logged.find(entry => entry.number === i + 1);
        const set = done ? { reps: done.reps ?? 0, kg: move.kg === null ? null : done.kg } : plan;
        const on = i === chosen, ink = on && s.white;
        const words = <>
          <View style={[p.chipBack, !!done && p.chipDone, on && p.chipOn]} />
          <View style={s.inline}>
            {done && <Icon name="check" size={14} tint={color.limeInk} />}
            <T kind="small" style={ink || (done ? undefined : s.muted)}>Set {i + 1}</T>
          </View>
          <Pop mark={set.reps + '/' + set.kg}><T kind="label" style={ink}>{set.kg === null ? set.reps + ' reps' : `${loadText(set.kg, unit)} × ${set.reps}`}</T></Pop>
        </>;
        const label = `Set ${i + 1} of ${targets.length}. ${describe(set, unit)}${done ? '. Done' : ''}`;
        return fixed ? <View key={i} accessible accessibilityLabel={label} style={p.chip}>{words}</View>
          : <Squeeze key={i} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded: on, selected: on }} aria-expanded={on}
            onPress={() => choose(on ? null : i)} style={p.chip}>{words}</Squeeze>;
      })}
      {!fixed && add && targets.length < step.setMax && <Squeeze accessibilityRole="button" accessibilityLabel="Add a set" onPress={add} style={p.addSet}>
        <View style={[p.chipBack, p.addSetBack]} />
        <View style={p.addMark}><Icon name="plus" tint={color.action} /></View><T kind="small" style={s.accent}>Set</T>
      </Squeeze>}
    </ScrollView>
    {target && !fixed && <Unroll key={chosen}><View ref={drawer} collapsable={false}>
      <View style={[p.steppers, stacked && p.steppersLarge]}>
        <Stepper label="reps" suffix="reps" value={target.reps} min={1} max={step.repMax} by={1} change={reps => patch({ reps })} />
        {target.kg === null ? <View style={p.still}><T style={s.muted}>Bodyweight</T></View>
          : <Stepper label="weight" suffix={unit} value={shownLoad(target.kg, unit)} min={step.loadMin[unit]} max={step.loadMax} by={step[unit]}
            change={value => patch({ kg: kgFromDisplay(value, unit) })} />}
      </View>
      {targets.length > 1 && <View style={p.links}>
        {!same && <Action kind="chip" icon="check" label="Same for all sets" onPress={() => change(targets.map(() => target))} />}
        {remove && <Action kind="chip" icon="trash" label={'Remove set ' + (chosen! + 1)} onPress={() => remove(chosen!)} />}
      </View>}
    </View></Unroll>}
  </View>;
}
