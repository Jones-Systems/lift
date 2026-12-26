// Approach 1, One at a time. A screen asks one question or says one thing, as large as it will go, and the answer brings the
// next. What the standard view puts side by side, this puts one after another.
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { clock } from '../../variants/a/model';
import { BoldFigure, HowTo } from './BoldFigure';
import { ez, ezSize, type EzColor } from './easytokens';
import type { Flow } from './flow';
import { commas, liftedIn, loadText, MEASURE_TEXT, MEASURES, plural, setCount, weeksOf } from './log';
import { Arrive, BigButton, BigStepper, Confetti, Head, Pill, RestRing, Stage, Tabs, Trail, useBox, ViewPill, WeekColumns, Wordmark, WorkoutPath } from './parts';
import { Say, useEasyScale } from './Say';

const REST = 60;

function Answers({ children, tabs }: { children: ReactNode; tabs?: boolean }) {
  const { bottom } = useSafeAreaInsets();
  return <View style={[s.answers, { paddingBottom: tabs ? ezSize.gap : bottom + ezSize.tight }]}>{children}</View>;
}

/** The figure on a hill in front of the sun: the one picture on a screen that is not teaching a movement. */
function Scene({ children, party }: { children: (box: { width: number; height: number }) => ReactNode; party?: boolean }) {
  const [box, onLayout] = useBox();
  const sun = Math.min(box.height * 0.86, box.width * 0.8);
  return (
    <View style={s.scene} onLayout={onLayout}>
      {box.height ? <><View style={[s.sun, { width: sun, height: sun }]} />{party ? <Confetti /> : null}{children(box)}</> : null}
    </View>
  );
}

export function OneAtATime({ flow }: { flow: Flow }) {
  switch (flow.screen) {
    case 'ready': return <Ready flow={flow} />;
    case 'workout': return <Do flow={flow} />;
    case 'count': return <Count flow={flow} />;
    case 'rest': return <Rest flow={flow} />;
    case 'finish': return <Finish flow={flow} />;
    case 'progress': return <Progress flow={flow} />;
    case 'history': return <History flow={flow} />;
    default: return <Today flow={flow} />;
  }
}

function Today({ flow }: { flow: Flow }) {
  const begin = (short: boolean) => { flow.start(short); flow.go(flow.state.session ? 'workout' : 'ready'); };
  return (
    <Stage testID="ez-today" head={<Head><Wordmark /><ViewPill flow={flow} /></Head>} tail={<Tabs flow={flow} current="today" />}
      foot={<Answers tabs><BigButton testID="ez-start" label="Yes, 35 minutes" after="arrow-right" onPress={() => begin(false)} /><BigButton testID="ez-start-short" kind="plain" label="Just 20 minutes" onPress={() => begin(true)} /></Answers>}>
      <Say role="title" center header style={s.question}>Ready to move, Alex?</Say>
      <Scene>{({ width, height }) => <BoldFigure move="squat" state="cheer" width={width} height={height - ezSize.gap} mat={ez.leaf} />}</Scene>
    </Stage>
  );
}

const Stop = ({ flow }: { flow: Flow }) => <Pill testID="ez-stop" label="Stop" icon="x" spoken="Stop this workout" onPress={flow.leave} />;

function Ready({ flow }: { flow: Flow }) {
  const { move } = flow;
  const need = move.kg === 0 ? 'No weights for this one.' : `Get ${move.each ? 'two' : 'one'} ${move.kg} kg ${move.each ? 'dumbbells' : 'dumbbell'}.`;
  return (
    <Stage testID="ez-ready" field="sunPale" head={<Head><Trail flow={flow} field="sunPale" /><Stop flow={flow} /></Head>}
      foot={<Answers><BigButton testID="ez-got-it" label="I’m ready" after="arrow-right" onPress={() => flow.go('workout')} /></Answers>}>
      <Arrive id={move.id} style={s.turn}>
        <Say role="title" center header>{move.name}</Say>
        <Say center>{need}</Say>
        <Scene>{({ width, height }) => <BoldFigure move={move.id} state="start" width={width} height={height - ezSize.gap} mat={ez.leaf} />}</Scene>
      </Arrive>
    </Stage>
  );
}

function Do({ flow }: { flow: Flow }) {
  const { move, session, total, draft } = flow;
  return (
    <Stage testID="ez-workout" head={<Head><Trail flow={flow} /><Stop flow={flow} /></Head>}
      foot={<Answers><BigButton testID="ez-done" label="I did it" icon="check" onPress={() => flow.go('count')} /></Answers>}>
      <Arrive id={`${move.id}:${session.set}`} style={s.turn}>
        <Say role="title" center header>{move.name}</Say>
        <Say center>{`Set ${session.set} of ${total}`}</Say>
        <HowTo move={move.id} mat={ez.mat} />
        <Say center style={s.cue}>{move.cue}</Say>
        <Say role="heading" center>{draft.kg ? `${draft.reps} times${move.each ? ',' : ' with'} ${loadText(draft.kg, move.each)}` : `${draft.reps} times`}</Say>
      </Arrive>
    </Stage>
  );
}

function Count({ flow }: { flow: Flow }) {
  const { move, draft } = flow;
  const { roomy } = useEasyScale();
  const [weighing, setWeighing] = useState(false);
  const other = move.kg ? <BigButton testID="ez-other" kind="plain" label={weighing ? 'Back to reps' : 'Different weight'} onPress={() => setWeighing(!weighing)} /> : null;
  return (
    <Stage testID="ez-count" head={<Head><Trail flow={flow} /><Pill testID="ez-back" label="Back" icon="arrow-left" onPress={() => flow.go('workout')} /></Head>}
      foot={(
        <Answers>
          <BigButton testID="ez-save-set" label={draft.kg && !roomy ? `Save ${draft.reps} at ${draft.kg} kg` : `Save ${draft.reps}`} icon="check" onPress={flow.record} />
          {roomy ? null : other}
        </Answers>
      )}>
      <View style={s.turn}>
        <HowTo move={move.id} mat={ez.mat} />
        {roomy ? null : <Say center style={s.cue}>{move.cue}</Say>}
        <Arrive id={weighing ? 'kg' : 'reps'} from={weighing ? 1 : -1} style={s.asking}>
          <Say role="heading" center header>{weighing ? 'How heavy was it?' : 'How many did you do?'}</Say>
          {weighing ? <BigStepper name="weight" value={String(draft.kg)} unit={move.each ? 'kg each hand' : 'kg'} onStep={(direction) => flow.step('kg', direction)} />
            : <BigStepper name="reps" value={String(draft.reps)} unit={draft.reps === 1 ? 'rep' : 'reps'} onStep={(direction) => flow.step('reps', direction)} />}
        </Arrive>
        {roomy ? <View style={s.cue}>{other}</View> : null}
      </View>
    </Stage>
  );
}

function Rest({ flow }: { flow: Flow }) {
  const { seconds, resting, nextMove, session, total } = flow;
  const [box, onLayout] = useBox();
  const next = nextMove ? nextMove.name : `Set ${session.set} of ${total}`;
  const size = Math.max(ezSize.ringMin, Math.min(ezSize.ring, box.height, box.width - 2 * ezSize.gutter));
  return (
    <Stage testID="ez-rest" field="mat" head={<Head><Trail flow={flow} field="mat" /><Stop flow={flow} /></Head>}
      foot={(
        <Answers>
          <BigButton testID="ez-next" label={resting ? 'Go now' : 'Start'} after="arrow-right" onPress={() => flow.next(nextMove ? 'ready' : 'workout')} />
          {resting ? <BigButton testID="ez-longer" kind="plain" label="30 seconds more" onPress={flow.longer} /> : null}
        </Answers>
      )}>
      <View style={s.turn}>
        <Say role="title" center header>{resting ? 'Rest' : 'Ready when you are'}</Say>
        <View style={s.ringRoom} onLayout={onLayout}>
          <RestRing size={size} share={Math.min(1, seconds / REST)}><Say role="giant" fit={size * 0.34} center testID="ez-clock">{clock(seconds)}</Say></RestRing>
        </View>
        <Say center style={s.cue}>Next</Say>
        <Say role="heading" center>{next}</Say>
      </View>
    </Stage>
  );
}

function Finish({ flow }: { flow: Flow }) {
  const [card, setCard] = useState(0);
  const { finished } = flow;
  const field: EzColor = card === 0 ? 'sunPale' : 'paper';
  return (
    <Stage testID="ez-finish" field={field}
      foot={<Answers><BigButton testID={card < 2 ? 'ez-see-next' : 'ez-save'} label={card === 0 ? 'See what you did' : card === 1 ? 'And one more' : 'Save'} after={card < 2 ? 'arrow-right' : undefined} icon={card === 2 ? 'check' : undefined}
        onPress={() => (card < 2 ? setCard(card + 1) : flow.save())} /></Answers>}>
      <Arrive id={String(card)} style={s.turn}>
        {card === 0 ? (
          <>
            <Say role="title" center header style={s.question}>You did it, Alex!</Say>
            <Scene party>{({ width, height }) => <BoldFigure move="squat" state="cheer" width={width} height={height - ezSize.gap} mat={ez.leaf} />}</Scene>
          </>
        ) : card === 1 ? (
          <View style={s.fact}>
            <Say role="giant" center>{String(setCount(finished))}</Say>
            <Say role="heading" center header>{`sets in ${finished.minutes} minutes`}</Say>
            <View style={s.wide}><WorkoutPath moves={finished.moves} /></View>
          </View>
        ) : (
          <View style={s.fact}>
            <Say role="giant" center fit={ezSize.totals.weight}>{commas(liftedIn(finished))}</Say>
            <Say role="heading" center header>kilograms lifted</Say>
            <View style={s.wide}><WeekColumns weeks={weeksOf([finished, ...flow.log], 'weight').weeks} measure="weight" height={ezSize.chart} /></View>
            <Say center>Each column is a week.</Say>
          </View>
        )}
      </Arrive>
    </Stage>
  );
}

function Progress({ flow }: { flow: Flow }) {
  const [card, setCard] = useState({ at: 0, from: 1 as 1 | -1 });
  const measure = MEASURES[card.at];
  const text = MEASURE_TEXT[measure];
  const { weeks, total } = weeksOf(flow.log, measure);
  const last = card.at === MEASURES.length - 1;
  const [box, onLayout] = useBox();
  return (
    <Stage testID="ez-progress" head={<Head><Say role="body">{`${card.at + 1} of ${MEASURES.length}`}</Say><ViewPill flow={flow} /></Head>} tail={<Tabs flow={flow} current="progress" />}
      foot={(
        <View style={s.pager}>
          {card.at ? <Pill testID="ez-previous" label="Back" icon="arrow-left" onPress={() => setCard({ at: card.at - 1, from: -1 })} /> : null}
          <BigButton testID="ez-next-card" style={s.grow} label={last ? 'History' : MEASURE_TEXT[MEASURES[card.at + 1]].short} after="arrow-right" onPress={() => (last ? flow.go('history') : setCard({ at: card.at + 1, from: 1 }))} />
        </View>
      )}>
      <Arrive id={measure} from={card.from} style={s.turn}>
        <Say role="giant" center fit={ezSize.totals[measure]} testID="ez-total">{text.number(total)}</Say>
        <Say role="heading" center header>{text.words}</Say>
        <View style={s.chartRoom} onLayout={onLayout}>{box.height ? <WeekColumns key={measure} weeks={weeks} measure={measure} height={Math.min(box.height, ezSize.chart + ezSize.wide)} /> : null}</View>
      </Arrive>
    </Stage>
  );
}

function History({ flow }: { flow: Flow }) {
  const [at, setAt] = useState({ index: 0, from: 1 as 1 | -1 });
  const { roomy } = useEasyScale();
  const workout = flow.log[at.index];
  return (
    <Stage testID="ez-history" head={<Head><Pill testID="ez-back" label="Progress" icon="arrow-left" onPress={() => flow.go('progress')} /></Head>}
      foot={(
        <Answers>
          <View style={[s.pair, roomy && s.stack]}>
            {at.index ? <BigButton testID="ez-newer" style={!roomy && s.grow} kind="plain" icon="arrow-left" label="Newer" onPress={() => setAt({ index: at.index - 1, from: -1 })} /> : null}
            {at.index < flow.log.length - 1 ? <BigButton testID="ez-older" style={!roomy && s.grow} label="Older" after="arrow-right" onPress={() => setAt({ index: at.index + 1, from: 1 })} /> : null}
          </View>
        </Answers>
      )}>
      <Arrive id={workout.id} from={at.from} style={s.turn}>
        <Say role="title" center header>{workout.weekday}</Say>
        <Say role="heading" center>{workout.date}</Say>
        <Say center style={s.cue}>{`${plural(setCount(workout), 'set')} in ${workout.minutes} minutes`}</Say>
        <View style={s.middle}><WorkoutPath key={workout.id} moves={workout.moves} /></View>
      </Arrive>
    </Stage>
  );
}

const s = StyleSheet.create({
  answers: { paddingHorizontal: ezSize.gutter, paddingTop: ezSize.gap, gap: ezSize.gap },
  question: { paddingHorizontal: ezSize.gutter, paddingTop: ezSize.gap },
  scene: { flex: 1, minHeight: ezSize.figureMin, alignItems: 'center', justifyContent: 'flex-end', marginTop: ezSize.gap, overflow: 'hidden' },
  sun: { position: 'absolute', bottom: 0, borderRadius: ezSize.capsule, backgroundColor: ez.sun },
  turn: { flex: 1, paddingHorizontal: ezSize.gutter, paddingTop: ezSize.gap },
  cue: { paddingTop: ezSize.gap },
  asking: { paddingTop: ezSize.gap, gap: ezSize.tight },
  ringRoom: { flex: 1, minHeight: ezSize.ringMin, alignItems: 'center', justifyContent: 'center' },
  fact: { flex: 1, justifyContent: 'center', gap: ezSize.tight },
  wide: { alignSelf: 'stretch', paddingTop: ezSize.loose },
  chartRoom: { flex: 1, minHeight: ezSize.chartMin, justifyContent: 'center', marginVertical: ezSize.gap },
  pager: { flexDirection: 'row', alignItems: 'center', gap: ezSize.gap, paddingHorizontal: ezSize.gutter, paddingBottom: ezSize.gap },
  grow: { flex: 1 },
  pair: { flexDirection: 'row', gap: ezSize.gap },
  stack: { flexDirection: 'column' },
  middle: { flex: 1, justifyContent: 'center', paddingVertical: ezSize.gap },
});
