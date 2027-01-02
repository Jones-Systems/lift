// A few minutes, wherever you are. The person goes through the whole thing above, and Start is always in the same place.
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { first, type Minutes } from '../../whole/areas/snacks/keep';
import { ahead, choicesFor, minutesOf, NUMBER, places, sayShort, sayTime, shortFor, shortOnes, wheres, whyNone } from '../../whole/areas/snacks/sessions';
import { dayTitle } from './Days';
import { plural } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, IconButton, Note, Segments, Slide, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useShowing } from '../../whole/place';
import { useRounds } from '../shared/person/useRounds';
import { Leads, Part } from './Leads';
import { Way } from './More';
import { Lit, Numbers, useStage } from './parts';
import { k, SAFE, sizes } from './tokens';

export function Short(_: { p: Params }) {
  const { s, go, mine } = useForm(), { start } = useWorkout(), styles = useStyles(), { calm } = useLook(), showing = useShowing(), h = useStage(k.move), [kept, keep] = mine('snacks', first), here = wheres(s), where = here.includes(kept.where) ? kept.where : here[0], hold = s.profile.onHold, [still, setStill] = useState(false);
  const one = useMemo(() => shortFor(s, { where, minutes: kept.minutes, turn: kept.turn }), [kept.minutes, kept.turn, s, where]), moves = one?.moves ?? [], ids = moves.length ? moves.map((m) => m.id) : ['calf-raise'], { at, pick, beat } = useRounds(ids.length, showing && !calm && !still), choose = (patch: Partial<typeof kept>) => { pick(0); setStill(false); keep(patch); };
  const all = shortOnes(s), last = all[0], sum = ahead(kept.pace, kept.minutes), full = s.workouts[0]?.minutes ?? 30;
  return <Leads testID="snacks" mat={{ id: ids[at], h, top: SAFE.top, tags: moves.length > 0, head: sizes.glass.height, beat, pose: moves.length ? 'plays' : 'stands' }}>
    <View style={styles.first}>
      <View accessibilityRole="radiogroup" accessibilityLabel="Where you are" style={styles.where}>{here.map((w) => <Tap key={w} role="radio" testID={`where-${w}`} chosen={w === where} label={places[w].label} onPress={() => choose({ where: w, turn: 0 })} style={styles.tab}><Txt role={w === where ? 'bodyStrong' : 'body'} tone={w === where ? 'ink' : 'soft'}>{places[w].label}</Txt><View style={[styles.under, w === where && styles.underOn]} /></Tap>)}</View>
      {hold ? <Note kind="care" icon="shield-check" title="Check with a doctor first">One of your health answers means it’s safest to ask before you start, even for a few minutes.</Note> : !one ? <><Txt role="pageTitle" accessibilityRole="header">Nothing here fits today</Txt><Txt>{whyNone(s)}</Txt></> : <>
        <Txt role="pageTitle" accessibilityRole="header" testID="short-name">{`${NUMBER[kept.minutes]} minutes ${places[where].at}`}</Txt>
        <Segments label="How long" testID="minutes" options={([2, 3, 5] as const).map((n) => ({ id: `${n}` as `${Minutes}`, label: `${n} min` }))} value={`${kept.minutes}`} onChange={(n) => choose({ minutes: Number(n) as Minutes, turn: 0 })} />
        <View style={styles.begin}><Button testID="short-start" icon="play" label={s.live ? 'Back to your workout' : 'Start'} spoken={s.live ? undefined : `Start ${one.name}`} style={styles.grow} onPress={() => start(one)} />{!s.live && choicesFor(s, where) > moves.length ? <IconButton icon="repeat" testID="another" label="Show me another one" onPress={() => choose({ turn: kept.turn + 1 })} /> : null}</View>
        <Lit testID="short-moves" rows={moves.map((m) => ({ key: m.key, id: m.id, right: sayShort(m) }))} at={at} onPick={(i) => { setStill(true); pick(i); }} /></>}
    </View>
    {all.length ? <Part title="They add up" testID="add-up"><Numbers list={[{ n: `${all.length}`, of: all.length === 1 ? 'short session' : 'short sessions' }, { n: `${minutesOf(all)}`, of: 'minutes so far' }]} /></Part> : null}
    {hold ? null : <Part title={all.length ? undefined : 'They add up'}><View style={styles.pace}><Txt testID="pace-words"><Txt role="bodyStrong" digits>{`${plural(kept.pace, 'time')} a week`}</Txt>{` is ${sayTime(sum.year)} a year. That’s like ${plural(Math.max(1, Math.round(sum.year / full)), 'full workout')}.`}</Txt><Slide testID="pace" label="Short sessions a week" value={kept.pace} min={1} max={14} step={1} say={(v) => `${v} a week`} onChange={(pace) => keep({ pace })} /></View></Part>}
    <View>{last ? <Way icon="rotate-ccw" testID="last-short" title={last.name} sub={`Your last one. ${dayTitle(last.date)}, ${plural(last.minutes, 'minute')}`} onPress={() => go('session', { id: last.id })} /> : null}<Way icon="person-standing" testID="to-week" title="Your week by body part" sub="See what could use a little more" onPress={() => go('week-body')} /><Way icon="bell" testID="to-reminders" title="Remind me to take one" sub={kept.snack ? 'On' : 'Off'} onPress={() => go('reminders')} /></View>
  </Leads>;
}
const useStyles = makeStyles(({ c }) => ({ grow: { flex: 1 }, first: { gap: space.s12 }, where: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s24 }, tab: { minHeight: size.target, justifyContent: 'center' }, under: { position: 'absolute', left: 0, right: 0, bottom: space.s4, ...sizes.tabLine }, underOn: { backgroundColor: c.action }, begin: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, pace: { gap: space.s8 } }));
