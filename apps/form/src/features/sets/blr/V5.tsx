// 5. Refined: a note, once a month. Four quiet minutes beside the counter, then a few sentences that compare each side with
// itself. Months without a check are simply short notes, and a month where nothing moved says so and asks for nothing.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { last, Name, other, plural, swap, testIds, tests, TODAY, lr, type Pair, type Side, type TestId } from './model';
import { Btn, Chip, Enter, Go, Page, Press, Row, s, Stepper, Sudden, T, Tick, useClock, useLook, useStage } from './kit';
import { Figure } from './Figure';
import { sp } from './tokens';

type Results = Partial<Record<TestId, Pair>>;
type NoteId = 'October' | 'November' | 'December' | 'Today';
const often = ['Every month', 'Every three months', 'Only when I ask'] as const;
const doing: Record<TestId, (side: Side) => string> = { stand: (x) => `Your ${x} leg stood for`, carry: (x) => `Your ${x} hand carried for`, sit: (x) => `Your ${x} leg stood you up` };
const unitOf = (id: TestId, n: number) => (id === 'sit' ? plural(n, 'times').replace('1 time', 'once') : plural(n, 'seconds'));

/** One side against itself: what it did, and how that sits beside the last time. */
function line(id: TestId, side: Side, now: number, then: number | null): string {
  const lead = `${doing[id](side)} ${unitOf(id, now)}`;
  if (then === null) return `${lead}.`;
  return Math.abs(now - then) < tests[id].least ? `${lead}, about where it was.` : `${lead}, ${now > then ? 'up' : 'down'} from ${then}.`;
}
const moved = (id: TestId, now: Pair, then: Pair) => (['left', 'right'] as const).some((x) => now[x] !== null && then[x] !== null && Math.abs((now[x] as number) - (then[x] as number)) >= tests[id].least);
/** A side that came out lower than last time by more than a day's ordinary wobble. */
const lower = (id: TestId, now: Pair, then: Pair) => (['left', 'right'] as const).some((x) => now[x] !== null && then[x] !== null && (now[x] as number) <= (then[x] as number) - tests[id].least);

export function V5({ state }: { state: string }) {
  const [at, setAt] = useState<'today' | 'note' | 'ready' | 'check' | 'often'>(state === 'note' || state === 'missed' || state === 'quiet' ? 'note' : state === 'ready' ? 'ready' : state === 'check' ? 'check' : 'today');
  const [which, setWhich] = useState<NoteId>(state === 'missed' ? 'November' : state === 'quiet' ? 'Today' : 'December'), [pace, setPace] = useState(0), [list, setList] = useState<TestId[]>([...testIds]), [step, setStep] = useState(0);
  const [results, setResults] = useState<Results>(state === 'quiet' ? { stand: lr(24, 32), carry: lr(37, 43), sit: lr(5, 6) } : {});
  const look = useLook(), fresh = Object.keys(results).length > 0;
  const finish = (all: Results) => { setResults(all); setWhich(Object.keys(all).length ? 'Today' : 'December'); setAt('note'); };

  if (at === 'today') return (
    <Page name="Today" tab="today">
      <View style={st.page}>
        <View style={s.gap4}><T color={look.soft}>{TODAY}</T><T r="title" header>A rest day</T></View>
        <Press onPress={() => setAt('note')} testID="open-note" style={[st.letter, { backgroundColor: look.wash, borderRadius: look.round }]}>
          <T color={look.soft}>December’s note</T><T r="head">Your left leg stands for longer than it did in October.</T><T r="strong" color={look.accent}>Read it</T>
        </Press>
        <T color={look.soft}>Your next workout is on Thursday.</T>
      </View>
    </Page>
  );
  if (at === 'often') return (
    <Page name="How often" onBack={() => setAt('note')} backLabel="The note">
      <View style={st.page}><T r="title" header>How often should Form ask?</T>
        <View style={s.gap12}>{often.map((x, i) => <Chip key={x} role="radio" label={x} on={pace === i} onPress={() => setPace(i)} testID={`often-${i}`} style={st.wide} />)}</View>
        <T color={look.soft}>{pace === 2 ? 'Your notes stay here. A check is always one tap away.' : 'You’ll see one line on Today. It leaves by itself after a week.'}</T>
      </View>
    </Page>
  );
  if (at === 'ready') return (
    <Page name="Before the check" onBack={() => setAt('note')} backLabel="The note" foot={<Btn label="I’m beside the counter" disabled={!list.length} onPress={() => { setStep(0); setAt('check'); }} testID="begin" />}>
      <View style={st.page}>
        <Sudden />
        <T r="title" header>Four minutes, beside a counter or a wall</T>
        <T>Shoes off or on, as long as it’s the same each month. Leave out anything you’d rather not do today.</T>
        <View>{testIds.map((id) => <Tick key={id} label={tests[id].name} on={list.includes(id)} onPress={() => setList(testIds.filter((x) => (x === id ? !list.includes(id) : list.includes(x))))} testID={`pick-${id}`} />)}</View>
      </View>
    </Page>
  );
  if (at === 'check') return <Check key={list[step]} id={list[step] ?? 'stand'} of={`${step + 1} of ${list.length}`} onBack={() => setAt('ready')} onDone={(pair) => { const all = pair ? { ...results, [list[step]]: pair } : results; if (step + 1 < list.length) { setResults(all); setStep(step + 1); } else finish(all); }} />;

  const ids = testIds.filter((id) => results[id]), quiet = ids.every((id) => !moved(id, results[id] as Pair, last(tests[id].done))), down = ids.some((id) => lower(id, results[id] as Pair, last(tests[id].done)));
  return (
    <Page name={`${which === 'Today' ? 'Today' : which}’s note`} onBack={() => setAt('today')} backLabel="Today" foot={which === 'Today' ? <Btn kind="quiet" label="Close the note" onPress={() => setAt('today')} testID="close" /> : <Btn label={which === 'December' && !fresh ? 'Do January’s check early' : 'Do a check now'} onPress={() => { setResults({}); setAt('ready'); }} testID="check" />}>
      <Row wrap gap={0} style={st.months}>{(['October', 'November', 'December', ...(fresh ? ['Today' as const] : [])] as NoteId[]).map((m) => <Press key={m} role="tab" label={m} on={m === which} onPress={() => setWhich(m)} testID={`month-${m}`} style={st.month}><T r={m === which ? 'strong' : 'body'} color={m === which ? look.accent : look.soft} style={m === which ? st.under : null}>{fresh && m !== 'Today' ? m.slice(0, 3) : m}</T></Press>)}</Row>
      <Enter key={which} style={st.note}>
        {which === 'December' ? (
          <>
            <T r="title" header testID="note-title">The left is catching up</T>
            <T>{line('stand', 'left', 22, 14)} {line('stand', 'right', 33, 31)}</T><T>{line('carry', 'left', 36, 28)} {line('carry', 'right', 45, 44)}</T>
            <T>Nothing needs doing. If you’d like one small thing, start your lunges on the left.</T>
          </>
        ) : which === 'October' ? (
          <><T r="title" header testID="note-title">Somewhere to start</T><T>{line('stand', 'left', 14, null)} {line('stand', 'right', 31, null)}</T><T>{line('carry', 'left', 28, null)} {line('carry', 'right', 44, null)}</T><T>Everyone has a stronger side. You’re right-handed, and your left ankle was sprained in 2019. This is only a first look.</T></>
        ) : which === 'November' ? (
          <><T r="title" header testID="note-title">No check this month</T><T>That’s all there is to say. December was compared with October instead, and nothing was lost.</T></>
        ) : (
          <>
            <T r="title" header testID="note-title">{quiet ? 'A quiet month' : 'A little has moved'}</T>
            {down ? <Sudden /> : null}
            {quiet ? <T>Everything is about where it was earlier in December. A few seconds either way comes and goes.</T> : null}
            {quiet ? ids.map((id) => <T key={id}><T r="strong">{`${tests[id].name}. `}</T>{`Left ${results[id]?.left}, right ${results[id]?.right} ${tests[id].unit}.`}</T>) : ids.map((id) => <T key={id}>{(['left', 'right'] as const).filter((x) => results[id]?.[x] !== null).map((x) => line(id, x, results[id]?.[x] as number, last(tests[id].done)[x])).join(' ')}</T>)}
            <T>{quiet ? 'Nothing needs doing until the end of January.' : `One check is only one day. January’s will say whether it stays.${down ? ' If a side feels different, ask a doctor.' : ''}`}</T>
            {ids.length < 3 ? <T color={look.soft}>{`Left out today: ${testIds.filter((x) => !results[x]).map((x) => tests[x].name.toLowerCase()).join(', ')}.`}</T> : null}
          </>
        )}
      </Enter>
      <Row wrap gap={18} style={st.foot}><Go label={pace === 2 ? 'Asks only when you do' : `Asks ${often[pace].toLowerCase()}`} icon="calendar-days" onPress={() => setAt('often')} testID="often" /></Row>
      {which === 'Today' ? null : <Sudden />}
    </Page>
  );
}

/** One test, left first, then right. The clock starts and stops on the same large button. */
function Check({ id, of, onDone, onBack }: { id: TestId; of: string; onDone: (pair: Pair | null) => void; onBack: () => void }) {
  const [pair, setPair] = useState<Pair>({ left: null, right: null }), [side, setSide] = useState<Side>('left'), [count, setCount] = useState(last(tests[id].done).left ?? 5), clock = useClock(), look = useLook(), { short } = useStage(), test = tests[id];
  const full = pair.left !== null && pair.right !== null, timed = id !== 'sit', body = id === 'carry' ? 'hand' : 'leg';
  const put = (n: number) => { const next = { ...pair, [side]: n }; clock.clear(); setPair(next); if (next[other(side)] === null) setSide(other(side)); };
  return (
    <Page name={`${test.name}, ${of}`} onBack={onBack} backLabel="Before you start" foot={full ? <><Btn label="Keep these" onPress={() => onDone(pair)} testID="keep" /><Row wrap style={s.between}><Go label={`I mixed up my ${body}s`} onPress={() => setPair(swap(pair))} testID="mixed" /><Go label="Again" icon="repeat" onPress={() => { setPair({ left: null, right: null }); setSide('left'); }} testID="again" /></Row></> : (
      <>
        {timed ? <Btn label={clock.running ? 'Stop' : `Start, ${side} ${body}`} onPress={() => (clock.running ? put(Math.min(test.stop, clock.stop())) : clock.start())} testID="clock" /> : <Btn label={`${Name[side]} leg: ${count}`} onPress={() => put(count)} testID="clock" />}
        <Go center label="Leave this one out" onPress={() => onDone(null)} testID="skip" />
      </>
    )}>
      <View style={st.check}>
        <T color={look.soft}>{of}</T><T r="title" header>{test.name}</T><T r="strong">{test.safe}</T>
        {full ? <Enter style={s.gap12}>{lower(id, pair, last(test.done)) ? <Sudden /> : null}<T testID="result">{line(id, 'left', pair.left as number, last(test.done).left)}</T><T>{line(id, 'right', pair.right as number, last(test.done).right)}</T></Enter> : (
          <>
            <T>{test.how}</T>
            {id === 'stand' && !clock.running ? <Figure pose="stand" side={side} bg={look.paper} label={`3D person standing on the ${side} leg`} style={{ height: short ? 170 : 270 }} /> : null}
            {timed && (clock.running || id === 'carry') ? <View style={st.clock}><T r="number" size={88} testID="secs">{clock.secs}</T><T color={look.soft}>{`${side} ${body}`}</T></View> : null}
            {timed ? null : <View style={st.clock}><Stepper value={count} onChange={setCount} unit="times" sub={`times, ${side} leg`} max={test.stop} testID="count" /></View>}
          </>
        )}
      </View>
    </Page>
  );
}

const st = StyleSheet.create({ page: { gap: sp[24], paddingTop: sp[12] }, letter: { padding: sp[24], gap: sp[10], justifyContent: 'flex-start' }, months: { marginLeft: -sp[7] }, month: { paddingHorizontal: sp[7] }, under: { textDecorationLine: 'underline' }, note: { gap: sp[18], paddingTop: sp[18] }, foot: { marginTop: sp[18] }, wide: { minHeight: sp[56], borderRadius: sp[28] }, check: { gap: sp[12], paddingTop: sp[4] }, clock: { alignItems: 'center', paddingVertical: sp[28] } });
