// One sore spot over time: how it is today, what is being left alone and why, and how it all comes back.
import { useState } from 'react';
import { View } from 'react-native';
import { addDays, daysBetween, longDay, sayDay, shortDate, TODAY } from '../../core/dates';
import { nameOf, plural, sayMove } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Params } from '../../core/types';
import { movements } from '../../../movements/data/movements';
import { leftOutBy, sayPlace, titlePlace, yourPlace, type Spot } from '../../core/care';
import { Button, Empty, Note, Page, Row, Rows, Section, Stack, Txt } from '../../kit';
import { makeStyles, space, useLook } from '../../look';
import { Pic } from '../../person';
import { Figure } from './Figure';
import { answerSpot, ASK, answerWord, dropSpot, due, feelWord, keptOf, long, type Answer } from './plan';
import { listed, Steps } from './Sore';
import { strongest } from './signs';
import { sizes } from './tokens';

/** "Hurts when used, since Monday" */
export const spotLine = (x: Spot) => x.feel === 'careful' ? 'An old spot. We keep it gentle' : `${x.stage ? 'Coming back, lighter' : feelWord[x.feel]}. ${daysBetween(x.since, TODAY) ? `Day ${daysBetween(x.since, TODAY) + 1}` : 'Since today'}`;
const sub: Record<Answer, string> = { gone: 'Movements come back', better: 'A few come back, lighter', same: 'Keep leaving it alone', worse: 'Stop, and see who can look at it', again: 'Leave it alone, and ask me in a few days' };
const answers = (x: Spot): Answer[] => (x.feel === 'careful' ? ['gone', 'same', 'again', 'worse'] : ['gone', 'better', 'same', 'worse']);

export function SpotPage({ p }: { p: Params }) {
  const { s, go, back, change } = useForm(), styles = useStyles(), { short } = useLook(), [said, setSaid] = useState<Answer | null>(null), [all, setAll] = useState(false), [again, setAgain] = useState(false), kept = keptOf(s), spot = kept.sore.find((x) => x.id === p.spot), asks = !!spot && (again || due(spot));
  if (!spot) return <Page title="Sore spot"><Empty title="Nothing here any more" action="Body and health" onAction={back}>This spot has settled.</Empty></Page>;
  const mine = yourPlace(spot), changed = kept.changes.filter((c) => c.now?.why?.includes(mine) || (c.now === null && leftOutBy(spot, c.was.id)) || leftOutBy(spot, c.was.id)).filter((c, i, list) => list.findIndex((x) => x.was.id === c.was.id) === i), planned = new Set(changed.map((c) => c.was.id));
  const also = movements.filter((m) => leftOutBy(spot, m.id) && !planned.has(m.id)), sign = strongest(spot.signs ?? []);
  const save = () => {
    if (!said) return; setAgain(false);
    if (said === 'worse') { change(`We’ll leave ${mine} alone.`, (f) => answerSpot(f, spot, said)); setSaid(null); return; }
    const over = said !== 'same' && said !== 'again' && (spot.feel === 'sore' || spot.feel === 'careful' || (spot.stage === 2 && said === 'gone')); if (over) back(); else setSaid(null);
    change(over ? `Good. Everything for ${mine} is back.` : said === 'same' ? (spot.feel === 'careful' ? 'Noted. We’ll keep it gentle there.' : `Noted. We’ll ask again on ${longDay(nextAsk())}.`) : said === 'again' ? `We’ll leave ${mine} alone.` : said === 'gone' ? 'Good. Movements are back, lighter at first.' : 'Good. A few movements are back, lighter.', (f) => answerSpot(f, spot, said));
  };
  const nextAsk = () => addDays(TODAY, ASK.hurts);
  return <Page testID="spot" kicker={spot.since === TODAY ? 'Since today' : `Since ${longDay(spot.since)}, ${shortDate(spot.since)}`} footer={spot.feel === 'wait' ? <Button testID="been-seen" label="I’ve been seen" onPress={() => go('seen', { spot: spot.id })} /> : !asks ? <Button kind="quiet" testID="ask-again" label="It changed" onPress={() => setAgain(true)} /> : <Button testID="save-answer" label={said ? 'Save' : 'Pick how it is first'} disabled={!said} onPress={save} />} title={titlePlace(spot)}>
    <Figure tall={sizes.pick} near={short ? sizes.closeShort : sizes.close} picked={spot} />
    {spot.feel === 'wait' ? <Section title={sign?.urgency === 'today' ? 'See someone today' : 'See someone about this'}>{sign ? <Steps of={sign.steps} /> : <Txt>{`You told us ${mine} may be getting worse. Have a doctor or physical therapist look at it before you train it again.`}</Txt>}</Section>
      : !asks ? <Note icon="calendar-days" title={spotLine(spot)}>{spot.feel === 'careful' ? `We’ll ask again on ${shortDate(spot.ask)}.` : `We’ll ask again on ${longDay(spot.ask)}.`}</Note> : <Section title="How is it today?">
        {long(spot) ? <Note kind="care" icon="shield-check" title="Two weeks is long enough to ask">{`If ${mine} isn’t getting better, have a doctor or physical therapist look at it.`}</Note> : null}
        <Rows label="How it is">{answers(spot).map((x) => <Row key={x} role="radio" testID={`is-${x}`} title={answerWord[x]} sub={spot.feel === 'careful' && x === 'same' ? 'Keep it gentle there' : spot.feel === 'careful' && x === 'gone' ? 'Stop being careful with it' : sub[x]} chosen={said === x} onPress={() => setSaid(x)} />)}</Rows></Section>}
    <Section title={spot.stage ? 'Coming back' : spot.feel === 'careful' ? 'What we don’t suggest' : 'What we’re leaving alone'}>
      {spot.stage ? <Txt tone="soft">{spot.stage === 2 ? 'Everything is back, a little lighter. When it still feels fine, your usual weights return.' : 'What asks a little of it is back, lighter. What leans on it hard can wait.'}</Txt> : <Txt tone="soft">{spot.feel === 'careful' ? `Harder movements that lean on ${mine}. You can still choose them yourself.` : `These lean on ${mine}. They come back a few at a time.`}</Txt>}
      {changed.length ? <Rows>{changed.map((c) => <Row key={c.key} left={<Pic id={c.was.id} playing={false} />} title={nameOf(c.was.id)} sub={c.now ? (c.now.id === c.was.id ? `Lighter for now: ${sayMove(c.now, s.profile.units)}` : `${nameOf(c.now.id)} for now`) : 'Left out for now'} onPress={() => go('movement', { id: c.was.id })} />)}</Rows> : <Txt>Nothing in your plan had to change.</Txt>}
      {also.length ? <Stack gap="s8"><Button small kind="plain" label={all ? 'Hide the rest' : `${plural(also.length, changed.length ? 'other movement' : 'movement')} we won’t suggest`} icon={all ? 'chevron-up' : 'chevron-down'} onPress={() => setAll(!all)} style={styles.start} />{all ? <Txt tone="soft">{`${listed(also.map((m) => m.name))}.`}</Txt> : null}</Stack> : null}
    </Section>
    {spot.log.length ? <Section title="What you’ve told us"><View style={styles.log}>{spot.log.map((x, i) => <View key={`${x.date}-${i}`} accessible style={styles.line}><Txt tone="soft" style={styles.when}>{sayDay(x.date)}</Txt><Txt role="bodyStrong" style={styles.grow}>{x.word}</Txt></View>)}</View></Section> : null}
    {spot.feel === 'wait' ? null : <Button kind="quiet" testID="drop-spot" label={spot.feel === 'careful' ? 'It’s fine now' : 'It’s fine. Put everything back'} onPress={() => { back(); change(`Everything for your ${sayPlace(spot).replace('your ', '')} is back.`, (f) => dropSpot(f, spot.id)); }} />}
  </Page>;
}
const useStyles = makeStyles(({ roomy }) => ({ log: { gap: space.s12 }, line: { flexDirection: roomy ? 'column' : 'row', gap: roomy ? 0 : space.s12 }, when: roomy ? {} : sizes.when, grow: { flex: roomy ? undefined : 1 }, start: { alignSelf: 'flex-start', paddingHorizontal: 0 } }));
