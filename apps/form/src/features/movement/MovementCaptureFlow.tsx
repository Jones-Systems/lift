// Form Check capture: Post-clip (pick a side-view video, mark the plate, analyse on device) or Live HUD (track the
// set with the camera), both ending in the same programmatic review. The latest saved Body Scan adapts what the
// engine expects. Clips are ephemeral local copies: every exit path (finish, cancel, close, unmount) disposes them.
// Where the hardware can't run the analysis, the built-in sample set shows a full review that can never be saved.
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentProps, type ComponentType } from 'react';
import { AccessibilityInfo, Image, Modal, Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Line } from 'react-native-svg';
import type { MovementAssessmentRecord } from '../../api/movementAssessments';
import type { SavedBodyProportions } from '../../body/scan/proportions';
import { freeRelease } from '../../api/client';
import {
  PLATE_DIAMETER_MM, toLiftSetInput, type ClipPreviewFrame, type LiveFrameSummary, type LiveMovementCameraViewProps,
  type LiveMovementSession, type LiveRepEvent, type LiveSessionFinished, type MovementCapabilities, type PlateAnchorInput,
} from '../../native/movementVision';
import type { ExerciseKind } from '../../pose';
import { useAnnounce } from '../shared/announce';
import { Icon } from '../shared/icons';
import { ScreenTitleFocus, useScreenTitle } from '../shared/screenFocus';
import { L, light, t } from '../shared/tokens';
import {
  ChipChoice, ChipSet, Footnote, Notice, PlainAction, PrimaryAction, Segmented, StepperField, ToggleRow, Txt,
} from '../shared/ui';
import { MC, type PlateChoice } from './copy';
import { EXERCISE_KIND_OPTIONS, exerciseKindLabel } from './exerciseMapping';
import { MovementReviewView } from './MovementReviewView';
import type { FormCheckTarget, MovementPorts } from './ports';
import {
  coreProportions, nativeProportions, reviewFromInput, reviewFromLiveSummary, reviewFromRecord, sampleInput, type MovementReview,
} from './review';

type Mode = 'post_clip' | 'live';
type Anchor = { x: number; y: number };
type Step =
  | { name: 'setup' }
  | { name: 'anchor'; clipId: string; preview: ClipPreviewFrame | null; anchor: Anchor | null }
  | { name: 'analyzing'; clipId: string; progress: number }
  | { name: 'live' }
  | { name: 'review'; review: MovementReview };
type BodyScanState = { status: 'loading' | 'found' | 'none' | 'failed'; proportions: SavedBodyProportions | null };

const MAX_PREVIEW_HEIGHT = t.space.s64 * 6;
const LIVE_HEIGHT = t.space.s64 * 7;
const PLATE_STEP_MM = 5;
const PLATE_MM: Record<Exclude<PlateChoice, 'custom' | 'none'>, number> = { standard: PLATE_DIAMETER_MM.standard, small: 350 };
const PLATE_ITEMS = (['standard', 'small', 'custom', 'none'] as const).map(value => ({ value, label: MC.plateChoices[value] }));
const MODE_ITEMS = (['post_clip', 'live'] as const).map(value => ({ value, label: MC.modes[value] }));

function unavailableText(caps: MovementCapabilities): string {
  return caps.simulator || caps.reason === 'platform_unsupported' ? MC.unavailable.simulator : MC.unavailable.module;
}

/** Latest saved Body Scan, read once per open. Missing or failing scans fall back to reference proportions. */
function useBodyScan(ports: MovementPorts): BodyScanState {
  const [state, setState] = useState<BodyScanState>({ status: ports.bodyScans ? 'loading' : 'none', proportions: null });
  useEffect(() => {
    if (!ports.bodyScans) return;
    let alive = true;
    ports.bodyScans.latestProportions()
      .then(proportions => { if (alive) setState({ status: proportions ? 'found' : 'none', proportions }); })
      .catch(() => { if (alive) setState({ status: 'failed', proportions: null }); });
    return () => { alive = false; };
  }, [ports.bodyScans]);
  return state;
}

function Header({ title, arrival, onClose }: { title: string; arrival?: boolean; onClose: () => void }) {
  const titleRef = useScreenTitle();
  return (
    <View style={s.header}>
      <Txt ref={arrival ? titleRef : undefined} role="sectionTitle" accessibilityRole="header" style={s.flex}>{title}</Txt>
      <Pressable testID="movement-close" accessibilityRole="button" accessibilityLabel={MC.close} onPress={onClose} style={s.close}>
        <Icon name="x" size={L.icon.standard} color={t.color.ink} />
      </Pressable>
    </View>
  );
}

/** The line that says what a step asks for. VoiceOver goes to it when the step arrives. */
function StepText(props: ComponentProps<typeof Txt>) {
  return <Txt ref={useScreenTitle()} {...props} />;
}

function ProgressBar({ value, testID }: { value: number; testID?: string }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <View testID={testID} accessible accessibilityRole="progressbar" accessibilityLabel={MC.analyzing} accessibilityValue={{ min: 0, max: 100, now: pct }} style={s.rail}>
      <View style={[s.fill, { width: `${pct}%` }]} />
    </View>
  );
}

/** Tap-to-anchor preview: a still frame from the picked clip with a reticle where the plate was marked. */
function AnchorPreview({ preview, anchor, onAnchor }: { preview: ClipPreviewFrame; anchor: Anchor | null; onAnchor: (a: Anchor) => void }) {
  const [width, setWidth] = useState<number>(L.frame.contentWidth);
  const aspect = preview.width > 0 && preview.height > 0 ? preview.width / preview.height : 9 / 16;
  let w = width, h = width / aspect;
  if (h > MAX_PREVIEW_HEIGHT) { h = MAX_PREVIEW_HEIGHT; w = h * aspect; }
  const r = t.space.s16;
  return (
    <View style={s.center} onLayout={(e: LayoutChangeEvent) => setWidth(Math.max(1, e.nativeEvent.layout.width))}>
      <Pressable testID="movement-anchor-target" accessibilityRole="button" accessibilityLabel={MC.anchorHelp}
        onPress={e => onAnchor({ x: Math.min(1, Math.max(0, e.nativeEvent.locationX / w)), y: Math.min(1, Math.max(0, e.nativeEvent.locationY / h)) })}
        style={[s.preview, { width: w, height: h }]}>
        <Image source={{ uri: preview.uri }} style={{ width: w, height: h }} resizeMode="cover" accessibilityIgnoresInvertColors />
        {anchor ? (
          <Svg width={w} height={h} style={StyleSheet.absoluteFill} testID="movement-anchor-reticle" pointerEvents="none">
            <Circle cx={anchor.x * w} cy={anchor.y * h} r={r} fill="none" stroke={t.color.onAction} strokeWidth={t.stroke.focus * 2} />
            <Circle cx={anchor.x * w} cy={anchor.y * h} r={r} fill="none" stroke={t.color.action} strokeWidth={t.stroke.focus} />
            <Line x1={anchor.x * w - r - t.space.s8} y1={anchor.y * h} x2={anchor.x * w + r + t.space.s8} y2={anchor.y * h}
              stroke={t.color.action} strokeWidth={t.stroke.focus} />
            <Line x1={anchor.x * w} y1={anchor.y * h - r - t.space.s8} x2={anchor.x * w} y2={anchor.y * h + r + t.space.s8}
              stroke={t.color.action} strokeWidth={t.stroke.focus} />
          </Svg>
        ) : null}
      </Pressable>
    </View>
  );
}

function HudItem({ label, value, testID }: { label: string; value: string; testID?: string }) {
  return (
    <View style={s.hudItem}>
      <Txt role="caption" tone="secondary">{label}</Txt>
      <Txt role="bodyStrong" testID={testID}>{value}</Txt>
    </View>
  );
}

/** Live telemetry banner from the native summaries: reps, depth, tempo, device heat and processing rate. */
function LiveHud({ frame, lastRep, repCount }: { frame: LiveFrameSummary | null; lastRep: LiveRepEvent | null; repCount: number }) {
  const phase = frame ? MC.hud.phases[frame.phase] : MC.liveWaiting;
  const depth = !frame || frame.phase === 'no_pose' ? '—'
    : `${frame.inTargetZone ? MC.hud.inZone : MC.hud.notInZone}${frame.kneeDeg !== null ? ` · ${Math.round(frame.kneeDeg)}°` : ''}`;
  const tempo = lastRep ? `${lastRep.eccentricSec.toFixed(1)} / ${lastRep.concentricSec.toFixed(1)} s` : '—';
  return (
    <View style={s.hud} testID="movement-hud" accessibilityLiveRegion="polite">
      <Txt role="bodyStrong" testID="movement-hud-phase">{phase}</Txt>
      <View style={s.hudRow}>
        <HudItem label={MC.hud.reps} value={String(Math.max(repCount, frame?.repCount ?? 0))} testID="movement-hud-reps" />
        <HudItem label={MC.hud.depth} value={depth} testID="movement-hud-depth" />
        <HudItem label={MC.hud.tempo} value={tempo} testID="movement-hud-tempo" />
        <HudItem label={MC.hud.thermal} value={frame?.thermalState ?? '—'} testID="movement-hud-thermal" />
        <HudItem label={MC.hud.fps} value={frame?.processingFps != null ? String(Math.round(frame.processingFps)) : '—'} testID="movement-hud-fps" />
      </View>
    </View>
  );
}

export type MovementCaptureFlowProps = {
  visible: boolean;
  target: FormCheckTarget;
  ports: MovementPorts;
  onClose: () => void;
  /** A null receipt means the server returned a disputed ID. Refresh without adding a badge. */
  onSaved?: (record: MovementAssessmentRecord | null) => void;
  onDeleted?: (id: string) => void;
  /** The starting check only counts the requested live set. No library, recording or saved review. */
  onLiveCountReview?: (review: MovementReview) => void;
};

/** Full-screen Form Check. Content mounts only while visible, so closing always runs the clip cleanup. */
export function MovementCaptureFlow({ visible, target, ports, onClose, onSaved, onDeleted, onLiveCountReview }: MovementCaptureFlowProps) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {visible ? <FormCheck target={target} ports={ports} onClose={onClose} onSaved={onSaved} onDeleted={onDeleted} onLiveCountReview={onLiveCountReview} /> : null}
    </Modal>
  );
}

export function FormCheck({ target, ports, onClose, onSaved, onDeleted, onLiveCountReview }: Omit<MovementCaptureFlowProps, 'visible'>) {
  const insets = useSafeAreaInsets();
  const { vision } = ports;
  const caps = useMemo(() => vision.getCapabilities(), [vision]);
  const body = useBodyScan(ports);
  const [mode, setMode] = useState<Mode>('post_clip');
  const [exercise, setExercise] = useState<ExerciseKind | null>(target.exerciseKind);
  const [plate, setPlate] = useState<PlateChoice>('standard');
  const [customMm, setCustomMm] = useState<number>(PLATE_DIAMETER_MM.standard);
  const [record, setRecord] = useState(true);
  const [step, setStep] = useState<Step>(onLiveCountReview ? { name: 'live' } : { name: 'setup' });
  const [notice, setNotice] = useState<{ kind: 'info' | 'error' | 'warning'; text: string } | null>(null);
  // Live session state.
  const [liveFrame, setLiveFrame] = useState<LiveFrameSummary | null>(null);
  const [liveReps, setLiveReps] = useState<LiveRepEvent[]>([]);
  const [liveRunning, setLiveRunning] = useState(false);
  const [liveAnchor, setLiveAnchor] = useState<Anchor | null>(null);

  // iPhone moves VoiceOver into the sheet as it opens. After that each step replaces the page, except where a notice already speaks.
  const opened = useRef(step);
  const generation = useRef(0);
  const clip = useRef<string | null>(null);
  const analyzing = useRef<string | null>(null);
  const session = useRef<LiveMovementSession | null>(null);
  const starting = useRef(false);
  const liveAnchorRef = useRef<Anchor | null>(null);

  const plateMm = plate === 'none' ? null : plate === 'custom' ? customMm : PLATE_MM[plate];
  const label = target.exerciseLabel && exercise === target.exerciseKind ? target.exerciseLabel : exercise ? exerciseKindLabel(exercise) : MC.title;
  const proportions = body.proportions;
  // Checking another lift than the one being logged keeps the workout but not the set, which belongs to the logged lift.
  const otherLift = target.exerciseKind !== null && exercise !== target.exerciseKind;
  const link = otherLift ? { workoutSessionId: target.workoutSessionId } : { workoutSessionId: target.workoutSessionId,
    exerciseOccurrenceId: target.exerciseOccurrenceId, setId: target.setId, setRevision: target.setRevision };

  const dispose = useCallback((id: string) => {
    try { vision.disposeClip(id); } catch (error) { if (__DEV__) console.warn('Form Check could not dispose a clip', error); }
  }, [vision]);
  /** Deletes the local clip copy, if any. Safe to call repeatedly. */
  const release = useCallback(() => {
    const id = clip.current;
    clip.current = null;
    if (id) dispose(id);
  }, [dispose]);
  /** Moving on from the setup step leaves behind any video still being picked or copied. */
  const moveOn = () => { release(); return ++generation.current; };
  const cancelAnalysis = useCallback(() => {
    const id = analyzing.current;
    analyzing.current = null;
    if (!id) return;
    try { vision.cancelClipAnalysis(id); } catch (error) { if (__DEV__) console.warn('Form Check could not cancel analysis', error); }
  }, [vision]);

  useEffect(() => () => {
    generation.current += 1;
    cancelAnalysis();
    release();
    const live = session.current;
    session.current = null;
    live?.discard();
  }, [cancelAnalysis, release]);

  const runAnalysis = async (clipId: string, anchor: Anchor | null, captureMode: Mode, frameTimeSec?: number) => {
    if (!exercise) return;
    const gen = generation.current;
    analyzing.current = clipId;
    setStep({ name: 'analyzing', clipId, progress: 0 });
    const plateAnchor: PlateAnchorInput | null = anchor
      ? { x: anchor.x, y: anchor.y, ...(plateMm !== null ? { diameterMm: plateMm, diameterConfirmed: true } : { diameterConfirmed: false }),
        ...(frameTimeSec !== undefined ? { frameTimeSec } : {}) }
      : null;
    try {
      const result = await vision.analyzeClip(clipId, {
        exerciseKind: exercise, sampleFps: 30, plateAnchor, proportions: nativeProportions(proportions), includePoseFrames: true,
      }, progress => { if (gen === generation.current) setStep(st => (st.name === 'analyzing' ? { ...st, progress: progress.progress } : st)); });
      if (gen !== generation.current) return;
      analyzing.current = null;
      const input = toLiftSetInput(result, coreProportions(proportions));
      const review = reviewFromInput(input, { captureMode, exerciseLabel: label, link, bodyScanId: proportions?.scanId ?? null });
      release();
      setNotice(null);
      setStep({ name: 'review', review });
    } catch (error) {
      if (gen !== generation.current) return;
      analyzing.current = null;
      release();
      if (__DEV__) console.warn('Form Check analysis failed', error);
      setNotice({ kind: 'error', text: MC.analysisFailed });
      setStep({ name: 'setup' });
    }
  };

  const pickVideo = async () => {
    if (!exercise) return;
    const gen = generation.current;
    setNotice(null);
    try {
      const picked = await vision.pickVideoFromLibrary();
      if (picked.status !== 'picked') return;
      // The copy can finish after the flow closed or moved on; the video is no longer wanted.
      if (gen !== generation.current) { dispose(picked.clipId); return; }
      release();
      clip.current = picked.clipId;
      let preview: ClipPreviewFrame | null = null;
      try { preview = await vision.extractClipPreviewFrame(picked.clipId, 0); }
      catch (error) { if (__DEV__) console.warn('Form Check preview unavailable', error); }
      if (gen !== generation.current) return;
      setStep({ name: 'anchor', clipId: picked.clipId, preview, anchor: null });
    } catch (error) {
      if (gen !== generation.current) return;
      if (__DEV__) console.warn('Form Check picker failed', error);
      setNotice({ kind: 'error', text: MC.pickFailed });
    }
  };

  const cancel = () => {
    generation.current += 1;
    cancelAnalysis();
    release();
    setNotice({ kind: 'info', text: MC.analysisCancelled });
    setStep({ name: 'setup' });
  };

  const trySample = () => {
    if (!exercise) return;
    moveOn();
    const review = reviewFromInput(sampleInput(exercise, plateMm, coreProportions(proportions)),
      { captureMode: mode, sample: true, exerciseLabel: label });
    setNotice(null);
    setStep({ name: 'review', review });
  };

  const openLive = async () => {
    if (!exercise) return;
    const gen = moveOn();
    setNotice(null);
    if (caps.cameraPermission !== 'granted') {
      try {
        const answer = await vision.requestCameraPermission();
        if (gen !== generation.current) return;
        if (answer !== 'granted') { setNotice({ kind: 'warning', text: MC.livePermission }); return; }
      } catch (error) {
        if (__DEV__) console.warn('Form Check camera permission failed', error);
        if (gen === generation.current) setNotice({ kind: 'warning', text: MC.livePermission });
        return;
      }
    }
    setLiveFrame(null); setLiveReps([]); setLiveAnchor(null); liveAnchorRef.current = null;
    setStep({ name: 'live' });
  };

  const finishLive = (finished: LiveSessionFinished, gen: number) => {
    if (gen !== generation.current) {
      // The flow closed first: the replay is no longer wanted.
      if (finished.recordedClip) dispose(finished.recordedClip.clipId);
      return;
    }
    setLiveRunning(false);
    session.current = null;
    if (onLiveCountReview) {
      if (finished.recordedClip) dispose(finished.recordedClip.clipId);
      onLiveCountReview(reviewFromLiveSummary(finished.summary, { exerciseLabel: label, proportionAdjusted: false }));
      return;
    }
    if (finished.recordedClip && finished.summary.repCount > 0) {
      clip.current = finished.recordedClip.clipId;
      void runAnalysis(finished.recordedClip.clipId, liveAnchorRef.current, 'live');
      return;
    }
    if (finished.recordedClip) { clip.current = finished.recordedClip.clipId; release(); }
    // No replay to analyse: the live count alone is reviewed (and saved) from the tracker's own per-rep measurements.
    setStep({ name: 'review', review: reviewFromLiveSummary(finished.summary, {
      exerciseLabel: label, proportionAdjusted: !!nativeProportions(proportions), link, bodyScanId: proportions?.scanId ?? null,
    }) });
  };

  const startLive = async () => {
    // The camera takes a moment to start; a second tap meanwhile would be refused and read as a failure.
    if (!exercise || session.current || starting.current) return;
    starting.current = true;
    const gen = generation.current;
    setNotice(null); setLiveReps([]); setLiveFrame(null);
    try {
      const live = await vision.startLiveSession({ exerciseKind: exercise, proportions: nativeProportions(proportions), record: !onLiveCountReview && record, summaryHz: 5 }, {
        onFrame: frame => { if (gen === generation.current) setLiveFrame(frame); },
        onRep: rep => { if (gen === generation.current) setLiveReps(reps => [...reps, rep]); },
        onFinished: finished => finishLive(finished, gen),
      });
      if (gen !== generation.current) { live.discard(); return; }
      session.current = live;
      setLiveRunning(true);
    } catch (error) {
      if (__DEV__) console.warn('Form Check live start failed', error);
      if (gen === generation.current) setNotice({ kind: 'error', text: MC.liveFailed });
    } finally { starting.current = false; }
  };

  const stopLive = async () => {
    const live = session.current;
    if (!live) return;
    try { await live.stop(); }
    catch (error) {
      if (session.current !== live) return;
      live.discard();
      if (__DEV__) console.warn('Form Check live stop failed', error);
      session.current = null; setLiveRunning(false);
      setNotice({ kind: 'error', text: MC.liveFailed });
      setStep({ name: 'setup' });
    }
  };

  const retake = () => {
    generation.current += 1;
    cancelAnalysis();
    release();
    setNotice(null);
    setStep({ name: 'setup' });
  };

  // Said aloud because these arrive while the person is filming or waiting, not looking at the screen.
  useAnnounce(step.name === 'analyzing' ? MC.analyzing
    : step.name === 'live' && liveReps.length ? MC.rep(liveReps.length)
      : step.name !== 'review' ? null : step.review.status === 'abstained' ? step.review.summary : MC.reviewReady);
  const plateMarked = () => AccessibilityInfo.announceForAccessibility(MC.anchorSet);

  const CameraView = ports.cameraView as ComponentType<LiveMovementCameraViewProps> | null;
  const liveAvailable = caps.available && caps.liveTracking && !!CameraView;
  const clipAvailable = caps.available && caps.clipAnalysis && caps.videoPicker;
  const exerciseSupported = !exercise || !caps.available || caps.exerciseKinds.length === 0 || caps.exerciseKinds.includes(exercise);

  let content;
  if (step.name === 'review') {
    content = (
      <MovementReviewView review={step.review} store={ports.assessments} onRetake={retake}
        onSaved={onSaved} onConflict={() => onSaved?.(null)} onDeleted={onDeleted} />
    );
  } else if (step.name === 'analyzing') {
    content = (
      <View style={s.block} testID="movement-analyzing">
        <Txt role="bodyStrong">{MC.analyzing}</Txt>
        <ProgressBar value={step.progress} testID="movement-progress" />
        <Txt role="meta" tone="secondary" testID="movement-progress-text">{`${Math.round(step.progress * 100)}%`}</Txt>
        <PlainAction label={MC.cancel} captureId="movement-cancel" chevron={null} tone="ink" onPress={cancel} />
      </View>
    );
  } else if (step.name === 'anchor') {
    content = (
      <View style={s.block} testID="movement-anchor">
        <StepText role="bodyStrong">{MC.anchorTitle}</StepText>
        <Txt role="body" tone="secondary">{MC.anchorHelp}</Txt>
        {step.preview ? (
          <AnchorPreview preview={step.preview} anchor={step.anchor} onAnchor={anchor => { setStep({ ...step, anchor }); plateMarked(); }} />
        ) : null}
        <Txt role="meta" tone="secondary" testID="movement-anchor-status">{step.anchor ? MC.anchorSet : MC.anchorMissing}</Txt>
        <PlateChoiceField plate={plate} customMm={customMm} onPlate={setPlate} onCustom={setCustomMm} />
        <PrimaryAction label={MC.analyze} captureId="movement-analyze"
          onPress={() => void runAnalysis(step.clipId, step.anchor, 'post_clip', step.preview?.timeSec)} />
        <PlainAction label={MC.cancel} chevron={null} tone="ink" onPress={retake} />
      </View>
    );
  } else if (step.name === 'live' && CameraView) {
    content = (
      <View style={s.block} testID="movement-live">
        <View style={[s.camera, { height: LIVE_HEIGHT }]}>
          <CameraView testID="movement-camera" style={StyleSheet.absoluteFill} anchorOnTap={!onLiveCountReview} showSkeleton showGuides showBarPath={!onLiveCountReview}
            plateDiameterMm={onLiveCountReview ? undefined : plateMm ?? undefined} plateDiameterConfirmed={!onLiveCountReview && plateMm !== null}
            onPlateAnchored={event => {
              const anchor = { x: event.nativeEvent.x, y: event.nativeEvent.y };
              liveAnchorRef.current = anchor; setLiveAnchor(anchor); plateMarked();
            }} />
        </View>
        {onLiveCountReview ? <HudItem label={MC.hud.reps} value={String(Math.max(liveReps.length, liveFrame?.repCount ?? 0))} testID="movement-hud-reps" /> : <>
          <LiveHud frame={liveFrame} lastRep={liveReps.at(-1) ?? null} repCount={liveReps.length} />
          <StepText role="meta" tone="secondary" testID="movement-live-anchor">{liveAnchor ? MC.anchorSet : MC.liveAnchor}</StepText>
        </>}
        {liveRunning ? (
          <PrimaryAction label={MC.liveStop} captureId="movement-live-stop" onPress={() => void stopLive()} />
        ) : (
          <>
            {!onLiveCountReview && <>
              <PlateChoiceField plate={plate} customMm={customMm} onPlate={setPlate} onCustom={setCustomMm} />
              <ToggleRow label={MC.liveRecord} detail={MC.liveRecordHelp} value={record} onValueChange={setRecord} testID="movement-live-record" />
            </>}
            <PrimaryAction label={MC.liveStart} captureId="movement-live-start" onPress={() => void startLive()} />
            <PlainAction label={MC.cancel} chevron={null} tone="ink" onPress={onLiveCountReview ? onClose : retake} />
          </>
        )}
      </View>
    );
  } else if (onLiveCountReview) {
    content = <Notice kind="info" text={MC.unavailable.live} captureId="movement-live-unavailable" />;
  } else {
    content = (
      <View style={s.block} testID="movement-setup">
        <Segmented label="How to film" items={MODE_ITEMS} selected={mode} onSelect={setMode} testID="movement-mode" />
        <Txt role="body" tone="secondary">{MC.modeHelp[mode]}</Txt>
        <View style={s.block}>
          <Txt role="bodyStrong">{MC.exercise}</Txt>
          <Txt role="meta" tone="secondary">{exercise ? MC.exerciseHelp : MC.exercisePick}</Txt>
          <ChipSet>
            {EXERCISE_KIND_OPTIONS.map(option => (
              <ChipChoice key={option.value} label={option.label} selected={exercise === option.value}
                testID={`movement-exercise-${option.value}`} onPress={() => setExercise(option.value)} />
            ))}
          </ChipSet>
        </View>
        <PlateChoiceField plate={plate} customMm={customMm} onPlate={setPlate} onCustom={setCustomMm} />
        {!freeRelease ? <Txt role="meta" tone="secondary" testID="movement-bodyscan-status">
          {body.status === 'loading' ? MC.bodyScan.loading : body.status === 'found' ? MC.bodyScan.found
            : body.status === 'failed' ? MC.bodyScan.failed : MC.bodyScan.none}
        </Txt> : null}
        {!caps.available ? (
          <View style={s.block} testID="movement-unavailable">
            <Notice kind="info" text={`${MC.unavailableTitle}. ${unavailableText(caps)}`} captureId="movement-unavailable-notice" />
            <PrimaryAction label={MC.sampleSet} captureId="movement-sample" disabled={!exercise} onPress={trySample} />
          </View>
        ) : mode === 'post_clip' ? (
          <View style={s.block}>
            {clipAvailable ? (
              <PrimaryAction label={MC.chooseVideo} captureId="movement-choose-video" disabled={!exercise || !exerciseSupported}
                onPress={() => void pickVideo()} />
            ) : <Notice kind="info" text={unavailableText(caps)} captureId="movement-clip-unavailable" />}
            <PlainAction label={MC.sampleSet} captureId="movement-sample" chevron={null} disabled={!exercise} onPress={trySample} />
          </View>
        ) : (
          <View style={s.block}>
            {liveAvailable ? (
              <PrimaryAction label={MC.liveStart} captureId="movement-open-live" disabled={!exercise || !exerciseSupported}
                onPress={() => void openLive()} />
            ) : (
              <Notice kind="info" text={caps.liveUnavailableReason && caps.simulator ? MC.unavailable.simulator : MC.unavailable.live}
                captureId="movement-live-unavailable" />
            )}
            <PlainAction label={MC.sampleSet} captureId="movement-sample" chevron={null} disabled={!exercise} onPress={trySample} />
          </View>
        )}
      </View>
    );
  }

  return (
    <ScreenTitleFocus page={step.name} enabled={step !== opened.current && !notice}>
      <View style={[s.root, { paddingTop: t.space.s16 }]} testID="movement-flow">
        <Header title={step.name === 'review' ? step.review.exerciseLabel : label === MC.title ? MC.title : `${MC.title} · ${label}`}
          arrival={step.name === 'setup'} onClose={onClose} />
        <ScrollView testID="movement-scroll" contentContainerStyle={[s.page, { paddingBottom: insets.bottom + t.space.s32 }]}
          keyboardShouldPersistTaps="handled">
          {notice ? <Notice kind={notice.kind} text={notice.text} captureId="movement-notice" announce style={s.notice} /> : null}
          {content}
          <Footnote text={MC.privacy} />
        </ScrollView>
      </View>
    </ScreenTitleFocus>
  );
}

function PlateChoiceField({ plate, customMm, onPlate, onCustom }: {
  plate: PlateChoice; customMm: number; onPlate: (p: PlateChoice) => void; onCustom: (mm: number) => void;
}) {
  return (
    <View style={s.block}>
      <Txt role="bodyStrong">{MC.plate}</Txt>
      <Segmented label={MC.plate} items={PLATE_ITEMS} selected={plate} onSelect={onPlate} testID="movement-plate" wrap />
      {plate === 'custom' ? (
        <StepperField label={MC.customPlate} value={String(customMm)} testID="movement-plate-custom"
          onStep={d => onCustom(Math.min(PLATE_DIAMETER_MM.max, Math.max(PLATE_DIAMETER_MM.min, customMm + d * PLATE_STEP_MM)))} />
      ) : null}
      <Txt role="meta" tone="secondary">{MC.plateHelp}</Txt>
    </View>
  );
}

/** A saved assessment opened from Progress or a Workout badge, with Delete. */
export function SavedAssessmentModal({ record, ports, onClose, onDeleted }: {
  record: MovementAssessmentRecord | null; ports: Pick<MovementPorts, 'assessments'>; onClose: () => void; onDeleted?: (id: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const review = useMemo(() => (record ? reviewFromRecord(record) : null), [record]);
  return (
    <Modal visible={!!record} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {review ? (
        <View style={[s.root, { paddingTop: t.space.s16 }]} testID="movement-saved-review">
          <Header title={MC.title} onClose={onClose} />
          <ScrollView contentContainerStyle={[s.page, { paddingBottom: insets.bottom + t.space.s32 }]}>
            <MovementReviewView review={review} store={ports.assessments} onDeleted={id => { onDeleted?.(id); onClose(); }} />
            <Footnote text={MC.privacy} />
          </ScrollView>
        </View>
      ) : null}
    </Modal>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: t.color.canvas },
  header: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8, paddingHorizontal: L.frame.gutter, minHeight: L.frame.navHeight },
  close: { width: L.frame.minimumTarget, height: L.frame.minimumTarget, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0 },
  page: { paddingHorizontal: L.frame.gutter, paddingTop: t.space.s16, gap: t.space.s24 },
  block: { gap: t.space.s12 },
  notice: { marginBottom: t.space.s0 },
  center: { alignItems: 'center' },
  preview: { borderRadius: t.radius.small, overflow: 'hidden', backgroundColor: light.color.surfaceSunken },
  rail: { height: t.space.s8, borderRadius: t.radius.capsule, backgroundColor: t.color.line, overflow: 'hidden' },
  fill: { height: t.space.s8, backgroundColor: t.color.action },
  camera: { borderRadius: t.radius.small, overflow: 'hidden', backgroundColor: t.color.ink },
  hud: { gap: t.space.s8, padding: t.space.s16, borderRadius: t.radius.notice, backgroundColor: light.color.surfaceTint },
  hudRow: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s16 },
  hudItem: { gap: t.space.s2, minWidth: L.frame.minimumTarget },
});
