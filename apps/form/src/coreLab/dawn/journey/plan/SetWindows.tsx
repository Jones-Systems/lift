import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { tokens as v3 } from '../../../../features/shared/editions.tokens';
import { haptic } from '../../../../features/shared/motion';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { webChoice } from '../../../../features/shared/webChoice';
import { displayLoad, formatNumber, kgFromDisplay } from '../../../../features/training/model';
import type { Move, Profile } from '../../../contract';
import { countOf, dumbbellStep, loadText, targetsOf, type Target } from '../model';
import { hop, Rise, Tap } from '../motion';
import { Button, d, light, Stepper, theme, Txt, useLarge } from '../ui';
import { Fold, Hop, Leaf, useFold } from './paper';

const reps = { least: 1, most: 100 }, kg = { least: 0, most: 500 }, sets = { least: 1, most: 6 };

/** The sun in a set's window stands higher when the set asks for more than its neighbours. */
function WindowSun({ level, on, large }: { level: number; on: boolean; large: boolean }) {
  const reduced = useReduceMotion();
  const up = useSharedValue(reduced ? level : 0);
  useEffect(() => { up.value = reduced ? level : withSpring(level, hop); }, [level, reduced, up]);
  useEffect(() => () => cancelAnimation(up), [up]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * d.plan.window.height }] }));
  return <Animated.View pointerEvents="none" style={[s.sun, large && s.sunLarge, { backgroundColor: on ? light.sun : light.glow }, motion]} />;
}

function SetWindow({ number, target, unit, level, on, large, press }: {
  number: number; target: Target; unit: Profile['unit']; level: number; on: boolean; large: boolean; press(): void;
}) {
  const load = loadText(target.kg, unit);
  return (
    <Tap depth={0.94} accessibilityLabel={`Set ${number}, ${countOf(target.reps, 'rep')}, ${load}`} accessibilityHint="Opens the reps and weight of this set"
      accessibilityState={{ expanded: on }} {...webChoice('button', { expanded: on })} onPress={press}
      style={[s.window, large && s.windowLarge, on && s.windowOn]}>
      <View style={[s.sky, large && s.windowLarge]}><WindowSun level={level} on={on} large={large} /></View>
      <Txt role="small">{`Set ${number}`}</Txt>
      <Hop on={target.reps}><Txt role="big" center>{target.reps}</Txt></Hop>
      <Txt role="small">{target.reps === 1 ? 'rep' : 'reps'}</Txt>
      <Hop on={target.kg}><Txt role="small" center style={s.load}>{load}</Txt></Hop>
    </Tap>
  );
}

/** Every set of a movement in a sideways row of small windows. Tap one to change its reps and weight. */
export function SetWindows({ move, unit, change }: { move: Move; unit: Profile['unit']; change(targets: Target[]): void }) {
  const large = useLarge();
  const targets = targetsOf(move);
  const reduced = useReduceMotion();
  const [chosen, choose] = useState<number>();
  const at = chosen !== undefined && chosen < targets.length ? chosen : undefined;
  const editor = useFold(at !== undefined);
  // The editor keeps showing its last set while it folds away.
  const last = useRef(0);
  if (at !== undefined) last.current = at;
  const shown = Math.min(last.current, targets.length - 1);
  const strip = useRef<ScrollView>(null);
  const grown = useRef(false);
  const effort = targets.map(target => target.reps * (target.kg || 1));
  const hardest = Math.max(...effort);
  const put = (index: number, next: Partial<Target>) => change(targets.map((target, i) => i === index ? { ...target, ...next } : target));
  const add = () => {
    haptic('selection');
    grown.current = true;
    choose(targets.length);
    change([...targets, { ...targets[targets.length - 1] }]);
  };
  return (
    <View>
      <View style={s.words}>
        <View style={s.count}>
          <Txt role="strong">{countOf(targets.length, 'set')}</Txt>
          <Txt role="small" tone="muted">Tap a set to change it</Txt>
        </View>
        {targets.length < sets.most && <Button kind="soft" icon="plus" label="Add a set" onPress={add} style={s.add} />}
      </View>
      <ScrollView ref={strip} onContentSizeChange={() => { if (grown.current) { grown.current = false; strip.current?.scrollToEnd({ animated: !reduced }); } }} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.strip} style={s.bleed}>
        {targets.map((target, i) => (
          <Rise key={i} index={i} tilt={i % 2 ? -1.5 : 1.5} distance={d.gap.xl}>
            <SetWindow number={i + 1} target={target} unit={unit} on={at === i} large={large} level={0.3 + 0.42 * (effort[i] / hardest) ** 2}
              press={() => { haptic('selection'); choose(at === i ? undefined : i); }} />
          </Rise>
        ))}
      </ScrollView>
      <Fold fold={editor}>
        <Leaf at={0} style={s.editor}>
          <SetEditor number={shown + 1} target={targets[shown]} weighted={move.weighted} unit={unit}
            put={next => put(shown, next)}
            same={targets.some(target => target.reps !== targets[shown].reps || target.kg !== targets[shown].kg)
              ? () => { haptic('light'); change(targets.map(() => ({ ...targets[shown] }))); } : undefined}
            remove={targets.length > sets.least ? () => { haptic('light'); choose(undefined); change(targets.filter((_, i) => i !== shown)); } : undefined} />
        </Leaf>
      </Fold>
    </View>
  );
}

function SetEditor({ number, target, weighted, unit, put, same, remove }: {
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
    <>
      <View style={s.steppers}>
        <View style={[s.stepper, large && s.stepperLarge]}>
          <Stepper hold label={`Set ${number} reps`} noun="reps" value={`${target.reps}`} spoken={countOf(target.reps, 'rep')}
            onLess={() => count(-1)} onMore={() => count(1)} lessOff={target.reps <= reps.least} moreOff={target.reps >= reps.most} />
        </View>
        {weighted && (
          <View style={[s.stepper, large && s.stepperLarge]}>
            <Stepper hold label={target.kg ? `Weight in ${unit}` : 'Weight · bodyweight'} noun="weight" value={formatNumber(shown)} spoken={loadText(target.kg, unit)}
              onLess={() => step(-1)} onMore={() => step(1)} lessOff={target.kg <= kg.least} moreOff={target.kg >= kg.most} />
          </View>
        )}
      </View>
      {(same || remove) && (
        <View style={s.actions}>
          {same && <Button kind="plain" label="Use for every set" onPress={same} />}
          {remove && <Button kind="plain" icon="minus" label={`Remove set ${number}`} onPress={remove} />}
        </View>
      )}
    </>
  );
}

const arch = { borderTopLeftRadius: d.round.full, borderTopRightRadius: d.round.full, borderBottomLeftRadius: d.round.sm, borderBottomRightRadius: d.round.md };
const s = StyleSheet.create({
  words: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: d.gap.md, rowGap: d.gap.xs, minHeight: d.touch },
  count: { flexShrink: 1 },
  bleed: { marginHorizontal: -d.gap.lg },
  strip: { gap: d.gap.sm, paddingHorizontal: d.gap.lg, paddingTop: d.gap.sm, paddingBottom: d.gap.xs },
  window: { ...arch, width: d.plan.window.width, minHeight: d.plan.window.height, alignItems: 'center', justifyContent: 'flex-end', paddingTop: d.gap.lg, paddingBottom: d.gap.sm, borderWidth: d.gap.hair, borderColor: v3.color.transparent },
  windowLarge: { width: d.plan.window.width * 2, borderTopLeftRadius: d.plan.window.width, borderTopRightRadius: d.plan.window.width },
  windowOn: { borderColor: theme.action },
  sky: { ...StyleSheet.absoluteFill, ...arch, overflow: 'hidden', backgroundColor: light.sky, alignItems: 'center' },
  sun: { position: 'absolute', top: 0, width: d.plan.window.sun, height: d.plan.window.height * 2, borderRadius: d.plan.window.sun },
  sunLarge: { width: d.plan.window.sun * 2 },
  load: { fontFamily: theme.bold },
  add: { minHeight: d.touch },
  editor: { paddingTop: d.gap.md },
  steppers: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: d.gap.md },
  stepper: { flexGrow: 1, flexBasis: v3.size.pt68 * 2, minWidth: v3.size.pt68 * 2, maxWidth: d.plan.day * 1.4 },
  stepperLarge: { flexBasis: '100%', maxWidth: '100%' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: d.gap.md },
});
