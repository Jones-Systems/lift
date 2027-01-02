// A few minutes: pick the part of the body, how long, and what is around you. The person goes through it above, and Start stays put.
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { first as kept0, type Keep, type Minutes } from '../../whole/areas/snacks/keep';
import { ahead, minutesOf, sayShort, sayTime, shortOnes, whyNone } from '../../whole/areas/snacks/sessions';
import { plural } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, IconButton, Note, Segments, Slide, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useShowing } from '../../whole/place';
import { around, aroundFor, bodyParts, choices, few, type Around, type BodyPart } from '../shared/training/short';
import { useRounds } from '../shared/person/useRounds';
import { dayTitle } from './Days';
import { Leads, Part } from './Leads';
import { Way } from './More';
import { Lit, useStage } from './parts';
import { k, SAFE, sizes } from './tokens';

type Mine = Keep & { /** The part of the body. */ part: BodyPart; /** What someone has around them. */ has: Around };
const first: Mine = { ...kept0, minutes: 5, part: 'all', has: 'standing' };
/** One choice in a row that slides sideways. */
function Pills<T extends string>({ label, list, value, onPick, testID }: { label: string; list: readonly { id: T; label: string }[]; value: T; onPick: (id: T) => void; testID: string }) {
  const styles = useStyles();
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.out} contentContainerStyle={styles.slide}>{list.map((x) => <Tap key={x.id} role="radio" testID={`${testID}-${x.id}`} chosen={x.id === value} label={x.label} onPress={() => onPick(x.id)} style={[styles.pill, x.id === value && styles.pillOn]}><Txt role="bodyStrong" tone={x.id === value ? 'onAction' : 'ink'}>{x.label}</Txt></Tap>)}</ScrollView>;
}
export function Short(_: { p: Params }) {
  const { s, go, mine } = useForm(), { start } = useWorkout(), styles = useStyles(), { calm } = useLook(), showing = useShowing(), h = useStage(k.short), [kept, keep] = mine<Mine>('snacks', first), here = aroundFor(s, kept.part), has = here.includes(kept.has) ? kept.has : here[0], hold = s.profile.onHold, [still, setStill] = useState(false);
  const one = useMemo(() => (has ? few(s, { around: has, part: kept.part, minutes: kept.minutes, turn: kept.turn }) : null), [has, kept.minutes, kept.part, kept.turn, s]), moves = one?.moves ?? [], ids = moves.length ? moves.map((m) => m.id) : ['calf-raise'], { at, pick, beat } = useRounds(ids.length, showing && !calm && !still), choose = (patch: Partial<Mine>) => { pick(0); setStill(false); keep({ turn: 0, ...patch }); };
  const all = shortOnes(s), last = all[0], sum = ahead(kept.pace, kept.minutes), full = s.workouts[0]?.minutes ?? 30;
  return <Leads testID="snacks" mat={{ id: ids[at], h, top: SAFE.top, tags: moves.length > 0, head: sizes.glass.height, beat, onSwipe: ids.length > 1 ? (way) => { setStill(true); pick((at + way + ids.length) % ids.length); } : undefined, pose: moves.length ? 'plays' : 'stands' }}
    foot={hold || !one ? undefined : <View style={styles.begin}><Button testID="short-start" icon="play" label={s.live ? 'Back to your workout' : 'Start'} spoken={s.live ? undefined : `Start ${one.name}`} style={styles.grow} onPress={() => start(one)} />{!s.live && has && choices(s, { around: has, part: kept.part, minutes: kept.minutes, turn: 0 }) > moves.length ? <IconButton icon="repeat" testID="another" label="Show me another one" onPress={() => choose({ turn: kept.turn + 1 })} /> : null}</View>}>
    {hold ? <View style={styles.first}><Txt role="pageTitle" accessibilityRole="header">A few minutes</Txt><Note kind="care" icon="shield-check" title="Check with a doctor first">One of your health answers means it’s safest to ask before you start, even for a few minutes.</Note></View> : <View style={styles.first}>
      <Txt role="sectionTitle" accessibilityRole="header" testID="short-name">{one?.name ?? 'Nothing here fits today'}</Txt>
      <Pills label="Part of the body" testID="part" list={bodyParts} value={kept.part} onPick={(part) => choose({ part })} />
      <Segments label="How long" testID="minutes" options={([2, 3, 5] as const).map((n) => ({ id: `${n}` as `${Minutes}`, label: `${n} min` }))} value={`${kept.minutes}`} onChange={(n) => choose({ minutes: Number(n) as Minutes })} />
      {has ? <Pills label="What you have" testID="where" list={here.map((id) => ({ id, label: around[id].label }))} value={has} onPick={(x) => choose({ has: x })} /> : null}
      {one ? <Lit testID="short-moves" rows={moves.map((m) => ({ key: m.key, id: m.id, right: sayShort(m) }))} at={at} onPick={(i) => { setStill(true); pick(i); }} /> : <Txt>{whyNone(s)}</Txt>}</View>}
    {hold ? null : <Part title="They add up" testID="add-up"><View style={styles.pace}>{all.length ? <Txt digits>{`${plural(all.length, 'short session')} so far, ${plural(minutesOf(all), 'minute')} in all.`}</Txt> : null}<Txt testID="pace-words"><Txt role="bodyStrong" digits>{`${plural(kept.pace, 'time')} a week`}</Txt>{` is ${sayTime(sum.year)} a year. That’s like ${plural(Math.max(1, Math.round(sum.year / full)), 'full workout')}.`}</Txt><Slide testID="pace" label="Short sessions a week" value={kept.pace} min={1} max={14} step={1} say={(v) => `${v} a week`} onChange={(pace) => keep({ pace })} /></View></Part>}
    <View>{last ? <Way icon="rotate-ccw" testID="last-short" title={last.name} sub={`Your last one. ${dayTitle(last.date)}, ${plural(last.minutes, 'minute')}`} onPress={() => go('session', { id: last.id })} /> : null}<Way icon="person-standing" testID="to-week" title="Your week by body part" onPress={() => go('week-body')} /><Way icon="bell" testID="to-reminders" title="Remind me to take one" sub={kept.snack ? 'On' : 'Off'} onPress={() => go('reminders')} /></View>
  </Leads>;
}
const useStyles = makeStyles(({ c }) => ({ grow: { flex: 1 }, first: { gap: space.s12 }, out: { marginHorizontal: -size.gutter }, slide: { paddingHorizontal: size.gutter, gap: space.s8 }, pill: { ...sizes.pill, justifyContent: 'center', paddingHorizontal: space.s16, backgroundColor: c.quiet }, pillOn: { backgroundColor: c.action }, begin: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, pace: { gap: space.s8 } }));
