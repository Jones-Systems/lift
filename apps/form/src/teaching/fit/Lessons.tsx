// Lessons by the movements you do, this week's first: one row each with what you noticed last, and its lessons one tap away. Also the
// same rows for a movement's own page and for the end of a workout.
import { useState } from 'react';
import { View } from 'react-native';
import { Part } from '../../daylight/open/Leads';
import { Round } from '../../daylight/open/parts';
import { shortDate, TODAY } from '../../whole/core/dates';
import { nameOf } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { Arrive, Button, Icon, Page, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { LEFT } from '../base/parts';
import { isDone, isHurt, sayOften, useLessons } from '../core/keep';
import { cueFor, lessonsFor, type Lesson } from '../core/lessons';
import { fitIn, many, movesOf, nextTime, noticedOf, offerFor } from './match';
import { lookOf } from './looks';
import { sizes } from './tokens';

const when = (iso: string) => (iso === TODAY ? 'Today' : shortDate(iso));
/** One lesson: what to look for, and what was noticed last. */
function LessonRow({ l, move, most = 1 }: { l: Lesson; move?: string; /** How many times to show what was noticed. */ most?: number }) {
  const { s } = useForm(), { open, kept } = useLessons(), styles = useStyles(), seen = noticedOf(s, l.id), list = (move ? [...seen].sort((a, b) => Number(b.move === move) - Number(a.move === move)) : seen).slice(0, most), half = kept.at?.id === l.id, done = isDone(kept, l.id), left = isHurt(kept, l.id), cue = left ? undefined : cueFor(l, move);
  return <Tap testID={`lesson-${l.id}`} label={[l.title, cue ? `Look for: ${cue}` : '', ...list.map((x) => `${when(x.date)}: ${x.say}`), left ? LEFT : half ? 'Left part way' : done ? 'Seen' : 'New'].filter(Boolean).join('. ')} onPress={() => open(l.id, move ? { move } : {})} style={styles.row}>
    <View style={styles.grow}><Txt role="bodyStrong">{l.title}</Txt>{cue ? <Txt role="meta" tone="soft">{cue}</Txt> : null}{left ? <Txt role="meta" tone="care">{LEFT}</Txt> : null}
      {list.map((x) => <Txt key={`${x.date}-${x.say}`} role="meta" tone="action" digits>{`${when(x.date)}: ${x.say}`}</Txt>)}{half ? <Txt role="meta" tone="action">Left part way</Txt> : null}</View>
    <Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap>;
}
export function Lessons() {
  const { s, go } = useForm(), { lessons, kept, open } = useLessons(), styles = useStyles(), { roomy } = useLook(), used = new Set<string>(), offer = offerFor(s), next = offer && !offer.move ? nextTime(s, offer.lesson) : null;
  const moves = movesOf(s).map((m) => ({ ...m, list: lessonsFor(m.id).filter((l) => !used.has(l.id) && used.add(l.id)) })).filter((m) => m.list.length), rest = lessons.filter((l) => !used.has(l.id) && !l.moves.length), other = lessons.filter((l) => !used.has(l.id) && l.moves.length), waits = fitIn(s).wait, at = offer?.move ?? next?.move, [shown, setShown] = useState<string | null>(() => moves[0]?.id ?? null), [more, setMore] = useState(false);
  return <Page testID="lessons" title="Lessons">
    {offer ? <Tap testID="next-lesson" label={`Next: ${offer.lesson.title}`} onPress={() => open(offer.lesson.id, at ? { move: at } : {})} style={[styles.next, roomy && styles.nextTall]}>{at ? <Round id={at} playing /> : null}<View style={styles.grow}><Txt role="meta" tone="action">{waits?.date === TODAY && waits.lesson === offer.lesson.id ? `Waiting at today’s ${many(waits.move)}` : offer.kind === 'resume' ? 'Carry on' : offer.move ? `Next, with today’s ${many(offer.move)}` : next ? `Next, with ${next.day}’s ${many(next.move)}` : 'Next'}</Txt><Txt role="sectionTitle">{offer.lesson.title}</Txt></View></Tap> : null}
    <Part title="By movement"><View>{moves.map((m, i) => { const on = m.id === shown, met = m.list.flatMap((l) => noticedOf(s, l.id, m.id).filter((x) => x.move === m.id)).sort((a, b) => (a.date < b.date ? 1 : -1))[0]; return <View key={m.id} testID={`for-${m.id}`}>{i ? <View style={styles.hair} /> : null}
      <Tap testID={`move-${m.id}`} label={`${nameOf(m.id)}, ${m.day}. ${m.list.length === 1 ? 'One lesson' : `${m.list.length} lessons`}`} chosen={on} onPress={() => setShown(on ? null : m.id)} style={styles.move}><Round id={m.id} small /><View style={styles.grow}><Txt role="bodyStrong">{nameOf(m.id)}</Txt><Txt role="meta" tone={met && !on ? 'action' : 'soft'} digits>{met && !on ? `${when(met.date)}: ${met.say}` : m.day}</Txt></View><Icon name={on ? 'chevron-up' : 'chevron-down'} tone="action" box={size.iconSmall} /></Tap>
      {on ? <Arrive rise={6} style={styles.under}>{m.list.map((l) => <LessonRow key={l.id} l={l} move={m.id} />)}<Tap testID="to-move" label={`Open ${nameOf(m.id)}`} onPress={() => go('movement', { id: m.id })} style={styles.link}><Txt role="bodyStrong" tone="action">{`All about the ${nameOf(m.id).toLowerCase()}`}</Txt></Tap></Arrive> : null}</View>; })}</View></Part>
    {rest.length ? <Part title="Any day"><View>{rest.map((l, i) => <View key={l.id}>{i ? <View style={styles.hair} /> : null}<LessonRow l={l} /></View>)}</View></Part> : null}
    {other.length ? (more ? <Part title="When you need them"><View>{other.map((l, i) => <View key={l.id}>{i ? <View style={styles.hair} /> : null}<LessonRow l={l} /></View>)}</View></Part> : <Button kind="quiet" testID="more-lessons" label={`${other.length} more for other movements`} onPress={() => setMore(true)} />) : null}
    <Tap testID="panel-often" label={`How often a lesson comes up: ${sayOften(kept)}. Change it`} onPress={() => go('lesson-often')} style={styles.row}><View style={styles.grow}><Txt role="bodyStrong">How often one comes up</Txt><Txt role="meta" tone="soft">{sayOften(kept)}</Txt></View><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap>
  </Page>;
}
/** On a movement's page. */
export function ForMove({ id }: { id: string }) {
  const list = lessonsFor(id), styles = useStyles(); if (!list.length) return null;
  return <Part testID="move-lessons" title="What to look for"><View>{list.map((l, i) => <View key={l.id}>{i ? <View style={styles.hair} /> : null}<LessonRow l={l} move={id} /></View>)}</View></Part>;
}
/** At the end of a workout: what someone looked for and noticed, and the lesson if they haven't seen all of it. */
export function Looked() {
  const { s } = useForm(), { kept, open, lessons } = useLessons(), styles = useStyles(), run = fitIn(s).run, l = run && lessons.find((x) => x.id === run.lesson); if (!run || !l || run.date !== TODAY || run.over || isHurt(kept, run.lesson)) return null;
  const said = lookOf(l).answers.find((a) => a.id === run.answer), whole = !isDone(kept, l.id);
  return <View testID="looked" style={styles.looked}><Round id={run.move} small /><View style={styles.grow}><Txt><Txt role="bodyStrong">{l.cue}</Txt>{said ? `. ${said.say}.` : `, in your ${many(run.move)}.`}</Txt>{whole ? <Tap testID="whole-lesson" label={`See the whole lesson: ${l.title}`} onPress={() => open(l.id, { move: run.move })} style={styles.link}><Txt role="bodyStrong" tone="action">See the whole lesson</Txt><Icon name="chevron-right" tone="action" box={size.iconSmall} /></Tap> : null}</View></View>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, hair: { ...sizes.line, backgroundColor: c.line }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s12, minHeight: size.button }, move: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.button, paddingVertical: space.s4 }, under: { paddingLeft: sizes.under.width, paddingBottom: space.s8 },
  next: { flexDirection: 'row', alignItems: 'center', gap: space.s16, backgroundColor: c.stage, ...sizes.card, padding: space.s16 }, nextTall: { flexDirection: 'column', alignItems: 'flex-start' }, looked: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s12, paddingTop: space.s12 }, link: { ...sizes.link, flexDirection: 'row', alignItems: 'center', gap: space.s2 },
}));
