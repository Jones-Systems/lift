// When to get help. Reading it changes nothing; saying it is happening puts workouts away until someone has been seen.
import { View } from 'react-native';
import { useForm } from '../../core/store';
import type { Params } from '../../core/types';
import { Button, Note, Page, Row, Rows, Section, Stack, Tap, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { putAway } from './plan';
import { signById, signs, urgencyTitle, wholeBody, type Urgency } from './signs';
import { Steps } from './Sore';

export function Help({ p }: { p: Params }) { const sign = signById(p.sign); return sign ? <Now sign={sign} done={!!p.now} /> : <List />; }

/** Back to the list when it is underneath. Coach opens a sign by itself, so then the list opens. */
export function useAllSigns() {
  const { s, go, back } = useForm(), under = [...s.nav.stacks[s.nav.tab], ...s.nav.covers].at(-2);
  return () => { if (under?.name === 'get-help' && !under.p.sign) back(); else go('get-help'); };
}
/** On a small phone, or with large text, the way to call comes before the words, so it is in view from the start. */
export function useCallFirst() { const { short, roomy } = useLook(); return short || roomy; }
function Call() {
  const { say } = useForm(), styles = useStyles();
  return <Tap testID="call" label="Call 911" onPress={() => say('This sample doesn’t place calls.')} style={styles.call}><Txt role="button" tone="onAction">Call 911</Txt></Tap>;
}
function List() {
  const { go } = useForm(), styles = useStyles(), first = useCallFirst(), some = (of: Urgency) => signs.filter((x) => x.urgency === of && !x.only);
  return <Page testID="get-help" title="When to get help">
    {first ? <Call /> : null}<View style={styles.card}><Txt role="sectionTitle" tone="stop" accessibilityRole="header">Call 911 now for</Txt>
      <Stack gap="s8">{wholeBody.map((x) => <View key={x} style={styles.line}><Txt tone="stop" aria-hidden>•</Txt><Txt style={styles.grow}>{signById(x)!.name}</Txt></View>)}</Stack>
      {first ? null : <Call />}<Button kind="quiet" testID="happening" label="This is happening to me" onPress={() => go('get-help', { sign: 'heart' })} /><Txt role="meta">Outside the US, call your local emergency number. Don’t drive yourself.</Txt></View>
    {([['help', 'Get medical help right away'], ['today', 'See someone today'], ['soon', 'See someone soon']] as const).filter(([of]) => some(of).length).map(([of, title]) => <Section key={of} title={title}><Rows>{some(of).map((x) => <Row key={x.id} testID={`help-${x.id}`} title={of === 'help' && x.id === 'severe' ? 'Sudden or severe pain' : x.id === 'sharp' ? 'New, sharp pain' : x.name.replace('Wakes me', 'Pain that wakes you')} onPress={() => go('get-help', { sign: x.id })} />)}</Rows></Section>)}
    <Txt tone="soft">Form can’t tell you what’s wrong. It can leave things out until you know.</Txt>
  </Page>;
}
function Now({ sign, done }: { sign: NonNullable<ReturnType<typeof signById>>; done: boolean }) {
  const { s, go, set } = useForm(), list = useAllSigns(), first = useCallFirst(), all = sign.waits === 'all', held = s.profile.onHold && (done || all), call = sign.urgency === 'now' || sign.urgency === 'help' ? <Call /> : null;
  return <Page testID="help-now" title={urgencyTitle[sign.urgency]}>
    <Stack gap="s16">{first ? call : null}<Steps of={sign.steps} />{first ? null : call}</Stack>
    {all ? held ? <Note kind="care" icon="shield-check" title="Your workouts are put away">They stay that way until you tell us you’ve been seen, even if you feel better. Everything you logged is saved.</Note>
      : <Section title="Is this you, now?"><Txt tone="soft">We’ll save what you’ve logged and put your workouts away until you’ve been seen.</Txt><Button kind="stop" testID="put-away" label="Yes, put my workouts away" onPress={() => set((f) => putAway(f, { from: 'sign', items: [sign.id] }, Date.now()))} /></Section> : sign.id === 'fever' ? null
      : <Rows><Row icon="heart" testID="help-where" title="Show us where it is" sub="We’ll leave it alone until someone has looked" onPress={() => go('sore')} /></Rows>}
    {held ? <Rows><Row testID="to-hold" icon="clipboard-list" title="What to ask, and what’s still open" onPress={() => go('safety')} /></Rows> : null}
    {held ? null : <Button kind="quiet" label="All the signs" testID="all-signs" onPress={list} />}
  </Page>;
}
const useStyles = makeStyles(({ c }) => ({ card: { backgroundColor: c.stopSoft, borderRadius: size.card, padding: space.s20, gap: space.s16 }, line: { flexDirection: 'row', gap: space.s12 }, grow: { flex: 1 }, call: { minHeight: size.button, borderRadius: size.radius, backgroundColor: c.stop, flexDirection: 'row', gap: space.s8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s20 } }));
