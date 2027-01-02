// What you have noticed about your own body, one part at a time, the newest first. The lit one is on the stage, as in Today. When there are
// two times, they stand next to each other. Trying one again adds a new one and keeps the old.
import { useState } from 'react';
import { View } from 'react-native';
import { shortDate } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { isDone, lastDone, notesOf, sayOften, useLessons, type NoteOf } from '../core/keep';
import type { Lesson } from '../core/lessons';
import { Choices, PairStage, Stage, Under, useHigh } from './parts';
import { k, sizes } from './tokens';
import { bySide, partName, sayAgo, sayShort, some, tryFor, turnsOf } from './tries';

export function Past(_: { p: Params }) {
  const { kept, lessons, next, open } = useLessons(), { back, go } = useForm(), { canBack } = useSpot(), styles = useStyles(), { roomy } = useLook(), h = useHigh(k.past);
  const mine = lessons.filter((l) => isDone(kept, l.id)).map((l) => { const notes = notesOf(kept, l.id).filter(some); return { l, notes, date: notes[0]?.date ?? lastDone(kept, l.id)! }; }).sort((a, b) => Number(!!b.notes.length) - Number(!!a.notes.length) || (a.date < b.date ? 1 : -1)), noticed = mine.filter((x) => x.notes.length), read = mine.filter((x) => !x.notes.length), fresh = lessons.filter((l) => !isDone(kept, l.id));
  const [pick, setPick] = useState<string | null>(null), [which, setWhich] = useState(0), now = noticed.find((x) => x.l.id === pick) ?? noticed[0], note = now?.notes[Math.min(which, now.notes.length - 1)], first = next?.kind === 'new' || next?.kind === 'resume' ? next.lesson : null, lead = now?.l ?? first ?? lessons[0];
  const stage = now && note && bySide(now.l, note) ? <PairStage key={now.l.id} h={h} lesson={now.l} got={note} /> : <Stage h={h} beat={{ ...tryFor(lead, turnsOf(lead)[0], false), marks: undefined }} mode={now ? { is: 'plays' } : { is: 'plays', times: k.panelPlays }} />;
  const show = (id: string) => { setPick(id); setWhich(0); };
  return <Under testID="lessons" stage={stage} turnOf="lessons" onBack={canBack ? back : undefined}>
    <Txt role="pageTitle" accessibilityRole="header">{noticed.length ? 'What you’ve noticed' : 'Start with your own body'}</Txt>
    {noticed.length ? <View accessibilityRole="radiogroup" accessibilityLabel="What you’ve noticed" style={styles.list}>{noticed.map(({ l, notes }) => { const lit = l.id === now?.l.id; return <View key={l.id} style={[styles.one, lit && styles.lit]}>
      <Tap role="radio" chosen={lit} testID={`part-${l.id}`} label={`${partName[l.id]}. ${sayShort(l, notes[0])} ${sayAgo(notes[0].date)}`} hint="Shows it above" onPress={() => show(l.id)} style={styles.row}><View style={roomy ? undefined : styles.fill}><Txt role="bodyStrong">{partName[l.id]}</Txt>{lit && notes.length > 1 ? null : <Txt tone={lit ? 'ink' : 'soft'}>{sayShort(l, notes[0])}</Txt>}</View>{lit && notes.length > 1 ? null : <Txt role="meta" tone="soft" digits>{sayAgo(notes[0].date)}</Txt>}</Tap>
      {lit && notes.length > 1 ? <Times l={l} notes={notes.slice(0, 2)} at={which} onPick={setWhich} /> : null}
      {lit ? <Button small kind="quiet" testID="try-again" label="Try it again" onPress={() => open(l.id, { again: '1' })} style={styles.again} /> : null}</View>; })}</View> : null}
    {first ? <View style={styles.part}><View style={styles.tight}>{noticed.length ? <Txt role="bodyStrong" tone="action">{next?.kind === 'resume' ? 'You were part way' : 'Next'}</Txt> : <Txt role="bodyStrong" tone="action">{first.title}</Txt>}<Txt role="sectionTitle" accessibilityRole="header">{noticed.length ? first.title : first.guess.ask}</Txt></View>
      {next?.kind === 'resume' ? <Button testID="open-next" label="Keep going" onPress={() => open(first.id)} /> : noticed.length ? <><Txt>{first.guess.ask}</Txt><Choices testID="guess" label={first.guess.ask} list={first.guess.answers.map((x) => ({ id: x, label: x }))} onPick={(guess) => open(first.id, { guess })} /></> : <Choices testID="guess" label={first.guess.ask} list={first.guess.answers.map((x) => ({ id: x, label: x }))} onPick={(guess) => open(first.id, { guess })} />}</View> : null}
    {fresh.length > 1 || (fresh.length && !first) ? <Plain title="Not tried yet" list={fresh.filter((l) => l.id !== first?.id)} onOpen={(l) => open(l.id)} /> : null}
    {read.length ? <Plain title="Worth trying on yourself" list={read.map((x) => x.l)} onOpen={(l) => open(l.id, { again: '1' })} /> : null}
    <Tap testID="lessons-often" label={`How often one comes up. ${sayOften(kept)}. Change it`} onPress={() => go('lesson-often')} style={styles.often}><View style={styles.fill}><Txt role="bodyStrong">How often one comes up</Txt><Txt tone="soft">{sayOften(kept)}</Txt></View><Txt role="bodyStrong" tone="action">Change</Txt></Tap>
  </Under>;
}
/** The newer time and the one before it, in the same place and the same colors. A tap shows that time on the person. */
function Times({ l, notes, at, onPick }: { l: Lesson; notes: readonly NoteOf[]; at: number; onPick: (i: number) => void }) {
  const styles = useStyles(), { roomy } = useLook();
  return <View accessibilityRole="radiogroup" accessibilityLabel="Two times" style={roomy ? styles.stack : styles.beside}>{notes.map((n, i) => { const sides = bySide(l, n), on = i === at; return <Tap key={n.date} role="radio" chosen={on} testID={`time-${i}`} label={`${shortDate(n.date)}. ${sayShort(l, n)}`} onPress={() => onPick(i)} style={[styles.time, !roomy && styles.fill, on && styles.timeOn]}><Txt role="bodyStrong" digits tone={on ? 'action' : 'soft'}>{shortDate(n.date)}</Txt>{sides ? sides.map((x) => <Txt key={x.side}><Txt tone="soft">{x.side === 'left' ? 'Left  ' : 'Right  '}</Txt>{x.word}</Txt>) : <Txt>{sayShort(l, n)}</Txt>}</Tap>; })}</View>;
}
function Plain({ title, list, onOpen }: { title: string; list: readonly Lesson[]; onOpen: (l: Lesson) => void }) {
  const styles = useStyles(); return <View style={styles.part}><Txt role="sectionTitle" accessibilityRole="header">{title}</Txt><View>{list.map((l, i) => <Tap key={l.id} testID={`lesson-${l.id}`} label={l.title} onPress={() => onOpen(l)} style={[styles.plain, !!i && styles.plainLine]}><Txt style={styles.fill}>{l.title}</Txt><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap>)}</View></View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  fill: { flex: 1, minWidth: 0 }, tight: { gap: space.s4 }, list: { marginHorizontal: -space.s12 }, one: { paddingHorizontal: space.s12 }, lit: { backgroundColor: c.chosen, ...sizes.lit, paddingBottom: space.s12 }, row: { ...sizes.row, flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', justifyContent: 'center', gap: roomy ? 0 : space.s12, paddingVertical: space.s8 },
  again: { alignSelf: 'flex-start', marginTop: space.s8, backgroundColor: c.panel }, beside: { flexDirection: 'row', gap: space.s8, marginHorizontal: -space.s8 }, stack: { gap: space.s4, marginHorizontal: -space.s8 }, time: { ...sizes.date, padding: space.s8 }, timeOn: { backgroundColor: c.panel },
  part: { gap: space.s12, marginTop: space.s16 }, plain: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.button }, plainLine: { borderTopWidth: size.line, borderTopColor: c.line }, often: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.button, marginTop: space.s8 },
}));
