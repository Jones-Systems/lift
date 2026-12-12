// What a movement is, shown inline (the picker's About page and the plan editor's "Demo and cues"): the paper figure
// from the training slice, the cues that always show, and the person's own kept cues. Read-only: cues are edited on the
// Cues screen, which this never opens (opening it would unmount an editor that is holding a draft). `MovementDetailSheet`
// hosts the same page in its own sheet for screens that have no editor to protect (the movement library, a movement's
// Progress page); its Choose cues link opens the Cues screen only after the sheet has gone.
//
// Every host scrolls this page inside the shared Sheet. The figure tracks its own bounds while a demo can play (see
// useFigureVisibility), so a demo scrolled out of view ends instead of animating where no one can see it.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ApiError } from '../../api/client';
import type { AppMode, Exercise } from '../../api/domain';
import type { FormResources } from '../../api/resources';
import { useReceiptAfterDismiss } from '../schedule/useSchedule';
import { Icon, type IconName } from '../shared/icons';
import { InlineStatus } from '../shared/inline';
import { figureCycleMs, figureDemoCycles, figureMovementFor } from '../shared/illustration';
import { useReduceMotion } from '../shared/motionProvider';
import { actionText, L, t } from '../shared/tokens';
import { PlainAction, Sheet, Txt } from '../shared/ui';
import { DEMO_CYCLES, MovementFigure } from '../training/MovementFigure';
import { keptCues } from '../training/model';
import { useTextScale } from '../../variants/a/theme';
import { MC, PATTERN_LABEL } from './copy';
import { FIGURE_POLL_MS, useFigureVisibility } from './useFigureVisibility';

export type CueLoader = FormResources['cues'];

type CueState = { status: 'idle' | 'loading' | 'error' } | { status: 'ready'; lines: string[] };

/**
 * `presented` is true while the page is on screen (the sheet is open and this page is the one showing); the demo only
 * plays then. `arrivalSeq` counts how many times the page has been opened, so a demo replays on each opening.
 * `appMode` is accepted for callers that pass it; both modes read the same thing here.
 */
export function MovementDetailBody({ exercise, presented, arrivalSeq = 0, showName = true, loadCues, planNote, onChooseCues, onUnauthenticated }: {
  exercise: Exercise;
  presented: boolean;
  arrivalSeq?: number;
  /** False where the page's own title already names the movement (the sheet). The load line still shows. */
  showName?: boolean;
  appMode?: AppMode;
  /** Absent: the "Your cues" section is hidden. */
  loadCues?: CueLoader;
  /** For example "In this plan". */
  planNote?: string | null;
  /** Absent: the "Choose cues" link is hidden. */
  onChooseCues?: () => void;
  onUnauthenticated?: () => void;
}) {
  const { large } = useTextScale();
  const reduceMotion = useReduceMotion();
  const movement = figureMovementFor({ exerciseId: exercise.id, name: exercise.name });
  const matched = movement !== null;
  const pattern = movement ? PATTERN_LABEL[movement] ?? null : null;
  const arrivalKey = `${exercise.id}:${arrivalSeq}`;
  // A demo can play only while the page is shown, with motion, for a movement that has one; for that long after an
  // arrival (or a touch, which may replay it) the figure watches whether it has been scrolled out of view.
  const demoMs = movement ? (figureDemoCycles(movement) ?? DEMO_CYCLES) * figureCycleMs(movement) + FIGURE_POLL_MS : 0;
  const figure = useFigureVisibility({ active: presented && matched && !reduceMotion, watchKey: arrivalKey, watchMs: demoMs });
  const [cues, setCues] = useState<CueState>({ status: 'idle' });
  const [attempt, setAttempt] = useState(0);
  // Cues are asked for once per movement while the page is shown; a retry asks again. A later request for another
  // movement (or a retry) supersedes an earlier one, whose answer is then dropped.
  const loadedFor = useRef<string | null>(null);
  const mounted = useRef(true);
  const unauthenticated = useRef(onUnauthenticated);
  unauthenticated.current = onUnauthenticated;
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (!loadCues) return;
    if (!presented) {
      if (loadedFor.current && !loadedFor.current.startsWith(`${exercise.id}:`)) { loadedFor.current = null; setCues({ status: 'idle' }); }
      return;
    }
    const key = `${exercise.id}:${attempt}`;
    if (loadedFor.current === key) return;
    loadedFor.current = key;
    setCues({ status: 'loading' });
    const current = () => mounted.current && loadedFor.current === key;
    loadCues(exercise.id).then(
      (prefs) => { if (current()) setCues({ status: 'ready', lines: keptCues(prefs) }); },
      (error: unknown) => {
        if (!current()) return;
        if (error instanceof ApiError && error.status === 401) { unauthenticated.current?.(); return; }
        setCues({ status: 'error' });
      },
    );
  }, [exercise.id, presented, attempt, loadCues]);

  const tags: { key: string; icon: IconName; label: string; accessibilityLabel?: string }[] = [
    ...(exercise.loadLabel ? [{ key: 'equipment', icon: 'dumbbell' as const, label: exercise.loadLabel, accessibilityLabel: MC.equipment(exercise.loadLabel) }] : []),
    ...(pattern ? [{ key: 'pattern', icon: 'activity' as const, label: MC.pattern(pattern) }] : []),
    ...(planNote ? [{ key: 'plan', icon: 'calendar-check' as const, label: planNote }] : []),
  ];

  return (
    <View style={s.body} testID="a-movement-detail">
      <View ref={figure.ref} collapsable={false} testID="a-movement-figure-frame" onLayout={figure.onLayout} onTouchStart={figure.onTouchStart}>
        <MovementFigure exerciseId={exercise.id} exerciseName={exercise.name} size={large ? 120 : 200} presented={presented}
          offscreen={figure.offscreen} arrivalKey={arrivalKey} yieldSeq={0} reactionSeq={null} testID="a-movement-figure" />
      </View>
      {matched ? <Txt role="meta" tone="secondary" style={s.centered}>{MC.demoCaption}</Txt> : null}
      <View style={s.heading}>
        {showName ? <Txt role="sectionTitle" accessibilityRole="header">{exercise.name}</Txt> : null}
        {tags.length ? (
          <View style={s.tags} testID="a-movement-tags">
            {tags.map((tag) => (
              <View key={tag.key} style={s.tag} testID={`a-movement-tag-${tag.key}`} accessible accessibilityLabel={tag.accessibilityLabel ?? tag.label}>
                <Icon name={tag.icon} size={L.icon.inline} color={t.color.secondary} />
                <Txt role="meta" tone="ink">{tag.label}</Txt>
              </View>
            ))}
          </View>
        ) : null}
      </View>
      {exercise.requiredConstraints.length ? (
        <View style={s.group} testID="a-movement-required">
          <View style={s.groupHead}>
            <Txt role="bodyStrong" accessibilityRole="header">{MC.alwaysShown}</Txt>
            <Txt role="meta" tone="secondary">{MC.alwaysShownHint}</Txt>
          </View>
          <View accessibilityRole="list" style={s.lines}>
            {exercise.requiredConstraints.map((cue) => (
              <View key={cue.id} style={s.line}>
                <View style={s.marker} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                  <Icon name="lock" size={L.icon.inline} color={t.color.secondary} />
                </View>
                <Txt role="body" style={s.lineText}>{cue.text}</Txt>
              </View>
            ))}
          </View>
        </View>
      ) : null}
      {loadCues ? (
        <View style={s.group} testID="a-movement-cues">
          <Txt role="bodyStrong" accessibilityRole="header">{MC.yourCues}</Txt>
          {cues.status === 'ready'
            ? (cues.lines.length
              ? (
                <View accessibilityRole="list" style={s.lines}>
                  {cues.lines.map((line, i) => (
                    <View key={`${i}-${line}`} style={s.line}>
                      <View style={s.marker} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                        {i === 0 ? <Icon name="star" size={L.icon.inline} color={actionText} /> : null}
                      </View>
                      <Txt role="body" style={s.lineText} accessibilityLabel={i === 0 ? MC.firstCueLabel(i + 1, line) : undefined}>
                        {`${i + 1}. ${line}`}
                      </Txt>
                    </View>
                  ))}
                  <Txt role="meta" tone="secondary" style={s.firstNote} accessibilityElementsHidden importantForAccessibility="no">{MC.firstCue}</Txt>
                </View>
              )
              : <Txt role="body" tone="secondary">{MC.cuesNoneKept}</Txt>)
            : cues.status === 'error'
              ? <InlineStatus tone="error" message={MC.cuesError} testID="a-movement-cues-error" onRetry={() => setAttempt((n) => n + 1)} />
              : <InlineStatus tone="busy" message={MC.cuesLoading} testID="a-movement-cues-loading" />}
          {onChooseCues ? <PlainAction label={MC.chooseCues} captureId="a-movement-choose-cues" onPress={onChooseCues} /> : null}
        </View>
      ) : null}
    </View>
  );
}

/**
 * A movement's demo and cues in a sheet of its own. `exercise` may stay set after `visible` goes false so the sheet keeps
 * its content while it slides away. Choose cues closes the sheet and runs `onChooseCues` once the sheet has finished
 * dismissing (a short timer covers a platform whose modal never reports it), so two screens never move at once.
 */
export function MovementDetailSheet({ exercise, visible, onClose, onDismissed, loadCues, appMode, planNote, onChooseCues, onUnauthenticated }: {
  exercise: Exercise | null;
  visible: boolean;
  onClose: () => void;
  /** After the sheet has finished leaving (iOS). */
  onDismissed?: () => void;
  loadCues?: CueLoader;
  appMode?: AppMode;
  planNote?: string | null;
  /** Absent: the Choose cues link is hidden. */
  onChooseCues?: () => void;
  onUnauthenticated?: () => void;
}) {
  // Each opening plays the demo again.
  const [arrival, setArrival] = useState(0);
  const wasVisible = useRef(false);
  useEffect(() => {
    if (visible && !wasVisible.current) setArrival((n) => n + 1);
    wasVisible.current = visible;
  }, [visible]);
  const after = useReceiptAfterDismiss<() => void>((run) => run());
  const choose = onChooseCues ? () => { after.hold(onChooseCues); onClose(); } : undefined;
  return (
    <Sheet visible={visible && !!exercise} large title={exercise?.name ?? ''} onClose={onClose} testID="a-movement-sheet"
      closeTestID="a-movement-close" onDismissed={() => { after.release(); onDismissed?.(); }}>
      {exercise ? (
        <MovementDetailBody exercise={exercise} presented={visible} arrivalSeq={arrival} showName={false} appMode={appMode}
          loadCues={loadCues} planNote={planNote} onChooseCues={choose} onUnauthenticated={onUnauthenticated} />
      ) : null}
    </Sheet>
  );
}

const s = StyleSheet.create({
  body: { gap: t.space.s16 },
  centered: { textAlign: 'center' },
  heading: { gap: t.space.s8 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s8 },
  tag: {
    flexDirection: 'row', alignItems: 'center', gap: t.space.s4, borderRadius: t.radius.capsule,
    backgroundColor: t.color.selection, paddingVertical: t.space.s4, paddingHorizontal: t.space.s12,
  },
  group: {
    gap: t.space.s8, paddingTop: t.space.s16, borderTopWidth: t.stroke.divider, borderTopColor: t.color.line,
  },
  groupHead: { gap: t.space.s2 },
  lines: { gap: t.space.s8 },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.s8 },
  marker: { width: L.icon.inline, minHeight: t.type.body.lineHeight, alignItems: 'center', justifyContent: 'center' },
  lineText: { flex: 1, minWidth: t.space.s0 },
  firstNote: { paddingLeft: L.icon.inline + t.space.s8 },
});
