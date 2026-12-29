// 6. Suggested edits on the page. Today reads like a page of text. Say what changed and the app marks the page up: old words
// struck through, new ones beside them, each to keep or put back. Learned from an editor's suggestions on a document.
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Appear, Bar, Btn, Changed, Chip, Fill, Gap, Link, Page, Person, Pic, Row, T, Tick, useKit, useRoom, useRoomy, useTight } from './kit';
import { current, fit, INFO, linesOf, minutesOf, secondsOf, setsIn, setWord, spec, swapInfo, swapped, USUAL, usualSets, type Choices, type Move, type Slot } from './model';
import { Dock, newMove, NextTime, NextUp, SavedPage, waits } from './parts';
import { px, sp } from './tokens';

export function V6() {
  const { flow, state } = useKit(), tight = useTight(), pic = useRoom(474 + flow.changes.length * 26, 180, 400), [editing, setEditing] = useState(state === 'changed' || state === 'short'), line = current(flow);
  if (flow.phase === 'saved') return <SavedPage note="Tuesday’s edits stay on Tuesday’s page. Your plan was never rewritten." />;
  if (flow.phase === 'next') return <NextTime title="Full-body strength" note="A clean page. Nothing here was changed on Tuesday." list={false}><View style={v.lines}>{USUAL.map((u) => <View key={u.slot}><T v="head">{INFO[u.slot].name}</T><T soft>{`${setWord(usualSets(u.slot))} of ${spec(u.slot)}`}</T></View>)}</View></NextTime>;
  if (editing) return <Edits close={() => setEditing(false)} />;
  const resting = flow.phase === 'rest' || flow.phase === 'ready';
  return (
    <Page testID="mbg-v6" top={<Bar><Link label={flow.changes.length ? 'Today’s page' : 'Something’s changed'} icon="chevron-right" onPress={() => setEditing(true)} testID="mbg-edit-page" /></Bar>} foot={<Dock />}>
      {!line ? <><Gap n={10} /><T v="title" heading>The page is finished.</T></> : resting ? <Appear key={flow.saved.length}><Gap n={tight ? 2 : 8} /><NextUp line={line} title={newMove(line) ? 'Get ready for' : 'Next'} picture={px.art + sp(8)} /><Gap n={5} /><T soft>{newMove(line) ? INFO[line.move].cue : 'Same place, same things. Nothing to fetch.'}</T></Appear> : (
        <Appear key={line.move}><Gap n={2} /><View style={[v.frame, tight && v.frameTight]}><Person move={line.move} height={pic} /></View><Gap n={4} /><T v="title" heading>{INFO[line.move].name}</T><T soft>{INFO[line.move].cue}</T>
          {line.move !== line.usual ? flow.changes.filter((c) => c.kind === 'swap').map((c) => <Changed key={c.id} change={c} text="In place of bench press." />) : null}</Appear>
      )}
    </Page>
  );
}

/** The page with its suggestions. Each stands alone: put one back and the others stay. */
function Edits({ close }: { close: () => void }) {
  const { flow, act, state, skin } = useKit(), roomy = useRoomy(), was = flow.choices, agreed = flow.changes.length > 0;
  const [busy, setBusy] = useState(agreed ? !!was.swaps['bench-press'] : true), [minutes, setMinutes] = useState<number | null>(agreed ? was.minutes : state === 'short' ? 4 : 12), [move, setMove] = useState<Move>(was.swaps['bench-press'] ?? 'push-up'), [kept, setKept] = useState<Partial<Record<Slot, boolean>>>({}), [bench, setBench] = useState(false);
  const useSwap = busy && !bench, base: Choices = swapped({ ...was, limit: null, minutes: null }, 'bench-press', useSwap ? move : 'bench-press'), fitted = fit(base, flow.saved, minutes);
  // A cut that was put back stays, even when the page then runs past the time.
  const limit = fitted.limit ? Object.fromEntries(Object.entries(fitted.limit).map(([slot, n]) => [slot, kept[slot as Slot] ? usualSets(slot as Slot) : n])) as Choices['limit'] : null, next: Choices = { ...fitted, limit }, lines = linesOf(next, flow.saved), about = minutesOf(secondsOf(lines, next.rest)), over = minutes !== null ? about - minutes : 0;
  const accept = () => {
    let at = flow.choices; const step = (kind: 'swap' | 'time', text: string, to: Choices) => { act({ type: 'change', kind, text, to }); at = to; };
    if ((next.swaps['bench-press'] ?? null) !== (at.swaps['bench-press'] ?? null)) step('swap', useSwap ? `${INFO[move].name} instead of bench press` : 'Bench press is back', { ...at, swaps: next.swaps });
    if (next.minutes !== at.minutes || JSON.stringify(next.limit) !== JSON.stringify(at.limit)) step('time', minutes === null ? 'No time limit' : `${minutes} minutes`, { ...at, minutes, limit, way: next.way });
    close();
  };
  return (
    <Page testID="mbg-v6-edits" top={<Bar back="Back to my set" onBack={close} />} foot={setsIn(lines) ? <Btn label={agreed ? 'Keep the page like this' : 'Accept these edits'} onPress={accept} testID="mbg-agree" /> : <Btn label="Save what I did and stop" onPress={() => act({ type: 'finish' })} />}>
      <Gap n={2} /><T v="title" heading>Today, edited</T><Gap n={2} />
      <Row wrap><Chip label="The bench is busy" on={busy} onPress={() => { setBusy(!busy); setBench(false); }} testID="mbg-busy" />{[8, 12, 16].map((m) => <Chip key={m} label={`${m} minutes`} on={minutes === m} onPress={() => { setMinutes(minutes === m ? null : m); setKept({}); }} testID={`mbg-time-${m}`} />)}</Row>
      <Gap n={3} /><T soft live testID="mbg-about">{setsIn(lines) === 0 ? 'No full set fits in that time.' : `As marked, about ${about} minutes${over > 0 ? `, ${over} more than you have` : ''}.`}</T><Gap n={5} />
      <View style={v.lines}>
        {lines.map((l) => {
          const usual = usualSets(l.slot), left = usual - l.done.length, swappedLine = l.move !== l.usual, cut = l.out > 0, back = !!kept[l.slot] && minutes !== null;
          if (left === 0) return <Block key={l.slot} name={INFO[l.usual].name} pic={l.usual}><Row gap={2}><Tick size={px.iconSmall} /><T soft>{`${l.done.map((x) => x.reps).join(' and ')} reps, saved`}</T></Row></Block>;
          return (
            <Block key={l.slot} pic={l.todo ? l.move : undefined} name={l.todo === 0 ? <T v="head" gone soft>{INFO[l.usual].name}</T> : swappedLine ? <><T v="head" gone soft>{INFO[l.usual].name}</T><T v="head" color={skin.go}>{INFO[l.move].name}</T></> : INFO[l.usual].name}>
              <T>{cut ? <T gone soft>{`${setWord(left)}`}</T> : null}{cut ? '  ' : ''}{l.todo ? <T color={cut ? skin.go : skin.ink} strong={cut}>{setWord(l.todo)}</T> : <T color={skin.go} strong>waits for Friday</T>}{l.todo ? ` of ${spec(l.move)}` : ''}</T>
              {swappedLine && l.todo ? <><T v="small" soft>{`${swapInfo(l.move)?.keeps} ${swapInfo(l.move)?.changes}`}</T><Row wrap gap={5}><Link label="Put bench press back" icon="undo-2" onPress={() => setBench(true)} testID="mbg-put-back-bench" /><Link label={move === 'push-up' ? 'Stay standing' : 'Use the floor'} onPress={() => setMove(move === 'push-up' ? 'overhead-press' : 'push-up')} testID="mbg-stand" /></Row></> : null}
              {!swappedLine && l.slot === 'bench-press' && busy ? <Link label="Use the suggestion" onPress={() => setBench(false)} /> : null}
              {cut ? <Link label={roomy ? 'Put back' : `Put ${l.todo ? (l.out === 1 ? 'that set' : 'those sets') : 'it'} back`} icon="undo-2" onPress={() => setKept({ ...kept, [l.slot]: true })} testID={`mbg-put-back-${l.slot}`} /> : back ? <Link label="Leave it out after all" onPress={() => setKept({ ...kept, [l.slot]: false })} /> : null}
            </Block>
          );
        })}
      </View>
      <Gap n={3} /><T v="small" soft testID="mbg-waits">{waits(lines)}</T><Link label="Something hurts" color={skin.soft} onPress={() => act({ type: 'hurt' })} />
    </Page>
  );
}
function Block({ name, pic, children }: { name: ReactNode; pic?: Move; children: ReactNode }) {
  const roomy = useRoomy();
  return <Row top gap={4}><Fill>{typeof name === 'string' ? <T v="head">{name}</T> : name}{children}</Fill>{pic && !roomy ? <Pic move={pic} width={px.thumbWide} height={px.thumbWide} /> : null}</Row>;
}

const v = StyleSheet.create({ lines: { gap: sp(5) }, frame: { borderRadius: sp(6), overflow: 'hidden' }, frameTight: { borderRadius: sp(4) } });
