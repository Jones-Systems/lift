// A few minutes, as one green page: the minutes in huge numbers with the person doing it in front, and three choices under them.
// Further down, what a few of them a week add up to.
import { useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { first as start0, type Keep, type Minutes } from '../../whole/areas/snacks/keep';
import { ahead, minutesOf, sayShort, sayTime, shortOnes, whyNone } from '../../whole/areas/snacks/sessions';
import { shortDate } from '../../whole/core/dates';
import { nameOf, plural } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Slide, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useShowing, useSpot } from '../../whole/place';
import { useRounds } from '../shared/person/useRounds';
import { around, aroundFor, bodyParts, choices, few, type Around, type BodyPart } from '../shared/training/short';
import { Band, Scroll } from './alive';
import { Hero } from './Hero';
import { Lead } from './Lead';
import { Line } from './Lines';
import { gutter, k, sizes } from './tokens';
import { Top } from './Top';
import { Act, Choose, Count, Head, Pad, Word } from './words';
import { big } from './tokens';

type Mine = Keep & { part: BodyPart; around?: Around };
const LONG = [{ id: '2', label: '2 min' }, { id: '3', label: '3 min' }, { id: '5', label: '5 min' }] as const;
export function Short(_: { p: Params }) {
  const { s, go, mine } = useForm(), { start } = useWorkout(), styles = useStyles(), { calm, short, roomy } = useLook(), { height: H } = useWindowDimensions(), { top } = useSpot(), [under, setUnder] = useState(0), /** On a small phone the person takes what the choices and Start leave. */ fit = short || roomy ? { free: H - top - k.line - k.tabs - k.tabsLow, under } : undefined, showing = useShowing(), [kept, keep] = mine<Mine>('snacks', { ...start0, part: 'all' }), parts = bodyParts.filter((x) => aroundFor(s, x.id).length), part = parts.some((x) => x.id === kept.part) ? kept.part : 'all', here = aroundFor(s, part), wish = kept.around ?? kept.where, at = here.includes(wish) ? wish : here[0];
  const one = useMemo(() => (at ? few(s, { around: at, part, minutes: kept.minutes, turn: kept.turn }) : null), [at, kept.minutes, kept.turn, part, s]), moves = one?.moves ?? [], rounds = useRounds(moves.length, showing && !calm), m = moves[rounds.at], choose = (patch: Partial<Mine>) => { rounds.pick(0); keep({ turn: 0, ...patch }); };
  const all = shortOnes(s), last = all[0], sum = ahead(kept.pace, kept.minutes), hours = Math.max(1, Math.round(sum.year / 60));
  if (s.profile.onHold) return <Scroll testID="snacks"><Lead tone="sun" title="A few minutes" line="One of your health answers means it’s safest to ask a doctor before you start, even for a few minutes."><Act small kind="quiet" on="fresh" testID="to-hold" label="What to do" onPress={() => go('safety')} /></Lead></Scroll>;
  return <Scroll testID="snacks">
    <Band id="top" tone="green" first person><Top on="white" right={one && at && choices(s, { around: at, part, minutes: kept.minutes, turn: 0 }) > moves.length ? <Word testID="another" tone="onAction" icon="repeat" label="Another one" onPress={() => { rounds.pick(0); keep({ turn: kept.turn + 1 }); }} /> : <View />} />
      {one && m ? <Hero tone="onAction" title={nameOf(m.id)} life={sayShort(m)} number={kept.minutes} unit="minutes" id={m.id} beat={rounds.beat} again={`${kept.minutes}`} rest={k.shortChoices[1]} fit={fit} onSwipe={moves.length > 1 ? (way) => rounds.pick((rounds.at + way + moves.length) % moves.length) : undefined} onPerson={() => go('movement', { id: m.id })} /> : <View style={styles.none}><Txt tone="onAction" role="sectionTitle">Nothing here fits today</Txt><Txt tone="onAction">{whyNone(s)}</Txt></View>}
      <View onLayout={(e) => setUnder(Math.round(e.nativeEvent.layout.height))}><View style={styles.choices}><View style={roomy ? null : styles.inset}><Choose run={roomy} testID="minutes" tone="green" label="How long" options={LONG} value={`${kept.minutes}`} onChange={(n) => choose({ minutes: Number(n) as Minutes })} /></View>
        <Choose run testID="part" tone="green" label="Part of the body" options={parts} value={part} onChange={(x) => choose({ part: x })} />
        {at ? <Choose run testID="where" tone="green" label="What you have" options={here.map((id) => ({ id, label: around[id].label }))} value={at} onChange={(x) => choose(x === 'weights' ? { around: x } : { around: x, where: x })} /> : null}</View>
      {one ? <View style={styles.start}><Act on="green" testID="short-start" icon="play" label={s.live ? 'Back to your workout' : 'Start'} spoken={s.live ? undefined : `Start ${one.name}`} onPress={() => start(one)} /></View> : null}</View></Band>
    {moves.length > 1 ? <Band id="moves" first testID="short-moves">{moves.map((x, i) => <Tap key={x.key} testID={`short-move-${i}`} chosen={i === rounds.at} label={`${nameOf(x.id)}. ${sayShort(x)}`} onPress={() => rounds.pick(i)} style={styles.move}><Txt role="bodyStrong" tone={i === rounds.at ? 'action' : 'ink'} style={styles.grow}>{nameOf(x.id)}</Txt><Txt role="meta" tone="soft">{sayShort(x)}</Txt></Tap>)}</Band> : null}
    <Band id="sum" tone="sun" testID="add-up"><Pad tight><Head>They add up</Head><View style={[styles.base, roomy && styles.tall]}><Count to={hours} as={big.large} cap={1} /><Txt role="sectionTitle" style={styles.shrink}>{`${hours === 1 ? 'hour' : 'hours'} a year`}</Txt></View><Txt>{`${plural(kept.pace, 'short session')} a week, ${plural(kept.minutes, 'minute')} each.`}</Txt><Slide testID="pace" label="Short sessions a week" value={kept.pace} min={1} max={14} step={1} say={(v) => `${v} a week`} onChange={(pace) => keep({ pace })} />
      {all.length ? <Txt tone="soft">{`So far: ${plural(all.length, 'session')}, ${sayTime(minutesOf(all))} in all.`}</Txt> : null}</Pad></Band>
    <Band id="more"><Pad tight><View>{last ? <Line testID="last-short" icon="rotate-ccw" title={last.name} sub={`Your last one, ${shortDate(last.date)}`} onPress={() => go('session', { id: last.id })} /> : null}<Line testID="to-week" icon="person-standing" title="Your week by body part" onPress={() => go('week-body')} /><Line testID="to-reminders" icon="bell" title="Remind me to take one" sub={kept.snack ? 'On' : 'Off'} onPress={() => go('reminders')} /></View></Pad></Band>
  </Scroll>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, shrink: { flexShrink: 1 }, none: { paddingHorizontal: gutter, paddingVertical: space.s32, gap: space.s8 }, choices: { paddingTop: space.s4 }, inset: { paddingHorizontal: gutter }, start: { paddingHorizontal: gutter, paddingTop: space.s4, paddingBottom: space.s8 }, base: { flexDirection: 'row', alignItems: 'baseline', gap: space.s12 }, tall: { flexDirection: 'column' },
  move: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.s12, minHeight: size.target, paddingHorizontal: gutter, paddingVertical: space.s8, borderBottomWidth: sizes.hair, borderBottomColor: c.line },
}));
