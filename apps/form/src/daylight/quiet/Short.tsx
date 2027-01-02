// A few minutes. How many stands down the side of the person, as large as it is long; then the part of the body and what there is to use, and
// each movement as it comes. The name that is on grows, as on Today.
import { useMemo, useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { first as kept0, type Keep, type Minutes } from '../../whole/areas/snacks/keep';
import { ahead, minutesOf, sayShort, sayTime, shortOnes, whyNone } from '../../whole/areas/snacks/sessions';
import { sayDay } from '../../whole/core/dates';
import { nameOf, plural } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import { Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { useShowing, useSpot } from '../../whole/place';
import { useRounds } from '../shared/person/useRounds';
import { around, aroundFor, bodyParts, choices, few, type Around, type BodyPart } from '../shared/training/short';
import { Aside, Figure2 } from './big';
import { Figure } from './Figure';
import { Act, BackWord, Ease, Ground, Part, Row, Rule, Serif, Steady, Swipe, useGutter, usePaper, Words, Works } from './parts';
import { hair, k, line, rail } from './tokens';

type Mine = Keep & { /** The part of the body. */ part: BodyPart; /** What someone has around them. */ has: Around };
const first: Mine = { ...kept0, part: 'all', has: 'standing' }, LENGTHS = [2, 3, 5] as const;
export function Short() {
  const { s, go, back, mine } = useForm(), { start } = useWorkout(), styles = useStyles(), edge = useGutter(), ground = usePaper(), spot = useSpot(), { calm, short, roomy, narrow } = useLook(), { height } = useWindowDimensions(), showing = useShowing(), [kept, keep] = mine<Mine>('snacks', first), here = aroundFor(s, kept.part), has = here.includes(kept.has) ? kept.has : here[0], hold = s.profile.onHold, [still, setStill] = useState(false);
  const one = useMemo(() => (has ? few(s, { around: has, part: kept.part, minutes: kept.minutes, turn: kept.turn }) : null), [has, kept.minutes, kept.part, kept.turn, s]), moves = one?.moves ?? [], ids = moves.length ? moves.map((m) => m.id) : ['calf-raise'], { at, pick, beat } = useRounds(ids.length, showing && !calm && !still), choose = (patch: Partial<Mine>) => { pick(0); setStill(false); keep({ turn: 0, ...patch }); }, tap = (i: number) => { setStill(true); pick((i + ids.length) % ids.length); };
  const all = shortOnes(s), last = all[0], sum = ahead(kept.pace, kept.minutes), full = s.workouts[0]?.minutes ?? 30, h = short || roomy ? k.restFigure * 0.72 : Math.min(height * 0.36, k.restFigure * 1.25), more = has && one ? choices(s, { around: has, part: kept.part, minutes: kept.minutes, turn: 0 }) > moves.length : false;
  return <View testID="snacks" style={styles.page}><Ground /><ScrollView testID="snacks-scroll" contentContainerStyle={{ paddingTop: spot.top, paddingBottom: space.s24 }}>
    <View style={{ paddingHorizontal: edge }}>{spot.canBack ? <BackWord onPress={back} /> : null}</View>
    {hold ? <View style={[styles.body, { paddingHorizontal: edge }]}><Serif as="title" cap={1.2} accessibilityRole="header">A few minutes</Serif><Aside tone="care"><Txt role="bodyStrong" tone="care">Check with a doctor first</Txt><Txt>One of your health answers means it’s safest to ask before you start, even for a few minutes.</Txt></Aside></View> : <>
      <Swipe testID="slide-short" onSwipe={(way) => tap(at + way)}><View style={{ height: h }}><Figure id={ids[at]} h={h} beat={beat} playing={moves.length > 0} style={styles.person} />
        <View accessibilityRole="tablist" accessibilityLabel="How many minutes" style={[styles.lengths, { left: edge }]}>{LENGTHS.map((n) => { const on = n === kept.minutes; return <Tap key={n} role="tab" testID={`minutes-${n}`} chosen={on} label={`${n} minutes`} onPress={() => choose({ minutes: n as Minutes })} style={[styles.length, on && styles.lengthOn]}><Serif as={on ? short ? 'count' : 'huge' : 'lead'} cap={1} digits tone={on ? 'ink' : 'soft'}>{`${n}`}</Serif>{on ? <Steady to={1.2}><Txt role="bodyStrong" tone="action">minutes</Txt></Steady> : null}</Tap>; })}</View></View></Swipe>
      <View style={[styles.body, { paddingHorizontal: edge }]}><View><Rule ink /><Words serif label="Part of the body" testID="part" options={bodyParts} value={kept.part} onChange={(part) => choose({ part })} />
          {has ? <Words label="What you have" testID="where" options={here.map((id) => ({ id, label: around[id].label }))} value={has} onChange={(x) => choose({ has: x })} /> : null}</View>
        {one ? <View testID="short-moves">{moves.map((m, i) => { const on = i === at; return <Ease key={m.key}><Tap testID={`short-move-${i}`} chosen={on} label={`${nameOf(m.id)}, ${sayShort(m)}`} onPress={() => (on ? go('movement', { id: m.id }) : tap(i))} style={styles.move}><View style={[styles.moveTop, (roomy || narrow) && styles.stack]}><Serif as={on ? short ? 'leadShort' : 'lead' : 'name'} cap={1.25} style={styles.shrink}>{nameOf(m.id)}</Serif><Txt role="meta" tone="soft" digits>{sayShort(m)}</Txt></View>{on ? <Works id={m.id} most={1} /> : null}</Tap></Ease>; })}</View> : <Txt tone="care">{whyNone(s)}</Txt>}
        <View style={styles.sum} testID="add-up"><Rule ink /><Figure2 as={narrow ? 'titleShort' : 'title'} under n={sayTime(sum.year)} of={`a year, at ${plural(kept.pace, 'time')} a week. That’s like ${plural(Math.max(1, Math.round(sum.year / full)), 'full workout')}.`} testID="pace-words" />
          <Words even label="Times a week" testID="pace" options={[2, 3, 5, 7, 10].map((n) => ({ id: `${n}`, label: `${n}` }))} value={`${kept.pace}`} onChange={(n) => keep({ pace: Number(n) })} /></View>
        <Part title={all.length ? `${plural(all.length, 'short session')} so far, ${plural(minutesOf(all), 'minute')}` : undefined}>{last ? <Row serif={false} testID="last-short" title={last.name} sub={`The last one, ${sayDay(last.date)}`} onPress={() => go('session', { id: last.id })} /> : null}<Row serif={false} testID="to-week" title="Your week by body part" onPress={() => go('week-body')} /><Row serif={false} testID="to-reminders" title="Remind me to take one" sub={kept.snack ? 'On' : 'Off'} onPress={() => go('reminders')} /></Part></View></>}</ScrollView>
    <View pointerEvents="none" style={[styles.clock, ground, { height: spot.top - space.s4 }]} />
    <View style={[styles.foot, { paddingHorizontal: edge, paddingBottom: spot.bottom + space.s8 }]}>{hold || !one ? null : <>{more && !s.live ? <Act fill kind="line" testID="another" label={narrow ? 'Another' : 'Another one'} spoken="Show me another one" onPress={() => choose({ turn: kept.turn + 1 })} /> : null}<Act fill testID="short-start" label={s.live ? 'Back to your workout' : 'Start'} spoken={s.live ? undefined : `Start ${one.name}`} onPress={() => start(one)} /></>}</View></View>;
}
const useStyles = makeStyles(({ c, short }) => ({
  page: { flex: 1, backgroundColor: c.panel }, shrink: { flexShrink: 1 }, clock: { position: 'absolute', top: 0, left: 0, right: 0 }, person: { marginLeft: k.goal },
  lengths: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' }, length: { minHeight: k.small, justifyContent: 'center', borderLeftWidth: line.thin, borderLeftColor: rail, paddingLeft: space.s12 + line.heavy - line.thin, paddingVertical: space.s4 }, lengthOn: { borderLeftWidth: line.heavy, borderLeftColor: c.action, paddingLeft: space.s12 },
  body: { gap: short ? space.s16 : space.s24 }, move: { minHeight: k.small, justifyContent: 'center', borderBottomWidth: line.thin, borderBottomColor: hair, paddingVertical: space.s8 }, moveTop: { flexDirection: 'row', alignItems: 'baseline' as const, justifyContent: 'space-between', gap: space.s12 }, stack: { flexDirection: 'column', gap: 0 }, sum: { gap: space.s8 }, foot: { paddingTop: space.s8, flexDirection: 'row', gap: space.s12 },
}));
