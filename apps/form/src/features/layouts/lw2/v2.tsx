// 2. The movement is the stage. The person fills the screen, the whole workout runs down the left edge, and one large
// button records the set as planned. Only when it was different do the numbers appear, over the lower part of the stage.
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { clock, current, moveOf, setNumber, weight, WORKOUT, planned, capital, isOver } from './data';
import { Figure } from './Figure';
import { T } from './text';
import { c, z } from './tokens';
import { Come, Finish, Gap, Main, restWord, Round, Sheet, Soft, Steps, UndoLine, useApi, useBig, useOpen } from './ui';

function Rail() {
  const { s } = useApi(), { open } = useOpen();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="What is left in this workout" onPress={() => open('plan')} testID="lw2-plan" style={{ width: z.n56, alignItems: 'center', gap: z.n14, paddingVertical: z.n10 }}>
      {s.items.map((i, n) => <View key={`${i.move}-${n}`} style={{ alignItems: 'center', gap: z.n6 }}>{Array.from({ length: i.sets }, (_, k) => { const done = k < i.done.length, now = n === s.at && k === i.done.length; return <View key={k} style={{ width: now ? 10 : 6, height: now ? 34 : 16, borderRadius: z.n6, backgroundColor: now ? c.accent : done ? c.accent : c.faint, opacity: done ? 0.45 : 1 }} />; })}</View>)}
    </Pressable>
  );
}

export function V2() {
  const { s, act, top, bottom, short, width } = useApi(), { open, pause } = useOpen(), [cue, setCue] = useState(0), [other, setOther] = useState(false), [look, setLook] = useState(0), i = current(s), m = moveOf(i.move), resting = s.phase === 'rest', big = useBig();
  useEffect(() => { setCue(0); setOther(false); }, [i.move, s.phase]);
  if (s.phase === 'done' || s.phase === 'saved') return <Finish />;
  if (s.phase === 'start') {
    const x = s.items[look], mv = moveOf(x.move);
    return (
      <View style={{ flex: 1, backgroundColor: c.paper }}>
        <Figure move={x.move} ground={c.paper} at={mv.far} rise={0.06} zoom={0.9} style={{ position: 'absolute', left: 0, right: 0, top: top + 70, bottom: short ? 250 : 290 }} />
        <View style={{ paddingTop: top + 14, paddingHorizontal: z.n26 }}><T k="title" accessibilityRole="header">{WORKOUT.name}</T><T quiet>{`Ten sets in about ${WORKOUT.minutes} minutes`}</T></View><Gap flex={1} />
        <View style={{ paddingHorizontal: z.n26, paddingBottom: bottom + 12 }}>
          <T k="head">{`${look + 1}. ${mv.name}`}</T><T k="note" quiet>{capital(planned(x))}</T><Gap h={12} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Round icon="chevron-left" label="Previous exercise" disabled={!look} onPress={() => setLook(look - 1)} testID="lw2-back" /><T k="note" quiet>{`Exercise ${look + 1} of ${s.items.length}`}</T><Round icon="chevron-right" label="Next exercise" disabled={look === s.items.length - 1} onPress={() => setLook(look + 1)} testID="lw2-forward" /></View>
          <Gap h={14} /><Main label="Start this workout" onPress={() => act({ type: 'begin' })} testID="lw2-begin" />
        </View>
      </View>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: c.paper }}>
      <Figure move={i.move} ground={c.paper} auto={!resting} at={0} shift={0.05} zoom={0.98} testID="lw2-figure" style={{ position: 'absolute', left: 0, right: 0, top: top + (big ? 150 : 40), bottom: bottom + (big ? 400 : short ? 220 : 252) }} />
      <View pointerEvents="box-none" style={{ flex: 1, paddingTop: top }}>
        <View pointerEvents="box-none" style={{ flexDirection: 'row', alignItems: 'flex-start', paddingLeft: z.n24, paddingRight: z.n12, gap: z.n6 }}><View style={{ flex: 1, paddingTop: z.n6 }}><T k={width < 390 || m.name.length > 14 ? 'head' : 'title'} accessibilityRole="header">{m.name}</T><T quiet>{`Set ${setNumber(s)} of ${i.sets}`}</T></View><Round icon="repeat" label="Use another exercise" onPress={() => open('swap')} testID="lw2-swap" tone={c.clear} color={c.ink} /><Round icon="message-circle" label="Ask for help" onPress={() => open('coach')} testID="lw2-help" tone={c.clear} color={c.ink} /><Round icon="pause" label="Pause" onPress={pause} testID="lw2-pause" tone={c.clear} color={c.ink} /></View>
        <View pointerEvents="box-none" style={{ flex: 1, justifyContent: 'center', alignItems: 'flex-start' }}><Rail /></View>
        <View style={{ paddingHorizontal: z.n24, paddingBottom: bottom + 10, backgroundColor: c.paper }}>
          <View style={{ minHeight: big ? 190 : 92, justifyContent: 'center' }}>
            {resting ? <Come key="r"><View style={{ flexDirection: 'row', alignItems: 'baseline', gap: z.n14 }}><T k="cue">{restWord(s.rest)}</T><T k="cue" quiet style={{ fontVariant: ['tabular-nums'] }}>{s.rest > 0 ? clock(s.rest) : ''}</T></View><T k="note" quiet>{i.done.length ? `Next: set ${setNumber(s)}, ${i.reps} reps, ${weight(s.draft.kg, m.each)}` : `Next: ${m.name.toLowerCase()}, ${i.reps} reps`}</T></Come>
              : other ? <Come key="o"><Steps /></Come>
              : <Pressable accessibilityRole="button" accessibilityHint="Shows the next cue" onPress={() => setCue((cue + 1) % 3)} testID="lw2-cue"><Come key={cue} from={0} side={14}><T k="cue" numberOfLines={3}>{m.cues[cue]}</T></Come><T k="note" color={c.accent}>{`Next cue (${cue + 1} of 3)`}</T></Pressable>}
          </View>
          <UndoLine where={['log', 'exercise']} rest={resting ? null : <Soft bare label={other ? `As planned: ${i.reps} reps, ${weight(m.kg, m.each)}` : 'It was different'} onPress={() => { if (other) { act({ type: 'reps', to: i.reps }); if (m.kg !== null) act({ type: 'kg', to: m.kg }); } setOther(!other); }} testID="lw2-other" />} />
          {resting ? <Main label={i.done.length ? `Start set ${setNumber(s)}` : `Start ${m.name.toLowerCase()}`} onPress={() => act({ type: 'ready' })} testID="lw2-ready" /> : <Main label={`Done: ${s.draft.reps} reps, ${weight(s.draft.kg, m.each)}`} onPress={() => act({ type: 'log' })} testID="lw2-log" />}
        </View>
      </View>
      <Sheet />
    </View>
  );
}
