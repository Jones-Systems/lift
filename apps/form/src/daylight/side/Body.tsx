// Body and health. Someone stands still on the left to point at; what hurts, and what to do about it, is named on the right.
// Health numbers and the trainer's page are two columns without anyone.
import { useState, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { Figure, type Where } from '../../whole/areas/body/Figure';
import { readIds, reads, usual } from '../../whole/areas/body/numbers';
import { due, keptOf, quietFor } from '../../whole/areas/body/plan';
import { spotLine } from '../../whole/areas/body/Spot';
import { limitIds, limits, limitWord, soreSpots, titlePlace, yourPlace } from '../../whole/core/care';
import { longDay, shortDate } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import { keepsWeight, sayBody, weightsOf } from '../../whole/core/weights';
import { Button, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { chart } from '../shared/tokens';
import { Facing } from './Facing';
import { Big, Flow, Line, Part, Steady, Top } from './parts';
import { useSeam } from './Stand';
import { k, sizes, tone } from './tokens';

/** The field the body stands in. */
export function BodyMap({ h, near, children }: { h: number; /** Close to one place, so nothing stands beside the feet. */ near?: boolean; children: ReactNode }) {
  const styles = useStyles(), { roomy } = useLook(), { seam, width } = useSeam();
  return <View style={[styles.map, { width: roomy ? width : seam, height: h }]}><View style={[styles.mapIn, (roomy || near) && styles.mapAll]}>{children}</View></View>;
}
export function Body() {
  const { s, go } = useForm(), styles = useStyles(), { height } = useWindowDimensions(), { top, bottom } = useSpot(), { roomy, short } = useLook(), { gap, edge } = useSeam(), [where, setWhere] = useState<Where | null>(null), kept = keptOf(s), spots = soreSpots(s), known = where && spots.find((x) => x.place === where.place && x.side === where.side), asking = spots.find(due), quiet = quietFor(s), hard = limitIds.filter((x) => limitWord(s, x)).map((x) => limits[x].name), weight = keepsWeight(s) ? weightsOf(s)[0] : undefined;
  const h = roomy ? k.mapShort : Math.max(k.mapShort, Math.min(k.map, height - top - k.row - bottom - k.row)), tell = () => { if (known) go('spot', { spot: known.id }); else go('sore', where ? { place: where.place, ...(where.side && { side: where.side }) } : {}); setWhere(null); };
  const now = s.profile.onHold ? { id: 'see-hold', title: 'Your workouts are waiting', sub: 'See someone first, then tell us what they said.', label: 'What to do', run: () => go('safety') } : kept.away ? { id: 'see-away', title: 'You’re taking a break', sub: `Since ${longDay(kept.away.since)}. Come back when you’re ready.`, label: 'Come back', run: () => go('unwell') } : asking ? { id: 'ask-spot', title: `How is ${yourPlace(asking)}?`, sub: spotLine(asking), label: 'Tell us', run: () => go('spot', { spot: asking.id }) } : quiet ? { id: 'start-again', title: 'Ready to start again?', sub: `${quiet} days off is fine. We’ll ease you in.`, label: 'Start again', run: () => go('unwell', { back: '1' }) } : null;
  const words = where ? <View style={styles.words} accessibilityLiveRegion="polite"><Txt role={short || roomy ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{titlePlace(where)}</Txt>{known ? <Txt>{spotLine(known)}</Txt> : null}<Button small testID="tell-sore" label={known ? 'See it' : 'It’s sore'} spoken={known ? `See ${yourPlace(known)}` : `Tell us about ${yourPlace(where)}`} onPress={tell} style={styles.start} /><Tap testID="not-this" label="Pick another place" onPress={() => setWhere(null)} style={styles.tap}><Txt role="bodyStrong" tone="soft">Somewhere else</Txt></Tap></View>
    : <View style={styles.words}>{now ? <><Txt role={short || roomy ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header" tone={s.profile.onHold ? 'care' : 'ink'}>{now.title}</Txt><Txt>{now.sub}</Txt><Button small testID={now.id} label={now.label} onPress={now.run} style={styles.start} /></> : <><Txt role={short || roomy ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">Is anything sore?</Txt><Txt>Tap it on the body.</Txt></>}
      {spots.length || kept.other ? <View style={styles.list}>{now ? null : <Txt role="meta" tone="soft">Going easy on</Txt>}{spots.map((x) => <Line key={x.id} first testID={`spot-${x.place}`} title={titlePlace(x)} sub={roomy ? undefined : spotLine(x)} onPress={() => go('spot', { spot: x.id })} />)}{kept.other ? <Line first testID="other-spot" title="Something else" sub="Show us where" onPress={() => go('sore')} /> : null}</View> : null}
      <Tap testID="tell-sore" label="Something is sore. Pick it by name" onPress={tell} style={styles.tap}><Txt role="bodyStrong" tone="action">{roomy ? 'By name' : 'Pick it by name'}</Txt></Tap></View>;
  return <View testID="body" style={styles.page}><Top /><Flow testID="body-scroll"><View style={[styles.head, { paddingHorizontal: edge }]}><Steady to={k.words}><Txt role={short || roomy ? 'pageTitle' : 'display'} accessibilityRole="header">Body and health</Txt></Steady></View>
    <View style={roomy ? undefined : [styles.row, { minHeight: h }]}><BodyMap h={h}><Figure testID="figure" tall={h} kept={spots} picked={where} onPick={setWhere} /></BodyMap><View style={roomy ? { paddingHorizontal: edge } : [styles.grow, { paddingLeft: gap, paddingRight: edge }]}><Steady to={k.words}>{words}</Steady></View></View>
    <View style={{ paddingHorizontal: edge, paddingTop: space.s12 }}>{s.profile.onHold ? null : <Line first icon="moon" testID="go-unwell" title={kept.away ? 'Come back from your break' : 'I don’t feel well'} sub={kept.away ? 'Lighter at first' : 'Make today lighter, move it, or rest'} onPress={() => go('unwell')} />}
      <Line first={s.profile.onHold} icon="shield-alert" tone="stop" testID="go-help" title="When to get help" sub="Chest pain, fainting, trouble breathing" onPress={() => go('get-help')} />
      <Line icon="activity" testID="go-health" title="Health numbers" sub={weight ? `Body weight ${sayBody(weight.lb, s.profile.units)}` : 'Only what you choose to keep'} onPress={() => go('health')} />
      <Line icon="person-standing" testID="go-limits" title="What’s hard for you" sub={[hard.join(', '), kept.avoid && `Told to avoid: ${kept.avoid}`].filter(Boolean).join('. ') || 'Like kneeling, or reaching up'} onPress={() => go('limits')} />
      <Line icon="clipboard-list" testID="go-safety" title="Safety questions" sub={s.profile.onHold ? 'Waiting until you’ve been seen' : kept.answers?.some((x) => x !== 'joint') ? 'You were told it’s fine to train' : 'None of them apply to you'} onPress={() => go('safety')} /></View></Flow></View>;
}

/** Each number large on the left, its last week on the right. */
export function Health() {
  const { s, go } = useForm(), styles = useStyles(), { edge } = useSeam(), { roomy } = useLook(), { units } = s.profile, kept = keptOf(s), held = keepsWeight(s), last = held ? weightsOf(s)[0] : undefined, on = s.areas.account?.health ? readIds.filter((x) => kept.reads.includes(x) && reads[x].days.length) : [];
  const Say = ({ words }: { words: string }) => { const [n, ...rest] = words.split(' '), long = rest.length > 2; return <View><Big as={roomy || long ? sizes.totalNarrow : sizes.total} cap={1.2}>{long ? words : n}</Big>{long ? null : <Txt role="bodyStrong">{rest.join(' ')}</Txt>}</View>; };
  return <View testID="health" style={styles.page}><Top /><Flow testID="health-scroll" inside={styles.flow}><View style={{ paddingHorizontal: edge }}><Steady to={k.words}><Txt role="display" accessibilityRole="header">Health numbers</Txt></Steady></View>
    <Facing tint={tone.more} left={last ? <><Say words={sayBody(last.lb, units)} /><Txt role="meta">{shortDate(last.date)}</Txt></> : <Txt role="sectionTitle">Body weight</Txt>}><Txt role="sectionTitle" accessibilityRole="header">Body weight</Txt><Txt>{held ? last ? 'It never changes your plan.' : 'Add it if you’d like to.' : 'Off'}</Txt><Tap testID="go-weight" label="Open body weight" onPress={() => go('body-weight')} style={styles.tap}><Txt role="bodyStrong" tone="action">Open</Txt></Tap></Facing>
    {on.map((x) => { const r = reads[x], most = Math.max(...r.days); return <Facing key={x} tint={tone.work} testID={`read-${x}`} left={<><Say words={r.say(r.days.at(-1)!).replace(' beats a minute', ' a minute')} />{r.say(1).toLowerCase().includes(r.name.toLowerCase()) ? null : <Txt role="meta">{r.name}</Txt>}</>}><View accessible accessibilityLabel={usual(x)} style={styles.days}>{r.days.slice(-7).map((n, i) => <View key={i} style={[styles.day, { height: Math.max(space.s8, (n / most) * k.faceRow) }]} />)}</View><Txt role="meta">{usual(x)}</Txt></Facing>; })}
    <View style={{ paddingHorizontal: edge }}>{on.length ? <Line first testID="choose-reads" title="Choose what Form can read" onPress={() => go('reads')} /> : <Part title="From your phone"><Txt>Form can show your sleep, resting heart rate and steps. It reads nothing until you choose.</Txt><Button kind="quiet" icon="heart" testID="choose-reads" label="Choose what Form can read" onPress={() => go('reads')} /></Part>}<Txt role="meta" style={styles.only}>Only you see these. Your groups and trainer can’t.</Txt></View></Flow></View>;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.page }, head: { paddingBottom: space.s12 }, grow: { flex: 1, minWidth: 0 }, row: { flexDirection: 'row' }, flow: { gap: space.s20 }, map: { backgroundColor: tone.more, ...sizes.fieldEnd, overflow: 'hidden' }, /* A little to the right, so Front and Back stand beside the feet. */ mapIn: { paddingHorizontal: size.gutter, marginRight: -k.mapShift }, mapAll: { marginRight: 0 }, words: { gap: space.s8, paddingTop: space.s8 }, list: { paddingTop: space.s8 }, start: { alignSelf: 'flex-start' }, tap: { minHeight: size.target, justifyContent: 'center', alignSelf: 'flex-start' },
  days: { flexDirection: 'row', alignItems: 'flex-end', gap: space.s4, minHeight: k.faceRow, paddingBottom: space.s4 }, day: { flex: 1, backgroundColor: chart.bar, ...sizes.setRow, borderRadius: space.s4 }, only: { paddingTop: space.s12 },
}));
