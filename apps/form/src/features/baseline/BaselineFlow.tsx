// The starting check: four short parts a person can do at home, skip or stop at any point. It works without a camera and
// without sound. Notes stay on this phone. Nothing is scored, compared or sent, and the first plan only changes if they choose it.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import type { Profile } from '../../api/domain';
import { MovementCaptureFlow } from '../movement/MovementCaptureFlow';
import { MC } from '../movement/copy';
import { movementPortsFor, type MovementPorts } from '../movement/ports';
import type { MovementReview } from '../movement/review';
import { AREAS, areasPhrase, needsPause, pauseText, type InjuryAnswer } from '../onboarding/model';
import { useAnnounce } from '../shared/announce';
import { Settled } from '../shared/Settled';
import { t } from '../shared/tokens';
import {
  AccountRow, ChipChoice, ChipSet, ChoiceRow, Choices, Eyebrow, Fields, Gutter, Nav, Notice, OutlineAction, Panel, PlainAction, RowGroup,
  Screen, Section, Segmented, Spinner, StepFooter, StepperField, Subtitle, Title, ToggleRow, Txt,
} from '../shared/ui';
import {
  EFFORTS, NOTES, PAINS, SENSATIONS, STOPS, WARNING_CHOICES, amountFor, amountText, answerLine, emptyBaseline, emptyResult, endsCheck, extrasOffered, hasResults,
  injuryWithPain, isAdult, mayRepeat, mustStop, nextStep, pick, planInput, resultLine, resultOf, trainingAnswer, warningMessage, withEasierStart, withStep, withWarning,
  type Baseline, type StepResult,
} from './model';
import { LINES, STARTING_CHECK, firstWay, placesFor, setupLines, stepOf, type GuideLine, type Protocol, type StepId, type Way } from './protocol';
import { createBaselineStore, type BaselineStore, type CheckStatus } from './store';
import { monotonicNow, useHoldTimer } from './timer';
import { GuideReader, deviceVoice, type GuideVoice, type ReaderState } from './voice';

type Page =
  | { name: 'loading' | 'start' | 'unwell' | 'stopped' | 'review' }
  | { name: 'setup' | 'do'; step: StepId }
  | { name: 'after'; step: StepId; result: StepResult; camera?: true; /** Opened from the notes, so saving goes back there. */ edit?: boolean };
/** What the person decided. `injury` is set when the injury question has to come next. */
export type BaselineChoice = { injury: InjuryAnswer | null; background: 'regular' | 'returning' | null };

const GET_CHECKED = 'Pain that is new, worse or hard to place should be checked by a clinician before you train it.';
const QUIET: ReaderState = { status: 'idle', at: 0, failed: false };
const deviceStore = createBaselineStore();
const ADULTS_ONLY = 'The starting check needs an age of 18 or over, and your answers don’t give one.';
const ENDED = 'This check has ended for today. Leave it for another day.';
const flip = <T,>(list: readonly T[] | null, item: T): T[] | null => {
  const next = list?.includes(item) ? list.filter((other) => other !== item) : [...(list ?? []), item];
  return next.length ? next : null;
};

export function BaselineFlow({ accountId, isCurrent, age, injury, background, place, backLabel, onBack, onDone, sessionHold, onPending, camera: given, notice = null, busy = false,
  store = deviceStore, findVoice = deviceVoice, protocol = STARTING_CHECK, now = monotonicNow }: {
  accountId: string;
  /** False once another account or session owns the app. Nothing is saved after that. */
  isCurrent: () => boolean;
  /** The person's own answer. Without a stated age of 18 or over, nothing here asks them to exercise. */
  age: number | null | undefined;
  injury: InjuryAnswer;
  background: Profile['trainingBackground'] | undefined;
  /** Only setup can change the first plan. */
  place: 'setup' | 'settings';
  backLabel: string;
  onBack: () => void;
  /** Finished or skipped. */
  onDone: (choice: BaselineChoice) => void;
  /** Setup keeps just the hold across Back, even if a failed write is followed by a missing marker. */
  sessionHold?: CheckStatus;
  onPending?: (status: CheckStatus) => void;
  /** Tests and the gallery pass their own. Null: no camera at all. */
  camera?: MovementPorts | null;
  notice?: ReactNode;
  busy?: boolean;
  store?: BaselineStore;
  findVoice?: () => Promise<GuideVoice | null>;
  protocol?: Protocol;
  now?: () => number;
}) {
  const [page, setPage] = useState<Page>({ name: 'loading' });
  const [baseline, setBaseline] = useState<Baseline>(() => emptyBaseline(protocol));
  const [saveFailed, setSaveFailed] = useState(false);
  const [readFailed, setReadFailed] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [ways, setWays] = useState<Partial<Record<StepId, Way>>>({});
  const [getReady, setGetReady] = useState<number>(protocol.getReady[1] ?? 10);
  const [count, setCount] = useState(0);
  const [asking, setAsking] = useState(false);
  const [requestingCamera, setRequestingCamera] = useState(false);
  const permissionRequest = useRef<{ dismissed: boolean } | null>(null);
  const [filming, setFilming] = useState(false);
  const liveAttempt = useRef<'closed' | 'open' | 'stopping'>('closed');
  const alive = useRef(true);
  const current = () => alive.current && isCurrent();
  const open = page.name === 'do' ? stepOf(protocol, page.step) : null;
  // With no stopping point the timer still ends at the longest time that can be saved.
  const timer = useHoldTimer(open ? open.stopsAt ?? open.most : null, now);
  useAnnounce(open?.kind === 'reps' && count ? amountText('reps', count) : null);

  /* ---------------- voice ---------------- */

  const [voice, setVoice] = useState<GuideVoice | null>(null);
  const [aloud, setAloud] = useState(true);
  const [reading, setReading] = useState<ReaderState>(QUIET);
  const reader = useMemo(() => (voice ? new GuideReader(voice, (state) => { if (alive.current) setReading(state); }) : null), [voice]);
  const say = useCallback((lines: readonly GuideLine[]) => { if (aloud) reader?.say(lines); }, [aloud, reader]);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { void findVoice().then((found) => { if (alive.current) setVoice(found); }, () => undefined); }, [findVoice]);
  useEffect(() => {
    const app = AppState.addEventListener('change', (state) => { if (state === 'background') reader?.pause(); });
    return () => { app.remove(); reader?.stop(); };
  }, [reader]);

  /* ---------------- saved notes ---------------- */

  // Only the visit that began a check can finish it without an injury answer. After a restart even
  // apparently harmless notes may predate a failed warning write.
  const [prior, setPrior] = useState<CheckStatus>({ pending: false, ended: false });
  const active = useRef(false);
  const changing = useRef(false);
  const [failure, setFailure] = useState<{ text: string; retry: () => void } | null>(null);
  const openNotes = () => {
    if (changing.current) return;
    setFailure(null);
    setPage({ name: 'loading' });
    store.load(accountId).then((check) => {
      if (!current()) return;
      active.current = false;
      setPrior({ pending: !!check?.pending || !!sessionHold?.pending, ended: !!check?.ended || !!sessionHold?.ended,
        followUp: !!check?.followUp || !!sessionHold?.followUp });
      setReadFailed(false);
      setBaseline(check?.notes ?? emptyBaseline(protocol));
      setPage({ name: hasResults(check?.notes ?? null) ? 'review' : 'start' });
    }, () => { if (current()) { setReadFailed(true); setPage({ name: 'start' }); } });
  };
  useEffect(openNotes, [accountId, store]);
  const keep = (next: Baseline) => {
    if (!current() || changing.current) return;
    setFailure(null);
    setBaseline(next);
    store.save(accountId, next).then(() => { if (current()) setSaveFailed(false); }, () => { if (current()) setSaveFailed(true); });
  };
  const transition = (work: () => Promise<void>, next: () => void, text: string) => {
    if (!current() || changing.current || busy) return;
    changing.current = true;
    setFailure(null); setMessage(null);
    void work().then(() => {
      changing.current = false;
      if (current()) next();
    }, () => {
      changing.current = false;
      if (!current()) return;
      setFailure({ text, retry: () => transition(work, next, text) });
    });
  };
  const enter = (next: () => void) => {
    // Check again on every entry. A failed cleanup may already have removed the earlier marker.
    transition(() => store.begin(accountId), () => {
      active.current = true;
      next();
    }, 'We couldn’t save the start of this check. You can try again or leave the check.');
  };
  const erase = () => {
    const status = { pending: readFailed || askInjury, ended: readFailed || ended || mustStop(baseline),
      ...(followUp && { followUp: true }) };
    transition(() => store.deleteNotes(accountId, status), () => {
      active.current = false;
      setPrior(status);
      // Erasing local notes alone is not consent to change a saved training answer.
      setBaseline(emptyBaseline(protocol));
      setReadFailed(false);
      setSaveFailed(false); setMessage(null); setPage({ name: 'start' });
    }, 'These notes could not be deleted. Try again.');
  };

  /* ---------------- moving between pages ---------------- */

  const dismissCameraPrompt = () => {
    if (permissionRequest.current) permissionRequest.current.dismissed = true;
    setAsking(false);
  };
  /** Ends speech, the timer and the camera together. Nothing starts again until the person asks. */
  const quiet = () => { reader?.stop(); liveAttempt.current = 'closed'; setFilming(false); dismissCameraPrompt(); };
  const show = (next: Page) => { quiet(); setMessage(null); setPage(next); };
  const home = () => show({ name: hasResults(baseline) ? 'review' : 'start' });
  const setup = (id: StepId) => { if (barred || ended) { home(); return; } timer.reset(); setCount(0); show({ name: 'setup', step: id }); say(setupLines(stepOf(protocol, id), wayFor(id))); };
  const wayFor = (id: StepId): Way => ways[id] ?? resultOf(baseline, id)?.way ?? firstWay(stepOf(protocol, id), injury.areas);
  const onward = (next: Baseline) => {
    const step = mustStop(next) ? null : nextStep(next, protocol);
    if (step) setup(step.id); else show({ name: 'review' });
  };
  /** Skipping a second go keeps the notes from the first one. */
  const skipPart = (id: StepId) => {
    if (resultOf(baseline, id)) { show({ name: 'review' }); return; }
    const next = withStep(baseline, id, 'skipped');
    keep(next); onward(next);
  };
  const after = (id: StepId, change: Partial<StepResult>) => show({ name: 'after', step: id, result: { ...emptyResult(wayFor(id)), ...change } });
  const unwell = () => { timer.reset(); show({ name: 'unwell' }); };
  /** Feeling unwell halfway keeps what was done so far. Earlier notes for the same part win over half of another go. */
  const keepSoFar = (id: StepId, value: number, source: 'timer' | 'counted') => {
    const amount = amountFor(stepOf(protocol, id), value);
    if (amount !== null && !resultOf(baseline, id)) keep(withStep(baseline, id, { ...emptyResult(wayFor(id)), amount, source }));
  };

  const { phase } = timer.timer;
  const doing = page.name === 'do' ? page.step : null;
  useEffect(() => { if (phase === 'holding') say([LINES.start]); }, [phase]);
  useEffect(() => {
    // A countdown cut short held nothing, so it goes back to the start of the part.
    if (doing && timer.timer.phase === 'idle' && timer.timer.note) { show({ name: 'setup', step: doing }); return; }
    if (timer.timer.phase !== 'done' || !doing) return;
    const { seconds, ended } = timer.timer;
    after(doing, { amount: seconds || null, source: seconds ? 'timer' : null, interrupted: ended === 'interrupted',
      stop: ended === 'limit' ? 'limit' : ended === 'interrupted' ? 'interrupted' : null });
    if (ended === 'limit') say([LINES.enough]);
  }, [timer.timer, doing]);

  /* ---------------- camera (optional, side-on squats only) ---------------- */

  // No saved-check store is passed on, so nothing the camera sees can be saved or sent from here.
  const camera = useMemo<MovementPorts | null>(() => {
    const ports = given === undefined ? movementPortsFor(null, accountId) : given;
    return ports && { ...ports, assessments: null, bodyScans: null };
  }, [given, accountId]);
  const caps = useMemo(() => { try { return camera?.vision.getCapabilities() ?? null; } catch { return null; } }, [camera]);
  const cameraWorks = !!caps?.available && !!camera?.cameraView && caps.liveTracking && caps.exerciseKinds.includes('squat');
  const allowCamera = async () => {
    if (!camera || !asking || permissionRequest.current || liveAttempt.current !== 'closed' || !current()) return;
    const request = { dismissed: false };
    permissionRequest.current = request;
    setRequestingCamera(true);
    let granted = false;
    try { granted = (await camera.vision.requestCameraPermission()) === 'granted'; }
    catch { /* Keep manual counting available after a failed permission request. */ }
    // A dismissed prompt still holds the native request until it settles.
    permissionRequest.current = null;
    if (!current()) return;
    setRequestingCamera(false);
    if (request.dismissed || liveAttempt.current !== 'closed') return;
    setAsking(false);
    if (granted) { reader?.stop(); liveAttempt.current = 'open'; setFilming(true); }
    else setMessage('The camera isn’t allowed, so count this set yourself. Everything else works the same.');
  };
  const reviewed = (id: StepId, review?: MovementReview | null) => {
    if (liveAttempt.current === 'closed' || review?.sample) return;
    liveAttempt.current = 'closed';
    setFilming(false);
    if (!current() || barred || ended) return;
    // The native live count is internal. The starting check asks the person for a count after the attempt.
    show({ name: 'after', step: id, result: emptyResult(wayFor(id)), camera: true });
    // Closing after Stop can reach this page before there is a result to check.
    if (review !== undefined && (!review || review.exercise !== 'squat' || review.captureMode !== 'live' || review.source !== 'live_summary')) {
      setMessage('I couldn’t use that set. You can enter your reps yourself.');
    }
  };
  const closeFilm = (id: StepId) => {
    if (liveAttempt.current === 'stopping') { reviewed(id); return; }
    liveAttempt.current = 'closed';
    setFilming(false);
  };

  const input = planInput(baseline, background, injury);
  const askInjury = prior.pending || input.askInjury;
  const followUp = prior.followUp || input.askInjury;
  const ended = prior.ended;
  /** The person was told to get an injury checked first, so this never asks them to exercise. */
  const held = needsPause(injury);
  const adult = isAdult(age);
  /** Notes can still be read, changed and deleted. */
  const barred = held || !adult;
  const offerEasier = !barred && !askInjury && input.easierStart;
  useEffect(() => { if (barred && (page.name === 'setup' || page.name === 'do')) { timer.reset(); home(); } }, [barred]);
  const exit = (next: () => void, abandon = false) => {
    if (busy || !current() || changing.current) return;
    quiet();
    if (askInjury) onPending?.({ pending: true, ended: ended || mustStop(baseline), followUp });
    // Back can always abandon a failed save. The plan gate also checks the hold from this visit.
    if (!active.current || askInjury || (failure && abandon)) { next(); return; }
    transition(() => store.finish(accountId, ended), () => {
      active.current = false;
      next();
    }, 'We couldn’t save the end of this check. Try again or go back. We may ask about injuries again.');
  };
  const goBack = () => exit(onBack, true);
  const leave = () => exit(() => {
    if (place !== 'setup') { onDone({ injury: null, background: null }); return; }
    if (askInjury) {
      // An interrupted check by itself says nothing about pain. Ask for a fresh answer without suggesting a concern.
      const answer = followUp || held ? injuryWithPain(injury, input)
        : { ...injury, skipped: false, worsening: null };
      onDone({ injury: answer, background: null });
      return;
    }
    onDone({ injury: null, background: barred ? null : trainingAnswer(baseline, background, input) });
  });

  /* ---------------- pages ---------------- */

  const core = protocol.steps.filter((step) => !step.extra);
  const extras = protocol.steps.filter((step) => step.extra);
  const back = (label: string, onPress: () => void, trailing?: ReactNode) => <Nav back={label} onBack={onPress} trailing={trailing} />;
  const skip = (label: string, onPress: () => void) => <PlainAction label={label} captureId="a-skip" chevron={null} placement="trailing" onPress={onPress} />;
  const notWell = <PlainAction label="I don’t feel well" captureId="a-unwell" onPress={unwell} />;
  const info = (
    <>
      {notice}
      {message ? <Notice kind="info" text={message} captureId="a-baseline-notice" announce /> : null}
      {failure ? <Notice kind="error" text={failure.text} captureId="a-baseline-notice" announce
        action={{ label: 'Try again', onPress: failure.retry }} /> : null}
      {saveFailed ? <Notice kind="error" text="These notes aren’t saved on this phone yet." captureId="a-baseline-unsaved" announce
        action={{ label: 'Try again', onPress: () => keep(baseline) }} /> : null}
    </>
  );
  const captions = (lines: readonly GuideLine[]) => (
    <Panel testID="a-captions" style={s.lines}>
      {lines.map((line, i) => (
        <Txt key={line.id} role={reading.status !== 'idle' && reading.at === i ? 'bodyStrong' : 'body'}>{line.text}</Txt>
      ))}
      {reader ? (
        <View style={s.controls}>
          <PlainAction label="Say it again" captureId="a-voice-repeat" chevron={null} onPress={() => reader.say(lines)} />
          {reading.status === 'speaking' ? <PlainAction label="Pause" captureId="a-voice-pause" chevron={null} onPress={() => reader.pause()} /> : null}
          {reading.status === 'paused' ? <PlainAction label="Keep going" captureId="a-voice-resume" chevron={null} onPress={() => reader.resume()} /> : null}
        </View>
      ) : null}
      {reading.failed ? <Txt role="meta" tone="secondary">The voice stopped. The steps are all here to read.</Txt> : null}
    </Panel>
  );

  let body: ReactNode;
  let footer: ReactNode;
  switch (page.name) {
    case 'loading':
      body = <><Nav back={backLabel} onBack={onBack} /><Section><Spinner label="Opening your notes" /></Section></>;
      break;

    case 'start':
      if (readFailed) {
        body = <>
          {back(backLabel, onBack)}
          <Section>
            {info}
            <Notice kind="error" captureId="a-baseline-unreadable" text="We couldn’t read your starting notes. Try again or delete the unreadable notes from this phone." />
            <PlainAction label="Delete these notes" captureId="a-delete-notes" chevron={null} onPress={erase} />
          </Section>
        </>;
        footer = <StepFooter label="Try again" onPress={openNotes} />;
        break;
      }
      body = (
        <>
          {back(backLabel, goBack, place === 'setup' ? skip('Skip', leave) : undefined)}
          <Gutter>
            <Title text={adult ? 'Want to do a short starting check?' : 'The starting check is for adults'} />
            {adult ? <Subtitle text="At home and at your own pace. You don’t need a camera." /> : null}
          </Gutter>
          <Section>
            {info}
            {held ? <Notice kind="warning" captureId="a-held" text={pauseText(injury.areas)} />
              : !adult ? <Notice kind="info" captureId="a-adults-only" text={ADULTS_ONLY} />
              : ended ? <Notice kind="warning" captureId="a-ended" text={ENDED} /> : null}
            {prior.pending && place === 'setup' ? <Notice kind="info" captureId="a-pain-next" text="Before your plan, we’ll ask what to work around." /> : null}
            {adult ? (
              <>
                <Txt role="body">Four short parts: sit and stand, push-ups, and a side plank on each side. Each one has easier ways, including sitting down.</Txt>
                <Txt role="body">Stop early on every part. This isn’t a test of your limit, and you can skip anything.</Txt>
                <Txt role="body">Leave it for another day if you feel unwell, or if a clinician has asked you not to exercise.</Txt>
                {voice ? <ToggleRow label="Say the steps out loud" detail="With this device’s own voice" value={aloud} testID="a-voice"
                  onValueChange={(on) => { if (!on) reader?.stop(); setAloud(on); }} />
                  : <Txt role="meta" tone="secondary">Every step is written on screen. There’s no voice for it on this device yet.</Txt>}
                <Txt role="meta" tone="secondary">Your notes stay on this phone.</Txt>
              </>
            ) : null}
          </Section>
        </>
      );
      footer = barred || ended ? <StepFooter label={place === 'setup' ? 'Continue' : 'Done'} onPress={leave} /> : <StepFooter label="Start the check" onPress={() => enter(() => onward(baseline))} />;
      break;

    case 'setup': {
      const step = stepOf(protocol, page.step);
      const way = wayFor(step.id);
      const lines = setupLines(step, way);
      const interrupted = timer.timer.phase === 'idle' && timer.timer.note === 'interrupted';
      body = (
        <>
          {back(hasResults(baseline) ? 'Your notes' : 'Back', () => show({ name: hasResults(baseline) ? 'review' : 'start' }), skip('Skip this part', () => skipPart(step.id)))}
          <Gutter><Eyebrow text={step.extra ? 'Extra' : `Part ${core.indexOf(step) + 1} of ${core.length}`} /><Title text={step.title} /></Gutter>
          <Section>
            {info}
            {interrupted ? <Notice kind="info" text="The countdown stopped because you left the app. Start again when you’re ready." captureId="a-countdown-stopped" announce /> : null}
            {captions(lines)}
            <Choices label="How you’ll do it">
              {step.ways.map((option) => (
                <ChoiceRow key={option.way} title={option.title} detail={option.detail} selected={way === option.way} testID={`a-way-${option.way}`}
                  onPress={() => { setWays({ ...ways, [step.id]: option.way }); say(setupLines(step, option.way).slice(0, 1)); }} />
              ))}
            </Choices>
            {step.kind === 'hold' ? (
              <View style={s.group}>
                <Txt role="bodyStrong">Seconds to get ready</Txt>
                <Segmented testID="a-ready" label="Seconds to get ready" fill selected={String(getReady)} onSelect={(value) => setGetReady(Number(value))}
                  items={protocol.getReady.map((seconds) => ({ value: String(seconds), label: String(seconds) }))} />
              </View>
            ) : null}
            {step.camera && cameraWorks ? (asking ? (
              <Panel testID="a-camera-ask" style={s.lines}>
                <Txt role="bodyStrong">Use the camera for this set?</Txt>
                <Txt role="body">Film from the side. You’ll enter your reps after you stop. Form doesn’t save or send a video.</Txt>
                <OutlineAction label="Use the camera" testID="a-camera-allow" disabled={requestingCamera} onPress={() => void allowCamera()} />
                <PlainAction label="Count myself" captureId="a-camera-decline" chevron={null} onPress={dismissCameraPrompt} />
              </Panel>
            ) : <PlainAction label="Use the camera instead" captureId="a-camera" onPress={() => { setMessage(null); setAsking(true); }} />) : null}
            {notWell}
          </Section>
        </>
      );
      footer = <StepFooter label={step.kind === 'hold' ? 'Start the timer' : 'Start counting'} testID="a-begin" onPress={() => {
        show({ name: 'do', step: step.id });
        if (step.kind === 'hold') { timer.start(getReady); say([LINES.getReady]); } else setCount(0);
      }} />;
      break;
    }

    case 'do': {
      const step = stepOf(protocol, page.step);
      const full = step.stopsAt !== null && count >= step.stopsAt;
      if (step.kind === 'hold') {
        const ready = phase === 'ready';
        body = (
          <>
            <Nav />
            <Gutter><Eyebrow text={step.title} /><Title text={ready ? 'Get into position' : 'Hold'} /></Gutter>
            <Section>
              <Txt role="stat" testID="a-seconds" accessibilityRole="timer" accessibilityLabel={`${timer.seconds} seconds`}>{String(timer.seconds)}</Txt>
              <Txt role="body">{ready ? 'seconds until the timer starts' : 'seconds'}</Txt>
              {ready ? null : <Txt role="body">{step.cue}</Txt>}
            </Section>
          </>
        );
        footer = <StepFooter label="Stop" testID="a-stop" secondary="I don’t feel well" onSecondary={() => {
          const at = timer.stop();
          keepSoFar(step.id, at.phase === 'done' ? at.seconds : 0, 'timer'); unwell();
        }} onPress={() => {
          reader?.stop();
          // Stopping before the hold began leaves nothing to write down.
          if (timer.stop().phase === 'idle') show({ name: 'setup', step: step.id });
        }} />;
      } else {
        body = (
          <>
            <Nav />
            <Gutter><Eyebrow text={step.title} /><Title text="Count each one" /></Gutter>
            <Section>
              <Txt role="stat" testID="a-count" accessibilityLabel={amountText('reps', count)} accessibilityLiveRegion="polite">{String(count)}</Txt>
              {full ? <Notice kind="info" text={LINES.enough.text} captureId="a-reps-enough" announce /> : <Txt role="body">{step.cue}</Txt>}
              <OutlineAction label="Add one" testID="a-add-one" disabled={full} onPress={() => setCount((n) => amountFor(step, n + 1) ?? 0)} />
              {count > 0 ? <PlainAction label="Take one off" captureId="a-take-one" chevron={null} onPress={() => setCount((n) => Math.max(0, n - 1))} /> : null}
              <Txt role="meta" tone="secondary">Or do them first and enter the number after.</Txt>
            </Section>
          </>
        );
        footer = <StepFooter label="Stop" testID="a-stop" secondary="I don’t feel well" onSecondary={() => { keepSoFar(step.id, count, 'counted'); unwell(); }}
          onPress={() => after(step.id, { amount: count || null, source: count ? 'counted' : null, stop: full ? 'limit' : null })} />;
      }
      break;
    }

    case 'after': {
      const step = stepOf(protocol, page.step);
      const { result } = page;
      const answerAmount = result.source === 'camera' ? null : result.amount;
      const camera = page.camera || result.source === 'camera';
      const put = (change: Partial<StepResult>) => {
        const next = { ...result, ...change };
        setPage({ ...page, camera: camera ? true : undefined, result: next });
        // Pain or feeling unsteady is saved the moment it is picked, in case the app closes. So is correcting it.
        if (!mayRepeat(next) || !mayRepeat(result)) keep(withStep(baseline, step.id, next));
      };
      const hurts = result.pain !== null && result.pain !== 'none';
      // What is on the page counts before it is saved, so pain or feeling unsteady can't be stepped around by going back, skipping or starting again.
      const pending = withStep(baseline, step.id, result);
      const clear = mayRepeat(result);
      const again = clear && !barred && !ended && !mustStop(pending) && (!step.extra || extrasOffered(pending, protocol));
      const keepStop = () => { if (!clear) keep(pending); };
      body = (
        <>
          {page.edit ? back('Your notes', () => { keepStop(); show({ name: 'review' }); }) : <Nav trailing={clear ? skip('Skip this part', () => skipPart(step.id)) : undefined} />}
          <Gutter><Eyebrow text={step.title} /><Title text="How did that go?" /><Subtitle text="Answer what you can. Leave the rest." /></Gutter>
          <Section>
            {info}
            {result.interrupted ? <Notice kind="info" text={result.amount === null
              ? 'You left the app before there was a time to save.' : `You left the app after ${amountText('hold', result.amount)}, so this time may be short.`}
              captureId="a-interrupted" announce action={again ? { label: 'Start again', onPress: () => setup(step.id) } : null} /> : null}
            <Fields>
              <StepperField full label={step.kind === 'hold' ? 'Seconds held' : camera ? MC.countPrompt : 'How many'}
                testID="a-amount" value={answerAmount === null ? '—' : String(answerAmount)}
                onStep={(d) => { const amount = amountFor(step, (answerAmount ?? 0) + d); put({ amount, source: amount === null ? null : 'typed' }); }} />
            </Fields>
            <View style={s.group}>
              <Txt role="bodyStrong">What did you feel?</Txt>
              <ChipSet label="What did you feel?">
                {SENSATIONS.map((option) => <ChipChoice key={option.key} label={option.label} testID={`a-felt-${option.key}`}
                  selected={!!result.sensation?.includes(option.key)} onPress={() => put({ sensation: pick(result.sensation, option.key) })} />)}
              </ChipSet>
            </View>
            <View style={s.group}>
              <Txt role="bodyStrong">Where did you feel the effort?</Txt>
              <ChipSet label="Where did you feel the effort?">
                {placesFor(step).map((place) => <ChipChoice key={place.key} label={place.label} testID={`a-effort-at-${place.key}`}
                  selected={!!result.effortAt?.includes(place.key)} onPress={() => put({ effortAt: pick(result.effortAt, place.key) })} />)}
              </ChipSet>
            </View>
            <View style={s.group}>
              <Txt role="bodyStrong">How hard was it?</Txt>
              <ChipSet label="How hard was it?">
                {EFFORTS.map((option) => <ChipChoice key={option.key} label={option.label} testID={`a-effort-${option.key}`}
                  selected={result.effort === option.key} onPress={() => put({ effort: result.effort === option.key ? null : option.key })} />)}
              </ChipSet>
            </View>
            <View style={s.group}>
              <Txt role="bodyStrong">Any pain?</Txt>
              <ChipSet label="Any pain?">
                {PAINS.map((option) => <ChipChoice key={option.key} label={option.label} testID={`a-pain-${option.key}`} selected={result.pain === option.key}
                  onPress={() => { const pain = result.pain === option.key ? null : option.key; put({ pain, painAreas: pain && pain !== 'none' ? result.painAreas : [] }); }} />)}
              </ChipSet>
              {hurts ? (
                <>
                  <Txt role="meta" tone="secondary">Where?</Txt>
                  <ChipSet label="Where?">
                    {AREAS.map((area) => <ChipChoice key={area.key} label={area.label} testID={`a-pain-at-${area.key}`} selected={result.painAreas.includes(area.key)}
                      onPress={() => put({ painAreas: flip(result.painAreas, area.key) ?? [] })} />)}
                  </ChipSet>
                </>
              ) : null}
              {endsCheck(result) ? <Notice kind="warning" captureId="a-pain-stop" announce text={`Leave the rest of the check for now. ${GET_CHECKED}`} /> : null}
            </View>
            <View style={s.group}>
              <Txt role="bodyStrong">Why did you stop?</Txt>
              <ChipSet label="Why did you stop?">
                {STOPS.map((option) => <ChipChoice key={option.key} label={option.label} testID={`a-stop-${option.key}`} selected={result.stop === option.key}
                  onPress={() => put({ stop: result.stop === option.key ? null : option.key })} />)}
              </ChipSet>
            </View>
            {page.edit && again ? <PlainAction label="Do this part again" captureId="a-again" onPress={() => setup(step.id)} /> : null}
            <PlainAction label="I don’t feel well" captureId="a-unwell" onPress={() => { keep(pending); unwell(); }} />
          </Section>
        </>
      );
      footer = <StepFooter label="Save" onPress={() => {
        keep(pending);
        if (page.edit) show({ name: 'review' }); else onward(pending);
      }} />;
      break;
    }

    case 'unwell':
      body = (
        <>
          {back('Your notes', () => show({ name: 'review' }))}
          <Gutter><Title text="What’s going on?" /></Gutter>
          <Section>
            <Notice kind="warning" captureId="a-unwell-notice" announce
              text="Stop and rest. If you have chest pain, can’t catch your breath or feel faint, call your local emergency number now." />
            <Choices label="What’s going on?">
              {WARNING_CHOICES.map((option) => <ChoiceRow key={option.key} title={option.label} selected={baseline.warnings.includes(option.key)} multi
                testID={`a-warning-${option.key}`} onPress={() => keep(withWarning(baseline, option.key))} />)}
            </Choices>
          </Section>
        </>
      );
      // A sign is saved as soon as it is picked, so going back or closing the app can't lose it.
      footer = <StepFooter label="Continue" disabled={!baseline.warnings.length} secondary={baseline.warnings.length ? undefined : 'None of these, just stop'}
        onSecondary={() => show({ name: 'review' })} onPress={() => show({ name: 'stopped' })} />;
      break;

    case 'stopped':
      body = (
        <>
          <Nav />
          <Gutter><Title text="The check stops here." /></Gutter>
          <Section>
            {info}
            <Notice kind="warning" captureId="a-stopped" announce text={warningMessage(baseline.warnings) ?? ''} />
            <Txt role="body">What you did so far is in your notes.</Txt>
          </Section>
        </>
      );
      footer = <StepFooter label="See your notes" onPress={() => show({ name: 'review' })} />;
      break;

    default: {
      const stopText = warningMessage(baseline.warnings);
      const stopped = barred || ended || mustStop(baseline);
      const places = areasPhrase(input.painToAdd);
      body = (
        <>
          {back(backLabel, goBack)}
          <Gutter><Title text="Your starting notes" /><Subtitle text="What you did and how it felt. Tap a part to change it." /></Gutter>
          {notice || message || failure || saveFailed || stopped ? (
            <Section tight>
              {info}
              {stopText ? <Notice kind="warning" captureId="a-stopped" text={stopText} /> : held ? <Notice kind="warning" captureId="a-held" text={pauseText(injury.areas)} />
                : mustStop(baseline) ? <Notice kind="warning" captureId="a-pain-stop" text={`The check stops here because of the pain you noted. ${GET_CHECKED}`} />
                : !adult ? <Notice kind="info" captureId="a-adults-only" text={`${ADULTS_ONLY} You can still change or delete these notes.`} />
                : ended ? <Notice kind="warning" captureId="a-ended" text={ENDED} /> : null}
            </Section>
          ) : null}
          {[core, extras.filter((step) => baseline.steps[step.id] || (!stopped && extrasOffered(baseline, protocol)))].map((steps, group) => (steps.length ? (
            <RowGroup key={group} heading={group ? 'Extras, only if you feel steady and want more' : undefined}>
              {steps.map((step, i) => {
                const result = resultOf(baseline, step.id);
                return <AccountRow key={step.id} label={step.title} value={resultLine(step, baseline.steps[step.id])} detail={result ? answerLine(step, result) : null}
                  testID={`a-note-${step.id}`} last={i === steps.length - 1}
                  onPress={result ? () => enter(() => show({ name: 'after', step: step.id, result, edit: true }))
                    : stopped || (step.extra && !extrasOffered(baseline, protocol)) ? undefined : () => enter(() => setup(step.id))} />;
              })}
            </RowGroup>
          ) : null))}
          <Section>
            <View style={s.group}>{NOTES.map((text) => <Txt key={text} role="meta" tone="secondary">{text}</Txt>)}</View>
            {place === 'settings' ? <Txt role="body">Changing these notes doesn’t change your plan.</Txt> : (
              <>
                {askInjury ? <Notice kind="info" captureId="a-pain-next" text={places ? `You had pain in your ${places}. Before your plan, we’ll ask what to work around.`
                  : 'Before your plan, we’ll ask what to work around.'} /> : null}
                {offerEasier ? <ToggleRow label="Start with a little less" testID="a-easier" value={baseline.easier} waiting={busy}
                  detail={`${input.because ?? 'You chose an easier start.'} Continue to save “on and off” as your training answer. Switch it off to put your answer back.`}
                  onValueChange={(on) => { if (!busy) keep(withEasierStart(baseline, on)); }} />
                  : askInjury ? null : <Txt role="body">Nothing here changes your first plan.</Txt>}
              </>
            )}
            <PlainAction label="Delete these notes" captureId="a-delete-notes" chevron={null} onPress={erase} />
          </Section>
        </>
      );
      footer = <StepFooter label={place === 'setup' ? 'Continue' : 'Done'} loading={busy} onPress={leave} />;
    }
  }

  const shown = `${page.name}${'step' in page ? page.step : ''}`;
  return (
    <>
      <Settled page={shown} style={s.fill}>
        <Screen testID={`screen-baseline-${page.name}`} page={shown} nav={null} footer={footer}>{body}</Screen>
      </Settled>
      {camera && filming && page.name === 'setup' ? (
        <MovementCaptureFlow visible target={{ exerciseKind: 'squat', exerciseLabel: 'Squats, side-on' }} ports={camera}
          onLiveCountReview={(review) => reviewed(page.step, review)} onClose={() => closeFilm(page.step)}
          onLiveStopRequested={() => { liveAttempt.current = 'stopping'; }} />
      ) : null}
    </>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  lines: { gap: t.space.s8 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s16 },
  group: { gap: t.space.s8 },
});
