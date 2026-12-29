// 3. One hand. Every control stands in one column along the edge where the thumb is; all the reading is on the other side.
// Added feature: Change hands. One tap moves the whole column to the other edge and it stays there.
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { clock, current, moveOf, setNumber, setsLeft, WORKOUT } from './data';
import { Figure } from './Figure';
import { Feels } from './feels';
import { Icon, T } from './text';
import { c, z } from './tokens';
import { Come, Finish, Gap, Listing, restWord, Round, SetsRow, Sheet, Soft, Step, UndoLine, useApi, useBig, useOpen } from './ui';

export function V3() {
  const { s, act, top, bottom, short } = useApi(), { open, pause } = useOpen(), [left, setLeft] = useState(false), i = current(s), m = moveOf(i.move), resting = s.phase === 'rest', start = s.phase === 'start', big = useBig();
  if (s.phase === 'done' || s.phase === 'saved') return <Finish />;
  const label = start ? 'Start' : resting ? 'Begin' : 'Save', go = () => act(start ? { type: 'begin' } : resting ? { type: 'ready' } : { type: 'log' });
  const thumb = (
    <View style={{ width: big ? 132 : 112, backgroundColor: c.mist, paddingTop: top + 4, paddingBottom: bottom + 10, alignItems: 'center', borderTopLeftRadius: left ? 0 : 34, borderBottomLeftRadius: left ? 0 : 34, borderTopRightRadius: left ? 34 : 0, borderBottomRightRadius: left ? 34 : 0 }}>
      {start ? null : <><Round icon="message-circle" label="Ask for help" onPress={() => open('coach')} testID="lw2-help" tone={c.clear} color={c.ink} /><Round icon="pause" label="Pause" onPress={pause} testID="lw2-pause" tone={c.clear} color={c.ink} /></>}
      <Gap flex={1} />
      {start ? null : <><Step what="kg" down /><Gap h={short ? 8 : 20} /><Step what="reps" down /><Gap h={short ? 10 : 20} /></>}
      <Pressable accessibilityRole="button" accessibilityLabel={start ? 'Start this workout' : resting ? `Begin set ${setNumber(s)}` : 'Save this set'} onPress={go} testID={start ? 'lw2-begin' : resting ? 'lw2-ready' : 'lw2-log'} style={({ pressed }) => ({ width: z.n88, height: z.n88, borderRadius: z.n44, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? c.accentDown : c.accent })}><Icon name={start || resting ? 'arrow-right' : 'check'} color={c.onAccent} /><T k="strong" color={c.onAccent} style={{ marginTop: -z.n2 }}>{label}</T></Pressable>
    </View>
  );
  const page = (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, paddingTop: top + 10, paddingBottom: bottom + 8, paddingLeft: z.n24, paddingRight: z.n16 }}>
      {start ? <><T k="note" quiet>Today’s workout</T><T k="title" accessibilityRole="header">{WORKOUT.name}</T><T style={{ marginTop: z.n8, marginBottom: z.n16 }} quiet>{`Four exercises and ten sets, in about ${WORKOUT.minutes} minutes.`}</T><Listing large={!short} gap={short ? 4 : 18} /></> : (
        <>
          <T k="title" accessibilityRole="header">{m.name}</T><Gap h={8} /><SetsRow />
          {resting ? <Come key="r" style={{ flex: 1, justifyContent: 'center' }}><T k="cue">{restWord(s.rest)}</T><T k="number" style={{ fontVariant: ['tabular-nums'] }}>{clock(s.rest)}</T><Gap h={14} /><Feels stack /></Come> : <><Figure move={i.move} ground={c.paper} auto zoom={1.08} testID="lw2-figure" style={{ height: short ? 132 : 250, marginVertical: z.n10, marginLeft: -z.n12 }} /><View style={{ gap: z.n10 }}>{m.cues.map((cue) => <T key={cue} k="body">{cue}</T>)}</View><Gap flex={1} /></>}
          <UndoLine where={['log', 'exercise', 'weight']} high={big ? 110 : 60} />
          <Soft bare left label={setsLeft(s)} icon="list" onPress={() => open('plan')} testID="lw2-plan" /><Soft bare left label="Swap exercise" icon="repeat" onPress={() => open('swap')} testID="lw2-swap" />
        </>
      )}
      {start ? <Gap flex={1} /> : null}<Soft bare left label={left ? 'Controls to the right' : 'Controls to the left'} icon={left ? 'arrow-right' : 'arrow-left'} onPress={() => setLeft(!left)} testID="lw2-hand" />
    </ScrollView>
  );
  return <View style={{ flex: 1, backgroundColor: c.paper }}><View style={{ flex: 1, flexDirection: left ? 'row-reverse' : 'row' }}>{page}{thumb}</View><Sheet /></View>;
}
