// 1. Cues lead, log below. The cues are the page, set like a paragraph in a book. The movement is a small picture beside the
// title that opens in place. The log keeps its place at the foot through sets and rests.
// Added feature: Read aloud. The three cues are spoken one after another and the one being spoken stands out.
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { clock, current, moveOf, setNumber, setsLeft, WORKOUT } from './data';
import { Figure } from './Figure';
import { useAloud } from './aloud';
import { Feels } from './feels';
import { T } from './text';
import { c, z } from './tokens';
import { Come, Finish, Gap, Listing, Main, restWord, Round, SetsRow, Sheet, Soft, Steps, UndoLine, useApi, useBig, useOpen } from './ui';

export function V1() {
  const { s, act, top, bottom, short } = useApi(), { open, pause } = useOpen(), [wide, setWide] = useState(false), i = current(s), m = moveOf(i.move), big = useBig(), { line, reading, toggle } = useAloud(m.cues), resting = s.phase === 'rest';
  useEffect(() => setWide(false), [i.move, s.phase]);
  if (s.phase === 'done' || s.phase === 'saved') return <Finish />;
  if (s.phase === 'start') {
    return (
      <View style={{ flex: 1, backgroundColor: c.paper, paddingTop: top }}>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: z.n26, paddingTop: short ? 16 : 34, paddingBottom: z.n16 }}>
          <T k="note" quiet>Today’s workout</T><T k="display" accessibilityRole="header">{WORKOUT.name}</T><T k="cue" quiet style={{ marginTop: z.n8, marginBottom: short ? 14 : 26 }}>{`Four exercises and ten sets, in about ${WORKOUT.minutes} minutes.`}</T><Listing large={!short} gap={short ? 2 : 20} />
        </ScrollView>
        <View style={{ paddingHorizontal: z.n26, paddingBottom: bottom + 12, gap: z.n4 }}><T k="note" quiet center style={{ marginBottom: z.n8 }}>You will need dumbbells of 4, 6 and 8 kg.</T><Main label="Start this workout" onPress={() => act({ type: 'begin' })} testID="lw2-begin" /></View>
      </View>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: c.paper, paddingTop: top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: z.n14, minHeight: z.n52 }}>
        <Round icon="pause" label="Pause" onPress={pause} testID="lw2-pause" tone={c.clear} color={c.ink} /><Pressable accessibilityRole="button" onPress={() => open('plan')} testID="lw2-plan" style={{ flex: 1, minHeight: z.n48, justifyContent: 'center', alignItems: 'center' }}><T k="note" color={c.accent}>{setsLeft(s)}</T></Pressable><Round icon="message-circle" label="Ask for help" onPress={() => open('coach')} testID="lw2-help" tone={c.clear} color={c.ink} />
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, paddingHorizontal: z.n26 }}>
        <View style={{ flexDirection: 'row', gap: z.n10, alignItems: 'flex-start' }}>
          <View style={{ flex: 1, paddingTop: z.n6 }}><T k="title" accessibilityRole="header">{m.name}</T><Gap h={10} /><SetsRow /></View>
          {wide || big ? null : <Figure move={i.move} ground={c.paper} at={m.far} zoom={1.12} onTap={() => setWide(true)} label="See the movement larger" testID="lw2-figure" style={{ width: short ? 104 : 124, height: short ? 104 : 124, marginRight: -z.n8 }} />}
        </View>
        {resting ? (
          <Come key="rest" style={{ flex: 1, justifyContent: 'center' }}><View style={{ flexDirection: 'row', alignItems: 'baseline', gap: z.n14 }}><T k="cue">{restWord(s.rest)}</T><T k="cue" quiet style={{ fontVariant: ['tabular-nums'] }} testID="lw2-rest">{s.rest > 0 ? clock(s.rest) : ''}</T></View><Gap h={10} /><Feels /></Come>
        ) : wide ? (
          <Come key="wide" style={{ flex: 1 }}><Figure move={i.move} ground={c.paper} auto hint style={{ flex: 1, minHeight: z.n210, marginTop: z.n6 }} /><View style={{ flexDirection: 'row', alignItems: 'center', gap: z.n12 }}><T k="note" quiet style={{ flex: 1 }}>{m.cues[1]}</T><Soft bare label="Back to cues" onPress={() => setWide(false)} testID="lw2-small" /></View></Come>
        ) : (
          <View style={{ flex: 1, justifyContent: 'center', gap: short ? 8 : 16, paddingVertical: z.n8 }}>
            {m.cues.map((cue, n) => <T key={cue} k="cue" color={reading && line !== n ? c.soft : c.ink} style={reading && line !== n ? { opacity: z.n0_55 } : undefined}>{cue}</T>)}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: z.n26 }}><Soft bare icon={reading ? 'pause' : 'volume-2'} label={reading ? 'Stop reading' : 'Read aloud'} onPress={toggle} testID="lw2-aloud" /><Soft bare icon="repeat" label="Swap" onPress={() => open('swap')} testID="lw2-swap" /></View>
          </View>
        )}
      </ScrollView>
      <View style={{ paddingHorizontal: z.n26, paddingTop: z.n2, paddingBottom: bottom + 10, backgroundColor: c.paper }}>
        <UndoLine where={['log', 'exercise', 'weight']} high={big ? 64 : 48} />
        <Steps /><Gap h={12} />
        {resting ? <Main label={`Start set ${setNumber(s)}${i.done.length ? '' : ` of ${m.name.toLowerCase()}`}`} onPress={() => act({ type: 'ready' })} testID="lw2-ready" /> : <Main label="Save this set" icon="check" onPress={() => act({ type: 'log' })} testID="lw2-log" />}
      </View>
      <Sheet />
    </View>
  );
}
