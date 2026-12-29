// 6. One question, then one number. Each screen holds a single thing, and while you move the whole screen is the counter.
// New here: tap anywhere to count a rep, without looking for a button.
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Figure } from '../Figure';
import { Asking, Btn, C, Enter, Page, Row, T, Undo, useCue, useSettings, useTop } from '../kit';
import { didText, ORDER, planText, SNACKS, tonight, weightText, type Flow } from '../model';
import type { MoveId } from '../moves';

export function V6({ f }: { f: Flow }) {
  const { s, act, left, running } = f, { height } = useSettings(), space = useTop(), [count, setCount] = useState(0), [between, setBetween] = useState(s.view === 'doing' && s.done.length > 0), [more, setMore] = useState(false), [see, setSee] = useState(false), { cue, show } = useCue(), [load, setLoad] = useState(false);
  const snack = SNACKS[s.snack], move = s.snack as MoveId, n = s.done.length, timed = s.mode === 'time';
  // A finished set, timed or counted, leads to one screen between sets; undoing it goes back to counting.
  useEffect(() => { setCount(0); setSee(false); setBetween(n > 0); setLoad(false); }, [n]);
  const answer = (label: string, go: () => void, main = false) => <Btn key={label} label={label} look={main ? 'solid' : 'soft'} tall={64} onPress={go} />;

  if (s.view === 'doing' && !between) {
    const tap = () => { if (timed) act(running ? { type: 'time-pause', now: Date.now() } : { type: 'time-start', now: Date.now() }); else setCount(Math.min(60, count + 1)); };
    const reached = !timed && count >= s.reps;
    return (
      <View style={{ flex: 1, height, backgroundColor: C.green }}>
        <Pressable testID="ls3-count" accessibilityRole="button" accessibilityLabel={timed ? (running ? 'Pause' : 'Start the time') : `Count one. ${count} so far`} onPress={tap} style={{ flex: 1, paddingTop: space.top + 6, paddingHorizontal: 24 }}>
          <T kind="head" color={C.onDark}>{snack.name}, set {n + 1} of {s.sets}</T>
          <T color={C.softOnDark}>{snack.cues[Math.min(n, 2)]}</T>
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            {see ? <View style={{ position: 'absolute', left: -24, right: -24, top: 0, bottom: 0 }}><Figure move={move} bg={C.green} mat="#0a5f4f" light="night" cue={cue} label={`3D person doing ${snack.name.toLowerCase()}`} /></View>
              : <><T kind="hero" size={height < 740 ? 190 : 250} color={C.onDark} max={1.2} live>{timed ? left : count}</T>
                <T color={C.onDark} style={{ textAlign: 'center' }}>{timed ? (running ? 'Tap anywhere to pause' : 'Tap anywhere to start') : reached ? 'That’s your set. Keep going if you like.' : count ? `of ${s.reps}` : 'Tap anywhere, once for each rep'}</T></>}
          </View>
        </Pressable>
        <View style={{ paddingHorizontal: 18, paddingBottom: space.bottom, gap: 6 }}>
          <Row gap={0} style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <Btn label={see ? 'Back to the count' : 'See the movement'} look="plain" fg={C.onDark} tall={48} onPress={() => { setSee(!see); show(); }} />
            <Btn label="Stop here" look="plain" fg={C.onDark} tall={48} onPress={() => act({ type: 'stop' })} />
          </Row>
          <Row gap={10}>
            <Btn label={timed ? 'Reps instead' : 'One less'} look="glass" tall={64} style={{ flex: 2 }} onPress={() => (timed ? !running && act({ type: 'set', patch: { mode: 'reps' } }) : setCount(Math.max(0, count - 1)))} />
            <Btn label={timed ? 'End set' : count ? `Save ${count}` : `I did ${s.reps}`} look="paper" tall={64} style={{ flex: 3 }} onPress={() => act(timed ? { type: 'time-end' } : { type: 'log', reps: count || s.reps })} />
          </Row>
        </View>
      </View>
    );
  }
  const [title, sub, body] = ((): [string, string, ReactNode] => {
    if (s.view === 'doing') return [load ? 'What did you hold?' : 'Ready for set 2?', load ? 'It’s saved with both sets.' : `${s.done[n - 1].reps ?? `${s.done[n - 1].seconds} seconds`} saved, ${weightText(s.done[n - 1].weight).toLowerCase()}.`, load
      ? <Row gap={10} style={{ flexWrap: 'wrap' }}>{[0, 5, 10, 15, 20, 25].map((w) => <Btn key={w} label={weightText(w)} look={s.weight === w ? 'solid' : 'soft'} tall={64} style={{ flexGrow: 1, minWidth: '30%', paddingHorizontal: 10 }} onPress={() => { act({ type: 'undo' }); act({ type: 'log', reps: s.done[n - 1].reps ?? s.reps, weight: w }); setLoad(false); }} />)}</Row>
      : <>{answer('Start set 2', () => setBetween(false), true)}{snack.canLoad && !timed ? answer('I held a weight', () => setLoad(true)) : null}{answer('That’s enough', () => act({ type: 'stop' }))}</>];
    if (s.view === 'done') return [didText(s), `Take ${n === 1 ? 'this set' : 'these sets'} off tonight’s workout?`, <>{answer(`Yes, make tonight ${tonight({ ...s, counts: true }).minutes} minutes`, () => { act({ type: 'set', patch: { counts: true }, says: 'Tonight is shorter' }); act({ type: 'view', view: 'later' }); }, true)}{answer('No, keep all 33 minutes', () => { act({ type: 'set', patch: { counts: false }, says: 'Tonight is full length' }); act({ type: 'view', view: 'later' }); })}{s.stoppedEarly ? answer('Go back and do set 2', () => { act({ type: 'resume' }); setBetween(false); }) : null}</>];
    if (s.view === 'later') return [s.done.length ? `Tonight, ${tonight(s).minutes} minutes` : 'Another time, then', 'Should Form ask again?', <><Asking f={f} /><View style={{ height: 8 }} />{answer('Do another now', () => act({ type: 'again' }))}</>];
    if (more) return ['Which one?', 'Each takes about 5 minutes.', <>{ORDER.filter((m) => m !== s.snack).map((m) => answer(SNACKS[m].name, () => { act({ type: 'choose', snack: m }); setMore(false); }))}{answer('Back', () => setMore(false))}</>];
    return [`${snack.name}, now?`, `${planText(s)}, about 5 minutes. You’re free until 11:00.`, <>{answer('Yes, start', () => { setCount(0); act({ type: 'start' }); }, true)}{answer(timed ? 'Count reps instead' : `Go by time, ${s.seconds} seconds`, () => act({ type: 'set', patch: { mode: timed ? 'reps' : 'time' } }))}<Row gap={10}><Btn label="Another one" look="soft" tall={64} style={{ flex: 1 }} onPress={() => setMore(true)} /><Btn label="Not now" look="soft" tall={64} style={{ flex: 1 }} onPress={() => act({ type: 'view', view: 'later' })} /></Row></>];
  })();
  return (
    <Page pad={22}>
      <Enter on={title} style={{ flexGrow: 1 }}>
        <View style={{ flexGrow: 1, justifyContent: 'center', gap: 10 }}><T kind="hero" size={height < 740 ? 46 : 60} line={height < 740 ? 50 : 62} header>{title}</T><T size={21} line={29} color={C.soft}>{sub}</T><Undo f={f} /></View>
        <View style={{ gap: 10 }}>{body}</View>
      </Enter>
    </Page>
  );
}
