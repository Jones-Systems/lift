// The rest, on a full screen of green: how long is left, as large as it goes, and three small pages to go back and forth between.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { wentUp, answerTry, lastLogged, readyFor, unlog, type Tried } from '../../whole/areas/workout/moves';
import { longDay } from '../../whole/core/dates';
import { cuesFor, doneMoves, lastTime, nameOf, plural, saySet, setsDone, setsPlanned } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { Arrive, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import type { Training } from '../shared/useTraining';
import { comma, weightOf } from './say';
import { big, gutter, sizes } from './tokens';
import { Big, Word } from './words';

const PAGES = [{ id: 'next', label: 'Next' }, { id: 'did', label: 'You did' }, { id: 'far', label: 'So far' }] as const;
export function Rest({ t, h }: { t: Training; h: number }) {
  const { s, go, change, set } = useForm(), styles = useStyles(), { width: w, short, roomy, calm } = useLook(), live = t.live!, m = t.move!, last = lastLogged(live), { units } = s.profile, before = live.moves[live.at - 1]?.key, fresh = live.set === 0, strip = useRef<ScrollView>(null);
  const trying = last && live.done[last.key]?.length === 1 && last.key === m.key && m.find, [at, setAt] = useState(trying ? 1 : 0), to = (i: number) => { setAt(i); strip.current?.scrollTo({ x: i * w, animated: !calm }); };
  useEffect(() => { if (trying) strip.current?.scrollTo({ x: w, animated: false }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const ready = readyFor(s, cuesFor(s, m.id).filter((x) => !x.hidden).map((x) => x.text)), was = last ? lastTime(s, last.id) : null, then = last ? was?.sets[Math.min(last.index, was.sets.length - 1)] : undefined, up = last ? wentUp(s, last.id, live.done[last.key] ?? [], units) : null, lbs = weightOf(doneMoves(live), units), all = setsPlanned(live), did = setsDone(live), tight = short || roomy, ending = before && fresh && last ? `${nameOf(last.id)} is done.` : '';
  const as = Math.min(short ? big.restShort : big.rest, short ? 999 : h * 0.42, (w - gutter * 2) / (t.rest.words.length * 0.49)), pic = short ? sizes.restPicShort : sizes.restPic;
  const time = <Big accessibilityLabel={`Rest. ${t.rest.words} left`} as={as} cap={1} tone="onAction" numberOfLines={1}>{t.rest.words}</Big>;
  return <Arrive rise={40} style={styles.rest}><View testID="rest" style={styles.rest}>
    <View style={styles.timeRow}>{short ? null : <Txt role="sectionTitle" tone="onAction" maxFontSizeMultiplier={1.2} style={styles.grow}>Rest</Txt>}{short ? <View style={styles.grow}>{time}</View> : null}
      <Tap testID="less-rest" label="15 seconds less rest" onPress={() => (t.rest.left > 16_000 ? t.rest.more(-15) : t.rest.skip())} down={styles.moreDown} style={styles.moreTap}><Txt role="bodyStrong" tone="onAction" digits maxFontSizeMultiplier={1.2}>{short ? '−15' : '−15 s'}</Txt></Tap><Tap testID="more-rest" label="15 more seconds of rest" onPress={() => t.rest.more(15)} down={styles.moreDown} style={styles.moreTap}><Txt role="bodyStrong" tone="onAction" digits maxFontSizeMultiplier={1.2}>{short ? '+15' : '+15 s'}</Txt></Tap></View>
    {short ? null : <View style={styles.time}>{time}</View>}
    <View accessibilityRole="tablist" style={styles.tabs}>{PAGES.map((x, i) => <Tap key={x.id} role="tab" testID={`rest-${x.id}`} chosen={i === at} label={x.label} onPress={() => to(i)} style={styles.tab}><Txt role="bodyStrong" tone="onAction" maxFontSizeMultiplier={1.25}>{x.label}</Txt><View style={[styles.under, i === at && styles.underOn]} /></Tap>)}</View>
    <ScrollView ref={strip} horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={32} onScroll={(e) => { const i = Math.round(e.nativeEvent.contentOffset.x / w); if (i !== at && Math.abs(e.nativeEvent.contentOffset.x / w - i) < 0.05) setAt(i); }} style={styles.pages}>
      <ScrollView style={{ width: w }} contentContainerStyle={styles.sheet} showsVerticalScrollIndicator={false}><View style={styles.side}><View style={styles.grow}>{ending && !tight ? <Txt tone="onAction">{ending}</Txt> : null}<Txt role="sectionTitle" tone="onAction" maxFontSizeMultiplier={1.3}>{ready.title}</Txt><Txt tone="onAction" maxFontSizeMultiplier={short ? 1.3 : undefined}>{ready.sub}</Txt></View><View style={styles.pic}><Pic id={m.id} box={pic} plain /></View></View></ScrollView>
      <ScrollView style={{ width: w }} contentContainerStyle={styles.sheet} showsVerticalScrollIndicator={false}>{last ? <><Txt role="sectionTitle" tone="onAction" maxFontSizeMultiplier={1.3}>{saySet(last.set, last.id, units)}</Txt>
        {trying ? <><Txt tone="onAction">How was that weight?</Txt><View style={styles.row}>{([['light', 'Too light'], ['right', 'About right'], ['heavy', 'Too heavy']] as [Tried, string][]).map(([id, label]) => <Word key={id} testID={`try-${id}`} tone="onAction" label={label} onPress={() => { set((f) => answerTry(f, id)); to(0); }} />)}</View></>
          : <Txt tone="onAction">{up ? `${up}.` : then ? `${nameOf(last.id)}, set ${last.index + 1}. ${longDay(was!.date)} it was ${saySet(then, last.id, units)}.` : `Your first time with ${nameOf(last.id).toLowerCase()}. This is where you start from.`}</Txt>}
        <View style={styles.row}><Word testID="fix-set" icon="pencil" tone="onAction" label="Fix it" onPress={() => go('line', { fix: `${last.key}-${last.index}` })} /><Word testID="unlog" icon="undo-2" tone="onAction" label="Not done yet" onPress={() => change('Back to that set.', unlog)} /></View></> : null}</ScrollView>
      <ScrollView style={{ width: w }} contentContainerStyle={styles.sheet} showsVerticalScrollIndicator={false}><View style={styles.facts}>{[[`${did}`, `of ${all} sets`], ...(lbs ? [[comma(lbs), `${units} lifted`]] : []), [`${Math.max(1, Math.round((t.now - live.startedAt) / 60_000))}`, Math.round((t.now - live.startedAt) / 60_000) > 1 ? 'minutes' : 'minute']].map(([n, unit]) => <View key={unit} style={styles.fact}><Big as={short ? big.small : big.mid} cap={1.1} tone="onAction">{n}</Big><Txt role="meta" tone="onAction" maxFontSizeMultiplier={1.3}>{unit}</Txt></View>)}</View>{short ? null : <Txt tone="onAction">{all - did === 1 ? 'One more set.' : `${plural(all - did, 'set')} to go.`}</Txt>}</ScrollView>
    </ScrollView>
  </View></Arrive>;
}
const useStyles = makeStyles(({ c, short }) => ({
  rest: { flex: 1 }, grow: { flex: 1, minWidth: 0 }, timeRow: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingHorizontal: gutter }, time: { paddingHorizontal: gutter, paddingTop: short ? 0 : space.s8 }, moreTap: { ...sizes.restMore, ...(short && sizes.restMoreSmall), minHeight: size.target, alignItems: 'center', justifyContent: 'center', backgroundColor: c.actionDown }, moreDown: { backgroundColor: c.ink },
  tabs: { flexDirection: 'row', gap: space.s24, paddingHorizontal: gutter, paddingTop: short ? 0 : space.s8 }, tab: { minHeight: short ? size.buttonSmall : size.target, justifyContent: 'center', gap: space.s2 }, under: { ...sizes.under, ...sizes.clear }, underOn: { backgroundColor: c.onAction },
  pages: { flex: 1 }, sheet: { paddingHorizontal: gutter, paddingTop: space.s8, paddingBottom: space.s12, gap: space.s4 }, side: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, pic: { backgroundColor: c.panel, borderRadius: sizes.restPic / 2, overflow: 'hidden' }, row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s20 }, facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s24 }, fact: {},
}));
