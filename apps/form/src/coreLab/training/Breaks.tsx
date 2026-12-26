import { tokens as v3 } from '../../features/shared/editions.tokens';
import { PlannedGrip } from '../athlete/PlannedGrip';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import { Icon, type IconName } from '../../features/shared/icons';
import { Entrance, PressFeedback } from '../../features/shared/motionPrimitives';
import { useAppActive } from '../../features/training/useAppActive';
import { formatRest } from '../../features/training/workoutView';
import type { Direction, Session, Theme } from '../contract';
import { Action, Notice, Pair, Type } from '../kit';
import { useStudioFontScale } from '../typeScale';
import { Bed } from './GroveFinish';
import { dialFrame, RestDial } from './RestDial';
import { performanceLabel, type useSession } from './useSession';

type State = ReturnType<typeof useSession>;
type Props = { design: Direction; state: State; session: Session };
type Frame = { viewport: { width: number; height: number }; compact: boolean };

export function LinkButton({ theme, label, icon, hint, onPress }: {
  theme: Theme; label: string; icon: IconName; hint?: string; onPress(): void;
}) {
  return (
    <PressFeedback accessibilityLabel={label} accessibilityHint={hint} onPress={onPress} style={s.link}>
      <Icon name={icon} size={20} color={theme.action} />
      <Type theme={theme} role="strong" color={theme.action} style={s.linkText}>{label}</Type>
    </PressFeedback>
  );
}

// The receipt for the set just logged. Undo sits in the dock, where it stays in reach at any text size.
function Confirmation({ session, design: { theme }, state, compact }: Props & { compact: boolean }) {
  const { last } = state;
  if (!last) return null;
  const move = session.plan.moves.find(m => m.id === last.moveId);
  const number = session.entries.filter(entry => entry.moveId === last.moveId).length;
  const pace = theme.id === 'pace';
  return (
    <View accessibilityLiveRegion="polite"
      style={[s.confirmation, compact && s.confirmationCompact, { backgroundColor: theme.soft, borderRadius: theme.radius }]}>
      <View style={s.row}>
        <Entrance from="up" distance={5} play={state.animateConfirmation}>
          <Icon name="circle-check" color={theme.action} />
        </Entrance>
        <Type theme={theme} role="strong" style={s.shrink}>{`Set ${number} confirmed`}</Type>
      </View>
      <View style={s.receipt}>
        <Type theme={theme} role={compact ? 'caption' : 'body'} style={s.shrink}>{move?.name}</Type>
        <Type theme={theme} role={compact ? 'caption' : 'body'} color={theme.muted} style={s.shrink}>
          {performanceLabel(last, state.unit, !!move?.weighted)}
        </Type>
        {pace && last.split !== undefined && (
          <Type theme={theme} role={compact ? 'caption' : 'body'} color={theme.muted} style={s.shrink}>
            {`Split ${formatRest(last.split * 1000)}`}
          </Type>
        )}
      </View>
    </View>
  );
}

export function Countdown({ theme, rest, viewport, compact, sets }: Frame & {
  theme: Theme; rest: State['rest']; sets: { count: number; total: number };
}) {
  const { store } = rest;
  const fontScale = useStudioFontScale();
  const large = fontScale > 1.25;
  const frame = dialFrame(theme, viewport, large);
  const active = useAppActive();
  const timer = useSyncExternalStore(store.subscribe, store.snapshot, store.snapshot);
  const drive = useRef({ epoch: rest.epoch, remainingMs: timer?.remainingMs ?? 0 });
  const done = timer?.status === 'finished';
  const wasDone = useRef(done);
  useEffect(() => {
    if (done && !wasDone.current && active) AccessibilityInfo.announceForAccessibility('Rest complete.');
    wasDone.current = done;
  }, [done, active]);
  if (!timer) return null;
  const paused = timer.status === 'paused';
  const pace = theme.id === 'pace';
  // Let the ring drain continuously on the UI thread between adjustments.
  if (drive.current.epoch !== rest.epoch) drive.current = { epoch: rest.epoch, remainingMs: timer.remainingMs };
  const remaining = done ? 0 : (paused ? timer.remainingMs : drive.current.remainingMs) / (timer.durationSeconds * 1000);
  const title = done ? 'Rest complete' : paused ? 'Rest paused' : 'Rest';
  const time = formatRest(timer.remainingMs);
  // Web previews scale the rendered type after layout. Reserve room for every digit, including hours.
  const room = large ? viewport.width - 44 : frame.inner;
  const cap = large ? 54 : pace ? (frame.short ? 46 : 68) : frame.short ? 36 : 52;
  const fontSize = Math.min(cap, Math.floor(room / (time.length * (pace ? 0.6 : 0.75) * fontScale)));
  const clock = done ? <Icon name="check" size={44} color={theme.action} /> : (
    <Text adjustsFontSizeToFit numberOfLines={1} style={[s.time, {
      fontSize, lineHeight: Math.ceil(fontSize * 1.16), color: theme.ink,
      fontFamily: pace ? v3.font.figure : theme.bold,
    }]}>{time}</Text>
  );
  const chip = [s.adjust, compact && s.adjustCompact, { backgroundColor: theme.card, borderColor: theme.line, borderRadius: theme.radius }];
  return (
    <View style={[s.timer, (frame.short || large) && s.timerShort]}>
      <View style={s.dial} accessible accessibilityLabel={`${title}, ${Math.ceil(timer.remainingMs / 1000)} seconds left`}>
        <View testID="workout-rest-dial" style={large && s.row}>
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <RestDial theme={theme} frame={frame} sets={sets} compact={large}
              drain={{ remaining, running: !paused && !done, epoch: rest.epoch, durationMs: drive.current.remainingMs }} />
          </View>
          <View style={large ? s.shrink : [StyleSheet.absoluteFill, s.timerText]}>
            {!large && clock}
            <Type theme={theme} role={frame.short ? 'caption' : 'body'} color={theme.muted} style={s.center}>{title}</Type>
          </View>
        </View>
        {large && clock}
      </View>
      <View style={[s.adjustments, compact && s.adjustmentsCompact]}>
        {!done && (
          <PressFeedback style={chip} accessibilityLabel="Subtract 15 seconds" onPress={() => rest.adjust(-15)}>
            <Type theme={theme} role="strong">−15s</Type>
          </PressFeedback>
        )}
        <PressFeedback style={chip} accessibilityLabel="Add 15 seconds" onPress={() => rest.adjust(15)}>
          <Type theme={theme} role="strong">+15s</Type>
        </PressFeedback>
      </View>
    </View>
  );
}

export function Break(props: Props & Frame) {
  const { state, design: { theme, Scene }, session, viewport, compact } = props;
  const { next, rest } = state;
  const paused = state.screen === 'paused';
  const tight = paused && compact;
  const scale = useStudioFontScale();
  const clockFirst = scale > 1.25 && !paused && !!next;
  const heading = (viewport.width - 44) / scale < 194 ? 'title' : 'display';
  const timer = <Countdown theme={theme} rest={rest} viewport={viewport} compact={compact}
    sets={{ count: session.entries.length, total: session.plan.total }} />;
  return (
    <>
      {clockFirst && timer}
      <View style={[s.section, tight && s.sectionCompact]}>
        {paused || !next ? (
          <>
            <Type theme={theme} role={heading} style={tight && heading === 'display' && s.pausedCompact}>{paused ? 'Workout paused' : 'All sets confirmed'}</Type>
            <Type theme={theme} role={tight ? 'caption' : 'body'} color={theme.muted}>{session.plan.name}</Type>
          </>
        ) : null}
        {!paused && <Confirmation {...props} />}
      </View>
      {!paused && next ? (!clockFirst && timer) : (
        <PlannedGrip move={next?.move}>
          <Scene kind={paused ? 'workout' : 'recap'} movement={next?.move.movement} height={paused && viewport.height < 580 ? 90 : viewport.height < 660 ? 118 : 200}
            count={session.entries.length} total={session.plan.total} reduced />
        </PlannedGrip>
      )}
      <View style={[s.section, tight && s.sectionCompact]}>
        {next && (
          <View style={[s.upNext, compact && s.upNextCompact]}>
            <Type theme={theme} role={compact ? 'caption' : 'body'} color={theme.muted}>{`Next up, set ${next.number} of ${next.move.sets}`}</Type>
            <Type theme={theme} role="title" style={compact && s.nextNameCompact}>{next.move.name}</Type>
          </View>
        )}
        {paused && (
          <>
            <Type theme={theme} color={theme.muted}>Something hurts? You can stop here.</Type>
            <LinkButton theme={theme} icon="message-circle" label="Ask Coach" onPress={state.coach} />
          </>
        )}
      </View>
    </>
  );
}

/**
 * The fixed dock for a break. Pause and Undo share one row at equal weight
 * above the primary action, so neither depends on scrolling the page.
 */
export function BreakAction({ state, theme }: { state: State; theme: Theme }) {
  const { next, rest, screen } = state;
  const large = useStudioFontScale() > 1.25;
  if (screen === 'paused') return (
    <>
      <Action theme={theme} label="Resume workout" onPress={state.resume} />
      <Action theme={theme} label="Leave for now" kind="quiet" onPress={state.leave} />
    </>
  );
  const undo = <Action theme={theme} kind="tonal" icon={large ? undefined : 'undo-2'} label="Undo" onPress={state.undo} fill />;
  if (!next && theme.id === 'grove') return (
    <>
      <Pair>{undo}</Pair>
      <Action theme={theme} label={state.saveFailed ? 'Retry save' : 'Save workout'} icon={state.saveFailed ? 'rotate-cw' : undefined}
        testID="workout-save" disabled={!state.canSave} onPress={state.finish} />
    </>
  );
  if (!next) return (
    <>
      <Pair>{undo}</Pair>
      <Action theme={theme} label="Review workout" onPress={state.review} />
    </>
  );
  const paused = rest.status === 'paused';
  const done = rest.status === 'finished';
  return (
    <>
      <Pair>
        {!done && <Action theme={theme} kind="tonal" icon={large ? undefined : paused ? 'play' : 'pause'} fill
          label={paused ? 'Resume rest' : 'Pause rest'} text={large ? (paused ? 'Resume' : 'Pause') : undefined}
          onPress={paused ? rest.resume : rest.pause} />}
        {undo}
      </Pair>
      <Action theme={theme} label={done ? 'Start next set' : 'Skip rest'} onPress={state.skipRest} testID="workout-next" />
    </>
  );
}

export function Review({ session, design: { theme }, state }: Props) {
  const { plan, entries } = session;
  const count = entries.length;
  const complete = count === plan.total && count > 0;
  const large = useStudioFontScale() > 1.25;
  return (
    <>
      <View style={s.section}>
        <Type theme={theme} role={large ? 'title' : 'display'}>{count > 0 && !complete ? 'Finish early?' : 'Finish workout?'}</Type>
        <Type theme={theme} role="strong">{plan.name}</Type>
        <Type theme={theme} color={theme.muted}>{count
          ? `${count} of ${plan.total} sets confirmed in ${formatRest(state.elapsed() * 1000)}. ${complete ? 'You’ve logged every set.' : 'Only these sets will be saved.'}`
          : 'Confirm at least one set to save this workout. You can also leave and come back later.'}</Type>
        {theme.id === 'grove' && count > 0 && <Bed theme={theme} session={session} unit={state.unit} planned grown />}
        {theme.id !== 'grove' && plan.moves.map(move => {
          const sets = entries.filter(e => e.moveId === move.id);
          if (!sets.length) return null;
          return (
            <View key={move.id} style={[s.group, { borderColor: theme.line }]}>
              <Type theme={theme} role="strong">{move.name}</Type>
              {sets.map((entry, i) => (
                <View key={i} style={s.setRow}>
                  <Type theme={theme} color={theme.muted}>{`Set ${i + 1}`}</Type>
                  <Type theme={theme}>{performanceLabel(entry, state.unit, move.weighted)}</Type>
                </View>
              ))}
            </View>
          );
        })}
        {count > 0 && <LinkButton theme={theme} icon="undo-2" label="Undo last set" onPress={state.undo} />}
      </View>
      <View style={s.section}>
        {!count && <Action theme={theme} label="Leave for now" kind="quiet" onPress={state.leave} />}
        {count > 0 && !state.canSave && <Type theme={theme}>Check your last set before saving.</Type>}
        {state.saveFailed && (
          <Notice theme={theme} tone="failed" testID="workout-save-failed" title="Couldn’t save yet"
            detail={`Your ${count === 1 ? 'confirmed set is' : `${count} confirmed sets are`} still here. Nothing was lost.`} />
        )}
        <Action theme={theme} label={state.saveFailed ? 'Retry save' : 'Save workout'} icon={state.saveFailed ? 'rotate-cw' : undefined}
          testID="workout-save" disabled={!state.canSave} onPress={state.finish} />
        <Action theme={theme} label={complete ? 'Back to workout' : 'Keep going'} kind="outline" onPress={state.resume} />
      </View>
    </>
  );
}

const s = StyleSheet.create({
  section: { gap: v3.space.s12 },
  sectionCompact: { gap: v3.space.s6 },
  pausedCompact: { fontSize: v3.typeSize.pt27, lineHeight: v3.leading.pt32, letterSpacing: v3.tracking.tight80 },
  row: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s6 },
  shrink: { flexShrink: 1 },
  confirmation: { gap: v3.space.s4, paddingHorizontal: v3.space.s16, paddingVertical: v3.space.s12 },
  confirmationCompact: { paddingHorizontal: v3.space.s12, paddingVertical: v3.space.s8, gap: v3.space.s2 },
  receipt: { flexDirection: 'row', flexWrap: 'wrap', columnGap: v3.space.s12, rowGap: v3.space.s2 },
  link: { minWidth: v3.size.touchMinimum, minHeight: v3.size.pt46, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: v3.space.s6 },
  linkText: { flexShrink: 1, fontSize: v3.typeSize.pt17 },
  center: { textAlign: 'center' },
  timer: { alignItems: 'center', gap: v3.space.s16 },
  timerShort: { gap: v3.space.s6 },
  dial: { alignItems: 'center', justifyContent: 'center' },
  timerText: { justifyContent: 'center', alignItems: 'center', padding: v3.space.s20 },
  time: { textAlign: 'center', letterSpacing: v3.tracking.tight150, fontVariant: ['tabular-nums'] },
  adjustments: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', gap: v3.space.s12 },
  adjustmentsCompact: { gap: v3.space.s8 },
  adjust: { paddingHorizontal: v3.space.s16, paddingVertical: v3.space.s8, minHeight: v3.size.pt48, minWidth: v3.size.pt88, justifyContent: 'center', alignItems: 'center', borderWidth: v3.stroke.line },
  adjustCompact: { minWidth: v3.size.pt76, minHeight: v3.size.touchMinimum, paddingVertical: v3.space.s4 },
  upNext: { gap: v3.space.s4, paddingBottom: v3.space.s8 },
  upNextCompact: { gap: v3.space.s2, paddingBottom: 0 },
  nextNameCompact: { fontSize: v3.typeSize.pt20, lineHeight: v3.leading.pt24 },
  group: { gap: v3.space.s8, paddingTop: v3.space.s12, borderTopWidth: v3.stroke.line },
  setRow: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: v3.space.s12 },
});
