// Home. What is today, and one button to begin it.
import { View } from 'react-native';
import { longDay, sayDay, shortDate, TODAY } from '../../core/dates';
import { countSets, lastTime, nameOf, nextWorkout, plural, sayMove, shorten, todays } from '../../core/facts';
import { useWorkout } from '../../core/live';
import { useForm } from '../../core/store';
import { Button, Buttons, LastTime, Note, Page, Row, Rows, Section, SetLines, Stack, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Person, Pic } from '../../person';
import { useSpot } from '../../place';
import { Crew } from '../people/Crew';
import { groups, peopleStart } from '../people/groups';
import { BodyWeek } from '../snacks/BodyWeek';
import { Week } from './Week';
import { sizes } from './tokens';

export function Today() {
  const { s, go, change, mine } = useForm(), [people] = mine('people', peopleStart), crew = groups.find((g) => !people.left.includes(g.id)), { start, live } = useWorkout(), styles = useStyles(), { roomy } = useLook(), { top } = useSpot();
  const w = todays(s), done = w?.done ? s.sessions.find((x) => x.id === w.done) : undefined, next = nextWorkout(s), hold = s.profile.onHold;
  const shown = w && !done ? w : next, sets = shown ? countSets(shown.moves) : 0;
  const openDay = (date: string) => { const x = s.workouts.find((y) => y.date === date), past = s.sessions.find((y) => y.date === date); if (x?.done || (!x && past)) go('session', { id: x?.done ?? past!.id }); else if (x) go('day', { id: x.id }); else go('plan'); };
  return <Page testID="today" title="Today" top={<View style={[styles.stage, { paddingTop: top }]}>
    <Txt role="meta" tone="soft" style={styles.date}>{`${longDay(TODAY)}, ${shortDate(TODAY)}`}</Txt>
    <Week onDay={openDay} onStage />
    <View style={styles.hero}>
      {roomy || !shown ? null : <View style={styles.person}><Person id={shown.moves[0]?.id ?? 'goblet-squat'} /></View>}
      <View style={[styles.words, roomy && styles.wordsWide]}>
        {done ? <Txt role="bodyStrong" tone="action">Done for today</Txt> : !w ? <Txt role="bodyStrong" tone="action">No workout today</Txt> : null}
        <Txt role="display" accessibilityRole="header">{done ? 'Nicely done' : w ? w.name : `Rest up${s.profile.name ? `, ${s.profile.name}` : ''}`}</Txt>
        {w && !done ? <Txt tone="soft">{`${w.minutes} minutes\n${plural(w.moves.length, 'movement')}\n${plural(sets, 'set')}`}</Txt> : next ? <Txt tone="soft">{`Next: ${next.name}, ${sayDay(next.date).toLowerCase().startsWith('t') ? sayDay(next.date).toLowerCase() : longDay(next.date)}`}</Txt> : null}
      </View>
    </View>
    {hold ? <Note kind="care" icon="shield-check" title="Check with a doctor first">{`One of your health answers means it is safest to ask before you start.${shown ? ' You can read your plan in the meantime.' : ' Your plan is made around it once you have been seen.'}`}</Note>
      : live ? <Button testID="start" icon="play" label="Back to your workout" onPress={() => start()} />
      : w && !done ? <Button testID="start" icon="play" label="Start" spoken={`Start ${w.name}, ${w.minutes} minutes`} onPress={() => start(w)} />
      : next ? <Button testID="start" kind="quiet" style={styles.light} label={`See ${next.name}`} onPress={() => go('day', { id: next.id })} /> : null}
  </View>}>
    {done ? <Section title="What you did" action="Open it" onAction={() => go('session', { id: done.id })}><Rows>{done.moves.map((m) => <View key={m.id} style={styles.did}><Txt role="bodyStrong">{nameOf(m.id)}</Txt><SetLines id={m.id} sets={m.sets} done={m.sets.length} /></View>)}</Rows></Section>
      : w ? <Section title="What you'll do" action="Change" onAction={() => go('day', { id: w.id })}>
        <Rows label="Today's movements">{w.moves.map((m) => <Row key={m.key} testID={`today-${m.id}`} left={<Pic id={m.id} />} title={nameOf(m.id)} sub={sayMove(m, s.profile.units)} onPress={() => go('movement', { id: m.id })} />)}</Rows>
        {hold ? null : <Buttons>
          <Button fill kind="quiet" icon="timer" testID="shorter" label="Only 20 min" disabled={w.minutes <= 20} onPress={() => change('Today is now 20 minutes.', (f) => shorten(f, w.id))} />
          <Button fill kind="quiet" icon="calendar-days" testID="move" label="Another day" onPress={() => go('move-day', { id: w.id })} />
        </Buttons>}
      </Section> : null}
    {crew ? <Section title={crew.name} action="Open" onAction={() => go('group', { id: crew.id })}><Crew group={crew} /></Section> : null}
    <BodyWeek />
    <Rows><Row icon="zap" title="Five minutes for hips" sub="A short session, any time" onPress={() => go('snacks')} testID="today-snack" />
      {crew ? null : <Row icon="users-round" title="Work out with people you know" sub="Start a group or join one" onPress={() => go('people')} />}</Rows>
    {w && !done && lastTime(s, w.moves[0].id) ? <Section title="Last time you did this"><Stack gap="s20">{w.moves.slice(0, 2).map((m) => <LastTime key={m.key} id={m.id} named />)}</Stack></Section> : null}
  </Page>;
}
const useStyles = makeStyles(({ c, short }) => ({
  stage: { backgroundColor: c.stage, paddingHorizontal: size.gutter, paddingBottom: space.s20, borderBottomLeftRadius: size.radius, borderBottomRightRadius: size.radius, gap: space.s8 },
  date: { textAlign: 'center' }, hero: { minHeight: short ? 184 : 264, justifyContent: 'center' }, person: { position: 'absolute', right: -size.gutter, top: 0, bottom: 0, ...sizes.person }, words: { ...sizes.words, gap: space.s8 }, wordsWide: { width: '100%', paddingVertical: space.s16 },
  light: { backgroundColor: c.panel }, did: { padding: space.s16, gap: space.s8 },
}));
