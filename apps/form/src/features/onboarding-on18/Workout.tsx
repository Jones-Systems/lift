// The first workout, opened only through the confirmation. The figure keeps moving while a set is logged. In a rest it
// stands and breathes, and the light in the worked muscles fades as they recover. At the end everything trained lights.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MUSCLE, RED_FLAGS, choicesFor, workoutOf } from './model';
import type { Group } from './figure/stageProps';
import { loadOf } from './plan';
import type { StepProps } from './steps';
import { size, space } from './tokens';
import { Act, Button, Option, RoundButton, s, Settle, Sheet, T, useLook } from './ui';

const REST_SECONDS = 60, TICK = 250;
export function WorkoutScreen({ answers, answer, view, setView, words, onLeave, go }: StepProps & { words: number; onLeave: () => void }) {
  const { p } = useLook(), insets = useSafeAreaInsets(), w = workoutOf('A', answers), i = Math.min(view.part, w.parts.length - 1), part = w.parts[i], sets = part?.sets.length ?? 0, resting = view.rest !== null;
  const [help, setHelp] = useState<'menu' | 'unwell' | 'swap' | null>(null), [history, setHistory] = useState(false);
  const total = w.parts.reduce((n, x) => n + x.sets.length, 0), done = (k: number) => w.parts[k].sets.filter((x) => view.log.includes(x.key)).length;
  const isResting = resting && !help, restNow = useLatest(view.rest);
  useEffect(() => {
    if (!isResting) return undefined;
    const id = setInterval(() => { const left = Math.max(0, (restNow.current ?? 0) - TICK / 1000 / REST_SECONDS); setView({ rest: left > 0 ? left : null }); }, TICK);
    return () => clearInterval(id);
  }, [isResting, setView]);
  if (!part) return null;
  const log = () => {
    const entry = part.sets[view.set]; if (!entry) return; const all = [...new Set([...view.log, entry.key])], lastSet = view.set + 1 >= sets, over = all.length >= total;
    if (over) { setView({ log: all, finished: true, rest: null }); return; }
    const nextOpen = lastSet ? w.parts.findIndex((x, k) => k !== i && x.sets.some((y) => !all.includes(y.key)) && k > i) : i, to = nextOpen < 0 ? w.parts.findIndex((x) => x.sets.some((y) => !all.includes(y.key))) : nextOpen;
    setView({ log: all, rest: 1, part: to, set: Math.max(0, w.parts[to].sets.findIndex((x) => !all.includes(x.key))) });
  };
  const undoLast = () => { const key = view.log[view.log.length - 1], k = w.parts.findIndex((x) => x.sets.some((y) => y.key === key)); if (k >= 0) setView({ log: view.log.slice(0, -1), rest: null, finished: false, part: k, set: w.parts[k].sets.findIndex((y) => y.key === key) }); };
  const step = (by: number) => { const to = Math.max(0, Math.min(w.parts.length - 1, i + by)), open = w.parts[to].sets.findIndex((x) => !view.log.includes(x.key)); setView({ part: to, set: Math.max(0, open), rest: null }); };
  const trained = [...new Set(w.parts.flatMap((x) => x.move.light.main))] as Group[], names = trained.map((g) => MUSCLE[g].name.toLowerCase());
  const set = part.sets[view.set], unit = part.move.hold ? 'seconds' : 'reps', logged = view.log.length;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none" testID="on18-workout-screen">
      <View style={{ height: insets.top }} pointerEvents="none" />
      <View style={o.head}>
        <RoundButton icon="arrow-left" label="Leave the workout" onPress={onLeave} testID="on18-leave" />
        <View style={o.marks} accessibilityRole="tablist" accessibilityLabel="Movements">{w.parts.map((x, k) => (
          <Pressable key={x.slot} accessibilityRole="tab" accessibilityState={{ selected: k === i }} accessibilityLabel={`${x.move.name}, ${done(k)} of ${x.sets.length} sets logged`} onPress={() => step(k - i)} style={o.markTarget}>
            <View style={[o.bar, { backgroundColor: p.track }, k === i && o.barNow]}><View style={[o.fill, { backgroundColor: p.lit, width: `${(done(k) / x.sets.length) * 100}%` }]} /></View>
          </Pressable>))}</View>
        <RoundButton icon="info" label="Something is not right" onPress={() => setHelp('menu')} testID="on18-pause" />
      </View>
      <View style={s.fill} pointerEvents="none" />
      <View style={{ height: words, paddingBottom: Math.max(insets.bottom, space.m) }}>
        {view.finished ? (
          <View style={o.body}>
            <Settle on="done" style={o.gap}><T role="title" accessibilityRole="header">First workout, done</T><T role="body">{logged} sets across {w.parts.length} movements. What is lit is what you trained: {names.slice(0, -1).join(', ')} and {names[names.length - 1]}.</T><T role="body" tone="soft">You may feel some of it tomorrow or the day after. That is common, and it passes.</T></Settle>
            <View style={s.fill} /><Button label="See it in your history" onPress={() => setHistory(true)} testID="on18-history" /><Button kind="plain" label="Undo the last set" onPress={undoLast} testID="on18-undo-set" />
          </View>
        ) : (
          <View style={o.body}>
            <Settle on={`${part.slot}${resting}`} style={o.gap}>
              <T role="title" accessibilityRole="header">{resting ? 'Rest' : part.move.name}</T>
              {resting ? <T role="body">Breathe out slowly. The light fades as those muscles recover. Next: {part.move.name.toLowerCase()}, set {view.set + 1}.</T> : <T role="body" tone="soft">{part.move.cues.join('. ')}.</T>}
            </Settle>
            <View style={s.fill} />
            {resting ? <T role="figure" accessibilityLabel={`${Math.ceil((view.rest ?? 0) * REST_SECONDS)} seconds of rest left`}>{Math.ceil((view.rest ?? 0) * REST_SECONDS)} s</T> : <T role="heading">Set {view.set + 1} of {sets}: {set?.reps} {unit}, {loadOf(part, answers)}</T>}
            {logged && resting ? <Act label="Undo the last set" onPress={undoLast} testID="on18-undo-set" /> : null}
            <View style={o.acts}>
              <RoundButton icon="chevron-left" label="Previous movement" onPress={() => step(-1)} testID="on18-prev" />
              <Button label={resting ? 'I am ready' : 'Log this set'} onPress={() => (resting ? setView({ rest: null }) : log())} style={s.fill} testID="on18-log" />
              <RoundButton icon="chevron-right" label="Next movement" onPress={() => step(1)} testID="on18-next-part" />
            </View>
          </View>
        )}
      </View>
      {help === 'menu' ? <Sheet title="What is not right?" onClose={() => setHelp(null)}><Option label="I do not feel well" on={false} onPress={() => setHelp('unwell')} testID="on18-unwell" /><Option label="This movement is not working for me" on={false} onPress={() => setHelp('swap')} testID="on18-not-working" /></Sheet> : null}
      {help === 'unwell' ? <Sheet title="Stop here for now" onClose={() => setHelp(null)} footer={<Button label="End the workout" onPress={() => { setHelp(null); onLeave(); }} />}><T role="body">Sit down and let your breathing settle. What you logged is kept.</T><T role="strong">Call 911 or go to an emergency department for any one of these:</T>{RED_FLAGS.map((x) => <T key={x} role="body">{x}</T>)}<T role="small" tone="soft">form can’t assess symptoms. If you’re unsure, contact a clinician.</T></Sheet> : null}
      {help === 'swap' ? <Sheet title="Use another version" onClose={() => setHelp(null)}>{choicesFor(part.slot, answers).map((x) => <Option key={x.id} label={x.name} on={x.id === part.move.id} onPress={() => { answer({ swaps: { ...answers.swaps, [part.slot]: x.id } }); setHelp(null); }} />)}<Button kind="quiet" label="Leave this movement out today" onPress={() => { setHelp(null); step(i === w.parts.length - 1 ? -1 : 1); }} /></Sheet> : null}
      {history ? <Sheet title="Today" onClose={() => setHistory(false)} footer={<Button label="Back to my plan" onPress={() => { setHistory(false); go('plan', -1); }} />}><T role="heading">Workout A: {w.name.toLowerCase()}</T>{w.parts.map((x) => <View key={x.slot}><T role="strong">{x.move.name}</T><T role="body" tone="soft">{x.sets.filter((y) => view.log.includes(y.key)).map((y) => `${y.reps} ${x.move.hold ? 'seconds' : 'reps'}`).join(', ') || 'Left out'}</T></View>)}<T role="small" tone="soft">Preview only. Nothing was saved.</T></Sheet> : null}
    </View>
  );
}
function useLatest<V>(value: V) { const ref = useRef(value); ref.current = value; return ref; }

const o = StyleSheet.create({
  head: { minHeight: size.header, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.s, gap: space.s }, marks: { flex: 1, flexDirection: 'row', gap: space.xs, alignItems: 'center' }, markTarget: { flex: 1, minHeight: size.target, justifyContent: 'center' },
  bar: { height: size.gripLine, borderRadius: size.gripLine, overflow: 'hidden' }, barNow: { height: size.gripLine * 2 }, fill: { height: size.gripLine * 2 }, body: { flex: 1, paddingHorizontal: space.xl, gap: space.s }, gap: { gap: space.s }, acts: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
});
