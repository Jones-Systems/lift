// 9. Design version of 1: one number beside the person. The number you are working on is lettering the size of the figure, on
// the same quiet blue-grey, and each set is a line that fills.
import { Animated, View } from 'react-native';
import { Figure } from '../Figure';
import { Asking, Btn, C, Enter, IconBtn, logButton, Page, Row, T, Tap, Undo, useCue, useGlide, useSettings } from '../kit';
import { cueNow, entryText, ORDER, planText, SNACKS, tonight, totalReps, weightText, type Flow } from '../model';
import type { MoveId } from '../moves';

const QUIET = C.paper;
/** A set as a line that fills once it is done. */
function Beam({ full, now, label }: { full: boolean; now: boolean; label: string }) {
  const v = useGlide(full ? 1 : 0, 600);
  return <View accessible accessibilityLabel={label} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: now ? C.sageDeep : QUIET, overflow: 'hidden' }}><Animated.View style={{ height: 6, borderRadius: 3, backgroundColor: C.green, width: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} /></View>;
}
export function V9({ f }: { f: Flow }) {
  const { s, act, left: secs, running } = f, { height, scale } = useSettings(), short = height < 740, snack = SNACKS[s.snack], move = s.snack as MoveId, { cue, show, auto } = useCue(), main = logButton(f), t = tonight(s);
  const doing = s.view === 'doing', done = s.view === 'done', later = s.view === 'later', timed = s.mode === 'time', big = done ? (totalReps(s) || s.done.reduce((n, e) => n + (e.seconds ?? 0), 0)) : timed ? secs : s.reps;
  const step = (by: 1 | -1) => act({ type: 'step', field: timed ? 'seconds' : 'reps', by: timed ? by * 10 : by }), turn = (by: number) => act({ type: 'choose', snack: ORDER[(ORDER.indexOf(move) + by + 4) % 4] });
  return (
    <Page bg={C.mist} pad={0} style={{ paddingTop: 0 }}>
      <View style={{ flexGrow: 1, minHeight: short ? 330 : 500 }}>
        <Figure move={move} bg={C.mist} mat="#cddbdc" side={move === 'pushup' ? 1 : 0.5} top={move === 'pushup' ? (short ? 190 : 300) : short ? 56 : 104} bottom={8} cue={cue} hold={done || later ? 'start' : 'far'} label={`3D person doing ${snack.name.toLowerCase()}`} />
        <View pointerEvents="box-none" style={{ paddingTop: short ? 22 : 54, paddingHorizontal: 22 }}>
          <Row style={{ minHeight: 48 }}>
            <Enter on={s.snack} style={{ flex: 1 }}><T kind="head">{snack.name}</T></Enter>
            {s.view === 'offer' ? <><IconBtn icon="chevron-left" label="Snack before this one" bg={QUIET} onPress={() => turn(-1)} /><IconBtn icon="chevron-right" label="Next snack" bg={QUIET} onPress={() => turn(1)} /></> : doing ? <Btn label="Stop here" look="plain" fg={C.green} tall={48} onPress={() => act({ type: 'stop' })} /> : null}
          </Row>
          {later ? null : <View pointerEvents="none"><T kind="hero" size={short || (done && scale > 1.3) ? 130 : 200} line={short || (done && scale > 1.3) ? 128 : 190} color={C.ink} max={1.15} header live>{big}</T><T style={{ marginTop: -4 }}>{done ? (totalReps(s) ? snack.unit : 'seconds') : timed ? (running ? 'seconds left' : 'seconds each set') : 'reps each set'}</T></View>}
        </View>
      </View>
      <View style={{ backgroundColor: C.mist, paddingHorizontal: 22, gap: short ? 8 : 12, paddingTop: 6 }}>
        {later ? <Enter style={{ gap: 14 }}><T kind="head">Ask me again today?</T><Asking f={f} bg={QUIET} /><Btn label="Do another now" tall={62} onPress={() => act({ type: 'again' })} /></Enter> : <>
          <T kind="strong" style={{ minHeight: 26 }}>{done ? (s.counts ? `Tonight is now ${t.minutes} minutes, not 33.` : 'Tonight stays at 33 minutes.') : doing ? cueNow(s) : `${planText(s)}, about 5 minutes`}</T>
          <Row gap={8}>{Array.from({ length: s.sets }, (_, i) => <Beam key={i} full={!!s.done[i]} now={i === s.done.length} label={`Set ${i + 1}, ${s.done[i] ? `${entryText(s.done[i])} done` : 'to do'}`} />)}</Row>
          {done ? <><Undo f={f} /><Btn label={s.counts ? 'Keep tonight full length' : 'Shorten tonight'} look="paper" onPress={() => act({ type: 'set', patch: { counts: !s.counts }, says: s.counts ? 'Tonight is full length' : 'Tonight is shorter' })} /><Btn label={s.stoppedEarly ? 'Finish set 2' : 'Done'} tall={62} onPress={() => act(s.stoppedEarly ? { type: 'resume' } : { type: 'view', view: 'later' })} /></> : <>
            <Row gap={8} style={{ flexWrap: 'wrap' }}>
              <IconBtn icon="minus" label={timed ? 'Ten seconds less' : 'One rep less'} size={58} bg={QUIET} disabled={running} onPress={() => step(-1)} />
              <IconBtn icon="plus" label={timed ? 'Ten seconds more' : 'One rep more'} size={58} bg={QUIET} disabled={running} onPress={() => step(1)} />
              <Tap label={`${weightText(s.weight)}. Tap to add 5 pounds`} onPress={() => act({ type: 'set', patch: { weight: snack.canLoad ? (s.weight >= 30 ? 0 : s.weight + 5) : 0 } })} style={{ flexGrow: 1, paddingHorizontal: 8, minHeight: 58, borderRadius: 29, backgroundColor: QUIET, alignItems: 'center', justifyContent: 'center' }}><T kind="smallStrong" max={1.4}>{weightText(s.weight)}</T></Tap>
              <Tap label={timed ? 'Count reps instead' : 'Go by time instead'} onPress={() => { if (!running) act({ type: 'set', patch: { mode: timed ? 'reps' : 'time' } }); }} style={{ minWidth: 76, minHeight: 58, borderRadius: 29, backgroundColor: QUIET, alignItems: 'center', justifyContent: 'center' }}><T kind="smallStrong" max={1.4}>{timed ? 'Reps' : 'Time'}</T></Tap>
            </Row>
            <Row style={{ justifyContent: 'space-between' }}><Undo f={f} style={{ flex: 1 }} /><Btn label={cue ? 'Show again' : 'Show me'} look="plain" icon="play" fg={C.green} tall={44} onPress={show} /></Row>
            <Btn label={doing ? main.label : 'Start now'} tall={62} onPress={() => { if (doing) main.go(); else { act({ type: 'start' }); auto(); } }} />
          </>}
        </>}
      </View>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 40, backgroundColor: C.mist, zIndex: -1 }} />
    </Page>
  );
}
