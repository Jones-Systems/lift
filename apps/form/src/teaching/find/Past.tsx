// What you have noticed about your own body, one part at a time, the newest first. The lit one is on the stage, as in Today. When there are
// two times, they stand next to each other. Trying one again adds a new one and keeps the old.
import { useState } from 'react';
import { View } from 'react-native';
import { shortDate } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Fade } from '../../daylight/open/Mat';
import { Button, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { LEFT } from '../base/parts';
import { isDone, isHurt, lastDone, notesOf, sayOften, useLessons, type NoteOf } from '../core/keep';
import type { Lesson } from '../core/lessons';
import { Both, Choices, Figure, Page } from './parts';
import { k, sizes } from './tokens';
import { bySide, partName, sayAgo, sayShort, some, tryFor, turnsOf } from './tries';

export function Past(_: { p: Params }) {
  const { kept, lessons, next, open } = useLessons(), { back, go } = useForm(), { canBack } = useSpot(), styles = useStyles(), { width } = useLook(), [all, setAll] = useState(false);
  const mine = lessons.filter((l) => isDone(kept, l.id)).map((l) => { const notes = notesOf(kept, l.id).filter(some); return { l, notes, date: notes[0]?.date ?? lastDone(kept, l.id)! }; }).sort((a, b) => Number(!!b.notes.length) - Number(!!a.notes.length) || (a.date < b.date ? 1 : -1)), noticed = mine.filter((x) => x.notes.length), read = mine.filter((x) => !x.notes.length && !isHurt(kept, x.l.id)), fresh = lessons.filter((l) => !isDone(kept, l.id) && !isHurt(kept, l.id));
  const [pick, setPick] = useState<string | null>(null), [which, setWhich] = useState(0), now = noticed.find((x) => x.l.id === pick) ?? noticed[0], note = now?.notes[Math.min(which, now.notes.length - 1)], first = next?.kind === 'new' || next?.kind === 'resume' ? next.lesson : null;
  const show = (id: string) => { setPick(id); setWhich(0); };
  const rest = fresh.filter((l) => l.id !== first?.id), fold = (list: readonly Lesson[]) => (all ? list : list.slice(0, k.few));
  return <Page testID="lessons" turnOf="lessons" onBack={canBack ? back : undefined} behind={<View style={styles.fade}><Fade /></View>}>
    <Txt role="pageTitle" accessibilityRole="header">{noticed.length ? 'What you’ve noticed' : 'Start with your own body'}</Txt>
    {noticed.length ? <View accessibilityRole="radiogroup" accessibilityLabel="What you’ve noticed" style={styles.list}>{noticed.map(({ l, notes }) => (l.id === now?.l.id && note ? <Open key={l.id} l={l} notes={notes.slice(0, 2)} at={which} onPick={setWhich} onAgain={isHurt(kept, l.id) ? undefined : () => open(l.id, { again: '1' })} w={width - size.gutter} /> : <Tap key={l.id} role="radio" chosen={false} testID={`part-${l.id}`} label={`${partName[l.id]}. ${sayShort(l, notes[0])} ${sayAgo(notes[0].date)}`} hint="Shows it here" onPress={() => show(l.id)} style={styles.row}><View style={styles.words}><Txt role="bodyStrong">{partName[l.id]}</Txt><Txt tone="soft">{sayShort(l, notes[0])}</Txt></View><Txt role="meta" tone="soft" digits>{sayAgo(notes[0].date)}</Txt></Tap>))}</View> : null}
    {first ? <View style={styles.part}><View style={styles.tight}>{noticed.length ? <Txt role="bodyStrong" tone="action">{next?.kind === 'resume' ? 'You were part way' : 'Next'}</Txt> : <Txt role="bodyStrong" tone="action">{first.title}</Txt>}<Txt role="sectionTitle" accessibilityRole="header">{noticed.length ? first.title : first.guess.ask}</Txt></View>
      {next?.kind === 'resume' ? <Button testID="open-next" label="Keep going" onPress={() => open(first.id)} /> : noticed.length ? <><Txt>{first.guess.ask}</Txt><Choices testID="guess" label={first.guess.ask} list={first.guess.answers.map((x) => ({ id: x, label: x }))} onPick={(guess) => open(first.id, { guess })} /></> : <Choices testID="guess" label={first.guess.ask} list={first.guess.answers.map((x) => ({ id: x, label: x }))} onPick={(guess) => open(first.id, { guess })} />}</View> : null}
    {rest.length ? <Plain title="Not tried yet" list={fold(rest)} onOpen={(l) => open(l.id)} /> : null}
    {read.length && (all || !rest.length) ? <Plain title="Worth trying on yourself" list={fold(read.map((x) => x.l))} onOpen={(l) => open(l.id, { again: '1' })} /> : null}
    {!all && rest.length + read.length > k.few ? <Button small kind="quiet" testID="show-all" label="Show them all" onPress={() => setAll(true)} style={styles.again} /> : null}
    <Tap testID="lessons-often" label={`How often one comes up. ${sayOften(kept)}. Change it`} onPress={() => go('lesson-often')} style={styles.often}><View style={styles.fill}><Txt role="bodyStrong">How often one comes up</Txt><Txt tone="soft">{sayOften(kept)}</Txt></View><Txt role="bodyStrong" tone="action">Change</Txt></Tap>
  </Page>;
}
/** One part, opened in its place: the person doing what was noticed, small, beside the newest time and the one before it. Both times look the same. */
function Open({ l, notes, at, onPick, onAgain, w }: { l: Lesson; notes: readonly NoteOf[]; at: number; onPick: (i: number) => void; /** Nothing to try again on a day it hurt. */ onAgain?: () => void; w: number }) {
  const styles = useStyles(), { roomy } = useLook(), note = notes[Math.min(at, notes.length - 1)], pair = bySide(l, note), two = notes.length > 1;
  const times = <View accessibilityRole={two ? 'radiogroup' : undefined} accessibilityLabel={two ? 'Two times' : undefined} style={pair && !roomy ? styles.beside : styles.stack}>{notes.map((n, i) => { const sides = bySide(l, n), on = two && i === at, say = <><Txt role="bodyStrong" digits tone={on ? 'action' : 'soft'}>{sayAgo(n.date)}</Txt>{sides ? sides.map((x) => <Txt key={x.side}><Txt tone="soft">{x.side === 'left' ? 'Left  ' : 'Right  '}</Txt>{x.word}</Txt>) : <Txt>{sayShort(l, n)}</Txt>}</>; return two ? <Tap key={n.date} role="radio" chosen={on} testID={`time-${i}`} label={`${sayAgo(n.date)}. ${sayShort(l, n)}`} onPress={() => onPick(i)} style={[styles.time, pair && !roomy && styles.fill, on && styles.timeOn]}>{say}</Tap> : <View key={n.date} style={styles.plainTime}>{say}</View>; })}</View>;
  const again = onAgain ? <Button small testID="try-again" label="Try it again" onPress={onAgain} style={styles.again} /> : <Txt role="bodyStrong" tone="care" testID="left">{LEFT}</Txt>, name = <Txt role="sectionTitle" accessibilityRole="header">{partName[l.id]}</Txt>;
  return <View testID={`open-${l.id}`} style={styles.open}>{pair ? <>{name}<Both w={w - space.s16 * 2} h={k.pairHigh} lesson={l} got={note} />{times}{again}</> : <View style={styles.beside}><View style={styles.fill}>{name}{times}{again}</View>{roomy ? null : <Figure w={k.part} h={k.partHigh} turns={false} beat={{ ...tryFor(l, turnsOf(l)[0], false), marks: undefined, warm: false }} mode={{ is: 'plays', times: k.panelPlays }} />}</View>}</View>;
}
function Plain({ title, list, onOpen }: { title: string; list: readonly Lesson[]; onOpen: (l: Lesson) => void }) {
  const styles = useStyles(); return <View style={styles.part}><Txt role="sectionTitle" accessibilityRole="header">{title}</Txt><View>{list.map((l, i) => <Tap key={l.id} testID={`lesson-${l.id}`} label={l.title} onPress={() => onOpen(l)} style={[styles.plain, !!i && styles.plainLine]}><Txt style={styles.fill}>{l.title}</Txt><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap>)}</View></View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  fill: { flex: 1, minWidth: 0 }, words: roomy ? {} : { flex: 1, minWidth: 0 }, fade: { position: 'absolute', top: 0, left: 0 }, tight: { gap: space.s4 }, list: { gap: space.s4 }, row: { ...sizes.row, flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', justifyContent: 'center', gap: roomy ? 0 : space.s12, paddingVertical: space.s8 },
  open: { ...sizes.lit, backgroundColor: c.chosen, padding: space.s16, gap: space.s8, marginHorizontal: -space.s8 - space.s2 }, again: { alignSelf: 'flex-start', marginTop: space.s4 }, beside: { flexDirection: 'row', gap: space.s8 }, stack: { gap: space.s4, marginVertical: space.s4 }, time: { ...sizes.date, padding: space.s8 }, timeOn: { backgroundColor: c.panel }, plainTime: { gap: space.s2 },
  part: { gap: space.s8, marginTop: space.s12 }, plain: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.target }, plainLine: { borderTopWidth: size.line, borderTopColor: c.line }, often: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.button, marginTop: space.s8 },
}));
