// 4. Pick one of three ways to finish. The app works out three whole plans for the minutes left and shows one of them in
// full, with the others a tap away. Learned from choosing between routes on a map. While you train it offers the usual way
// again once it may be open.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Appear, Bar, Btn, Changed, changeOf, Chip, Fill, Gap, Link, Page, Person, Pic, Row, T, useKit, useRoom, useRoomy } from './kit';
import { count, current, fit, INFO, linesOf, minutesOf, outIn, plan, secondsOf, setsIn, setWord, spec, swapInfo, swapped, USUAL_CHOICES, type Choices, type Line, type Move } from './model';
import { Dock, newMove, NextTime, NextUp, SavedPage, waits } from './parts';
import { px, sp } from './tokens';

type Option = { id: string; name: string; why: string; c: Choices };

export function V4() {
  const { flow, act, state } = useKit(), high = useRoom(392 + flow.changes.length * 46, 190, 470), [looking, setLooking] = useState(state === 'changed' || state === 'short'), [asked, setAsked] = useState(false), line = current(flow);
  if (flow.phase === 'saved') return <SavedPage note="You took the short way today. Friday goes the usual way." />;
  if (flow.phase === 'next') return <NextTime title="The usual way" note="All five movements, about 27 minutes. Tuesday’s way ended on Tuesday." list={false}><Route lines={linesOf(USUAL_CHOICES, [])} /></NextTime>;
  if (looking) return <Ways close={() => setLooking(false)} />;
  const resting = flow.phase === 'rest' || flow.phase === 'ready', change = changeOf(flow, 'time') ?? changeOf(flow, 'swap'), swap = changeOf(flow, 'swap'), swappedNow = !!flow.choices.swaps['bench-press'], minutes = minutesOf(secondsOf(plan(flow), flow.choices.rest)), offer = resting && swappedNow && !!swap && line?.slot === 'bench-press' && !asked;
  return (
    <Page testID="mbg-v4" foot={<Dock />} top={line && !resting ? <Person move={line.move} height={high} top={px.top + px.step} hill><Bar over /></Person> : <Bar />}>
      {resting && line ? <Appear key={flow.saved.length}><Gap n={5} /><NextUp line={line} title={newMove(line) ? 'Get ready for' : 'Next'} /><Gap n={5} />
        {offer && swap ? <View><T v="head">Is the bench free now?</T><T v="small" soft>{`Your push-ups stay saved. The ${setWord(line.todo)} still to do can go back to bench press, and you’d finish at the same time.`}</T><Gap n={2} /><Row wrap><Chip label="Yes, go back to it" onPress={() => { act({ type: 'undo', id: swap.id }); setAsked(true); }} testID="mbg-bench-back" /><Chip label="Stay with push-ups" onPress={() => setAsked(true)} /></Row></View> : null}</Appear>
        : line ? <><T v="title" heading>{INFO[line.move].name}</T><T soft>{INFO[line.move].cue}</T></> : <><Gap n={10} /><T v="title" heading>That’s all of today’s sets</T></>}
      {line ? <><Gap n={3} /><Row wrap gap={4}><T strong>{`${setWord(setsIn(plan(flow)))} left, about ${minutes} min`}</T><Link label={change ? 'Other ways' : 'Find another way'} icon="chevron-right" onPress={() => setLooking(true)} testID="mbg-ways" /></Row>{change ? flow.changes.map((c) => <Changed key={c.id} change={c} />) : null}</> : null}
    </Page>
  );
}

function Ways({ close }: { close: () => void }) {
  const { flow, act, skin, state } = useKit(), roomy = useRoomy(), [busy, setBusy] = useState(true), [stand, setStand] = useState(false), [minutes, setMinutes] = useState<number | null>(state === 'short' ? 5 : 12), [pick, setPick] = useState(0);
  const move: Move = !busy ? 'bench-press' : stand ? 'overhead-press' : 'push-up', base = swapped({ ...flow.choices, limit: null, minutes: null, rest: 90 }, 'bench-press', move);
  const all: Option[] = [
    { id: 'main', name: 'Fewer movements', why: 'Finish a push and a pull.', c: fit(base, flow.saved, minutes, 'main') },
    { id: 'each', name: 'One set of each', why: 'Touch every movement once.', c: fit(base, flow.saved, minutes, 'each') },
    { id: 'rest', name: 'Shorter rests', why: '60 seconds in place of 90.', c: fit({ ...base, rest: 60 }, flow.saved, minutes, 'main') },
  ], options = minutes === null ? [{ id: 'all', name: 'Everything', why: 'Nothing left out.', c: base }] : all, chosen = options[Math.min(pick, options.length - 1)], lines = linesOf(chosen.c, flow.saved), some = setsIn(lines) > 0, note = swapInfo(move);
  const go = () => {
    let at = flow.choices; const step = (kind: 'swap' | 'rest' | 'time', text: string, to: Choices) => { act({ type: 'change', kind, text, to }); at = to; };
    if ((chosen.c.swaps['bench-press'] ?? 'bench-press') !== (at.swaps['bench-press'] ?? 'bench-press')) step('swap', busy ? `${INFO[move].name} instead of bench press` : 'Bench press is back', { ...at, swaps: chosen.c.swaps });
    if (chosen.c.rest !== at.rest) step('rest', `Rest ${chosen.c.rest} seconds`, { ...at, rest: chosen.c.rest });
    if (chosen.c.minutes !== at.minutes || minutes !== null) step('time', `${chosen.name}, ${minutes ?? 'all the'} minutes`, { ...at, minutes: chosen.c.minutes, way: chosen.c.way, limit: chosen.c.limit });
    close();
  };
  return (
    <Page testID="mbg-v4-ways" pad={false} top={<Bar back="Back to my set" onBack={close} />} foot={some ? <Btn label={`Go this way, about ${minutesOf(secondsOf(lines, chosen.c.rest))} minutes`} onPress={go} testID="mbg-agree" /> : <Btn label="Save what I did and stop" onPress={() => act({ type: 'finish' })} />}>
      <View style={v.in}>
        <Gap n={2} /><Row wrap><Chip label="Bench is busy" icon={busy ? 'check' : undefined} on={busy} onPress={() => setBusy(!busy)} testID="mbg-busy" />{[8, 12, 15].map((m) => <Chip key={m} label={`${m} min`} on={minutes === m} onPress={() => { setMinutes(minutes === m ? null : m); setPick(0); }} testID={`mbg-time-${m}`} />)}</Row><Gap n={5} />
      </View>
      <ScrollView horizontal={!roomy} showsHorizontalScrollIndicator={false} contentContainerStyle={[v.options, roomy && v.optionsTall]} accessibilityRole="radiogroup">
        {options.map((o, i) => { const on = o.id === chosen.id, l = linesOf(o.c, flow.saved); return (
          <Pressable key={o.id} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${o.name}. ${setWord(setsIn(l))}, about ${minutesOf(secondsOf(l, o.c.rest))} minutes. ${count(outIn(l))} left out`} onPress={() => setPick(i)} testID={`mbg-way-${o.id}`} style={[v.option, { backgroundColor: on ? skin.quiet : skin.clear, borderColor: on ? skin.go : skin.line, borderRadius: skin.radius }]}>
            <T strong>{o.name}</T><T v="small">{setsIn(l) ? `${setWord(setsIn(l))}, ${minutesOf(secondsOf(l, o.c.rest))} min` : 'No set fits'}</T><T v="small" soft>{outIn(l) ? `${outIn(l)} left out` : 'All of it'}</T>
          </Pressable>
        ); })}
      </ScrollView>
      <View style={v.in}>
        <Gap n={5} /><T v="head">{chosen.why}</T><Gap /><Route lines={lines} />
        {some ? <T testID="mbg-waits" live>{waits(lines)}</T> : <T>Not enough time for a set. Your saved sets are safe.</T>}
        {busy && note ? <><Gap n={4} /><T v="small" soft>{`${INFO[move].name}. ${note.changes}`}</T><Link label={stand ? 'Push-ups on the floor instead' : 'Stay standing instead'} onPress={() => setStand(!stand)} testID="mbg-stand" /></> : null}
        <Link label="Something hurts" color={skin.soft} onPress={() => act({ type: 'hurt' })} />
      </View>
    </Page>
  );
}

/** The way through what is left: a stop for each movement. What is left out stands off to the side. */
function Route({ lines }: { lines: readonly Line[] }) {
  const { skin } = useKit(), roomy = useRoomy(), stops = lines.filter((l) => l.done.length > 0 || l.todo > 0 || l.out > 0);
  return (
    <View style={v.route}>
      {stops.map((l, i) => {
        const off = l.todo === 0 && l.done.length === 0, all = l.todo === 0 && l.done.length > 0, after = stops.slice(i + 1).some((x) => x.todo > 0);
        return (
          <Appear key={`${l.slot}-${l.move}-${l.todo}`} order={i}>
            <Row gap={3} style={off ? v.off : undefined}>
              <View style={v.rail}><View style={[v.track, i === 0 && v.trackFirst, { backgroundColor: i > 0 && !off ? skin.go : skin.clear }]} /><View style={[v.stop, off && v.stopOff, { borderColor: off ? skin.faint : skin.go, backgroundColor: all ? skin.go : skin.paper }]} /><View style={[v.track, { backgroundColor: after && !off ? skin.go : skin.clear }]} /></View>
              {roomy || off ? null : <Pic move={l.move} width={px.thumbWide} height={px.thumb} />}
              <Fill><T strong={!off} soft={off}>{INFO[l.move].name}</T><T v="small" soft>{off ? 'Left out today' : all ? `${setWord(l.done.length)} saved` : `${setWord(l.todo)} · ${spec(l.move)}`}</T></Fill>
            </Row>
          </Appear>
        );
      })}
    </View>
  );
}

const v = StyleSheet.create({
  in: { paddingHorizontal: px.gutter }, options: { paddingHorizontal: px.gutter, gap: sp(2) }, optionsTall: { flexDirection: 'column' }, option: { paddingHorizontal: sp(4), paddingVertical: sp(3), borderWidth: px.rule, minWidth: px.art + sp(4) },
  route: { marginBottom: sp(3) }, off: { opacity: px.pressed, paddingLeft: sp(5) }, rail: { width: px.stop, alignItems: 'center', alignSelf: 'stretch', minHeight: px.button }, track: { flex: 1, width: px.track }, trackFirst: { opacity: 0 }, stop: { width: px.stop, height: px.stop, borderRadius: px.round, borderWidth: px.track }, stopOff: { width: px.stopSmall, height: px.stopSmall, borderWidth: px.rule },
});
