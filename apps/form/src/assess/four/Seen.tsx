// What happened, every check as a left and a right. Then one check on its own, to look closer or change what was said.
import { useState } from 'react';
import { View } from 'react-native';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Row, Slide, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { ScrollView } from 'react-native';
import { checkById, type CheckId } from '../checks';
import { BOTH_SIDES, NOT_A_GRADE, ONE_TRY, resultOf, sayAnswer } from '../results';
import { useCheck } from '../useCheck';
import { phaseAt, seen, type Who } from './moves';
import { AnswerShot, Captions, Duo, Plain, Round, Sample, Screen, Shot, useHigh, useWide } from './parts';
import { at } from './tokens';

const cap = (x: string) => x[0].toUpperCase() + x.slice(1);
/** One check as two pictures: left and right, or down and up when both sides work together. */
export function Both({ id, high, phase, who }: { id: CheckId; high: number; phase?: number; who?: Who }) {
  const k = useCheck(), { s } = useForm(), said = k.said[id], wide = useWide(id), by: Who = who ?? (said?.camera && !k.more.dropped ? 'you' : 'guide'), sided = checkById[id].sided;
  return <Duo high={high} wide={wide}>{sided ? [<AnswerShot key="l" near={!wide} check={id} side="left" who={by} answer={said?.left} beside={said?.right} phase={phase} />, <AnswerShot key="r" near={!wide} check={id} side="right" who={by} answer={said?.right} beside={said?.left} phase={phase} />]
    : [<Shot key="a" id={seen(s, by, id)} who={by} phase={phase ?? 0} />, <Shot key="b" id={seen(s, by, id)} who={by} phase={phase ?? 0.5} />]}</Duo>;
}
export function Under({ id }: { id: CheckId }) {
  const k = useCheck(), said = k.said[id], wide = useWide(id), styles = useStyles(); if (!checkById[id].sided) return null;
  const l = { title: wide ? 'Top, left' : 'Left', sub: cap(sayAnswer(id, said?.left)) }, r = { title: wide ? 'Bottom, right' : 'Right', sub: cap(sayAnswer(id, said?.right)) }; return <View style={styles.under}><Captions items={[l, r]} /></View>;
}
export function Seen({ p: _ }: { p: Params }) {
  const k = useCheck(), { go, home } = useForm(), { short, roomy } = useLook(), styles = useStyles(), spot = useSpot(), high = short ? at.seenShort : roomy ? at.seenRoomy : at.seen;
  const known = k.results.filter((r) => k.said[r.id]?.state === 'done'), rest = k.results.filter((r) => k.said[r.id]?.state !== 'done'), film = known.some((r) => r.camera) && !k.more.dropped;
  return <View testID="check-seen" style={styles.page}><ScrollView testID="check-seen-scroll" contentContainerStyle={{ paddingBottom: space.s24, paddingTop: spot.top + size.target + space.s12 }}>
    <View style={styles.head}><Txt role="display" accessibilityRole="header">{known.length ? 'Your left beside your right' : 'Nothing to show yet'}</Txt><Txt tone="soft">{known.length ? NOT_A_GRADE : 'That’s fine. Your plan starts easy, and you can do a check any day.'}</Txt>{film ? <Txt role="meta" tone="soft">Sample pictures stand in for your clips.</Txt> : null}</View>
    {known.map((r) => <Tap key={r.id} testID={`seen-${r.id}`} label={`${r.name}. ${r.words} See it closer`} onPress={() => go('check-one', { id: r.id })} style={styles.one}>
      <Both id={r.id} high={high} /><Under id={r.id} /><View style={styles.words}><Txt role="sectionTitle">{r.words}</Txt></View></Tap>)}
    {known.length ? <View style={styles.sure}><Txt role="sectionTitle">{BOTH_SIDES}</Txt><Txt tone="soft">{ONE_TRY}</Txt></View> : null}
    {rest.length ? <View style={styles.rest}><Txt role="sectionTitle" accessibilityRole="header">Not known yet</Txt><Plain>{rest.map((r) => <Row key={r.id} testID={`seen-${r.id}`} title={r.name} sub={k.out[r.id] && !k.said[r.id] ? `${k.out[r.id]}, so we left it out.` : r.words} onPress={r.state === 'hurt' || k.out[r.id] ? undefined : () => go('check-do', { id: r.id })} />)}</Plain></View> : null}
  </ScrollView>
    <View style={[styles.top, { top: spot.top }]}><Round icon="x" label="Close" testID="seen-close" onPress={() => home()} /></View>
    <View style={[styles.foot, { paddingBottom: spot.bottom }]}><Button testID="seen-next" label={k.applied ? 'See your plan' : 'See what it changes'} onPress={() => go('check-plan')} /></View></View>;
}
/** One check, close up. */
export function One({ p }: { p: Params }) {
  const k = useCheck(), { go } = useForm(), id = (p.id ?? 'ankles') as CheckId, r = resultOf(id, k.said[id]), high = useHigh(), [t, setT] = useState(Number(p.t ?? 0.5)), film = r.camera && !k.more.dropped, change = k.changes.find((c) => c.check === id);
  return <Screen testID="check-one" title={r.words} line={change ? change.why : checkById[id].changes} high={high} tight pictures={<><Both id={id} high={high} phase={phaseAt(id, t)} />{film ? <Sample /> : null}</>} captions={<Under id={id} />}
    footer={<Button kind="quiet" testID="one-change" icon="pencil" label="Change what I said" onPress={() => go('check-do', { id, step: 'answer', edit: '1' })} />}>
    <Slide testID="one-slide" label="Move through both pictures" value={t} min={0} max={1} step={0.02} say={(x) => `${Math.round(x * 100)} percent of the way`} onChange={setT} /></Screen>;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.panel }, head: { paddingHorizontal: size.gutter, gap: space.s8, paddingBottom: space.s20 }, one: { paddingBottom: space.s32 }, under: {}, words: { paddingHorizontal: space.s16, paddingTop: space.s8 }, sure: { paddingHorizontal: size.gutter, gap: space.s8, paddingBottom: space.s32 }, rest: { paddingHorizontal: size.gutter, gap: space.s12 },
  top: { position: 'absolute', ...at.top, flexDirection: 'row' }, foot: { paddingHorizontal: size.gutter, paddingTop: space.s12 },
}));
