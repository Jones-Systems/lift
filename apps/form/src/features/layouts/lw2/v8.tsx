// 8. Version 1 in book lettering: a centred page on ivory, one large cue in italics at a time with the others small beneath,
// the movement as two still moments, begin and far end, and the log written as a sentence. The rest is one page of sage.
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { clock, current, moveOf, setNumber, setsLeft, WORKOUT, type Move } from './data';
import { Feels } from './feels';
import { Figure } from './Figure';
import { T } from './text';
import { c, type, z } from './tokens';
import { Come, Finish, Gap, Main, restWord, Round, Sheet, Soft, UndoLine, useApi, useBig, useOpen } from './ui';

const HIGH: readonly string[] = ['calf-raise', 'lateral-raise', 'overhead-press', 'biceps-curl'];
const italic = { fontFamily: type.italic.fontFamily } as const;
function Pair({ m, high, ground }: { m: Move; high: number; ground: string }) {
  return <View style={{ flexDirection: 'row' }}>{([['Begin', 0], [HIGH.includes(m.id) ? 'Highest point' : 'Lowest point', m.far]] as const).map(([word, at]) => <View key={word} style={{ flex: 1 }}><Figure move={m.id} ground={ground} at={at} zoom={1.06} testID={at ? 'lw2-figure' : undefined} style={{ height: high }} /><T k="note" quiet center>{word}</T></View>)}</View>;
}
/** A number inside the sentence, with less and more on either side. */
function InLine({ what }: { what: 'reps' | 'kg' }) {
  const { s, act } = useApi(), m = moveOf(current(s).move), kg = what === 'kg', n = kg ? s.draft.kg : s.draft.reps, by = kg ? m.step : 1; if (n === null) return null;
  const put = (to: number) => act(kg ? { type: 'kg', to } : { type: 'reps', to });
  return <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: z.n14, minHeight: z.n56 }}><Round icon="minus" label={`Less ${kg ? 'weight' : 'reps'}`} tone={c.clear} onPress={() => put(n - by)} testID={`lw2-${what}-less`} /><T k="head" center style={{ minWidth: z.n176, fontVariant: ['tabular-nums'] }} testID={`lw2-${what}`}>{kg ? `with ${n} kg${m.each ? ' each' : ''}` : `${n} repetitions`}</T><Round icon="plus" label={`More ${kg ? 'weight' : 'reps'}`} tone={c.clear} onPress={() => put(n + by)} testID={`lw2-${what}-more`} /></View>;
}

export function V8() {
  const { s, act, top, bottom, short } = useApi(), { open, pause } = useOpen(), [cue, setCue] = useState(0), i = current(s), m = moveOf(i.move), resting = s.phase === 'rest', big = useBig(), ground = resting ? c.sage : c.white;
  useEffect(() => setCue(0), [i.move, s.phase]);
  if (s.phase === 'done' || s.phase === 'saved') return <Finish ground={c.white} />;
  if (s.phase === 'start') {
    return (
      <View style={{ flex: 1, backgroundColor: c.white, paddingTop: top, paddingHorizontal: z.n28, paddingBottom: bottom + 12 }}>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: z.n12 }}><T k="display" center accessibilityRole="header">{WORKOUT.name}</T><T k="italic" center quiet style={{ marginTop: z.n8 }}>{`Ten sets, in about ${WORKOUT.minutes} minutes`}</T><Gap h={short ? 22 : 44} />{s.items.map((x) => <View key={x.move} style={{ marginBottom: short ? 12 : 22 }}><T k="head" center>{moveOf(x.move).name}</T><T k="note" center quiet>{`${x.sets} sets of ${x.reps}`}</T></View>)}</ScrollView>
        <Main label="Start this workout" onPress={() => act({ type: 'begin' })} testID="lw2-begin" />
      </View>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: ground, paddingTop: top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: z.n12, minHeight: z.n52 }}><Round icon="pause" label="Pause" onPress={pause} testID="lw2-pause" tone={c.clear} color={c.ink} /><Pressable accessibilityRole="button" accessibilityHint="Shows what is left" onPress={() => open('plan')} testID="lw2-plan" style={{ flex: 1, minHeight: z.n48, alignItems: 'center', justifyContent: 'center' }}><T k="note" quiet>{`Set ${setNumber(s)} of ${i.sets}`}</T></Pressable><Round icon="message-circle" label="Ask for help" onPress={() => open('coach')} testID="lw2-help" tone={c.clear} color={c.ink} /></View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, paddingHorizontal: z.n28 }}>
        <T k="title" center accessibilityRole="header">{m.name}</T>
        {resting ? <Come key="r" ms={900} from={0} style={{ flex: 1, justifyContent: 'center' }}><T k="italic" center>{restWord(s.rest)}</T><T k="display" center style={{ fontSize: z.n72, lineHeight: z.n80, fontVariant: ['tabular-nums'] }}>{clock(s.rest)}</T><T center style={{ marginBottom: z.n22 }}>{`${setsLeft(s)}.`}</T><View style={{ alignItems: 'center' }}><Feels center /></View></Come> : (
          <>{big ? null : <Pair m={m} high={short ? 118 : 184} ground={ground} />}
            <View style={{ flex: 1, justifyContent: 'center' }}><Come key={`${m.id}${cue}`} from={0} ms={700}><T k="display" center style={[italic, { fontSize: short ? 26 : big ? 37 : 31, lineHeight: short ? 32 : big ? 45 : 39, letterSpacing: 0 }]}>{m.cues[cue]}</T></Come><View style={{ flexDirection: 'row', justifyContent: 'center', gap: z.n6, marginTop: z.n6 }}>{['First', 'Then', 'Last'].map((word, n) => <Pressable key={word} accessibilityRole="button" accessibilityState={{ selected: cue === n }} accessibilityLabel={`${word}: ${m.cues[n]}`} onPress={() => setCue(n)} testID={`lw2-cue-${n}`} style={{ minWidth: big ? z.n92 : z.n72, minHeight: z.n48, alignItems: 'center', justifyContent: 'center' }}><T k={cue === n ? 'strong' : 'body'} color={cue === n ? c.accent : c.soft}>{word}</T></Pressable>)}</View></View></>
        )}
      </ScrollView>
      <View style={{ paddingHorizontal: z.n28, paddingBottom: bottom + 10 }}>
        <UndoLine where={['log', 'exercise', 'weight']} rest={resting ? null : <Soft bare label="Use another exercise" onPress={() => open('swap')} testID="lw2-swap" />} />
        <InLine what="reps" />{s.draft.kg === null ? <View style={{ minHeight: z.n56, justifyContent: 'center' }}><T k="head" center>with bodyweight</T></View> : <InLine what="kg" />}<Gap h={8} />
        {resting ? <Main label={i.done.length ? `Start set ${setNumber(s)}` : `Start ${m.name.toLowerCase()}`} onPress={() => act({ type: 'ready' })} testID="lw2-ready" /> : <Main label="Save this set" onPress={() => act({ type: 'log' })} testID="lw2-log" />}
      </View>
      <Sheet />
    </View>
  );
}
