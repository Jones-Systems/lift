// The running workout, top to bottom: time and pause, the path through the exercises, the movement on its stage,
// this exercise's sets, and the length of a rest. Everything the coach can change sits on a `Target`.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Icon } from '../../../shared/icons';
import { PressFeedback } from '../../../shared/motionPrimitives';
import { useReduceMotion } from '../../../shared/motionProvider';
import { T, useFlowEnv, useGlyph } from '../../kit';
import { Target, useStage, type PageProps } from '../contract';
import { clock, currentSet, MOVES, PAUSE_OPENERS, targets, type AppState } from '../model';
import { Turn } from '../turn';
import { HeldFigure } from './workoutFigure';
import { Journey } from './workoutJourney';
import { carryOn, changeRest, elapsedMs, endRest, hold, look, useNow, useRun } from './workoutRest';
import { Stage } from './workoutStage';
import { SetRow } from './workoutSets';
import { workout as w } from './workout.tokens';

/** Takes a logged set back, and reopens the workout if that set had finished it. */
export const unlogSet = (app: AppState, id: string): AppState => ({
  ...app,
  workout: {
    ...app.workout, status: 'active',
    blocks: app.workout.blocks.map((block) => ({ ...block, sets: block.sets.map((set) => (set.id === id ? { ...set, done: false } : set)) })),
  },
});

const RunClock = ({ held }: { held: boolean }) => {
  const now = useNow(1000, !held);
  const seconds = Math.floor(elapsedMs(now) / 1000);
  return <T role="sectionTitle" accessibilityRole="timer" accessibilityLabel={`${Math.floor(seconds / 60)} minutes into your workout${held ? ', paused' : ''}`} style={s.clock}>{clock(seconds)}</T>;
};

function TopLine({ title, held, onPause }: { title: string; held: boolean; onPause: () => void }) {
  const { large, compact } = useFlowEnv();
  return (
    <Target id={targets.finish}>
      <View style={s.top}>
        <View style={large ? s.nameLarge : s.name}>
          <RunClock held={held} />
          {/* On a small screen with large text, the room goes to the movement and its sets instead. */}
          {large && compact && !held ? null : <T role="meta" tone="secondary" style={s.title}>{held ? 'Paused' : title}</T>}
        </View>
        <PressFeedback testID="voice-pause" accessibilityLabel={held ? 'Resume workout' : 'Pause workout'} onPress={held ? carryOn : onPause} haptic="selection" style={[s.round, held && s.roundHeld]}>
          <Icon name={held ? 'play' : 'pause'} />
        </PressFeedback>
      </View>
    </Target>
  );
}

/** Springs out from the pill's label when it opens. */
function Sprout({ children }: { children: ReactNode }) {
  const reduce = useReduceMotion();
  const size = useSharedValue(reduce ? 1 : w.extras.sprout);
  useEffect(() => { size.value = reduce ? 1 : withSpring(1, w.motion.hop); }, [reduce, size]);
  const grown = useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }));
  return <Animated.View style={grown}>{children}</Animated.View>;
}

/** The length of every rest. A tap opens a little less and a little more, right where it is; another tap closes it. */
function RestLength({ seconds, open, onOpen, onChange }: { seconds: number; open: boolean; onOpen: (open: boolean) => void; onChange: (seconds: number) => void }) {
  const glyph = useGlyph('inline');
  const e = w.extras;
  const step = (by: number, name: 'minus' | 'plus', label: string) => {
    const to = Math.min(e.most, Math.max(e.least, seconds + by));
    const end = to === seconds;
    return (
      <Sprout>
        <PressFeedback testID={`voice-rest-${name}`} accessibilityLabel={label} accessibilityState={{ disabled: end }} disabled={end} haptic="selection" onPress={() => onChange(to)} style={[s.step, end && s.stepEnd]}>
          <Icon name={name} />
        </PressFeedback>
      </Sprout>
    );
  };
  return (
    <Target id={targets.rest} radius={e.minHeight / 2}>
      <View style={s.rest}>
        {open ? step(-e.step, 'minus', `${e.step} seconds less rest`) : null}
        <PressFeedback testID="voice-rest-length" accessibilityLabel={`Rest between sets, ${clock(seconds)}`} accessibilityHint={open ? 'Closes the choices' : 'Lets you make it shorter or longer'}
          accessibilityState={{ expanded: open }} haptic="selection" onPress={() => onOpen(!open)} style={[s.restLabel, open && s.restLabelOpen]}>
          {open ? null : <Icon name="timer" size={glyph} />}
          <Turn face={seconds}><T role="bodyStrong" style={s.clock}>Rest {clock(seconds)}</T></Turn>
        </PressFeedback>
        {open ? step(e.step, 'plus', `${e.step} seconds more rest`) : null}
      </View>
    </Target>
  );
}

export function ActiveWorkout({ app, update, askCoach }: PageProps) {
  const { width: column, gutter, compact, large } = useFlowEnv();
  const run = useRun();
  const { looking } = useStage();
  const [choosing, setChoosing] = useState(false);
  const width = column - gutter * 2;
  const held = run.heldAt !== null;
  const now = currentSet(app);
  const { restSeconds, blocks } = app.workout;

  // A rest already under way grows or shrinks with the length the coach just changed.
  const restWas = useRef(restSeconds);
  useEffect(() => {
    if (restWas.current !== restSeconds) changeRest(restSeconds - restWas.current);
    restWas.current = restSeconds;
  }, [restSeconds]);
  // The coach works on the current exercise, so a peek at another one closes when it starts looking.
  useEffect(() => { if (looking.length) look(null); }, [looking]);
  // Logging a set is the end of choosing how long to rest.
  useEffect(() => { if (run.rest) setChoosing(false); }, [run.rest]);
  // After an exercise's last set, its tickets stay long enough to see the stamp land; then the next ones are dealt.
  const here = now?.block.id ?? null;
  const [dealt, setDealt] = useState(here);
  const restingNow = run.rest !== null;
  useEffect(() => {
    if (here === dealt) return undefined;
    const id = setTimeout(() => setDealt(here), restingNow ? w.sets.linger : 0);
    return () => clearTimeout(id);
  }, [here, dealt, restingNow]);

  if (!now) return null;
  const viewed = blocks.find((block) => block.id === run.viewing) ?? null;
  const block = viewed ?? now.block;
  const blockIndex = blocks.indexOf(block);
  const row = viewed ?? blocks.find((item) => item.id === dealt) ?? now.block;
  const next = blocks[(viewed ? blockIndex : now.blockIndex) + 1];
  const resting = run.rest && !viewed ? run.rest : null;
  const from = resting ? blocks.flatMap((item) => item.sets.map((set, index) => ({ set, index, item }))).find(({ set }) => set.id === resting.after) : null;
  const pause = () => { hold(); askCoach('Taking a breather? I’m here if something’s not right.', PAUSE_OPENERS); };
  const shown = viewed ? viewed.sets.find((set) => !set.done) ?? viewed.sets[0] : now.set;
  return (
    <View style={{ gap: compact ? w.gap.pageCompact : w.gap.page }}>
      <TopLine title={app.workout.title} held={held} onPause={pause} />
      <Journey blocks={blocks} currentId={now.block.id} currentSetId={now.set.id} viewing={viewed?.id ?? null} width={width} onLook={look} />
      <Stage moveId={shown.move} block={block} set={shown} setIndex={viewed ? 0 : now.setIndex} heldAt={run.heldAt} width={width}
        peek={viewed ? (blockIndex < now.blockIndex ? 'earlier' : 'later') : null}
        rest={from ? resting : null} doneNumber={(from?.index ?? 0) + 1} next={{ move: now.set.move, number: now.setIndex + 1, sameMove: now.set.move === from?.set.move }}
        onUndo={() => { if (resting) update((state) => unlogSet(state, resting.after)); endRest(); }} />
      <SetRow key={row.id} block={row} currentId={viewed ? null : now.set.id} freshId={run.lastLogged} width={width} />
      <View style={large ? s.extrasLarge : s.extras}>
        {resting ? null : (
          <RestLength seconds={restSeconds} open={choosing} onOpen={setChoosing}
            onChange={(seconds) => update((state) => ({ ...state, workout: { ...state.workout, restSeconds: seconds } }))} />
        )}
        {/* On a narrow screen the open choices take the whole row for a moment. */}
        {choosing && !resting && compact && !large ? null : next ? (
          <View style={[s.after, !large && s.fill]} accessible accessibilityLabel={`After this, ${MOVES[next.move].name}, ${next.sets.length} sets of ${next.sets[0].reps}`}>
            <View style={s.nextStone}><HeldFigure movement={MOVES[next.move].movement} size={w.extras.stone * w.extras.figure} /></View>
            <View style={s.afterWords}>
              <T role="meta" tone="secondary">After this</T>
              <T role="bodyStrong">{MOVES[next.move].name}</T>
            </View>
          </View>
        ) : <T role="meta" tone="secondary" style={large ? null : s.fill}>This is your last exercise. Nearly there.</T>}
      </View>
    </View>
  );
}


const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: w.gap.page, minHeight: w.top.minHeight },
  name: { flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: w.gap.page },
  nameLarge: { flex: 1 },
  clock: { fontVariant: ['tabular-nums'] },
  title: { flexShrink: 1 },
  round: { width: w.top.round, height: w.top.round, borderRadius: w.capsule, alignItems: 'center', justifyContent: 'center', backgroundColor: w.color.round, boxShadow: w.shadow.round },
  roundHeld: { backgroundColor: w.color.markNow },
  extras: { flexDirection: 'row', alignItems: 'center', gap: w.gap.page },
  extrasLarge: { alignItems: 'flex-start', gap: w.gap.tight },
  rest: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', borderRadius: w.capsule, backgroundColor: w.color.pill },
  restLabel: { flexDirection: 'row', alignItems: 'center', gap: w.gap.tight, minHeight: w.extras.minHeight, paddingHorizontal: w.extras.padX, borderRadius: w.capsule },
  restLabelOpen: { paddingHorizontal: w.gap.tight },
  step: { width: w.extras.button, height: w.extras.button, borderRadius: w.capsule, alignItems: 'center', justifyContent: 'center', backgroundColor: w.color.round, boxShadow: w.shadow.round },
  stepEnd: { opacity: w.extras.endFade },
  after: { flexDirection: 'row', alignItems: 'center', gap: w.gap.tight },
  fill: { flex: 1 },
  afterWords: { flexShrink: 1 },
  nextStone: { width: w.extras.stone, height: w.extras.stone, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: w.color.stoneGreen,
    borderTopLeftRadius: w.extras.cut[0], borderTopRightRadius: w.extras.cut[1], borderBottomRightRadius: w.extras.cut[2], borderBottomLeftRadius: w.extras.cut[3] },
});
