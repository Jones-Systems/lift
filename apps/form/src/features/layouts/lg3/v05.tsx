// 5. Sideways. Each step is its own color, and the next one always shows at the right edge, so you see what is coming before it comes.
// Tap the edge or swipe to go on. Swipe back to an earlier set to put it right.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Icon } from '../../shared/icons';
import { Person } from './figure';
import { useFlow } from './flow';
import { Big, Daylight, Ground, Main, PauseButton, Round, SetMarks, Stepper, T, Tap, Undo } from './kit';
import { clock, did, logged, moveOf, nextOf, phaseWord, steps, totalSets, WORKOUT } from './model';
import { fade } from './motion';
import { DoneList, Paused, PlanList, ShortSwitch, doneLine, planLine } from './parts';
import type { Phase } from './tokens';

const EDGE = 40;
type Page = { kind: 'today' | 'set' | 'rest' | 'done'; m: number; set: number };
export function V5() {
  const { s, act, tone, toneFor, room } = useFlow(), order = steps(s), pages: Page[] = [{ kind: 'today', m: 0, set: 0 }, ...order.flatMap((x, i): Page[] => [{ kind: 'set', ...x }, ...(i < order.length - 1 ? [{ kind: 'rest', ...x } as Page] : [])]), { kind: 'done', m: 0, set: 0 }];
  const now = s.phase === 'today' ? 0 : s.phase === 'done' ? pages.length - 1 : pages.findIndex((p) => p.kind === (s.phase === 'rest' ? 'rest' : 'set') && p.m === s.m && p.set === s.set);
  const [look, setLook] = useState(now); useEffect(() => setLook(now), [now]);
  const wide = room.w - EDGE, back = look !== now;
  const forward = () => (back ? setLook(Math.min(now, look + 1)) : act({ type: s.phase === 'today' ? 'begin' : s.phase === 'ready' ? 'go' : s.phase === 'work' ? 'log' : s.phase === 'rest' ? 'skip' : 'again' }));
  const swipe = Gesture.Pan().runOnJS(true).activeOffsetX([-24, 24]).failOffsetY([-24, 24]).onEnd((e) => { if (e.translationX < -50 && s.phase !== 'done' && s.phase !== 'today') forward(); else if (e.translationX > 50 && s.phase !== 'done') setLook(Math.max(0, look - 1)); });
  const toneAt = (i: number) => { const p = pages[i]; const phase: Phase = p.kind === 'set' ? (i === now ? s.phase : i < now ? 'done' : 'ready') : p.kind; return toneFor(phase); };
  const words = back ? 'Back to now' : s.phase === 'today' ? 'Start legs and arms' : s.phase === 'ready' ? 'Start this set' : s.phase === 'work' ? 'Save this set' : s.phase === 'rest' ? 'Start the next set' : 'Back to today';
  return (
    <GestureDetector gesture={swipe}>
      <View style={v.fill}>
        <Ground color={tone.bg} style={StyleSheet.absoluteFill} />
        {pages.map((p, i) => Math.abs(i - look) > 1 ? null : (
          <Ground key={i} color={toneAt(i).bg} what="background-color, transform" ms={700} style={[v.page, { width: room.w, transform: [{ translateX: (i - look) * wide }], zIndex: i, paddingTop: room.top, paddingBottom: room.bottom + 14 }, i > 0 && v.rounded]}>
            {i === look + 1 ? <Tap label={`Go on: ${pageName(p)}`} onPress={forward} testID="lg3-edge" style={v.edge}><Icon name="chevron-right" color={toneAt(i).fg} size={26} /></Tap> : null}
            <View style={[v.in, { width: i === pages.length - 1 ? room.w - 44 : wide - 42, opacity: i === look ? 1 : 0 }, fade(room.calm, 'opacity', 420)]} pointerEvents={i === look ? 'auto' : 'none'} aria-hidden={i !== look}>
              <Panel page={p} current={i === now} show={i === now && p.kind === 'set'} bg={toneAt(i).bg} tone={toneAt(i)} />
              <Main tone={toneAt(i)} label={i === look ? words : ' '} icon={!back && s.phase === 'work' ? 'check' : undefined} onPress={back ? () => setLook(now) : forward} testID={i === look ? 'lg3-main' : undefined} />
            </View>
          </Ground>
        ))}
        <Paused />
      </View>
    </GestureDetector>
  );
}
const pageName = (p: Page) => (p.kind === 'set' ? `set ${p.set + 1}` : p.kind === 'rest' ? 'save and rest' : p.kind === 'done' ? 'finish' : 'today');

function Panel({ page, current, show, bg, tone }: { page: Page; current: boolean; show: boolean; bg: string; tone: ReturnType<typeof useFlow>['tone'] }) {
  const { s, act, room } = useFlow(), next = nextOf(s), move = moveOf(s, page.m), entry = logged(s, page.m, page.set), after = next ? moveOf(s, next.m) : move, order = steps(s), nth = order.findIndex((x) => x.m === page.m && x.set === page.set) + 1;
  const bar = <View style={v.bar}><T role="label" color={tone.soft} style={v.fill}>{current ? phaseWord(s) : page.kind === 'set' ? 'Saved earlier' : 'Rest'}{page.kind === 'set' ? `, ${nth} of ${totalSets(s)}` : ''}</T><Daylight tone={tone} /><PauseButton tone={tone} /></View>;
  if (page.kind === 'today') return <>{bar}<View style={v.spread}><View><T role="title" size={room.short ? 40 : 50} color={tone.fg} accessibilityRole="header">{WORKOUT}</T><T color={tone.soft}>{planLine(s)}</T></View><PlanList tone={tone} /></View><ShortSwitch tone={tone} style={v.left} /><View style={v.gap} /></>;
  if (page.kind === 'done') return <>{bar}<View style={v.spread}><View><T role="title" size={room.short ? 40 : 50} color={tone.fg} accessibilityRole="header">{s.log.length === totalSets(s) ? 'That’s all of it' : 'Saved so far'}</T><T color={tone.soft}>{doneLine(s)}</T></View><DoneList tone={tone} /></View><Undo tone={tone} /><View style={v.gap} /></>;
  if (page.kind === 'rest') return (
    <>{bar}
      <Big size={room.short ? 112 : 138} tight={1} color={tone.fg} accessibilityRole="timer">{current ? clock(s.restLeft) : '0:00'}</Big>
      <View style={v.longer}><Round tone={tone} icon="minus" label="Rest 15 seconds less" onPress={() => act({ type: 'time', by: -15 })} /><Round tone={tone} icon="plus" label="Rest 15 seconds longer" onPress={() => act({ type: 'time', by: 15 })} testID="lg3-longer" /><T role="small" color={tone.soft}>15 seconds</T></View>
      <View style={v.spread}>{s.note ? <Undo tone={tone} /> : <View />}<View><T role="label" color={tone.soft}>Coming up</T><T role="head" color={tone.fg}>{next?.m === page.m ? `${after.name}, set ${(next?.set ?? 0) + 1}` : after.name}</T><T color={tone.soft}>{after.cues[0].say}</T></View></View>
      <View style={v.controls}><Stepper tone={tone} what="reps" size={30} buttons={48} /><Stepper tone={tone} what="kg" size={30} buttons={48} /></View>
    </>
  );
  return (
    <>{bar}
      <T role="title" size={room.short ? 34 : 42} color={tone.fg} accessibilityRole="header">{move.name}</T><View style={v.marks}>{current ? <SetMarks tone={tone} label /> : <T role="label" color={tone.soft}>{`Set ${page.set + 1}`}</T>}</View>
      <View style={v.stage}>{show ? <Person move={move.id} bg={bg} calm={room.calm} run={s.phase === 'ready' ? 'once' : 'hold'} at={move.cues[0].at} label={`3D person showing a ${move.name.toLowerCase()}`} /> : null}</View>
      {current ? <><T role="lead" color={tone.fg}>{s.phase === 'ready' ? move.setUp : move.cues[0].say}</T><T role="small" color={tone.soft} style={v.more}>{s.phase === 'ready' ? 'Watch one rep, then start when you like.' : move.cues[0].more}</T><View style={v.controls}><Stepper tone={tone} what="reps" size={30} buttons={48} /><Stepper tone={tone} what="kg" size={30} buttons={48} /></View></>
        : entry ? <View style={v.earlier}><T role="lead" color={tone.fg}>{did(entry)}</T><View style={v.longer}><Round tone={tone} icon="minus" label="One rep fewer" onPress={() => act({ type: 'fix', m: page.m, set: page.set, by: -1 })} testID="lg3-fix-less" /><Round tone={tone} icon="plus" label="One rep more" onPress={() => act({ type: 'fix', m: page.m, set: page.set, by: 1 })} /><T role="small" color={tone.soft}>Change the reps</T></View></View> : null}
    </>
  );
}
const v = StyleSheet.create({
  fill: { flex: 1, overflow: 'hidden' }, page: { position: 'absolute', top: 0, bottom: 0, left: 0 }, rounded: { borderTopLeftRadius: 34, borderBottomLeftRadius: 34 }, edge: { position: 'absolute', left: 0, top: 0, bottom: 0, width: EDGE, minWidth: EDGE, zIndex: 2 }, in: { flex: 1, marginLeft: 24 },
  bar: { flexDirection: 'row', alignItems: 'center', minHeight: 48, marginRight: -10 }, spread: { flex: 1, justifyContent: 'space-evenly' }, left: { alignSelf: 'flex-start' }, gap: { height: 14 }, longer: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 }, marks: { marginTop: 8 }, stage: { flex: 1, marginHorizontal: -10, marginVertical: 6 }, more: { minHeight: 44 }, controls: { flexDirection: 'row', gap: 14, marginVertical: 12 }, earlier: { marginBottom: 24, gap: 8 },
});
