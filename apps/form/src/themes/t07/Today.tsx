// Today: a field in the colour of the movement being shown, the week high on an arc, one big way to start, then the group
// and a few exercise snacks. While a workout runs the field becomes that workout.
import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { shortDate } from '../core/history';
import { useInView } from '../core/inview';
import { EXERCISES, SNACKS, type Snack } from '../core/library';
import { currentItem, currentSet, doneOn, elapsedMs, elapsedClock, GROUP, PERSON, plannedOn, setsDone, upcoming, workoutMinutes, workoutSets, type PlannedWorkout, type Session } from '../core/model';
import { useThemeText, type FormApp } from '../core/useFormApp';
import { Flood, Glyph, MoveBall, Mover, Page, Pill, Roll, Splash, springOf, Squash, Swing, Txt, useCalm, useShell, useShellLook } from './kit';
import { Track } from './Track';
import { c, fade, hue as hues, hueOf, radius, share, sp, time, type Hue } from './tokens';
import { WeekArc } from './Week';

/** How long each movement plays before the field floods to the next one. */
const SHOW_MS = 5200;
const CURVE = sp[44];

export function Today({ app }: { app: FormApp }) {
  const { state } = app;
  const session = state.session && state.session.phase !== 'finished' ? state.session : null;
  const today = plannedOn(state, 0);
  const [field, setField] = useState<number>(sp[440]);
  const finished = doneOn(state, 0).some((entry) => entry.kind === 'workout');
  return (
    <Page name="today" field={field}>
      <View onLayout={(e) => setField(e.nativeEvent.layout.height)}>
        {session ? <Live app={app} session={session} /> : today && !finished ? <Planned app={app} workout={today} /> : <Rested app={app} />}
      </View>
      <Group app={app} />
      <Snacks app={app} />
    </Page>
  );
}

/* ---------------- the field ---------------- */

function Field({ app, tone, children }: { app: FormApp; tone: Hue; children: React.ReactNode }) {
  const { top } = useShell();
  const { width } = useWindowDimensions();
  useShellLook({ status: tone.on, blob: tone });
  const across = Math.min(width, 402);
  return (
    <Flood color={tone.base} style={{ paddingTop: top + sp[6] }}>
      <View style={s.hello}>
        <Txt role="lead" color={tone.on} header>{`Hi ${PERSON}`}</Txt>
        <Txt role="body" color={tone.on}>{shortDate(0)}</Txt>
      </View>
      <WeekArc state={app.state} selected={0} ink={tone.on} ground={tone.base}
        onSelect={(day) => { app.act({ type: 'select-day', day }); app.act({ type: 'tab', to: 'plan' }); }} />
      {children}
      <Svg width={across} height={CURVE} style={s.curve} aria-hidden><Path d={`M0 0Q${across / 2} ${CURVE * 1.9} ${across} 0V${CURVE + 1}H0Z`} fill={c.paper} /></Svg>
    </Flood>
  );
}

function Planned({ app, workout }: { app: FormApp; workout: PlannedWorkout }) {
  const calm = useCalm();
  const { large } = useThemeText();
  const { width } = useWindowDimensions();
  const [show, setShow] = useState(0);
  const [touched, setTouched] = useState(false);
  const { items } = workout;
  const shown = items[show % items.length];
  const tone = hueOf(shown.exerciseId);
  useEffect(() => {
    if (calm || touched) return undefined;
    const timer = setInterval(() => setShow((n) => n + 1), SHOW_MS);
    return () => clearInterval(timer);
  }, [calm, touched]);
  const size = Math.min(width, 402) * 0.6;
  return (
    <>
      <Field app={app} tone={tone}>
        <View style={[s.hero, large && s.heroLarge]}>
          <View style={[s.words, large && s.wordsLarge]}>
            <Txt role="title" color={tone.on} header>{workout.title}</Txt>
            <Txt role="body" color={tone.on}>{`${items.length} movements, about ${workoutMinutes(items)} minutes`}</Txt>
          </View>
          {large ? null : <Mover id={shown.exerciseId} hue={tone} size={size} playing style={s.mover} />}
        </View>
        <View style={s.balls}>
          {items.map((item, n) => {
            const on = n === show % items.length;
            const h = hueOf(item.exerciseId);
            return (
              <Squash key={item.key} give={0.18} state={{ selected: on }} label={`Show ${EXERCISES[item.exerciseId].name}`} onPress={() => { setTouched(true); setShow(n); }} style={s.ballTarget}>
                <View style={[s.ball, { backgroundColor: h.base }, on && s.ballOn]} />
              </Squash>
            );
          })}
          <Txt role="strong" color={tone.on} style={s.shownName}>{EXERCISES[shown.exerciseId].name}</Txt>
        </View>
      </Field>
      <View style={[s.start, large && s.startLarge]}><Pill wide icon="play" label="Start workout" hint="Shows what is in it first" onPress={() => app.act({ type: 'ready', id: workout.id })} /></View>
    </>
  );
}

function Live({ app, session }: { app: FormApp; session: Session }) {
  const item = currentItem(session);
  const tone = hueOf(item.exerciseId);
  const { large } = useThemeText();
  const paused = session.phase === 'paused';
  return (
    <>
      <Field app={app} tone={tone}>
        <View style={[s.hero, large && s.heroLarge]}>
          <View style={[s.words, s.wordsLive, large && s.wordsLarge]}>
            <Txt role="body" color={tone.on}>{`${session.title}${paused ? ', paused' : session.phase === 'rest' ? ', resting' : ''}`}</Txt>
            <Txt role="title" color={tone.on} header>{`Set ${session.at.set + 1} of ${item.sets.length}`}</Txt>
            <Txt role="lead" color={tone.on}>{EXERCISES[item.exerciseId].name}</Txt>
          </View>
          {large ? null : <Mover id={item.exerciseId} hue={tone} size={sp[180]} playing={!paused} style={s.moverLive} />}
        </View>
        <View style={s.liveTrack}>
          <Track session={session} ink={tone.on} />
          <Txt role="body" color={tone.on}>{`${setsDone(session)} of ${workoutSets(session.items)} sets done, ${elapsedClock(elapsedMs(session, app.now))} so far`}</Txt>
        </View>
      </Field>
      <View style={[s.start, large && s.startLarge]}><Pill wide icon="play" label={paused ? 'Carry on' : 'Back to workout'} hint={`${EXERCISES[item.exerciseId].name}, ${currentSet(session).reps} reps next`}
        onPress={() => app.act(paused ? { type: 'resume', now: Date.now() } : { type: 'tab', to: 'workout' })} /></View>
    </>
  );
}

function Rested({ app }: { app: FormApp }) {
  const next = upcoming(app.state)[0];
  const tone = next ? hueOf(next.items[0].exerciseId) : hues.sun;
  return (
    <>
      <Field app={app} tone={tone}>
        <View style={s.hero}>
          <View style={s.words}>
            <Txt role="title" color={tone.on} header>Done for today</Txt>
            <Txt role="body" color={tone.on}>{next ? `Enjoy the rest of it. Next up is ${next.title.toLowerCase()}.` : 'Enjoy the rest of it.'}</Txt>
          </View>
          {next ? <Mover id={next.items[0].exerciseId} hue={tone} size={sp[200]} playing style={s.moverLive} /> : null}
        </View>
      </Field>
      {next ? <View style={s.start}><Pill wide icon="calendar" label="See what’s next" onPress={() => { app.act({ type: 'select-day', day: next.day }); app.act({ type: 'tab', to: 'plan' }); }} /></View> : null}
    </>
  );
}

/* ---------------- group ---------------- */

const PEOPLE: Record<string, Hue> = { you: hues.cobalt, kit: hues.pink, robin: hues.green, sol: hues.sun };

function Group({ app }: { app: FormApp }) {
  const { ref, onLayout, seen } = useInView();
  const mine = app.state.history.filter((entry) => entry.kind === 'workout' && entry.day >= -2).length;
  const members = GROUP.members.map((member) => (member.id === 'you' ? { ...member, done: mine } : member));
  const balls = members.flatMap((member) => Array.from({ length: member.done }, () => member.id));
  const left = Math.max(0, GROUP.goal - balls.length);
  return (
    <View ref={ref} onLayout={onLayout} style={s.section}>
      <View style={s.groupHead}>
        <Txt role="heading" header style={s.shrink}>{GROUP.name}</Txt>
        <View style={s.count} accessible accessibilityLabel={`${balls.length} of ${GROUP.goal} workouts together this week`}>
          <Roll role="heading" text={String(balls.length)} start /><Txt role="body" color={c.soft}>{` of ${GROUP.goal} this week`}</Txt>
        </View>
      </View>
      <View style={s.tube} aria-hidden>
        {Array.from({ length: GROUP.goal }, (_, i) => <Rolling key={i} order={i} go={seen} tone={balls[i] ? PEOPLE[balls[i]] : null} />)}
      </View>
      <View style={s.people}>
        {members.map((member, i) => (
          <Swing key={member.id} from="below" order={i} style={s.person}>
            <View style={s.personIn} accessible accessibilityLabel={`${member.name}: ${member.done} of ${member.goal} workouts`}>
              <View style={[s.face, { backgroundColor: PEOPLE[member.id].base }]}>
                {member.done >= member.goal ? <Glyph name="check" size={24} color={PEOPLE[member.id].on} weight={3.6} /> : <Txt role="lead" color={PEOPLE[member.id].on}>{`${member.done}`}</Txt>}
              </View>
              <Txt role="strong" align="center">{member.name}</Txt>
            </View>
          </Swing>
        ))}
      </View>
      <Txt role="body" color={c.soft} align="center">{left ? `${left} more together and the week is yours.` : 'You all did it. What a week!'}</Txt>
    </View>
  );
}

/** One workout rolling along the tube to its place; an empty place waits where nobody has been yet. */
function Rolling({ order, go, tone }: { order: number; go: boolean; tone: Hue | null }) {
  const calm = useCalm();
  const at = useSharedValue(calm || !tone ? 0 : -(order + 2) * sp[22]);
  useEffect(() => { if (go && tone) at.value = calm ? 0 : withDelay((8 - Math.min(order, 8)) * time.stagger, withSpring(0, springOf('swing'))); }, [go, tone, calm, order, at]);
  const roll = useAnimatedStyle(() => ({ transform: [{ translateX: at.value }] }));
  return <Reanimated.View style={[s.place, tone ? { backgroundColor: tone.base } : s.empty, roll]} />;
}

/* ---------------- snacks ---------------- */

function Snacks({ app }: { app: FormApp }) {
  return (
    <View style={s.section}>
      <View>
        <Txt role="heading" header>Got two minutes?</Txt>
        <Txt role="body" color={c.soft}>Exercise snacks count too. Tap one when you’ve done it.</Txt>
      </View>
      <View style={s.bites}>{SNACKS.map((snack, i) => <Bite key={snack.id} app={app} snack={snack} order={i} />)}</View>
    </View>
  );
}

function Bite({ app, snack, order }: { app: FormApp; snack: Snack; order: number }) {
  const tone = hueOf(snack.exerciseId);
  const times = doneOn(app.state, 0).filter((entry) => entry.title === snack.name).length;
  return (
    <Swing from={order % 2 ? 'right' : 'left'} order={order}>
      <Squash label={`${snack.name}, ${snack.minutes} minutes. ${snack.line}${times ? ' Done today.' : ''}`} hint="Adds it to today" onPress={() => app.act({ type: 'snack', snack })}
        style={[s.bite, { backgroundColor: tone.wash }]}>
        <View><MoveBall id={snack.exerciseId} size={sp[72]} playing /><Splash beat={times} color={tone.base} size={sp[72]} /></View>
        <View style={s.biteWords}>
          <Txt role="lead">{snack.name}</Txt>
          <Txt role="body" color={tone.deep}>{snack.line}</Txt>
        </View>
        <View style={[s.minutes, { backgroundColor: times ? tone.base : c.white }]}>
          {times ? <Glyph name="check" size={24} color={tone.on} weight={3.6} /> : <Txt role="lead" color={tone.deep}>{`${snack.minutes}m`}</Txt>}
        </View>
      </Squash>
    </Swing>
  );
}

const s = StyleSheet.create({
  shrink: { flexShrink: 1 },
  hello: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', columnGap: sp[12], paddingHorizontal: sp[24], paddingBottom: sp[4] },
  hero: { minHeight: sp[220], justifyContent: 'center', paddingLeft: sp[24] },
  heroLarge: { minHeight: sp[120], paddingRight: sp[24], paddingTop: sp[12] },
  words: { zIndex: 1, maxWidth: share.words, gap: sp[6] },
  wordsLive: { marginBottom: sp[48] },
  wordsLarge: { maxWidth: share.full },
  mover: { position: 'absolute', right: -sp[16], top: -sp[18] },
  moverLive: { position: 'absolute', right: -sp[8], top: sp[24] },
  balls: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: sp[14], paddingBottom: CURVE + sp[2] },
  ballTarget: { width: sp[48], height: sp[48], marginRight: -sp[8], alignItems: 'center', justifyContent: 'center' },
  ball: { width: sp[24], height: sp[24], borderRadius: sp[12], borderWidth: sp[3], borderColor: c.white },
  ballOn: { width: sp[36], height: sp[36], borderRadius: sp[18], borderWidth: sp[5] },
  shownName: { flex: 1, paddingLeft: sp[16] },
  liveTrack: { paddingHorizontal: sp[20], paddingBottom: CURVE + sp[12], gap: sp[4] },
  curve: { position: 'absolute', bottom: -sp[1], left: 0 },
  startLarge: { paddingHorizontal: sp[24] },
  start: { marginTop: -CURVE, paddingHorizontal: sp[48] },
  section: { paddingHorizontal: sp[24], paddingTop: sp[24], gap: sp[14] },
  groupHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: sp[8] },
  count: { flexDirection: 'row', alignItems: 'baseline' },
  tube: { flexDirection: 'row', justifyContent: 'space-between', padding: sp[4], borderRadius: radius.pill, backgroundColor: c.mist, overflow: 'hidden' },
  place: { width: sp[24], height: sp[24], borderRadius: sp[12] },
  empty: { backgroundColor: c.white, opacity: fade.full },
  people: { flexDirection: 'row' },
  person: { flex: 1 },
  personIn: { alignItems: 'center', gap: sp[4] },
  face: { width: sp[52], height: sp[52], borderRadius: sp[26], alignItems: 'center', justifyContent: 'center' },
  bites: { gap: sp[10] },
  bite: { flexDirection: 'row', alignItems: 'center', gap: sp[14], minHeight: sp[96], padding: sp[12], borderRadius: radius.pill },
  biteWords: { flex: 1 },
  minutes: { width: sp[60], height: sp[60], borderRadius: sp[30], alignItems: 'center', justifyContent: 'center', marginRight: sp[4] },
});
