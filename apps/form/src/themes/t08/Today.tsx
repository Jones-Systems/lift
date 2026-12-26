// Today's entry in the journal: the date by hand, the week as seven small marks, what today holds, and the group.
import { useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { dateOf, longDate, mondayOf } from '../core/history';
import { useThemeText } from '../core/useFormApp';
import { EXERCISES, SNACKS, type ExerciseId } from '../core/library';
import { currentItem, currentSet, doneOn, elapsedMs, GROUP, PERSON, plannedOn, setsDone, upcoming, workoutMinutes, workoutSets, type PlannedWorkout, type Session } from '../core/model';
import { DayMark, dayNote } from './DayMark';
import { Face, Vine } from './Friends';
import {
  areaColor, areaPaint, Arrow, Blot, blot, BrushButton, c, Doodle, Page, paint, PaperCard, PencilCircle, Reveal, size, Sketch, sketchCueSpot, sp, Stamp, Tap, Txt, Underline, useBox, type DoodleName, type PaintName, type ScreenProps,
} from './kit';
import { Trail } from './Trail';
import { countWord, doneText, listWords } from './words';

export default function Today({ app }: ScreenProps) {
  const { state } = app;
  const today = plannedOn(state, 0);
  const done = doneOn(state, 0).find((entry) => entry.kind === 'workout');
  const live = state.session;
  return (
    <Page name="today" style={styles.page}>
      <Heading />
      <Week app={app} />
      {live ? <LiveEntry app={app} session={live} /> : done ? <DoneEntry app={app} /> : today ? <Entry app={app} workout={today} /> : <RestEntry app={app} />}
      <Group app={app} />
      <SnackScrap app={app} />
    </Page>
  );
}

function Heading() {
  const today = dateOf(0);
  const { large } = useThemeText();
  const { width } = useWindowDimensions();
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={longDate(0)} style={styles.heading}>
      <View style={styles.date}>
        <Txt role="handBig">{today.weekday}</Txt>
        <Txt role="hand" color={c.pencil}>{large ? today.monthShort : today.month} {today.date}</Txt>
      </View>
      {large && width < sp[360] + sp[20] ? null : <Doodle name="sun" size={sp[44]} tint="honey" />}
    </View>
  );
}

/* ---------------- the week ---------------- */

function Week({ app }: ScreenProps) {
  const { state, act } = app;
  return (
    <View style={styles.week}>
      {[-2, -1, 0, 1, 2, 3, 4].map((day) => {
        const date = dateOf(day);
        const note = dayNote(state, day);
        const today = day === 0;
        return (
          <Tap key={day} accessibilityLabel={`${today ? 'Today, ' : ''}${longDate(day)}, ${note.said}`} accessibilityHint="Opens this day in your plan"
            onPress={() => { act({ type: 'select-day', day }); act({ type: 'tab', to: 'plan' }); }} style={styles.day}>
            <Txt role="day" color={today ? c.ink : c.pencil}>{date.weekdayShort}</Txt>
            <DayMark note={note} strong={today} fresh={today && state.freshEntryId !== null} tilt={day % 2 ? 5 : -5} />
            <PencilCircle on={today} seed={4} spread={5} width={2} color={paint.coral.deep}>
              <Txt role="smallStrong" color={today ? c.ink : c.inkSoft} style={styles.dayNumber} align="center">{date.date}</Txt>
            </PencilCircle>
          </Tap>
        );
      })}
    </View>
  );
}

/* ---------------- today's entry ---------------- */

/** The widest single word a title is likely to hold at larger text, so it never breaks mid-word beside the drawing. */
const TITLE_ROOM = 214;

/** Words on one side, the figure on its puddle of paint on the other, overlapping like a sketchbook page. */
function Spread({ exerciseId, playing = true, tone, title, children, note, cheer = false }: {
  exerciseId: ExerciseId; playing?: boolean; tone?: PaintName; title: ReactNode; /** The rest of the sentence, under the title. */ children: ReactNode; note?: string; cheer?: boolean;
}) {
  const { width } = useWindowDimensions();
  const { large } = useThemeText();
  const wide = Math.min(width, sp[320] + sp[80]) - size.page * 2;
  const art = large ? Math.min(sp[140], wide - TITLE_ROOM) : Math.round(wide * 0.53);
  const [body, onBody] = useBox();
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  // Figure and arrow share one frame, so the arrow ends on the body and not somewhere near it.
  const spot = useMemo(() => (note && !large ? sketchCueSpot(exerciseId, art, { square: true }) : null), [note, large, exerciseId, art]);
  const tip = spot && body.h ? { x: body.w + sp[8] - art + spot.x, y: (body.h - art) / 2 + spot.y } : null;
  const run = tip && at ? { across: tip.x - at.x, down: tip.y - at.y } : null;
  const figure = (
    <View pointerEvents="none" style={[large ? styles.artLarge : styles.art, { width: art }]}>
      <Blot w={art * 1.12} h={art} tone={tone ?? areaPaint(exerciseId)} seed={6} rough={0.13} style={styles.artWash} />
      <Sketch exerciseId={exerciseId} size={art} square playing={playing} cheer={cheer} tone={tone} />
    </View>
  );
  // At larger text the drawing keeps the title company and the sentence takes the full width.
  if (large) return <View><View style={styles.titleLarge}><View style={styles.titleWords}>{title}</View>{figure}</View>{children}</View>;
  return (
    <View onLayout={onBody} style={styles.spread}>
      <View style={[styles.spreadWords, { paddingRight: art * 0.84 }]}>{title}{children}</View>
      {figure}
      {note ? (
        <View onLayout={({ nativeEvent: { layout } }) => setAt({ x: layout.x + layout.width + sp[6], y: layout.y + layout.height / 2 })} style={[styles.note, { maxWidth: wide - art * 0.84 }]}>
          {spot ? <Txt role="handSmall">{note}</Txt> : <Underline seed={7}><Txt role="handSmall">{note}</Txt></Underline>}
        </View>
      ) : null}
      {run && at && run.across > sp[14] ? (
        <Arrow w={run.across + sp[10]} h={Math.abs(run.down) + sp[12]} drop={run.down > 0} seed={3} bend={run.down > 0 ? 1 : -1} style={[styles.arrow, { left: at.x - sp[4], top: Math.min(at.y, at.y + run.down) - sp[6] }]} />
      ) : null}
    </View>
  );
}

function Entry({ app, workout }: ScreenProps & { workout: PlannedWorkout }) {
  const { act } = app;
  const first = workout.items[0].exerciseId;
  return (
    <View style={styles.entry}>
      <Spread exerciseId={first} note={EXERCISES[first].cue} title={<><Txt role="lead">Today is</Txt><Txt role="title" heading>{workout.title.toLowerCase()}.</Txt></>}>
        <Txt style={styles.gapTop}>
          {countWord(workout.items.length, true)} {workout.items.length === 1 ? 'movement' : 'movements'}, about {workoutMinutes(workout.items)} minutes:{' '}
          {listWords(workout.items.map((item) => EXERCISES[item.exerciseId].short.toLowerCase())).map((word, i) => (
            word.plain ? <Txt key={i}>{word.text}</Txt> : <Txt key={i} role="bodyStrong" color={areaColor(workout.items[word.index].exerciseId).deep}>{word.text}</Txt>
          ))}.
        </Txt>
      </Spread>
      <View style={styles.actions}>
        <BrushButton label="Get ready" accessibilityHint={`Shows what is in ${workout.title.toLowerCase()} before you start`} onPress={() => act({ type: 'ready', id: workout.id })} style={styles.grow} />
        <BrushButton variant="quiet" label="Change it" onPress={() => { act({ type: 'select-day', day: 0 }); act({ type: 'tab', to: 'plan' }); }} />
      </View>
    </View>
  );
}

function LiveEntry({ app, session }: ScreenProps & { session: Session }) {
  const { act, now } = app;
  const item = currentItem(session);
  const set = currentSet(session);
  const total = workoutSets(session.items);
  const count = setsDone(session);
  const over = session.phase === 'finished';
  const exercise = EXERCISES[item.exerciseId];
  const minutes = Math.max(1, Math.round(elapsedMs(session, now) / 60000));
  return (
    <View style={styles.entry}>
      <Spread exerciseId={item.exerciseId} cheer={over} playing={session.phase !== 'paused'} note={over ? undefined : exercise.cue} title={over ? <Txt role="title" heading>All written down.</Txt> : (
        <>
          <Txt role="lead">{session.phase === 'paused' ? 'Paused at' : session.phase === 'rest' ? 'Resting before' : 'You’re on'}</Txt>
          <Txt role="title" heading>set {session.at.set + 1} of {item.sets.length},</Txt>
        </>
      )}>
        {over
          ? <Txt style={styles.gapTop}>{countWord(count, true)} {count === 1 ? 'set' : 'sets'} in {minutes} {minutes === 1 ? 'minute' : 'minutes'}. Your page is waiting for its last line.</Txt>
          : (
            <>
              <Txt role="lead" color={areaColor(item.exerciseId).deep}>{exercise.name.toLowerCase()}.</Txt>
              <Txt style={styles.gapTop}>{count} of {total} sets done, {minutes} {minutes === 1 ? 'minute' : 'minutes'} in.{set.kg ? '' : ' Bodyweight next.'}</Txt>
            </>
          )}
      </Spread>
      <View accessible accessibilityRole="progressbar" accessibilityLabel={`${session.title}: ${count} of ${total} sets done`} accessibilityValue={{ min: 0, max: total, now: count }}>
        <Trail session={session} />
      </View>
      <BrushButton label={over ? 'Finish the page' : 'Back to my workout'} icon={over ? 'pencil' : 'play'} onPress={() => (session.phase === 'paused' ? act({ type: 'resume', now: Date.now() }) : act({ type: 'tab', to: 'workout' }))} />
    </View>
  );
}

function DoneEntry({ app }: ScreenProps) {
  const { state, act } = app;
  const entry = doneOn(state, 0).find((one) => one.kind === 'workout');
  const next = upcoming(state)[0];
  if (!entry) return null;
  return (
    <View style={styles.entry}>
      <Spread exerciseId={entry.items[0].exerciseId} cheer tone="honey" title={<><Txt role="lead">You did</Txt><Txt role="title" heading>{entry.title.toLowerCase()}.</Txt></>}>
        <Txt style={styles.gapTop}>{doneText(entry)}{next ? ` Next is ${next.title.toLowerCase()} on ${dateOf(next.day).weekday}.` : ''}</Txt>
      </Spread>
      <BrushButton variant="soft" label="Read it in my history" icon="book" onPress={() => { act({ type: 'tab', to: 'progress' }); act({ type: 'view', launch: 'history' }); }} />
    </View>
  );
}

function RestEntry({ app }: ScreenProps) {
  return (
    <View style={styles.entry}>
      <View style={styles.restRow}>
        <Doodle name="tea" size={sp[96]} tint="honey" />
        <View style={styles.shrink}>
          <Txt role="title" heading>A rest day.</Txt>
          <Txt style={styles.gapTop}>Muscles grow while you put your feet up, {PERSON}. Put the kettle on.</Txt>
        </View>
      </View>
      <BrushButton variant="soft" label="See my week" icon="calendar" onPress={() => app.act({ type: 'tab', to: 'plan' })} />
    </View>
  );
}

/* ---------------- the group ---------------- */

function Group({ app }: ScreenProps) {
  const { state } = app;
  const { large } = useThemeText();
  const today = doneOn(state, 0).find((entry) => entry.kind === 'workout');
  const [who, setWho] = useState(today ? 'you' : 'robin');
  // Your own row counts this week's real entries, so a workout just saved paints the next leaf.
  const mine = state.history.filter((entry) => entry.kind === 'workout' && entry.day >= mondayOf(0)).length;
  const members = GROUP.members.map((member) => (member.id === 'you' ? { ...member, done: mine, goal: Math.max(member.goal, mine), line: today ? `You did ${today.title.toLowerCase()} today.` : member.line } : member));
  const done = members.reduce((sum, member) => sum + member.done, 0);
  const picked = members.find((member) => member.id === who) ?? members[0];
  return (
    <View style={styles.group}>
      <View style={styles.groupHead}>
        <Txt role="heading" heading>{GROUP.name}</Txt>
        <Txt role="label" color={paint.sage.deep}>{done} of {GROUP.goal} this week</Txt>
      </View>
      <Vine goal={GROUP.goal} done={Math.min(done, GROUP.goal)} />
      <View style={large ? styles.peopleTall : styles.people}>
        {members.map((member, i) => {
          const here = member.id === who;
          return (
            <Tap key={member.id} accessibilityLabel={`${member.name}: ${member.done} of ${member.goal} workouts. ${member.line}`} accessibilityState={{ selected: here }} onPress={() => setWho(member.id)} style={[styles.person, large && styles.personTall]}>
              <PencilCircle on={here} seed={i + 6} spread={2} width={2}><Face id={member.id} size={sp[64]} /></PencilCircle>
              <Txt role="smallStrong">{member.name}</Txt>
              <View style={styles.dots}>
                {Array.from({ length: member.goal }, (_, n) => <PaintDot key={n} filled={n < member.done} seed={i * 3 + n} />)}
              </View>
            </Tap>
          );
        })}
      </View>
      <PaperCard seed={picked.id.length} tilt={-0.6} style={styles.said}>
        <Txt role="handSmall" accessibilityLiveRegion="polite">{picked.id === 'you' ? '' : `${picked.name}: `}{picked.line}</Txt>
      </PaperCard>
    </View>
  );
}

/** A dab of paint for a workout done, a pencil ring for one still to come. */
function PaintDot({ filled, seed }: { filled: boolean; seed: number }) {
  return (
    <Svg width={15} height={15} viewBox="-1 -1 15 15">
      <Path d={blot(13, 13, seed + 2, 0.08, 9)} fill={filled ? paint.honey.mid : 'none'} stroke={filled ? paint.honey.deep : c.pencil} strokeWidth={filled ? 1.1 : 1} />
    </Svg>
  );
}

/* ---------------- a snack, taped in ---------------- */

function SnackScrap({ app }: ScreenProps) {
  const { state, act } = app;
  const snack = SNACKS[0];
  const did = doneOn(state, 0).some((entry) => entry.kind === 'snack' && entry.title === snack.name);
  return (
    <Reveal tilt={2.4}>
      <PaperCard seed={9} tilt={0.8} tone="honey" tape="left" style={styles.scrap}>
        <View style={styles.scrapArt}><Sketch exerciseId={snack.exerciseId} size={92} maxHeight={116} square playing /></View>
        <View style={styles.scrapWords}>
          <Underline color={paint.honey.deep}><Txt role="handSmall">{snack.line}</Txt></Underline>
          <Txt role="bodyStrong" style={styles.gapTop}>{`${EXERCISES[snack.exerciseId].reps} calf raises, ${snack.minutes}\u00a0minutes`}</Txt>
          <View style={styles.scrapAction}>
            {did
              ? <Stamp on fresh tilt={-5} ring={paint.sage.mid} style={styles.stamped}><View style={styles.didIt}><Doodle name="check" size={24} color={paint.sage.deep} /><Txt role="label" color={paint.sage.deep}>Counted today</Txt></View></Stamp>
              : <BrushButton variant="soft" tone="sage" label="I did it" icon={'check' satisfies DoodleName} onPress={() => act({ type: 'snack', snack })} />}
          </View>
        </View>
      </PaperCard>
    </Reveal>
  );
}

const styles = StyleSheet.create({
  page: { gap: sp[14] },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  date: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: sp[10], flexShrink: 1 },
  week: { flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: -sp[8] },
  day: { flex: 1, alignItems: 'center', minWidth: 0, gap: sp[2] },
  dayNumber: { minWidth: sp[24] },
  entry: { gap: sp[12] },
  spread: { justifyContent: 'center' },
  spreadWords: { zIndex: 1, minHeight: sp[160], justifyContent: 'center' },
  art: { position: 'absolute', right: -sp[8], top: 0, bottom: 0, justifyContent: 'center' },
  artLarge: { justifyContent: 'center' },
  titleLarge: { flexDirection: 'row', alignItems: 'center', gap: sp[4] },
  titleWords: { flex: 1 },
  artWash: { position: 'absolute', left: -sp[6] },
  note: { alignSelf: 'flex-start', marginTop: sp[4] },
  arrow: { position: 'absolute' },
  gapTop: { marginTop: sp[6] },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: sp[6], marginTop: sp[10] },
  grow: { flexGrow: 1 },
  shrink: { flexShrink: 1 },
  restRow: { flexDirection: 'row', alignItems: 'center', gap: sp[14] },
  group: { gap: sp[2], marginTop: sp[4] },
  groupHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: sp[6] },
  people: { flexDirection: 'row', justifyContent: 'space-between' },
  peopleTall: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around', gap: sp[14] },
  person: { alignItems: 'center', minWidth: sp[72], gap: sp[2] },
  personTall: { minWidth: sp[140] },
  dots: { flexDirection: 'row', gap: sp[2] },
  said: { alignSelf: 'center', paddingHorizontal: sp[20], paddingVertical: sp[8], marginTop: sp[8] },
  scrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: sp[14], padding: sp[16], paddingTop: sp[20], marginTop: sp[14] },
  scrapArt: { alignItems: 'center' },
  scrapWords: { flex: 1, minWidth: sp[180] },
  scrapAction: { marginTop: sp[8], alignSelf: 'flex-start', minHeight: size.button, justifyContent: 'center' },
  stamped: { alignSelf: 'flex-start' },
  didIt: { flexDirection: 'row', alignItems: 'center', gap: sp[6], padding: sp[6] },
});
