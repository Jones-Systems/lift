// The day, read down the page: yours first and wide open, then the others as they come. With no group, you from earlier keep you company.
import { useState } from 'react';
import { View } from 'react-native';
import { longDay, sayDay, shortDate, TODAY } from '../../whole/core/dates';
import { allDone, countSets, nameOf, nextWorkout, plural, sayMove, setsDone, todays, totalLifted } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Workout } from '../../whole/core/types';
import { Button, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { shortFor } from '../../whole/areas/snacks/sessions';
import { keptOf } from '../../whole/areas/body/plan';
import { dueGoals, partsOf } from '../../whole/areas/learn/data';
import { BodyNow } from './Body';
import { Entry, Mine } from './Entry';
import { Face, FaceStack } from './Faces';
import { Lane } from './Lane';
import { bigTitle, Did, Link, Links, Own, Paper, Part } from './parts';
import { together, useCrew } from './people';
import { grew, sayGrew, thens } from './then';
import { Suit, useStart } from './Suit';
import { box, face } from './tokens';

export function Today() {
  const { s } = useForm(), start = useStart(), { short, roomy } = useLook(), w = todays(s), ready = !!w && !w.done && !s.live && !s.profile.onHold, { hide } = s.prefs;
  // On a small phone or with large text, Start stays in reach while the workout is read.
  return <Paper testID="today" under={hide.includes('group') ? hide.includes('short-session') || !w || s.live ? undefined : <Short /> : <><Others />{hide.includes('short-session') || !w || s.live ? null : <Short />}</>} footer={ready && (short || roomy) ? <Button icon="play" label="Start" testID="start" onPress={() => start(w)} /> : undefined}><Own on="today" /><My w={w} /></Paper>;
}
function My({ w }: { w?: Workout }) {
  const { s, go } = useForm(), { start: resume } = useWorkout(), start = useStart(), { kept, pals } = useCrew(), styles = useStyles(), { short, roomy } = useLook(), day = `${longDay(TODAY)}, ${shortDate(TODAY)}`, next = nextWorkout(s), me = <Face me of={face.lane} />, resting = !!keptOf(s).away;
  if (s.profile.onHold) return <View style={styles.my}><View><Txt role="meta" tone="soft">{day}</Txt><Txt role="display" accessibilityRole="header" style={bigTitle(roomy)}>On hold for now</Txt></View><Txt>Talk to a doctor first, then tell us what they said. Your plan is kept, and your group is still here.</Txt><Links><Link testID="see-hold" label="What to do" onPress={() => go('safety')} /><Link label="When to get help" onPress={() => go('get-help')} /></Links></View>;
  if (s.live) { const live = s.live, done = allDone(live), m = live.moves[Math.min(live.at, live.moves.length - 1)];
    return <View style={styles.my}><View><Txt role="meta" tone="soft">You are in the middle of it</Txt><Txt role="display" accessibilityRole="header" style={bigTitle(roomy)}>{live.name}</Txt><Txt tone="soft">{done ? 'Every set is done' : `${nameOf(m.id)}, set ${live.set + 1} of ${m.sets.length}`}</Txt></View><Lane mine groups={live.moves.map((x) => x.sets.length)} done={setsDone(live)} rider={me} label={`${setsDone(live)} sets done`} /><Button icon="play" label="Back to your workout" testID="start" onPress={() => resume()} /></View>; }
  if (!w) return <View style={styles.my}><View><Txt role="meta" tone="soft">{day}</Txt><Txt role="display" accessibilityRole="header" style={bigTitle(roomy)}>A day off</Txt>{next ? <Txt tone="soft">{`${next.name} is next, on ${longDay(next.date)}.`}</Txt> : null}</View><BodyNow />{resting ? null : <Little />}<Links><Link label="Open your plan" icon="calendar-days" onPress={() => go('plan')} /></Links></View>;
  const sets = countSets(w.moves), lane = <Lane mine groups={w.moves.map((m) => m.sets.length)} done={w.done ? sets : 0} rider={me} label={w.done ? `All ${sets} sets done` : `${sets} sets to do`} />;
  if (w.done) { const x = s.sessions.find((y) => y.id === w.done), total = x ? totalLifted(x.moves) : 0, out = kept.given.some((g) => g.session === w.done);
    return <View style={styles.my}><View><Txt role="meta" tone="soft">{day}</Txt><Txt role="display" accessibilityRole="header" style={bigTitle(roomy)}>{`${w.name}, done`}</Txt>{x ? <Txt tone="soft">{[`${x.minutes} min`, plural(countSets(x.moves), 'set'), total ? `${total.toLocaleString('en-US')} lb lifted` : ''].filter(Boolean).join(', ')}</Txt> : null}</View>{lane}
      {x?.moves.map((m, i) => <Did key={`${m.id}-${i}`} m={m} onPress={() => go('trend', { id: m.id })} />)}
      <Links>{out || !pals.length ? null : <Link testID="share-today" icon="share" label="Share it" onPress={() => go('share', { id: w.done! })} />}<Link icon="calendar-days" label={next ? `Next: ${next.name}, ${longDay(next.date)}` : 'Open your plan'} onPress={() => (next ? go('day', { id: next.id }) : go('plan'))} /></Links></View>; }
  return <View style={styles.my}>
    <View><Txt role="meta" tone="soft">{day}</Txt><Txt role="display" accessibilityRole="header" style={bigTitle(roomy)}>{w.name}</Txt><Txt tone="soft">{[w.time, `${w.minutes} min`, plural(w.moves.length, 'movement'), plural(sets, 'set')].filter(Boolean).join(', ')}</Txt></View>
    {lane}<BodyNow /><Suit of={[w]} />
    <View style={styles.moves}>{w.moves.map((m) => <Tap key={m.key} testID={`today-${m.id}`} label={`${nameOf(m.id)}, ${sayMove(m, s.profile.units)}`} hint="Shows how it is done" onPress={() => go('movement', { id: m.id })} style={styles.move}><Pic id={m.id} box={box.pic} plain /><View style={styles.grow}><Txt role="bodyStrong">{nameOf(m.id)}</Txt><Txt role="meta" tone="soft">{sayMove(m, s.profile.units)}</Txt></View></Tap>)}</View>
    {short || roomy ? null : <Button icon="play" label="Start" testID="start" onPress={() => start(w)} style={styles.start} />}
    <Links><Link icon="pencil" label="Change today" testID="change-today" onPress={() => go('day', { id: w.id })} /><Link icon="activity" label="Warm up first" testID="warm-first" onPress={() => { start(w); go('warm-up'); }} />{dueGoals(s, partsOf(w.moves)).length ? <Link icon="message-circle" label="Check in on a goal" testID="check-in-go" onPress={() => go('check-in', { from: 'workout' })} /> : null}</Links>
  </View>;
}
/** A few minutes for a day off. It is listed first and starts only when asked. */
export function Little() {
  const { s, go } = useForm(), { start } = useWorkout(), styles = useStyles(), x = shortFor(s, { where: 'chair', minutes: 3, turn: 0 }); if (!x) return null;
  return <View style={styles.little}><View style={styles.pics}>{x.moves.map((m) => <Pic key={m.id} id={m.id} box={box.pic} plain />)}</View><Txt role="bodyStrong">{x.name}</Txt><Txt role="meta" tone="soft">{x.moves.map((m) => `${nameOf(m.id)}, ${sayMove(m)}`).join('. ')}</Txt><Links><Link testID="start-little" icon="play" label="Start these three minutes" onPress={() => start(x)} /><Link label="Other short ones" tone="soft" onPress={() => go('snacks')} /></Links></View>;
}

/** Low on the page, when a workout is there too. */
function Short() { const { go } = useForm(); return <Links><Link testID="today-short" icon="timer" label="Only have a few minutes?" onPress={() => go('snacks')} /></Links>; }

function Others() {
  const { go } = useForm(), { pals, alone, kept, group } = useCrew(), styles = useStyles(), [all, setAll] = useState(false); if (alone) return <Alone />;
  // Who did or said something today comes first. In a large group the quiet ones fold into one line.
  const loud = pals.filter((p) => p.today), quiet = pals.filter((p) => !p.today), folds = quiet.length > 2, shown = all || !folds ? quiet : [], nobody = !loud.length && !kept.given.length;
  return <View testID="group-day" style={styles.others}>
    <Tap testID="open-group" label={`${group?.name}, ${pals.length + 1} people. Open the group`} onPress={() => go('people')} style={styles.group}><Txt role="sectionTitle" style={styles.grow}>{group?.name}</Txt><Txt role="meta" tone="soft">{`${pals.length + 1} people`}</Txt><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap>
    {nobody ? <Txt tone="soft">{`${together(pals.slice(0, 4).map((p) => p.name))} ${pals.length > 1 ? 'are' : 'is'} here. When someone shares a workout, it shows up in this spot. Yours stays with you until you share it.`}</Txt> : null}
    {kept.given.map((g) => <Mine key={g.id} g={g} />)}
    {loud.map((p) => <Entry key={p.id} pal={p} />)}
    {shown.map((p) => <Entry key={p.id} pal={p} />)}
    {folds ? <Tap testID="the-rest" label={all ? 'Show fewer people' : `${quiet.length} more people`} open={all} onPress={() => setAll(!all)} style={styles.group}><FaceStack pals={quiet} all={pals} /><Txt role="bodyStrong" tone="soft" style={styles.grow}>{all ? 'Show fewer' : `${quiet.length} more people`}</Txt><Icon name={all ? 'chevron-up' : 'chevron-down'} tone="soft" box={size.iconSmall} /></Tap> : null}
  </View>;
}
/** No group: the same workout as you did it before. */
function Alone() {
  const { s, go } = useForm(), styles = useStyles(), list = thens(s), [open, setOpen] = useState<string | undefined>(list[0]?.session.id);
  return <View testID="alone" style={styles.others}>
    {list.length ? <Part title="You, earlier"><Txt tone="soft">The same workout, as you did it before.</Txt></Part> : <Part title="Just starting"><Txt tone="soft">After your first workout, this is where you look back at it.</Txt></Part>}
    {list.map((x) => { const g = grew(s, x.session), on = open === x.session.id; return <View key={x.session.id} style={styles.then}>
      <Tap testID={`then-${x.session.id}`} open={on} label={`${x.label}, ${sayDay(x.session.date)}`} onPress={() => setOpen(on ? undefined : x.session.id)} style={styles.group}><View style={styles.grow}><Txt role="button">{x.label}</Txt><Txt role="meta" tone="soft">{`${shortDate(x.session.date)}, ${x.session.minutes} min, ${plural(countSets(x.session.moves), 'set')}`}</Txt></View><Icon name={on ? 'chevron-up' : 'chevron-down'} tone="soft" box={size.iconSmall} /></Tap>
      {g ? <Txt>{sayGrew(g)}</Txt> : null}{on ? <View style={styles.moves}>{x.session.moves.map((m, i) => <Did key={`${m.id}-${i}`} m={m} onPress={() => go('trend', { id: m.id })} />)}</View> : null}
    </View>; })}
    <Links><Link icon="users-round" label="Train with people you know" onPress={() => go('people')} /></Links>
  </View>;
}
const useStyles = makeStyles(({ roomy, short }) => ({
  grow: { flex: 1, minWidth: 0 }, my: { gap: short ? space.s12 : space.s16 }, moves: { gap: space.s8 }, move: { flexDirection: 'row', alignItems: roomy ? 'flex-start' : 'center', gap: space.s12, minHeight: box.pic }, start: { minHeight: box.log },
  others: { gap: space.s32 }, group: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: space.s8 }, then: { gap: space.s8 }, little: { gap: space.s4 }, pics: { flexDirection: 'row', gap: space.s8 },
}));
