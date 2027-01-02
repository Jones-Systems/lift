// The week by body part, two ways: a small part for low on Today (`BodyWeek`) and a page of its own (`BodyPage`).
import { useContext, useMemo, useRef, useState } from 'react';
import { View, type ScrollView } from 'react-native';
import type { Muscle } from '../../../movements/contract';
import { sayDay, TODAY } from '../../core/dates';
import { nameOf, sayMove } from '../../core/facts';
import { useWorkout } from '../../core/live';
import { useForm } from '../../core/store';
import type { Facts, Params } from '../../core/types';
import { Button, Icon, IconButton, Note, OpenLists, Page, Row, Rows, Section, Segments, SetLines, Stack, Stepper, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Pic } from '../../person';
import { BodyLarge, BodyPair, Meter } from './Figure';
import { first, type Pace } from './keep';
import { sizes } from './tokens';
import { limits } from '../../core/care';
import { allParts, goalOf, loggedThisWeek, logFor, lowName, MOST, nothingFor, partName, quickFor, quickMove, quickSession, roomFor, sayCount, sayPart, sayState, sideOf, sides, soreFor, weekParts, type Part } from './week';

/** A movement that starts at once. */
export function Quick({ id, part, sub }: { id: string; part: Muscle; sub?: string }) {
  const { s } = useForm(), { start } = useWorkout(), styles = useStyles(), m = useMemo(() => quickMove(s, id), [s, id]), words = sayMove(m, s.profile.units);
  return <Row testID={`quick-${id}`} left={<Pic id={id} />} title={nameOf(id)} sub={sub ?? words} spoken={`Start ${nameOf(id)}, ${words}${sub ? `. ${sub}` : ''}`} plain onPress={() => start(quickSession(s, part, id))} right={<View style={styles.go}><Icon name="play" tone="onAction" box={size.iconSmall} /></View>} />;
}
/** What to say when there is nothing to pick up now. */
function quiet(parts: readonly Part[], resting: boolean, hold: boolean): string {
  if (hold) return 'Your workouts are on hold, so there is nothing to pick up. What you log later will show here.';
  if (resting) return 'You are resting today. Your week keeps.';
  if (parts.every((p) => p.state !== 'open')) return 'Every part has had its share this week. Rest is part of it too.';
  return parts.some((p) => p.state === 'open' && p.short > 0) ? 'What is left was worked since yesterday. Let it rest until tomorrow.' : 'Your plan covers the rest of the week. Nothing extra is needed.';
}
/** Up to three parts with room, each with one movement ready to start. */
function Room({ parts, most = 3 }: { parts: readonly Part[]; most?: number }) {
  const styles = useStyles(), { s, mine } = useForm(), [k] = mine('snacks', first), { start } = useWorkout(), room = roomFor(s, [...parts]).slice(0, most), used = new Set<string>();
  if (s.live) return <Row icon="play" title="Back to your workout" sub="Its sets count here as you log them" onPress={() => start()} />;
  if (!room.length) return <View style={styles.say}><Txt tone="soft">{quiet(parts, k.restOn === TODAY, s.profile.onHold)}</Txt></View>;
  return <>{room.map((p) => { const choice = quickFor(s, p.id), m = choice.find((x) => !used.has(x.id)) ?? choice[0]; used.add(m.id); return <Quick key={p.id} id={m.id} part={p.id} sub={`${partName(p.id)}, ${sayCount(p)}`} />; })}</>;
}
/** What a part that can't be worked now needs someone to know. */
function why(s: Facts, p: Part, fresh: boolean): string | null {
  const sore = soreFor(s, p.id), hard = nothingFor(s, p.id);
  return sore ? `Resting while your ${sore} is sore. Nothing is missing.` : p.state === 'out' ? 'You left this part out. It has no goal.' : p.state === 'none' ? (hard !== 'gear' ? `The movements for this part ask for ${limits[hard].said}, so it has no goal for you.` : 'The movements for this part need a weight, so it has no goal until you use one.') : fresh ? 'Worked since yesterday. It can rest until tomorrow, or do a little more if it feels fresh.' : null;
}

/** For low on Today: the whole week on the body, and what would be good to pick up. */
export function BodyWeek() {
  const { s, go } = useForm(), styles = useStyles(), parts = useMemo(() => weekParts(s), [s]), [chosen, setChosen] = useState<Muscle | null>(null), part = parts.find((p) => p.id === chosen), { roomy } = useLook();
  const note = part && why(s, part, part.fresh && part.state !== 'reached'), choice = part && !s.live && (part.state === 'open' || part.state === 'reached') ? quickFor(s, part.id).slice(0, 2) : [];
  return <Section testID="body-week" title="Your body this week" action="Open" onAction={() => go('week-body', part ? { part: part.id } : {})}>
    <View style={styles.card}>
      <BodyPair parts={parts} chosen={chosen} onPick={(m) => setChosen(m === chosen ? null : m)} />
      <View style={styles.sheet}>
        <View style={styles.head}>{part ? <><View style={styles.grow}><Txt role="bodyStrong">{partName(part.id)}</Txt><Txt role="meta" tone="soft" digits>{[`${sayCount(part)} this week`, part.planned && part.state === 'open' ? `${part.planned} more planned` : ''].filter(Boolean).join(', ')}</Txt></View><IconButton bare icon="x" label="Back to the whole week" testID="part-close" onPress={() => setChosen(null)} /></>
          : <View style={styles.grow}><Txt role="bodyStrong">{roomFor(s, parts).length && !s.live ? 'Good to pick up now' : 'This week'}</Txt><Txt role="meta" tone="soft">{loggedThisWeek(s).length ? roomy ? 'Tap a part of the body to see it.' : 'Color fills in as you log sets. Tap a part to see it.' : 'Nothing logged yet this week. Any set fills its part in.'}</Txt></View>}</View>
        <View style={styles.hair} />
        {part ? <>{note ? <View style={styles.say}><Txt tone="soft">{note}</Txt></View> : null}{choice.map((m) => <Quick key={m.id} id={m.id} part={part.id} />)}{s.live ? <Room parts={parts} /> : null}</> : <Room parts={parts} />}
      </View>
    </View>
  </Section>;
}

const paces: readonly { id: Pace; label: string }[] = [{ id: 'light', label: 'Lighter' }, { id: 'steady', label: 'Steady' }, { id: 'more', label: 'More' }];
/** Its own page: one large person who turns, every part's count, what counted, quick movements and goals. */
export function BodyPage({ p: asked }: { p: Params }) {
  const { s, mine, go } = useForm(), [k, keep] = mine('snacks', first), styles = useStyles(), { roomy, calm } = useLook(), parts = useMemo(() => weekParts(s), [s]);
  const from = allParts.find((m) => m === asked.part) ?? null, [chosen, setChosen] = useState<Muscle | null>(from), [side, setSide] = useState<'front' | 'back'>(from ? sideOf(from) : 'front'), scroller = useRef<ScrollView>(null), came = useRef<Muscle | null>(null);
  const part = parts.find((x) => x.id === chosen), rest = k.restOn === TODAY;
  const pick = (m: Muscle) => setChosen(m === chosen ? null : m);
  // The part's own words come into view with the person still above them. With large text they come to the top.
  const arrived = (y: number) => { if (came.current === chosen) return; came.current = chosen; scroller.current?.scrollTo({ y: sizes.toFigure + (roomy ? y : 0), animated: !calm }); };
  return <Page testID="week-body" title="Your body this week" scroller={scroller}>
    <View style={styles.block}>
      <View style={[styles.stage, useContext(OpenLists) && styles.stageOpen]}>
        <BodyLarge parts={parts} side={side} onSide={setSide} chosen={chosen} onPick={pick} />
        <View style={styles.turn}><Segments label="Which side" testID="side" options={[{ id: 'front', label: 'Front' }, { id: 'back', label: 'Back' }]} value={side} onChange={setSide} /></View>
      </View>
      {roomy ? <Rows label="Parts on this side">{sides[side].map((m) => parts.find((x) => x.id === m)!).map((x) => <Row key={x.id} testID={`part-${x.id}`} title={partName(x.id)} sub={[sayCount(x), sayState(x)].filter(Boolean).join('. ')} spoken={sayPart(x)} chosen={chosen === x.id} onPress={() => pick(x.id)} />)}</Rows> : null}
      {part ? null : <Key />}
    </View>
    {part ? <View onLayout={(e) => arrived(e.nativeEvent.layout.y)}><PartPanel key={part.id} part={part} onClose={() => { came.current = null; setChosen(null); }} /></View> : <>
      <Section title="Good to pick up now"><Rows><Room parts={parts} /></Rows>
        {s.live || s.profile.onHold ? null : <Button kind="plain" small testID="rest-today" icon={rest ? 'undo-2' : 'moon'} label={rest ? 'I can do a little after all' : 'Rest today'} style={styles.start} onPress={() => keep({ restOn: rest ? null : TODAY })} />}</Section>
      <Section title="Your goals"><Txt tone="soft">A gentle number of sets a week for each part. Tap a part to change just that one.</Txt>
        <Segments label="Goals" testID="aim" options={paces} value={k.aim} onChange={(aim) => keep({ aim, goals: {} }, aim === 'light' ? 'Lighter goals for every part.' : aim === 'more' ? 'Bigger goals for every part.' : 'Steady goals for every part.')} />
        <Txt role="meta" tone="soft">A new week starts on Monday, and nothing is carried over.</Txt></Section>
      <Rows><Row icon="zap" title="Short sessions" sub="A few minutes, wherever you are" onPress={() => go('snacks')} /></Rows></>}
  </Page>;
}
function Key() {
  const styles = useStyles();
  return <View style={styles.keys}><View style={styles.key}><View style={[styles.swatch, styles.done]} /><Txt role="meta" tone="soft">Logged</Txt></View><View style={styles.key}><View style={[styles.swatch, styles.planned]} /><Txt role="meta" tone="soft">Still in your plan</Txt></View></View>;
}
/** One part: its count and goal, what to pick up, and every set that counted. */
function PartPanel({ part, onClose }: { part: Part; onClose: () => void }) {
  const { s, mine } = useForm(), [k, keep] = mine('snacks', first), { start } = useWorkout(), styles = useStyles(), name = partName(part.id), log = logFor(s, part.id), note = why(s, part, part.fresh), choice = part.state === 'open' || part.state === 'reached' ? quickFor(s, part.id) : [], goal = goalOf(s, part.id);
  const aim = (to: number) => keep({ goals: { ...k.goals, [part.id]: to } }), left = k.leave.includes(part.id);
  return <View testID="part-panel" style={styles.panel}>
    <View style={styles.title}><View style={styles.grow}><Txt role="exerciseTitle" accessibilityRole="header">{name}</Txt><Txt testID="part-count" digits>{[`${sayCount(part)} this week`, part.reps ? `${part.reps} reps` : ''].filter(Boolean).join(', ')}</Txt></View><IconButton icon="x" label="Back to the whole week" testID="part-close" onPress={onClose} /></View>
    {part.state === 'open' || part.state === 'reached' ? <Stack gap="s8"><View style={styles.meter}><Meter part={part} /></View>{part.state === 'reached' ? <Txt tone="soft">Goal reached. Anything more is up to you.</Txt> : part.planned ? <Txt tone="soft">{`${part.planned} more ${part.planned === 1 ? 'set is' : 'sets are'} in your plan this week.`}</Txt> : null}</Stack> : null}
    {note ? <Txt tone="soft">{note}</Txt> : null}
    {s.profile.onHold ? <Note kind="care" icon="shield-check" title="On hold for now">Check with a doctor before you start. Your goals will wait.</Note>
      : s.live ? <Button icon="play" label="Back to your workout" onPress={() => start()} />
      : choice.length ? <Section title="Two sets, right now"><Rows>{choice.map((m) => <Quick key={m.id} id={m.id} part={part.id} />)}</Rows></Section> : null}
    <Section title="What counted">{log.length ? <Rows>{log.map((x, i) => <View key={`${x.session}-${x.id}-${i}`} style={styles.log}><View><Txt role="bodyStrong">{nameOf(x.id)}</Txt><Txt role="meta" tone="soft">{`${sayDay(x.date)}, ${x.name}`}</Txt></View><SetLines id={x.id} sets={x.sets} done={x.sets.length} /></View>)}</Rows> : <Txt tone="soft">{`Nothing yet this week. A set counts when your ${lowName(part.id)} ${/s$/.test(name) ? 'do' : 'does'} most of the work.`}</Txt>}</Section>
    {left ? <Button kind="quiet" testID="bring-back" label={`Bring ${lowName(part.id)} back`} onPress={() => keep({ leave: k.leave.filter((m) => m !== part.id) }, `${name} is back in your week.`)} />
      : <Section title="Goal"><Stepper testID="goal" label={`sets a week for ${lowName(part.id)}`} value={`${goal}`} unit="sets a week" onDown={() => aim(goal - 1)} onUp={() => aim(goal + 1)} downOff={goal <= 1} upOff={goal >= MOST} />
        <Button kind="plain" small testID="leave-out" label="Leave this part out" style={styles.start} onPress={() => keep({ leave: [...k.leave, part.id] }, `${name} is left out. Nothing will ask for it.`)} /></Section>}
  </View>;
}

const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, start: { alignSelf: 'flex-start' },
  card: { backgroundColor: c.stage, borderRadius: size.radius, paddingTop: space.s16, gap: space.s12, overflow: 'hidden' },
  sheet: { backgroundColor: c.panel, borderRadius: size.card, margin: space.s8, marginTop: 0, overflow: 'hidden' }, head: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingLeft: space.s16, paddingRight: space.s8, paddingVertical: space.s12 }, hair: { height: size.line, backgroundColor: c.line, marginLeft: space.s16 }, say: { paddingHorizontal: space.s16, paddingVertical: space.s16 },
  go: { width: sizes.go, height: sizes.go, borderRadius: sizes.go / 2, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' },
  block: { gap: space.s16 }, stageOpen: { backgroundColor: undefined, borderRadius: 0, marginHorizontal: -size.gutter, paddingTop: 0 }, stage: { backgroundColor: c.stage, borderRadius: size.radius, paddingTop: space.s8, paddingHorizontal: space.s8, overflow: 'hidden' }, turn: { padding: space.s8, paddingTop: space.s4, alignSelf: roomy ? 'stretch' : 'center', ...sizes.turn },
  keys: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s20, justifyContent: 'center' }, key: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, swatch: { ...sizes.key }, done: { backgroundColor: c.action }, planned: { backgroundColor: c.stageDeep },
  panel: { gap: space.s20 }, title: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s12 }, meter: { backgroundColor: c.quiet, borderRadius: sizes.meter.borderRadius }, log: { padding: space.s16, gap: space.s8 },
}));
