// One set. The name, the cue and which set it is stay beside a big moving figure while you log. Two steppers and one
// button do the rest; nothing needs scrolling at standard text size.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { EXERCISES, type Exercise } from '../t09t10core/data';
import { useSheet } from '../t09t10core/sheet';
import { useStage } from '../t09t10core/stage';
import { kgText, logKey, repsText, setText, useDemo, type Session } from '../t09t10core/store';
import { Bump, Figure, Icon, Scene, Tick, Txt, useScale09, type IconName } from './kit';
import { areaTone, c, k, round09, size09, sp, type09 } from './kit.tokens';
import { ActionRow, Approach, MainBtn, Push, SideBtn } from './WorkoutParts';
import { MoveSheet } from './WorkoutMove';
import type { Layout, SetStage } from './WorkoutFit';
import { w, ws } from './Workout.tokens';

export function SetScreen({ session, layout, stage }: { session: Session; layout: Layout; stage: SetStage }) {
  const { act } = useDemo();
  const { ex, set, draft, items, log } = session;
  const entry = items[ex];
  const exercise = EXERCISES[entry.exerciseId];
  const logged = log[logKey(entry, set)];
  const same = !!logged && logged.reps === draft.reps && logged.kg === draft.kg;
  const firstSet = ex === 0 && set === 0;
  const lastSet = ex === items.length - 1 && set === entry.sets.length - 1;
  const main = !logged ? 'Done, log set' : !same ? 'Save change' : 'Continue';
  const save = <MainBtn label={main} icon={layout.width >= 370 ? 'check' : undefined} testID="t09-log" onPress={() => act({ type: 'log', now: Date.now() })}
    a11y={logged ? `${main}. Set ${set + 1} is logged` : `Done, log set ${set + 1}: ${setText(exercise, draft)}`} />;
  const back = () => act({ type: 'step', delta: -1 });
  const next = () => act({ type: 'step', delta: 1 });
  const steppers = <Steppers exercise={exercise} session={session} layout={layout} />;

  if (layout.flow) {
    return (
      <>
        <Scrolling session={session} exercise={exercise} layout={layout}>
          <Push onPress={back} disabled={firstSet} face={ws.mainFace} style={k.fill}><Txt role="button" align="center">Previous set</Txt></Push>
          <Push onPress={next} disabled={lastSet} face={ws.mainFace} style={k.fill}><Txt role="button" align="center">Next set</Txt></Push>
        </Scrolling>
        <View style={ws.pinned}>
          <View style={[ws.steppers, { gap: layout.stepGap, paddingBottom: sp.s8 }]}>{steppers}</View>
          <ActionRow bottom={layout.actionBottom}>{save}</ActionRow>
        </View>
      </>
    );
  }
  const { figure, x, feet, below, textWidth } = stage;
  return (
    <>
      <View style={{ height: layout.sceneHeight }} pointerEvents="box-none">
        <View pointerEvents="none" style={[k.absolute, { left: x + figure.left, top: feet - layout.sceneTop + figure.top }]}>
          <Approach beat={`${ex}:${exercise.id}`} height={figure.size} from={0.5}><Figure exerciseId={exercise.id} size={figure.size} /></Approach>
        </View>
        <SceneRow session={session} exercise={exercise} />
        <View pointerEvents="none" style={{ paddingLeft: size09.gutter, width: textWidth + size09.gutter }}><Words exercise={exercise} width={textWidth} below={below} tight={layout.compact} /></View>
      </View>
      <View style={[ws.steppers, { gap: layout.stepGap, paddingTop: layout.gap }]}>{steppers}</View>
      <View style={{ paddingTop: layout.gap }}>
        <ActionRow bottom={layout.actionBottom}>
          <SideBtn icon="chevron-left" label="Previous set" onPress={back} disabled={firstSet} testID="t09-prev" />
          {save}
          <SideBtn icon="chevron-right" label="Next set" onPress={next} disabled={lastSet} testID="t09-next" />
        </ActionRow>
      </View>
    </>
  );
}

const SMALLEST_SCENE = 96;
/** Large text: words and figure scroll while everything needed to log stays in sight. The figure gives up its room first. */
function Scrolling({ session, exercise, layout, children }: { session: Session; exercise: Exercise; layout: Layout; children: ReactNode }) {
  const { narrow } = useStage();
  const [room, setRoom] = useState(0);
  const [words, setWords] = useState(0);
  const height = Math.max(SMALLEST_SCENE, Math.min(layout.height * 0.26, layout.width * 0.66, room - words));
  return (
    <ScrollView style={k.fill} onLayout={(event) => setRoom(event.nativeEvent.layout.height)}>
      <View onLayout={(event) => setWords(event.nativeEvent.layout.height)}>
        <SceneRow session={session} exercise={exercise} wrap />
        <View style={k.gutter}><Words exercise={exercise} width={layout.width - size09.gutter * 2} below={narrow} tight={narrow} /></View>
      </View>
      <Scene exerciseId={exercise.id} width={layout.width} height={height} />
      <View style={ws.flowPair}>{children}</View>
    </ScrollView>
  );
}

function SceneRow({ session, exercise, wrap }: { session: Session; exercise: Exercise; wrap?: boolean }) {
  const { openSheet } = useSheet();
  const { narrow } = useStage();
  const { ex, set, items, log } = session;
  const entry = items[ex];
  const done = logKey(entry, set) in log;
  return (
    <View style={[ws.sceneRow, wrap && ws.sceneRowWrap]}>
      <Bump beat={`${ex}:${set}`} style={ws.shrink}>
        <View style={[ws.setPill, done && ws.setPillDone]}>
          {done ? <Tick size={size09.iconSmall} color={c.leafDeep} /> : null}
          <Txt role={wrap ? 'button' : 'strong'} color={c.white} live>{done && narrow ? `Set ${set + 1} done` : `Set ${set + 1} of ${entry.sets.length}${done ? ', done' : ''}`}</Txt>
        </View>
      </Bump>
      <Push onPress={() => openSheet({ title: exercise.name, body: <MoveSheet exerciseId={exercise.id} /> })} face={ws.howTo} label={`How to do the ${exercise.name.toLowerCase()}`} testID="t09-howto">
        {wrap && !narrow ? null : <Icon name="circle-question-mark" size={wrap ? sp.s28 : size09.iconSmall} color={c.ink} />}
        {wrap && narrow ? null : <Txt role={wrap ? 'button' : 'strong'}>How to</Txt>}
      </Push>
    </View>
  );
}

const LETTER = 0.58;
function Words({ exercise, width, below, tight }: { exercise: Exercise; width?: number; below?: boolean; tight?: boolean }) {
  const { of } = useScale09();
  // The biggest name that fits without breaking a word, or without a second line when space is short.
  const longest = below && tight ? exercise.name.length : Math.max(...exercise.name.split(' ').map((word) => word.length));
  const fits = (role: 'hero' | 'title') => !width || longest * type09[role].fontSize * of(role) * LETTER <= width;
  const role = !tight && fits('hero') ? 'hero' : fits('title') ? 'title' : 'heading';
  // A name like "Wall push-up" breaks before "push-up", never at its hyphen.
  const oneLine = !width || exercise.name.length * type09[role].fontSize * of(role) * LETTER <= width;
  const name = oneLine ? exercise.name : exercise.name.replace(/ (?=\S+-\S+$)/, '\n');
  return <><Txt role={role} heading>{name}</Txt><Txt style={{ paddingTop: tight ? 0 : sp.s4 }}>{exercise.cue}</Txt></>;
}

/* ---------------- steppers ---------------- */

function Steppers({ exercise, session, layout }: { exercise: Exercise; session: Session; layout: Layout }) {
  const { act } = useDemo();
  const { narrow } = useStage();
  const { reps, kg } = session.draft;
  const spot = `${session.ex}:${session.set}`;
  const tone = areaTone[exercise.area];
  return (
    <>
      <Stepper key={`reps${spot}`} value={String(reps)} units={[exercise.timed ? (narrow ? 'sec' : 'seconds') : reps === 1 ? 'rep' : 'reps']} spoken={repsText(exercise, reps)} less={exercise.timed ? '5 seconds less' : 'One rep fewer'} more={exercise.timed ? '5 seconds more' : 'One rep more'}
        height={layout.stepHeight} wash={tone.wash} atLeast={reps <= 1} onStep={(way) => act({ type: 'draft', field: 'reps', delta: exercise.timed ? way * 5 : way })} />
      {exercise.load === 'none'
        ? <View style={ws.bodyweight}><Icon name="person-standing" size={size09.icon} color={c.soft} /><Txt role="button">Bodyweight</Txt></View>
        : <Stepper key={`kg${spot}`} value={kg === 0 ? '' : String(kg)} units={kg === 0 ? ['Bodyweight'] : exercise.load === 'each' ? ['kg', 'each'] : ['kg']} spoken={kgText(exercise, kg)} less="Half a kilo less" more="Half a kilo more"
          height={layout.stepHeight} wash={tone.wash} atLeast={kg <= 0} onStep={(way) => act({ type: 'draft', field: 'kg', delta: way * 0.5 })} />}
    </>
  );
}

/** Tap for one step, hold to keep going, quicker the longer you hold. */
function Stepper({ value, units, spoken, less, more, height, wash, atLeast, onStep }: {
  value: string; units: string[]; spoken: string; less: string; more: string; height: number; wash: string; atLeast: boolean; onStep: (way: -1 | 1) => void;
}) {
  const { narrow } = useStage();
  const { scale } = useScale09();
  // The unit grows with the text, as far as the space between the two buttons lets it.
  const unitSize = (role: 'label' | 'button') => { const by = Math.min(scale, narrow ? 1.25 : 1.5); return { fontSize: type09[role].fontSize * by, lineHeight: type09[role].lineHeight * by }; };
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(onStep);
  latest.current = onStep;
  const stop = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; };
  useEffect(() => stop, []);
  const hold = (way: -1 | 1) => {
    let wait = 190;
    const again = () => { latest.current(way); wait = Math.max(60, wait * 0.88); timer.current = setTimeout(again, wait); };
    again();
  };
  const button = (way: -1 | 1, icon: IconName, label: string, disabled = false) => (
    <Push tone="wash" lip={w.stepLip} onPress={() => onStep(way)} onHold={() => hold(way)} onRelease={stop} label={label} disabled={disabled} style={{ width: w.stepBtn }} face={{ height: w.stepBtn, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={sp.s28} color={c.ink} />
    </Push>
  );
  return (
    <View style={[ws.stepper, { minHeight: height, borderRadius: round09.pill, backgroundColor: wash }]}>
      {button(-1, 'minus', less, atLeast)}
      <View accessible accessibilityLabel={spoken} accessibilityLiveRegion="polite" style={ws.stepValue}>
        {value ? <Bump beat={value}><Txt role="number" style={narrow && type09.number}>{value}</Txt></Bump> : null}
        <View>{units.map((unit) => <Txt key={unit} role={units.length > 1 ? 'label' : 'button'} style={unitSize(units.length > 1 ? 'label' : 'button')}>{unit}</Txt>)}</View>
      </View>
      {button(1, 'plus', more)}
    </View>
  );
}
