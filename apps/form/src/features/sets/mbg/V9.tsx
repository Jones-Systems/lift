// 9. Slide to another movement. The person on the screen is the control: slide sideways and the next one is already doing the
// stand-in, with what it keeps, changes and needs written underneath. The log stays on the old movement until you say so.
// Minutes work the same way, on a strip below. Learned from a camera, where you slide between modes and look before you use one.
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Appear, Bar, Btn, Changed, changeOf, Gap, Link, Needs, Page, Person, Round, Row, T, useKit, useRoom, useRoomy } from './kit';
import { current, first, fit, INFO, Many, linesOf, minutesNow, minutesOf, NEXT_DAY, outIn, place, plan, refit, secondsOf, setsIn, setWord, spec, swapInfo, swapped, type Move } from './model';
import { Dock, KeepsChanges, newMove, NextTime, SavedPage, waits } from './parts';
import { px, sp } from './tokens';

const STANDS: readonly { move: Move; tag: string }[] = [{ move: 'bench-press', tag: 'In your plan' }, { move: 'push-up', tag: 'Instead, on the floor' }, { move: 'overhead-press', tag: 'Instead, standing' }, { move: 'bent-over-row', tag: 'Or do this first, bench press after' }];
const TIMES = [null, 15, 12, 8, 5] as const;

export function V9() {
  const { flow, act, state, skin, size } = useKit(), roomy = useRoomy(), high = useRoom(496 + flow.changes.length * 22, 226, 400), line = current(flow), [peek, setPeek] = useState<number | null>(state === 'changed' ? 1 : null), [try_, setTry] = useState<number | null>(state === 'short' ? 3 : null);
  if (flow.phase === 'saved') return <SavedPage note={`Today’s picks were for today. ${NEXT_DAY} opens on your plan.`} />;
  if (flow.phase === 'next') return <NextTime title="Full-body strength" note="Every movement is back on the one in your plan." />;
  if (!line) return <Page testID="mbg-v9" top={<Bar />} foot={<Dock />}><Gap n={8} /><T v="title" heading>All sets done</T></Page>;
  const stands = line.slot === 'bench-press' ? STANDS.filter((x) => x.move !== 'bent-over-row' || line.done.length === 0) : [{ move: line.move, tag: 'In your plan' }], home = Math.max(0, stands.findIndex((x) => x.move === line.move)), at = Math.min(peek ?? home, stands.length - 1), shown = stands[at], away = at !== home, info = INFO[shown.move], note = swapInfo(shown.move);
  const resting = flow.phase === 'rest' || flow.phase === 'ready', { n, of } = place(line), swap = changeOf(flow, 'swap'), order = changeOf(flow, 'order'), time = changeOf(flow, 'time'), lines = plan(flow), left = minutesNow(flow.choices, flow.saved);
  const use = () => {
    if (shown.move === 'bench-press') { if (swap) act({ type: 'undo', id: swap.id }); }
    else if (shown.move === 'bent-over-row') act({ type: 'change', kind: 'order', text: 'Rows first, bench press after', to: refit(first(flow.choices, 'bent-over-row'), flow.saved) });
    else act({ type: 'change', kind: 'swap', text: `${Many(shown.move)} instead of bench press`, to: swapped(flow.choices, 'bench-press', shown.move), more: true });
    setPeek(null);
  };
  const trial = fit(flow.choices, flow.saved, try_), trialLines = linesOf(trial, flow.saved), tag = away ? shown.tag : resting ? (newMove(line) ? 'Get ready for' : `Next, set ${n} of ${of}`) : line.move === line.usual ? shown.tag : 'Today, instead of bench press';
  return (
    <Page testID="mbg-v9" pad={false} foot={<Dock />} top={<Slides key={`${line.slot}${line.move}`} moves={stands.map((x) => x.move)} at={at} width={Math.min(size.width, px.wide)} high={high} onAt={(i) => setPeek(i === home ? null : i)} />}>
      <View style={v.in}>
        <Gap n={3} /><T v="small" soft live>{tag}</T><T v="title" heading>{info.name}</T><Gap n={1} />
        {away ? (
          <Appear key={shown.move}>
            {note ? <KeepsChanges move={shown.move} needs={false} keeps={note.keeps} changes={note.changes} /> : <T v="small">{shown.move === 'bench-press' ? 'Back to your plan, for the sets still to do.' : 'All your bench press sets stay in the plan. Only the order changes.'}</T>}
            <Gap n={1} /><Needs move={shown.move} compact /><Gap n={2} />
            <Row gap={4} wrap><Btn small label={shown.move === 'bent-over-row' ? 'Do rows first' : `Do ${info.many}`} onPress={use} testID="mbg-swap-agree" /><Link label="Something hurts" color={skin.soft} onPress={() => act({ type: 'hurt' })} /></Row>
          </Appear>
        ) : (
          <><T v="small" soft>{resting || line.move !== line.usual ? `${info.gear}. ${info.place}.` : info.cue}</T>{resting ? <T v="small">{spec(line.move)}</T> : null}
            {swap && line.move !== line.usual ? <Changed change={swap} /> : null}{order && line.slot === 'bent-over-row' ? <Changed change={order} /> : null}</>
        )}
        <Gap n={3} />
      </View>
      {away ? null : (
        <>
          <ScrollView style={v.strip} horizontal={!roomy} showsHorizontalScrollIndicator={false} contentContainerStyle={[v.times, roomy && v.timesTall]} accessibilityRole="radiogroup">
            {TIMES.map((m) => { const c = fit({ ...flow.choices, limit: null }, flow.saved, m), l = linesOf(c, flow.saved), on = try_ === null ? m === flow.choices.minutes : try_ === m, sets = setsIn(l); return (
              <Pressable key={String(m)} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${m === null ? 'Everything' : `${m} minutes`}, ${setWord(sets)}`} onPress={() => { if (m === null) { if (time) act({ type: 'undo', id: time.id }); setTry(null); } else setTry(m); }} testID={`mbg-time-${m}`} style={({ pressed }) => [v.time, { borderRadius: skin.radius, borderColor: on ? skin.go : skin.line, backgroundColor: on ? skin.tint : skin.clear }, pressed && v.pressed]}>
                <T strong>{m === null ? `All, ${minutesOf(secondsOf(l, c.rest))} min` : `${m} min`}</T><T v="small" soft>{sets ? setWord(sets) : 'no set fits'}</T>
              </Pressable>
            ); })}
          </ScrollView>
          <View style={v.in}>
            {try_ !== null ? (
              <Appear key="try"><Gap n={2} /><T v="small" testID="mbg-waits" live>{setsIn(trialLines) ? waits(trialLines) : `No full set fits in ${try_} minutes. Your saved sets are safe.`}</T><Gap n={2} /><Row wrap gap={4}>{setsIn(trialLines) ? <Btn small label={`Fit ${try_} minutes`} onPress={() => { act({ type: 'change', kind: 'time', text: `${try_} minutes`, to: trial, more: true }); setTry(null); }} testID="mbg-agree" /> : <Btn small label="Save and stop" onPress={() => act({ type: 'finish' })} />}<Link label="Leave it" onPress={() => setTry(null)} /></Row></Appear>
            ) : time ? <><Gap n={1} /><Changed change={time} text={`${left} minutes left. ${outIn(lines) ? waits(lines) : ''}`} /></> : line.move === 'bench-press' ? <><Gap n={2} /><T v="small" soft>Slide the picture if the bench is busy.</T></> : null}
          </View>
        </>
      )}
    </Page>
  );
}

/** The person, one movement a slide. Only the one in view moves. The arrows do the same as sliding. */
function Slides({ moves, at, width, high, onAt }: { moves: readonly Move[]; at: number; width: number; high: number; onAt: (i: number) => void }) {
  const { calm, skin } = useKit(), list = useRef<ScrollView | null>(null), here = useRef(at), open = useRef(at);
  useEffect(() => { list.current?.scrollTo?.({ x: open.current * width, animated: false }); }, [width]);
  const go = (i: number) => { here.current = i; onAt(i); list.current?.scrollTo?.({ x: i * width, animated: !calm }); }, near = (x: number) => { const i = Math.max(0, Math.min(moves.length - 1, Math.round(x / width))); if (i !== here.current && Math.abs(x / width - i) < 0.2) { here.current = i; onAt(i); } };
  return (
    <View style={{ height: high }}>
      <ScrollView ref={list} horizontal pagingEnabled scrollEnabled={moves.length > 1} showsHorizontalScrollIndicator={false} scrollEventThrottle={32} onScroll={(e) => near(e.nativeEvent.contentOffset.x)} testID="mbg-slides">
        {moves.map((m, i) => <View key={m} style={{ width }} accessibilityElementsHidden={i !== at} importantForAccessibility={i === at ? 'auto' : 'no-hide-descendants'}><Person move={m} height={high} top={px.top + px.step} still={i !== at} controls={false} /></View>)}
      </ScrollView>
      <Bar over />
      {moves.length > 1 ? <>
        <View style={v.foot} pointerEvents="none">{moves.map((m, i) => <View key={m} style={[v.dot, { backgroundColor: i === at ? skin.go : skin.faint }, i === at && v.dotOn]} />)}</View>
        <View style={[v.arrow, v.left]}><Round icon="chevron-left" tone="paper" size={px.target} label="The movement before" disabled={at === 0} onPress={() => go(at - 1)} testID="mbg-slide-back" /></View>
        <View style={[v.arrow, v.right]}><Round icon="chevron-right" tone="paper" size={px.target} label={at + 1 < moves.length ? `See ${INFO[moves[at + 1]].name}` : 'No more movements'} disabled={at === moves.length - 1} onPress={() => go(at + 1)} testID="mbg-slide-next" /></View>
      </> : null}
    </View>
  );
}

const v = StyleSheet.create({ strip: { flexGrow: 0 },
  in: { paddingHorizontal: px.gutter }, times: { paddingHorizontal: px.gutter, gap: sp(2) }, timesTall: { flexDirection: 'column' }, time: { borderWidth: px.rule, paddingHorizontal: sp(3.5), paddingVertical: sp(1.5) }, pressed: { opacity: px.pressed },
  arrow: { position: 'absolute', bottom: sp(2) }, left: { left: sp(4) }, right: { right: sp(4) }, foot: { position: 'absolute', left: 0, right: 0, bottom: sp(6), flexDirection: 'row', justifyContent: 'center', gap: sp(2) }, dot: { width: sp(2), height: sp(2), borderRadius: px.round }, dotOn: { width: sp(5) },
});
