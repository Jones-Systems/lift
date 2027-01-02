// Short sessions: where you are in words, how long as marks, the sets in rows, and every minute this week as a mark that adds up.
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { BodyPair } from '../../whole/areas/snacks/Figure';
import { first, type Minutes } from '../../whole/areas/snacks/keep';
import { ahead, choicesFor, minutesOf, places, shortFor, shortOnes, sayTime, thisWeek, wheres, whyNone } from '../../whole/areas/snacks/sessions';
import { goalOf, logFor, lowName, MOST, nothingFor, partName, quickFor, quickMove, quickSession, roomFor, sayCount, sayPart, sayState, soreFor, weekParts, type Part as BodyPart } from '../../whole/areas/snacks/week';
import { limits } from '../../whole/core/care';
import { sayDay } from '../../whole/core/dates';
import { cuesFor, nameOf, plural } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import type { Muscle } from '../../movements/contract';
import { chart } from '../shared/tokens';
import { CueLine } from './Cues';
import { useOpen } from './glance';
import { Aside, Counts, Main, OnOff, Opens, Title } from './more';
import { Act, Band, each, Flat, Link, Mark, Num, Part, Sets, Words } from './parts';
import { gutter, sizes } from './tokens';

export function Short() {
  const { s, mine } = useForm(), { start } = useWorkout(), open = useOpen(), styles = useStyles(), { narrow } = useLook(), [k, keep] = mine('snacks', first), here = wheres(s), where = here.includes(k.where) ? k.where : here[0], one = useMemo(() => shortFor(s, { where, minutes: k.minutes, turn: k.turn }), [s, where, k.minutes, k.turn]), [row, setRow] = useState<string | null>(null), hold = s.profile.onHold;
  const all = shortOnes(s), week = [...thisWeek(all)].reverse(), sum = minutesOf(week), last = all[0], year = ahead(k.pace, k.minutes).year, full = s.workouts[0]?.minutes ?? 30, room = roomFor(s).slice(0, 3).map((p) => lowName(p.id)), pick = (patch: Partial<typeof k>) => { setRow(null); keep(patch); };
  return <Flat testID="snacks"><Main>
    <Title>Short sessions</Title>
    {hold ? <Aside>One of your health answers means it is safest to ask a doctor before you start, even for a few minutes.</Aside> : <>
      <Words label="Where you are" testID="where" options={here.map((id) => ({ id, label: places[id].label }))} value={where} onChange={(id) => pick({ where: id, turn: 0 })} />
      <View style={styles.time}><Counts testID="minutes" label="How many minutes" compact value={`${k.minutes}` as '2' | '3' | '5'} onChange={(n) => { if (n) pick({ minutes: Number(n) as Minutes, turn: 0 }); }} options={([2, 3, 5] as const).map((n) => ({ id: `${n}` as const, label: 'min', n }))} />{one && choicesFor(s, where) > one.moves.length && !s.live ? <Act testID="another" icon="repeat" label={narrow ? 'Another' : 'Another one'} spoken="Show me another one" onPress={() => pick({ turn: k.turn + 1 })} /> : null}</View>
      {one ? <><View>{one.moves.map((m) => <Opens key={m.key} testID={`line-${m.id}`} big title={nameOf(m.id)} sub={each(m.id) || undefined} left={<Pic id={m.id} box={narrow ? sizes.picSmall : sizes.pic} plain />} beside={narrow ? undefined : <Sets id={m.id} sets={m.sets} kinds="plan" />} open={row === m.key} onPress={() => setRow(row === m.key ? null : m.key)}><>{narrow ? <Sets id={m.id} sets={m.sets} kinds="plan" /> : null}{cuesFor(s, m.id).filter((x) => !x.hidden).map((x) => <CueLine key={x.text} plain text={x.text} />)}<Link label={`Everything about ${nameOf(m.id).toLowerCase()}`} onPress={() => open('movement', { id: m.id })} /></></Opens>)}</View>
        <Button testID="short-start" icon="play" label={s.live ? 'Back to your workout' : `Start, ${k.minutes} minutes`} onPress={() => start(one)} /></> : <Aside tone="plain" icon="info">{whyNone(s)}</Aside>}</>}
  </Main>
  <Band>
    <Part testID="so-far" title="They add up">
      {week.length ? <View accessible accessibilityLabel={`This week, ${plural(week.length, 'short session')}, ${sum} minutes`} style={styles.marks}>{week.map((x, i) => <Mark key={x.id} n={x.minutes} kind="done" label="" after={i * 90 + 1} />)}<Txt role="button" digits>{`${sum} minutes this week`}</Txt></View> : <Txt tone="soft">{all.length ? `None yet this week. ${minutesOf(all)} minutes in all so far.` : 'Your first one shows here as a mark.'}</Txt>}
      <View style={styles.pace}><View style={styles.paceNum}><Num testID="pace" label="short sessions a week" value={`${k.pace}`} unit="a week" onStep={(by) => keep({ pace: Math.max(1, Math.min(14, k.pace + by)) })} /></View></View>
      <Txt testID="pace-words" digits>{`${k.pace} a week, ${k.minutes} minutes each, comes to ${sayTime(year)} in a year. That is like ${plural(Math.round(year / full), 'full workout')}.`}</Txt>
    </Part>
    {hold ? null : <Opens testID="to-week" title="Your body this week" sub={room.length ? `Room for more: ${room.join(', ')}` : 'See what each part has had'} onPress={() => open('week-body')} />}
    {last ? <Part title="Your last one" end={<Txt role="meta" tone="soft" digits>{`${sayDay(last.date)}, ${last.minutes} min`}</Txt>}>{last.moves.map((m, i) => <View key={`${m.id}-${i}`} style={styles.logged}><Txt role="bodyStrong">{nameOf(m.id)}</Txt><Sets id={m.id} sets={m.sets} kinds="done" box="small" /></View>)}</Part> : null}
    <Opens testID="to-reminders" title="Remind me" sub={k.snack ? 'On' : 'Off'} onPress={() => open('reminders')} /><Opens testID="to-home" title="On your home screen" onPress={() => open('home-screen')} />
  </Band></Flat>;
}

/* ---------------- the week by body part ---------------- */

export function WeekBody({ p }: { p: Params }) {
  const { s, mine } = useForm(), styles = useStyles(), [k, keep] = mine('snacks', first), parts = useMemo(() => weekParts(s), [s]), [row, setRow] = useState<Muscle | null>((p.part as Muscle) ?? null), list = [...parts].sort((a, b) => rank(a) - rank(b) || b.done / b.goal - a.done / a.goal), resting = k.restOn !== null;
  useEffect(() => { if (p.part) setRow(p.part as Muscle); }, [p.part]);
  return <Flat testID="week-body"><Main><Title sub="Each mark is a set that worked that part. Pale marks are still to come in your plan.">Your body this week</Title>
    {s.profile.onHold ? <Aside>Your workouts are on hold, so there is nothing to pick up. What you log later shows here.</Aside> : resting ? <Aside tone="plain" icon="moon">You are resting today. Your week keeps.</Aside> : null}
    <View style={styles.figure}><BodyPair parts={parts} chosen={row} onPick={(m) => setRow(m === row ? null : m)} /></View>
    <Words label="How much each week" testID="aim" options={[{ id: 'light', label: 'Light' }, { id: 'steady', label: 'Steady' }, { id: 'more', label: 'More' }]} value={k.aim} onChange={(aim) => keep({ aim, goals: {} })} />
    <View>{list.map((x) => <OnePart key={x.id} p={x} open={row === x.id} land={p.part === x.id} onOpen={() => setRow(row === x.id ? null : x.id)} />)}</View>
    <Txt role="meta" tone="soft">These goals are a place to start. A trainer has not checked them.</Txt>
  </Main></Flat>;
}
const rank = (p: BodyPart) => ({ open: 0, reached: 1, resting: 2, out: 3, none: 4 })[p.state];
function OnePart({ p, open, onOpen, land }: { p: BodyPart; open: boolean; onOpen: () => void; land: boolean }) {
  const { s, mine } = useForm(), { start } = useWorkout(), styles = useStyles(), { narrow } = useLook(), [k, keep] = mine('snacks', first), log = open ? logFor(s, p.id) : [], ready = open && !s.live && (p.state === 'open' || p.state === 'reached') ? quickFor(s, p.id).slice(0, 2) : [], sore = soreFor(s, p.id), hard = p.state === 'none' ? nothingFor(s, p.id) : null, goal = goalOf(s, p.id), show = Math.max(p.goal, Math.min(p.done, 10)), out = p.state === 'out';
  const dots = <View accessible accessibilityLabel={sayPart(p)} style={styles.dots}>{p.state === 'none' || out ? null : Array.from({ length: show }, (_, i) => <View key={i} style={[styles.dot, i < p.done ? styles.dotOn : i < p.done + p.planned ? styles.dotPlan : styles.dotOff]} />)}</View>;
  return <Opens testID={`part-${p.id}`} land={land} title={partName(p.id)} sub={sayState(p) || (p.state === 'none' ? 'Nothing for it right now' : sayCount(p))} label={sayPart(p)} end={narrow ? undefined : dots} open={open} onPress={onOpen}>
    {narrow ? dots : null}
    {sore ? <Txt tone="care">{`Resting while your ${sore} is sore. Nothing is missing.`}</Txt> : null}{hard ? <Txt tone="soft">{hard === 'gear' ? 'The movements for this part need a weight, so it has no goal until you use one.' : `The movements for this part ask for ${limits[hard].said}, so it has no goal for you.`}</Txt> : null}{p.fresh && p.state === 'open' ? <Txt tone="soft">Worked since yesterday. It can rest until tomorrow.</Txt> : null}
    {ready.map((m) => { const move = quickMove(s, m.id); return <View key={m.id} style={styles.ready}><Pic id={m.id} box={sizes.picSmall} plain /><View style={styles.grow}><Txt role="bodyStrong">{m.name}</Txt><Sets id={m.id} sets={move.sets} kinds="plan" box="small" /></View><Button small testID={`quick-${m.id}`} label="Start" spoken={`Start ${m.name}`} onPress={() => start(quickSession(s, p.id, m.id))} /></View>; })}
    {log.map((x, i) => <View key={`${x.session}-${x.id}-${i}`} style={styles.logged}><Txt role="meta" tone="soft" digits>{`${sayDay(x.date)}, ${nameOf(x.id)}`}</Txt><Sets id={x.id} sets={x.sets} kinds="done" box="small" /></View>)}
    {p.state === 'none' || sore ? null : <>{out ? null : <View style={styles.pace}><View style={styles.paceNum}><Num testID={`goal-${p.id}`} label={`sets a week for ${lowName(p.id)}`} value={`${goal}`} unit="sets a week" onStep={(by) => keep({ goals: { ...k.goals, [p.id]: Math.max(1, Math.min(MOST, goal + by)) } })} /></View></View>}<OnOff testID={`leave-${p.id}`} title="Count this part" sub={out ? 'Left out. It has no goal.' : undefined} on={!out} onChange={(on) => keep({ leave: on ? k.leave.filter((x) => x !== p.id) : [...k.leave, p.id] })} /></>}
  </Opens>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0, gap: space.s4 }, time: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: space.s12 }, marks: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s8 }, pace: { flexDirection: 'row' }, paceNum: { ...sizes.pace, flexDirection: 'row' }, logged: { gap: space.s4, paddingVertical: space.s4 }, figure: { marginHorizontal: -gutter },
  dots: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: sizes.markGap, ...sizes.dotsWide }, dot: { ...sizes.setDot }, dotOn: { backgroundColor: chart.bar }, dotPlan: { backgroundColor: chart.bar, ...sizes.faint }, dotOff: { backgroundColor: c.quietDown }, ready: { flexDirection: 'row', alignItems: 'center', gap: space.s12 },
}));
