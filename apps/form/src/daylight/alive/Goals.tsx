// Goals from real life. Each one is a wide section with three steps going up: not now, with effort, easy. The step someone is on is
// green, and a tap on another one moves it.
import { Animated, View } from 'react-native';
import { answerOf, canOffer, canTry, dropGoal, everything, feelName, feltOf, nextCheckIn, pickGoal, placeName, places, putAt, thingOf, upToThem, useLearn, type Place, type Thing } from '../../whole/areas/learn/data';
import { sayStory } from '../../whole/areas/learn/numbers';
import { helpFor, suitable } from '../../whole/core/care';
import { sayDay, shortDate, TODAY } from '../../whole/core/dates';
import { nameOf, plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { wash } from '../shared/tokens';
import { Band, Scroll, useGrow, type Tone } from './alive';
import { Lead } from './Lead';
import { Line } from './Lines';
import { gutter, k, sizes } from './tokens';
import { Act, Choose, Head, Pad, Word } from './words';

const TONES: readonly Tone[] = ['leaf', 'aqua', 'sun'], RHYTHM = [{ id: '14', label: 'Every 2 weeks' }, { id: '28', label: 'Every month' }, { id: '0', label: 'Off' }] as const;
/** Three steps going up. The one someone is on is filled. */
export function Climb({ value, was, onPick, testID }: { value?: Place; /** Where it was when it became a goal. */ was?: Place; /** Missing when it only shows. */ onPick?: (x: Place) => void; testID: string }) {
  const styles = useStyles(), { roomy } = useLook();
  return <View accessibilityRole={onPick ? 'radiogroup' : undefined} accessibilityLabel="How it is for you now" style={styles.climb}>{places.map((x, i) => <Step key={x.id} i={i} id={x.id} label={roomy ? x.label.replace('With effort', 'Effort') : x.label} on={x.id === value} under={!value || places.findIndex((y) => y.id === value) > i} began={was === x.id && was !== value} testID={`${testID}-${x.id}`} onPress={onPick ? () => onPick(x.id) : undefined} />)}</View>;
}
function Step({ i, label, on, under, began, onPress, testID }: { i: number; id: Place; label: string; on: boolean; under: boolean; began: boolean; onPress?: () => void; testID: string }) {
  const styles = useStyles(), { c, narrow, roomy } = useLook(), at = useGrow({ after: i * 110, lasts: k.move }), high = (roomy ? k.climbLarge : k.climb) + i * k.climbStep;
  const words = <><Txt role="bodyStrong" tone={on ? 'onAction' : 'ink'} maxFontSizeMultiplier={1.4}>{label}</Txt>{began && !roomy ? <Txt role="caption" tone="soft" maxFontSizeMultiplier={1.1} numberOfLines={1}>{narrow ? 'At first' : 'You began here'}</Txt> : null}</>;
  return <Animated.View style={[styles.step, { height: at.interpolate({ inputRange: [0, 1], outputRange: [size.target, high] }), backgroundColor: on ? c.action : under ? wash.leafDeep : c.panel }]}>{onPress ? <Tap role="radio" chosen={on} testID={testID} label={`${label}${began ? '. Where you began' : ''}`} onPress={onPress} style={styles.stepTap}>{words}</Tap> : <View testID={testID} accessible accessibilityLabel={`${label}${on ? '. You are here' : ''}`} style={styles.stepTap}>{words}</View>}</Animated.View>;
}
export function Goals(_: { p: Params }) {
  const { s, go } = useForm(), styles = useStyles(), [kept, keep] = useLearn(), goals = kept.goals.flatMap((id) => thingOf(kept, id) ?? []), due = nextCheckIn(s, kept), open = everything(kept).filter((t) => !kept.goals.includes(t.id) && !kept.reached.some((r) => r.id === t.id)), rest = open.filter((t) => canOffer(s, t) && kept.where[t.id] !== 'easy'), theirs = open.filter((t) => upToThem(s, t)), hold = s.profile.onHold;
  const move = (t: Thing, x: Place) => { if (x !== kept.where[t.id]) keep(putAt(kept, t.id, x), x === 'easy' ? `${t.name}: you can do this now.` : `Moved to ${placeName(x).toLowerCase()}.`); };
  if (!Object.keys(kept.where).length) return <Scroll testID="goals"><Lead tone="sun" title="What should get easier?" line="Pick a few everyday things, like getting up from a low chair. Then watch them move."><Act testID="goals-start" label="Choose goals" onPress={() => go('sort-goals')} /></Lead></Scroll>;
  return <Scroll testID="goals"><Lead tone="sun" title="In real life" number={goals.length} unit={goals.length === 1 ? 'thing getting easier' : 'things getting easier'} line={hold ? 'Check with a doctor first. Your goals wait here.' : kept.reached.length ? `${plural(kept.reached.length, 'thing')} already easy.` : undefined}>{due && !hold ? <Act small testID="check-in-go" label={due <= TODAY ? 'How do they feel now?' : 'Check in now'} right={due <= TODAY ? undefined : `Next ${shortDate(due)}`} onPress={() => go('check-in')} /> : null}</Lead>
    {goals.map((t, i) => { const said = answerOf(s, t); return <Band key={t.id} id={t.id} testID={`goal-band-${t.id}`} tone={TONES[i % TONES.length]} first={i === 0}><View style={styles.goal}><Tap testID={`goal-${t.id}`} label={`${t.name}. ${placeName(kept.where[t.id] ?? 'effort')}. Open it`} onPress={() => go('goal', { id: t.id })} style={styles.name}><Pic id={t.move} box={sizes.pic} plain playing={false} /><View style={styles.grow}><Txt role="sectionTitle">{t.name}</Txt>{said.is === 'never' ? <Txt role="meta" tone="care">{`Waiting for now. ${said.why}`}</Txt> : null}</View><Icon name="chevron-right" tone="action" box={size.iconSmall} /></Tap><Climb testID={`at-${t.id}`} value={kept.where[t.id] ?? 'effort'} was={kept.began[t.id]?.place} onPick={(x) => move(t, x)} /></View></Band>; })}
    {kept.reached.length ? <Band id="reached"><Pad tight><Head>You can do these now</Head><View>{kept.reached.flatMap((r) => { const t = thingOf(kept, r.id); return t ? [<Line key={r.id} testID={`reached-${r.id}`} icon="circle-check" title={t.name} sub={`Easy since ${shortDate(r.date)}`} onPress={() => go('goal', { id: t.id })} />] : []; })}</View></Pad></Band> : null}
    {rest.length || theirs.length ? <Band id="rest"><Pad tight><Head>More to pick from</Head><View>{[...rest, ...theirs].map((t) => <Line key={t.id} testID={`pick-${t.id}`} title={t.name} sub={rest.includes(t) ? (kept.where[t.id] ? placeName(kept.where[t.id]) : undefined) : answerOf(s, t).why} right={<Icon name="plus" tone="action" />} onPress={() => keep(pickGoal(kept, t.id), `${t.name} is a goal now.`)} />)}</View></Pad></Band> : null}
    <Band id="how" tone="leaf"><Pad tight><Head>Ask me how it feels</Head><Choose testID="every" label="How often" options={RHYTHM} value={`${kept.every}` as '14'} onChange={(x) => keep({ every: Number(x), notBefore: undefined })} /><View style={styles.ways}><Word testID="goal-own" icon="plus" label="Add your own" onPress={() => go('own-goal')} /><Word testID="sort-again" icon="repeat" label="Sort them again" onPress={() => go('sort-goals')} /></View></Pad></Band>
  </Scroll>;
}
export function Goal({ p }: { p: Params }) {
  const { s, go, back } = useForm(), styles = useStyles(), [kept, keep] = useLearn(), t = thingOf(kept, p.id) ?? everything(kept)[0], now = kept.where[t.id] ?? 'effort', on = kept.goals.includes(t.id), won = kept.reached.find((r) => r.id === t.id), log = feltOf(kept, t.id), can = canTry(s, t), began = kept.began[t.id], builds = [...new Set([t.move, ...t.helps])].filter((id) => suitable(s).some((m) => m.id === id)).slice(0, 3);
  return <Scroll testID="goal"><Lead tone="sun" title={t.name} line={won ? `Easy since ${shortDate(won.date)}` : on && began ? `A goal since ${shortDate(began.date)}` : undefined} right={on ? <Word testID="goal-drop" label="Take it off" spoken="Take it off your goals" onPress={() => { back(); keep(dropGoal(kept, t.id), `${t.name} is off your goals.`); }} /> : undefined} />
    <Band id="at" first tone="sun"><View style={styles.goal}><Climb testID="place" value={now} was={began?.place} onPick={(x) => { if (x !== now) keep(putAt(kept, t.id, x), x === 'easy' ? `${t.name}: you can do this now.` : `Moved to ${placeName(x).toLowerCase()}.`); }} /></View></Band>
    <Band id="do" first><Pad tight>{!can ? <Txt tone="care">{s.profile.onHold ? 'Check with a doctor first. This waits for you.' : `${answerOf(s, t).why}. It can wait until you feel ready.`}</Txt> : on ? <Act testID="goal-check" label="Try it and say how it feels" onPress={() => go('check-in', { id: t.id })} /> : won ? null : <Act testID="goal-pick" label="Make this a goal" onPress={() => keep(pickGoal(kept, t.id), `${t.name} is a goal now.`)} />}
      {builds.length ? <><Head>What builds it</Head><View>{builds.map((id) => <Line key={id} testID={`helps-${id}`} left={<Pic id={id} box={sizes.pic} plain playing={false} />} title={nameOf(id)} sub={helpFor(s, id) ?? (s.sessions.some((x) => x.moves.some((m) => m.id === id)) ? sayStory(s, id) : undefined)} onPress={() => go('movement', { id })} />)}</View></> : null}</Pad></Band>
    {log.length ? <Band id="log" tone="leaf"><Pad tight><Head>How it has felt</Head><View>{log.map((x) => <Line key={x.id} title={x.feel ? feelName(x.feel) : x.place ? placeName(x.place) : 'Noted'} sub={[sayDay(x.date), x.words].filter(Boolean).join('. ')} right={<Word testID={`forget-${x.id}`} label="Delete" spoken={`Delete the note from ${sayDay(x.date)}`} onPress={() => keep({ felt: kept.felt.filter((y) => y !== x) }, 'Note deleted.')} />} />)}</View></Pad></Band> : null}
  </Scroll>;
}
const useStyles = makeStyles(() => ({
  grow: { flex: 1, minWidth: 0 }, goal: { paddingTop: space.s12 }, name: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: gutter }, climb: { flexDirection: 'row', alignItems: 'flex-end' }, step: { flex: 1, overflow: 'hidden' }, stepTap: { flex: 1, paddingTop: space.s12, paddingHorizontal: space.s12 }, ways: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s24 },
}));
