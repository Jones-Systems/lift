// A few minutes, wherever you are: the place, the length, and Start. Then how small ones add up, drawn on the same line as a workout.
// The week by body part is here too: each part has its own short line, one mark for each set it could use.
import { useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import type { Muscle } from '../../movements/contract';
import { limits } from '../../whole/core/care';
import { shortDate, TODAY } from '../../whole/core/dates';
import { nameOf, plural, sayMove } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Facts, Params } from '../../whole/core/types';
import { BodyLarge } from '../../whole/areas/snacks/Figure';
import { first, type Minutes, type Pace, type Where } from '../../whole/areas/snacks/keep';
import { ahead, choicesFor, minutesOf, NUMBER, places, sayShort, sayTime, shortFor, shortOnes, thisWeek, wheres, whyNone } from '../../whole/areas/snacks/sessions';
import { allParts, goalOf, logFor, lowName, MOST, nothingFor, partName, quickFor, quickMove, quickSession, roomFor, sayCount, sayPart, sayState, sideOf, sides, soreFor, weekParts, type Part as BodyPart } from '../../whole/areas/snacks/week';
import { Arrive, Button, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Person, Pic } from '../../whole/person';
import { Face } from './Faces';
import { Lane } from './Lane';
import { Did, Line, Link, Links, Paper, Part, Words } from './parts';
import { Aside, Mark, Marks, Ruler, Top } from './pieces';
import { box, chart, face, lane, part } from './tokens';
import { logDay } from './people';

const lengths = ([2, 3, 5] as const).map((n) => ({ id: `${n}` as `${Minutes}`, label: `${n} min` }));
/** Marks in groups of ten at most, so a long line can still be read. */
const tens = (n: number) => Array.from({ length: Math.max(1, Math.ceil(n / 10)) }, (_, i) => Math.min(10, Math.max(1, n - i * 10)));

export function Snacks() {
  const { s, go, mine } = useForm(), { start } = useWorkout(), [k, keep] = mine('snacks', first), styles = useStyles(), { roomy } = useLook(), here = wheres(s), where = here.includes(k.where) ? k.where : here[0], [shown, setShown] = useState(0), hold = s.profile.onHold;
  const x = useMemo(() => shortFor(s, { where, minutes: k.minutes, turn: k.turn }), [s, where, k.minutes, k.turn]), lead = x?.moves[Math.min(shown, x.moves.length - 1)], last = shortOnes(s)[0], choose = (patch: Partial<typeof k>) => { setShown(0); keep(patch); };
  return <Paper testID="snacks" back footer={hold || !x ? undefined : <Button testID="short-start" icon="play" label={s.live ? 'Back to your workout' : 'Start'} spoken={s.live ? undefined : `Start ${x.name}`} onPress={() => start(x)} />} under={<><AddUp />
    {last ? <Part title="Your last one" trailing={<Link label="Open" testID="open-last" onPress={() => go('session', { id: last.id })} />}><Txt tone="soft">{`${last.name}, ${logDay(last.date)}`}</Txt>{last.moves.map((m, i) => <Did key={`${m.id}-${i}`} m={m} />)}</Part> : null}
    <Links><Link icon="person-standing" testID="to-week" label="See what each body part has had" onPress={() => go('week-body')} /><Link icon="bell" testID="to-reminders" label={k.snack ? 'Your reminder is on' : 'Remind me now and then'} onPress={() => go('reminders')} /><Link icon="house" testID="to-home" label="Put it on your home screen" onPress={() => go('home-screen')} /></Links></>}>
    <Top title="A few minutes" />
    <Marks label="Where you are">{here.map((w: Where) => <Mark key={w} role="radio" wide={here.length > 3} testID={`where-${w}`} pic={places[w].list[0]} tone={w === 'chair' ? 'leaf' : w === 'wall' ? 'aqua' : w === 'floor' ? 'sun' : 'sand'} title={places[w].label} chosen={w === where} onPress={() => choose({ where: w, turn: 0 })} />)}</Marks>
    <Words label="How long" testID="minutes" options={lengths} value={`${k.minutes}`} onChange={(n) => choose({ minutes: Number(n) as Minutes, turn: 0 })} />
    {hold ? <Aside title="Check with a doctor first">One of your health answers means it is safest to ask before you start, even for a few minutes.</Aside> : !x || !lead ? <Aside kind="calm" title="Nothing here fits today">{whyNone(s)}</Aside> : <>
      <Txt role="sectionTitle" accessibilityRole="header" testID="short-name">{`${NUMBER[k.minutes]} minutes ${places[where].at}`}</Txt>
      <Lane mine groups={x.moves.map((m) => m.sets.length)} done={0} rider={<Face me of={face.lane} />} label={plural(x.moves.reduce((n, m) => n + m.sets.length, 0), 'set')} />
      <View style={styles.hero}>{roomy ? null : <Arrive key={lead.id} fast style={styles.person}><Person id={lead.id} /></Arrive>}<View accessibilityLabel="Movements. Tap one to see it" style={styles.lines}>{x.moves.map((m, i) => <Tap key={m.key} testID={`line-${m.id}`} chosen={m === lead} label={`${nameOf(m.id)}, ${sayShort(m)}. Show it`} onPress={() => setShown(i)} style={styles.line}><View style={[styles.bar, m === lead && styles.barOn]} /><View style={styles.grow}><Txt role={m === lead ? 'bodyStrong' : 'body'}>{nameOf(m.id)}</Txt><Txt role="meta" tone="soft">{sayShort(m)}</Txt></View></Tap>)}
        {!s.live && choicesFor(s, where) > x.moves.length ? <Link icon="repeat" testID="another" label="Another one" onPress={() => choose({ turn: k.turn + 1 })} /> : null}</View></View></>}
  </Paper>;
}
/** What was really done, then what a pace you choose would come to in a year, counted in whole workouts. */
export function AddUp() {
  const { s, mine } = useForm(), [k, keep] = mine('snacks', first), styles = useStyles(), { roomy } = useLook(), all = shortOnes(s), week = thisWeek(all), year = ahead(k.pace, k.minutes), full = s.workouts[0]?.minutes ?? 30, same = Math.max(1, Math.round(year.year / full)), months = Math.round(same / 12);
  return <Part title="Small ones add up" testID="add-up">
    {all.length ? <View testID="so-far" style={[styles.pair, roomy && styles.tall]}>{([['This week', week], ['So far', all]] as const).map(([word, list]) => <View key={word} accessible accessibilityLabel={`${word}, ${plural(list.length, 'short session')}, ${plural(minutesOf(list), 'minute')}`} style={roomy ? undefined : styles.grow}><Txt tone="soft">{word}</Txt><Txt role="value" digits>{`${minutesOf(list)} min`}</Txt><Txt role="meta" tone="soft">{plural(list.length, 'short session')}</Txt></View>)}</View> : <Txt testID="so-far" tone="soft">Your first one will count here.</Txt>}
    <Txt testID="pace-words">{`If you did ${k.pace} a week, ${k.minutes} minutes each:`}</Txt>
    <Ruler testID="pace" label="Short sessions a week" value={`${k.pace}`} unit="a week" downOff={k.pace <= 1} upOff={k.pace >= 14} onStep={(by) => keep({ pace: Math.min(14, Math.max(1, k.pace + by)) })} onType={(w) => { const n = Math.round(Number(w.replace(/[^\d.]/g, ''))); if (!n || n > 14) return false; keep({ pace: n }); return true; }} />
    <Txt role="sectionTitle" digits>{`${sayTime(year.year)} in a year`}</Txt>
    <View style={styles.yearAll}>{tens(same).reduce<number[][]>((rows, n, i) => { if (i % 2) rows[rows.length - 1].push(n); else rows.push([n]); return rows; }, []).map((row, i, rows) => <View key={i} style={{ width: `${Math.round((row.reduce((a, b) => a + b, 0) / 20) * 100)}%` }}><Lane mine groups={row} done={row.reduce((a, b) => a + b, 0)} rider={i === rows.length - 1 ? <Face me of={face.lane} /> : undefined} label={plural(row.reduce((a, b) => a + b, 0), 'workout')} /></View>)}</View>
    <Txt tone="soft">{`That is like ${plural(same, 'full workout')} of ${full} minutes. Each mark is one${months > 1 ? `, about ${months} a month` : ''}.`}</Txt></Part>;
}

/* ---------------- the week by body part ---------------- */

const paces: readonly { id: Pace; label: string }[] = [{ id: 'light', label: 'Lighter' }, { id: 'steady', label: 'Steady' }, { id: 'more', label: 'More' }];
function why(s: Facts, p: BodyPart, fresh: boolean): string | null {
  const sore = soreFor(s, p.id), hard = nothingFor(s, p.id);
  return sore ? `Resting while your ${sore} is sore. Nothing is missing.` : p.state === 'out' ? 'You left this part out. It has no goal.' : p.state === 'none' ? (hard !== 'gear' ? `The movements for this part ask for ${limits[hard].said}, so it has no goal for you.` : 'The movements for this part need a weight, so it has no goal until you use one.') : fresh ? 'Worked since yesterday. It can rest until tomorrow, or do a little more if it feels fresh.' : null;
}
/** One mark for each set a part could use this week. Filled ones are logged, pale ones are still in the plan. */
const Sets = ({ p }: { p: BodyPart }) => { const styles = useStyles(), many = Math.max(p.goal, p.done, 1); return p.state === 'resting' || p.state === 'out' || p.state === 'none' ? null : <View aria-hidden style={styles.marks}>{Array.from({ length: many }, (_, i) => <View key={i} style={[styles.mark, i < p.done ? styles.markDone : i < p.done + p.planned ? styles.markPlan : null]} />)}</View>; };
export function WeekBody({ p: asked }: { p: Params }) {
  const { s, mine } = useForm(), { start } = useWorkout(), [k, keep] = mine('snacks', first), styles = useStyles(), { roomy, calm } = useLook(), parts = useMemo(() => weekParts(s), [s]), from = allParts.find((m) => m === asked.part) ?? null, [chosen, setChosen] = useState<Muscle | null>(from), [side, setSide] = useState<'front' | 'back'>(from ? sideOf(from) : 'front'), scroller = useRef<ScrollView>(null), picked = parts.find((x) => x.id === chosen), room = roomFor(s, parts)[0], rest = k.restOn === TODAY, pick = (m: Muscle) => { const next = m === chosen ? null : m; setChosen(next); if (next && roomy) scroller.current?.scrollTo({ y: 0, animated: !calm }); };
  const quick = (m: Muscle, id: string) => <Line key={id} last testID={`quick-${id}`} left={<Pic id={id} box={box.pic} plain />} title={nameOf(id)} sub={sayMove(quickMove(s, id), s.profile.units)} right={<Icon name="play" tone="action" />} spoken={`Start ${nameOf(id)}, ${sayMove(quickMove(s, id), s.profile.units)}`} onPress={() => start(quickSession(s, m, id))} />, move = room && !s.live ? quickFor(s, room.id)[0] : undefined;
  return <Paper testID="week-body" back scroller={scroller} footer={s.live ? <Button icon="play" label="Back to your workout" onPress={() => start()} /> : undefined} under={picked ? <OnePart key={picked.id} part={picked} onClose={() => setChosen(null)} quick={quick} /> : <>
    {s.profile.onHold ? <Aside title="On hold for now">Check with a doctor before you start. What you log later shows here.</Aside> : rest ? <Part title="Resting today"><Txt tone="soft">Your week keeps.</Txt></Part> : room && move ? <Part title={`Your ${lowName(room.id)} could use a little`}>{quick(room.id, move.id)}</Part> : s.live ? null : <Txt tone="soft">Nothing extra is needed now. Rest is part of it too.</Txt>}
    {s.live || s.profile.onHold ? null : <Links><Link testID="rest-today" icon={rest ? 'undo-2' : 'moon'} label={rest ? 'I can do a little after all' : 'Rest today'} onPress={() => keep({ restOn: rest ? null : TODAY })} /></Links>}
    <Part title="How much to aim for"><Words label="Goals" testID="aim" options={paces} value={k.aim} onChange={(aim) => keep({ aim, goals: {} }, aim === 'light' ? 'Lighter goals for every part.' : aim === 'more' ? 'Bigger goals for every part.' : 'Steady goals for every part.')} /><Txt tone="soft">A new week starts on Monday, and nothing is carried over.</Txt></Part></>}>
    <Top title="Your body this week" />
    <View style={styles.stage}><BodyLarge parts={parts} side={side} onSide={setSide} chosen={chosen} onPick={pick} /></View>
    <Words label="Which side" testID="side" options={[{ id: 'front', label: 'Front' }, { id: 'back', label: 'Back' }]} value={side} onChange={setSide} />
    {roomy ? <View>{sides[side].map((m) => parts.find((x) => x.id === m)!).map((x) => <Tap key={x.id} testID={`part-${x.id}`} chosen={chosen === x.id} label={sayPart(x)} onPress={() => pick(x.id)} style={styles.partLine}><View style={styles.partTop}><Txt role={chosen === x.id ? 'bodyStrong' : 'body'} style={styles.grow}>{partName(x.id)}</Txt><Txt role="meta" tone="soft" digits>{x.state === 'open' ? sayCount(x) : sayState(x) || 'No goal'}</Txt></View><Sets p={x} /></Tap>)}</View> : null}
    <View style={styles.key}><View style={[styles.keyMark, styles.markDone]} /><Txt role="meta" tone="soft">Logged</Txt><View style={[styles.keyMark, styles.markPlan]} /><Txt role="meta" tone="soft">Still in your plan</Txt></View>
  </Paper>;
}
function OnePart({ part: one, onClose, quick }: { part: BodyPart; onClose: () => void; quick: (m: Muscle, id: string) => React.ReactNode }) {
  const { s, mine } = useForm(), [k, keep] = mine('snacks', first), name = partName(one.id), log = logFor(s, one.id), note = why(s, one, one.fresh), choice = (one.state === 'open' || one.state === 'reached') && !s.live && !s.profile.onHold ? quickFor(s, one.id) : [], goal = goalOf(s, one.id), aim = (to: number) => keep({ goals: { ...k.goals, [one.id]: Math.min(MOST, Math.max(1, to)) } }), left = k.leave.includes(one.id);
  return <View testID="part-panel" style={{ gap: space.s24 }}><Part title={name} trailing={<Link label="Whole week" testID="part-close" onPress={onClose} />}><Txt testID="part-count" digits>{[`${sayCount(one)} this week`, one.reps ? `${one.reps} reps` : ''].filter(Boolean).join(', ')}</Txt>{note ? <Txt tone="soft">{note}</Txt> : null}</Part>
    {choice.length ? <Part title="Two sets, right now"><View>{choice.map((m) => quick(one.id, m.id))}</View></Part> : null}
    <Part title="What counted">{log.length ? log.map((x, i) => <View key={`${x.session}-${x.id}-${i}`}><Txt role="meta" tone="soft">{`${x.date === TODAY ? 'Today' : shortDate(x.date)}, ${x.name}`}</Txt><Did m={x} pic={false} /></View>) : <Txt tone="soft">Nothing yet this week.</Txt>}</Part>
    {left ? <Links><Link testID="bring-back" label={`Bring ${lowName(one.id)} back`} onPress={() => keep({ leave: k.leave.filter((m) => m !== one.id) }, `${name} is back in your week.`)} /></Links> : <Part title="Aim for"><Ruler testID="goal" label={`Sets a week for ${lowName(one.id)}`} value={`${goal}`} unit="sets a week" downOff={goal <= 1} upOff={goal >= MOST} onStep={(by) => aim(goal + by)} onType={(w) => { const n = Math.round(Number(w)); if (!n || n > MOST) return false; aim(n); return true; }} /><Links><Link testID="leave-out" label="Leave this one out" onPress={() => keep({ leave: [...k.leave, one.id] }, `${name} is left out. Nothing will ask for it.`)} /></Links></Part>}</View>;
}
const useStyles = makeStyles(({ c, short, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, pair: { flexDirection: 'row', gap: space.s16 }, tall: { flexDirection: 'column' }, hero: { minHeight: roomy ? 0 : short ? box.shortLow : box.shortTall, flexDirection: 'row', alignItems: 'center' }, person: { position: 'absolute', right: -size.gutter, top: 0, bottom: 0, width: part.person }, lines: { width: roomy ? part.whole : part.lines, gap: space.s4, alignItems: 'flex-start' as const },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: box.day }, bar: { width: box.inner, alignSelf: 'stretch', marginVertical: space.s8, borderRadius: box.inner, backgroundColor: c.line }, barOn: { backgroundColor: c.action }, yearAll: { gap: space.s4 },
  stage: { marginHorizontal: -size.gutter }, partLine: { paddingVertical: space.s8, gap: space.s8, minHeight: size.target, justifyContent: 'center' }, partTop: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, marks: { flexDirection: 'row', gap: lane.set }, mark: { flex: 1, height: lane.mark, borderRadius: lane.mark, backgroundColor: c.line }, markDone: { backgroundColor: c.action }, markPlan: { backgroundColor: chart.rail },
  key: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, keyMark: { width: space.s24, height: lane.mark, borderRadius: lane.mark },
}));
