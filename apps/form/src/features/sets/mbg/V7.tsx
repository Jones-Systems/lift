// 7. Set it aside. Nothing is taken out; it only moves to a place: now, later today, or Friday. A busy bench is set aside
// first and swapped only if it stays busy, and the app asks again at the next rest. Learned from snoozing a message.
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Appear, Bar, Btn, Changed, changeOf, Chip, Fill, Gap, Link, Page, Pic, Row, T, useKit, useRoom, useRoomy, useTight } from './kit';
import { current, first, fit, INFO, leaveBy, linesOf, NEXT_DAY, outIn, outText, plan, refit, setsIn, setWord, spec, swapInfo, swapped, USUAL_CHOICES } from './model';
import { Dock, KeepsChanges, NextUp, NextTime, SavedPage, waits } from './parts';
import { px, sp } from './tokens';

export function V7() {
  const { flow, act, state } = useKit(), pic = useRoom(484 + flow.changes.length * 118, 110, 340), roomy = useRoomy(), line = current(flow), [page, setPage] = useState<'now' | 'leave' | 'swap'>(state === 'changed' || state === 'short' ? 'leave' : 'now'), [asked, setAsked] = useState(0);
  const order = changeOf(flow, 'order'), swap = changeOf(flow, 'swap'), time = changeOf(flow, 'time'), lines = plan(flow);
  if (flow.phase === 'saved') return <SavedPage note={`What you set aside for ${NEXT_DAY} is already in ${NEXT_DAY}’s plan. Nothing piles up.`} />;
  if (flow.phase === 'next') return <NextTime title="Everything in its place" note="The shelf is empty. Bench press is back where it was, after squats." />;
  const benchLine = lines.find((l) => l.slot === 'bench-press'), aside = !!order && !!benchLine && benchLine.todo > 0 && line?.slot !== 'bench-press', resting = flow.phase === 'rest' || flow.phase === 'ready', ask = resting && aside && asked !== flow.saved.length;
  const benchNow = () => { act({ type: 'change', kind: 'order', text: 'Bench press next', to: { ...flow.choices, order: USUAL_CHOICES.order } }); setAsked(flow.saved.length); };
  if (page === 'leave') return <Leave close={() => setPage('now')} />;
  if (page === 'swap') return <Instead close={() => setPage('now')} />;
  return (
    <Page testID="mbg-v7" top={<Bar><Link label={flow.choices.minutes === null ? 'I have to leave by…' : `Leaving by ${leaveBy(flow.choices.minutes)}`} onPress={() => setPage('leave')} testID="mbg-leave" /></Bar>} foot={<Dock />}>
      {!line ? <><Gap n={10} /><T v="title" heading>Nothing left for today.</T></> : ask ? (
        <Appear key="ask"><Gap n={5} /><T v="title" heading>Is the bench free now?</T><Gap n={2} /><T soft>{`You set it aside. ${INFO[line.move].name} can wait its turn.`}</T><Gap n={4} />
          <Row wrap><Chip label="Yes, bench next" onPress={benchNow} testID="mbg-bench-back" /><Chip label="Not yet" onPress={() => setAsked(flow.saved.length)} testID="mbg-not-free" /><Chip label="Do something else" onPress={() => { setAsked(flow.saved.length); setPage('swap'); }} testID="mbg-something-else" /></Row></Appear>
      ) : resting ? <Appear key={flow.saved.length}><Gap n={5} /><NextUp line={line} title="Next" /></Appear> : (
        <Appear key={line.slot + line.move}>
          {roomy ? <Gap n={3} /> : <Pic move={line.move} width="100%" height={pic} label={INFO[line.move].name} />}
          <T soft>Now</T><T v="title" heading>{INFO[line.move].name}</T><T>{INFO[line.move].cue}</T>
          {line.slot === 'bench-press' && line.move === 'bench-press' ? <Row wrap gap={5}><Link label="Bench is busy, set it aside" onPress={() => act({ type: 'change', kind: 'order', text: 'Bench press, a little later', to: refit(first(flow.choices, 'bent-over-row'), flow.saved) })} testID="mbg-aside" /></Row> : null}
          {line.move !== line.usual && swap ? <Changed change={swap} text={swapInfo(line.move)?.changes} /> : null}
        </Appear>
      )}
      <Gap n={4} />
      {aside && order ? <Shelf name="Later today" text={`Bench press, ${setWord(benchLine?.todo ?? 0)}. I’ll ask at your next rest.`}><Row wrap gap={5}><Link label="Bring it back now" icon="undo-2" onPress={() => act({ type: 'undo', id: order.id })} testID="mbg-undo-order" /><Link label="Do something else" onPress={() => setPage('swap')} testID="mbg-swap-page" /></Row></Shelf> : null}
      {time && outIn(lines) ? <Shelf name={NEXT_DAY} text={`${outText(lines).replace(/^./, (x) => x.toUpperCase())}.`}><Link label="Bring it back today" icon="undo-2" onPress={() => act({ type: 'undo', id: time.id })} testID="mbg-undo-time" /></Shelf> : null}
    </Page>
  );
}

/** A place things wait in. It says what is there and lets it come back. */
function Shelf({ name, text, children }: { name: string; text: string; children: ReactNode }) {
  const { skin } = useKit();
  return <Appear style={[v.shelf, { backgroundColor: skin.quiet, borderRadius: skin.radius }]}><T v="small" soft>{name}</T><T strong>{text}</T>{children}</Appear>;
}

/** People know when they must be out of the door better than how many minutes that is. */
function Leave({ close }: { close: () => void }) {
  const { flow, act, skin, state } = useKit(), [minutes, setMinutes] = useState(state === 'short' ? 5 : flow.choices.minutes ?? 12), next = fit({ ...flow.choices, limit: null }, flow.saved, minutes), lines = linesOf(next, flow.saved), n = setsIn(lines), todo = lines.filter((l) => l.todo > 0);
  return (
    <Page testID="mbg-v7-leave" top={<Bar back="Back" onBack={close} />} foot={n ? <><Btn label={`Leave by ${leaveBy(minutes)}`} onPress={() => { act({ type: 'change', kind: 'time', text: `Leaving by ${leaveBy(minutes)}`, to: next }); close(); }} testID="mbg-agree" /><Link label="Stay for all of it" onPress={close} style={v.middle} /></> : <Btn label="Save what I did and go" onPress={() => act({ type: 'finish' })} />}>
      <Appear><Gap n={3} /><T v="title" heading>When do you have to leave?</T><Gap n={1} /><T soft>It’s 7:00 now.</T><Gap n={4} /><Row wrap>{[5, 8, 12, 15, 20].map((m) => <Chip key={m} label={leaveBy(m)} on={m === minutes} onPress={() => setMinutes(m)} testID={`mbg-time-${m}`} />)}</Row><Gap n={7} />
        <T v="small" soft>Now</T>{n ? todo.map((l) => <Row key={l.slot} gap={4}><Fill><T v="head">{INFO[l.move].name}</T><T soft>{`${setWord(l.todo)} of ${spec(l.move)}`}</T></Fill><Pic move={l.move} width={px.thumbWide} height={px.thumbWide} /></Row>) : <T v="head">There isn’t time for a set.</T>}
        {outIn(lines) ? <><Gap n={4} /><View style={[v.shelf, { backgroundColor: skin.quiet, borderRadius: skin.radius }]}><T v="small" soft>{NEXT_DAY}</T><T testID="mbg-waits" live>{waits(lines)}</T></View></> : null}</Appear>
    </Page>
  );
}

/** The bench is still busy: something else in its place. */
function Instead({ close }: { close: () => void }) {
  const { flow, act } = useKit(), tight = useTight(), roomy = useRoomy(), [stand, setStand] = useState(false), move = stand ? 'overhead-press' : 'push-up', note = swapInfo(move);
  return (
    <Page testID="mbg-v7-instead" top={<Bar back="Back" onBack={close} />} foot={<><Btn label={`Do ${INFO[move].many} instead`} onPress={() => { act({ type: 'change', kind: 'swap', text: `${INFO[move].name} instead of bench press`, to: swapped(flow.choices, 'bench-press', move) }); close(); }} testID="mbg-swap-agree" /><Link label={stand ? 'Show me the floor one' : 'I’d rather stand'} onPress={() => setStand(!stand)} style={v.middle} testID="mbg-stand" /></>}>
      <Appear key={move}>{roomy ? <Gap n={3} /> : <Pic move={move} width="100%" height={tight ? 150 : 260} label={INFO[move].name} />}<T v="title" heading>{INFO[move].name}</T><Gap n={3} /><KeepsChanges move={move} keeps={note?.keeps ?? ''} changes={note?.changes ?? ''} /><Gap n={2} /><Link label="Something hurts" onPress={() => act({ type: 'hurt' })} /></Appear>
    </Page>
  );
}

const v = StyleSheet.create({ shelf: { paddingHorizontal: sp(5), paddingVertical: sp(3), marginBottom: sp(2) }, middle: { alignSelf: 'center' } });
