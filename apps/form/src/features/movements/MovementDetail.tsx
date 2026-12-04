// What a movement is, shown inline (the picker's About page and the plan editor's "Demo and cues"): the paper figure
// from the training slice, the cues that always show, and the person's own kept cues. Read-only: cues are edited on the
// Cues screen, which this never opens (opening it would unmount an editor that is holding a draft).
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ApiError } from '../../api/client';
import type { AppMode, Exercise } from '../../api/domain';
import type { FormResources } from '../../api/resources';
import { InlineStatus } from '../shared/inline';
import { figureMovementFor } from '../shared/illustration';
import { t } from '../shared/tokens';
import { MetaLine, PlainAction, Txt } from '../shared/ui';
import { MovementFigure } from '../training/MovementFigure';
import { keptCues } from '../training/model';
import { useTextScale } from '../../variants/a/theme';
import { MC } from './copy';

export type CueLoader = FormResources['cues'];

type CueState = { status: 'idle' | 'loading' | 'error' } | { status: 'ready'; lines: string[] };

/**
 * `presented` is true while the page is on screen (the sheet is open and this page is the one showing); the demo only
 * plays then. `arrivalSeq` counts how many times the page has been opened, so a demo replays on each opening.
 * `appMode` is accepted for callers that pass it; both modes read the same thing here.
 */
export function MovementDetailBody({ exercise, presented, arrivalSeq = 0, loadCues, planNote, onChooseCues, onUnauthenticated }: {
  exercise: Exercise;
  presented: boolean;
  arrivalSeq?: number;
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
  const matched = figureMovementFor({ exerciseId: exercise.id, name: exercise.name }) !== null;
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

  return (
    <View style={s.body} testID="a-movement-detail">
      <MovementFigure exerciseId={exercise.id} exerciseName={exercise.name} size={large ? 120 : 200} presented={presented}
        offscreen={false} arrivalKey={`${exercise.id}:${arrivalSeq}`} yieldSeq={0} reactionSeq={null} testID="a-movement-figure" />
      {matched ? <Txt role="meta" tone="secondary" style={s.centered}>{MC.demoCaption}</Txt> : null}
      <View style={s.heading}>
        <Txt role="sectionTitle" accessibilityRole="header">{exercise.name}</Txt>
        <MetaLine items={[exercise.loadLabel, planNote ?? null].filter((item): item is string => !!item)} />
      </View>
      {exercise.requiredConstraints.length ? (
        <View style={s.group} testID="a-movement-required">
          <Txt role="bodyStrong">{MC.alwaysShown}</Txt>
          {exercise.requiredConstraints.map((cue) => <Txt key={cue.id} role="body">{cue.text}</Txt>)}
        </View>
      ) : null}
      {loadCues ? (
        <View style={s.group} testID="a-movement-cues">
          <Txt role="bodyStrong">{MC.yourCues}</Txt>
          {cues.status === 'ready'
            ? (cues.lines.length
              ? cues.lines.map((line, i) => <Txt key={`${i}-${line}`} role="body">{`${i + 1}. ${line}`}</Txt>)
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

const s = StyleSheet.create({
  body: { gap: t.space.s16 },
  centered: { textAlign: 'center' },
  heading: { gap: t.space.s4 },
  group: { gap: t.space.s8 },
});
