// Did I, and when: each part is one tile with its name and its sets. It fills with color on the day it is worked, and stays open until then.
// The same tiles, smaller, make the week day by day, and Progress week by week.
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { muscles } from '../movements/data/muscles';
import { longDay, shortDate, shortDay, TODAY } from '../whole/core/dates';
import { nameOf, plural } from '../whole/core/facts';
import { useForm } from '../whole/core/store';
import type { Params, Session } from '../whole/core/types';
import { Button, Icon, Note, Page, Tap, Txt } from '../whole/kit';
import { makeStyles, size, space, useLook } from '../whole/look';
import { Part as Block } from '../daylight/open/Leads';
import { Round } from '../daylight/open/parts';
import { answerFor, count, daysOf, linesOf, musclesIn, nameOfPart, parts, partsOf, say, sayDone, sayPart, shortBy, trained, weeksOf, type Part } from './parts';
import { Answer, Quick, Tag, Views } from './pieces';
import { k, part, sizes, spot, type PartId } from './tokens';

/** When it was worked, or when it will be. */
const whenOf = (p: Part) => (p.on.length > 1 ? `${p.on.length} days` : p.on.length ? (p.on[0] === TODAY ? 'Today' : shortDay(p.on[0])) : p.next ? (p.next === TODAY ? 'Today' : shortDay(p.next)) : 'Not yet');
type TileOf = { id: PartId; on: boolean; /** Nothing will fill it. */ gap?: boolean; main: string; sub?: string; said: string };
function Tiles({ list, onPress, chosen }: { list: readonly TileOf[]; onPress?: (id: PartId) => void; chosen?: PartId }) {
  const styles = useStyles(), { roomy } = useLook();
  return <View style={roomy ? styles.stack : styles.tiles}>{list.map((t) => { const look = [styles.tile, roomy && styles.tileWide, { borderColor: part[t.id].full }, t.on && { backgroundColor: part[t.id].full }, t.gap && sizes.dashed, chosen === t.id && styles.picked], inner = <><Txt role="bodyStrong" maxFontSizeMultiplier={roomy ? undefined : 1.12}>{nameOfPart[t.id]}</Txt><View style={roomy ? styles.end : styles.middle}><Txt role="meta" digits maxFontSizeMultiplier={roomy ? undefined : 1.12} style={styles.main}>{t.main}</Txt>{t.sub ? <Txt role="caption" maxFontSizeMultiplier={roomy ? undefined : 1.12} style={styles.sub}>{t.sub}</Txt> : null}</View></>;
    return onPress ? <Tap key={t.id} testID={`part-${t.id}`} label={t.said} chosen={chosen === t.id} onPress={() => onPress(t.id)} style={look}>{inner}</Tap> : <View key={t.id} testID={`part-${t.id}`} accessible accessibilityLabel={t.said} style={look}>{inner}</View>; })}</View>;
}
const tileOf = (p: Part): TileOf => ({ id: p.id, on: p.done > 0, gap: !p.done && !p.next, main: sayDone(p), sub: whenOf(p), said: `${sayPart(p)}. ${p.on.length ? `Worked on ${p.on.map(longDay).join(' and ')}` : p.next ? `Planned for ${p.next === TODAY ? 'today' : longDay(p.next)}` : 'Not planned'}` });

/** On Today, under the workout: one line across. */
export function WeekTiles() {
  const { s, go } = useForm(), styles = useStyles(), list = useMemo(() => partsOf(s), [s]), on = list.filter((p) => p.done).length, { main, more } = answerFor(list);
  return <Block testID="body-week" title="Your week by body part" end={list.length ? <Button small kind="plain" label="Open" spoken="Open your week by body part" testID="open-body" onPress={() => go('week-body')} /> : undefined}>
    <Views draw={(x) => <View aria-hidden style={styles.cells}>{x.days.map((d) => <View key={d.date} style={styles.spotDay}><View style={[styles.cell, sizes.spotCell, d.done ? styles.spotOn : d.plan ? styles.spotPlan : styles.cellNone]}><Txt role="caption" digits tone={d.done ? 'onAction' : 'ink'} maxFontSizeMultiplier={1.15}>{d.done || d.plan || ''}</Txt></View><Txt role="caption" tone="soft" maxFontSizeMultiplier={1.15}>{shortDay(d.date).slice(0, 1)}</Txt></View>)}</View>}><Answer main={on && on < list.length ? `${on} of ${list.length} worked so far.` : main} more={more} />
    {list.length ? <Tiles list={list.map(tileOf)} onPress={(id) => go('week-body', { part: id })} /> : null}</Views>
  </Block>;
}

type Cell = { n: number; plan?: number };
/** Parts down the side, days or weeks across. A filled spot was worked, an open one is planned, and nothing is nothing. */
function Grid({ cols, rows, cell, said, at, onRow, testID }: { cols: readonly { key: string; top: string; sub?: string; now?: boolean }[]; rows: readonly PartId[]; cell: (p: PartId, i: number) => Cell; said: (p: PartId) => string; at?: PartId; onRow: (p: PartId) => void; testID: string }) {
  const styles = useStyles(), { roomy } = useLook();
  return <View testID={testID} style={styles.grid}>
    <View aria-hidden style={styles.gridRow}>{roomy ? null : <View style={styles.gridName} />}{cols.map((c) => <View key={c.key} style={[styles.head, c.now && styles.headNow]}><Txt role="caption" tone={c.now ? 'ink' : 'soft'} maxFontSizeMultiplier={1.15} style={c.now ? styles.main : undefined}>{c.top}</Txt>{c.sub ? <Txt role="caption" digits tone={c.now ? 'ink' : 'soft'} maxFontSizeMultiplier={1.15}>{c.sub}</Txt> : null}</View>)}</View>
    {rows.map((p) => <Tap key={p} role="radio" testID={`row-${p}`} chosen={at === p} label={said(p)} onPress={() => onRow(p)} style={[styles.gridRow, roomy && styles.gridTall, at === p && styles.rowOn]}>
      <Txt role="bodyStrong" style={roomy ? undefined : styles.gridName} maxFontSizeMultiplier={roomy ? undefined : 1.15}>{nameOfPart[p]}</Txt>
      <View style={roomy ? styles.cells : styles.cellsIn}>{cols.map((c, i) => { const x = cell(p, i); return <View key={c.key} style={[styles.cell, x.n ? { backgroundColor: part[p].full, borderColor: part[p].full } : x.plan ? { backgroundColor: part[p].soft, borderColor: part[p].full } : styles.cellNone]}>{x.n || x.plan ? <Txt role="caption" digits maxFontSizeMultiplier={1.15} style={x.n ? styles.main : undefined}>{x.n || x.plan}</Txt> : null}</View>; })}</View></Tap>)}
  </View>;
}
/** The week, day by day, with one part's story under it. */
export function WeekPage({ p: asked }: { p: Params }) {
  const { s, go } = useForm(), styles = useStyles(), list = useMemo(() => partsOf(s), [s]), days = useMemo(() => daysOf(s), [s]), [at, setAt] = useState<PartId>(parts.find((x) => x === asked.part) ?? (list.find((p) => !p.done) ?? list[0])?.id ?? 'legs'), it = list.find((p) => p.id === at), did = linesOf(s, at, 'done'), next = linesOf(s, at, 'plan'), inside = musclesIn(s, at);
  return <Page testID="week-body" title="Your week">
    <Answer {...answerFor(list)} />
    {list.length ? <View style={styles.block}><Grid testID="by-day" rows={list.map((p) => p.id)} at={at} onRow={setAt} cols={days.map((d) => ({ key: d.date, top: shortDay(d.date).slice(0, 1), sub: `${Number(d.date.slice(8))}`, now: d.date === TODAY }))} cell={(p, i) => ({ n: days[i].done[p], plan: days[i].plan[p] })} said={(p) => tileOf(list.find((x) => x.id === p)!).said} />
      <Txt role="meta" tone="soft">Each number is sets. Filled is done, and pale is still planned.</Txt></View> : null}
    {it ? <View testID="part-story" style={styles.story}><View style={styles.storyHead}><Tag id={at} /><Txt role="bodyStrong" digits>{it.aim ? `${sayDone(it)}${it.done <= it.aim ? ' sets' : ''}` : plural(it.done, 'set')}</Txt></View>
      {inside.length > 1 ? <View testID="inside" style={styles.inside}>{inside.map((m) => <View key={m.id} accessible accessibilityLabel={`${muscles[m.id].short}, ${sayDone(m)}`} style={[styles.muscle, { backgroundColor: part[at].soft }]}><Txt role="meta">{muscles[m.id].short}</Txt><Txt role="meta" digits style={styles.main}>{sayDone(m)}</Txt></View>)}</View> : null}
      {[...did.map((m) => ({ ...m, done: true })), ...next.map((m) => ({ ...m, done: false }))].map((m, i) => <Tap key={i} label={`${nameOf(m.id)}, ${plural(m.sets, 'set')}, ${m.done ? 'done' : 'planned'} ${longDay(m.date)}`} onPress={() => go('movement', { id: m.id })} style={styles.move}><Round id={m.id} small /><View style={styles.grow}><Txt role="bodyStrong">{nameOf(m.id)}</Txt><Txt role="meta" tone="soft">{`${m.date === TODAY ? 'Today' : longDay(m.date)}, ${plural(m.sets, 'set')}`}</Txt></View>{m.done ? <Icon name="circle-check" tone="action" /> : <Icon name="chevron-right" tone="soft" box={size.iconSmall} />}</Tap>)}
      {s.profile.onHold ? <Note kind="care" icon="shield-check" title="Check with a doctor first">Your week will wait for you.</Note> : shortBy(it) || (!it.planned && !it.done) ? <View><Txt>{shortBy(it) ? `${plural(shortBy(it), 'set')} from your plan ${shortBy(it) === 1 ? 'was' : 'were'} missed. Two now would help.` : 'Nothing is planned. Two sets now would fill it.'}</Txt><Quick id={at} /></View> : null}</View> : null}
  </Page>;
}
/** On Progress: eight weeks, and which parts each one reached. An empty spot is a week that part was missed. */
export function ProgressTiles() {
  const { s } = useForm(), styles = useStyles(), { roomy } = useLook(), weeks = useMemo(() => weeksOf(s), [s]), rows = trained(s), full = weeks.filter((w) => !w.now), missed = (p: PartId) => full.filter((w) => !w.done[p]).length, most = [...rows].sort((a, b) => missed(b) - missed(a))[0], [at, setAt] = useState<PartId>(most ?? 'legs'), n = missed(at); if (!rows.length) return null;
  const gone = rows.filter((p) => missed(p)), times = full.filter((w) => !w.done[at]).map((w) => shortDate(w.from));
  return <Block testID="parts-progress" title="Which parts got worked">
    <Answer main={gone.length ? `${say(gone)} ${gone.length > 1 ? 'were each' : at === 'legs' || at === 'arms' ? 'were' : 'was'} missed at least once.` : 'No part was missed.'} more={`Past ${full.length} full weeks, and this week so far.`} />
    <Grid testID="by-week" rows={rows} at={at} onRow={setAt} cols={weeks.map((w) => ({ key: w.from, top: roomy ? '' : shortDate(w.from).split(' ')[0], sub: shortDate(w.from).split(' ')[1], now: w.now }))} cell={(p, i) => ({ n: weeks[i].done[p] })} said={(p) => `${nameOfPart[p]}. ${weeks.map((w) => `Week of ${shortDate(w.from)}, ${plural(w.done[p], 'set')}`).join('. ')}`} />
    <Txt testID="row-says" style={styles.says}><Txt role="bodyStrong">{nameOfPart[at]}</Txt>{n ? `: no sets in the week of ${times.join(' or ')}.` : `: some sets in every one of these ${full.length} weeks.`}</Txt>
  </Block>;
}
/** On a past workout: which parts it lit up. */
export function GaveTiles({ x }: { x: Session }) {
  const n = count(x.moves); return <View testID="gave"><Tiles list={parts.map((p) => ({ id: p, on: n[p] > 0, main: n[p] ? plural(n[p], 'set') : 'None', said: `${nameOfPart[p]}, ${n[p] ? plural(n[p], 'set') : 'none'}` }))} /></View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, block: { gap: space.s8 }, main: { fontWeight: '700' as const, color: c.ink }, sub: { color: c.ink },
  tiles: { flexDirection: 'row', gap: k.gridGap, marginHorizontal: -space.s4 }, stack: { gap: space.s8 }, tile: { flex: 1, flexBasis: 0, ...sizes.tile, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center', gap: space.s4, paddingVertical: space.s8 }, tileWide: { flexGrow: 0, flexBasis: 'auto', ...sizes.tileWide, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingHorizontal: space.s16 }, picked: { borderColor: c.ink }, middle: { alignItems: 'center' }, end: { flexDirection: 'row', alignItems: 'baseline', gap: space.s8 },
  grid: { gap: space.s2, marginHorizontal: -space.s8 }, gridRow: { flexDirection: 'row', alignItems: 'center', gap: k.gridGap, paddingHorizontal: space.s8, paddingVertical: space.s4, ...sizes.pick }, gridTall: { flexDirection: 'column', alignItems: 'stretch' }, gridName: { ...sizes.name }, rowOn: { backgroundColor: c.quiet }, cells: { flexDirection: 'row', gap: k.gridGap }, cellsIn: { flex: 1, flexDirection: 'row', gap: k.gridGap }, head: { flex: 1, alignItems: 'center', borderRadius: sizes.cell.borderRadius }, headNow: { backgroundColor: c.chosen },
  cell: { flex: 1, ...sizes.cell, alignItems: 'center', justifyContent: 'center' }, cellNone: { borderColor: c.line, borderWidth: size.line, backgroundColor: c.panel },
  spotDay: { flex: 1, alignItems: 'stretch', gap: space.s2 }, spotOn: { backgroundColor: spot.full, borderColor: spot.full }, spotPlan: { backgroundColor: spot.soft, borderColor: spot.full },
  inside: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 }, muscle: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.s8, paddingHorizontal: space.s12, paddingVertical: space.s4, ...sizes.tag },
  story: { gap: space.s8 }, storyHead: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, move: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.button }, says: { paddingTop: roomy ? space.s8 : 0 },
}));
