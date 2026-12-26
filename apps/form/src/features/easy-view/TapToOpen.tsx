// Approach 3, Tap to open. The same things in the same places as the standard view, laid down as paper mats. One mat is open
// and large; the others fold to a thick edge that still says its answer. Nothing leaves the screen, so nobody loses their place.
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useDerivedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaFrame, useSafeAreaInsets } from 'react-native-safe-area-context';
import { clock } from '../../variants/a/model';
import { haptic, springConfig } from '../shared/motion';
import { useReduceMotion } from '../shared/motionProvider';
import { BoldFigure, HowTo } from './BoldFigure';
import { ez, ezSize, type EzColor } from './easytokens';
import { EzIcon, type IconName } from './EzIcon';
import type { Flow } from './flow';
import { commas, liftedIn, MEASURE_TEXT, MEASURES, plural, setCount, timeText, weeksOf } from './log';
import { Arrive, BigButton, BigStepper, Confetti, Edge, Head, Pill, RestRing, Tabs, Trail, useBox, ViewPill, WeekColumns, Wordmark, WorkoutPath } from './parts';
import { Say, useEasyScale } from './Say';

const REST = 60;
type Mat = { id: string; icon: IconName; label: string; answer: string; field: EzColor; body?: (height: number) => ReactNode; onPress?: () => void };
/** Points of a mat's body lost to its own heading row and to the edge of the mat below. */
const HEADING = ezSize.fold - ezSize.gap;

/**
 * Mats share the height they are given: the open one takes whatever the folded ones leave. When the iPhone's text is too
 * large for that, they keep their natural height and the stack scrolls instead.
 */
function Mats({ mats, open, onOpen, minOpen, lead }: { mats: readonly Mat[]; open: string; onOpen: (id: string) => void; minOpen: number; /** Scrolls away first when the text is very large. */ lead?: ReactNode }) {
  const { roomy } = useEasyScale();
  const [box, onLayout] = useBox();
  const spare = box.height - ezSize.edge - ezSize.fold * (mats.length - 1);
  const flowing = roomy || (box.height > 0 && spare < minOpen);
  const tall = Math.max(spare, minOpen);
  const inside = tall - HEADING - ezSize.edge;
  const rows = mats.map((mat, index) => (
    <MatRow key={mat.id} mat={mat} cut={index} open={mat.id === open} last={index === mats.length - 1} height={flowing ? null : mat.id === open ? tall : ezSize.fold}
      inside={flowing ? minOpen : inside} onPress={mat.onPress ?? (() => { haptic('selection'); onOpen(mat.id); })} />
  ));
  return (
    <View style={s.fill} onLayout={onLayout}>
      {box.height === 0 ? null : flowing ? <ScrollView style={s.fill} contentContainerStyle={s.flow} showsVerticalScrollIndicator={false} bounces={false}>{lead ? <View style={s.lead}>{lead}</View> : null}{rows}</ScrollView> : <View style={s.mats}>{rows}</View>}
    </View>
  );
}

function MatRow({ mat, open, height, inside, onPress, cut, last }: { mat: Mat; open: boolean; height: number | null; inside: number; onPress: () => void; cut: number; last: boolean }) {
  const reduceMotion = useReduceMotion();
  const tall = useDerivedValue(() => (reduceMotion || height === null ? height ?? 0 : withSpring(height, springConfig('smooth', false))), [height, reduceMotion]);
  const motion = useAnimatedStyle(() => (height === null ? {} : { height: tall.value }));
  const leaves = !!mat.onPress;
  return (
    <Reanimated.View style={[s.mat, { backgroundColor: ez[mat.field] }, height === null && s.matFlow, last && s.fillLast, motion]}>
      <Edge color={ez[mat.field]} cut={cut} line />
      <Pressable testID={`ez-mat-${mat.id}`} accessibilityRole="button" accessibilityState={leaves ? undefined : { expanded: open }} accessibilityLabel={`${mat.label}, ${mat.answer}`} onPress={onPress} style={s.matHead}>
        <EzIcon name={mat.icon} size={ezSize.icon} />
        <Say style={s.matLabel}>{mat.label}</Say>
        <View style={s.matAnswer}><Say role="value" style={s.shrink}>{mat.answer}</Say><EzIcon name={leaves ? 'chevron-right' : open ? 'chevron-up' : 'chevron-down'} size={ezSize.icon} /></View>
      </Pressable>
      {open && mat.body ? <Arrive id={mat.id} from={0} style={[s.matBody, { height: inside }, height === null && s.matBodyFlow]}>{mat.body(inside)}</Arrive> : null}
    </Reanimated.View>
  );
}

export function TapToOpen({ flow }: { flow: Flow }) {
  switch (flow.screen) {
    case 'workout': case 'count': case 'ready': return <Workout flow={flow} />;
    case 'rest': return <Rest flow={flow} />;
    case 'finish': return <Finish flow={flow} />;
    case 'progress': return <Progress flow={flow} />;
    case 'history': return <History flow={flow} />;
    default: return <Today flow={flow} />;
  }
}

function Frame({ testID, head, above, lead, mats, open, onOpen, foot, tail, minOpen, field = 'paper' }: {
  testID: string; head: ReactNode; above?: ReactNode; lead?: ReactNode; mats: readonly Mat[]; open: string; onOpen: (id: string) => void; foot?: ReactNode; tail?: ReactNode; minOpen: number; field?: EzColor;
}) {
  const { top, bottom } = useSafeAreaInsets();
  const { roomy } = useEasyScale();
  const under = ez[mats[mats.length - 1].field];
  return (
    <View testID={testID} style={[s.fill, { backgroundColor: ez[field], paddingTop: top }]}>
      {head}
      {above && !roomy ? <View style={s.fill}>{above}</View> : above}
      <View style={above && !roomy ? { height: ezSize.edge + ezSize.fold * (mats.length - 1) + minOpen } : s.fill}><Mats mats={mats} open={open} onOpen={onOpen} minOpen={minOpen} lead={lead} /></View>
      {foot ? <View style={[s.foot, { backgroundColor: under, paddingBottom: tail ? ezSize.gap : bottom + ezSize.tight }]}>{foot}</View> : null}
      {tail}
    </View>
  );
}

function Today({ flow }: { flow: Flow }) {
  const [open, setOpen] = useState('today');
  const { moves } = flow;
  const mats: Mat[] = [
    { id: 'today', icon: 'dumbbell', label: 'Strength', answer: `${flow.minutes} min`, field: 'sun', body: (height) => (
      <View style={s.figure}><BoldFigure move="squat" state="start" width={ezSize.figureMax} height={height - ezSize.gap} mat={ez.leaf} /></View>) },
    { id: 'moves', icon: 'list-checks', label: 'Exercises', answer: String(moves.length), field: 'mat', body: () => (
      <View style={s.list}>{moves.map((move, index) => <Say key={move.id}>{`${index + 1}  ${move.name}`}</Say>)}</View>) },
    { id: 'week', icon: 'calendar-days', label: 'This week', answer: '1 of 3', field: 'coralPale', body: () => (
      <View style={s.list}><Day icon="check" name="Monday" about="done" tone="leaf" /><Day icon="arrow-right" name="Today" about="next" tone="sun" /><Day icon="calendar-days" name="Friday" about="planned" tone="white" /></View>) },
  ];
  return (
    <Frame testID="ez-today" minOpen={ezSize.matLeast} head={<Head><Wordmark /><ViewPill flow={flow} /></Head>} mats={mats} open={open} onOpen={setOpen}
      foot={<BigButton testID="ez-start" label={flow.state.session ? 'Keep going' : 'Start'} icon="play" onPress={() => { flow.start(flow.state.plan === 'short'); flow.go('workout'); }} />} tail={<Tabs flow={flow} current="today" />} />
  );
}

const Day = ({ icon, name, about, tone }: { icon: IconName; name: string; about: string; tone: EzColor }) => (
  <View style={s.day}><View style={[s.dayMark, { backgroundColor: ez[tone] }]}><EzIcon name={icon} tone={tone === 'leaf' ? 'white' : 'ink'} /></View><Say role="heading">{name}</Say><Say>{about}</Say></View>
);

const Stop = ({ flow }: { flow: Flow }) => <Pill testID="ez-stop" label="Stop" icon="x" spoken="Stop this workout" onPress={flow.leave} />;

function Workout({ flow }: { flow: Flow }) {
  const { move, draft, session, total } = flow;
  const { roomy } = useEasyScale();
  const [open, setOpen] = useState('reps');
  const cue = <Say center>{move.cue}</Say>;
  const mats: Mat[] = [
    { id: 'reps', icon: 'repeat', label: 'Reps', answer: String(draft.reps), field: 'sun', body: () => <BigStepper name="reps" value={String(draft.reps)} unit="reps" onStep={(direction) => flow.step('reps', direction)} /> },
    { id: 'weight', icon: 'dumbbell', label: 'Weight', answer: draft.kg ? `${draft.kg} kg` : 'None', field: 'mat', body: () => <BigStepper name="weight" value={String(draft.kg)} unit={move.each ? 'kg each hand' : 'kg'} onStep={(direction) => flow.step('kg', direction)} /> },
  ];
  return (
    <Frame testID="ez-workout" minOpen={ezSize.asking} head={<Head><Trail flow={flow} /><Stop flow={flow} /></Head>} mats={mats} open={open} onOpen={setOpen}
      above={(
        <Arrive id={`${move.id}:${session.set}`} from={0} style={[s.above, !roomy && s.fill]}>
          <Say role="heading" center header>{move.name}</Say>
          <HowTo move={move.id} mat={ez.mat} minHeight={roomy ? ezSize.figureMin : ezSize.figureLeast} />
          {roomy ? null : cue}
        </Arrive>
      )}
      lead={roomy ? cue : undefined}
      foot={<BigButton testID="ez-done" label={roomy ? `Save set ${session.set}` : `Save set ${session.set} of ${total}`} icon="check" onPress={flow.record} />} />
  );
}

function Rest({ flow }: { flow: Flow }) {
  const { seconds, resting, last, nextMove, session, total, move } = flow;
  const [open, setOpen] = useState('rest');
  const coming = nextMove ?? move;
  const mats: Mat[] = [
    { id: 'rest', icon: 'timer', label: resting ? 'Rest' : 'Ready', answer: open === 'rest' ? '' : clock(seconds), field: 'mat', body: (height) => (
      <View style={s.middle}><RestRing size={Math.min(height - ezSize.gap, ezSize.ring)} share={Math.min(1, seconds / REST)}><Say role="giant" fit={Math.min(height, ezSize.ring) * 0.32} center testID="ez-clock">{clock(seconds)}</Say></RestRing></View>) },
    { id: 'saved', icon: 'check', label: last ? `Set ${last.set} saved` : 'Saved', answer: last ? plural(last.reps, 'rep') : '', field: 'mint', body: () => (last ? (
      <View style={s.fixing}>
        <BigStepper name="reps" value={String(last.reps)} unit={last.reps === 1 ? 'rep' : 'reps'} onStep={(direction) => flow.amend('reps', direction)} />
        {last.kg ? <BigStepper name="weight" value={String(last.kg)} unit="kg" onStep={(direction) => flow.amend('kg', direction)} /> : null}
      </View>) : null) },
    { id: 'next', icon: 'arrow-right', label: 'Next', answer: nextMove ? nextMove.name.split(' ').slice(-2).join(' ') : `Set ${session.set} of ${total}`, field: 'sun', body: () => (
      <View style={s.fill}><HowTo move={coming.id} field={ez.sun} mat={ez.leaf} /><Say center>{coming.cue}</Say></View>) },
  ];
  return <Frame testID="ez-rest" minOpen={ezSize.chart + ezSize.wide} head={<Head><Trail flow={flow} /><Stop flow={flow} /></Head>} mats={mats} open={open} onOpen={setOpen} foot={<BigButton testID="ez-next" label={resting ? 'Go now' : 'Start'} icon="play" onPress={() => flow.next()} />} />;
}

function Finish({ flow }: { flow: Flow }) {
  const [open, setOpen] = useState('');
  const { finished } = flow;
  const [box, onLayout] = useBox();
  const shut = open === '';
  const mats: Mat[] = [
    { id: 'sets', icon: 'check', label: 'Sets', answer: String(setCount(finished)), field: 'mat', body: () => <WorkoutPath moves={finished.moves} onField="mat" /> },
    { id: 'time', icon: 'clock-3', label: 'Time', answer: timeText(finished.minutes), field: 'coralPale', body: (height) => <WeekColumns weeks={weeksOf([finished, ...flow.log], 'minutes').weeks} measure="minutes" height={height - ezSize.gap} /> },
    { id: 'weight', icon: 'dumbbell', label: 'Lifted', answer: `${commas(liftedIn(finished))} kg`, field: 'mint', body: (height) => <WeekColumns weeks={weeksOf([finished, ...flow.log], 'weight').weeks} measure="weight" height={height - ezSize.gap} /> },
  ];
  const { top, bottom } = useSafeAreaInsets();
  return (
    <View testID="ez-finish" style={[s.fill, { backgroundColor: ez.sunPale, paddingTop: top }]}>
      <Say role="title" center header style={s.cheer}>You did it, Alex!</Say>
      {shut ? <View style={s.party} onLayout={onLayout}>{box.height ? <><View style={[s.sun, { width: box.height * 0.84, height: box.height * 0.84 }]} /><Confetti /><BoldFigure move="squat" state="cheer" width={box.width} height={box.height - ezSize.gutter} /></> : null}</View> : null}
      <View style={shut ? { height: ezSize.fold * mats.length + ezSize.edge } : s.fill}><Mats mats={mats} open={open} onOpen={(id) => setOpen(id === open ? '' : id)} minOpen={shut ? 0 : ezSize.ring} /></View>
      <View style={[s.foot, { backgroundColor: ez.mint, paddingBottom: bottom + ezSize.tight }]}><BigButton testID="ez-save" label="Save" icon="check" onPress={flow.save} /></View>
    </View>
  );
}

const FIELDS: readonly EzColor[] = ['sun', 'mat', 'coralPale'];
function Progress({ flow }: { flow: Flow }) {
  const [open, setOpen] = useState<string>('workouts');
  const latest = flow.log[0];
  const mats: Mat[] = [
    ...MEASURES.map((measure, index): Mat => {
      const { weeks, total } = weeksOf(flow.log, measure);
      const text = MEASURE_TEXT[measure];
      return { id: measure, icon: text.icon, label: text.short, answer: `${text.number(total)}${measure === 'weight' ? ' kg' : ''}`, field: FIELDS[index], body: (height) => <WeekColumns weeks={weeks} measure={measure} height={height - ezSize.gap} /> };
    }),
    { id: 'history', icon: 'rotate-ccw-clock', label: 'History', answer: `${latest.weekday.slice(0, 3)}, ${latest.date}`, field: 'mint', onPress: () => flow.go('history') },
  ];
  return <Frame testID="ez-progress" minOpen={ezSize.matLeast} head={<Head><Say role="title" header style={s.shrink}>4 weeks</Say><ViewPill flow={flow} /></Head>} mats={mats} open={open} onOpen={setOpen} tail={<Tabs flow={flow} current="progress" />} />;
}

function History({ flow }: { flow: Flow }) {
  const { height } = useSafeAreaFrame();
  // Fewer days to a page on a short phone, so the open one keeps its size.
  const many = height < ezSize.shortPhone ? FIELDS.length - 1 : FIELDS.length;
  const [first, setFirst] = useState(0);
  const shown = flow.log.slice(first, first + many);
  const [open, setOpen] = useState(shown[0].id);
  const turn = (to: number) => { setFirst(to); setOpen(flow.log[to].id); };
  const mats = shown.map((workout, index): Mat => ({
    id: workout.id, icon: 'calendar-days', label: `${workout.weekday.slice(0, 3)}, ${workout.date}`, answer: `${workout.minutes} min`, field: FIELDS[index],
    body: () => <WorkoutPath key={workout.id} moves={workout.moves} onField={FIELDS[index]} />,
  }));
  return (
    <Frame testID="ez-history" minOpen={ezSize.ring + ezSize.step} head={<Head><Say role="title" header>History</Say><Pill testID="ez-back" label="Back" icon="arrow-left" onPress={() => flow.go('progress')} /></Head>} mats={mats} open={open} onOpen={setOpen}
      foot={(
        <View style={s.pair}>
          {first ? <BigButton testID="ez-newer" style={s.fill} kind="plain" icon="arrow-left" label="Newer" onPress={() => turn(Math.max(0, first - many))} /> : null}
          {first + many < flow.log.length ? <BigButton testID="ez-older" style={s.fill} label="Older" after="arrow-right" onPress={() => turn(first + many)} /> : null}
        </View>
      )} />
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  fillLast: { flexGrow: 1 },
  shrink: { flexShrink: 1 },
  flow: { flexGrow: 1, paddingTop: ezSize.edge },
  mats: { flex: 1, paddingTop: ezSize.edge },
  mat: { paddingHorizontal: ezSize.gutter },
  matFlow: { paddingBottom: ezSize.edge },
  matHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: ezSize.gap, minHeight: HEADING },
  matAnswer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: ezSize.gap, flexShrink: 1, marginLeft: 'auto' },
  lead: { paddingHorizontal: ezSize.gutter, paddingBottom: ezSize.edge },
  matLabel: { flexGrow: 1, flexShrink: 1 },
  matBody: { alignSelf: 'stretch' },
  matBodyFlow: { height: 'auto' },
  fixing: { gap: ezSize.gap },
  day: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: ezSize.gap },
  dayMark: { width: ezSize.dayMark, height: ezSize.dayMark, borderRadius: ezSize.capsule, borderWidth: ezSize.outline, borderColor: ez.ink, alignItems: 'center', justifyContent: 'center' },
  list: { gap: ezSize.tight, paddingTop: ezSize.tight },
  figure: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  above: { paddingHorizontal: ezSize.gutter, paddingBottom: ezSize.tight },
  foot: { paddingHorizontal: ezSize.gutter, paddingTop: ezSize.tight },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  cheer: { paddingHorizontal: ezSize.gutter },
  party: { flex: 1, minHeight: ezSize.figureMin, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' },
  sun: { position: 'absolute', bottom: 0, borderRadius: ezSize.capsule, backgroundColor: ez.sun },
  pair: { flexDirection: 'row', gap: ezSize.gap },
});
