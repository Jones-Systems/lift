// The Workout tab: a page that names the workout before anything starts, then sets, rest, pause and the finished page.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { longDate, weightLike, type Feeling } from '../core/history';
import { EXERCISES, loadText, numberText, repsText, setText } from '../core/library';
import { canStep, clock, currentItem, currentSet, elapsedClock, elapsedMs, itemSummary, readyWorkout, restMsLeft, restNotes, sessionVolume, setsDone, workoutMinutes, workoutSets, type Session } from '../core/model';
import { BrushButton, c, Doodle, Page, PageTurn, PaperCard, Sheet, Sketch, sp, Stamp, Stepper, Tap, Txt, type ScreenProps } from './kit';
import { Choices } from './Plan';
import { Trail } from './Trail';
import { countWord } from './words';

export default function Workout({ app }: ScreenProps) {
  const { session } = app.state;
  const [swapping, setSwapping] = useState(app.state.launch === 'swap');
  if (!session) return <Ready app={app} />;
  const close = () => { setSwapping(false); app.act({ type: 'view', launch: null }); };
  return (
    <>
      {session.phase === 'work' ? <Active app={app} session={session} />
        : session.phase === 'rest' ? <Rest app={app} session={session} />
          : session.phase === 'paused' ? <Paused app={app} session={session} onSwap={() => setSwapping(true)} />
            : <Finished app={app} session={session} />}
      <Sheet open={swapping && session.phase !== 'finished'} title="Swap this exercise" onClose={close}>
        <Choices ids={EXERCISES[currentItem(session).exerciseId].swaps} onPick={(exerciseId) => { close(); app.act({ type: 'swap-now', exerciseId }); }} />
      </Sheet>
    </>
  );
}

function Ready({ app }: ScreenProps) {
  const { state, act } = app;
  const workout = readyWorkout(state);
  return (
    <Page name="workout" style={styles.page} footer={(
      <View style={styles.footer}>
        <BrushButton label="Start workout" icon="play" onPress={() => act({ type: 'start', now: Date.now() })} />
        <BrushButton variant="quiet" label="Not now" onPress={() => act({ type: 'tab', to: 'today' })} />
      </View>
    )}>
      <Txt role="hand" color={c.pencil}>{workout.day === 0 ? 'Today' : longDate(workout.day)}</Txt>
      <Txt role="title" heading>{workout.title}</Txt>
      <Txt>{countWord(workout.items.length, true)} movements, {workoutSets(workout.items)} sets, about {workoutMinutes(workout.items)} minutes.</Txt>
      <View style={styles.wrap}>
        {workout.items.map((item) => (
          <View key={item.key} style={styles.half}><Sketch exerciseId={item.exerciseId} size={110} square playing /><Txt role="label">{EXERCISES[item.exerciseId].name}</Txt><Txt role="small" color={c.inkSoft}>{itemSummary(item)}</Txt></View>
        ))}
      </View>
      <Txt role="heading" heading>Or another page</Txt>
      {state.plan.filter((other) => other.id !== workout.id).map((other) => (
        <PaperCard key={other.id} seed={other.day + 2}><Tap onPress={() => act({ type: 'ready', id: other.id })} style={styles.card}><Txt role="bodyStrong">{other.title}</Txt><Txt color={c.inkSoft}>{other.day === 0 ? 'Today' : longDate(other.day)}</Txt></Tap></PaperCard>
      ))}
    </Page>
  );
}

type Live = ScreenProps & { session: Session };
function Top({ app, session }: Live) {
  const { act, now } = app;
  return (
    <View style={styles.top}>
      <BrushButton variant="icon" icon="back" label="Back to the notebook" onPress={() => act({ type: 'tab', to: 'today' })} />
      <Txt role="hand">{elapsedClock(elapsedMs(session, now))}</Txt>
      <BrushButton variant="icon" icon="pause" label="Pause" onPress={() => act({ type: 'pause', now: Date.now() })} />
    </View>
  );
}

function Active({ app, session }: Live) {
  const { act } = app;
  const item = currentItem(session);
  const set = currentSet(session);
  const exercise = EXERCISES[item.exerciseId];
  const [how, setHow] = useState(false);
  return (
    <Page name="active" style={styles.tight}>
      <Top app={app} session={session} />
      <Trail session={session} onPick={(at) => act({ type: 'go-to', at })} />
      <View style={styles.row}>
        <View style={styles.grow}><Txt role="heading" heading>{exercise.name}</Txt><Txt role="handSmall">{exercise.cue}</Txt><BrushButton variant="quiet" label="How to" onPress={() => setHow(true)} /></View>
        <Sketch exerciseId={item.exerciseId} size={170} playing />
      </View>
      <View style={styles.row}>
        {item.sets.map((one, n) => (
          <Tap key={n} accessibilityLabel={`Set ${n + 1}, ${setText(item.exerciseId, one)}${one.done ? ', done' : ''}`} accessibilityState={{ selected: n === session.at.set }} onPress={() => act({ type: 'go-to', at: { item: session.at.item, set: n } })}>
            <PaperCard seed={n + 3} tone={one.done ? 'honey' : undefined} outline={n === session.at.set ? c.ink : undefined} style={styles.slip}><Txt role="label">{one.reps}{one.kg ? ` × ${one.kg} kg` : ''}</Txt></PaperCard>
          </Tap>
        ))}
      </View>
      <Stepper label="Reps" value={String(set.reps)} unit={exercise.unit} spoken={repsText(item.exerciseId, set.reps)} canLower={set.reps > 1} onChange={(direction) => act({ type: 'nudge', field: 'reps', direction })} />
      <Stepper label="Weight" value={set.kg ? String(set.kg) : 'Bodyweight'} unit={set.kg ? (exercise.each ? 'kg each' : 'kg') : undefined} spoken={loadText(item.exerciseId, set.kg)} canLower={set.kg > 0} onChange={(direction) => act({ type: 'nudge', field: 'kg', direction })} />
      <BrushButton label={`Log set ${session.at.set + 1}`} icon="check" onPress={() => act({ type: 'log-set', now: Date.now() })} />
      <View style={styles.between}>
        <BrushButton variant="quiet" icon="back" label="Back" disabled={!canStep(session, -1)} onPress={() => act({ type: 'step', direction: -1 })} />
        <BrushButton variant="quiet" icon="forward" iconEnd label="Next" disabled={!canStep(session, 1)} onPress={() => act({ type: 'step', direction: 1 })} />
      </View>
      <Sheet open={how} title={exercise.name} onClose={() => setHow(false)}>
        <Sketch exerciseId={item.exerciseId} size={220} playing style={styles.center} />
        {exercise.steps.map((step, i) => <Txt key={step} style={styles.step}>{i + 1}. {step}</Txt>)}
      </Sheet>
    </Page>
  );
}

function Rest({ app, session }: Live) {
  const { act, now } = app;
  const notes = restNotes(session);
  const [at, setAt] = useState(0);
  const [way, setWay] = useState<1 | -1>(1);
  const note = notes[at % notes.length];
  const left = restMsLeft(session, now);
  const turn = (by: 1 | -1) => { setWay(by); setAt((value) => (value + by + notes.length) % notes.length); };
  const { last } = session;
  return (
    <Page name="rest" style={styles.page}>
      <Top app={app} session={session} />
      <Trail session={session} />
      <View style={styles.row}><Doodle name="kettle" size={sp[112]} tint="honey" /><View style={styles.grow}><Txt role="handHuge">{clock(left)}</Txt><Txt>{left ? 'Take your time.' : 'Ready when you are.'}</Txt></View></View>
      <PageTurn id={note.id} direction={way}><PaperCard seed={at + 2} style={styles.card}><Txt role="heading">{note.title}</Txt><Txt>{note.text}</Txt></PaperCard></PageTurn>
      <View style={styles.between}>
        <BrushButton variant="icon" icon="back" label="Previous note" onPress={() => turn(-1)} />
        <Txt role="small">{at + 1} of {notes.length}</Txt>
        <BrushButton variant="icon" icon="forward" label="Next note" onPress={() => turn(1)} />
      </View>
      <BrushButton label="Start the next set" icon="play" onPress={() => act({ type: 'end-rest' })} />
      <View style={styles.between}>
        {last ? <BrushButton variant="quiet" label="Fix the last set" onPress={() => act({ type: 'undo-set', at: last })} /> : null}
        <BrushButton variant="quiet" label="15 seconds more" onPress={() => act({ type: 'more-rest', ms: 15000, now: Date.now() })} />
      </View>
    </Page>
  );
}

function Paused({ app, session, onSwap }: Live & { onSwap: () => void }) {
  const { act } = app;
  return (
    <Page name="paused" style={styles.page}>
      <Doodle name="bookmark" size={sp[96]} tint="coral" />
      <Txt role="title" heading>Your place is saved.</Txt>
      <Txt>{setsDone(session)} of {workoutSets(session.items)} sets done. Come back whenever you like.</Txt>
      <BrushButton label="Carry on" icon="play" onPress={() => act({ type: 'resume', now: Date.now() })} />
      <BrushButton variant="soft" tone="coral" label="I’m not feeling well" onPress={() => act({ type: 'ask', reason: 'unwell', now: Date.now() })} />
      <BrushButton variant="soft" tone="sky" label="This isn’t working for me" onPress={() => act({ type: 'ask', reason: 'stuck', now: Date.now() })} />
      <BrushButton variant="quiet" icon="swap" label="Swap this exercise" onPress={onSwap} />
      <BrushButton variant="quiet" label="Finish here" onPress={() => act({ type: 'finish', now: Date.now() })} />
    </Page>
  );
}

const FEELINGS = [['light', 'cloud', 'Easy'], ['good', 'sun', 'Good'], ['tough', 'rain', 'Tough']] as const;
function Finished({ app, session }: Live) {
  const { act, now } = app;
  const [feeling, setFeeling] = useState<Feeling | undefined>();
  const kg = sessionVolume(session);
  const sets = setsDone(session);
  const minutes = Math.max(1, Math.round(elapsedMs(session, now) / 60000));
  return (
    <Page name="finish" style={styles.page}>
      <Sketch exerciseId={session.items[0].exerciseId} size={240} cheer tone="honey" style={styles.center} />
      <Stamp on fresh tilt={-8} style={styles.center}><Txt role="hand" color={c.brush}>Done, {longDate(0)}</Txt></Stamp>
      <Txt role="title" heading>{session.title} is written down.</Txt>
      <Txt role="lead">{countWord(sets, true)} {sets === 1 ? 'set' : 'sets'} in {minutes} {minutes === 1 ? 'minute' : 'minutes'}.{kg ? ` You lifted ${numberText(kg)} kg, about ${weightLike(kg)}.` : ''}</Txt>
      <View style={styles.between}>
        {FEELINGS.map(([id, icon, label]) => <Tap key={id} accessibilityRole="radio" accessibilityState={{ selected: feeling === id }} onPress={() => setFeeling(id)} style={styles.feeling}><Doodle name={icon} size={44} tint={feeling === id ? 'honey' : undefined} /><Txt role="label">{label}</Txt></Tap>)}
      </View>
      <BrushButton label="Open it in my history" icon="book" onPress={() => act({ type: 'save', to: 'history', feeling })} />
      <BrushButton variant="quiet" label="Back to today" onPress={() => act({ type: 'save', to: 'today', feeling })} />
    </Page>
  );
}

const styles = StyleSheet.create({
  page: { gap: sp[14] },
  tight: { gap: sp[8] },
  footer: { flexDirection: 'row', alignItems: 'center', gap: sp[8], paddingHorizontal: sp[20], paddingVertical: sp[8] },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: sp[10] },
  between: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: sp[8] },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[16] },
  half: { flexGrow: 1, flexBasis: sp[140], alignItems: 'center' },
  grow: { flexGrow: 1, flexShrink: 1, flexBasis: sp[140] },
  card: { padding: sp[16], gap: sp[4] },
  slip: { padding: sp[14] },
  center: { alignSelf: 'center' },
  step: { marginTop: sp[10] },
  feeling: { alignItems: 'center', minWidth: sp[80] },
});
