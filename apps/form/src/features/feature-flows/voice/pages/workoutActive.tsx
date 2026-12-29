// The running workout, top to bottom: time and pause, the path through the exercises, the movement, this exercise's
// sets, what the coach changed about them, and the length of a rest. Everything the coach can change sits on a `Target`.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { haptic } from '../../../shared/motion';
import { useFlowEnv, useGlyph } from '../../kit';
import { PersonStill } from '../body/PersonStill';
import { Target, useStage, type PageProps } from '../contract';
import { clock, currentSet, editSet, MOVES, PAUSE_LINE, PAUSE_OPENERS, targets, type AppState, type SetItem } from '../model';
import { Arrive, Turn } from '../turn';
import { ChangeLine, Glyph, Raised, Round, Say, stateOf, Time } from '../ui';
import { Journey } from './workoutJourney';
import { carryOn, changeRest, elapsedMs, endRest, hold, look, settle, useNow, useRun } from './workoutRest';
import { SetRow } from './workoutSets';
import { Stage } from './workoutStage';
import { workout as w } from './workout.tokens';

/** Takes a logged set back, and reopens the workout if that set had finished it. */
export const unlogSet = (app: AppState, id: string): AppState => {
  const next = editSet(app, id, (set) => ({ ...set, done: false }));
  return { ...next, workout: { ...next.workout, status: 'active' } };
};

const RunClock = ({ held }: { held: boolean }) => {
  const now = useNow(1000, !held);
  const seconds = Math.floor(elapsedMs(now) / 1000);
  return <Time value={clock(seconds)} role="sectionTitle" accessibilityRole="timer" accessibilityLabel={`${Math.floor(seconds / 60)} minutes into your workout${held ? ', paused' : ''}`} />;
};

function TopLine({ title, held, onPause }: { title: string; held: boolean; onPause: () => void }) {
  const { large } = useFlowEnv();
  return (
    <Target id={targets.finish}>
      <View style={s.top}>
        <View style={large ? s.nameLarge : s.name}>
          <RunClock held={held} />
          {/* Large words leave the workout's name out here, so the sets come up sooner. */}
          {large && !held ? null : <Say role="meta" tone="soft" style={s.title}>{held ? 'Paused' : title}</Say>}
        </View>
        <Round testID="voice-pause" label={held ? 'Resume workout' : 'Pause workout'} icon={held ? 'play' : 'pause'} on={held} onPress={held ? carryOn : onPause} />
      </View>
    </Target>
  );
}

/** The length of every rest. A tap opens a little less and a little more, right where it is; another tap closes it. */
function RestLength({ seconds, open, onOpen, onChange }: { seconds: number; open: boolean; onOpen: (open: boolean) => void; onChange: (seconds: number) => void }) {
  const glyph = useGlyph('inline');
  const e = w.rest;
  const step = (by: number, name: 'minus' | 'plus', label: string) => {
    const to = Math.min(e.most, Math.max(e.least, seconds + by));
    return <Arrive><Round testID={`voice-rest-${name}`} icon={name} label={label} disabled={to === seconds} onPress={() => onChange(to)} /></Arrive>;
  };
  return (
    <Target id={targets.rest} radius={voiceRadius}>
      <Raised style={s.rest}>
        {open ? step(-e.step, 'minus', `${e.step} seconds less rest`) : null}
        <Pressable testID="voice-rest-length" accessibilityRole="button" accessibilityLabel={`Rest between sets, ${clock(seconds)}`} accessibilityHint={open ? 'Closes the choices' : 'Lets you make it shorter or longer'}
          {...stateOf({ expanded: open })} onPress={() => { haptic('selection'); onOpen(!open); }} style={[s.restLabel, open && s.restLabelOpen]}>
          {open ? null : <Glyph name="timer" size={glyph} />}
          <Turn face={seconds}><Say role="bodyStrong">{`Rest ${clock(seconds)}`}</Say></Turn>
        </Pressable>
        {open ? step(e.step, 'plus', `${e.step} seconds more rest`) : null}
      </Raised>
    </Target>
  );
}
const voiceRadius = w.sets.radius;

export function ActiveWorkout({ app, update, askCoach }: PageProps) {
  const { width: column, height: tall, gutter, compact, large } = useFlowEnv();
  const roomy = tall >= w.tallFrom && !large;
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
  useEffect(() => { if (run.rest) setChoosing(false); }, [run.rest]);
  // After an exercise's last set, its cards stay long enough to see the tick land; then the next ones come in.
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
  const from = resting ? blocks.flatMap((item) => item.sets.map((set, index) => ({ set, index }))).find(({ set }) => set.id === resting.after) : null;
  const pause = () => { hold(); askCoach(PAUSE_LINE, PAUSE_OPENERS); };
  const shown = viewed ? viewed.sets.find((set) => !set.done) ?? viewed.sets[0] : now.set;
  const edit = (id: string, to: Partial<SetItem>) => update((state) => editSet(state, id, (set) => { const made = { ...set, ...to }; settle(made); return made; }));
  const undoLast = () => { if (resting) update((state) => unlogSet(state, resting.after)); endRest(); };
  return (
    <View style={{ gap: compact ? w.gap.pageCompact : w.gap.page }}>
      <View>
        <TopLine title={app.workout.title} held={held} onPause={pause} />
        <Journey blocks={blocks} currentId={now.block.id} currentSetId={now.set.id} viewing={viewed?.id ?? null} width={width} onLook={look} />
        <Stage moveId={shown.move} block={block} set={shown} setIndex={viewed ? 0 : now.setIndex} heldAt={run.heldAt}
          peek={viewed ? (blockIndex < now.blockIndex ? 'earlier' : 'later') : null}
          rest={from ? resting : null} doneNumber={(from?.index ?? 0) + 1} next={{ move: now.set.move, number: now.setIndex + 1, sameMove: now.set.move === from?.set.move }} onUndo={undoLast} />
      </View>
      <SetRow key={row.id} block={row} currentId={viewed ? null : now.set.id} width={width} onEdit={edit}
        onNotDone={(id) => { update((state) => unlogSet(state, id)); if (run.rest?.after === id) endRest(); }} />
      {/* With large words on a short screen the sets come first and the cue follows them. */}
      {large && tall < w.shortBelow && !resting ? <Say>{MOVES[shown.move].cue}</Say> : null}
      <ChangeLine about={(target) => !viewed && target !== targets.rest} />
      <View style={large ? s.extrasLarge : s.extras}>
        <RestLength seconds={restSeconds} open={choosing} onOpen={setChoosing} onChange={(seconds) => update((state) => ({ ...state, workout: { ...state.workout, restSeconds: seconds } }))} />
        {/* On a narrow screen the open choices take the whole row for a moment. */}
        {choosing && compact && !large ? null : (
          <View style={large ? null : s.after} accessible accessibilityLabel={next ? `After this, ${MOVES[next.move].name}, ${next.sets.length} sets of ${next.sets[0].reps}` : 'This is your last exercise'}>
            {next && roomy ? <PersonStill move={next.move} size={w.after.still} /> : null}
            <View style={large ? null : s.fill}>
              <Say role="meta" tone="soft">{next ? 'After this' : 'Nearly there'}</Say>
              <Say role="bodyStrong">{next ? MOVES[next.move].name : 'Your last exercise'}</Say>
            </View>
          </View>
        )}
      </View>
      <ChangeLine about={(target) => target === targets.rest} />
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: w.gap.page, minHeight: w.top.minHeight },
  name: { flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: w.gap.pageCompact },
  nameLarge: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: w.gap.pageCompact },
  title: { flexShrink: 1 },
  extras: { flexDirection: 'row', alignItems: 'center', gap: w.gap.page },
  extrasLarge: { alignItems: 'flex-start', gap: w.gap.tight },
  rest: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', padding: w.gap.none, borderRadius: w.capsule },
  restLabel: { flexDirection: 'row', alignItems: 'center', gap: w.gap.tight, minHeight: w.top.minHeight, paddingHorizontal: w.gap.page, borderRadius: w.capsule },
  restLabelOpen: { paddingHorizontal: w.gap.tight },
  fill: { flex: 1 },
  after: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: w.gap.tight },
});
