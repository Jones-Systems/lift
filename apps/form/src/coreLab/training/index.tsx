import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native';
import { Icon } from '../../features/shared/icons';
import { useAppActive } from '../../features/training/useAppActive';
import { formatRest } from '../../features/training/workoutView';
import { moveFor } from '../athlete3d/moves';
import { warmAthlete } from '../athlete3d/Turntable';
import type { Session, Theme, WorkoutProps } from '../contract';
import { Action, Back, DockEdge, Type, useScrollEdge } from '../kit';
import { Meadow } from '../pieces/Meadow';
import { SetTrail } from '../pieces/SetTrail';
import { reportWorkout } from '../previewScreen';
import { useStudioFontScale } from '../typeScale';
import { Break, BreakAction, LinkButton, Review } from './Breaks';
import { GroveFinish } from './GroveFinish';
import { GroveRest, restingHeight } from './GroveRest';
import { CueLine, CuePicker, cuesFor } from './CuePicker';
import { SetMarks } from './Marks';
import { Movement } from './Movement';
import { SetEditor } from './SetEditor';
import { performanceLabel, useSession } from './useSession';
import { WeightWheel } from './WeightWheel';

type State = ReturnType<typeof useSession>;

function Elapsed({ state, theme }: { state: State; theme: Theme }) {
  const { elapsed, next, screen, pause } = state;
  const running = screen === 'workout' && !!next;
  const [seconds, setSeconds] = useState(elapsed);
  useEffect(() => {
    setSeconds(elapsed());
    if (!running) return;
    const timer = setInterval(() => setSeconds(elapsed()), 1000);
    return () => clearInterval(timer);
  }, [elapsed, running]);
  const time = formatRest(seconds * 1000);
  const text = <Text maxFontSizeMultiplier={1.5} style={[s.time, { fontFamily: theme.id === 'pace' ? v3.font.figure : theme.bold, color: theme.ink }]}>{time}</Text>;
  if (!running) return text;
  return (
    <Pressable onPress={pause} accessibilityRole="button" accessibilityLabel="Pause workout"
      accessibilityValue={{ text: `${time} elapsed` }} testID="workout-pause"
      style={({ pressed }) => [s.elapsed, { backgroundColor: pressed ? theme.line : theme.soft, borderRadius: theme.radius }]}>
      <Icon name="pause" color={theme.ink} size={17} />
      {text}
    </Pressable>
  );
}

/** Pace only: the time on the current set, counted from the last confirmation. */
function Split({ state, theme }: { state: State; theme: Theme }) {
  const { split, next, screen } = state;
  const running = screen === 'workout' && !!next;
  const [seconds, setSeconds] = useState(split);
  useEffect(() => {
    setSeconds(split());
    if (!running) return;
    const timer = setInterval(() => setSeconds(split()), 1000);
    return () => clearInterval(timer);
    // `split` reads a ref. The set count restarts the reading after each confirmation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, state.last]);
  const time = formatRest(seconds * 1000);
  return (
    <View accessible accessibilityLabel={`Split, ${time}`} style={s.split}>
      <Type theme={theme} role="caption" color={theme.muted} style={{ fontFamily: theme.bold }}>Split</Type>
      <Text maxFontSizeMultiplier={1.5} style={[s.splitTime, { fontFamily: v3.font.figure, color: theme.accent }]}>{time}</Text>
    </View>
  );
}

function Header({ session, state, theme, iconOnly, short }: {
  session: Session; state: State; theme: Theme; iconOnly: boolean; short: boolean;
}) {
  const { entries, plan } = session;
  const review = state.screen === 'review';
  const grove = theme.id === 'grove';
  // Grove's celebration saves the workout itself.
  const complete = grove && !state.next && state.screen === 'workout';
  return (
    <View>
      {review ? <Back theme={theme} onPress={state.cancelReview} /> : (
        <View style={[s.nav, short && s.navShort]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back" accessibilityHint="Leave and resume this workout later"
            onPress={state.leave} style={({ pressed }) => [s.back, pressed && s.pressed]}>
            <Icon name="chevron-left" color={theme.ink} />
            {!iconOnly && <Type theme={theme} role="strong">Back</Type>}
          </Pressable>
          <Elapsed state={state} theme={theme} />
          {complete ? <View style={s.finish} /> : (
            <Pressable accessibilityRole="button" accessibilityLabel="Finish" accessibilityHint="Review your confirmed sets"
              testID="workout-finish" onPress={state.review} style={({ pressed }) => [s.finish, pressed && s.pressed]}>
              <Type theme={theme} role="strong" color={theme.action}>Finish</Type>
            </Pressable>
          )}
        </View>
      )}
      <View accessible accessibilityRole="progressbar" accessibilityLabel="Confirmed sets"
        accessibilityValue={{ min: 0, now: entries.length, max: plan.total }}>
        {grove ? <SetTrail theme={theme} sets={plan.moves.map(move => move.sets)} done={entries.length} short={short} />
          : <SetMarks theme={theme} plan={plan} entries={entries} short={short} />}
      </View>
    </View>
  );
}

function ActiveSet({ state, theme, reduced, large, short, compact, metadata, sets, cues, pickCue }: {
  state: State; theme: Theme; reduced: boolean; large: boolean; short: boolean; compact: boolean; metadata: ReactNode;
  sets: { count: number; total: number }; cues?: WorkoutProps['cues']; pickCue?: WorkoutProps['pickCue'];
}) {
  const [sheet, setSheet] = useState<'wheel' | 'cue' | null>(null);
  const [typeRequest, setTypeRequest] = useState(0);
  // A keyboard resize must not move the focused editor into a different scroll view.
  const [editingIn, setEditingIn] = useState<'page' | 'dock' | null>(null);
  const editing = editingIn !== null;
  const layout = editingIn ?? (large && compact ? 'page' : 'dock');
  const singleScroll = layout === 'page';
  const [visible, setVisible] = useState(false);
  const exercise = useRef<ScrollView>(null);
  const scroll = useRef<ScrollView>(null);
  const middle = useRef({ offset: 0, height: 0, instructions: 0 });
  // Whichever scroll view sits on the Confirm dock gives it an edge while content runs beneath.
  const exerciseEdge = useScrollEdge();
  const stepperEdge = useScrollEdge();
  // Large type can put the entire demonstration below the fold. Wait to
  // spend its limited playback cycles until it reaches the viewing area.
  const updateVisibility = (change: Partial<typeof middle.current>) => {
    const { offset, height, instructions } = Object.assign(middle.current, change);
    setVisible(height > 0 && instructions > 0 && offset + height > instructions);
  };
  const { next, draft, lastTime, unit } = state;
  if (!next || !draft) return null;
  const { move, number, previous } = next;
  const prior = previous ?? lastTime;
  const source = !previous ? 'Last time' : draft === previous ? `Copied from set ${number - 1}` : `Set ${number - 1}`;
  // Pace prints the earlier values beside each control instead of repeating them in a sentence.
  const beside = theme.id === 'pace' && !large ? prior : undefined;
  const cue = cues?.[move.id] ?? move.cue;
  // Keep multi-line history out of the dock when both values are editable at large type.
  const historyAbove = large && move.weighted;
  // With the values beside the controls, the line is only needed to carry Undo.
  const history = !editing && prior && !(beside && !previous) && (
    <View style={s.previous}>
      <Type theme={theme} role="caption" color={theme.muted} style={[s.shrink, compact && s.captionCompact]}>
        {beside ? `Set ${number - 1} logged` : `${source} · ${performanceLabel(prior, unit, move.weighted)}`}
      </Type>
      {previous && <LinkButton theme={theme} icon="undo-2" label="Undo" onPress={state.undo} />}
    </View>
  );
  const showCue = !editing || (!short && !large);
  const isPace = theme.id === 'pace';
  const revealInput = () => {
    if (editing) scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const onEditing = (open: boolean) => {
    if (open || singleScroll) exercise.current?.scrollTo({ y: 0, animated: false });
    setEditingIn(open ? layout : null);
  };
  const heading = (
    <Type theme={theme} role="display" style={[s.heading, isPace && s.pace, compact && s.headingCompact]}>
      {move.name}
    </Type>
  );
  const setNumber = <Type theme={theme} role="title" style={compact && s.setCompact}>{`Set ${number} of ${move.sets}`}</Type>;
  const setHeading = <View style={s.setHeading}>{heading}{setNumber}</View>;
  const coach = !editing && <LinkButton theme={theme} label="Coach" hint="Pause and ask about this exercise or discomfort"
    icon="message-circle" onPress={state.coach} />;
  const cueLine = showCue && (
    <CueLine theme={theme} cue={cue} compact={compact} choices={pickCue ? cuesFor(move).length : 1} onPress={() => setSheet('cue')} />
  );
  const rule = { borderColor: isPace ? theme.ink : theme.line, borderTopWidth: isPace ? 2 : 1 };
  const editor = (
    <SetEditor draft={draft} theme={theme} compact={compact} weighted={move.weighted} unit={unit} setUnit={state.setUnit}
      update={state.setEdit} onEditing={onEditing} preferInline={singleScroll} reference={beside}
      referenceLabel={previous ? `Set ${number - 1}` : 'Last time'}
      onWheel={() => setSheet('wheel')} typeRequest={typeRequest} />
  );
  const content = (
    <View style={s.page}>
      <ScrollView ref={exercise} testID="workout-exercise" style={s.page} keyboardShouldPersistTaps="handled" alwaysBounceVertical={false}
        contentContainerStyle={s.active}
        scrollEventThrottle={singleScroll ? exerciseEdge.scrollProps.scrollEventThrottle : 100}
        onContentSizeChange={exerciseEdge.scrollProps.onContentSizeChange}
        onLayout={event => {
          updateVisibility({ height: event.nativeEvent.layout.height });
          exerciseEdge.scrollProps.onLayout(event);
        }}
        onScroll={event => {
          updateVisibility({ offset: event.nativeEvent.contentOffset.y });
          exerciseEdge.scrollProps.onScroll(event);
        }}>
        <View onLayout={({ nativeEvent }) => updateVisibility({ instructions: nativeEvent.layout.height })}>
          {singleScroll ? (
            <>
              {!editing && setHeading}
              <View style={editing ? s.typingContent : rule}>{editor}</View>
              {editing && setHeading}
              {history}
            </>
          ) : (
            <>
              <View style={large ? s.stack : s.title}>
                {heading}
                {historyAbove && history}
                {coach}
              </View>
              {cueLine}
            </>
          )}
          <View style={singleScroll ? [s.details, rule] : [s.setInfo, short && s.setShort, large && s.stack]}>
            {!singleScroll && setNumber}
            <Type theme={theme} role="caption" color={theme.muted} style={[!large && s.target, compact && s.captionCompact]}>
              {`Target  ${performanceLabel(move, unit, move.weighted)}`}
            </Type>
          </View>
          {editing && previous && (
            <Type theme={theme} role="caption" color={theme.muted} style={compact && s.captionCompact}>
              {`Set ${number - 1} · ${performanceLabel(previous, unit, move.weighted)}`}
            </Type>
          )}
          {singleScroll && <>{metadata}{coach}{cueLine}</>}
        </View>
        <Movement theme={theme} loadKg={draft.kg} move={move} reduced={reduced || editing} visible={visible && !editing} short={short} sets={sets}
          sideControls={short && compact && move.weighted && !large} />
      </ScrollView>
      {!singleScroll && (
        <ScrollView ref={scroll} style={[s.steppers, editing && s.typing, rule]}
          keyboardShouldPersistTaps="handled" alwaysBounceVertical={false} contentContainerStyle={editing && s.typingContent}
          scrollEventThrottle={stepperEdge.scrollProps.scrollEventThrottle} onScroll={stepperEdge.scrollProps.onScroll}
          onContentSizeChange={(width, height) => {
            revealInput();
            stepperEdge.scrollProps.onContentSizeChange(width, height);
          }}
          onLayout={event => {
            revealInput();
            stepperEdge.scrollProps.onLayout(event);
          }}>
          {!historyAbove && history}
          {editor}
        </ScrollView>
      )}
      {!editing && <View style={[s.dock, short && s.dockShort]}>
        <DockEdge theme={theme} beneath={singleScroll ? exerciseEdge.beneath : stepperEdge.beneath} />
        <Action theme={theme} testID="workout-confirm" label="Confirm set" onPress={state.confirm}
          hint={`Record ${performanceLabel(draft, unit, move.weighted)} for ${move.name}`} />
      </View>}
    </View>
  );
  return (
    <>
      {!singleScroll && metadata}
      {content}
      {sheet === 'wheel' && (
        <WeightWheel theme={theme} unit={unit} kg={draft.kg} onCancel={() => setSheet(null)}
          onDone={kg => { state.setEdit({ ...draft, kg }); setSheet(null); }}
          onType={() => { setSheet(null); setTypeRequest(count => count + 1); }} />
      )}
      {sheet === 'cue' && pickCue && (
        <CuePicker theme={theme} move={move} current={cue} close={() => setSheet(null)} choose={picked => pickCue(move.id, picked)} />
      )}
    </>
  );
}

function WorkoutSession(props: WorkoutProps) {
  const { design, session, reduced } = props;
  const { theme } = design;
  const state = useSession(props);
  const { next, screen, rest } = state;
  const { width, height } = useWindowDimensions();
  const fontScale = useStudioFontScale();
  const [viewport, setViewport] = useState({ width, height });
  const short = viewport.height < 750;
  const compact = viewport.height < 640 || viewport.width < 360;
  const large = fontScale > 1.25;
  const working = screen === 'workout' && !!next && !rest.status;
  const showReview = screen === 'review';
  const breakEdge = useScrollEdge(screen);
  const active = useAppActive();
  const gutter = viewport.width < 360 ? v3.space.s16 : v3.space.s22;
  const grove = theme.id === 'grove' && screen === 'workout' && !working;
  const resting = grove && !!next, finished = grove && !next;
  // Work out the athlete's next movements while nothing else happens, so each one starts at once.
  useEffect(() => {
    warmAthlete([...session.plan.moves.flatMap(move => moveFor(move.movement, false) ?? []), 'breathe', 'cheer']);
  }, [session.plan]);
  const part = showReview ? 'Review' : screen === 'paused' ? 'Paused' : !next ? 'Finished' : working ? 'Workout' : 'Rest';
  useEffect(() => reportWorkout(part), [part]);
  const metadata = !showReview && (
    <View style={[s.metadata, short && s.metadataShort]}>
      <Type theme={theme} role="caption" color={theme.muted} style={{ fontFamily: theme.bold }}>
        {next ? `${theme.id === 'grove' ? 'Exercise' : 'Move'} ${next.index + 1} of ${session.plan.moves.length}` : 'Workout'}
      </Type>
      {theme.id === 'pace' && !large && working && <Split state={state} theme={theme} />}
      <Type theme={theme} role="caption" color={theme.muted}>
        {`${session.entries.length} of ${session.plan.total} sets${theme.id === 'grove' ? ' done' : ''}`}
      </Type>
    </View>
  );
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      onLayout={({ nativeEvent: { layout } }) => {
        if (layout.width && layout.height && (layout.width !== viewport.width || layout.height !== viewport.height)) {
          setViewport({ width: layout.width, height: layout.height });
        }
      }}
      style={[s.page, { paddingHorizontal: gutter, backgroundColor: theme.paper }]} testID="workout">
      <Header state={state} theme={theme} session={session} iconOnly={large || viewport.width < 350} short={short} />
      {working ? (
        <ActiveSet key={session.entries.length} state={state} theme={theme} reduced={reduced} metadata={metadata}
          large={large} short={short} compact={compact} cues={props.cues} pickCue={props.pickCue}
          sets={{ count: session.entries.length, total: session.plan.total }} />
      ) : (
        <>
          {metadata}
          <View style={[s.page, { marginHorizontal: -gutter }]}>
            {(resting || finished || (theme.id === 'grove' && showReview)) && <Meadow width={viewport.width} paper={theme.paper} alive={active} sun={finished && !large}
              // Large words fill the page, so nothing hangs behind them.
              clouds={large ? null : showReview ? [viewport.height * 0.52, viewport.height * 0.46] : undefined}
              ground={resting ? restingHeight(viewport, fontScale) * 0.62 : 0} />}
            <ScrollView key={screen} testID="workout-break" style={s.page} {...breakEdge.scrollProps}
              contentContainerStyle={[s.secondary, grove && s.scenic, short && s.compact, resting && s.standing, { paddingHorizontal: gutter }]}>
              {showReview ? <Review design={design} state={state} session={session} />
                : resting ? <GroveRest theme={theme} state={state} session={session} viewport={viewport} compact={compact} />
                  : finished ? <GroveFinish theme={theme} state={state} session={session} viewport={viewport} />
                    : <Break design={design} state={state} session={session} viewport={viewport} compact={compact} />}
            </ScrollView>
          </View>
          {!showReview && <View testID="workout-actions" style={[s.dock, short && s.dockShort, { marginHorizontal: -gutter, paddingHorizontal: gutter }]}>
            <DockEdge theme={theme} beneath={breakEdge.beneath} />
            <BreakAction theme={theme} state={state} />
          </View>}
        </>
      )}
    </KeyboardAvoidingView>
  );
}

export function Workout(props: WorkoutProps) {
  const { plan } = props.session;
  if (!plan.moves.length) {
    const { theme } = props.design;
    return (
      <ScrollView contentContainerStyle={s.empty}>
        <Back theme={theme} onPress={props.back} />
        <Type theme={theme} role="display">{plan.name}</Type>
        <Type theme={theme}>{plan.reason}</Type>
        <Action theme={theme} label="Ask Coach" onPress={props.openCoach} />
      </ScrollView>
    );
  }
  return <WorkoutSession key={props.session.id} {...props} />;
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  steppers: { flexGrow: 0, flexShrink: 1, maxHeight: `${v3.percent.p55}%` as const },
  typing: { maxHeight: `${v3.percent.p60}%` as const },
  typingContent: { paddingTop: v3.space.s8, paddingBottom: v3.space.s6 },
  compact: { gap: v3.space.s8, paddingTop: v3.space.s6, paddingBottom: v3.space.s6 },
  empty: { padding: v3.space.s20, gap: v3.space.s16 },
  nav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: v3.size.pt54, flexWrap: 'wrap' },
  navShort: { minHeight: v3.size.pt48 },
  back: { minHeight: v3.size.pt48, minWidth: v3.size.pt48, flexDirection: 'row', alignItems: 'center', marginLeft: -v3.space.s6 },
  finish: { minHeight: v3.size.pt48, minWidth: v3.size.pt56, alignItems: 'flex-end', justifyContent: 'center' },
  pressed: { opacity: v3.alpha.a62 },
  elapsed: { minHeight: v3.size.touchMinimum, paddingHorizontal: v3.space.s14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: v3.space.s6 },
  time: { fontSize: v3.typeSize.pt18, lineHeight: v3.leading.pt24, fontVariant: ['tabular-nums'] },
  split: { flexDirection: 'row', alignItems: 'baseline', gap: v3.space.s6 },
  splitTime: { fontSize: v3.typeSize.pt18, lineHeight: v3.leading.pt20, fontVariant: ['tabular-nums'] },
  metadata: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingTop: v3.space.s12, columnGap: v3.space.s12, paddingBottom: v3.space.s4 },
  metadataShort: { paddingTop: v3.space.s4, paddingBottom: 0 },
  active: { flexGrow: 1 },
  dock: { paddingTop: v3.space.s8, paddingBottom: v3.space.s12, gap: v3.space.s8 },
  dockShort: { paddingTop: v3.space.s6, paddingBottom: v3.space.s6, gap: v3.space.s6 },
  scenic: { gap: v3.space.s12, paddingTop: v3.space.s8 },
  standing: { paddingBottom: v3.space.s6 },
  secondary: { flexGrow: 1, justifyContent: 'space-between', gap: v3.space.s24, paddingBottom: v3.space.s16, paddingTop: v3.space.s16 },
  title: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: v3.space.s12 },
  setHeading: { paddingVertical: v3.space.s4 },
  details: { marginTop: v3.space.s12, paddingTop: v3.space.s8 },
  heading: { flexShrink: 1, marginVertical: v3.space.s2, fontSize: v3.typeSize.pt34, lineHeight: v3.leading.pt40 },
  pace: { fontSize: v3.typeSize.pt32, lineHeight: v3.leading.pt38 },
  headingCompact: { fontSize: v3.typeSize.pt26, lineHeight: v3.leading.pt30, letterSpacing: v3.tracking.tight80 },
  stack: { flexDirection: 'column', gap: v3.space.s4, alignItems: 'flex-start' },
  setInfo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', columnGap: v3.space.s6, marginTop: v3.space.s12, paddingBottom: v3.space.s6 },
  setShort: { marginTop: v3.space.s4, paddingBottom: v3.space.s4 },
  setCompact: { fontSize: v3.typeSize.pt19, lineHeight: v3.leading.pt23 },
  target: { flexShrink: 1, textAlign: 'right' },
  captionCompact: { fontSize: v3.typeSize.pt14, lineHeight: v3.leading.pt18 },
  previous: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: v3.space.s8, minHeight: v3.size.pt34 },
  shrink: { flexShrink: 1 },
});
