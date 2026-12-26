// Approach 2, Big and bold. Made to be read with the phone on the floor beside the mat: a light sky with the figure, a dark
// hill underneath, and the hill is the button. One number, one word, one place to press, anywhere on the hill.
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useDerivedValue, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { clock } from '../../variants/a/model';
import { motionEasing } from '../shared/motion';
import { useReduceMotion } from '../shared/motionProvider';
import { BoldFigure, HowTo } from './BoldFigure';
import { ez, ezSize, type EzColor } from './easytokens';
import { EzIcon, type IconName } from './EzIcon';
import type { Flow } from './flow';
import { MEASURE_TEXT, MEASURES, plural, setCount, weeksOf, type Measure, type Workout } from './log';
import { Arrive, BigButton, BigStepper, Confetti, Edge, Head, Pill, SetRow, Stage, Tabs, Trail, useBox, ViewPill, WeekColumns, Wordmark } from './parts';
import { Say, useEasyScale } from './Say';

const REST = 60;
const SECOND = 1000;

export function BigAndBold({ flow }: { flow: Flow }) {
  switch (flow.screen) {
    case 'workout': case 'count': case 'ready': return <Workout flow={flow} />;
    case 'rest': return <Rest flow={flow} />;
    case 'finish': return <Finish flow={flow} />;
    case 'progress': return <Progress flow={flow} />;
    case 'history': return <History flow={flow} />;
    default: return <Today flow={flow} />;
  }
}

/** The hill: everything below the horizon is one button. */
function Hill({ onPress, label, children, testID, cut = 0, tabs }: { onPress: () => void; label: string; children: ReactNode; testID: string; cut?: number; tabs?: boolean }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}>
      {({ pressed }) => (
        <View style={[s.hill, { backgroundColor: pressed ? ez.leafPressed : ez.leaf, paddingBottom: tabs ? ezSize.loose : bottom + ezSize.gap }]}>
          <Edge color={pressed ? ez.leafPressed : ez.leaf} cut={cut} />
          {children}
        </View>
      )}
    </Pressable>
  );
}
/** What pressing the hill does, in the one shape on it that looks like a button. */
const Does = ({ label, icon }: { label: string; icon: IconName }) => (
  <View style={s.does}><EzIcon name={icon} size={ezSize.iconLarge} /><Say role="button" style={s.shrink}>{label}</Say></View>
);

function Today({ flow }: { flow: Flow }) {
  const [box, onLayout] = useBox();
  const going = !!flow.state.session;
  return (
    <Stage testID="ez-today" field="sun" head={<Head><Wordmark /><ViewPill flow={flow} field="sun" /></Head>} tail={<Tabs flow={flow} current="today" />}
      foot={(
        <Hill testID="ez-start" tabs label={going ? 'Keep going' : `Start, ${flow.minutes} minutes`} onPress={() => { flow.start(flow.state.plan === 'short'); flow.go('workout'); }}>
          <Say role="number" tone="white" fit={ezSize.step}>{`${flow.minutes} minutes`}</Say>
          <Does label={going ? 'Keep going' : 'Start'} icon="play" />
        </Hill>
      )}>
      <Say role="title" header style={s.hello}>Hello, Alex.</Say>
      <View style={s.sky} onLayout={onLayout}>{box.height ? <BoldFigure move="squat" state="cheer" width={box.width} height={box.height - 2 * ezSize.gap} /> : null}</View>
    </Stage>
  );
}

function Workout({ flow }: { flow: Flow }) {
  const { move, draft, session, total } = flow;
  const { roomy } = useEasyScale();
  return (
    <Stage testID="ez-workout" field="sun" head={<Head><Trail flow={flow} field="sun" /><Pill testID="ez-stop" label="Stop" icon="x" field="sun" spoken="Stop this workout" onPress={flow.leave} /></Head>}
      foot={(
        <Hill testID="ez-done" cut={1} label={`Done. Save ${draft.reps} reps${draft.kg ? ` at ${draft.kg} kilograms` : ''}`} onPress={flow.record}>
          <View style={[s.amount, roomy && s.amountRoomy]}>
            <Say role="giant" tone="white" style={s.tight}>{String(draft.reps)}</Say>
            <View style={s.units}><Say role="number" tone="white" fit={ezSize.iconLarge}>reps</Say><Say role="number" tone="white" fit={ezSize.iconLarge}>{draft.kg ? `${draft.kg} kg${move.each ? ' × 2' : ''}` : 'no weight'}</Say></View>
          </View>
          <Does label="Done" icon="check" />
        </Hill>
      )}>
      <Arrive id={`${move.id}:${session.set}`} from={0} style={s.show}>
        <Say role="title" header>{move.name}</Say>
        <Say>{`Set ${session.set} of ${total}`}</Say>
        <HowTo move={move.id} field={ez.sun} />
        <Say role="heading" center style={s.cue}>{move.cue}</Say>
      </Arrive>
    </Stage>
  );
}

/**
 * The hill is the clock. It stands high when a set is saved and sinks as the rest goes by, with the time riding on it, and
 * stops exactly where the next set's hill begins. The time always sits on light sky, so it never loses contrast.
 */
function Rest({ flow }: { flow: Flow }) {
  const { seconds, resting, last, nextMove, move, session, total } = flow;
  const { top, bottom } = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const { size } = useEasyScale();
  const [box, onLayout] = useBox();
  const [foot, onFoot] = useBox();
  const [changing, setChanging] = useState(false);
  const ready = box.height > 0 && foot.height > 0;
  const lowest = foot.height;
  const highest = Math.max(lowest, box.height - top - ezSize.target - size('giant') - ezSize.edge - ezSize.gap);
  const target = lowest + (highest - lowest) * Math.min(1, seconds / REST);
  const settled = useSharedValue(false);
  const level = useDerivedValue(() => {
    if (!ready) return target;
    const first = !settled.value;
    settled.value = true;
    if (reduceMotion) return target;
    // The first move is up from where the set's own hill stood, so saving a set and starting the rest is one motion.
    return first ? withSequence(withTiming(lowest, { duration: 0 }), withTiming(target, { duration: SECOND / 2, easing: motionEasing.out })) : withTiming(target, { duration: SECOND, easing: motionEasing.linear });
  }, [target, lowest, reduceMotion, ready]);
  const riding = useAnimatedStyle(() => ({ transform: [{ translateY: box.height - level.value }] }));
  const next = nextMove ? nextMove.name : `Set ${session.set} of ${total}`;
  const sky = box.height - lowest - top - ezSize.target - ezSize.edge;
  return (
    <View testID="ez-rest" style={s.rest} onLayout={onLayout}>
      {ready ? (
        <Reanimated.View style={[s.riding, { height: box.height }, riding]}>
          <Edge color={ez.leaf} cut={1} />
          <View style={s.rider}>
            {changing ? null : resting ? <Say role="giant" center testID="ez-clock" style={s.clock}>{clock(seconds)}</Say>
              : <BoldFigure move={(nextMove ?? move).id} state="start" width={box.width} height={Math.min(sky, ezSize.figureMax)} />}
          </View>
        </Reanimated.View>
      ) : null}
      <View style={{ paddingTop: top }}>
        <Head>
          <Say role="title" header style={s.shrink}>{resting ? 'Rest' : 'Ready!'}</Say>
          {last && !changing ? <Pill testID="ez-change" label={`Change ${plural(last.reps, 'rep')}`} spoken={`You saved ${plural(last.reps, 'rep')}. Change it`} field="sun" onPress={() => setChanging(true)} /> : null}
        </Head>
      </View>
      <View style={[s.restFoot, { paddingBottom: bottom + ezSize.gap }]} onLayout={onFoot}>
        <View><Say tone="white">Next</Say><Say role="heading" tone="white">{next}</Say></View>
        <BigButton testID="ez-next" kind="onLeaf" label={resting ? 'Go now' : 'Start'} icon="play" onPress={() => flow.next()} />
      </View>
      {last && changing ? (
        <View style={[s.change, { top: top + ezSize.step }]}>
          <Say role="heading" center header>{`Change set ${last.set}`}</Say>
          <BigStepper name="reps" value={String(last.reps)} unit={last.reps === 1 ? 'rep' : 'reps'} onStep={(direction) => flow.amend('reps', direction)} />
          {last.kg ? <BigStepper name="weight" value={String(last.kg)} unit="kg" onStep={(direction) => flow.amend('kg', direction)} /> : null}
          <BigButton testID="ez-changed" label="That’s right" icon="check" onPress={() => setChanging(false)} />
        </View>
      ) : null}
    </View>
  );
}

function Finish({ flow }: { flow: Flow }) {
  const [box, onLayout] = useBox();
  const { finished } = flow;
  return (
    <Stage testID="ez-finish" field="sun" foot={(
      <Hill testID="ez-save" cut={2} label={`Save. ${setCount(finished)} sets in ${finished.minutes} minutes`} onPress={flow.save}>
        <View style={s.amount}>
          <Say role="giant" tone="white" style={s.tight}>{String(setCount(finished))}</Say>
          <View style={s.units}><Say role="number" tone="white" fit={ezSize.iconLarge}>sets done</Say><Say role="number" tone="white" fit={ezSize.iconLarge}>{`${finished.minutes} min`}</Say></View>
        </View>
        <Does label="Save it" icon="check" />
      </Hill>
    )}>
      <Say role="title" center header style={s.cheer}>You did it, Alex!</Say>
      <View style={s.sky} onLayout={onLayout}>
        <Confetti onSun />
        {box.height ? <BoldFigure move="squat" state="cheer" width={box.width} height={box.height - 2 * ezSize.gap} /> : null}
      </View>
    </Stage>
  );
}

const FIELD: Record<Measure, EzColor> = { workouts: 'sun', weight: 'mat', minutes: 'coralPale' };
function Progress({ flow }: { flow: Flow }) {
  const [measure, setMeasure] = useState<Measure>('workouts');
  const [box, onLayout] = useBox();
  const { weeks, total } = weeksOf(flow.log, measure);
  const text = MEASURE_TEXT[measure];
  const field = FIELD[measure];
  return (
    <Stage testID="ez-progress" field={field} head={<Head><Pill testID="ez-history" label="History" icon="rotate-ccw-clock" field={field} onPress={() => flow.go('history')} /><ViewPill flow={flow} field={field} /></Head>} tail={<Tabs flow={flow} current="progress" />}
      foot={(
        <View style={[s.hill, s.choices]}>
          <Edge color={ez.leaf} cut={2} />
          {MEASURES.map((id) => {
            const on = id === measure;
            return (
              <Pressable key={id} testID={`ez-measure-${id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={MEASURE_TEXT[id].short} onPress={() => setMeasure(id)} style={[s.choice, on && s.choiceOn]}>
                <EzIcon name={MEASURE_TEXT[id].icon} tone={on ? 'ink' : 'white'} size={ezSize.iconLarge - 4} />
                <Say role="label" tone={on ? 'ink' : 'white'} center>{MEASURE_TEXT[id].short}</Say>
              </Pressable>
            );
          })}
        </View>
      )}>
      <Arrive id={measure} from={0} style={s.show}>
        <Say role="giant" fit={ezSize.totals[measure]} testID="ez-total" style={measure === 'workouts' ? s.tight : s.total}>{text.number(total)}</Say>
        <Say role="heading" header>{text.words}</Say>
        <View style={s.chartRoom} onLayout={onLayout}>{box.height ? <WeekColumns key={measure} weeks={weeks} measure={measure} height={box.height - ezSize.wide - ezSize.gap} /> : null}</View>
      </Arrive>
    </Stage>
  );
}

const BANDS: readonly EzColor[] = ['sun', 'mat', 'coralPale'];
function History({ flow }: { flow: Flow }) {
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<{ workout: Workout; field: EzColor } | null>(null);
  const { bottom } = useSafeAreaInsets();
  const shown = flow.log.slice(page * BANDS.length, (page + 1) * BANDS.length);
  const more = (page + 1) * BANDS.length < flow.log.length;
  if (open) {
    const { workout, field } = open;
    return (
      <Stage testID="ez-history-open" field={field} head={<Head><Say role="heading" header style={s.shrink}>{`${workout.weekday}, ${workout.date}`}</Say><Pill testID="ez-close" label="Close" icon="x" field={field} onPress={() => setOpen(null)} /></Head>}>
        <Arrive id={workout.id} from={0} style={[s.rows, { paddingBottom: bottom + ezSize.gap }]}>{workout.moves.map((move, index) => <SetRow key={move.id} move={move} index={index} />)}</Arrive>
      </Stage>
    );
  }
  return (
    <Stage testID="ez-history" field="paper" head={<Head><Say role="title" header>History</Say><Pill testID="ez-back" label="Back" icon="arrow-left" onPress={() => flow.go('progress')} /></Head>}
      foot={(
        <View style={[s.hill, s.choices, { paddingBottom: bottom + ezSize.gap }]}>
          <Edge color={ez.leaf} cut={1} />
          {page ? <BigButton testID="ez-newer" style={s.grow} kind="onLeaf" icon="arrow-left" label="Newer" onPress={() => setPage(page - 1)} /> : null}
          {more ? <BigButton testID="ez-older" style={s.grow} kind="onLeaf" after="arrow-right" label="Older" onPress={() => setPage(page + 1)} /> : null}
        </View>
      )}>
      <Arrive id={String(page)} style={s.bands}>
        {shown.map((workout, index) => (
          <Pressable key={workout.id} testID={`ez-workout-${workout.id}`} accessibilityRole="button" accessibilityLabel={`${workout.weekday}, ${workout.date}. ${plural(setCount(workout), 'set')}, ${workout.minutes} minutes. Open`} onPress={() => setOpen({ workout, field: BANDS[index] })}
            style={[s.band, { backgroundColor: ez[BANDS[index]] }]}>
            <Edge color={ez[BANDS[index]]} cut={index} line />
            <View style={s.shrink}><Say role="number" fit={ezSize.target}>{workout.weekday.slice(0, 3)}</Say><Say>{workout.date}</Say></View>
            <View style={s.bandEnd}><Say role="value">{`${workout.minutes} min`}</Say><EzIcon name="chevron-right" size={ezSize.iconLarge} /></View>
          </Pressable>
        ))}
      </Arrive>
    </Stage>
  );
}

const s = StyleSheet.create({
  grow: { flex: 1 },
  shrink: { flexShrink: 1 },
  tight: { marginVertical: -ezSize.tight },
  total: { marginTop: ezSize.gap },
  hill: { backgroundColor: ez.leaf, paddingHorizontal: ezSize.gutter, paddingTop: ezSize.tight, gap: ezSize.gap },
  does: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: ezSize.gap, minHeight: ezSize.action, paddingHorizontal: ezSize.gutter, borderRadius: ezSize.capsule, backgroundColor: ez.sun },
  sky: { overflow: 'hidden', flex: 1, minHeight: ezSize.figureMin, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: ezSize.gap },
  hello: { paddingHorizontal: ezSize.gutter, paddingTop: ezSize.gap },
  show: { flex: 1, paddingHorizontal: ezSize.gutter },
  cue: { paddingTop: ezSize.tight, paddingBottom: ezSize.wide },
  cheer: { paddingHorizontal: ezSize.gutter, paddingTop: ezSize.wide },
  amount: { flexDirection: 'row', alignItems: 'center', gap: ezSize.loose },
  amountRoomy: { gap: ezSize.gap },
  units: { flexShrink: 1 },
  rest: { flex: 1, backgroundColor: ez.sun },
  riding: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: ez.leaf },
  rider: { position: 'absolute', left: 0, right: 0, bottom: '100%', paddingBottom: ezSize.gap, alignItems: 'center' },
  clock: { fontVariant: ['tabular-nums', 'lining-nums'], paddingBottom: ezSize.tight },
  restFoot: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: ezSize.gutter, paddingTop: ezSize.tight, gap: ezSize.gap },
  change: { position: 'absolute', left: ezSize.gap, right: ezSize.gap, padding: ezSize.loose, gap: ezSize.gap, borderRadius: ezSize.mat, backgroundColor: ez.paper, borderWidth: ezSize.outline, borderColor: ez.ink },
  chartRoom: { flex: 1, minHeight: ezSize.chart, justifyContent: 'flex-end', paddingBottom: ezSize.wide },
  choices: { flexDirection: 'row', paddingBottom: ezSize.gap, gap: ezSize.tight },
  choice: { flex: 1, minHeight: ezSize.step, borderRadius: ezSize.card, alignItems: 'center', justifyContent: 'center', gap: ezSize.tight / 2 },
  choiceOn: { backgroundColor: ez.sun },
  bands: { flex: 1, paddingTop: ezSize.wide + ezSize.gap },
  band: { flexGrow: 1, minHeight: ezSize.step + ezSize.wide, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: ezSize.gutter, paddingBottom: ezSize.loose },
  bandEnd: { flexDirection: 'row', alignItems: 'center', gap: ezSize.tight },
  rows: { flex: 1, justifyContent: 'space-evenly', paddingHorizontal: ezSize.gutter, gap: ezSize.gap, paddingTop: ezSize.gap },
});
