// 7. Propped up sideways. You set five minutes in portrait, stand the phone on its side and step back: work and rest follow
// each other and log themselves, in type you can read from across the room. New here: hands-free snacks.
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Figure } from '../Figure';
import { Btn, C, Enter, Page, Row, T, Tap, SettingsContext, Undo, useCue, useSettings, useTop } from '../kit';
import { didText, ORDER, SNACKS, tonight, type Flow } from '../model';
import type { MoveId } from '../moves';

type Phase = 'ready' | 'work' | 'rest';
const RESTS = [30, 60, 90], WORKS = [30, 40, 60], READY = 8;

export function V7({ f }: { f: Flow }) {
  const { s, act } = f, settings = useSettings(), { height } = settings, short = height < 740, [rest, setRest] = useState(60), move = s.snack as MoveId, snack = SNACKS[move], { cue, show } = useCue(), total = READY + s.sets * s.seconds + (s.sets - 1) * rest;
  if (s.view !== 'offer' && s.view !== 'later') return <SettingsContext.Provider value={{ ...settings, scale: Math.min(settings.scale, short ? 1.15 : 1.3) }}><Side f={f} rest={rest} /></SettingsContext.Provider>;
  const pick = <V extends number>(label: string, list: readonly V[], value: number, set: (v: V) => void) => (
    <Row style={{ justifyContent: 'space-between' }}><T kind="strong">{label}</T><Row gap={6}>{list.map((v) => <Tap key={v} role="radio" chosen={v === value} label={`${label} ${v} seconds`} onPress={() => set(v)} style={{ width: 62, minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: v === value ? C.green : C.mist }}><T kind="strong" color={v === value ? C.onDark : C.ink} max={1.4}>{v}</T></Tap>)}</Row></Row>
  );
  const strip = [{ kind: 'rest', n: READY }, ...Array.from({ length: s.sets * 2 - 1 }, (_, i) => (i % 2 ? { kind: 'rest', n: rest } : { kind: 'work', n: s.seconds }))];
  return (
    <Page pad={22}>
      <Enter on={s.view} style={{ gap: 4 }}>
        <T kind="title" size={short ? 32 : 36} header>{s.done.length ? didText(s) : 'Prop it up, step back'}</T>
        <T color={C.soft}>{s.done.length ? (s.counts ? `Tonight is now ${tonight(s).minutes} minutes.` : 'Tonight stays at 33 minutes.') : 'Lean your phone on its side. It keeps time and saves each set for you.'}</T>
      </Enter>
      <View style={{ flexGrow: 1, minHeight: 170, marginHorizontal: -22 }}><Figure move={move} bg={C.paper} mat={C.mist} cue={cue} label={`3D person doing ${snack.name.toLowerCase()}`} /><Btn label="Show me" look="plain" icon="play" tall={44} style={{ position: 'absolute', right: 14, bottom: 0 }} onPress={show} /></View>
      <View style={{ gap: short ? 10 : 16 }}>
        <Row gap={6} style={{ flexWrap: 'wrap' }}>{ORDER.map((m) => <Tap key={m} role="radio" chosen={m === move} label={SNACKS[m].name} onPress={() => act({ type: 'choose', snack: m })} style={{ minHeight: 48, borderRadius: 24, paddingHorizontal: 15, justifyContent: 'center', backgroundColor: m === move ? C.green : C.mist }}><T kind="smallStrong" color={m === move ? C.onDark : C.ink}>{SNACKS[m].name}</T></Tap>)}</Row>
        {pick('Work, seconds', WORKS, s.seconds, (v) => act({ type: 'set', patch: { seconds: v } }))}
        {pick('Rest, seconds', RESTS, rest, setRest)}
        <View accessible accessibilityLabel={`${s.sets} sets, ${Math.round(total / 6) / 10} minutes in all`} style={{ gap: 6 }}>
          <Row gap={3}>{strip.map((p, i) => <View key={i} style={{ flexGrow: p.n, height: 14, borderRadius: 7, backgroundColor: p.kind === 'work' ? C.green : C.mistDeep }} />)}</Row>
          <T kind="small" color={C.soft}>{s.sets} sets, {Math.floor(total / 60)} min {total % 60} sec in all</T>
        </View>
        <Row gap={8}><Btn label={s.sets === 2 ? 'Add a set' : 'Back to 2 sets'} look="soft" tall={58} style={{ flex: 2, paddingHorizontal: 8 }} onPress={() => act({ type: 'set', patch: { sets: s.sets === 2 ? 3 : 2 } })} /><Btn label="Start" tall={58} style={{ flex: 3 }} onPress={() => { const sets = s.sets, seconds = s.seconds; act({ type: 'choose', snack: move }); act({ type: 'set', patch: { mode: 'time', sets, seconds } }); act({ type: 'start' }); }} /></Row>
        <Undo f={f} height={0} only={(t) => t.startsWith('Stopped')} />
      </View>
    </Page>
  );
}

/** The sideways screen. Its type is already made for reading across a room, so larger text grows it only a little. On an upright phone it is drawn on its side; on a phone already turned it simply fills the screen. */
function Side({ f, rest }: { f: Flow; rest: number }) {
  const { s, act, left, running } = f, { width, height } = useSettings(), space = useTop(), upright = width < height, W = upright ? height : width, H = upright ? width : height, snack = SNACKS[s.snack], move = s.snack as MoveId, { cue, auto } = useCue();
  const n = s.done.length, over = s.view === 'done', [phase, setPhase] = useState<Phase>(n ? 'rest' : 'ready'), [wait, setWait] = useState(n ? rest : READY), [held, setHeld] = useState(false), seen = useRef(n);
  // A saved set leads to a rest; taking it back leads to that set again.
  useEffect(() => { if (n === seen.current) return; const more = n > seen.current; seen.current = n; setPhase(more ? 'rest' : 'ready'); setWait(more ? rest : READY); }, [n, rest]);
  useEffect(() => {
    if (over || held || phase === 'work') return undefined;
    if (wait <= 0) { setPhase('work'); act({ type: 'set', patch: { mode: 'time' } }); act({ type: 'time-start', now: Date.now() }); auto(); return undefined; }
    const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t);
    // `auto` and `act` never change what this waits for.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wait, phase, held, over]);
  const working = phase === 'work' && !over, bg = over ? C.mist : working ? C.sage : C.mist, fg = C.ink, soft = C.soft, pale = C.paper;
  const pause = () => { if (over) return; if (working) act(running ? { type: 'time-pause', now: Date.now() } : { type: 'time-start', now: Date.now() }); else setHeld(!held); };
  const stopped = working ? !running : held, side = H < 390 ? 118 : 140;
  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <View style={{ position: 'absolute', width: W, height: H, left: (width - W) / 2, top: (height - H) / 2, transform: [{ rotate: upright ? '90deg' : '0deg' }], backgroundColor: bg, flexDirection: 'row' }}>
        <View style={{ width: '40%' }}><Figure move={move} bg={bg} mat={working ? C.sageDeep : '#cddbdc'} cue={cue} hold={working ? 'far' : 'start'} top={14} bottom={14} label={`3D person doing ${snack.name.toLowerCase()}`} /></View>
        <View style={{ flex: 1, paddingVertical: 16, paddingRight: upright ? space.bottom + 14 : 20 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={over ? didText(s) : stopped ? 'Carry on' : 'Pause'} onPress={pause} style={{ flex: 1, justifyContent: 'center' }}>
            {over ? <Enter on="over"><T kind="hero" size={H < 390 ? 46 : 56} line={H < 390 ? 50 : 60} max={1.2} color={fg} header>{didText(s)}</T><T size={24} line={32} max={1.4} color={soft}>{s.counts ? `Tonight is now ${tonight(s).minutes} minutes, not 33.` : 'Tonight stays at 33 minutes.'}</T></Enter>
              : <><T kind="head" size={26} line={34} max={1.3} color={fg}>{working ? `${snack.name}, set ${n + 1} of ${s.sets}` : phase === 'rest' ? `Rest. Set ${n + 1} is next` : 'Step back and get set'}</T>
                <T kind="hero" size={side * 1.3} line={side * 1.24} max={1.05} color={fg} live>{working ? left : wait}</T>
                <T size={22} line={29} max={1.3} color={soft}>{stopped ? 'Paused. Tap to carry on.' : snack.cues[Math.min(n, 2)]}</T></>}
          </Pressable>
          {over ? <Undo f={f} style={{ marginBottom: 6 }} /> : null}
          <Row gap={8} style={{ minHeight: 56 }}>
            {over ? <><Btn label="Done" tall={56} style={{ minWidth: 100 }} onPress={() => act({ type: 'view', view: 'later' })} />{s.stoppedEarly ? <Btn label="Carry on" look="paper" tall={56} style={{ flexShrink: 1 }} onPress={() => { setPhase('ready'); setWait(READY); act({ type: 'resume' }); }} /> : null}<Btn label={s.counts ? 'Keep tonight full' : 'Shorten tonight'} look="paper" tall={56} style={{ flexShrink: 1 }} onPress={() => act({ type: 'set', patch: { counts: !s.counts } })} /></>
              : <><Btn label={working ? 'End set now' : 'Skip ahead'} bg={pale} fg={fg} tall={56} onPress={() => { if (working) act({ type: 'time-end' }); else { setHeld(false); setWait(0); } }} /><Btn label="Stop" bg={pale} fg={fg} tall={56} onPress={() => act({ type: 'stop' })} />{phase === 'rest' ? <Undo f={f} brief={W < 740} /> : null}</>}
          </Row>
        </View>
      </View>
    </View>
  );
}
