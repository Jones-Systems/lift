// What slides up over a screen: the shorter workout, finishing early, a saved workout, and today's movements.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { SheetSpec } from '../a/frame';
import { Txt } from '../a/primitives';
import { t, tabular } from '../a/theme';
import type { Api } from './app';
import { CREW, currentMove, entriesIn, entriesOf, load, PLAN, planMoves, planTotals, setsOf, setWord, shorthand, spoken, type Entry } from './model';
import { k, skin } from './tokens';
import { Credit, Crew, Figurine, MoveRow, Push, Rise, SetsLine } from './ui';

const Lines = ({ entries }: { entries: readonly Entry[] }) => <>{entries.map((e, i) => { const m = PLAN.find((x) => x.id === e.move)!; return <Rise key={e.move} order={i}><SetsLine move={e.move} name={m.name} kg={load(e.kg, m.each)} reps={e.reps} seed={i} /></Rise>; })}</>;

function CrewSheet() {
  const [cheers, setCheers] = useState(0);
  return (
    <View style={s.body}>
      <View style={s.row}><Crew size={k.crewBig} of={CREW.of} moved={CREW.moved} hop={cheers} /></View>
      <Txt role="body" style={[s.first, s.centre]}>{`${CREW.moved} of ${CREW.of} moved this week. One is still snoozing.`}</Txt>
      <Push tone="sun" label={cheers ? 'Cheer again' : 'Cheer them on'} onPress={() => setCheers((n) => n + 1)} style={s.first} testID="d-cheer" />
      <Txt role="caption" accessibilityLiveRegion="polite" style={[s.second, s.centre, s.soft]}>{cheers ? 'They heard you! (Just a demo: nothing was sent.)' : 'A sample group.'}</Txt>
    </View>
  );
}

export function sheetFor({ state, act, closeSheet }: Api): SheetSpec | null {
  if (state.sheet === 'list') return {
    id: 'd-sheet-list', title: 'Today’s movements', closeId: 'd-sheet-close',
    body: <View style={s.body}>{planMoves(state.plan).map((m, i) => <Rise key={m.id} order={i}><MoveRow move={m.id} name={m.name} detail={shorthand(m, state.plan)} spokenDetail={spoken(m, state.plan)} seed={i} done={state.logged.filter((c) => c.move === i).length >= setsOf(m, state.plan) ? 'Done' : undefined} onPress={() => closeSheet(() => act({ type: 'open-moves', id: m.id }))} /></Rise>)}<Credit style={s.credit} /></View>,
  };
  if (state.sheet === 'history') {
    const r = state.history.find((x) => x.id === state.historyOpen); if (!r) return null;
    return { id: 'd-sheet-history', title: r.day, closeId: 'd-sheet-close', label: 'Saved workout', body: <View style={s.body}><Txt role="meta" style={[tabular, s.soft]}>{`${r.min} min · ${setWord(r.sets)}${r.partial ? ' · part of the plan' : ''}`}</Txt><Lines entries={entriesIn(state, r.id)} /><Credit style={s.credit} /></View> };
  }
  if (state.sheet === 'crew') return { id: 'd-sheet-crew', title: CREW.name, closeId: 'd-sheet-close', body: <CrewSheet /> };
  if (state.sheet === 'pause' || state.sheet === 'unwell' || state.sheet === 'hard') {
    const n = state.logged.length, m = currentMove(state), resume = () => closeSheet(), over = state.session?.status === 'complete';
    const finish = <Push tone="quiet" label={n ? 'Finish here' : 'End workout'} onPress={() => act({ type: 'open-sheet', sheet: 'finish' })} style={s.second} testID="d-pause-finish" />;
    const ask = <Push tone="quiet" label="Ask the coach" icon="message-circle" onPress={() => closeSheet(() => act({ type: 'ask-coach', now: Date.now() }))} style={s.second} testID="d-ask" />;
    if (state.sheet === 'unwell') return { id: 'd-sheet-pause', title: 'Take care of you', closeId: 'd-sheet-close', body: <View style={s.body}><Rise><Txt role="body">Sit down, breathe and have some water. It’s fine to stop here.</Txt><Txt role="body" style={s.second}>Chest pain, trouble breathing or feeling faint? Get medical help now.</Txt></Rise><Push label={n ? `Save ${setWord(n)} and stop` : 'End workout'} onPress={() => closeSheet(() => act(n ? { type: 'save', now: Date.now() } : { type: 'end-without-saving' }))} style={s.first} testID="d-unwell-stop" /><Push tone="quiet" label="I’m ready to go on" onPress={resume} style={s.second} testID="d-resume" /></View> };
    if (state.sheet === 'hard') return { id: 'd-sheet-pause', title: 'Let’s change it', closeId: 'd-sheet-close', body: <View style={s.body}><Rise><Txt role="body">{`${m.name} at ${load(state.draft.kg, m.each)}`}</Txt></Rise>{state.draft.kg > 0 && !over ? <Push label="Use less weight" onPress={() => closeSheet(() => act({ type: 'lighter' }))} style={s.first} testID="d-lighter" /> : null}{over ? null : <Push tone="quiet" label={`Skip ${m.name.toLowerCase()}`} onPress={() => closeSheet(() => act({ type: 'skip-move' }))} style={s.second} testID="d-skip-move" />}{ask}</View> };
    return { id: 'd-sheet-pause', title: 'Paused', closeId: 'd-sheet-close', body: (
      <View style={s.body}>
        <Push label="Keep going" onPress={resume} testID="d-resume" />
        <Txt role="bodyStrong" style={s.first}>Need a hand?</Txt>
        <Push tone="quiet" label="I’m not feeling well" onPress={() => act({ type: 'open-sheet', sheet: 'unwell' })} style={s.second} testID="d-unwell" />
        <Push tone="quiet" label="This isn’t working for me" onPress={() => act({ type: 'open-sheet', sheet: 'hard' })} style={s.second} testID="d-hard" />
        {ask}{finish}
      </View>
    ) };
  }
  if (state.sheet === 'finish') {
    const n = state.logged.length, all = planTotals(state.plan).sets;
    return n === 0 ? { id: 'd-sheet-finish', title: 'Stop here?', closeId: 'd-sheet-close', body: <View style={s.body}><Txt role="body">Nothing is logged yet, so nothing is saved.</Txt><Push label="Keep going" onPress={() => closeSheet()} style={s.first} testID="d-keep-going" /><Push tone="quiet" label="End workout" onPress={() => closeSheet(() => act({ type: 'end-without-saving' }))} style={s.second} testID="d-end" /></View> }
      : { id: 'd-sheet-finish', title: n < all ? 'Finish early?' : 'All done?', closeId: 'd-sheet-close', body: <View style={s.body}><Txt role="meta" style={[tabular, s.soft]}>{`${n} of ${all} sets logged`}</Txt><Lines entries={entriesOf(state.logged, state.plan)} /><Push label={`Save ${setWord(n)}`} onPress={() => closeSheet(() => act({ type: 'save', now: Date.now() }))} style={s.first} testID="d-finish-save" /><Push tone="quiet" label="Keep going" onPress={() => closeSheet()} style={s.second} testID="d-keep-going" /><Credit style={s.credit} /></View> };
  }
  if (state.sheet === 'adjust') {
    const short = planTotals('short'), full = planTotals('full');
    return { id: 'd-sheet-adjust', title: '20 minutes is plenty', closeId: 'd-sheet-close', body: (
      <View style={s.body}>
        <View style={s.row}>{planMoves('short').map((m, i) => <Rise key={m.id} order={i} hop style={s.cell}><Figurine move={m.id} seed={i} /><Txt role="caption" style={s.centre}>{m.name}</Txt><Txt role="caption" style={[tabular, s.soft]}>{`${m.short} × ${m.defReps}`}</Txt></Rise>)}</View>
        <Txt role="body" style={s.first}>{`${short.sets} sets instead of ${full.sets}. The Romanian deadlift and calf raise wait for another day.`}</Txt>
        <Push label="Make it 20 minutes" onPress={() => closeSheet(() => act({ type: 'apply-short' }))} style={s.first} testID="d-apply-short" /><Push tone="quiet" label={`Keep ${full.minutes} minutes`} onPress={() => closeSheet()} style={s.second} testID="d-keep-full" /><Credit style={s.credit} />
      </View>
    ) };
  }
  return null;
}

const s = StyleSheet.create({
  body: { paddingTop: t.space.s8 }, soft: { color: skin.soft }, centre: { textAlign: 'center' }, row: { flexDirection: 'row', justifyContent: 'space-around', marginTop: t.space.s8 }, cell: { alignItems: 'center', maxWidth: k.grid, flexShrink: 1 },
  first: { marginTop: t.space.s16 }, second: { marginTop: t.space.s8 }, credit: { paddingHorizontal: 0 },
});
