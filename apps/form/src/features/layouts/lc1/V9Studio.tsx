// 9. What worked, in the studio. Version 6 with the figure at full height in white light, one very large number beside it,
// and the controls on a sheet of frosted glass. Choosing a week shows one movement at that depth.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { near } from './data';
import { Figure } from './Figure';
import { Bar, Btn, c, Ease, HiddenNote, IconBtn, Screen, SkinProvider, T, Undo, useBig, useCalm, type Skin } from './kit';
import { useStory } from './V6Weeks';

const studio: Skin = { page: c.white, panel: c.white, track: '#e9f0f6cc', ink: c.ink, soft: c.soft, barLine: false };
const ONCE = 3400;
export function V9() {
  const m = useStory(), { story, step } = m, calm = useCalm(), big = useBig(), low = useWindowDimensions().height < 740, who = near(m.id), [glass, setGlass] = useState(230), timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  /** One slow movement, then it stands still again. */
  const once = () => { if (timer.current) clearTimeout(timer.current); if (calm) return; m.setPlay(true); timer.current = setTimeout(() => m.setPlay(false), ONCE); };
  const other = m.ids.find((p) => p !== m.id);
  return (
    <SkinProvider value={studio}>
      <Screen title={story.title} note={`${who.name}, ${who.age}, ${who.joint.toLowerCase()} like yours`} scroll={false} pad={false}>
        <View style={[z.room, big && { minHeight: 860, flexShrink: 0 }]}>
          <View style={StyleSheet.absoluteFill}><Figure move={story.move} at={step.at} play={m.play} calm={calm} sky={[c.white, '#dfe9f1']} floor="#d3dfe9" view={[0.75, 0.1, 1]} shift={big ? 70 : 34} bottom={glass} label={`3D figure, ${story.name.toLowerCase()}, week ${step.week} depth`} /></View>
          <View style={z.side} pointerEvents="box-none"><Ease key={m.id + step.week}><T r="huge" color={c.accentDown}>{step.reps}</T><T r="smallStrong">reps each</T></Ease><View style={z.fact}><T r="small" soft>Depth</T><T r="smallStrong">{step.depth}</T></View><View style={z.fact}><T r="small" soft>Support</T><T r="smallStrong">{step.hold}</T></View></View>
          <View style={z.tools}><IconBtn icon="flag" label={`Report or hide ${who.name}`} id="flag" tone="quiet" onPress={() => m.open('report', m.id)} /><IconBtn icon="play" label="Show one movement" id="play" tone="quiet" onPress={once} /></View>
          <View style={z.glass} onLayout={(e) => setGlass(e.nativeEvent.layout.height + 20)}>
            <Undo at="people" />{m.s.hidden.map((h) => <HiddenNote key={h} id={h} />)}
            <View style={z.weeks}>{story.steps.map((x, n) => <Pressable key={x.week} testID={`week-${n}`} accessibilityRole="tab" accessibilityState={{ selected: n === m.i }} accessibilityLabel={`Week ${x.week}, ${x.reps} reps`} onPress={() => { m.setI(n); once(); }} style={z.week}><T r="smallStrong" center most={1.2} color={n === m.i ? c.accent : c.soft}>Week {x.week}</T><Bar value={n === m.i ? 1 : 0} high={5} track={c.tint} /></Pressable>)}</View>
            <T r="small" soft>Week {step.week}. {step.note}</T>
            <Undo at="try" /><Undo at={`note-${m.id}`} />
            <View style={z.row}><Btn tone={m.tried ? 'quiet' : 'main'} icon={m.tried ? 'check' : undefined} label={m.tried ? 'In Saturday’s workout' : 'Try it on Saturday'} id="try" style={z.flex} onPress={m.toggle} /><IconBtn icon="message-square" label={`Write to ${who.name}`} id="thank" tone="quiet" style={z.round} onPress={() => m.open('note', m.id)} /></View>
            {other ? <Btn small tone="bare" label={`Next: ${near(other).name}’s calf raises`.replace('Ruth’s calf raises', 'Ruth’s lunges')} icon="arrow-right" id={`story-${other}`} onPress={() => m.setId(other)} /> : null}
          </View>
        </View>
      </Screen>
    </SkinProvider>
  );
}
const z = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 }, row: { flexDirection: 'row', gap: 10 }, room: { flex: 1 }, side: { position: 'absolute', left: 20, top: 2, gap: 10 }, fact: { gap: 0 }, tools: { position: 'absolute', right: 16, top: 8, gap: 8 }, round: { width: 54, height: 54, borderRadius: 27 },
  glass: { position: 'absolute', left: 12, right: 12, bottom: 6, borderRadius: 32, paddingHorizontal: 18, paddingTop: 8, paddingBottom: 10, gap: 8, backgroundColor: '#ffffffd9', boxShadow: '0 10px 34px #33475a24' }, weeks: { flexDirection: 'row', gap: 6 }, week: { flex: 1, minHeight: 48, alignItems: 'stretch', justifyContent: 'center', gap: 4 },
});
