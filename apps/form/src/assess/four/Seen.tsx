// What happened, every check as a left and a right. Then one check on its own, to look closer or change what was said.
import { useState } from 'react';
import { View } from 'react-native';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Arrive, Button, Buttons, Icon, Slide, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { ScrollView } from 'react-native';
import { Pic } from '../../whole/person';
import { nameOf } from '../../whole/core/facts';
import { checkById, figureOf, type CheckId } from '../checks';
import { BOTH_SIDES, NOT_A_GRADE, ONE_TRY, resultOf, sayAnswer } from '../results';
import { unsure } from '../tokens';
import { useCheck } from '../useCheck';
import { phaseAt, seen, type Who } from './moves';
import { AnswerShot, Captions, Duo, On, Round, Sample, Screen, Shot, toneOf, Unknown, useHigh, useWide } from './parts';
import { at } from './tokens';
import { amount, part, whyOut } from './words';

const cap = (x: string) => x[0].toUpperCase() + x.slice(1);
/** One check as two pictures: left and right, or down and up when both sides work together. */
export function Both({ id, high, phase, who }: { id: CheckId; high: number; phase?: number; who?: Who }) {
  const k = useCheck(), { s } = useForm(), said = k.said[id], wide = useWide(id), by: Who = who ?? (said?.camera && !k.more.dropped ? 'you' : 'guide'), sided = checkById[id].sided;
  return <On tone={toneOf(id)}><Duo high={high} wide={wide}>{sided ? [<AnswerShot key="l" near={!wide} check={id} side="left" who={by} answer={said?.left} beside={said?.right} phase={phase} />, <AnswerShot key="r" near={!wide} check={id} side="right" who={by} answer={said?.right} beside={said?.left} phase={phase} />]
    : [<Shot key="a" id={seen(s, by, id)} who={by} phase={phase ?? 0} />, <Shot key="b" id={seen(s, by, id)} who={by} phase={phase ?? 0.5} />]}</Duo></On>;
}
export function Under({ id }: { id: CheckId }) {
  const k = useCheck(), said = k.said[id], wide = useWide(id), styles = useStyles(); if (!checkById[id].sided) return null;
  const l = { title: wide ? 'Top, left' : 'Left', sub: cap(sayAnswer(id, said?.left)) }, r = { title: wide ? 'Bottom, right' : 'Right', sub: cap(sayAnswer(id, said?.right)) }; return <View style={styles.under}><Captions items={[l, r]} /></View>;
}
/** Every check in one place, one at a time: pick it from the row, and its two sides stand beside each other with where to start. */
export function Seen({ p }: { p: Params }) {
  const k = useCheck(), { go, home, s } = useForm(), { short, roomy, c } = useLook(), styles = useStyles(), spot = useSpot(), high = useHigh('low');
  const list = k.results, [id, setId] = useState<CheckId>((p.id as CheckId) ?? list.find((r) => k.said[r.id]?.state === 'done')?.id ?? list[0].id), i = list.findIndex((r) => r.id === id), r = list[i], said = k.said[id], known = said?.state === 'done', film = known && r.camera && !k.more.dropped;
  const change = known ? k.changes.find((x) => x.check === id && x.kind !== 'same') : undefined, left = !said && !!k.out[id], next = list[(i + 1) % list.length], start = change?.to, again = !known && !left && r.state !== 'hurt' && !s.profile.onHold && !k.unwell;
  return <View testID="check-seen" style={styles.page}>
    <View style={[styles.head, { paddingTop: spot.top }]}><Txt role="pageTitle" accessibilityRole="header" style={styles.grow}>Where you start</Txt><Round icon="x" label="Close" testID="seen-close" onPress={() => home()} /></View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.thumbs}>{list.map((x) => { const on = x.id === id, yes = k.said[x.id]?.state === 'done'; return <Tap key={x.id} role="radio" testID={`seen-${x.id}`} label={`${x.name}. ${yes ? x.words : 'Not known'}`} chosen={on} onPress={() => setId(x.id)} style={[styles.thumb, on && { borderColor: c.action }]}>{yes ? <Pic id={figureOf(s, x.id)} box={at.thumb} playing={false} /> : <View style={[at.offMark, unsure, styles.middle]}><Icon name="minus" box={size.iconSmall} /></View>}</Tap>; })}</ScrollView>
    <ScrollView testID="check-seen-scroll" contentContainerStyle={{ paddingBottom: space.s12 }}><Arrive key={id} rise={0}>
      {known ? <Tap testID="seen-closer" label={`${r.name}. See it closer`} onPress={() => go('check-one', { id })}><Both id={id} high={high} />{film ? <Sample /> : null}</Tap> : <View style={{ height: Math.round(high * 0.6) }}><Unknown words={left ? 'Left out' : 'Not known yet'} /></View>}
      {known ? <Under id={id} /> : null}
      <View style={styles.words}>{start ? <><Txt role="pageTitle">{nameOf(start.id)}</Txt><Txt role="sectionTitle" tone="action">{`${amount(start)}, to start`}</Txt><Txt>{r.words}</Txt></>
        : <><Txt role={known ? 'sectionTitle' : 'pageTitle'}>{known ? r.words : r.name}</Txt><Txt>{left ? whyOut(k.out[id]!) : known ? `What it sets: ${part(checkById[id].changes)}` : r.words}</Txt></>}
        {again ? <Button kind="quiet" small testID="seen-do" label="Do this one" onPress={() => go('check-do', { id })} style={styles.start} /> : null}
        {known ? <Txt role="meta" tone="soft">{checkById[id].sided && r.further !== 'same' && r.further ? BOTH_SIDES : i % 2 ? ONE_TRY : NOT_A_GRADE}</Txt> : null}</View></Arrive>
    </ScrollView>
    <View style={[styles.foot, { paddingBottom: spot.bottom }]}><Buttons><Button fill={!roomy} kind="quiet" testID="seen-on" label="Next one" spoken={`Next, ${next.name}`} onPress={() => setId(next.id)} /><Button fill={!roomy} testID="seen-next" label={k.applied || short ? 'Your plan' : 'Your new plan'} onPress={() => go('check-plan')} /></Buttons></View></View>;
}
/** One check, close up. */
export function One({ p }: { p: Params }) {
  const k = useCheck(), { go } = useForm(), id = (p.id ?? 'ankles') as CheckId, r = resultOf(id, k.said[id]), high = useHigh(), [t, setT] = useState(Number(p.t ?? 0.5)), film = r.camera && !k.more.dropped, change = k.changes.find((c) => c.check === id);
  return <Screen testID="check-one" title={r.words} line={change ? change.why : `What it sets: ${part(checkById[id].changes)}`} high={high} tight pictures={<><Both id={id} high={high} phase={phaseAt(id, t)} />{film ? <Sample /> : null}</>} captions={<Under id={id} />}
    footer={<Button kind="quiet" testID="one-change" icon="pencil" label="Change what I said" onPress={() => go('check-do', { id, step: 'answer', edit: '1' })} />}>
    <Slide testID="one-slide" label="Move through both pictures" value={t} min={0} max={1} step={0.02} say={part.way} onChange={setT} /></Screen>;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.panel }, head: { flexDirection: 'row', alignItems: 'center', paddingLeft: size.gutter, paddingRight: at.top.right }, grow: { flex: 1, minWidth: 0 }, strip: { flexGrow: 0, flexShrink: 0 }, thumbs: { ...at.thumbs, paddingHorizontal: size.gutter - at.thumbIn.borderWidth }, thumb: { ...at.thumbIn, borderColor: c.panel }, middle: { alignItems: 'center', justifyContent: 'center' },
  under: {}, words: { paddingHorizontal: size.gutter, paddingTop: space.s12, gap: space.s4 }, start: { alignSelf: 'flex-start' as const }, foot: { paddingHorizontal: size.gutter, paddingTop: space.s8, gap: space.s8 },
}));
