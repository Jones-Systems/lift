// 8. Clinical. Learned from the cockpit: a number is said, read back and only then written. There is no talk screen: what is
// said lands on the three numbers of the set, waits there, and is saved when it is confirmed.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Answers, Arrive, Blocked, Body, Btn, Chip, Foot, Heard, IconBtn, MicSign, NoteLine, SampleLines, Sound, Spoken, StopScreen, T, Today, Top, TypeBox, b, ease, useEnv, useScreen, useTalk } from './kit';
import { MOVES, cap, feelWord, numberIn, openAt, reduce, understand, word, type Feel, type LineId } from './model';
import { k, sp } from './tokens';

type Pending = Readonly<{ said: string; reps: number; or?: number; kg: number; feel: Feel }>;
type Step8 = 'idle' | 'hearing' | 'reading' | 'confirm';
const FEELS: readonly Feel[] = ['easy', 'fine', 'heavy'];
const REPORTS: readonly (readonly [string, Pending])[] = [
  ['clear', { said: 'Twelve at fourteen, heavy', reps: 12, kg: 14, feel: 'heavy' }],
  ['loud', { said: 'Tw… at fourteen, heavy', reps: 12, or: 20, kg: 14, feel: 'heavy' }],
  ['short', { said: 'Ten at fourteen, about right', reps: 10, kg: 14, feel: 'fine' }],
];
const ASKS: readonly LineId[] = ['where', 'see', 'knee', 'chest'];

export function V08({ at }: { at: string | null }) {
  const { skin, calm, short } = useEnv(), talk = useTalk(opened(at)), { s, act, say } = talk, row = s.sets[s.set];
  const [view, setView] = useState<'work' | 'said' | 'later'>(at === 'said' ? 'said' : at === 'later' ? 'later' : 'work');
  const [pending, setPending] = useState<Pending | null>(at === 'confirm' ? REPORTS[0][1] : at === 'loud' ? REPORTS[1][1] : null), [step, setStep] = useState<Step8>(at === 'confirm' || at === 'loud' ? 'confirm' : 'idle'), [reached, setReached] = useState(at === 'confirm' || at === 'loud' ? 9 : 0), [log, setLog] = useState<readonly (Pending & { fixed: boolean })[]>(at === 'said' ? [{ ...REPORTS[1][1], or: undefined, fixed: true }] : []), fixed = useRef(false);
  const live = s.mic === 'on', words = pending?.said.split(' ') ?? [];
  useScreen(`${view}-${s.phase}-${step}-${s.stage}`);
  useEffect(() => { if (live && s.stage === 'answering') act({ type: 'mic', on: false }); }, [live, s.stage, act]);
  // Heard word by word, then read back one number at a time.
  useEffect(() => {
    if (step !== 'hearing' && step !== 'reading') return undefined;
    const goal = step === 'hearing' ? words.length + 2 : 3; let i = 0; setReached(calm ? goal : 0);
    const id = setInterval(() => { i += 1; setReached((n) => Math.max(n, i)); if (i >= goal) { clearInterval(id); if (step === 'hearing') { act({ type: 'mic', on: false }); setStep('reading'); } else setStep('confirm'); } }, step === 'hearing' ? 170 : 620);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, calm]);
  if (view === 'later') return (
    <Today day="Thursday" onStart={() => { act({ type: 'restart' }); setLog([]); setView('work'); }}>
      <View style={[z.card, { backgroundColor: skin.tint, borderRadius: skin.radius }]}><T tone="soft">Romanian deadlift, as you confirmed it on Tuesday</T><View style={z.last}>{[['12', 'reps'], ['14', 'kg'], ['heavy', 'last set']].map(([n, unit]) => <View key={unit}><T k="title">{n}</T><T k="small" tone="soft">{unit}</T></View>)}</View><T>Same again today, unless you say otherwise.</T></View>
    </Today>
  );
  if (view === 'said') return (
    <><Top left={<T k="title" accessibilityRole="header">Reports</T>} right={<Sound />} />
      <Body>{log.length ? log.map((r, i) => <View key={i} style={z.report}><T quote tone="soft">{`Heard “${r.said}”`}</T><T strong>{`Read back ${r.reps} reps, ${r.kg} kg, ${feelWord[r.feel]}`}</T><T tone="soft">{r.fixed ? 'You corrected it, then confirmed' : 'You confirmed'}</T></View>) : <T k="lead" tone="soft">No reports in this workout. You logged by hand.</T>}
        {s.turns.filter((x) => x.lineId !== 'twelve').map((x) => <View key={x.id} style={z.report}><T quote tone="soft">{`Asked “${x.said}”`}</T><T strong>{x.reply.big}</T></View>)}</Body>
      <Foot><Btn label="Done" onPress={() => setView('later')} testID="tlc-done" /></Foot></>
  );
  const report = (p: Pending) => { act({ type: 'rest-turn' }); act({ type: 'mic', on: true }); fixed.current = false; setPending(p); setStep('hearing'); };
  const typed = (text: string) => { const n = numberIn(text), l = understand(text, s.move); if (n !== null && l.id === 'twelve') { act({ type: 'rest-turn' }); fixed.current = false; setPending({ said: text, reps: n, kg: row.kg, feel: /easy|light/i.test(text) ? 'easy' : /heavy|hard/i.test(text) ? 'heavy' : 'fine' }); setStep('reading'); } else ask(l.id, l.say); };
  const ask = (id: LineId, text?: string) => { setPending(null); setStep('idle'); say(text ? { id, say: text } : id); };
  const change = (patch: Partial<Pending>) => { if (!pending) return; fixed.current = true; setPending({ ...pending, or: undefined, ...patch }); };
  const cancel = () => { setPending(null); setStep('idle'); act({ type: 'mic', on: false }); };
  const confirm = () => {
    if (!pending || pending.or) return; setLog((all) => [...all, { ...pending, fixed: fixed.current }]);
    if (pending.kg !== row.kg) act({ type: 'step', field: 'kg', by: pending.kg > row.kg ? 1 : -1 });
    say({ id: 'twelve', say: `${word(pending.reps)} reps, ${pending.feel === 'fine' ? 'felt right' : `felt ${pending.feel}`}` }, 'tapped'); setPending(null); setStep('idle');
  };
  const shown = pending && (step === 'reading' || step === 'confirm') ? pending : null;
  const lit = (i: number) => (shown ? (step === 'confirm' || reached > i ? skin.field : skin.tint) : skin.tint);
  const key = (label: string, onPress: () => void, plus: boolean, id: string) => <IconBtn icon={plus ? 'plus' : 'minus'} label={label} onPress={onPress} testID={id} fill={skin.white} />;
  const feelAt = FEELS.indexOf(shown?.feel ?? row.feel ?? 'fine');
  const number = (i: number, name: string, value: string, unit: string, less: () => void, more: () => void, id: string) => (
    <View style={[z.row, short && z.rowShort, { backgroundColor: lit(i) }, ease(calm)]}>
      <View style={b.grow} accessible accessibilityLabel={`${name}: ${value} ${unit}${shown ? ', waiting for you to confirm' : ''}`} testID={id}><T k="small" tone="soft">{name}</T>
        <T k={short ? 'title' : 'far'} maxFontSizeMultiplier={1.05}>{value}{unit ? <T k="lead" tone="soft">{` ${unit}`}</T> : null}</T></View>
      {i === 0 && shown?.or ? [shown.reps, shown.or].map((n) => <Btn key={n} kind="white" label={String(n)} onPress={() => change({ reps: n })} testID={`tlc-pick-${n}`} style={z.pick} />) : <View style={z.keys}>{key(`Less: ${name}`, less, false, `${id}-down`)}{key(`More: ${name}`, more, true, `${id}-up`)}</View>}
    </View>
  );
  const read = shown ? [shown.or ? `${cap(word(shown.reps))} or ${word(shown.or)}?` : `${cap(word(shown.reps))} reps.`, `${cap(word(shown.kg))} kilos.`, `${cap(feelWord[shown.feel])}.`] : [];
  return (
    <View style={b.fill}>
      <Top left={<T strong>{MOVES[s.move].name}</T>} right={<><Sound /><IconBtn icon="list" label="Your reports" onPress={() => setView('said')} testID="tlc-list" /></>} />
      <View style={z.rows} testID="tlc-controls"><View style={[z.one, { backgroundColor: lit(0), borderRadius: skin.radius }]}>
        {number(0, 'Reps', shown?.or ? `${shown.reps}?` : String(shown?.reps ?? row.reps), '', () => (shown ? change({ reps: Math.max(1, shown.reps - 1) }) : act({ type: 'step', field: 'reps', by: -1 })), () => (shown ? change({ reps: shown.reps + 1 }) : act({ type: 'step', field: 'reps', by: 1 })), 'tlc-reps')}
        {number(1, 'Weight', String(shown?.kg ?? row.kg), 'kg', () => (shown ? change({ kg: Math.max(0, shown.kg - 2) }) : act({ type: 'step', field: 'kg', by: -1 })), () => (shown ? change({ kg: shown.kg + 2 }) : act({ type: 'step', field: 'kg', by: 1 })), 'tlc-kg')}
        {number(2, 'Effort', shown || row.feel ? cap(feelWord[shown?.feel ?? row.feel!]) : 'Not said', '', () => (shown ? change({ feel: FEELS[Math.max(0, feelAt - 1)] }) : act({ type: 'feel', feel: FEELS[Math.max(0, feelAt - 1)] })), () => (shown ? change({ feel: FEELS[Math.min(2, feelAt + 1)] }) : act({ type: 'feel', feel: FEELS[Math.min(2, feelAt + 1)] })), 'tlc-feel')}</View>
        <NoteLine talk={talk} plain={s.phase === 'rest' ? `Set ${s.set + 1} logged` : undefined} />
      </View>
      <View style={[b.fill, { backgroundColor: live ? skin.field : skin.paper }, ease(calm)]}>
        <View style={z.sign}><MicSign talk={talk} off="Mic off" on={step === 'hearing' ? 'Mic on' : 'Mic on, go ahead'} />{live || pending ? <Btn small kind="plain" label="Cancel" onPress={cancel} testID="tlc-cancel" /> : null}</View>
        <Body style={z.words}>
          <Blocked talk={talk} />
          {step === 'hearing' ? <T k={short ? 'title' : 'far'}>{words.slice(0, reached).join(' ')}</T>
            : shown ? <Arrive key="read" style={z.gap}><T k={short ? 'title' : 'far'} testID="tlc-answer">{read.map((part, i) => <T key={part} k={short ? 'title' : 'far'} style={step === 'confirm' || reached > i ? null : b.waiting}>{`${i ? ' ' : ''}${part}`}</T>)}</T>{step === 'confirm' ? <><T>{shown.or ? 'It’s loud here. Touch the right one above.' : 'Correct? Nothing is saved until you say so.'}</T><View style={b.rowTight}><Btn style={b.grow} label="Correct" icon="check" onPress={confirm} disabled={!!shown.or} testID="tlc-confirm" /><Btn kind="quiet" style={b.grow} label="Say it again" onPress={() => report(REPORTS[2][1])} testID="tlc-resay" /></View></> : null}</Arrive>
              : s.stage === 'hearing' ? <Heard talk={talk} k={short ? 'title' : 'far'} plain />
                : s.turn ? <Arrive key={s.turn.id} style={z.gap}>{s.turn.lineId === 'twelve' ? null : <Heard talk={talk} k="body" />}<Spoken talk={talk} more="body" far={short ? 'title' : 'far'} /><Answers talk={talk} /></Arrive>
                  : <View style={z.gap}>{live ? <T tone="soft">Say reps, weight and how it felt, or ask.</T> : null}<View style={b.answers}>{REPORTS.slice(0, 2).map(([id, p]) => <Chip key={id} quote fill={live ? skin.white : undefined} label={p.said} onPress={() => report(p)} testID={`tlc-report-${id}`} />)}</View><View style={z.asks}><SampleLines talk={talk} ids={ASKS} label={null} fill={live ? skin.white : undefined} onSay={(id) => ask(id)} /></View></View>}
        </Body>
        {shown || step === 'hearing' ? null : <TypeBox talk={{ ...talk, type: (t) => { if (t.trim()) typed(t); } }} placeholder="Or type: 12 at 14, heavy" style={z.type} />}
      </View>
      <Foot><View style={b.rowTight}><Btn style={b.grow} kind={live ? 'field' : 'quiet'} icon="mic" label={s.stage === 'answering' ? 'Stop' : 'Report'} onPress={() => { if (s.stage === 'answering') { talk.cut(); return; } cancel(); act({ type: 'rest-turn' }); if (s.mic !== 'blocked') act({ type: 'mic', on: !live }); }} testID="tlc-report" disabled={s.mic === 'blocked'} /><Btn style={b.grow} label={s.phase === 'set' ? 'Log set' : s.phase === 'rest' ? `Start set ${s.set + 2}` : 'Finish'} onPress={() => { if (s.phase === 'set') { cancel(); act({ type: 'log' }); } else if (s.phase === 'rest') act({ type: 'start-set' }); else { act({ type: 'finish' }); setView('said'); } }} testID="tlc-log" /></View></Foot>
      <StopScreen talk={talk} onEnd={() => setView('said')} />
    </View>
  );
}

function opened(at: string | null) {
  const s = openAt('romanian-deadlift', at === 'confirm' || at === 'loud' ? null : at === 'said' || at === 'later' ? 'wrote' : at);
  return at === 'said' || at === 'later' ? { ...reduce(s, { type: 'log' }), phase: 'done' as const, turn: null, stage: 'idle' as const, turns: [...s.turns] } : s;
}

const z = StyleSheet.create({
  rows: { paddingHorizontal: k.gutter, gap: sp.s6 }, one: { overflow: 'hidden', paddingVertical: sp.s4 }, row: { flexDirection: 'row', alignItems: 'center', gap: sp.s8, minHeight: sp.s96 - sp.s12, paddingLeft: sp.s16, paddingRight: sp.s10, paddingVertical: sp.s6 }, rowShort: { minHeight: sp.s60, paddingVertical: sp.s2 }, keys: { flexDirection: 'row', gap: sp.s6 }, pick: { minWidth: sp.s72 },
  sign: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: k.gutter }, words: { paddingVertical: sp.s4 }, gap: { gap: sp.s10 }, type: { marginHorizontal: k.gutter, marginBottom: sp.s4 }, asks: { marginHorizontal: -k.gutter }, card: { padding: sp.s16, gap: sp.s12 }, last: { flexDirection: 'row', gap: sp.s32 }, report: { gap: sp.s4, marginBottom: sp.s8 },
});
