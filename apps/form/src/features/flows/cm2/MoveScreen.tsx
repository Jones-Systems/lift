// One movement on one deep tone. Looking and doing share the screen, so the person stays put when you start.
// The log keeps its place at the foot: nothing above it can push it.
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useReduceMotion } from '../../shared/motionProvider';
import { Stepper } from './Composer';
import { ME, MOVES, setsOf, weightOf } from './data';
import { findMessage, itemsOf, nextSet, setsDone, type Flow, type Logged } from './model';
import type { Go, Send } from './nav';
import { Person } from './Person';
import { PlanLine } from './PlanLine';
import { color, radius, size, space, stroke } from './tokens';
import { Button, IconButton, Link, T, useScale } from './ui';

type Props = { id: string; training: boolean; s: Flow; send: Send; go: Go; top: number; bottom: number };
export function MoveScreen({ id, training, s, send, go, top, bottom }: Props) {
  const m = findMessage(s, id)!, a = m.attach, t = s.attempts[id], still = useReduceMotion(), { large } = useScale();
  const plan = training && t ? t.items : itemsOf(s, id), at = training && t ? t.at : 0, item = plan[at], info = MOVES[item.move], many = plan.length > 1;
  const [playing, setPlaying] = useState(!still), [live, setLive] = useState(false);
  const mine = m.from === ME, tip = a?.kind === 'exercise' ? a.tip : undefined, add = s.added[id];
  const said = a?.kind === 'question' ? (mine ? 'From your question.' : `From ${m.from}'s question.`) : `${m.from} shared ${setsOf(item)}.`;
  const seeDay = () => go({ at: 'day', day: add.day, from: { at: 'exercise', id } });
  return (
    <ScrollView style={v.screen} contentContainerStyle={[v.fill, { paddingTop: top, paddingBottom: bottom + space.s }]}>
      <View style={v.header}>
        <Link testID="back-to-chat" icon="chevron-left" tone="onDeep" label={large ? 'Chat' : 'Back to the chat'} a11y="Back to the chat" onPress={() => go({ at: 'chat' })} style={v.pad} />
        <View style={v.grow} />
        {live ? <Link testID="play" icon={playing ? 'pause' : 'play'} tone="onDeep" label={playing ? 'Pause' : 'Show it'} onPress={() => setPlaying(!playing)} style={v.pad} /> : null}
      </View>
      <View style={[v.person, large && v.personLarge]}><Person move={item.move} playing={playing} label={`A person doing a ${info.name.toLowerCase()}`} onLive={setLive} /></View>
      <View style={v.foot}>
        <View style={v.titleRow}>
          <View style={v.grow}>
            {many ? <T as="smallStrong" tone="onDeepSoft">{`${at + 1} of ${plan.length}`}</T> : null}
            <T as="title" tone="onDeep" heading>{info.name}</T>
          </View>
          {many ? (
            <>
              <IconButton testID="previous-move" name="chevron-left" tone={at ? 'onDeep' : 'onDeepSoft'} label="Previous exercise" onPress={() => { if (at) send({ do: 'goto', id, at: at - 1 }); }} />
              <IconButton testID="next-move" name="chevron-right" tone={at < plan.length - 1 ? 'onDeep' : 'onDeepSoft'} label="Next exercise" onPress={() => { if (at < plan.length - 1) send({ do: 'goto', id, at: at + 1 }); }} />
            </>
          ) : null}
        </View>
        {training && t ? <Log id={id} s={s} send={send} go={go} tip={tip ? `${m.from}: ${tip}` : info.cue} /> : (
          <>
            <T tone="onDeep">{`${said} ${tip ?? info.cue}`}</T>
            {/* Above the buttons, so they stay under your finger. */}
            {add ? <PlanLine deep day={add.day} onDay={seeDay} onChange={(day) => send({ do: 'add', id, day })} onUndo={() => send({ do: 'unadd', id })} /> : <T as="small" tone="onDeepSoft">{info.last === null ? 'Bodyweight, as you did it last time.' : `Starts at ${weightOf(info.last)}, what you used last time. You can change it.`}</T>}
            <View style={[v.acts, v.above]}>
              <Button testID="detail-try" kind="light" label={t && !t.done && setsDone(t) ? 'Continue' : 'Try it now'} onPress={() => { send({ do: 'start', id }); go({ at: 'train', id }); }} style={v.act} />
              <Button testID="detail-add" kind="deepOutline" icon={add ? 'check' : undefined} label={add ? 'In your plan' : 'Add to plan'} onPress={() => (add ? seeDay() : send({ do: 'add', id }))} style={v.act} />
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
}

function Log({ id, s, send, go, tip }: { id: string; s: Flow; send: Send; go: Go; tip: string }) {
  const t = s.attempts[id], item = t.items[t.at], done = t.sets[t.at], all = done.length >= item.sets, end = t.at === t.items.length - 1;
  const [now, setNow] = useState<Logged>(() => nextSet(t));
  useEffect(() => setNow(nextSet(t)), [t]);
  const boxes = Array.from({ length: Math.max(item.sets, done.length) }, (_, i) => done[i] as Logged | undefined);
  const finish = () => { send({ do: 'finish', id }); go({ at: 'chat' }); };
  return (
    <>
      <T tone="onDeep">{tip}</T>
      <View style={v.status}>
        <T as="smallStrong" tone="onDeepSoft" style={v.grow} live>{all ? `All ${done.length} sets logged` : `Set ${done.length + 1} of ${item.sets}`}</T>
        {done.length ? <Link testID="undo-set" icon="undo-2" tone="onDeep" label={`Undo set ${done.length}`} onPress={() => send({ do: 'unlog', id })} /> : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={v.setsBox} contentContainerStyle={v.sets}>
        {boxes.map((x, i) => (
          <View key={i} accessible accessibilityLabel={x ? `Set ${i + 1}: ${x.reps} reps, ${weightOf(x.weight)}` : `Set ${i + 1}, not done yet`} style={[v.set, x && v.setDone, i === done.length && v.setNow]}>
            <T as="smallStrong" tone="onDeep">{x ? `${x.reps} reps` : `Set ${i + 1}`}</T><T as="small" tone="onDeepSoft">{x ? weightOf(x.weight) : i === done.length ? 'Now' : 'To do'}</T>
          </View>
        ))}
      </ScrollView>
      <View style={v.acts}>
        <Stepper deep testID="reps" label="reps" value={now.reps} most={50} onChange={(reps) => setNow({ ...now, reps })} />
        {now.weight === null
          ? <Pressable testID="add-weight" accessibilityRole="button" accessibilityLabel="Bodyweight. Add weight" onPress={() => setNow({ ...now, weight: 5 })} style={v.body}><T as="smallStrong" tone="onDeep">Bodyweight</T><T as="small" tone="onDeepSoft">Add weight</T></Pressable>
          : <Stepper deep testID="weight" label="lb" value={now.weight} step={5} least={0} most={600} onChange={(weight) => setNow({ ...now, weight: weight === 0 ? null : weight })} />}
      </View>
      {all ? <Button testID="log" kind="light" label={end ? 'Finish' : `Next: ${MOVES[t.items[t.at + 1].move].name}`} onPress={() => (end ? finish() : send({ do: 'goto', id, at: t.at + 1 }))} />
        : <Button testID="log" kind="light" label={`Log set ${done.length + 1}`} onPress={() => send({ do: 'log', id, set: now })} />}
      <View style={v.after}>
        {all ? <Link testID="extra-set" tone="onDeep" icon="plus" label="One more set" onPress={() => send({ do: 'log', id, set: now })} />
          : setsDone(t) ? <Link testID="finish-early" tone="onDeep" label="Finish here" onPress={finish} />
          : <T as="small" tone="onDeepSoft">You can leave and come back to it.</T>}
      </View>
    </>
  );
}

const v = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.deep }, fill: { flexGrow: 1 }, grow: { flex: 1 },
  header: { minHeight: size.header, flexDirection: 'row', alignItems: 'center' }, pad: { paddingHorizontal: space.m },
  person: { flexGrow: 1, flexShrink: 1, minHeight: size.artTall }, personLarge: { minHeight: size.personLarge },
  foot: { paddingHorizontal: space.xl, gap: space.s }, titleRow: { flexDirection: 'row', alignItems: 'flex-end' },
  acts: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s }, act: { flexGrow: 1, flexBasis: size.half }, above: { marginTop: space.s },
  status: { minHeight: size.target, flexDirection: 'row', alignItems: 'center' }, setsBox: { flexGrow: 0 }, sets: { gap: space.s },
  set: { minWidth: size.setWide, minHeight: size.setTall, borderRadius: radius.control, borderWidth: stroke.chosen, borderColor: color.deepRaised, paddingHorizontal: space.m, justifyContent: 'center' },
  setDone: { backgroundColor: color.deepRaised }, setNow: { borderColor: color.onDeep },
  body: { flexGrow: 1, flexBasis: size.stepWide, minHeight: size.step, borderRadius: radius.control, backgroundColor: color.deepRaised, alignItems: 'center', justifyContent: 'center' },
  after: { minHeight: size.target, alignItems: 'center', justifyContent: 'center' },
});
