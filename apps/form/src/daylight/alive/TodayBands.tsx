// The sections of Today below the workout. Each one leads with one number and wakes up as it is reached.
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import { useCheer, you } from '../../whole/areas/people/Crew';
import { friendsOf, fully, movedToday, myGroups, peopleStart, sayNames, shortly, type Friend } from '../../whole/areas/people/groups';
import { first, type Minutes } from '../../whole/areas/snacks/keep';
import { sayShort } from '../../whole/areas/snacks/sessions';
import { goalOf, partName, weekParts } from '../../whole/areas/snacks/week';
import { longDay, shortDate } from '../../whole/core/dates';
import { nameOf } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Workout } from '../../whole/core/types';
import { Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { chart, wash } from '../shared/tokens';
import { around, aroundFor, bodyParts, few, type Around, type BodyPart } from '../shared/training/short';
import { Band, Rise, useBand, useGrow } from './alive';
import { forWhat } from './say';
import { isWide } from './shape';
import { Stand } from './Stand';
import { big, gutter, k, sizes } from './tokens';
import { Act, Choose, Count, Head, Pad, Word } from './words';

/* ---------------- your group ---------------- */

export function GroupBand() {
  const { mine, go } = useForm(), [kept] = mine('people', peopleStart), group = myGroups(kept)[0];
  if (!group) return <Band id="group" tone="pale"><Pad><Head>Train with people you know</Head><Txt tone="soft">See when a friend starts, and cheer them on. You choose what they see of you.</Txt><Act small kind="quiet" icon="users-round" testID="crew-start" label="Start or join a group" onPress={() => go('find-group')} /></Pad></Band>;
  return <Band id="group" tone="pale" testID="crew"><Group id={group.id} /></Band>;
}
function Group({ id }: { id: string }) {
  const { s, mine, go } = useForm(), [kept] = mine('people', peopleStart), styles = useStyles(), { roomy } = useLook(), { sent, cheer } = useCheer(), group = myGroups(kept).find((g) => g.id === id)!, me = you(s), friends = friendsOf(kept, group), all = [me, ...friends], moved = all.filter(movedToday).length, doing = friends.filter((f) => f.today === 'doing').map((f) => f.name), shown = all.slice(0, 5), cheered = movedToday(me) ? group.cheered ?? [] : [];
  return <Pad tight><View style={styles.base}><Count to={moved} as={big.work} /><View style={styles.shrink}><Txt role="sectionTitle">{`of ${all.length} active today`}</Txt><Txt role="meta" tone="soft">{group.name}</Txt></View></View>
    {roomy ? <View>{shown.map((f) => <View key={f.id} style={styles.personLine}><Face f={f} i={0} sent={sent(f)} /><Txt role="bodyStrong" style={styles.grow}>{`${f.id === 'you' ? 'You' : f.name}. ${shortly(f)}`}</Txt>{f.id === 'you' ? null : <Word testID={`cheer-${f.id}`} label={sent(f) ? 'Cheered' : 'Cheer'} onPress={() => { if (!sent(f)) cheer(f); }} />}</View>)}</View>
      : <View style={styles.faces}>{shown.map((f, i) => { const own = f.id === 'you', has = sent(f), inside = <><Face f={f} i={i} sent={has} /><Txt role="bodyStrong" numberOfLines={1}>{own ? 'You' : f.name}</Txt><Txt role="caption" tone={has || movedToday(f) ? 'action' : 'soft'} numberOfLines={1}>{has ? 'Cheered' : f.week || f.today ? shortly(f) : own ? 'Not yet' : shortly(f)}</Txt></>;
        return own ? <View key={f.id} accessible accessibilityLabel={`You. ${f.week || f.today ? fully(f) : 'Nothing planned this week'}`} style={styles.person}>{inside}</View> : <Tap key={f.id} testID={`cheer-${f.id}`} disabled={has} label={`${f.name}. ${fully(f)}. ${has ? 'Cheer sent' : 'Send a cheer'}`} onPress={() => cheer(f)} style={styles.person}>{inside}</Tap>; })}</View>}
    <View style={styles.ends}><Txt tone="soft" style={styles.grow}>{cheered.length ? `${sayNames(cheered)} cheered you on.` : doing.length ? `${sayNames(doing)} ${doing.length > 1 ? 'are' : 'is'} working out now. Tap to cheer.` : 'Tap someone to cheer them on.'}</Txt><Word testID="open-group" label="Open" spoken={`Open ${group.name}`} onPress={() => go('group', { id: group.id })} /></View>
  </Pad>;
}
/** A first letter that lands in place. Whoever has moved today is filled in, with a small check. */
function Face({ f, i, sent }: { f: Friend; i: number; sent: boolean }) {
  const styles = useStyles(), at = useGrow({ after: 120 + i * 90, lasts: k.move }), on = movedToday(f), [beat] = useState(() => new Animated.Value(0)), was = useRef(sent), { calm } = useLook();
  useEffect(() => { if (was.current === sent) return undefined; was.current = sent; if (!sent || calm) return undefined; beat.setValue(0); const run = Animated.timing(beat, { toValue: 1, duration: 800, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [beat, calm, sent]);
  return <Animated.View style={{ opacity: at, transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [28, 0] }) }, { scale: beat.interpolate({ inputRange: [0, 0.3, 1], outputRange: [1, 1.14, 1] }) }] }}>
    <View style={[styles.face, on && styles.faceOn]}><Txt role="sectionTitle" tone={on ? 'onAction' : 'ink'} maxFontSizeMultiplier={1.1} style={sizes.letter}>{[...f.name][0]?.toUpperCase()}</Txt></View>
    {sent || on ? <Animated.View style={[styles.tick, { transform: [{ scale: at }] }]}><Icon name={sent ? 'heart' : f.today === 'doing' ? 'play' : 'check'} tone="action" box={12} /></Animated.View> : null}
    {sent ? <Animated.View pointerEvents="none" style={[styles.heart, { opacity: beat.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 0] }), transform: [{ translateY: beat.interpolate({ inputRange: [0, 1], outputRange: [0, -46] }) }] }]}><Icon name="heart" tone="action" /></Animated.View> : null}
  </Animated.View>;
}

/* ---------------- a few minutes ---------------- */

const LONG = [{ id: '2', label: '2 min' }, { id: '3', label: '3 min' }, { id: '5', label: '5 min' }] as const;
/** The one strong green moment of the page: pick a part, how long and what is at hand, and the person is already doing it. */
export function ShortBand() {
  const { s } = useForm(); if (!aroundFor(s, 'all').length) return null;
  return <Band id="short" tone="green" person own testID="short-band"><Short /></Band>;
}
function Short() {
  const { s, go, mine } = useForm(), { start } = useWorkout(), styles = useStyles(), { width: w, short, roomy } = useLook(), [k1, keep] = mine('snacks', { ...first, part: 'all' as BodyPart, around: undefined as Around | undefined }), parts = bodyParts.filter((x) => aroundFor(s, x.id).length), part = parts.some((x) => x.id === k1.part) ? k1.part : 'all', all = aroundFor(s, part), wish = k1.around ?? k1.where, at = all.includes(wish) ? wish : all[0], one = few(s, { around: at, part, minutes: k1.minutes, turn: k1.turn });
  const h = short ? k.shortLow : k.shortHigh; if (!one) return null;
  return <View style={styles.short}>
    <View style={{ minHeight: roomy ? undefined : h }}>
      <View style={styles.base}><Count to={k1.minutes} as={short ? big.large : big.hero} cap={1} tone="onAction" accessibilityLabel={`${k1.minutes} minutes`} /><Txt role="sectionTitle" tone="onAction">minutes</Txt></View>
      <View style={styles.shortList}>{one.moves.map((m) => <View key={m.key}><Txt role="bodyStrong" tone="onAction">{nameOf(m.id)}</Txt><Txt role="meta" tone="onAction">{sayShort(m)}</Txt></View>)}</View>
      {roomy ? null : <View pointerEvents="box-none" style={styles.shortPerson}><Stand id={one.moves[0].id} w={w * (isWide(one.moves[0].id) ? 0.72 : 0.6)} h={h} warm testID="short-person" /></View>}
    </View>
    <View style={styles.wide}><Choose run testID="short-part" tone="green" label="Part of the body" options={parts} value={part} onChange={(x) => keep({ part: x, turn: 0 })} />
      <Choose run testID="short-where" tone="green" label="What you have" options={all.map((id) => ({ id, label: around[id].label }))} value={at} onChange={(x) => keep(x === 'weights' ? { around: x, turn: 0 } : { around: x, where: x, turn: 0 })} />
      <View style={styles.inset}><Choose testID="short-long" tone="green" label="How long" options={LONG} value={`${k1.minutes}`} onChange={(n) => keep({ minutes: Number(n) as Minutes })} /></View></View>
    <View style={styles.row}><Act on="green" testID="start-short" icon="play" label="Start" spoken={`Start ${one.name}`} onPress={() => start(one)} style={styles.grow} /></View>
    <Word testID="more-short" tone="onAction" label="More short sessions" onPress={() => go('snacks')} />
  </View>;
}

/* ---------------- what's next ---------------- */

/** One line is enough here: the plan has the rest. */
export function NextBand({ w, onOpen, thisWeek }: { w: Workout; onOpen: () => void; /** Its day is in the line of days above. */ thisWeek: boolean }) {
  const { s, go } = useForm(), styles = useStyles(), { roomy } = useLook(), open = thisWeek ? onOpen : () => go('day', { id: w.id }), life = forWhat(s, w);
  return <Band id="next" testID="next-band"><Tap testID="next" label={`Next, ${longDay(w.date)}: ${w.name}, ${w.minutes} minutes. ${life}. See it`} onPress={open} style={styles.next}>{roomy ? null : <Rise side={60} from={0}><Pic id={w.moves[0]?.id ?? ''} box={sizes.pic} plain playing={false} /></Rise>}
    <View style={styles.grow}><Txt role="meta" tone="soft">{`Next, ${longDay(w.date)}, ${shortDate(w.date)}`}</Txt><Txt role="sectionTitle">{w.name}</Txt>{life ? <Txt role="meta" tone="action">{life}</Txt> : null}</View><View style={styles.right}><Count to={w.minutes} as={big.small} /><Txt role="caption" tone="soft">minutes</Txt></View></Tap></Band>;
}

/* ---------------- the week so far ---------------- */

export function PartsBand() {
  const { s, go } = useForm(), styles = useStyles(), { roomy } = useLook(), parts = weekParts(s).filter((p) => p.goal && p.state !== 'none').sort((a, b) => b.done + b.planned - a.done - a.planned).slice(0, 6), done = parts.filter((p) => p.done >= goalOf(s, p.id)).length, most = Math.max(...parts.map((p) => Math.max(p.goal, p.done + p.planned)), 1);
  if (!parts.length) return null;
  return <Band id="parts" tone="pale" testID="parts-band"><Pad><Head right={<Word testID="open-parts" label="See all" spoken="See every body part" onPress={() => go('week-body')} />}>Sets this week</Head>
    <View style={styles.parts}>{parts.map((p, i) => <View key={p.id} accessible accessibilityLabel={`${partName(p.id)}. ${p.done} of ${p.goal} sets done${p.planned ? `, ${p.planned} more planned` : ''}`} style={roomy ? undefined : styles.part}>
      <Txt role="bodyStrong" style={roomy ? undefined : styles.partName}>{partName(p.id)}</Txt><Bar done={p.done / most} planned={p.planned / most} goal={p.goal / most} i={i} /><Txt role="bodyStrong" digits tone="soft" style={styles.partCount}>{`${p.done}/${p.goal}`}</Txt></View>)}</View>
    <View style={styles.keyLine}><View style={[styles.keyDot, { backgroundColor: chart.bar }]} /><Txt role="meta" tone="soft">Done</Txt><View style={[styles.keyDot, { backgroundColor: wash.leafDeep }]} /><Txt role="meta" tone="soft">Still in your plan</Txt>{done ? <Txt role="meta" tone="soft">{`${done} reached`}</Txt> : null}</View>
  </Pad></Band>;
}
function Bar({ done, planned, goal, i }: { done: number; planned: number; goal: number; i: number }) {
  const styles = useStyles(), at = useGrow({ after: i * 70 }), { woken } = useBand(), pct = (n: number) => at.interpolate({ inputRange: [0, 1], outputRange: ['0%', `${Math.min(100, n * 100)}%`] });
  return <View style={styles.meter} testID={woken === 'here' ? 'bar-drawn' : undefined}><Animated.View style={[styles.fill, { width: pct(done + planned), backgroundColor: wash.leafDeep }]} /><Animated.View style={[styles.fill, { width: pct(done), backgroundColor: chart.bar }]} /><View style={[styles.goal, { left: `${Math.min(99.4, goal * 100)}%` }]} /></View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, shrink: { flexShrink: 1 }, row: { flexDirection: 'row' }, ends: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, base: { flexDirection: 'row', alignItems: 'baseline', gap: space.s8 }, right: { alignItems: 'flex-end' },
  faces: { flexDirection: 'row' }, person: { flex: 1, alignItems: 'center', gap: space.s2 }, personLine: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s8 }, face: { ...sizes.face, backgroundColor: wash.leafDeep, alignItems: 'center', justifyContent: 'center' }, faceOn: { backgroundColor: c.action }, tick: { position: 'absolute', right: -space.s2, bottom: -space.s2, ...sizes.tick, backgroundColor: c.panel, borderColor: wash.leafPale, alignItems: 'center', justifyContent: 'center' }, heart: { position: 'absolute', alignSelf: 'center', top: 0 },
  short: { paddingHorizontal: gutter, paddingTop: space.s20, paddingBottom: space.s12, gap: space.s8 }, shortPerson: { position: 'absolute', bottom: 0, right: -gutter }, shortList: { gap: space.s4, maxWidth: roomy ? undefined : '48%' }, next: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: gutter, paddingVertical: space.s16 },
  wide: { marginHorizontal: -gutter }, inset: { paddingHorizontal: gutter }, parts: { gap: roomy ? space.s12 : space.s8 }, part: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: space.s32 }, partName: { ...sizes.partName }, partCount: { minWidth: space.s40, textAlign: 'right' },
  meter: { flexGrow: 1, flexShrink: 1, flexBasis: roomy ? sizes.meter.height : 0, height: sizes.meter.height, backgroundColor: c.panel }, fill: { position: 'absolute', left: 0, top: 0, bottom: 0 }, goal: { position: 'absolute', width: space.s2, top: -space.s4, bottom: -space.s4, backgroundColor: c.ink }, keyLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s8 }, keyDot: { width: space.s12, height: space.s12 },
}));
