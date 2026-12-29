// The first workout, opened only through the confirmation. The figure keeps moving while a set is logged. In a rest it
// stands and breathes, and the light in the worked muscles fades as they recover. At the end everything trained lights.
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { choicesFor, coachOn, payoffOf, RED_FLAGS, restOf, swapTo, weightOf, workoutOf } from './model';
import { loadOf, nextWords, SetEditor } from './plan';
import { recordOf, todayOf, trainedOf } from './scene';
import type { StepProps } from './steps';
import { pace, size, space } from './tokens';
import { Act, Button, Chip, Help, Mark, Option, RoundButton, s, Settle, Sheet, T, useLook } from './ui';

const TICK = 250, LONGER = 15;
export function WorkoutScreen({ answers, answer, view, setView, words, onLeave, onLook, go }: StepProps & { words: number; onLeave: () => void; onLook: () => void }) {
  const { p, calm, id, large } = useLook(), insets = useSafeAreaInsets(), w = todayOf(answers, view), i = Math.min(view.part, w.parts.length - 1), part = w.parts[i], sets = part?.sets.length ?? 0, resting = view.rest !== null;
  const [help, setHelp] = useState<'menu' | 'unwell' | 'swap' | 'coach' | null>(null), [asked, setAsked] = useState('feel'), [history, setHistory] = useState(false);
  const keys = w.parts.flatMap((x) => x.sets.map((y) => y.key)), logs = view.log.filter((x) => keys.includes(x)), trained = trainedOf(answers, view), payoff = payoffOf(answers, trained, view.log);
  const record = recordOf(view), missed = workoutOf('A', answers).parts.filter((x) => !x.sets.some((y) => view.log.includes(y.key)));
  const lastMove = w.parts.find((x) => x.sets.some((y) => y.key === logs[logs.length - 1]))?.move, restSeconds = lastMove ? restOf(lastMove, answers) : 60;
  const done = (x: { sets: readonly { key: string }[] }) => x.sets.filter((y) => view.log.includes(y.key)).length;
  const isResting = resting && !help, restNow = useLatest(view.rest);
  useEffect(() => {
    if (!isResting) return undefined;
    const id = setInterval(() => { const left = Math.max(0, (restNow.current ?? 0) - TICK / 1000 / restSeconds); setView({ rest: left > 0 ? left : null }); }, TICK);
    return () => clearInterval(id);
  }, [isResting, restSeconds, setView]);
  // The end: the figure turns once round and lights each movement's muscles in the order they were trained.
  useEffect(() => {
    if (!view.finished || view.lit > trained.length) return undefined;
    const id = setTimeout(() => setView({ lit: calm ? trained.length + 1 : view.lit + 1 }), calm ? 0 : view.lit === trained.length ? pace.finish * 2 : pace.finish); return () => clearTimeout(id);
  }, [calm, setView, view.finished, view.lit, trained.length]);
  if (!part) return null;
  const log = () => {
    const entry = part.sets[view.set]; if (!entry) return;
    if (view.log.includes(entry.key)) { const open = part.sets.findIndex((x) => !view.log.includes(x.key)); if (open >= 0) setView({ set: open }); else step(1); return; }
    const all = [...new Set([...view.log, entry.key])], lastSet = view.set + 1 >= sets, over = keys.every((x) => all.includes(x));
    const weight = part.move.load === 'light' ? weightOf(part, view.set, answers) : null, did = { ...view.did, [entry.key]: { name: part.move.name, says: `${entry.reps} ${part.move.hold ? 'seconds' : 'reps'}${weight ? ` with ${weight} ${answers.units}` : ''}` } };
    if (over) { setView({ log: all, did, finished: true, lit: 0, rest: null }); return; }
    const nextOpen = lastSet ? w.parts.findIndex((x, k) => k !== i && x.sets.some((y) => !all.includes(y.key)) && k > i) : i, to = nextOpen < 0 ? w.parts.findIndex((x) => x.sets.some((y) => !all.includes(y.key))) : nextOpen;
    setView({ log: all, did, rest: 1, part: to, set: Math.max(0, w.parts[to].sets.findIndex((x) => !all.includes(x.key))) });
  };
  const finish = () => { setHelp(null); setView({ finished: true, lit: 0, rest: null }); };
  const leaveOut = () => {
    const parts = w.parts.filter((x) => x.slot !== part.slot), open = parts.findIndex((x) => x.sets.some((y) => !view.log.includes(y.key)));
    setHelp(null);
    // Nothing else is left to do: end with what was done, or go back to the plan when nothing was.
    if (open < 0) { if (trained.length) setView({ finished: true, lit: 0, rest: null }); else { setView({ skipped: [], part: 0, set: 0, rest: null }); onLeave(); } return; }
    setView({ skipped: [...view.skipped, part.slot], part: open, set: parts[open].sets.findIndex((y) => !view.log.includes(y.key)), rest: null });
  };
  const bringBack = () => { const slot = view.skipped[view.skipped.length - 1], k = workoutOf('A', answers).parts.filter((x) => !view.skipped.includes(x.slot) || x.slot === slot).findIndex((x) => x.slot === slot); setView({ skipped: view.skipped.slice(0, -1), part: Math.max(0, k), set: 0, rest: null }); };
  const leftOut = view.skipped.length ? workoutOf('A', answers).parts.find((x) => x.slot === view.skipped[view.skipped.length - 1]) : undefined;
  const undoLast = () => {
    const every = workoutOf('A', answers).parts, key = [...view.log].reverse().find((x) => every.some((y) => y.sets.some((z) => z.key === x))), slot = every.find((x) => x.sets.some((y) => y.key === key))?.slot; if (!key || !slot) return;
    const skipped = view.skipped.filter((x) => x !== slot), parts = every.filter((x) => !skipped.includes(x.slot)), k = parts.findIndex((x) => x.slot === slot);
    setView({ log: view.log.filter((x) => x !== key), skipped, rest: null, finished: false, part: k, set: parts[k].sets.findIndex((y) => y.key === key) });
  };
  const step = (by: number) => { const to = Math.max(0, Math.min(w.parts.length - 1, i + by)), open = w.parts[to].sets.findIndex((x) => !view.log.includes(x.key)); setView({ part: to, set: Math.max(0, open), rest: null }); };
  const left = Math.ceil((view.rest ?? 0) * restSeconds);
  const set = part.sets[view.set], unit = part.move.hold ? 'seconds' : 'reps', logged = logs.length, allLogged = part.sets.every((x) => view.log.includes(x.key));
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none" testID="on18-workout-screen">
      <View style={{ height: insets.top }} pointerEvents="none" />
      <View style={o.head}>
        <RoundButton icon="arrow-left" label="Leave the workout" onPress={onLeave} testID="on18-leave" />
        <View style={o.marks} accessibilityRole="tablist" accessibilityLabel="Movements">{w.parts.map((x, k) => (
          <Pressable key={x.slot} accessibilityRole="tab" accessibilityState={{ selected: k === i && !view.finished }} accessibilityLabel={`${x.move.name}, ${done(x)} of ${x.sets.length} sets logged`} onPress={() => step(k - i)} style={o.markTarget}>
            <View style={o.steps}>{x.sets.map((y) => <View key={y.key} style={[o.bar, { backgroundColor: view.log.includes(y.key) ? p.lit : p.edge }, k === i && !view.finished && o.barNow]} />)}</View>
          </Pressable>))}</View>
        <Pressable accessibilityRole="switch" accessibilityState={{ checked: id === 'clear' }} accessibilityLabel="Easier to see" onPress={onLook} testID="on18-look" style={({ pressed }) => [s.round, pressed && { backgroundColor: p.pressed }]}><T role="strong" maxFontSizeMultiplier={1.2}>Aa</T></Pressable>
        {view.finished ? null : <Help label="Something is not right, or a question" onPress={() => setHelp('menu')} testID="on18-pause" />}
      </View>
      <View style={s.fill} pointerEvents="none" />
      <View style={{ height: words, paddingBottom: Math.max(insets.bottom, space.m) }}>
        {view.finished ? (
          <View style={o.body}>
            <ScrollView style={[s.fill, s.fade]} contentContainerStyle={o.gap} showsVerticalScrollIndicator={false}>
              <T role="title" accessibilityRole="header">First workout, done</T>
              {payoff ? <T role="body">{payoff.says}</T> : null}
              <View style={o.list}>{record.map((x, k) => <Trained key={x.name} on={k < view.lit} name={x.name} says={`${x.sets.length} ${x.sets.length === 1 ? 'set' : 'sets'}`} />)}</View>
              <T role="body"><T role="strong">Next: </T>{nextWords(answers)}. Some soreness until then is common, and it passes.</T>
              <Act label="Undo the last set" onPress={undoLast} testID="on18-undo-set" />
            </ScrollView>
            <Button label="See it in your history" onPress={() => setHistory(true)} testID="on18-history" />
          </View>
        ) : (
          <View style={o.body}>
            <ScrollView style={[s.fill, s.fade]} contentContainerStyle={o.gap} showsVerticalScrollIndicator={false}>
              <Settle on={`${part.slot}${resting}`} style={o.gap}>
                <T role="title" accessibilityRole="header">{resting ? 'Rest' : part.move.name}</T>
                {leftOut && !resting ? <View style={[s.wrap, o.leftOut]}><T role="small" tone="soft">{leftOut.move.name} is left out today.</T><Act label="Undo" spoken={`Bring back ${leftOut.move.name}`} onPress={bringBack} testID="on18-bring-back" /></View> : null}
                {resting || large ? null : <T role="body" tone="soft">{part.move.cues.join('. ')}.{part.move.shownNote ? ` ${part.move.shownNote}` : ''}</T>}
              </Settle>
              {resting ? (
                <>
                  <View style={[o.rest, large && o.restTall]}><T role="figure" accessibilityLabel={`${left} seconds of rest left`} numberOfLines={1}>{left} s</T><Button kind="quiet" label="15 seconds more" onPress={() => setView({ rest: (view.rest ?? 0) + LONGER / restSeconds })} testID="on18-longer" style={o.slim} /></View>
                  <T role="body" tone="soft">Breathe out slowly. The light fades as those muscles recover.</T>
                  <T role="body"><T role="strong">Next: </T>{part.move.name.toLowerCase()}, set {view.set + 1} of {sets}. {set?.reps} {unit}, {loadOf(part, answers)}.</T>
                  <Act label="Undo the last set" onPress={undoLast} testID="on18-undo-set" />
                </>
              ) : <><SetEditor part={part} answers={answers} answer={answer} chosen={view.set} onChoose={(n) => setView({ set: n })} logged={view.log} />{large ? <T role="body" tone="soft">{part.move.cues.join('. ')}.{part.move.shownNote ? ` ${part.move.shownNote}` : ''}</T> : null}</>}
            </ScrollView>
            <View style={o.acts}>
              <RoundButton icon="chevron-left" label="Previous movement" onPress={() => step(-1)} testID="on18-prev" />
              <Button label={resting ? 'I am ready' : allLogged ? 'Next movement' : view.log.includes(set?.key ?? '') ? 'Next set' : `Log set ${view.set + 1}`} onPress={() => (resting ? setView({ rest: null }) : log())} style={s.fill} testID="on18-log" />
              <RoundButton icon="chevron-right" label="Next movement" onPress={() => step(1)} testID="on18-next-part" />
            </View>
          </View>
        )}
      </View>
      {help === 'menu' ? <Sheet title="Paused" onClose={() => setHelp(null)} testID="on18-paused"><T role="body" tone="soft">Take your time. Nothing runs while this is open.</T><Button kind="quiet" label="I do not feel well" onPress={() => setHelp('unwell')} testID="on18-unwell" /><Button kind="quiet" label="This movement is not right for me" onPress={() => setHelp('swap')} testID="on18-not-working" /><Button kind="quiet" label="Ask the coach" onPress={() => setHelp('coach')} testID="on18-coach" />{trained.length ? <Button kind="quiet" label="Finish here" onPress={finish} testID="on18-finish" /> : null}</Sheet> : null}
      {help === 'coach' ? <Sheet title={part.move.name} onClose={() => setHelp(null)} footer={<Button label="Back to the set" onPress={() => setHelp(null)} />}><View style={s.wrap} accessibilityRole="radiogroup">{coachOn(part.move, answers).map((x) => <Chip key={x.id} label={x.ask} on={asked === x.id} onPress={() => setAsked(x.id)} testID={`on18-ask-${x.id}`} />)}</View><Settle on={asked}><T role="body" accessibilityLiveRegion="polite">{coachOn(part.move, answers).find((x) => x.id === asked)?.says}</T></Settle><T role="small" tone="soft">Answers come from your plan’s own notes. This preview has no live coach.</T></Sheet> : null}
      {help === 'unwell' ? <Sheet title="Stop here for now" onClose={() => setHelp(null)} footer={<Button label="End the workout" onPress={() => { setHelp(null); onLeave(); }} />}><T role="body">Sit down and let your breathing settle. What you logged is kept.</T><T role="strong">Call 911 or go to an emergency department for any one of these:</T>{RED_FLAGS.map((x) => <T key={x} role="body">{x}</T>)}<T role="small" tone="soft">form can’t assess symptoms. If you’re unsure, contact a clinician.</T></Sheet> : null}
      {help === 'swap' ? <Sheet title="Use another version" onClose={() => setHelp(null)}><View accessibilityRole="radiogroup">{choicesFor(part.slot, answers).map((x) => <Option key={x.id} label={x.name} on={x.id === part.move.id} onPress={() => { answer(swapTo(answers, part.slot, x.id)); setHelp(null); }} />)}</View><Button kind="quiet" label="Leave this movement out today" onPress={leaveOut} testID="on18-leave-out" /></Sheet> : null}
      {history ? <Sheet title="Your history" onClose={() => setHistory(false)} footer={<Button label="Back to my plan" onPress={() => { setHistory(false); go('plan', -1); }} />}><T role="heading">Today, workout A: {w.name.toLowerCase()}</T>{record.map((x) => <View key={x.name}><T role="strong">{x.name}</T><T role="body" tone="soft">{x.sets.join(', ')}</T></View>)}{missed.length ? <T role="body" tone="soft">Not today: {missed.map((x) => x.move.name.toLowerCase()).join(', ')}. They come round again.</T> : null}<T role="small" tone="soft">Preview only. Nothing was saved.</T></Sheet> : null}
    </View>
  );
}
/** One movement in the closing list. It lights in the same moment as its muscles on the figure. */
function Trained({ on, name, says }: { on: boolean; name: string; says: string }) {
  return <View style={o.trained}><Mark on={on} /><T role="strong" style={s.fill}>{name}</T><T role="body" tone="soft">{says}</T></View>;
}
function useLatest<V>(value: V) { const ref = useRef(value); ref.current = value; return ref; }

const o = StyleSheet.create({
  head: { minHeight: size.header, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.s, gap: space.s }, marks: { flex: 1, flexDirection: 'row', alignItems: 'center' }, markTarget: { flex: 1, minHeight: size.target, paddingHorizontal: space.xs, justifyContent: 'center' },
  steps: { flexDirection: 'row', alignItems: 'center', gap: space.hair }, bar: { flex: 1, height: size.gripLine, borderRadius: size.gripLine }, barNow: { height: size.gripLine * 2 }, body: { flex: 1, paddingHorizontal: space.xl, gap: space.s }, gap: { gap: space.m, paddingBottom: size.fade }, acts: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  leftOut: { alignItems: 'center' }, restTall: { flexDirection: 'column', alignItems: 'flex-start' }, rest: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.m }, slim: { minHeight: size.target, paddingHorizontal: space.l, paddingVertical: space.s }, list: { gap: space.s }, trained: { flexDirection: 'row', alignItems: 'center', gap: space.m },
});
