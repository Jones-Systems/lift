// 9. Version 2 in soft daylight: the person stands in a warm, evenly lit room that fills the screen edge to edge, and the
// controls lie on one sheet of frosted glass. Titles are light and small; the light does the work. A drag turns the person.
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { capital, clock, current, moveOf, withBar, planned, setNumber, setsLeft, weight, WORKOUT } from './data';
import { Figure } from './Figure';
import { T } from './text';
import { c, glass, z } from './tokens';
import { Come, Finish, Gap, Main, Round, SetsRow, Sheet, Soft, Steps, UndoLine, useApi, useBig, useOpen } from './ui';

export function V9() {
  const { s, act, top, bottom, short } = useApi(), { open, pause } = useOpen(), [cue, setCue] = useState(0), [other, setOther] = useState(false), i = current(s), m = moveOf(i.move), resting = s.phase === 'rest', start = s.phase === 'start', big = useBig();
  useEffect(() => { setCue(0); setOther(false); }, [i.move, s.phase]);
  if (s.phase === 'done' || s.phase === 'saved') return <Finish ground={c.white} />;
  const pane = [{ marginHorizontal: z.n12, marginBottom: bottom + 6, borderRadius: z.n32, paddingHorizontal: z.n20, paddingTop: z.n16, paddingBottom: z.n14, backgroundColor: c.glass }, glass];
  return (
    <View style={{ flex: 1, backgroundColor: c.stone }}>
      <Figure move={i.move} ground={c.stone} groundTop={c.white} auto={!resting && !start} at={start ? m.far : 0} rise={big ? 0.22 : short ? 0.2 : 0.16} zoom={(big ? 0.44 : short ? 0.58 : 0.74) * (withBar(i.move) ? 0.9 : 1)} shift={withBar(i.move) ? -0.05 : 0} testID="lw2-figure" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
      <View pointerEvents="box-none" style={{ flex: 1, paddingTop: top + 2 }}>
        <View pointerEvents="box-none" style={{ flexDirection: 'row', paddingLeft: z.n24, paddingRight: z.n14, gap: z.n8 }}><View pointerEvents="none" style={{ flex: 1, paddingTop: z.n8 }}><T k="head" accessibilityRole="header">{start ? WORKOUT.name : m.name}</T><T k="note" quiet>{start ? `Ten sets in about ${WORKOUT.minutes} minutes` : setsLeft(s)}</T></View>{start ? null : <View style={{ gap: z.n8 }}><Round icon="pause" label="Pause" onPress={pause} testID="lw2-pause" tone={c.glass} color={c.ink} /><Round icon="message-circle" label="Ask for help" onPress={() => open('coach')} testID="lw2-help" tone={c.glass} color={c.ink} /><Round icon="list" label="What is left" onPress={() => open('plan')} testID="lw2-plan" tone={c.glass} color={c.ink} /><Round icon="repeat" label="Use another exercise" onPress={() => open('swap')} testID="lw2-swap" tone={c.glass} color={c.ink} /></View>}</View>
        <View pointerEvents="none" style={{ flex: 1 }} />
        <View style={pane}>
          {start ? <><View style={{ gap: z.n8 }}>{s.items.map((x) => <View key={x.move} style={{ flexDirection: big ? 'column' : 'row', justifyContent: 'space-between', columnGap: z.n12 }}><T k="strong">{moveOf(x.move).name}</T><T quiet>{capital(planned(x).split(',')[0])}</T></View>)}</View><Gap h={16} /><Main label="Start this workout" onPress={() => act({ type: 'begin' })} testID="lw2-begin" /></> : (
            <>
              <View style={{ minHeight: big ? 190 : 84, justifyContent: 'center' }}>{resting ? <Come key="r" ms={800}><T k="number" style={{ fontVariant: ['tabular-nums'] }}>{clock(s.rest)}</T><T quiet>{s.rest > 0 ? 'Rest a little. The next set waits for you.' : 'Ready when you are.'}</T></Come> : other ? <Come key="o" from={0}><Steps /></Come> : <Pressable accessibilityRole="button" accessibilityHint="Shows the next cue" onPress={() => setCue((cue + 1) % 3)} testID="lw2-cue"><Come key={cue} from={0} ms={700}><T k="cue">{m.cues[cue]}</T></Come></Pressable>}</View>
              <UndoLine where={['log', 'exercise', 'weight']} rest={<View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><SetsRow /><Soft bare label={other ? 'Close' : 'Change'} onPress={() => setOther(!other)} testID="lw2-other" /></View>} />
              <Gap h={6} />{resting ? <Main label={i.done.length ? `Start set ${setNumber(s)}` : `Start ${m.name.toLowerCase()}`} onPress={() => act({ type: 'ready' })} testID="lw2-ready" /> : <Main label={`Done: ${s.draft.reps} reps, ${weight(s.draft.kg, m.each)}`} onPress={() => act({ type: 'log' })} testID="lw2-log" />}
            </>
          )}
        </View>
      </View>
      <Sheet />
    </View>
  );
}
