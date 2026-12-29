// 9. Clinical: in step. Nobody rates anything. The 3D person moves at one steady pace; you move with them and tap when you
// fall out of step. The rep where that happens sets the weight. The check borrows the ghost lap from racing: your own
// earlier half minute of chair stands runs beside today's.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Body } from './Body';
import { CHAIR_SECONDS, compare, loadedBy, MOVES, move, startLight, step, VERDICT, type MoveId, type Weights } from './data';
import { Arrive, Bar, Btn, Changed, ks, Nudge, Screen, T, Tabs, useKit, useScreen, useWeights, useWide, Wrong, type VersionProps } from './kit';

type S = 'home' | 'ready' | 'pace' | 'result' | 'chair' | 'race' | 'raced';
const SHORT: Record<MoveId, string> = { squat: 'Squat', row: 'Row', press: 'Press', overhead: 'Overhead', raise: 'Side raise', hinge: 'Hinge' };
const REPS = 8, REP = 4, ORDER: readonly MoveId[] = ['squat', 'row', 'hinge', 'overhead', 'raise'];
/** When each stand happened in December, in seconds. */
const DECEMBER = [2.4, 5.1, 8.0, 11.2, 14.3, 17.9, 21.4, 25.2, 29.0];
const SAMPLE = [1.9, 3.9, 5.9, 7.8, 9.8, 11.8, 13.8, 15.8, 17.9, 19.9, 21.9, 23.9, 25.9, 27.8, 29.6];

export function V9({ at, seen }: VersionProps) {
  const { skin, calm, scale } = useKit(), { short, h } = useWide(), grown = scale > 1.4;
  const later = at === 'later' || at === 'race' || at === 'compare', w = useWeights((): Weights => (at === 'down' ? { ...startLight(), row: { lb: 5, known: 'tried', why: 'Fell out of step after 4 with 8' } } : at === 'result' ? { ...startLight(), squat: { lb: 12, known: 'tried', why: '8 of 8 in step with 10' } } : later ? { ...startLight(), squat: { lb: 15, known: 'tried', why: '8 of 8 in step with 12' }, row: { lb: 10, known: 'tried', why: '8 of 8 in step with 8' }, hinge: { lb: 15, known: 'tried', why: '7 of 8 in step' } } : startLight()));
  const [screen, go] = useScreen<S>(at === 'pace' || at === 'unwell' ? 'pace' : at === 'result' || at === 'down' ? 'result' : at === 'race' ? 'race' : at === 'compare' ? 'raced' : 'home', seen);
  const [i, setI] = useState(at === 'down' ? 1 : 0), [kept, setKept] = useState(at === 'down' ? 4 : at === 'result' ? 8 : 0), [told, setTold] = useState<string | null>(at === 'down' ? 'Down from 8 to 5. You fell out of step after 4, so the next set is one lighter.' : at === 'result' ? 'Up from 10 to 12. You stayed in step for all 8.' : null), [wrong, setWrong] = useState(at === 'unwell'), [out, setOut] = useState<readonly MoveId[]>([]), [run, setRun] = useState<number[]>(at === 'compare' ? SAMPLE : []), [steps, setSteps] = useState<Partial<Record<MoveId, number>>>(later ? { squat: 8, row: 8, hinge: 7 } : {}), [first, setFirst] = useState<number[] | null>(later ? DECEMBER : null);
  const id = ORDER[i], m = move(id), v = w.now[id], tried = ORDER.filter((x) => w.now[x].known === 'tried').length;

  const finish = (n: number) => {
    setKept(n); setSteps({ ...steps, [id]: n }); const lb = v.lb;
    if (n >= REPS) { w.feel(id, 'light', `8 of 8 in step with ${lb}`); setTold(`Up from ${lb} to ${step(lb, 1)}. You stayed in step for all ${REPS}.`); }
    else if (n >= 6) { w.set(id, lb, `${n} of ${REPS} in step`, 'tried'); setTold(`Stay with ${lb}. In step for ${n}, which is a good place to start.`); }
    else { w.feel(id, 'heavy', `Fell out of step after ${n} with ${lb}`); setTold(`Down from ${lb} to ${step(lb, -1)}. You fell out of step after ${n}, so the next set is one lighter.`); }
    go('result');
  };
  const onward = () => { setTold(null); w.quiet(); let n = i + 1; while (n < ORDER.length && out.includes(ORDER[n])) n += 1; if (n >= ORDER.length) { setI(0); go('home'); } else { setI(n); go('ready'); } };
  const stop = <Wrong open={wrong} onClose={() => setWrong(false)} onStop={(_, place) => { setWrong(false); if (place) setOut(loadedBy(place)); go('home'); }} />;

  if (screen === 'home') return (
    <Screen pad={20} tabs={<Tabs on="progress" />}>
      <T kind="title" size={30} header style={s.date}>{first ? 'Your strength, 9 February' : 'Your strength'}</T>
      <Arrive style={s.block}>
        <View style={grown ? undefined : [ks.row, ks.between]}><T kind="title" size={22}>Weights</T><T size={16} tone="soft">{tried ? `${tried} of 5 found` : w.now.squat.known === 'guess' ? 'Light starts, not tried' : 'Not known yet'}</T></View>
        <View style={s.lines}>{ORDER.filter((x) => !out.includes(x)).map((x) => { const q = w.now[x], ok = q.known === 'tried'; return (
          <Pressable key={x} testID={`tsw-move-${x}`} accessibilityRole="button" accessibilityLabel={`${move(x).name}, ${ok ? `${q.lb} pounds` : 'not known yet'}`} onPress={() => { setI(ORDER.indexOf(x)); go('ready'); }} style={({ pressed }) => [s.lineRow, pressed && ks.pressed]}>
            <T size={17} lines={1} cap={1.5} style={[s.lineName, grown && s.wideName]}>{SHORT[x]}</T><View style={ks.fill}><Steps n={steps[x] ?? 0} thin /></View><T kind={ok ? 'title' : 'body'} size={ok ? 26 : 16} tone={ok ? 'ink' : 'soft'} lines={1} cap={1.5} style={[s.lineLb, grown && s.wideLb]}>{q.known === 'open' ? 'to find' : q.lb}</T>
          </Pressable>
        ); })}</View>
        <Btn id="tsw-go" kind={first ? 'soft' : 'main'} label={tried === 0 ? 'Find them, about 10 minutes' : tried < 5 ? `Next: ${move(ORDER.find((x) => w.now[x].known !== 'tried' && !out.includes(x)) ?? 'squat').name.toLowerCase()}` : 'Find one again'} onPress={() => { const n = ORDER.findIndex((x) => w.now[x].known !== 'tried' && !out.includes(x)); setI(n < 0 ? 0 : n); go('ready'); }} />
        {tried === 0 ? <Btn kind="plain" id="tsw-skip" label="Skip, let my workouts find them" onPress={() => { w.replace(Object.fromEntries(MOVES.map((x) => [x.id, { lb: x.light, known: 'guess', why: 'Light start' }])) as Weights); }} /> : null}
        {out.length ? <Btn kind="plain" left label="Put back what you set aside" onPress={() => setOut([])} style={s.flat} /> : null}
      </Arrive>
      <Arrive delay={60} style={s.block}>
        <View style={grown ? undefined : [ks.row, ks.between]}><T kind="title" size={22}>Chair stands</T><T size={16} tone="soft">{first ? '29 December' : 'Not known yet'}</T></View>
        <Track marks={first ?? []} ghost={null} t={CHAIR_SECONDS} />
        <T size={16} tone="soft">{first ? `${first.length} in half a minute. Six weeks is a fair gap to look again. Whenever you like.` : 'Half a minute, at your own pace. It gives you something to look back at.'}</T>
        <Btn id="tsw-check" kind={first ? 'main' : 'soft'} label={first ? 'Do it beside December' : 'Do it once'} onPress={() => go('chair')} style={ks.gap} />
      </Arrive>
    </Screen>
  );

  if (screen === 'ready') return (
    <Screen pad={20} top={<Bar onBack={() => go('home')} middle={<T size={16} tone="soft" cap={1.3} center>{i + 1} of {ORDER.length}</T>} />} foot={<Btn id="tsw-start" label="Start the pace" onPress={() => go('pace')} />}>
      <Body motion={id} playing={false} back={skin.paper} style={{ height: Math.round(h * (short ? 0.32 : 0.4)), marginHorizontal: -20 }} />
      <T kind="title" size={30} header>{m.name}</T>
      <View style={[ks.row, ks.between, s.pick]}><View style={ks.base}><T kind="title" size={64}>{v.lb}</T><T tone="soft"> lb</T></View><Nudge name={m.name} onLess={() => { w.set(id, step(v.lb, -1), 'You chose this'); w.quiet(); }} onMore={() => { w.set(id, step(v.lb, 1), 'You chose this'); w.quiet(); }} /></View>
      <T>Move with the person for up to {REPS}. Tap once when you can’t keep the pace smoothly. That’s all we need.</T>
    </Screen>
  );

  if (screen === 'pace') return <Pace id={id} lb={v.lb} calm={calm} onBack={() => go('ready')} onWrong={() => setWrong(true)} over={stop} paused={wrong} done={finish} />;

  if (screen === 'result') return (
    <Screen pad={20} top={<Bar onBack={() => { w.undo(); setTold(null); go('ready'); }} label="Do it again" />} foot={<Btn id="tsw-next" label={i + 1 < ORDER.length ? `Next: ${move(ORDER[i + 1]).name.toLowerCase()}` : 'Finish'} onPress={onward} />}>
      <T kind="title" size={30} header style={s.date}>{m.name}</T>
      <View style={[ks.base, s.score]}><T kind="title" size={104}>{v.lb}</T><T size={20} tone="soft">pounds next</T></View>
      <Steps n={kept} /><T style={ks.gap}>In step for {kept} of {REPS}.</T>
      {told ? <View style={ks.gapBig}><Changed text={told} onUndo={() => { w.undo(); setTold(null); setSteps((q) => ({ ...q, [id]: undefined })); }} /></View> : <T tone="soft" style={ks.gapBig}>Put back to {v.lb}.</T>}
      {w.changes[1] ? <T tone="soft" size={16} style={ks.gap}>{move(w.changes[1].id).name}: {w.changes[1].why.toLowerCase()}</T> : null}
      {m.sided ? <T tone="soft" size={16} style={ks.gap}>If one side fell out of step sooner, both use this weight.</T> : null}
    </Screen>
  );

  if (screen === 'chair') return (
    <Screen pad={20} top={<Bar onBack={() => go('home')} />} foot={<Btn id="tsw-start" label="Start half a minute" onPress={() => { setRun([]); go('race'); }} />}>
      <Body motion="chair" rep={4} back={skin.paper} style={{ height: Math.round(h * (short ? 0.32 : 0.42)), marginHorizontal: -20 }} />
      <T kind="title" size={30} header>Standing up from a chair</T>
      <T style={ks.gap}>Chair against a wall, a counter in reach. Hold the phone and tap each time you’re standing. Hands on the chair are fine, and so is stopping early.</T>
      {first ? <T tone="soft" style={ks.gap}>December runs beside you. It isn’t there to beat.</T> : null}
    </Screen>
  );
  if (screen === 'race') return <Race ghost={first} onBack={() => go('chair')} onWrong={() => setWrong(true)} paused={wrong} over={stop} done={(x) => { setRun(x); go('raced'); }} />;

  const verdict = first ? compare('count', first.length, run.length) : null;
  return (
    <Screen pad={20} foot={<><Btn id="tsw-save" label="Keep it" onPress={() => { setFirst(run); go('home'); }} /><Btn kind="plain" label="Something got in the way, don’t count it" onPress={() => go('home')} /></>}>
      <T kind="title" size={30} header style={s.date}>Chair stands</T>
      <View style={[ks.base, s.score]}><T kind="title" size={104}>{run.length}</T><T size={20} tone="soft">in half a minute</T></View>
      <Track marks={run} ghost={first} t={CHAIR_SECONDS} />
      <T size={20} style={ks.gapBig}>{verdict ? VERDICT[verdict] : 'That’s your starting point.'}</T>
      <T tone="soft" style={ks.gap}>{verdict ? `It was ${first?.length} in December. Counted at home, fewer than about five either way can be chance.` : 'There’s nothing to compare it with yet. Six weeks is a fair gap to look again, and you decide when.'}</T>
      <T tone="soft" style={ks.gap}>It doesn’t change your weights. Your workouts do that.</T>
    </Screen>
  );
}

function Steps({ n, live, thin }: { n: number; live?: boolean; thin?: boolean }) {
  const { skin } = useKit();
  return <View style={[s.steps, thin && s.thin]} accessible accessibilityLabel={`${n} of ${REPS} in step`}>{Array.from({ length: REPS }, (_, k) => <View key={k} style={[s.step, { backgroundColor: k < n ? skin.accent : live && k === n ? skin.wash3 : skin.wash2 }]} />)}</View>;
}
function Pace({ id, lb, calm, paused, onBack, onWrong, over, done }: { id: MoveId; lb: number; calm: boolean; paused: boolean; onBack: () => void; onWrong: () => void; over: ReactNode; done: (n: number) => void }) {
  const { skin } = useKit(), { short, h } = useWide(), [t, setT] = useState(-3), [fell, setFell] = useState<number | null>(null), end = useRef(done), still = paused || fell !== null; end.current = done;
  useEffect(() => { if (still) return undefined; const k = setInterval(() => setT((x) => x + 0.25), 250); return () => clearInterval(k); }, [still]);
  const n = Math.max(0, Math.floor(t / REP)), down = t >= 0 && t % REP < REP * 0.6;
  useEffect(() => { if (n >= REPS) end.current(REPS); }, [n]);
  return (
    <Screen pad={20} top={<Bar icon="x" label="Leave this one" onBack={onBack} onWrong={onWrong} middle={<T size={16} tone="soft" cap={1.3} center>{move(id).name}, {lb} lb</T>} />} over={over} foot={fell === null ? <Btn id="tsw-behind" kind="soft" label="I’ve fallen out of step" onPress={() => (t < 0 ? onBack() : setFell(n))} style={s.behind} /> : (
      <Arrive on="fell" style={[s.fell, { backgroundColor: skin.wash }]}>
        <View style={ks.row}><View style={ks.fill}><T kind="title" size={24}>In step for {fell}</T><T size={16} tone="soft">Hands were full? Take one off.</T></View><Nudge name="In step" onLess={() => setFell(Math.max(0, fell - 1))} onMore={() => setFell(Math.min(REPS, fell + 1))} back={skin.paper} /></View>
        <Btn id="tsw-fell" label="That’s right" onPress={() => done(fell)} />
      </Arrive>
    )}>
      <Body motion={id} playing={t >= 0 && !still} rep={REP} back={skin.paper} style={{ height: Math.round(h * (short ? 0.42 : 0.52)), marginHorizontal: -20 }} />
      <View style={[ks.row, ks.between]}><T kind="title" size={72} tab>{t < 0 ? Math.ceil(-t) : Math.min(REPS, n + 1)}</T><T kind="title" size={26} tone="soft" live={calm}>{t < 0 ? 'Get ready' : id === 'squat' || id === 'hinge' ? (down ? 'Down slowly' : 'Up') : down ? 'Out' : 'Back slowly'}</T></View>
      <Steps n={fell ?? n} live={fell === null} />
    </Screen>
  );
}
/** Half a minute from left to right. Each mark is one stand; the pale row is December. */
function Track({ marks, ghost, t }: { marks: readonly number[]; ghost: readonly number[] | null; t: number }) {
  const { skin } = useKit(), at = (x: number) => `${(x / CHAIR_SECONDS) * 96}%` as const;
  return (
    <View style={[s.track, { height: ghost ? 92 : 56 }]} accessible accessibilityLabel={`${marks.length} stands${ghost ? `, ${ghost.length} in December` : ''}`}>
      <View style={[s.run, { backgroundColor: skin.wash, height: ghost ? 92 : 56 }]} /><View style={[s.run, { backgroundColor: skin.wash2, height: ghost ? 92 : 56, width: `${Math.min(100, (t / CHAIR_SECONDS) * 100)}%` }]} />
      {ghost?.map((x) => <View key={`g${x}`} style={[s.tick, { left: at(x), top: 12, backgroundColor: x <= t ? '#ffffff' : skin.wash3 }]} />)}
      {marks.map((x) => <View key={x} style={[s.tick, { left: at(x), bottom: 12, backgroundColor: skin.accent }]} />)}
    </View>
  );
}
function Race({ ghost, paused, onBack, onWrong, over, done }: { ghost: number[] | null; paused: boolean; onBack: () => void; onWrong: () => void; over: ReactNode; done: (x: number[]) => void }) {
  const { skin } = useKit(), [t, setT] = useState(-3), [marks, setMarks] = useState<number[]>([]), end = useRef(done), last = useRef(marks); end.current = done; last.current = marks;
  useEffect(() => { if (paused) return undefined; const k = setInterval(() => setT((x) => Math.min(CHAIR_SECONDS, x + 0.1)), 100); return () => clearInterval(k); }, [paused]);
  useEffect(() => { if (t >= CHAIR_SECONDS) end.current(last.current); }, [t]);
  return (
    <Screen pad={20} top={<Bar icon="x" label="Leave" onBack={onBack} onWrong={onWrong} />} over={over} foot={<Btn kind="plain" id="tsw-done" label="That’s enough for today" onPress={() => done(marks)} />}>
      <Track marks={marks} ghost={ghost} t={Math.max(0, t)} />
      {ghost ? <View style={[ks.row, ks.between, s.legend]}><T size={16} tone="soft">Above, December</T><T size={16} tone="accent" kind="strong">Below, today</T></View> : null}
      <Pressable testID="tsw-tap" accessibilityRole="button" accessibilityLabel="I’m standing" disabled={t < 0} onPress={() => setMarks([...marks, Math.round(t * 10) / 10])} style={({ pressed }) => [s.tap, { backgroundColor: pressed ? skin.wash3 : skin.wash2 }]}>
        <T kind="title" size={132} center tab>{t < 0 ? Math.ceil(-t) : marks.length}</T><T size={20} center>{t < 0 ? 'Sit tall' : 'Tap each time you’re standing'}</T>
      </Pressable>
    </Screen>
  );
}
const s = StyleSheet.create({
  date: { marginTop: 10 }, block: { marginTop: 18 }, lines: { marginTop: 6, marginBottom: 10 }, lineRow: { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 12 }, lineName: { width: 84 }, wideName: { width: 118 }, wideLb: { width: 78 }, lineLb: { width: 54, textAlign: 'right' }, thin: { marginTop: 0, gap: 4 }, flat: { paddingHorizontal: 0 }, pick: { marginVertical: 6 }, score: { gap: 10, marginTop: 14, marginBottom: 8 },
  steps: { flexDirection: 'row', gap: 6, marginTop: 8 }, step: { flex: 1, height: 14, borderRadius: 7 }, behind: { minHeight: 76, borderRadius: 38 }, fell: { borderRadius: 28, padding: 18, gap: 14 }, track: { marginVertical: 12, justifyContent: 'center' }, run: { position: 'absolute', left: 0, right: 0, borderRadius: 24 }, tick: { position: 'absolute', width: 9, height: 28, borderRadius: 5 }, legend: { marginBottom: 12 }, tap: { flexGrow: 1, minHeight: 280, borderRadius: 40, alignItems: 'center', justifyContent: 'center' },
});
