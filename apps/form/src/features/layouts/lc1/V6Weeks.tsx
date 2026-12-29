// 6. What worked, week by week. The figure stands at the depth of the chosen week; the weeks run sideways at the bottom.
// Useful addition: try it, which swaps the movement into your next workout and asks later how it went.
import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { nameOf, near, STORIES, type StoryId } from './data';
import { Figure } from './Figure';
import { Bar, Btn, c, Ease, HiddenNote, IconBtn, Pick, Screen, T, Undo, useBig, useCalm } from './kit';
import { useStore } from './store';

export function useStory() {
  const store = useStore(), ids = (['ruth', 'daniel'] as StoryId[]).filter(store.visible), [id, setId] = useState<StoryId>('ruth'), [i, setI] = useState(0), [play, setPlay] = useState(false), use = ids.includes(id) ? id : ids[0] ?? 'ruth', story = STORIES[use], tried = store.s.tries.includes(use);
  return { ...store, ids, id: use, story, step: story.steps[Math.min(i, 3)], i, setI: (n: number) => setI(Math.max(0, Math.min(3, n))), play, setPlay, setId: (n: StoryId) => { setId(n); setI(0); setPlay(false); }, tried,
    toggle: () => store.act('try', tried ? `${story.swapFrom} is back` : `Saturday: ${story.swapFrom} is now ${story.name.toLowerCase()}`, { tries: tried ? store.s.tries.filter((t) => t !== use) : [...store.s.tries, use] }) };
}
export function V6() {
  const m = useStory(), { story, step } = m, calm = useCalm(), big = useBig(), low = useWindowDimensions().height < 740, who = near(m.id);
  return (
    <Screen title="What worked" note={`${who.name}, ${who.age}, ${who.joint.toLowerCase()} like yours`} scroll={false} right={<IconBtn icon="flag" label={`Report or hide ${who.name}`} id="flag" onPress={() => m.open('report', m.id)} />} pinned={(
      <><Undo at="try" /><View style={z.row}><Btn tone="quiet" label={m.s.notes[m.id] ? 'Thanked' : 'Thank'} id="thank" onPress={() => m.open('note', m.id)} /><Btn tone={m.tried ? 'quiet' : 'main'} label={m.tried ? 'In Saturday’s workout' : 'Try it on Saturday'} icon={m.tried ? 'check' : undefined} id="try" style={z.flex} onPress={m.toggle} /></View><Undo at={`note-${m.id}`} /></>
    )}>
      <Undo at="people" />{m.s.hidden.map((h) => <HiddenNote key={h} id={h} />)}
      <View style={[z.stage, big && { minHeight: 300, flexShrink: 0 }]}>
        <Figure move={story.move} at={step.at} play={m.play} calm={calm} sky={[c.tint, c.tint]} floor={c.tintDeep} view={[1.05, 0.12, 1]} label={`3D figure, ${story.name.toLowerCase()}, week ${step.week} depth`} />
        {m.ids.length > 1 ? <View style={z.who}>{m.ids.map((p) => <Pick key={p} face={c.white} label={nameOf(p)} on={p === m.id} id={`story-${p}`} onPress={() => m.setId(p)} />)}</View> : null}
        <IconBtn icon={m.play ? 'pause' : 'play'} label={m.play ? 'Pause the movement' : 'Show the movement'} id="play" style={z.play} onPress={() => m.setPlay(!m.play)} />
      </View>
      <View style={z.words}><T r="head">{story.title}</T>{low && !big ? null : <T soft>{story.line}</T>}</View>
      <Ease key={step.week + m.id} style={z.now}><T r="num" color={c.accent}>{step.reps}</T><View style={z.flex}><T r="strong">reps each, {step.depth.toLowerCase()} depth</T><T r="small" soft>{step.note}</T></View></Ease>
      <View accessibilityRole="tablist" style={z.weeks}>{story.steps.map((x, n) => <Pressable key={x.week} testID={`week-${n}`} accessibilityRole="tab" accessibilityState={{ selected: n === m.i }} accessibilityLabel={`Week ${x.week}, ${x.reps} reps`} onPress={() => m.setI(n)} style={z.week}><Bar value={n <= m.i ? 1 : 0} high={8} track={c.tintDeep} /><T r="smallStrong" color={n === m.i ? c.accent : c.soft} most={1.3}>Week {x.week}</T></Pressable>)}</View>
      {low && !big ? null : <T r="small" soft>2 in the group tried it. 1 kept it, 1 changed it.</T>}
    </Screen>
  );
}
const z = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 }, row: { flexDirection: 'row', gap: 10 }, stage: { flex: 1, minHeight: 170, borderRadius: 30, overflow: 'hidden', backgroundColor: c.tint }, who: { position: 'absolute', right: 12, top: 12, gap: 6, alignItems: 'flex-end' }, play: { position: 'absolute', right: 12, bottom: 12, backgroundColor: c.white },
  words: { marginTop: 12, gap: 2 }, now: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58 }, weeks: { flexDirection: 'row', gap: 6 }, week: { flex: 1, minHeight: 48, justifyContent: 'center', gap: 6 },
});
