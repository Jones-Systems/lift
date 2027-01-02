// Learning a movement by doing it: a short practice without weights, and a few things worth reading.
import { useState } from 'react';
import { View } from 'react-native';
import { movementById } from '../../../movements/data/movements';
import { answerFor, fits, helpFor, mayChoose, suitable, whyNot } from '../../core/care';
import { cuesFor, nameOf, plural, timesDone, todays } from '../../core/facts';
import { TODAY } from '../../core/dates';
import { useForm } from '../../core/store';
import type { Params } from '../../core/types';
import { Button, Empty, Icon, Note, Page, Row, Rows, Section, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Person, Pic } from '../../person';
import { Beside } from './Beside';
import { Cover } from './Cover';
import { useLearn } from './data';
import { sizes } from './tokens';

const reads: Record<string, { title: string; minutes: number; id: string; words: string[] }> = {
  start: { title: 'How heavy should it feel?', minutes: 1, id: 'goblet-squat', words: ['Pick a weight you could lift two or three more times when the set ends.', 'If your last reps look different from your first, go a little lighter next set. If you could easily keep going, add 5 lb next time.', 'Some days the same weight feels heavier. Sleep, food and stress all change it. Going lighter that day still counts.'] },
  brace: { title: 'Keeping your middle firm', minutes: 1, id: 'dead-bug', words: ['Breathe in so your ribs widen all the way around. Then firm up your middle, as if someone were about to nudge you.', 'Keep that feeling as you lower and lift. Breathe out on the harder half.', 'No need to suck your stomach in, or to hold your breath for a whole set.'] },
  rest: { title: 'Why rest days count', minutes: 1, id: 'glute-bridge', words: ['You get stronger between workouts, while your body repairs. Most people do well with a day between lifting days.', 'A walk, some stretching or a five minute session is fine on a rest day.'] },
};
export function Learn() {
  const { s, go } = useForm(), styles = useStyles(), { roomy, short } = useLook(), [k] = useLearn(), w = todays(s), ids = [...new Set([...(w && !w.done ? w.moves.map((m) => m.id) : []), ...s.favorites])].filter((id) => fits(s, id)), list = (ids.length ? ids : suitable(s).filter((m) => m.level === 1).map((m) => m.id)).slice().sort((a, b) => Number(!!helpFor(s, a)) - Number(!!helpFor(s, b)) || timesDone(s, a).length - timesDone(s, b).length).slice(0, 4), [first, ...rest] = list;
  return <Page testID="learn" title="Learn">
    {first ? <View style={styles.card}>{roomy ? null : <View style={styles.cardPerson}><Person id={first} /></View>}<View><Txt role="meta" tone="soft">{w?.moves.some((m) => m.id === first) && !w.done ? "In today's workout" : 'A good one to practice'}</Txt><Txt role="sectionTitle">{nameOf(first)}</Txt></View><Beside plain said={answerFor(s, first)} /><View style={styles.start}><Button icon="play" testID="practice-first" label={short ? 'Practice' : 'Practice, 2 minutes'} onPress={() => go('practice', { id: first })} /></View></View> : s.profile.onHold ? <Note kind="care" icon="shield-check" title="On hold for now">Check with a doctor before you practice. You can still read.</Note> : null}
    {rest.length ? <Section title="Or practice"><Rows>{rest.map((id) => <Row key={id} testID={`practice-${id}`} left={<Pic id={id} />} title={nameOf(id)} sub={helpFor(s, id) ?? movementById[id]?.everyday} onPress={() => go('practice', { id })} />)}</Rows></Section> : null}
    <Section title="Worth a minute"><Rows>{Object.entries(reads).map(([id, r]) => <Row key={id} testID={`read-${id}`} title={r.title} right={k.read.includes(id) ? 'Read' : undefined} onPress={() => go('article', { id })} />)}</Rows></Section>
    <Rows><Row icon="dumbbell" title="All movements" sub="Find one by name, body part or equipment" onPress={() => go('library')} /><Row icon="camera" testID="learn-form" title="Form review" sub="Film a set and see your own form" onPress={() => go('form-reviews')} /></Rows>
  </Page>;
}
export function Article({ p }: { p: Params }) {
  const { s, go, back } = useForm(), styles = useStyles(), [k, keep] = useLearn(), r = reads[p.id]; if (!r) return <Page title="Learn"><Empty title="This one isn't here" /></Page>;
  return <Page testID="article" title={r.title}><View style={styles.person}><Person id={r.id} /></View><View style={styles.words}>{r.words.map((x) => <Txt key={x}>{x}</Txt>)}</View>
    <View style={styles.words}>{fits(s, r.id) ? <Button kind="quiet" icon="play" label={`Practice: ${nameOf(r.id)}`} onPress={() => go('practice', { id: r.id })} /> : null}{k.read.includes(p.id) ? null : <Button kind="plain" icon="check" testID="article-done" label="I've read this" onPress={() => { back(); keep({ read: [...k.read, p.id] }); }} />}</View></Page>;
}

/** Watch it, take it a step at a time, then try a few slow ones. Nothing is logged. */
export function Practice({ p }: { p: Params }) {
  const { s, go, back } = useForm(), styles = useStyles(), [at, setAt] = useState(0), m = movementById[p.id]; if (!m) return <Cover testID="practice" tall><Empty title="This movement isn't in the library" action="Close" onAction={back} /></Cover>;
  if (!mayChoose(s, m.id)) return <Cover testID="practice" tall><Empty title="Leave this one for now" action="Close" onAction={back}>{s.profile.onHold ? 'Check with a doctor first.' : `${whyNot(s, m.id)}. It can wait.`}</Empty></Cover>;
  const steps = m.steps.length, last = at === steps + 1, amount = m.start.seconds ? 'Hold it for ten seconds' : m.perSide ? 'Try three slow ones on each side' : 'Try five slow ones';
  return <Cover testID="practice" id={m.id} where={`${at + 1} of ${steps + 2}`} onBack={at ? () => setAt(at - 1) : undefined} footer={last ? <><Button testID="practice-done" label="Done" onPress={back} /><Button small kind="plain" testID="practice-felt" label="Say how it felt" onPress={() => { back(); go('felt', { id: m.id, date: TODAY }); }} /></> : <Button testID="practice-next" label={at ? 'Next' : 'Show me the steps'} onPress={() => setAt(at + 1)} />}>
    {at === 0 ? <><Txt role="sectionTitle" accessibilityRole="header">{m.name}</Txt><Beside said={answerFor(s, m.id)} /><Txt>{m.everyday}</Txt><Txt tone="soft">{`${plural(steps, 'step')}, then a few slow tries. Use a light weight, or none.`}</Txt></>
      : last ? <><Txt role="sectionTitle" accessibilityRole="header">{amount}</Txt><Beside said={answerFor(s, m.id)} />{cuesFor(s, m.id).filter((x) => !x.hidden).slice(0, 3).map((x) => <View key={x.text} style={styles.cue}><Icon name="check" tone="action" box={size.iconSmall} /><Txt role="bodyStrong" style={styles.grow}>{x.text}</Txt></View>)}<Txt role="meta" tone="care">{m.care}</Txt></>
      : <View accessibilityLiveRegion="polite" style={styles.step}><Txt role="meta" tone="soft">{`Step ${at}`}</Txt><Txt role="sectionTitle">{m.steps[at - 1]}</Txt></View>}
  </Cover>;
}
const useStyles = makeStyles(({ c, short, roomy }) => ({
  card: { backgroundColor: c.stage, borderRadius: size.radius, padding: space.s20, gap: space.s16 }, /** Clear of the coach button on a small phone. */ start: { alignSelf: short ? 'flex-start' : 'stretch' }, cardPerson: { ...(short ? sizes.practiceShort : sizes.practice) }, person: { ...(short || roomy ? sizes.practice : sizes.view), borderRadius: size.radius, backgroundColor: c.stage, overflow: 'hidden' }, words: { gap: space.s16 }, cue: { flexDirection: 'row', gap: space.s12, alignItems: 'center' }, grow: { flex: 1 }, step: { gap: space.s4 },
}));
