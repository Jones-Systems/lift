// Body and health. One sentence says how the body is, and anything sore is a line with three places on it: resting, lighter, back to normal.
// A doctor comes before anything else when that is the answer.
import { View } from 'react-native';
import { due, keptOf, quietFor } from '../../whole/areas/body/plan';
import { spotLine } from '../../whole/areas/body/Spot';
import { limitIds, limits, limitWord, soreSpots, titlePlace, yourPlace } from '../../whole/core/care';
import { longDay, sayDay, shortDate } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import { inUnits, keepsWeight, weightsOf } from '../../whole/core/weights';
import { Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Aside, Places } from './big';
import { Plain } from './lines';
import { Act, Leaf, Link, Links, Row, Rule, Serif } from './parts';
import { hair, k, line } from './tokens';

const stages = [{ id: '0', label: 'Resting it' }, { id: '1', label: 'Lighter' }, { id: '2', label: 'Back to normal' }] as const;
export function Body() {
  const { s, go } = useForm(), styles = useStyles(), { short, roomy } = useLook(), kept = keptOf(s), spots = soreSpots(s), list = keepsWeight(s) ? weightsOf(s) : [], last = list[0], units = s.profile.units, back = [...list].slice(0, 10).reverse(), hard = limitIds.filter((x) => limitWord(s, x)), hold = s.profile.onHold, quiet = quietFor(s), names = spots.map(yourPlace), many = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
  const title = hold ? 'Your workouts are waiting' : kept.away ? 'You’re taking a break' : spots.length ? `Going easy on ${many}` : kept.other ? 'Something is sore' : quiet ? 'Ready to start again?' : 'Nothing is sore';
  return <Leaf testID="body" flush head={<View style={styles.head}><Serif as={title.length > 28 || short || roomy ? 'titleShort' : 'count'} cap={1.15} accessibilityRole="header">{title}</Serif>{hold ? <Txt>See someone first, then tell us what they said. Your plan is kept.</Txt> : kept.away ? <Txt>{`Since ${longDay(kept.away.since)}. Come back when you’re ready.`}</Txt> : quiet && !spots.length ? <Txt>{`${quiet} days off is fine. We’ll ease you in.`}</Txt> : null}
      {hold ? <Act testID="see-hold" label="What to do" onPress={() => go('safety')} /> : kept.away ? <Act testID="see-away" label="Come back from my break" onPress={() => go('unwell')} /> : quiet && !spots.length ? <Act testID="start-again" label="Start again, gently" onPress={() => go('unwell', { back: '1' })} /> : null}</View>}>
    {spots.length ? <View><Rule ink />{spots.map((x) => <Tap key={x.id} testID={`spot-${x.place}`} label={`${titlePlace(x)}. ${spotLine(x)}`} onPress={() => go('spot', { spot: x.id })} style={styles.spot}><Serif as="cue" cap={1.3}>{titlePlace(x)}</Serif>{x.feel === 'careful' || x.feel === 'wait' ? <Txt tone="care">{spotLine(x)}</Txt> : <Places options={stages} at={x.stage ? '1' : '0'} />}{due(x) ? <Txt role="bodyStrong" tone="action">{`How is ${yourPlace(x)} today?`}</Txt> : null}</Tap>)}</View> : null}
    <View style={styles.two}><Act kind={spots.length || hold || kept.away ? 'line' : 'main'} testID="tell-sore" label={spots.length ? 'Something else is sore' : 'Something is sore'} onPress={() => go('sore')} />{hold || kept.away ? null : <Links><Link testID="go-unwell" label="I don’t feel well" onPress={() => go('unwell')} /></Links>}</View>
    <Aside tone="stop" testID="urgent"><Tap testID="go-help" label="When to get help. Chest pain, fainting, trouble breathing" onPress={() => go('get-help')} style={styles.help}><Serif as="name" tone="stop">When to get help</Serif><Txt>Chest pain, fainting, trouble breathing</Txt></Tap></Aside>
    {last ? <View style={styles.part}><Rule ink /><Tap testID="go-health" label={`Body weight, ${inUnits(last.lb, units)} ${units}, ${sayDay(last.date)}. Health numbers`} onPress={() => go('health')} style={[styles.weight, roomy && styles.tall]}><View><View style={styles.number}><Serif as={short ? 'title' : 'count'} cap={1.1} digits>{`${inUnits(last.lb, units)}`}</Serif><Txt>{units}</Txt></View><Txt tone="soft">{sayDay(last.date)}</Txt></View>{back.length > 2 ? <View style={styles.grow}><Plain values={back.map((x) => inUnits(x.lb, units))} high={k.corner / 2} least={10} label={`Body weight since ${shortDate(back[0].date)}`} /></View> : null}</Tap></View> : <View style={styles.part}><Row testID="go-health" serif={false} title="Health numbers" sub="Only what you choose to keep" onPress={() => go('health')} /></View>}
    <View style={styles.part}><Rule ink /><View style={styles.hard}><Txt role="bodyStrong">What we leave out, or help with</Txt>{hard.length || kept.avoid ? <>{hard.map((x) => <View key={x} style={styles.limit}><Serif as="name" style={styles.grow}>{limits[x].name}</Serif><Txt role="meta" tone="soft">{limitWord(s, x) === 'cant' ? 'Left out' : limitWord(s, x) === 'help' ? 'With help' : 'Only if you ask'}</Txt></View>)}{kept.avoid ? <Txt>{`Told to avoid: ${kept.avoid}`}</Txt> : null}</> : <Txt tone="soft">Nothing yet. Like kneeling, or reaching up.</Txt>}<Links><Link testID="go-limits" label={hard.length ? 'Change' : 'Tell us what is hard'} spoken="What is hard for you" onPress={() => go('limits')} /><Link testID="go-safety" label="Safety questions" onPress={() => go('safety')} /></Links></View></View></Leaf>;
}
const useStyles = makeStyles(() => ({
  grow: { flex: 1, minWidth: 0 }, head: { gap: space.s12 }, tall: { flexDirection: 'column', alignItems: 'stretch' }, spot: { gap: space.s4, paddingVertical: space.s12, borderBottomWidth: line.thin, borderBottomColor: hair }, two: { gap: space.s8, paddingVertical: space.s16 }, help: { minHeight: k.tap, justifyContent: 'center' }, part: { paddingTop: space.s24 }, weight: { flexDirection: 'row', alignItems: 'center', gap: space.s24, paddingTop: space.s12 }, number: { flexDirection: 'row', alignItems: 'baseline' as const, gap: space.s8 }, hard: { gap: space.s4, paddingTop: space.s12 }, limit: { minHeight: k.small, flexDirection: 'row', alignItems: 'center', gap: space.s12, borderBottomWidth: line.thin, borderBottomColor: hair },
}));
