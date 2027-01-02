// Body measurements have their own page, apart from form review. Slide the tape to the number, save it, and see it over time.
// Numbers only: no goal, no color for better or worse.
import { useMemo, useRef, useState } from 'react';
import { PanResponder, View } from 'react-native';
import Svg, { G, Line as Rule, Path, Text as Word } from 'react-native-svg';
import { haptic } from '../../../features/shared/motion';
import { addDays, sayDay, shortDate, TODAY } from '../../core/dates';
import { useForm } from '../../core/store';
import { Button, Chip, Chips, IconButton, Page, Row, Rows, Section, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Person } from '../../person';
import { Line } from '../learn/charts';
import { sizes, tape } from './tokens';

export type Place = 'waist' | 'hips' | 'chest' | 'thigh' | 'arm';
type Entry = { place: Place; /** Inches. */ n: number; date: string };
/** Where the tape goes, and how high and wide the ring is on the picture. */
const places: Record<Place, { name: string; where: string; at: [x: number, y: number, wide: number] }> = {
  waist: { name: 'Waist', where: 'At your belly button. Level and snug, not tight.', at: [0.5, 0.42, 0.2] }, hips: { name: 'Hips', where: 'Around the widest part.', at: [0.5, 0.5, 0.23] }, chest: { name: 'Chest', where: 'Around the widest part, after a normal breath out.', at: [0.5, 0.28, 0.24] },
  thigh: { name: 'Thigh', where: 'Halfway between your hip and your knee.', at: [0.44, 0.6, 0.12] }, arm: { name: 'Arm', where: 'Halfway between your shoulder and your elbow.', at: [0.37, 0.31, 0.09] },
};
const IDS = Object.keys(places) as Place[], begin: Record<Place, number[]> = { waist: [34.5, 34.2, 33.8, 33.6], hips: [41, 40.8, 40.6], chest: [38.5, 38.6, 38.8], thigh: [22.4, 22.6, 22.8], arm: [12.1, 12.3, 12.5] };
const START = { entries: IDS.flatMap((place) => begin[place].map((n, i): Entry => ({ place, n, date: addDays(TODAY, -28 * (begin[place].length - i)) }))) };
const tenth = (n: number) => Math.round(n * 10) / 10;

export function Measurements() {
  const { s, mine } = useForm(), [k, keep] = mine('measure', START), styles = useStyles(), { roomy, short } = useLook(), [place, setPlace] = useState<Place>('waist'), [picked, setPicked] = useState<string | null>(null), cm = s.profile.units === 'kg', by = cm ? 2.54 : 1, unit = cm ? 'cm' : 'in', show = (n: number) => `${(n * by).toFixed(1)}`;
  const list = k.entries.filter((x) => x.place === place).sort((a, b) => a.date.localeCompare(b.date)), last = list.at(-1), today = last?.date === TODAY, earlier = today ? list.at(-2) : last, [drafts, setDrafts] = useState<Partial<Record<Place, number>>>({}), now = drafts[place] ?? last?.n ?? 30, diff = earlier ? tenth(now * by) - tenth(earlier.n * by) : 0, x = places[place];
  const save = () => { keep({ entries: [...k.entries.filter((y) => !(y.place === place && y.date === TODAY)), { place, n: now, date: TODAY }] }, `${x.name} saved, ${show(now)} ${unit}.`); setDrafts((was) => ({ ...was, [place]: undefined })); };
  const high = Math.max(...list.map((y) => y.n), now), low = Math.min(...list.map((y) => y.n), now), person = short || roomy ? sizes.personShort : sizes.person;
  return <Page testID="measurements" title="Measurements" footer={<Button testID="measure-save" label={`Save ${show(now)} ${unit}`} onPress={save} />}>
    <Chips label="What to measure">{IDS.map((id) => <Chip key={id} role="radio" testID={`measure-${id}`} label={places[id].name} on={id === place} onPress={() => { setPicked(null); setPlace(id); }} />)}</Chips>
    <View style={styles.stage}>
      <View style={[styles.top, roomy && styles.tall]}><View style={{ width: person * 0.72, height: person }}><View style={{ width: person, height: person, marginLeft: -person * 0.14 }}><Person id="standing-march" playing={false} phase={0} label={`A person standing. The tape goes around the ${x.name.toLowerCase()}`} /><Ring at={x.at} box={person} /></View></View>
        <View style={styles.words} accessibilityLiveRegion="polite"><Txt role="bodyStrong">{today && drafts[place] === undefined ? `${x.name}, saved today` : `${x.name} today`}</Txt><View style={styles.number}><Txt role="stat" digits testID="measure-number">{show(now)}</Txt><Txt role="button">{unit}</Txt></View><Txt role="meta">{x.where}</Txt>{earlier ? <Txt role="meta" tone="soft" digits>{Math.abs(diff) < 0.05 ? `The same as ${shortDate(earlier.date)}` : `${Math.abs(diff).toFixed(1)} ${unit} ${diff > 0 ? 'more' : 'less'} than ${shortDate(earlier.date)}`}</Txt> : null}</View></View>
      <Tape value={tenth(now * by)} unit={cm ? 'centimeters' : 'inches'} label={x.name} last={earlier ? tenth(earlier.n * by) : undefined} onChange={(n) => setDrafts((was) => ({ ...was, [place]: n / by }))} />
    </View>
    {list.length > 1 ? <Section title={`${x.name} over time`}><Line key={place} label={x.name} points={list.map((y) => ({ key: y.date, label: shortDate(y.date), long: sayDay(y.date), value: y.n }))} picked={picked} onPick={setPicked} say={(n) => `${show(n)} ${unit}`} from={Math.min(low, high - 1)} ends={[show(high), show(Math.min(low, high - 1))]} /><Txt tone="soft">{picked ? `${sayDay(picked)}: ${show(list.find((y) => y.date === picked)!.n)} ${unit}` : 'Tap a dot to read it.'}</Txt></Section> : null}
    <Rows><Row icon="lock" title="Only you can see these" sub="Delete an entry by saving over it, or all of them below" />{list.length ? <Row icon="trash-2" tone="stop" plain testID="measure-delete" title={`Delete my ${x.name.toLowerCase()} entries`} onPress={() => { keep({ entries: k.entries.filter((y) => y.place !== place) }, `${x.name} entries deleted.`); setDrafts({}); }} /> : null}</Rows>
  </Page>;
}
/** The near half of a tape around the body. */
function Ring({ at: [x, y, wide], box }: { at: [number, number, number]; box: number }) {
  const styles = useStyles(), w = wide * box, cx = x * box, cy = y * box, d = `M${cx - w / 2} ${cy} Q${cx} ${cy + w * 0.34} ${cx + w / 2} ${cy}`;
  return <View pointerEvents="none" aria-hidden style={styles.over}><Svg width={box} height={box}><Path d={d} stroke={tape.edge} strokeWidth={sizes.band + 3} fill="none" strokeLinecap="round" /><Path d={d} stroke={tape.ring} strokeWidth={sizes.band} fill="none" strokeLinecap="round" /></Svg></View>;
}
/** A tape that slides under a mark. One small line is a tenth. */
function Tape({ value, label, unit, last, onChange }: { value: number; label: string; unit: string; last?: number; onChange: (n: number) => void }) {
  const styles = useStyles(), [width, setWidth] = useState(0), from = useRef(value), now = useRef({ value, onChange }); now.current = { value, onChange };
  const move = (n: number) => { const next = Math.min(100, Math.max(5, tenth(n))); if (next !== now.current.value) { haptic('selection'); now.current.onChange(next); } };
  const pan = useMemo(() => PanResponder.create({ onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false, onPanResponderGrant: () => { from.current = now.current.value; }, onPanResponderMove: (_, g) => move(from.current - g.dx / sizes.tapeStep / 10) }), []);
  const mid = width / 2, reach = Math.ceil(mid / sizes.tapeStep) + 1, base = Math.round(value * 10), T = sizes.tick;
  return <View style={styles.tapeRow}><IconButton icon="minus" label={`Less, ${label}`} testID="tape-less" onPress={() => move(value - 0.1)} />
    <View testID="tape" {...pan.panHandlers} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: `${value} ${unit}` }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => move(value + (e.nativeEvent.actionName === 'increment' ? 0.1 : -0.1))} style={styles.tape}>
      {width ? <Svg width={width} height={sizes.tape}>{Array.from({ length: reach * 2 + 1 }, (_, i) => base - reach + i).map((n) => { const x = mid + (n - base) * sizes.tapeStep, whole = n % 10 === 0; return <G key={n}><Rule x1={x} x2={x} y1={0} y2={whole ? T.whole : n % 5 === 0 ? T.half : T.small} stroke={tape.tick} strokeWidth={whole ? T.wide : T.width} />{whole ? <Word x={x} y={T.number} fontSize={T.font} fontWeight="600" fill={tape.tick} textAnchor="middle">{`${n / 10}`}</Word> : null}</G>; })}
        {last !== undefined && Math.round(last * 10) !== base ? <Word x={mid + (Math.round(last * 10) - base) * sizes.tapeStep} y={sizes.tape - 10} fontSize={T.font - 4} fill={tape.tick} textAnchor="middle">last</Word> : null}</Svg> : null}
      <View pointerEvents="none" style={styles.needle} /></View>
    <IconButton icon="plus" label={`More, ${label}`} testID="tape-more" onPress={() => move(value + 0.1)} /></View>;
}
const useStyles = makeStyles(({ c }) => ({
  stage: { backgroundColor: c.stage, borderRadius: size.radius, padding: space.s16, gap: space.s16 }, top: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, tall: { flexDirection: 'column' }, words: { flex: 1, minWidth: 0, gap: space.s4 }, number: { flexDirection: 'row', flexWrap: 'wrap' as const, alignItems: 'baseline' as const, columnGap: space.s4 }, over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  tapeRow: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, tape: { flex: 1, height: sizes.tape, borderRadius: size.small, backgroundColor: tape.body, borderWidth: size.line, borderColor: tape.edge, overflow: 'hidden' }, needle: { position: 'absolute', top: 0, ...sizes.needle, backgroundColor: c.action },
}));
