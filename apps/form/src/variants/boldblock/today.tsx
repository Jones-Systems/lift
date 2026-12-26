// Bold Block's Today: the week, one giant title with the figure at work on top of the Start button, the workout as
// blocks, and then the group's shared pile. Loud top, quiet middle, one surprise.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { GROUP, exercise, plural, TODAY_ID, UPCOMING, type PlannedMove } from '../session/catalog';
import { screenName, type State } from '../session/model';
import { RevealScroll, useSeen } from '../session/reveal';
import { useStage } from '../session/stage';
import { Icon } from '../../features/shared/icons';
import { Mover } from './figure';
import { FIGURE } from './figure.tokens';
import type { ScreenProps } from './index';
import { Drop, Shove, useCount } from './motion';
import { Shape } from './shapes';
import { blockFor, C, M, R, S, SIZE } from './tokens';
import { BLOCK_EMPTY, PILE, PILE_EMPTY, SNACK, TODAY as T } from './today.tokens';
import { Hero, moodOf } from './today-hero';
import { BigButton, Squash, Txt } from './ui';

export function TodayScreen({ state, act }: ScreenProps) {
  return (
    <RevealScroll accessibilityLabel={screenName(state)} contentContainerStyle={d.page}>
      <Hero state={state} act={act} />
      <Lineup state={state} act={act} />
      <Movers state={state} />
      <Snack />
      <Soon act={act} />
    </RevealScroll>
  );
}

/** The workout told as its blocks. More sets make a bigger block; during a workout each one fills up from the floor. */
function Lineup({ state, act }: ScreenProps) {
  const { compact, large } = useStage();
  const moves = state.plan.moves;
  const during = moodOf(state) === 'during';
  const open = (move: number) => { act({ type: 'day', id: TODAY_ID }); act({ type: 'go', to: 'plan' }); act({ type: 'open-move', move }); };
  const row = moves.map((move, index) => {
    const logged = during ? state.session!.logged.filter((set) => set.move === index).length : 0;
    return (
      <Squash key={`${index}-${move.exercise}`} testID={`t05-today-move-${index}`} onPress={() => open(index)}
        accessibilityLabel={`${exercise(move.exercise).name}, ${during ? `${logged} of ${plural(move.sets.length, 'set')} done` : plural(move.sets.length, 'set')}`} accessibilityHint="Opens it in your plan"
        hold={[d.lineupCell, { minWidth: large ? T.lineup.labelLarge : T.lineup.label }]} style={d.lineupBlock}>
        <Drop delay={M.dropStep * (index + 2)} from={large || moves.length > T.lineup.wide ? S.x24 : 150} tilt={index % 2 ? 10 : -10}>
          <FillBlock move={move} index={index} size={T.lineup.sizes[Math.min(move.sets.length, T.lineup.sizes.length - 1)] * (compact ? T.lineup.compact : 1)} part={during ? logged / move.sets.length : 1} />
        </Drop>
        <View style={d.lineupWords}>
          <Txt as="smallStrong" center numberOfLines={1}>{exercise(move.exercise).short}</Txt>
          <Txt as="small" color={C.quiet} center numberOfLines={1}>{during ? `${logged} of ${move.sets.length}` : plural(move.sets.length, 'set')}</Txt>
        </View>
      </Squash>
    );
  });
  if (!large && moves.length <= T.lineup.wide) return <View style={d.lineup}>{row}</View>;
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={d.lineup}>{row}</ScrollView>;
}

function FillBlock({ index, size, part }: { move: PlannedMove; index: number; size: number; part: number }) {
  const block = blockFor(index);
  if (part >= 1) return <Shape name={block.shape} size={size} fill={block.fill} />;
  return (
    <View style={{ width: size, height: size }}>
      <Shape name={block.shape} size={size} fill={BLOCK_EMPTY} />
      <View style={[d.fillClip, { height: size * part }]}><Shape name={block.shape} size={size} fill={block.fill} style={d.fillShape} /></View>
    </View>
  );
}

/** The group's shared pile: twenty blocks, one for every workout anyone in the group finished this week. */
function Movers({ state }: { state: State }) {
  const { compact, large } = useStage();
  const [ref, seen] = useSeen();
  const count = useCount(state.groupDone, seen);
  const size = compact ? T.group.blockCompact : T.group.block;
  const mine = state.doneToday !== null;
  let laid = 0;
  const rows = T.group.rows.map((length) => { const from = laid; laid += length; return { from, length }; }).reverse();
  return (
    <View ref={ref} style={d.group}>
      <Txt as="heading" accessibilityRole="header">{GROUP.name}</Txt>
      <View style={[d.groupRow, large && d.stack]}>
        <View style={d.groupWords} accessible accessibilityLabel={`${state.groupDone} of ${GROUP.goal} ${GROUP.line}. ${GROUP.movedToday + (mine ? 1 : 0)} of ${GROUP.people} people moved today.`}>
          <Txt as="colossal">{Math.round(count)}</Txt>
          <Txt as="strong">of {GROUP.goal} {GROUP.line}</Txt>
          <Txt as="body" style={d.groupLine}>{mine ? 'One of those is yours.' : `${GROUP.movedToday} of ${GROUP.people} people moved today.`}</Txt>
        </View>
        <View style={d.pile} accessible accessibilityRole="image" accessibilityLabel={`A pile of ${GROUP.goal} blocks, ${state.groupDone} filled in`}>
          {rows.map(({ from, length }) => (
            <View key={from} style={[d.pileRow, { height: size * T.group.lapY }]}>
              {Array.from({ length }, (_, at) => {
                const index = from + at;
                const block = PILE[(index * 2 + from) % PILE.length];
                if (index >= state.groupDone) return <Shape key={index} name={block.shape} size={size} fill={PILE_EMPTY} />;
                const newest = mine && index === state.groupDone - 1;
                return <Drop key={index} when={seen} from={180} tilt={index % 2 ? 24 : -24} delay={index * T.group.stagger + (newest ? T.group.last : 0)}><Shape name={block.shape} size={size} fill={block.fill} /></Drop>;
              })}
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

/** A tiny idea for people with a spare moment. The steps open right here. */
function Snack() {
  const { large } = useStage();
  const [open, setOpen] = useState(false);
  const [ref, seen] = useSeen();
  const move = exercise(SNACK.exercise);
  return (
    <View ref={ref} style={[d.snack, large && d.snackLarge]}>
      {large ? null : (
        <Shove when={seen} from={-120} style={d.snackPicture}>
          <Shape name="disc" size={T.snack.disc} fill={C.leaf} />
          <View style={d.snackFigure}><Mover exerciseId={SNACK.exercise} mode={seen ? 'play' : 'hold'} paint={FIGURE.onBright} width={T.snack.figureW} height={T.snack.figureH} floor={false} /></View>
        </Shove>
      )}
      <View style={large ? undefined : d.snackWords}>
        <Txt as="heading" accessibilityRole="header">{SNACK.title}</Txt>
        <Txt as="body" style={d.snackIdea}>{SNACK.idea}</Txt>
        {open ? move.steps.map((step, index) => <Drop key={step} from={30} tilt={2} delay={index * M.dropStep}><Txt as="body" style={d.snackStep}>{step}</Txt></Drop>) : null}
        <BigButton small label={open ? 'Got it' : 'Show me'} icon={open ? 'check' : 'chevron-down'} fill={C.leaf} color={C.ink} onPress={() => setOpen(!open)} style={d.snackButton} />
      </View>
    </View>
  );
}

function Soon({ act }: Pick<ScreenProps, 'act'>) {
  const next = UPCOMING[0];
  return (
    <Squash testID="t05-today-soon" accessibilityLabel={`Coming up ${next.when}: ${next.workout.title}, ${next.workout.minutes} minutes`} accessibilityHint="Opens that day in your plan"
      onPress={() => { act({ type: 'go', to: 'plan' }); act({ type: 'day', id: 'fri' }); }} hold={d.soonHold} style={d.soon}>
      <Shape name="hill" size={T.soon.shape} fill={C.tomato} />
      <View style={d.soonWords}>
        <Txt as="strong">{next.when}: {next.workout.title}</Txt>
        <Txt as="body" color={C.quiet}>Coming up next, {next.workout.minutes} minutes</Txt>
      </View>
      <Icon name="chevron-right" size={SIZE.icon} color={C.ink} />
    </Squash>
  );
}

const d = StyleSheet.create({
  page: { backgroundColor: C.page, paddingBottom: T.scrollTail + S.x24, flexGrow: 1 },
  lineup: { flexGrow: 1, flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: S.x12, paddingTop: T.lineup.top },
  lineupCell: { flexGrow: 1, flexBasis: 0 },
  lineupBlock: { alignItems: 'center' },
  lineupWords: { paddingTop: S.x4 },
  fillClip: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  fillShape: { position: 'absolute', left: 0, bottom: 0 },
  group: { marginTop: T.group.top, backgroundColor: C.pink, borderTopRightRadius: T.group.sweep, paddingTop: T.group.padTop, paddingHorizontal: S.gutter, overflow: 'hidden' },
  groupRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  stack: { flexDirection: 'column', alignItems: 'flex-start', gap: S.x20 },
  groupWords: { flexShrink: 1, width: T.group.number, paddingBottom: S.x20 },
  groupLine: { paddingTop: S.x4 },
  pile: { alignItems: 'center' },
  pileRow: { flexDirection: 'row' },
  snack: { minHeight: T.snack.height, marginTop: S.x32, justifyContent: 'center', overflow: 'hidden' },
  snackLarge: { paddingHorizontal: S.gutter },
  snackPicture: { position: 'absolute', left: T.snack.discLeft, top: T.snack.discTop },
  snackFigure: { position: 'absolute', right: 0, bottom: S.x20 },
  snackWords: { marginLeft: T.snack.textLeft + S.x8, marginRight: S.gutter },
  snackIdea: { paddingTop: S.x4 },
  snackStep: { paddingTop: S.x8 },
  snackButton: { marginTop: S.x12 },
  soonHold: { marginTop: S.x20, marginHorizontal: S.gutter },
  soon: { flexDirection: 'row', alignItems: 'center', gap: S.x12, minHeight: T.soon.minHeight, borderRadius: R.full, backgroundColor: C.dune, paddingHorizontal: S.x20, paddingVertical: S.x12 },
  soonWords: { flex: 1 },
});
