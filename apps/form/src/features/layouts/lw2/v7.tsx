// 7. One thing at a time. Each screen says or asks a single thing: get ready, move, how many, how it felt, rest. Going back
// is always beside going on. Added feature: Weight that follows you. How the set felt decides the weight for the next one.
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { capital, clock, current, lastLog, lastWorked, moveOf, planned, setNumber, setsLeft, weight, WORKOUT } from './data';
import { FEELS } from './feels';
import { Figure } from './Figure';
import { T } from './text';
import { c, z } from './tokens';
import { Come, Finish, Gap, Main, PanelBody, PanelTop, Round, Soft, UndoLine, useApi, useBig, useOpen } from './ui';

type Stage = 'ready' | 'move' | 'reps' | 'kg';
export function V7() {
  const { s, act, top, bottom, short } = useApi(), { open, pause } = useOpen(), [stage, setStage] = useState<Stage>('ready'), [look, setLook] = useState(-1), [passed, setPassed] = useState(false), i = current(s), m = moveOf(i.move), felt = lastWorked(s), feel = felt ? lastLog(felt)?.feel : undefined, big = useBig();
  useEffect(() => { setStage(i.done.length ? 'move' : 'ready'); setPassed(false); }, [i.move, i.done.length]);
  if (s.phase === 'done' || s.phase === 'saved') return <Finish />;
  const frame = (key: string, body: React.ReactNode, foot: React.ReactNode, back?: () => void) => (
    <View style={{ flex: 1, backgroundColor: c.paper, paddingTop: top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: z.n56, paddingHorizontal: z.n12 }}>{back ? <Round icon="arrow-left" label="Back" onPress={back} testID="lw2-back" tone={c.clear} color={c.ink} /> : <Gap w={14} />}<View style={{ flex: 1 }}><T k="note" quiet numberOfLines={1}>{s.phase === 'start' ? '' : `${big ? 'Set' : `${m.name}, set`} ${setNumber(s)} of ${i.sets}`}</T></View>{s.phase === 'start' ? null : <><Round icon="message-circle" label="Ask for help" onPress={() => open('coach')} testID="lw2-help" tone={c.clear} color={c.ink} /><Round icon="pause" label="Pause" onPress={pause} testID="lw2-pause" tone={c.clear} color={c.ink} /></>}</View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, paddingHorizontal: z.n28 }}><Come key={key} from={0} side={26} style={{ flex: 1 }}>{body}</Come></ScrollView>
      <View style={{ paddingHorizontal: z.n28, paddingBottom: bottom + 12, minHeight: z.n124, justifyContent: 'flex-end', gap: z.n4 }}>{foot}</View>
      {s.panel ? <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: c.paper, paddingTop: top }}><Come key={s.panel} style={{ flex: 1 }}><PanelTop /><ScrollView contentContainerStyle={{ paddingHorizontal: z.n24, paddingBottom: bottom + 16 }}><PanelBody ground={c.paper} /></ScrollView></Come></View> : null}
    </View>
  );
  if (s.phase === 'start') {
    const x = look < 0 ? null : s.items[look], last = look === s.items.length - 1;
    return frame(`s${look}`, x ? <><Figure move={x.move} ground={c.paper} at={moveOf(x.move).far} style={{ flex: 1, minHeight: z.n200 }} /><T k="note" quiet>{`${look + 1} of ${s.items.length}`}</T><T k="display">{moveOf(x.move).name}</T><T k="cue" quiet>{`${capital(planned(x))}.`}</T><Gap h={18} /></>
      : <><Gap flex={1} /><T k="display" accessibilityRole="header">{WORKOUT.name}</T><T k="cue" style={{ marginTop: z.n12 }}>{`Four exercises and ten sets, in about ${WORKOUT.minutes} minutes: ${s.items.map((y) => moveOf(y.move).name.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' and $1')}.`}</T><Gap flex={2} /></>,
    <><Main label="Start this workout" onPress={() => act({ type: 'begin' })} testID="lw2-begin" /><Soft bare label={last ? 'Back to the beginning' : look < 0 ? 'Look through it first' : 'Next exercise'} onPress={() => setLook(last ? -1 : look + 1)} testID="lw2-look" /></>, look >= 0 ? () => setLook(look - 1) : undefined);
  }
  if (s.phase === 'rest') {
    if (!feel && !passed) return frame('feel', <><Gap flex={1} /><T k="display" accessibilityRole="header">How did that set feel?</T><T k="body" quiet style={{ marginTop: z.n10 }}>{i.done.length && s.draft.kg !== null ? 'Your answer sets the weight for the next one.' : 'Your answer is kept for next time.'}</T><Gap h={26} /><View style={{ gap: z.n10 }}>{FEELS.map(([id, label]) => <Soft key={id} label={label} onPress={() => act({ type: 'feel', feel: id })} testID={`lw2-feel-${id}`} style={{ minHeight: z.n60, borderRadius: z.n30 }} />)}</View><Gap flex={1} /></>, <><UndoLine where="log" /><Soft bare label="Skip this question" onPress={() => setPassed(true)} testID="lw2-skip" /></>);
    return frame('rest', <><Gap flex={1} /><T k="cue" quiet>{s.rest > 0 ? 'Rest a little' : 'Ready when you are'}</T><T k="huge" adjustsFontSizeToFit numberOfLines={1} style={{ fontVariant: ['tabular-nums'], marginLeft: -z.n4 }}>{clock(s.rest)}</T><T k="cue" style={{ marginTop: z.n6 }}>{i.done.length ? `Then set ${setNumber(s)} of ${i.sets}: ${i.reps} reps, ${weight(s.draft.kg, m.each)}.` : `Then ${m.name.toLowerCase()}. ${m.ready}`}</T><Soft bare left label="Thirty seconds more" onPress={() => act({ type: 'more-rest' })} testID="lw2-more" /><Gap flex={1} /></>, <><UndoLine where={['weight', 'log']} rest={<Soft bare label={setsLeft(s)} onPress={() => open('plan')} testID="lw2-plan" />} /><Main label="I am ready" onPress={() => act({ type: 'ready' })} testID="lw2-ready" /></>);
  }
  if (stage === 'ready') return frame('ready', <><Figure move={i.move} ground={c.paper} at={0} zoom={1} auto testID="lw2-figure" style={{ flex: 1, minHeight: z.n180 }} /><T k="title" accessibilityRole="header">{m.ready}</T><T quiet style={{ marginTop: z.n8 }}>{`${capital(planned(i))}.`}</T><Gap h={short ? 6 : 20} /></>, <><UndoLine where="exercise" rest={<Soft bare label="Use another exercise" onPress={() => open('swap')} testID="lw2-swap" />} /><Main label="I am in position" onPress={() => setStage('move')} testID="lw2-next" /></>);
  if (stage === 'move') return frame('move', <View style={{ flex: 1, justifyContent: 'center', gap: short ? 14 : 24 }}><T k="note" quiet>{`${i.reps} repetitions, ${weight(s.draft.kg, m.each)}`}</T>{m.cues.map((q) => <T key={q} k={big ? 'cue' : 'title'}>{q}</T>)}</View>, <><Soft bare label="See the position again" onPress={() => setStage('ready')} testID="lw2-again-position" /><Main label="I have finished the set" onPress={() => setStage('reps')} testID="lw2-next" /></>, () => setStage('ready'));
  const kg = stage === 'kg', n = kg ? s.draft.kg ?? 0 : s.draft.reps, by = kg ? m.step : 1, put = (to: number) => act(kg ? { type: 'kg', to } : { type: 'reps', to });
  return frame(stage, <View style={{ flex: 1, justifyContent: 'center' }}><T k="title" center accessibilityRole="header">{kg ? 'Which weight did you use?' : 'How many did you do?'}</T><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: short ? 8 : 26 }}><Round size={68} icon="minus" label="Less" onPress={() => put(n - by)} testID={`lw2-${stage}-less`} /><T k="huge" testID={`lw2-${stage}`} style={[{ fontVariant: ['tabular-nums'] }, String(n).length > 2 && { fontSize: z.n84 }]}>{n}</T><Round size={68} icon="plus" label="More" onPress={() => put(n + by)} testID={`lw2-${stage}-more`} /></View><T k="cue" quiet center>{kg ? (m.each ? 'kg in each hand' : 'kg') : `reps, ${weight(s.draft.kg, m.each)}`}</T></View>,
    <>{!kg && s.draft.kg !== null ? <Soft bare label="The weight was different" onPress={() => setStage('kg')} testID="lw2-other" /> : null}<Main label={kg ? 'That is the weight' : 'Save this set'} onPress={() => (kg ? setStage('reps') : act({ type: 'log' }))} testID={kg ? 'lw2-kg-ok' : 'lw2-log'} /></>, () => setStage(kg ? 'reps' : 'move'));
}
