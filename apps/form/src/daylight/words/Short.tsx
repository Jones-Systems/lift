// A few minutes: how long and where is the sentence, Start is right there, and one slide shows what small ones come to. Also the week by body part, and reminders.
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import type { Muscle } from '../../movements/contract';
import { BodyLarge } from '../../whole/areas/snacks/Figure';
import { first, type Minutes, type Where } from '../../whole/areas/snacks/keep';
import { comingUp, dayOf, nextDays, sayClock } from '../../whole/areas/snacks/pings';
import { ahead, choicesFor, minutesOf, places, sayShort, sayTime, shortFor, shortOnes, thisWeek, wheres, whyNone } from '../../whole/areas/snacks/sessions';
import { allParts, goalOf, logFor, lowName, MOST, quickFor, quickMove, quickSession, roomFor, sayCount, sideOf, soreFor, weekParts } from '../../whole/areas/snacks/week';
import { longDay, sayDay, shortDay, TODAY } from '../../whole/core/dates';
import { nameOf, plural, sayMove } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Icon, SetLines, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Person } from '../../whole/person';
import { chart, wash } from '../shared/tokens';
import { Bank, Slider } from './controls';
import { Line, Page, Part } from './page';
import { capital, numberWord, sayList, Sentence, type Bit } from './say';
import { Tell } from './Tell';
import { k } from './tokens';

const LONG: Record<Minutes, string> = { 2: 'two minutes', 3: 'three minutes', 5: 'five minutes' };
export function Snacks() {
  const { s, go, mine } = useForm(), { start } = useWorkout(), [kept, keep] = mine('snacks', first), styles = useStyles(), { roomy, short: small } = useLook(), here = wheres(s), where = here.includes(kept.where) ? kept.where : here[0], short = useMemo(() => shortFor(s, { where, minutes: kept.minutes, turn: kept.turn }), [s, where, kept.minutes, kept.turn]), [at, setAt] = useState(0), lead = short?.moves[Math.min(at, short.moves.length - 1)], all = shortOnes(s), week = thisWeek(all), hold = s.profile.onHold;
  const pick = (x: Partial<typeof kept>) => { setAt(0); keep(x); }, sum = ahead(kept.pace, kept.minutes), full = s.workouts[0]?.minutes ?? 30, hours = Math.max(1, Math.round(sum.year / 30)), month = Math.round(sum.month / 30), half = Math.round(sum.half / 30);
  return <Page testID="snacks" title="A few minutes" action={s.live ? undefined : !hold && short ? <Button icon="play" testID="short-start" label="Start" spoken={`Start ${short.name}`} onPress={() => start(short)} /> : undefined}>
    <Tell testID="short-sentence" say="I have {long} {where}." fills={{ long: { text: LONG[kept.minutes], panel: (close) => <Bank one label="How long" testID="minutes" list={([2, 3, 5] as const).map((n) => ({ id: `${n}`, text: LONG[n], on: n === kept.minutes }))} onPick={(n) => { pick({ minutes: Number(n) as Minutes, turn: 0 }); close(); }} /> }, where: { text: places[where].at, panel: (close) => <Bank one label="Where" testID="where" list={here.map((w) => ({ id: w, text: places[w].at, on: w === where }))} onPick={(w) => { pick({ where: w as Where, turn: 0 }); close(); }} /> } }} />
    {hold ? <Txt tone="care">My workouts are waiting until someone has seen me, and so are these.</Txt> : !short || !lead ? <Txt role="sectionTitle">{whyNone(s)}</Txt> : <>
      {roomy ? null : <View key={lead.id} style={[styles.stage, small && styles.stageShort]}><Person id={lead.id} /></View>}
      <View accessibilityLabel="Movements. Tap one to see it">{short.moves.map((m, i) => <Line key={m.key} first={!i} testID={`line-${m.id}`} left={<View style={[styles.tab, m === lead && styles.tabOn]} />} title={nameOf(m.id)} sub={sayShort(m)} right={null} onPress={() => setAt(i)} />)}</View>
      {choicesFor(s, where) > short.moves.length ? <Sentence role="sectionTitle" bits={['Not these? Show me', { id: 'another', text: 'others', onPress: () => pick({ turn: kept.turn + 1 }) }, '.']} /> : null}</>}
    <Part testID="add-up"><Sentence role="sectionTitle" bits={[week.length ? `This week I did ${plural(week.length, 'short one')}, ${minutesOf(week)} minutes in all.` : all.length ? `So far I did ${plural(all.length, 'short one')}, ${minutesOf(all)} minutes in all.` : 'My first one counts here.']} />
      <Sentence role="sectionTitle" bits={[`${capital(numberWord(kept.pace))} a week adds up to ${sayTime(sum.year).replace('min', 'minutes').replace('½', ' and a half')} in a year, like ${plural(Math.round(sum.year / full), 'full workout')}.`]} />
      <Slider label="Short sessions a week" testID="pace" value={kept.pace} min={1} max={14} step={1} say={(n) => `${n} a week`} onChange={(pace) => keep({ pace })} ends={['one a week', 'two a day']} />
      <View accessible accessibilityLabel={`${plural(hours, 'half hour')} in a year. ${plural(month, 'half hour')} in a month`} style={styles.dots}>{Array.from({ length: hours }, (_, i) => <View key={i} style={[styles.dot, i < month ? styles.month : i < half ? styles.half : null]} />)}</View>
      <Txt tone="soft">Each dot is half an hour. Darkest is a month, then six months, then a year.</Txt></Part>
    <Part><Sentence role="sectionTitle" bits={[{ id: 'week-body', text: 'My body this week', onPress: () => go('week-body') }, `has room for ${sayList(roomFor(s).slice(0, 2).map((x) => lowName(x.id))) || 'rest'}.`]} /><Sentence role="sectionTitle" bits={['Form', { id: 'reminders', text: kept.snack ? `offers me one at ${sayClock(kept.snackAt)}` : 'never brings these up', onPress: () => go('reminders') }, '.']} /></Part>
  </Page>;
}

/* ---------------- the week, by part of the body ---------------- */

export function WeekBody({ p }: { p: Params }) {
  const { s, mine } = useForm(), { start } = useWorkout(), styles = useStyles(), [kept, keep] = mine('snacks', first), parts = useMemo(() => weekParts(s), [s]), from = allParts.find((m) => m === p.part) ?? null, [on, setOn] = useState<Muscle | null>(from), [side, setSide] = useState<'front' | 'back'>(from ? sideOf(from) : 'front'), part = parts.find((x) => x.id === on), room = roomFor(s, parts), most = [...parts].filter((x) => x.done).sort((a, b) => b.done - a.done).slice(0, 2), choose = (m: Muscle): Bit => ({ id: `part-${m}`, text: `my ${lowName(m)}`, hint: 'Shows it', on: m === on, onPress: () => { setOn(m); setSide(sideOf(m)); } });
  const quick = part && !s.live && !s.profile.onHold && (part.state === 'open' || part.state === 'reached') ? quickFor(s, part.id) : [], log = part ? logFor(s, part.id) : [], two = (list: Bit[]): Bit[] => (list.length > 1 ? [list[0], 'and', list[1]] : list), goal = part ? goalOf(s, part.id) : 0;
  return <Page testID="week-body" title="My body this week">
    <Sentence bits={part ? [choose(part.id), `did ${sayCount(part)}.`] : [...(most.length ? ['I worked', ...two(most.map((x) => choose(x.id))), 'most.'] : ['Nothing is logged yet this week.']), ...(room.length ? ['There is room for', ...two(room.slice(0, 2).map((x) => choose(x.id))), '.'] : [])]} />
    <BodyLarge parts={parts} side={side} onSide={setSide} chosen={on} onPick={(m) => setOn(m === on ? null : m)} />
    <Sentence role="sectionTitle" bits={['I see my', { id: 'side', text: side, hint: 'Turns the body', onPress: () => setSide(side === 'front' ? 'back' : 'front') }, '. Darker is done, lighter is still in my plan.']} />
    {part ? <>{soreFor(s, part.id) ? <Txt tone="care">{`It rests while your ${soreFor(s, part.id)} is sore.`}</Txt> : part.planned ? <Txt>{`${plural(part.planned, 'more set')} ${part.planned === 1 ? 'is' : 'are'} in your plan this week.`}</Txt> : null}
      {quick.length ? <Part><Sentence role="sectionTitle" bits={['Two sets, right now']} /><View>{quick.map((m, i) => <Line key={m.id} first={!i} testID={`quick-${m.id}`} pic={m.id} title={m.name} sub={sayMove(quickMove(s, m.id), s.profile.units)} label={`Start ${m.name}`} right={<Icon name="play" tone="action" />} onPress={() => start(quickSession(s, part.id, m.id))} />)}</View></Part> : null}
      <Part><Tell role="sectionTitle" say={kept.leave.includes(part.id) ? 'I {leave} this part.' : 'I aim for {goal} a week, or {leave}.'} fills={{ goal: { text: plural(goal, 'set'), panel: () => <Slider label="Sets a week" testID="goal" value={goal} min={1} max={MOST} step={1} say={(n) => `${n} sets`} onChange={(n) => keep({ goals: { ...kept.goals, [part.id]: n } })} /> }, leave: { text: kept.leave.includes(part.id) ? 'leave out' : 'leave it out', onPress: () => keep({ leave: kept.leave.includes(part.id) ? kept.leave.filter((m) => m !== part.id) : [...kept.leave, part.id] }) } }} /></Part>
      {log.length ? <Part><Sentence role="sectionTitle" bits={['What counted']} />{log.map((x, i) => <View key={`${x.session}-${i}`}><Line first={!i} pic={x.id} title={nameOf(x.id)} sub={`${sayDay(x.date)}, ${x.name}`} /><SetLines id={x.id} sets={x.sets} /></View>)}</Part> : null}</>
      : <Txt tone="soft">A new week starts on Monday, and nothing is carried over.</Txt>}
    {part ? <View style={styles.start}><Button small kind="quiet" testID="part-close" label="Back to the whole week" onPress={() => setOn(null)} /></View> : null}
  </Page>;
}

/* ---------------- reminders ---------------- */

export function Reminders() {
  const { s, mine, say } = useForm(), [kept, keep] = mine('snacks', first), styles = useStyles(), { roomy } = useLook(), list = comingUp(s, kept), on = kept.workout || kept.snack;
  const one = (what: 'workout' | 'snack', yes: string, no: string) => { const isOn = kept[what], at = what === 'workout' ? 'workoutAt' : 'snackAt'; return { text: isOn ? `${yes} at ${sayClock(kept[at])}` : no, panel: () => <><Bank small one label="On or off" testID={`remind-${what}`} list={[{ id: 'off', text: no, on: !isOn }, { id: 'on', text: yes, on: isOn }]} onPick={(x) => keep({ [what]: x === 'on' })} />{isOn ? <View style={styles.time}><Txt role="stat" digits>{sayClock(kept[at])}</Txt><Slider big={false} label="What time" testID={`${what}-time`} value={kept[at]} min={300} max={1380} step={15} say={sayClock} onChange={(x) => keep({ [at]: x })} ends={['5 AM', '11 PM']} /></View> : null}</> }; };
  return <Page testID="reminders" title="Reminders">
    <Tell testID="reminders-sentence" say="On workout days, Form {workout}." fills={{ workout: one('workout', 'reminds me', 'says nothing') }} /><Tell say="On other days, it {snack}." fills={{ snack: one('snack', 'offers me a few minutes', 'says nothing') }} />
    {kept.blocked && on ? <><Txt tone="care">Your phone holds reminders from Form back, so nothing will arrive.</Txt><Button small kind="quiet" testID="unblock" label="Open phone settings" onPress={() => { keep({ blocked: false }); say('Allowed in phone settings (sample).'); }} /></> : null}
    {on ? <Part><Tell role="sectionTitle" say="That is {most} a week, at most." fills={{ most: { text: kept.most === 1 ? 'once' : `${numberWord(kept.most)} times`, panel: () => <Slider label="Reminders a week, at most" testID="most" value={kept.most} min={1} max={7} step={1} say={(n) => `${n} a week`} onChange={(most) => keep({ most })} ends={['once', 'every day']} /> } }} />
      <View style={roomy ? styles.weekTall : styles.week}>{nextDays.map((date) => { const d = dayOf(date), ping = list.find((x) => x.date === date), quiet = kept.quiet.includes(d), what = quiet ? 'Quiet' : ping ? sayClock(ping.at) : 'Nothing'; return <Tap key={date} role="checkbox" chosen={quiet} testID={`quiet-${d}`} label={`${date === TODAY ? 'Today' : longDay(date)}. ${what}`} hint={quiet ? 'Lets reminders in again' : 'Keeps this day quiet'} onPress={() => keep({ quiet: quiet ? kept.quiet.filter((x) => x !== d) : [...kept.quiet, d] })} style={roomy ? styles.dayWide : styles.day}><Txt role={roomy ? 'bodyStrong' : 'caption'} tone={date === TODAY ? 'ink' : 'soft'}>{roomy ? longDay(date) : shortDay(date)}</Txt>{roomy ? <Txt role="meta">{what}</Txt> : <View style={[styles.mark, ping && !quiet && styles.markOn, quiet && styles.markQuiet]}><Icon name={quiet ? 'moon' : ping ? 'bell' : 'minus'} tone={ping && !quiet ? 'onAction' : 'soft'} box={size.iconSmall} /></View>}</Tap>; })}</View>
      <Txt tone="soft">Tap a day to keep it quiet, every week. If three go by without an answer, they stop.</Txt></Part> : <Txt>Everything is off. Turn on only what would help.</Txt>}
    {s.profile.onHold ? <Txt tone="care">Your workouts are on hold, so nothing is sent for now.</Txt> : null}
  </Page>;
}
const useStyles = makeStyles(({ c }) => ({
  stage: { height: k.personShort + space.s24, backgroundColor: wash.aqua, borderRadius: k.cornerRadius, overflow: 'hidden' }, stageShort: { height: k.picBig }, tab: { width: k.step.height, height: k.mini, borderRadius: k.step.borderRadius }, tabOn: { backgroundColor: c.action }, start: { flexDirection: 'row' },
  dots: { flexDirection: 'row', flexWrap: 'wrap', gap: k.stepGap }, dot: { width: k.cap, height: k.cap, borderRadius: k.cap / 2, backgroundColor: chart.rail }, month: { backgroundColor: c.action }, half: { backgroundColor: chart.bar },
  time: { gap: space.s8 }, week: { flexDirection: 'row', justifyContent: 'space-between' }, weekTall: { gap: space.s4 }, day: { flex: 1, alignItems: 'center', gap: space.s4, minHeight: size.target, paddingVertical: space.s4 }, dayWide: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: size.target },
  mark: { ...k.week, alignItems: 'center', justifyContent: 'center' }, markOn: { backgroundColor: c.action }, markQuiet: { backgroundColor: c.quiet },
}));
