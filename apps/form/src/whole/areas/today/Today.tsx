// Home. What is today, and one button to begin it. Any other day of the week opens in the same place with one tap.
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { longDay, monday, sayDay, shortDate, TODAY } from '../../core/dates';
import { countSets, nextWorkout, plural, setsDone, setsPlanned, todays, totalLifted, workoutOn } from '../../core/facts';
import { fits } from '../../core/care';
import { useWorkout } from '../../core/live';
import { useForm } from '../../core/store';
import type { Workout } from '../../core/types';
import { Button, Buttons, Note, Page, Row, Rows, Section, Tap, Txt, type IconName } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Pic } from '../../person';
import { useSpot } from '../../place';
import { shows } from '../account/Settings';
import { Crew } from '../people/Crew';
import { groups, peopleStart } from '../people/groups';
import { BodyWeek } from '../snacks/BodyWeek';
import { Hero, HeroList, Quiet } from './Hero';
import { Around, Places } from './Moves';
import { canGo, canShorten, capital, dayIs, dayWord, leaveOut, loggedOn, modeOf, onDay, sayOver, sayShifts, setMode, SHORT, shiftsFor, place, placeOf, placesOf, waiting, weekDone } from './changes';
import { sizes } from './tokens';
import { Weeks, type Over } from './Weeks';

const EASY = ['hip-hinge', 'standing-march', 'wall-push-up', 'hammer-curl'];
export const sizeOf = (w: Pick<Workout, 'minutes' | 'moves'>, brief?: boolean) => [`${w.minutes} min`, !brief && plural(w.moves.length, 'movement'), plural(countSets(w.moves), 'set')].filter(Boolean).join(', ');

export function Today() {
  const { s, go, change, mine } = useForm(), { start } = useWorkout(), styles = useStyles(), { roomy, short, narrow } = useLook(), { top } = useSpot(), [people] = mine('people', peopleStart), crew = groups.find((g) => !people.left.includes(g.id));
  const [day, setDay] = useState<string>(TODAY), [over, setOver] = useState<Over | null>(null), here = s.nav.tab === 'today';
  useEffect(() => { if (!here) setDay(TODAY); }, [here]);

  const w = workoutOn(s, day), log = loggedOn(s, day), is = dayIs(s, day), today = day === TODAY, hold = s.profile.onHold, next = nextWorkout(s), week = weekDone(s), late = waiting(s), first = !s.sessions.length, { live } = s, going = !!live && !!w && live.workoutId === w.id, name = s.profile.name;
  const move = (id: string, to: string) => { const shifts = shiftsFor(s, id, to); if (shifts.length) change(sayShifts(shifts), (f) => place(f, shifts)); };
  const open = (key = '') => w && go('day', { id: w.id, ...(key && { open: key }) });
  const when = [capital(dayWord(day)), w?.time].filter(Boolean).join(', ');

  let middle: ReactNode, main: ReactNode, quick: ReactNode, list: ReactNode;
  if (going && live) {
    const at = live.moves[live.at], done = new Set(live.moves.filter((m) => (live.done[m.key]?.length ?? 0) >= m.sets.length).map((m) => m.key)), view = { moves: live.moves, done, onOpen: () => go('workout') };
    middle = <Hero above="Under way" title={live.name} facts={`${at ? `Set ${live.set + 1} of ${at.sets.length}. ` : ''}${setsDone(live)} of ${setsPlanned(live)} sets done`} now={at?.key} {...view} />; list = <HeroList {...view} />;
  } else if (is === 'done' && log) {
    const view = { moves: log.moves.map((m, i) => ({ ...m, key: `${m.id}-${i}` })), onOpen: () => go('session', { id: log.id }) }, weight = totalLifted(log.moves);
    middle = <Hero above={today ? 'Done today' : `${capital(dayWord(day))}, done`} title={today ? `Nicely done${name ? `, ${name}` : ''}` : log.name} facts={`${log.minutes} min, ${plural(countSets(log.moves), 'set')}${weight && !narrow ? `, ${weight.toLocaleString('en-US')} lb lifted` : ''}`} logged {...view} />; list = <HeroList {...view} />;
    main = <Button testID="open-log" kind="quiet" style={styles.light} label="See everything you did" onPress={() => go('session', { id: log.id })} />;
    if (today && next) quick = <Tap testID="next" label={`Next, ${next.name}, ${dayWord(next.date)}`} onPress={() => setDay(next.date)} style={styles.next}><Txt tone="soft">{`Next: ${next.name} ${onDay(next.date)}`}</Txt></Tap>;
  } else if (w) {
    const view = { moves: w.moves, onOpen: open }, mode = modeOf(s, w.id), shorter = mode === 'short' || canShorten(w);
    middle = <Hero key={`${w.id}-${placeOf(s, w.id)}`} above={first && today ? `Your first workout${name ? `, ${name}` : ''}` : is === 'missed' ? `${capital(dayWord(day))}, still here for you` : when} title={w.name} facts={sizeOf(w, narrow && !roomy)} {...view} />; list = <HeroList {...view} />;
    main = hold ? null : today ? <Button testID="start" icon="play" label="Start" spoken={`Start ${w.name}, ${w.minutes} minutes`} onPress={() => start(w)} />
      : canGo(s, w.id, TODAY) ? <Button testID="do-today" kind="quiet" style={styles.light} label="Do it today" onPress={() => { move(w.id, TODAY); setDay(TODAY); }} /> : null;
    quick = hold ? null : <View style={roomy ? styles.stack : styles.quick}>
      {is === 'missed' ? <Quick testID="leave-out" label="Let it go" icon="check" onPress={() => { change(`${w.name} is out of this week.`, (f) => leaveOut(f, w.id)); setDay(TODAY); }} />
        : shorter ? <Quick testID="shorter" icon="timer" label={mode === 'short' ? 'Full length' : 'Shorter'} spoken={mode === 'short' ? 'Back to the full workout' : `Make it ${SHORT} minutes`} onPress={() => change(mode === 'short' ? `${w.name} is back to full length.` : `${w.name} is now ${SHORT} minutes: 3 movements, 2 sets each.`, (f) => setMode(f, w.id, mode === 'short' ? 'plan' : 'short'))} /> : null}
      <Quick testID="move" icon="calendar-days" label="Move" spoken={`Move ${w.name} to another day`} onPress={() => go('move-day', { id: w.id })} />
      <Quick testID="change-plan" icon="pencil" label="Change" spoken={`Change what is in ${w.name}`} onPress={() => open()} />
    </View>;
  } else {
    const empty = !next && !late, easy = EASY.find((id) => fits(s, id)), past = day < TODAY;
    middle = <Quiet above={capital(dayWord(day))} title={empty ? 'Nothing planned yet' : 'Rest day'} id={easy ?? EASY[0]}>{empty ? 'Pick a workout and the day you want to do it.' : week.of && week.done === week.of && !past ? `All ${plural(week.of, 'workout')} done this week.` : next ? `Next is ${next.name}, ${dayWord(next.date)}.` : 'Rest is when you get stronger.'}</Quiet>;
    main = past || hold ? null : empty ? <Button testID="plan-one" icon="plus" label="Choose a workout" onPress={() => go('add-workout', { date: day })} />
      : <Buttons>{today ? <Button fill testID="easy" kind="quiet" style={styles.light} label="Short session" onPress={() => go('snacks')} /> : null}<Button fill testID="plan-one" kind="quiet" style={styles.light} label="Add a workout" onPress={() => go('add-workout', { date: day })} /></Buttons>;
  }
  // A workout that is open comes before anything else, whatever day is showing.
  if (live && (going || today)) { main = <Button testID="start" icon="play" label={going ? 'Back to your workout' : `Back to ${live.name.toLowerCase()}`} onPress={() => start()} />; if (going) quick = null; }

  const now = todays(s);
  return <Page testID="today" title="Today" top={<View style={[styles.stage, { paddingTop: top }]}>
    {short && today ? null : <View style={styles.line}>
      <Txt role={over ? 'bodyStrong' : 'meta'} tone={over ? 'ink' : 'soft'} numberOfLines={roomy ? 2 : 1} style={roomy ? undefined : styles.grow} accessibilityLiveRegion={over ? 'polite' : 'none'} testID="today-line">{over ? sayOver(s, over.id, over.date) : `${longDay(TODAY)}, ${shortDate(TODAY)}`}</Txt>
      {over ? null : !today ? <Tap testID="back-today" label="Back to today" onPress={() => setDay(TODAY)} style={styles.back}><Txt role="bodyStrong" tone="action">Back to today</Txt></Tap> : week.of ? <Txt role="meta" tone="soft" digits>{week.done ? `${week.done} of ${week.of} done this week` : `${plural(week.of, 'workout')} this week`}</Txt> : null}
    </View>}
    <Weeks from={monday(TODAY)} picked={day} onPick={setDay} onMove={move} onOver={setOver} />
    <View style={styles.middle}>{middle}{over && short && today ? <View style={styles.overLine}><Txt role="bodyStrong" accessibilityLiveRegion="polite">{sayOver(s, over.id, over.date)}</Txt></View> : null}</View>
    {hold ? <Note kind="care" icon="shield-check" title="Check with a doctor first">{`One of your health answers means it's safest to ask before you start. ${now ? 'You can read your plan in the meantime.' : 'Your plan is made around it once you have been seen.'}`}</Note> : null}
    {w && today && is === 'planned' && !short ? <Places w={w} /> : null}
    {short && main ? <View style={styles.besideCoach}>{main}</View> : main}{w && today && is === 'planned' && short ? <Places w={w} /> : null}{quick}
  </View>}>
    {roomy && list ? <Section title={is === 'done' ? 'What you did' : going ? 'Your workout' : "What you'll do"}>{list}</Section> : null}
    {w && is !== 'done' && !live ? <Around key={w.id} w={w} left={today && placesOf(s).length > 0} /> : null}
    {first && now && !hold && now.moves.some((m) => m.find) ? <Note icon="dumbbell" title="Start light">Pick a weight you could lift a few more times. Form remembers it for next time.</Note> : null}
    {late && day !== late.date && !hold ? <Rows><Row testID="waiting" left={<Pic id={late.moves[0]?.id ?? ''} />} title={`${late.name} is still here`} sub={`From ${dayWord(late.date)}. Do it when it suits you, or let it go.`} onPress={() => setDay(late.date)} /></Rows> : null}
    {crew && shows(s.prefs, 'group') ? <Section title={crew.name} action="Open" onAction={() => go('group', { id: crew.id })}><Crew group={crew} /></Section> : null}
    {shows(s.prefs, 'body-week') ? <BodyWeek /> : null}
    {hold || !shows(s.prefs, 'short-session') || (today && is === 'free' && !!next) ? null : <Rows><Row left={<Pic id={['glute-bridge', 'sit-to-stand', 'standing-march'].find((id) => fits(s, id)) ?? 'standing-march'} />} title="Got five minutes?" sub="Short sessions for any time of day" onPress={() => go('snacks')} testID="today-snack" /></Rows>}
    {crew || !shows(s.prefs, 'group') ? null : <Rows><Row icon="users-round" title="Work out with people you know" sub="Start a group or join one" onPress={() => go('people')} /></Rows>}
  </Page>;
}
/** A small labelled action under the main button. */
function Quick({ label, icon, onPress, testID, spoken }: { label: string; icon: IconName; onPress: () => void; testID: string; spoken?: string }) {
  const styles = useStyles(), { narrow, roomy } = useLook();
  return <Button small fill={!roomy} kind="quiet" icon={narrow ? undefined : icon} testID={testID} label={label} spoken={spoken} onPress={onPress} style={styles.quickOne} />;
}
const useStyles = makeStyles(({ c, short, roomy }) => ({
  stage: { backgroundColor: c.stage, paddingHorizontal: size.gutter, paddingBottom: space.s8, borderBottomLeftRadius: size.radius, borderBottomRightRadius: size.radius, gap: space.s8 },
  line: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', gap: roomy ? 0 : space.s12, minHeight: space.s24 }, overLine: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: c.stage }, besideCoach: { marginRight: size.coach + space.s8 }, grow: { flex: 1, minWidth: 0 }, back: { justifyContent: 'center', minHeight: space.s24 }, middle: {},
  light: { backgroundColor: c.panel }, next: { minHeight: size.buttonSmall, alignItems: 'center', justifyContent: 'center' }, quick: { flexDirection: 'row', gap: space.s8 }, stack: { gap: space.s8 }, quickOne: { paddingHorizontal: space.s4, ...sizes.clear },
}));
