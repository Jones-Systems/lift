// 8. Spend the minutes yourself. Everything is on the workout screen: the time you have, what each movement costs, and a
// plus and minus for every one. The person decides and the app only does the sums. Learned from budgeting apps that give
// every pound a job.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Appear, Bar, Changed, changeOf, Chip, Fill, Gap, Link, Page, Pic, Round, Row, T, useKit, useRoomy } from './kit';
import { clock, current, fit, INFO, linesOf, minutesNow, NEXT_DAY, outIn, plan, REST, RESTS, SETUP, secondsOf, setWord, swapInfo, swapped, SWAPS, USUAL_CHOICES, usualSets, WORK, type Choices, type Line, type Slot } from './model';
import { Dock, KeepsChanges, NextTime, NextUp, SavedPage, waits } from './parts';
import { px, sp } from './tokens';

const costOf = (l: Line, rest: number) => (l.todo ? (l.done.length ? 0 : SETUP) + l.todo * (WORK + rest) : 0);

export function V8() {
  const { flow, act, skin, state } = useKit(), roomy = useRoomy(), line = current(flow), [open, setOpen] = useState<Slot | null>(state === 'changed' ? 'bench-press' : null), [filling, setFilling] = useState(state === 'changed'), c = flow.choices, lines = plan(flow), planned = secondsOf(lines, c.rest);
  const full = Math.ceil(secondsOf(linesOf({ ...c, limit: null }, flow.saved), c.rest) / 60), [mine, setMine] = useState<{ m: number; since: number } | null>(state === 'changed' || state === 'short' ? { m: state === 'short' ? 3 : 12, since: 2 } : null), minutes = minutesNow(mine ? { ...c, minutes: mine.m, since: mine.since } : c, flow.saved) ?? full, spare = minutes * 60 - planned;
  if (flow.phase === 'saved') return <SavedPage note={`Your split was for today. ${NEXT_DAY} has the usual one.`} />;
  if (flow.phase === 'next') return <NextTime title="Full-body strength" note="27 minutes, 11 sets. The usual split." list={false}><Budget lines={linesOf(USUAL_CHOICES, [])} rest={REST} total={27 * 60} /><Gap n={4} />{linesOf(USUAL_CHOICES, []).map((l) => <Row key={l.slot} style={v.row}><Pic move={l.move} width={px.button} height={px.lane} /><Fill><T strong>{INFO[l.move].name}</T></Fill><T soft>{setWord(l.todo)}</T><T strong style={v.cost}>{clock(costOf(l, REST))}</T></Row>)}</NextTime>;
  const setTime = (to: Choices, text = 'Your own split') => { act({ type: 'change', kind: 'time', text, to: { ...to, minutes, since: flow.saved.length }, more: true }); setMine(null); };
  const sets = (l: Line, by: 1 | -1) => { const now = Object.fromEntries(lines.map((x) => [x.slot, x.done.length + x.todo])) as Record<Slot, number>; now[l.slot] = Math.min(usualSets(l.slot), Math.max(l.done.length, now[l.slot] + by)); setTime({ ...c, limit: now }); };
  const time = changeOf(flow, 'time'), rested = changeOf(flow, 'rest'), swap = changeOf(flow, 'swap'), auto = fit(c, flow.saved, minutes), autoLines = linesOf(auto, flow.saved), resting = flow.phase === 'rest' || flow.phase === 'ready', less = (by: number) => { setMine({ m: Math.min(40, Math.max(2, minutes + by)), since: flow.saved.length }); setFilling(false); };
  return (
    <Page testID="mbg-v8" foot={<Dock />} top={<Bar>{roomy ? null : <Row gap={1}><Round icon="minus" size={px.target} label="Fewer minutes" onPress={() => less(-1)} testID="mbg-minutes-minus" /><T strong live style={v.minutes} center>{`${minutes} min`}</T><Round icon="plus" size={px.target} label="More minutes" onPress={() => less(1)} testID="mbg-minutes-plus" /></Row>}</Bar>}>
      {roomy ? <Row wrap>{[8, 12, 15].map((m) => <Chip key={m} label={`${m} min`} on={minutes === m} onPress={() => setMine({ m, since: flow.saved.length })} />)}</Row> : null}
      {!line ? <><Gap n={8} /><T v="title" heading>All sets done</T></> : (
        <>
          <Gap n={3} />
          <Row wrap gap={3} style={v.sum}><T v="number" label={`${clock(planned)} planned`}>{clock(planned)}</T><T soft>{`of ${minutes}:00 planned`}</T><Fill /><T strong color={spare < 0 ? skin.ink : skin.go} live testID="mbg-spare">{spare < 0 ? `${clock(-spare)} over` : `${clock(spare)} spare`}</T></Row>
          <Gap n={2} /><Budget lines={lines} rest={c.rest} total={Math.max(planned, minutes * 60)} limit={minutes * 60} at={line.slot} /><Gap n={1} />
          {filling || spare < 0 ? (
            <Appear key="fill"><T v="small" testID="mbg-waits">{waits(autoLines)}</T><Row wrap gap={4}><Link label={`Fill ${minutes} minutes for me`} onPress={() => { setTime(auto, `${minutes} minutes, filled for you`); setFilling(false); }} testID="mbg-agree" /><T v="small" soft>or use − below</T></Row></Appear>
          ) : time ? <Changed change={time} text={outIn(lines) ? waits(lines) : time.text} /> : null}
          {resting ? <><Gap n={2} /><NextUp line={line} picture={px.thumbWide} /></> : null}
          <Gap n={1} />
          {lines.filter((l) => usualSets(l.slot) > l.done.length || l.todo > 0).map((l) => {
            const on = l.slot === line.slot, isOpen = open === l.slot && l.slot === 'bench-press';
            return (
              <View key={l.slot}>
                <Row style={v.row} gap={2}>
                  {roomy ? null : <Pic move={l.move} width={px.button} height={px.lane} />}
                  <Fill><T strong={on} soft={l.todo === 0}>{INFO[l.move].name}</T><T v="small" soft>{l.todo ? clock(costOf(l, c.rest)) : `waits for ${NEXT_DAY}`}</T></Fill>
                  <Round icon="minus" tone="bare" size={px.target} label={`One set less: ${INFO[l.move].name}`} disabled={l.todo === 0} onPress={() => sets(l, -1)} testID={`mbg-less-${l.slot}`} /><T v="number" center style={v.sets} label={`${l.todo} sets`}>{String(l.todo)}</T><Round icon="plus" tone="bare" size={px.target} label={`One set more: ${INFO[l.move].name}`} disabled={l.todo + l.done.length >= usualSets(l.slot)} onPress={() => sets(l, 1)} testID={`mbg-more-${l.slot}`} />
                </Row>
                {l.slot === 'bench-press' ? <Row wrap gap={4} style={v.under}><Link label={isOpen ? 'Close' : l.move === 'bench-press' ? 'Bench busy?' : 'About this swap'} onPress={() => setOpen(isOpen ? null : l.slot)} testID="mbg-busy" expanded={isOpen} />{swap && !isOpen ? <Changed change={swap} text="In for bench press" /> : null}</Row> : null}
                {isOpen ? <Appear style={v.swap}><Row wrap>{(['bench-press', ...SWAPS.slice(0, 2).map((x) => x.move)] as const).map((m) => <Chip key={m} label={INFO[m].name} on={l.move === m} onPress={() => (m === 'bench-press' ? swap && act({ type: 'undo', id: swap.id }) : act({ type: 'change', kind: 'swap', text: `${INFO[m].name} in for bench press`, to: swapped(c, 'bench-press', m), more: true }))} testID={`mbg-swap-${m}`} />)}</Row>
                  {l.move !== 'bench-press' ? <KeepsChanges move={l.move} keeps={swapInfo(l.move)?.keeps ?? ''} changes={swapInfo(l.move)?.changes ?? ''} /> : <T v="small" soft>The same number of sets. Nothing saved changes.</T>}<Link label="Something hurts" onPress={() => act({ type: 'hurt' })} /></Appear> : null}
              </View>
            );
          })}
          <Row wrap style={v.rest}><T v="small" soft>Rest</T>{RESTS.map((r) => <Chip key={r} label={`${r} s`} on={c.rest === r} onPress={() => (r === REST && rested ? act({ type: 'undo', id: rested.id }) : act({ type: 'change', kind: 'rest', text: `Rest ${r} seconds`, to: { ...c, rest: r }, more: true }))} testID={`mbg-rest-${r}`} />)}</Row>
        </>
      )}
    </Page>
  );
}

/** The minutes as one bar: a part for each movement, and what is left over. */
function Budget({ lines, rest, total, limit, at }: { lines: readonly Line[]; rest: number; total: number; limit?: number; at?: Slot }) {
  const { skin } = useKit(), used = lines.filter((l) => l.todo > 0), sum = used.reduce((n, l) => n + costOf(l, rest), 0) - rest;
  return (
    <View style={[v.bar, { backgroundColor: skin.quiet }]} accessible accessibilityLabel={used.map((l) => `${INFO[l.move].name} ${clock(costOf(l, rest))}`).join(', ')}>
      {used.map((l) => <View key={l.slot} style={[v.part, { flex: costOf(l, rest), backgroundColor: l.slot === at ? skin.go : skin.faint }]} />)}
      {total > sum ? <View style={{ flex: Math.max(1, total - sum) }} /> : null}
      {limit && limit < total ? <View style={[v.limit, { left: `${limit / total * 100}%`, backgroundColor: skin.ink }]} /> : null}
    </View>
  );
}

const v = StyleSheet.create({
  minutes: { minWidth: px.number }, sum: { alignItems: 'baseline' }, bar: { flexDirection: 'row', height: px.stop, borderRadius: px.round, gap: sp(0.5) }, part: { borderRadius: px.round }, limit: { position: 'absolute', top: -sp(1), bottom: -sp(1), width: px.track, borderRadius: px.round },
  row: { minHeight: px.button }, sets: { minWidth: px.icon }, cost: { minWidth: px.button, textAlign: 'right' }, under: { marginTop: -sp(2) }, swap: { gap: sp(2), paddingBottom: sp(3) }, rest: { marginTop: sp(2) },
});
