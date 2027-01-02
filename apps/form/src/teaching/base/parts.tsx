// Small pieces every version needs in the same words: how often lessons come, when to stop, and the signs that need help.
import { View } from 'react-native';
import { working } from '../../daylight/shared/tokens';
import { addDays, dayIds, longDay, shortDay } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Chip, Chips, Icon, Row, Rows, SheetBody, Stack, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space } from '../../whole/look';
import { useLessons, type Often } from '../core/keep';
import { lessonOf, type Lesson } from '../core/lessons';
import { helpCards, helpDraft, type HelpCard } from '../core/words';
import { part } from './tokens';

/** Any of these ends the lesson for the day. */
export const HURT = 'Pain, unwell or unsteady', HURT_SHORT = 'Pain or unsteady';
/** Beside every try, so nobody takes a lesson for a reviewed one. */
export const DRAFT = 'Draft. No clinician has reviewed this lesson yet.';
/** On a list, in place of whatever the lesson would offer. */
export const LEFT = 'Left for today', BACK = 'You can come back to it another day.';
export const OFTEN: readonly { id: Often; label: string; say: string }[] = [{ id: 'daily', label: 'Once a day', say: 'A short lesson each day you open Form' }, { id: 'weekly', label: 'Once a week', say: 'One lesson, on the day you choose' }, { id: 'off', label: 'Off', say: 'Lessons stay in Learn. None come up by themselves' }];
/** `lesson-often`: how often a lesson comes up on Today. Changes at once. */
export function OftenSheet() {
  const { kept, setOften } = useLessons(), { back } = useForm();
  return <SheetBody footer={<Button testID="often-done" label="Done" onPress={back} />}><Stack gap="s16"><Rows label="How often a lesson comes up">{OFTEN.map((o) => <Row key={o.id} testID={`often-${o.id}`} role="radio" chosen={kept.often === o.id} title={o.label} sub={o.say} onPress={() => setOften(o.id)} />)}</Rows>
    {kept.often === 'weekly' ? <Stack gap="s8"><Txt role="bodyStrong">Which day?</Txt><Chips label="Which day">{dayIds.map((_, i) => { const d = addDays('2027-01-04', i); return <Chip key={i} testID={`on-${i}`} role="radio" on={kept.on === i} label={shortDay(d)} onPress={() => setOften('weekly', i)} />; })}</Chips><Txt tone="soft">{`Your lesson comes up on ${longDay(addDays('2027-01-04', kept.on))}s.`}</Txt></Stack> : null}</Stack></SheetBody>;
}
/** When to stop, always in view beside the thing to do. The signs that need help are one tap away. */
export function StopLine({ lesson }: { lesson: Lesson }) {
  const { go } = useForm(), styles = useStyles();
  return <View style={styles.stop}><Txt tone="care">{lesson.stop}</Txt><Tap testID="lesson-help" label="When to get help" onPress={() => go('lesson-help', { lesson: lesson.id })} style={styles.help}><Txt role="bodyStrong" tone="care">When to get help</Txt><Icon name="chevron-right" tone="care" box={size.iconSmall} /></Tap><Txt role="meta" tone="care" style={styles.note}>{DRAFT}</Txt></View>;
}
/** What the two muscle colors mean. Show it with the first colored person of a lesson. */
export function MuscleKey() {
  const styles = useStyles();
  return <View testID="muscle-key" style={styles.key}>{([['Red: working most', working.main[1]], ['Blue: helping', working.help[1]]] as const).map(([word, tint]) => <View key={word} style={styles.one}><View style={[part.dot, { backgroundColor: tint }]} /><Txt role="meta">{word}</Txt></View>)}</View>;
}
const urgency: readonly { id: keyof Omit<HelpCard, 'title' | 'more'>; say: string; now?: boolean }[] = [{ id: 'call911', say: 'Call 911', now: true }, { id: 'emergency', say: 'Go to the emergency department', now: true }, { id: 'medical', say: 'Get medical help now', now: true }, { id: 'today', say: 'Call a doctor today' }, { id: 'soon', say: 'Book a visit' }];
/** `lesson-help`: the signs for the part of the body a lesson is about. Every card is a stand-in, and says so. */
export function HelpSheet({ p }: { p: Params }) {
  const lesson = lessonOf(p.lesson), { back } = useForm(), styles = useStyles();
  // What needs 911 comes before anything else, so it is in view on any phone.
  const cards = lesson.help.map((id) => { const card = helpCards[id]; return <Stack key={id} gap="s12"><Txt role="exerciseTitle">{card.title}</Txt>{urgency.filter((u) => card[u.id]?.length).map((u) => <Stack key={u.id} gap="s4"><Txt role="bodyStrong" tone={u.now ? 'stop' : 'ink'}>{u.say}</Txt>{card[u.id]!.map((x) => <Txt key={x}>{x}</Txt>)}</Stack>)}{card.more ? <Txt>{card.more}</Txt> : null}</Stack>; });
  return <SheetBody footer={<Button testID="help-done" label="Done" onPress={back} />}><Stack gap="s20">{cards[0]}
    <View testID="help-draft" style={styles.draft}><Txt role="bodyStrong" tone="care">{helpDraft}</Txt></View>
    {p.hurt ? <Txt>Leave it there for today. If it keeps hurting, ask a doctor or physical therapist.</Txt> : null}{cards.slice(1)}
    <Txt role="meta" tone="soft">{DRAFT}</Txt></Stack></SheetBody>;
}
const useStyles = makeStyles(({ c }) => ({ note: { paddingBottom: space.s8 }, draft: { backgroundColor: c.careSoft, borderRadius: size.radius, padding: space.s16 }, key: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: space.s16, rowGap: space.s4 }, one: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, stop: { backgroundColor: c.careSoft, borderRadius: size.radius, paddingHorizontal: space.s16, paddingTop: space.s12, paddingBottom: space.s4 }, help: { flexDirection: 'row', alignItems: 'center', gap: space.s4, minHeight: size.target } }));
