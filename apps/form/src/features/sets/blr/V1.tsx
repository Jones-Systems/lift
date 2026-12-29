// 1. Standard: nobody is shown a difference. The workout just starts each set on the side that has been doing less, that
// side sets the reps, and the other matches it. When the two come out level for a while, the app stops choosing.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { behind, last, lunges, Name, other, swap, TODAY, lr, type Pair, type Side } from './model';
import { Btn, Enter, Go, Page, Press, Row, s, Stepper, Sudden, T, useLook, useRoomy, useStage } from './kit';
import { Figure } from './Figure';
import { sp } from './tokens';

const SETS = 3, WEIGHT = '15 lb in each hand', slower = behind(lunges)?.side ?? 'left', lastBest = Math.min(last(lunges).left ?? 9, last(lunges).right ?? 9) - 1;
type Undo = { sets: Pair[]; half: number | null; first: Side; out: Side | null };
const list = (n: readonly number[]) => (n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} and ${last(n)}`);

export function V1({ state }: { state: string }) {
  const [at, setAt] = useState<'today' | 'set' | 'finish' | 'later'>(state === 'later' ? 'later' : state === 'finish' ? 'finish' : ['set', 'right', 'out'].includes(state) ? 'set' : 'today');
  const [usual, setUsual] = useState<Side>(slower), [first, setFirst] = useState<Side>(state === 'out' ? other(slower) : slower), [out, setOut] = useState<Side | null>(state === 'out' ? slower : null), [sets, setSets] = useState<Pair[]>(state === 'finish' ? [lr(9, 9), lr(9, 9), lr(8, 8)] : []);
  const [half, setHalf] = useState<number | null>(state === 'right' ? 9 : null), [reps, setReps] = useState(lastBest), [why, setWhy] = useState(state === 'why'), [done, setDone] = useState(false), [always, setAlways] = useState(false);
  const [undo, setUndo] = useState<Undo | null>(null), [note, setNote] = useState(''), look = useLook(), { short } = useStage(), roomy = useRoomy();
  const side = half === null ? first : other(first);
  const keep = () => setUndo({ sets, half, first, out });
  const finishSet = (pair: Pair, words: string) => { const next = [...sets, pair]; setSets(next); setHalf(null); setFirst(out ? other(out) : usual); setNote(words); const best = pair[first]; if (best) setReps(best); if (next.length >= SETS) setAt('finish'); };
  const pairOf = (a: number | null, b: number | null): Pair => (first === 'left' ? { left: a, right: b } : { left: b, right: a });
  const log = () => { keep(); if (out) finishSet(pairOf(reps, null), `Set ${sets.length + 1}: ${first} only, ${reps}`); else if (half === null) { setHalf(reps); setNote(`${Name[first]}: ${reps}`); } else finishSet(pairOf(half, reps), `Set ${sets.length + 1}: ${half === reps ? `${reps} each side` : `${first} ${half}, ${other(first)} ${reps}`}`); };
  const both = () => { keep(); finishSet(pairOf(reps, reps), `Set ${sets.length + 1}: ${reps} each side`); };
  const mixed = () => { keep(); setFirst(other(first)); setNote(`${Name[other(first)]}: ${half}`); };
  // Leaving a side out lasts for the rest of today's lunges; the sets that are left are for the other side alone.
  const leave = () => { keep(); setOut(side); const stays = other(side); if (half === null) { setFirst(stays); setNote(`${Name[side]} left out today`); } else { const next = [...sets, pairOf(half, null)]; setSets(next); setHalf(null); setFirst(stays); setNote(`Set ${next.length}: ${stays} only, ${half}`); if (next.length >= SETS) setAt('finish'); } };
  const back = () => { if (undo) { setSets(undo.sets); setHalf(undo.half); setFirst(undo.first); setOut(undo.out); setUndo(null); setNote(''); setAt('set'); } };

  if (at === 'today' || at === 'later') {
    const later = at === 'later';
    return (
      <Page name={later ? 'Today, two weeks on' : 'Today'} tab="today" foot={done && !later ? <Btn kind="quiet" label="See two weeks on" onPress={() => setAt('later')} testID="see-later" /> : <Btn label="Start" onPress={() => { setSets([]); setHalf(null); setNote(''); setUndo(null); setOut(null); setFirst(usual); setReps(later ? 12 : lastBest); setAt('set'); }} testID="start" />}>
        <View style={s.gap4}><T r="small" color={look.soft}>{later ? 'Tuesday, January 12' : TODAY}</T><T r="title" header>Legs and back</T><T r="strong">{done && !later ? 'Lunges done, 22 minutes left' : '34 minutes'}</T></View>
        <View style={st.moves}>
          <View style={[st.lead, { backgroundColor: look.wash, borderRadius: look.round }]}>
            <Row style={s.between}><T r="head">Reverse lunge</T><T r="small" color={look.soft}>3 sets</T></Row>
            {done && !later ? <T testID="did"><T r="strong">{`${list(sets.map((x) => x[usual] ?? x[other(usual)] ?? 0))} on the ${sets.some((x) => x[usual] === null) ? other(usual) : usual}. `}</T>{`Next lunge day starts on the ${usual}.`}</T> : later ? <T testID="either"><T r="strong">{always ? 'Start on the left. ' : 'Start on either side. '}</T>{always ? 'You asked Form to keep it that way.' : 'The last three lunge days came out level, so Form has stopped choosing.'}</T>
              : <T testID="start-side"><T r="strong">{`Start on the ${first}. `}</T>{`It sets the reps, and the ${other(first)} matches it.`}</T>}
            {done && !later ? null : later ? <Go label={always ? 'Undo' : 'Keep starting on the left'} icon={always ? 'undo-2' : undefined} onPress={() => { setUsual('left'); setAlways(!always); }} testID="keep-left" /> : (
              <Row wrap gap={18}>
                <Go label={first === 'left' ? 'Why the left?' : 'Back to the left'} icon={first === 'left' ? (why ? 'chevron-up' : 'chevron-down') : 'undo-2'} onPress={() => { if (first === 'left') setWhy(!why); else { setUsual('left'); setFirst('left'); setWhy(true); } }} testID="why" />
              </Row>
            )}
            {why && !later && !done && first === 'left' ? (
              <Enter style={s.gap8}>
                <T>On your last three lunge days the right did 2 or 3 more. Starting left gives that side your freshest effort. Everyone has a stronger side.</T>
                <Go label="Start on the right instead" onPress={() => { setUsual('right'); setFirst('right'); setWhy(false); }} testID="start-right" />
              </Enter>
            ) : null}
          </View>
          {[['One-arm row', '3 sets, either side first'], ['Calf raise', '2 sets of 12'], ['Push-up', '2 sets of 10']].map(([name, how]) => <View key={name} style={st.move}><T r="strong">{name}</T><T r="small" color={look.soft}>{how}</T></View>)}
        </View>
      </Page>
    );
  }

  if (at === 'finish') {
    const full = sets.filter((x) => x.left !== null && x.right !== null), level = full.length === sets.length && sets.every((x) => x.left === x.right);
    return (
      <Page name="Lunges done" foot={<Btn label="Done" onPress={() => { setDone(true); setAt('today'); }} testID="done" />}>
        <View style={st.finish}>
          <T r="title" header>{level ? 'Both sides did the same' : 'Lunges done'}</T>
          {full.length === sets.length ? null : <Sudden />}
          <T>{level ? `The ${usual} set the reps, and the ${other(usual)} matched them. Next lunge day starts on the ${usual} again, with the same weight.` : full.length === sets.length ? `Next lunge day starts on the ${usual} again.` : `Next lunge day starts on the ${usual} again. A side you leave out is never made up later. If it hurts and doesn’t settle in a few days, see someone about it.`}</T>
          <View style={s.gap4}>
            {sets.map((x, i) => (
              <Row key={i} style={st.setRow} wrap>
                <T r="strong" style={st.setName}>{`Set ${i + 1}`}</T><T style={s.shrink} testID={`set-${i}`}>{`Left ${x.left ?? '–'}   Right ${x.right ?? '–'}`}</T>
                {x.left !== x.right ? <Go label="Swap sides" onPress={() => setSets(sets.map((y, j) => (j === i ? swap(y) : y)))} testID={`swap-${i}`} style={st.push} /> : null}
              </Row>
            ))}
          </View>
          {undo ? <Go label="Undo the last set" icon="undo-2" onPress={back} testID="undo-last" /> : null}
        </View>
      </Page>
    );
  }

  const match = half !== null;
  return (
    <Page name={`Lunges, ${side} leg`} still={!roomy} plain onBack={() => setAt('today')} backLabel="Today" foot={(
      <>
        <Stepper value={reps} onChange={setReps} unit={match ? `to match the ${first}` : 'reps'} testID="reps" size={short ? 52 : 64} />
        <Btn label={`${Name[side]} done: ${reps}`} onPress={log} testID="log" />
        <Go center label={out ? `Bring the ${out} back` : match ? `That was my ${side}` : 'Same on both'} onPress={out ? () => { keep(); setOut(null); setFirst(usual); setNote(`${Name[out]} is back in`); } : match ? mixed : both} testID="second" />
      </>
    )}>
      <View style={[st.setHead, { paddingHorizontal: look.gutter }]}>
        <Row style={s.between}><T r="small" color={look.soft} style={s.shrink}>{`Reverse lunge, set ${sets.length + 1} of ${SETS}. ${WEIGHT}.`}</T></Row>
        <Enter key={`${sets.length}${side}`}><T r="title" header live testID="side">{out ? `${Name[side]} leg only` : match ? `Now the ${side}` : `${Name[side]} leg first`}</T></Enter>
        {out ? <Sudden /> : null}
        <T>{out ? `If the ${out} hurts and doesn’t settle in a few days, see someone about it.` : match ? `Stop at ${half}, even with more in it.` : `As many as you can do well. The ${side} sets the reps.`}</T>
      </View>
      {roomy ? null : <Figure pose="lunge" side={side} playing bg={look.paper} label={`3D person doing a reverse lunge on the ${side} leg`} style={s.fill} />}
      <View style={[st.status, { paddingHorizontal: look.gutter }]}>
        {note ? <Row style={s.between}><T r="strong" live testID="note" style={s.shrink}>{note}</T><Press label="Undo" onPress={back} testID="undo"><T r="strong" color={look.accent}>Undo</T></Press></Row>
          : null}
        {out ? null : <Go center label={`Leave the ${side} out today`} onPress={leave} testID="leave" />}
      </View>
    </Page>
  );
}

const st = StyleSheet.create({
  moves: { marginTop: sp[22], gap: sp[18] }, lead: { marginHorizontal: -sp[8], paddingHorizontal: sp[18], paddingTop: sp[16], paddingBottom: sp[8], gap: sp[8] }, move: { gap: sp[2] },
  setHead: { gap: sp[4] }, status: { minHeight: sp[48], justifyContent: 'center' }, finish: { gap: sp[20], paddingTop: sp[28] }, setRow: { minHeight: sp[48] }, setName: { width: sp[64] }, push: { marginLeft: 'auto' },
});
