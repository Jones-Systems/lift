// Short sessions: a few minutes for one of the things someone wants to do. Then what those minutes have come to, and the week by body part.
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import type { Muscle } from '../../movements/contract';
import { BodyLarge } from '../../whole/areas/snacks/Figure';
import { first, keepOf, type Minutes, type Pace, type Where } from '../../whole/areas/snacks/keep';
import { ahead, minutesOf, NUMBER, places, sayShort, sayTime, shortFor as placeFor, shortOnes, thisWeek, wheres, type Short as Ready } from '../../whole/areas/snacks/sessions';
import { allParts, gentle, goalOf, logFor, lowName, MOST, nothingFor, partName, quickFor, quickSession, roomFor, sayCount, sayState, sideOf, soreFor, weekParts, type Part } from '../../whole/areas/snacks/week';
import { limits, soreNames } from '../../whole/core/care';
import { TODAY, sayDay } from '../../whole/core/dates';
import { nameOf, plannedFrom, plural } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Facts, Params } from '../../whole/core/types';
import { Button, Icon, Slide, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Person } from '../../whole/person';
import { Line, MoveLine, Pill, Pills, Sets } from './parts';
import { Band, OneOf, Pile } from './Pile';
import { at } from './tokens';
import { adds, keep as keepReasons, mainFor, reasonsOf, type Reason } from './why';
import { onDay } from './times';

/** The movements of a place that serve this reason come first; the rest of the session is what that place has. Null when nothing here serves it. */
export function shortAt(f: Facts, r: Reason | null, where: Where, minutes: Minutes, turn: number): Ready | null {
  const base = placeFor(f, { where, minutes, turn }); if (!r || !base) return r ? null : base;
  const fit = places[where].list.filter((id) => gentle(f, id) && adds(r, id)), at0 = fit.length ? turn % fit.length : 0, mine = [...fit.slice(at0), ...fit.slice(0, at0)]; if (!mine.length) return null;
  const many = Math.min(3, minutes, mine.length), ids = mine.slice(0, many);
  return { ...base, name: `${NUMBER[minutes]} minutes for ${r.about}`, moves: ids.map((id, i) => { const m = plannedFrom(id), n = Math.floor(minutes / ids.length) + (i < minutes % ids.length ? 1 : 0); return { ...m, key: `short-${id}`, sets: Array.from({ length: n }, () => ({ ...m.sets[0] })) }; }) };
}
export function Snacks() {
  const { s, go, mine, set } = useForm(), { start } = useWorkout(), [k, keep] = mine('snacks', first), styles = useStyles(), { roomy, narrow } = useLook(), here = wheres(s), where = here.includes(k.where) ? k.where : here[0], reasons = reasonsOf(s), [want, setWant] = useState<string | null>(null), hold = s.profile.onHold;
  const fit = reasons.filter((r) => shortAt(s, r, where, k.minutes, 0)), r = fit.find((x) => x.id === want) ?? (want === 'any' ? null : fit[0]) ?? null, short = useMemo(() => shortAt(s, r, where, k.minutes, k.turn), [s, r, where, k.minutes, k.turn]), more = r ? places[where].list.filter((id) => gentle(s, id) && adds(r, id)).length : 2, lead = short?.moves[0], all = shortOnes(s), sore = soreNames(s);
  const begin = () => { if (!short) return; set((f) => keepReasons(f, { only: r?.id ?? null })); start(short); };
  return <Pile testID="snacks" title="A few minutes" intro="Small ones count. Each goes into your log like any workout.">
    {hold ? <Band tone="care" title="Check with a doctor first" sub="One of your health answers means it is safest to ask before you start, even for a few minutes." /> : <Band tone={r?.tone ?? 'aqua'} testID="short">
      <View style={styles.gaps}><OneOf testID="minutes" label="How long" options={([2, 3, 5] as const).map((n) => ({ id: `${n}`, label: `${n} min` }))} value={`${k.minutes}`} onChange={(n) => keep({ minutes: Number(n) as Minutes, turn: 0 })} /><OneOf testID="where" label="Where you are" options={here.map((w) => ({ id: w, label: places[w].label }))} value={where} onChange={(w) => keep({ where: w, turn: 0 })} /></View>
      {short && lead ? <><View style={styles.head}><View style={styles.grow}><Txt role={narrow ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header" testID="short-name">{short.name}</Txt></View>{roomy ? null : <View style={narrow ? at.bandSmall : at.shortPerson}><Person id={lead.id} /></View>}</View>
        <Button testID="short-start" icon="play" label={s.live ? 'Back to your workout' : `Start ${k.minutes} minutes`} spoken={s.live ? undefined : `Start ${short.name}`} onPress={s.live ? () => start() : begin} />
        <View>{short.moves.map((m, i) => <Line key={m.key} testID={`line-${m.id}`} title={nameOf(m.id)} sub={[sayShort(m), r ? adds(r, m.id) : ''].filter(Boolean).join('. ')} last={i === short.moves.length - 1} />)}</View>
        <Pills>{s.live || more <= short.moves.length ? null : <Pill ground testID="another" label="Something else" onPress={() => keep({ turn: k.turn + 1 })} />}{fit.filter((x) => x.id !== r?.id).map((x) => <Pill key={x.id} ground testID={`short-for-${x.id}`} label={`For ${x.about}`} onPress={() => { setWant(x.id); keep({ turn: 0 }); }} />)}{r ? <Pill ground testID="short-for-any" label="For all of me" onPress={() => { setWant('any'); keep({ turn: 0 }); }} /> : null}</Pills></>
        : <Txt>{sore.length ? `Everything here uses your ${sore.join(' or ')}. Let it rest, or try another place.` : 'Nothing here fits. Try another place.'}</Txt>}</Band>}
    <Sums />
    {all[0] ? <Band tone="leaf" title={`Last one, ${onDay(all[0].date)}`} sub={all[0].name}>{all[0].moves.map((m, i) => <View key={`${m.id}-${i}`}><Txt role="bodyStrong">{nameOf(m.id)}</Txt><Sets id={m.id} sets={m.sets} /></View>)}<Pills><Pill ground testID="short-open" label="Open it" onPress={() => go('session', { id: all[0].id })} /></Pills></Band> : null}
    <Band><View><Line testID="to-week" title="Your week by body part" sub={roomFor(s).length ? `Room for more: ${roomFor(s).slice(0, 3).map((p) => lowName(p.id)).join(', ')}` : 'What each part has had'} onPress={() => go('week-body')} /><Line testID="to-reminders" title="Remind me" sub={k.snack ? 'On' : 'Off'} last onPress={() => go('reminders')} /></View></Band>
  </Pile>;
}
/** What was really done, as one mark for each minute, then what a pace someone picks would come to. */
function Sums() {
  const { s, mine } = useForm(), [k, keep] = mine('snacks', first), styles = useStyles(), all = shortOnes(s), week = thisWeek(all), sum = ahead(k.pace, k.minutes), full = s.workouts[0]?.minutes ?? 30, minutes = minutesOf(all);
  return <Band tone={all.length ? 'sun' : 'paper'} title={all.length ? `${plural(minutes, 'minute')} so far` : 'Small ones add up'} testID="add-up" sub={all.length ? `${plural(all.length, 'short session')}, ${week.length ? `${minutesOf(week)} minutes of it this week` : 'none yet this week'}.` : undefined}>
    {all.length ? <View aria-hidden style={styles.marks}>{[...all].reverse().map((x) => <View key={x.id} style={styles.bunch}>{Array.from({ length: Math.min(12, x.minutes) }, (_, i) => <View key={i} style={styles.minute} />)}</View>)}</View> : null}
    <View><Txt role="bodyStrong" testID="pace-words" digits>{`${k.pace} a week, ${k.minutes} minutes each`}</Txt><Slide testID="pace" label="Short sessions a week" value={k.pace} min={1} max={14} step={1} say={(n) => `${n} a week`} onChange={(pace) => keep({ pace })} /></View>
    <Txt digits>{`In a month that is ${sayTime(sum.month)}. In a year, ${sayTime(sum.year)}, about the time of ${plural(Math.max(1, Math.round(sum.year / full)), 'full workout')}.`}</Txt></Band>;
}

/* ---------------- the week by body part ---------------- */

const why = (s: Facts, p: Part): string | null => { const sore = soreFor(s, p.id), hard = nothingFor(s, p.id); return sore ? `Resting while your ${sore} is sore. Nothing is missing.` : p.state === 'out' ? 'You left this part out. It has no goal.' : p.state === 'none' ? (hard !== 'gear' ? `The movements for this part ask for ${limits[hard].said}, so it has no goal for you.` : 'The movements for this part need a weight, so it has no goal until you use one.') : p.fresh ? 'Worked since yesterday. It can rest until tomorrow.' : p.state === 'reached' ? 'Goal reached. Anything more is up to you.' : null; };
export function BodyWeek({ p: asked }: { p: Params }) {
  const { s, mine } = useForm(), { start } = useWorkout(), [k, keep] = mine('snacks', first), styles = useStyles(), { roomy } = useLook(), parts = useMemo(() => weekParts(s), [s]), from = allParts.find((m) => m === asked.part) ?? null, [chosen, setChosen] = useState<Muscle | null>(from), [side, setSide] = useState<'front' | 'back'>(from ? sideOf(from) : 'front'), part = parts.find((x) => x.id === chosen), rest = k.restOn === TODAY, hold = s.profile.onHold;
  const room = roomFor(s, parts).slice(0, 3), used = new Set<string>(), go = (m: Muscle, id: string) => { start(quickSession(s, m, id)); }, play = <View style={styles.play}><Icon name="play" tone="onAction" box={size.iconSmall} /></View>;
  return <Pile testID="week-body" title="Your week by body part">
    <Band tone="aqua"><OneOf testID="side" label="Which side" options={[{ id: 'front', label: 'Front' }, { id: 'back', label: 'Back' }]} value={side} onChange={setSide} /><BodyLarge parts={parts} side={side} onSide={setSide} chosen={chosen} onPick={(m) => setChosen(m === chosen ? null : m)} />
      {roomy ? <Pills>{parts.filter((x) => sideOf(x.id) === side).map((x) => <Pill key={x.id} ground testID={`part-${x.id}`} label={partName(x.id)} on={x.id === chosen} onPress={() => setChosen(x.id === chosen ? null : x.id)} />)}</Pills> : <Txt role="meta" style={styles.middle}>Dark is what you logged. Tap a part to see it.</Txt>}</Band>
    {part ? <Band key={part.id} tone="sun" testID="part-panel" title={partName(part.id)} sub={[`${sayCount(part)} this week`, sayState(part)].filter(Boolean).join('. ')} side={<Pill ground testID="part-close" label="Close" onPress={() => setChosen(null)} />}>
      {why(s, part) ? <Txt>{why(s, part)}</Txt> : null}{part.state === 'open' && part.planned ? <Txt>{`${plural(part.planned, 'more set')} in your plan this week.`}</Txt> : null}
      {logFor(s, part.id).map((x, i) => <View key={`${x.session}-${i}`}><Txt role="bodyStrong">{`${nameOf(x.id)}, ${onDay(x.date)}`}</Txt><Sets id={x.id} sets={x.sets} /></View>)}
      {hold || s.live || !['open', 'reached'].includes(part.state) ? null : <View><Txt role="bodyStrong">Two sets, right now</Txt>{quickFor(s, part.id).map((m, i, list) => <MoveLine key={m.id} bare id={m.id} testID={`quick-${m.id}`} plain right={play} last={i === list.length - 1} onPress={() => go(part.id, m.id)} />)}</View>}
      {k.leave.includes(part.id) ? <Pills><Pill ground testID="bring-back" label={`Bring ${lowName(part.id)} back`} onPress={() => keep({ leave: k.leave.filter((m) => m !== part.id) }, `${partName(part.id)} is back in your week.`)} /></Pills>
        : <View><Txt role="bodyStrong" digits>{`Goal: ${plural(goalOf(s, part.id), 'set')} a week`}</Txt><Slide testID="goal" label={`Sets a week for ${lowName(part.id)}`} value={goalOf(s, part.id)} min={1} max={MOST} step={1} say={(n) => `${n} sets`} onChange={(n) => keep({ goals: { ...k.goals, [part.id]: n } })} /><Pills><Pill ground testID="leave-out" label="Leave this part out" onPress={() => keep({ leave: [...k.leave, part.id] }, `${partName(part.id)} is left out. Nothing will ask for it.`)} /></Pills></View>}</Band> : null}
    <Band tone="leaf" title={s.live ? 'Your workout is open' : room.length ? 'Good to pick up now' : 'Nothing extra is needed'} sub={hold ? 'Your workouts are on hold. What you log later shows here.' : s.live ? 'Its sets count here as you log them.' : room.length ? undefined : rest ? 'You are resting today. Your week keeps.' : 'What is left is in your plan, or had its turn since yesterday.'}>
      {s.live ? <Pills><Pill ground label="Back to your workout" onPress={() => start()} /></Pills> : hold ? null : <><View>{room.map((p, i) => { const list = quickFor(s, p.id), m = list.find((x) => !used.has(x.id)) ?? list[0]; used.add(m.id); const r = mainFor(s, m.id); return <MoveLine key={p.id} bare id={m.id} testID={`quick-${m.id}`} plain sub={`${partName(p.id)}, ${sayCount(p)}${r ? `. Also for ${r.about}` : ''}`} right={play} last={i === room.length - 1} onPress={() => go(p.id, m.id)} />; })}</View><Pills><Pill ground testID="rest-today" label={rest ? 'I can do a little after all' : 'Rest today'} onPress={() => keep({ restOn: rest ? null : TODAY })} /></Pills></>}</Band>
    <Band title="How much is enough for you" sub="A gentle number of sets a week for each part. A new week starts on Monday, and nothing is carried over."><OneOf quiet testID="aim" label="Goals" options={[{ id: 'light', label: 'Lighter' }, { id: 'steady', label: 'Steady' }, { id: 'more', label: 'More' }] as { id: Pace; label: string }[]} value={keepOf(s).aim} onChange={(aim) => keep({ aim, goals: {} }, `${aim === 'light' ? 'Lighter' : aim === 'more' ? 'Bigger' : 'Steady'} goals for every part.`)} /></Band>
  </Pile>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, gaps: { gap: space.s8 }, middle: { textAlign: 'center' as const }, head: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, play: { ...at.pingDot, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' },
  marks: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s12 }, bunch: { flexDirection: 'row', ...at.minuteGap }, minute: { ...at.minute, backgroundColor: c.action },
}));
