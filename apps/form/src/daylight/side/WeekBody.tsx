// The week by body part. Every part is named on one side with its sets, and the one that is lit is at work on the person beside it.
import { useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { muscles } from '../../movements/data/muscles';
import { movements } from '../../movements/data/movements';
import { first, type Pace } from '../../whole/areas/snacks/keep';
import { allParts, goalOf, logFor, lowName, MOST, nothingFor, partName, quickFor, quickSession, roomFor, sayPart, soreFor, weekParts } from '../../whole/areas/snacks/week';
import { answerFor, limits } from '../../whole/core/care';
import { shortDate, shortDay, TODAY } from '../../whole/core/dates';
import { nameOf } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { chart } from '../shared/tokens';
import { Dial, Flow, Foot, Part, sayLast, Steady, Top, Word, Words } from './parts';
import { Button } from './Press';
import { Stand, useSeam } from './Stand';
import { k, sizes, tone } from './tokens';

const paces: readonly { id: Pace; label: string }[] = [{ id: 'light', label: 'Lighter' }, { id: 'steady', label: 'Steady' }, { id: 'more', label: 'More' }];
export function WeekBody({ p: asked }: { p: Params }) {
  const { s, mine } = useForm(), { start } = useWorkout(), [kept, keep] = mine('snacks', first), styles = useStyles(), { height } = useWindowDimensions(), { top, bottom } = useSpot(), { roomy, short } = useLook(), { seam, gap, edge, width } = useSeam(), parts = useMemo(() => weekParts(s), [s]), from = allParts.find((m) => m === asked.part) ?? roomFor(s, parts)[0]?.id ?? parts[0].id, [at, setAt] = useState(from), part = parts.find((x) => x.id === at) ?? parts[0], [wide, setWide] = useState(0), [listTop, setListTop] = useState(0), [ys, setYs] = useState<Record<string, number>>({});
  const pick = quickFor(s, part.id)[0], show = pick?.id ?? movements.filter((m) => m.main.includes(part.id) && answerFor(s, m.id).is !== 'never').sort((a, b) => a.level - b.level)[0]?.id, sore = soreFor(s, part.id), left = kept.leave.includes(part.id), log = logFor(s, part.id), goal = goalOf(s, part.id), hard = part.state === 'none' ? nothingFor(s, part.id) : null, low = lowName(part.id);
  const why = s.profile.onHold ? 'On hold. Check with a doctor first.' : sore ? `Resting while your ${sore} is sore.` : left ? 'You left this part out.' : hard ? hard === 'gear' ? 'These movements need a weight.' : `These movements ask for ${limits[hard].said}.` : part.fresh && part.state !== 'reached' ? 'Worked since yesterday. It can rest until tomorrow.' : null, can = !!pick && !s.profile.onHold && !sore && !left && !hard, aim = (to: number) => keep({ goals: { ...kept.goals, [part.id]: to } });
  const h = height - top - k.row - bottom + space.s24 - k.foot, row = k.bodyRow, y = ys[part.id];
  const list = <View onLayout={(e) => setListTop(e.nativeEvent.layout.y)}>{parts.map((x) => { const on = x.id === part.id; return <View key={x.id} onLayout={(e) => { const at1 = e.nativeEvent.layout.y; setYs((was) => (was[x.id] === at1 ? was : { ...was, [x.id]: at1 })); }}><Tap testID={`part-${x.id}`} chosen={on} label={sayPart(x)} onPress={() => setAt(x.id)} style={[styles.line, !roomy && (short ? styles.lineShort : styles.lineTall)]}><Steady to={roomy ? 9 : k.chrome}><View onLayout={on ? (e) => setWide(e.nativeEvent.layout.width) : undefined} style={styles.name}><Txt role={on ? 'bodyStrong' : 'body'} style={on ? sizes.heavy : undefined}>{partName(x.id)}</Txt><Txt role="bodyStrong" digits>{x.state === 'open' || x.state === 'reached' ? `${x.done} of ${x.goal}` : `${x.done}`}</Txt></View></Steady>{roomy ? null : <View style={styles.bar}>{Array.from({ length: Math.max(1, Math.min(MOST, x.goal)) }, (_, i) => <View key={i} style={[styles.step, { backgroundColor: i < x.done ? chart.bar : tone.todo }]} />)}</View>}</Tap></View>; })}</View>;
  return <View testID="week-body" style={styles.page}><Top /><Flow foot testID="week-body-scroll">
    <View style={roomy ? undefined : { minHeight: Math.max(h, parts.length * row) }}>{roomy || !show ? null : <View style={styles.person}><Stand id={show} w={width} h={h} upright mirror tint={tone.work} muscle={part.id} to={y !== undefined && wide ? { x: edge + wide, y: listTop + y + k.bodyName } : null} /></View>}
      <View style={roomy ? { paddingHorizontal: edge } : { paddingLeft: edge, width: width - seam - gap }}><Txt role="pageTitle" accessibilityRole="header">This week</Txt>{list}</View></View>
    <View testID="part-panel" style={[styles.below, { paddingHorizontal: edge }]}>{why ? <Txt tone={sore || s.profile.onHold ? 'care' : 'ink'}>{why}</Txt> : null}
      <Part title={`What counted for ${low}`}>{log.length ? log.map((x, i) => <View key={`${x.session}-${x.id}-${i}`} style={[styles.entry, i > 0 && styles.hair, roomy && styles.stack]}><View style={roomy ? undefined : { width: seam - edge }}><Txt role="bodyStrong">{`${shortDay(x.date)}, ${shortDate(x.date)}`}</Txt></View><View style={roomy ? undefined : styles.grow}><Txt role="bodyStrong">{nameOf(x.id)}</Txt><Txt role="meta">{sayLast(x.sets, x.id, s.profile.units)}</Txt></View></View>) : <Txt>Nothing yet this week.</Txt>}</Part>
      {left ? <Button kind="quiet" testID="bring-back" label={`Bring ${low} back`} onPress={() => keep({ leave: kept.leave.filter((m) => m !== part.id) }, `${partName(part.id)} is back in your week.`)} /> : <Part title={`Sets a week for ${low}`} end={<Word testID="leave-out" tone="soft" label="Leave out" spoken={`Leave ${low} out`} onPress={() => keep({ leave: [...kept.leave, part.id] }, `${partName(part.id)} is left out.`)} />}><Dial testID="goal" label={`Sets a week for ${low}`} value={`${goal}`} unit="sets a week" less={() => aim(goal - 1)} more={() => aim(Math.min(MOST, goal + 1))} lessOff={goal <= 1} /></Part>}
      <Part title="Every part"><Words testID="aim" label="Sets for every part" options={paces} value={kept.aim} onChange={(x) => keep({ aim: x, goals: {} }, x === 'light' ? 'Fewer sets for every part.' : x === 'more' ? 'More sets for every part.' : 'Steady sets for every part.')} /><Word testID="rest-today" icon={kept.restOn === TODAY ? 'undo-2' : 'moon'} label={kept.restOn === TODAY ? 'I can do a little after all' : 'Rest today'} onPress={() => keep({ restOn: kept.restOn === TODAY ? null : TODAY })} /></Part></View></Flow>
    <Foot>{s.live ? <Button testID="start" icon="play" label="Keep going" onPress={() => start()} style={styles.grow} /> : can ? <Button testID={`quick-${pick.id}`} icon="play" label={roomy ? 'Two sets' : `Two sets, ${nameOf(pick.id).toLowerCase()}`} spoken={`Start two sets of ${nameOf(pick.id)} for ${muscles[part.id].name.toLowerCase()}`} onPress={() => start(quickSession(s, part.id, pick.id))} style={styles.grow} /> : <Button kind="quiet" testID="to-next" label="See another part" disabled={!parts.some((x) => x.id !== part.id)} onPress={() => setAt((roomFor(s, parts).find((x) => x.id !== part.id) ?? parts.find((x) => x.id !== part.id)!).id)} style={styles.grow} />}</Foot></View>;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, person: { position: 'absolute', left: 0, top: 0 }, line: { justifyContent: 'center', minHeight: size.target }, lineTall: sizes.bodyTall, lineShort: sizes.bodyShort, name: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s8, alignSelf: 'flex-start' }, bar: { flexDirection: 'row', ...sizes.markGap, marginTop: space.s2 }, step: { ...sizes.setDot }, below: { paddingTop: space.s20, gap: space.s24 }, entry: { flexDirection: 'row', paddingVertical: space.s8, gap: space.s16 }, stack: { flexDirection: 'column', gap: 0 }, hair: { ...sizes.hairline, borderTopColor: tone.hair },
}));
