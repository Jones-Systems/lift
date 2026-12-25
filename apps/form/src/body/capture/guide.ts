// Hands-free capture. Pure and clock-driven: position checks and time go in; what to show, say and take comes out.
// It never judges a pose itself: `poseIssue` asks the estimator.
import type { ScanJoint, ScanReason } from '../scan/bodyScan';
import { roundsApart } from './estimate';
import { NEAR_DISTANCE_M, distanceM } from './framing';
import { MAX_ROUND_DIFFERENCE, MAX_STANDS } from './limits';
import { FIX, STEP, type Prompt } from './prompts';
import type { CapturedObservation, CaptureReading, CaptureSignal, CaptureView } from './types';
import { poseIssue, reliedOn, viewIssue } from './viewCheck';

export type Shot = Readonly<{ view: CaptureView; stand: number }>;

/** Milliseconds unless named otherwise. Provisional until someone has used them on a real phone. */
export const GUIDE = Object.freeze({
  /** Two rounds average out how a person happens to stand. A third adds about 20 s for a much smaller gain. */
  stands: 2,
  /** The pose must pass and stay still this long before the countdown. */
  hold: 800,
  /** Share of checks in that time that must pass. One weak reading must not restart the wait. */
  passShare: 0.75,
  minReadings: 4,
  countLead: 900,
  countStep: 1000,
  countFrom: 3,
  /** A countdown survives a failed check this long. */
  grace: 600,
  /** Burst frames that must still pass. Fewer means the person moved, and Form takes that one again. */
  minGoodFrames: 3,
  /** Late position checks from the burst may arrive just after the photos. */
  burstSettle: 250,
  /** A correction must be the main problem this long before it is shown and spoken. */
  cueSettle: 600,
  repeatAfter: 4500,
  /** How long to wait for someone to act on a suggestion. Shorter than `repeatAfter`, so it is said once. */
  suggestFor: 4000,
  /** With no position checks for this long the camera has stalled. */
  stalled: 2000,
  troubleAfter: 35_000,
  /** Later rounds are a bonus: when one takes longer than this, the earlier ones are used alone. */
  optionalFor: 45_000,
  timerFirst: 10_000,
  timerNext: 8_000,
  /** Long enough to hear the instruction, step away and come back. */
  timerAgain: 12_000,
  /** Largest movement while holding still, as a share of nose-to-ankle height. Outstretched arms sway more. */
  bodySway: 0.03,
  armSway: 0.06,
  /** Moving this far sideways, or this much nearer or farther, counts as stepping away. */
  stepAside: 0.35,
  stepDepth: 0.12,
} as const);

export type GuidePhase = 'ready' | 'guiding' | 'counting' | 'capturing' | 'clearing' | 'done';
export type GuideView = Readonly<{
  phase: GuidePhase;
  shot: Shot;
  step: number;
  steps: number;
  prompt: Prompt;
  /** The number to show during a countdown. */
  count: number | null;
  /** The pose passes right now. */
  posed: boolean;
  /** Offer the timer: guidance has not worked for a while. */
  trouble: boolean;
  /** Every view has at least one good stand, so the person may stop here. */
  canFinish: boolean;
}>;
export type GuideEvent =
  | { type: 'reading'; reading: CaptureReading; at: number }
  | { type: 'tick'; at: number }
  /** The timer may also take over partway, from the photo that is due. */
  | { type: 'start'; mode: 'auto' | 'timer'; at: number }
  /** The manual shutter: takes this view now, whatever the checks say. */
  | { type: 'shutter'; at: number }
  | { type: 'captured'; ok: boolean; at: number }
  | { type: 'finish'; at: number };
export type GuideEffect =
  | { type: 'say'; text: string }
  | { type: 'signal'; kind: CaptureSignal }
  | { type: 'capture'; shot: Shot }
  | { type: 'done' };

type Point = Readonly<{ x: number; y: number }>;
/** `dim`: the pose is right, but the estimator may still refuse its landmark scores. */
type Sample = { at: number; issue: ScanReason | null; dim: boolean; person: boolean; span: number; hip: Point | null;
  points: ReadonlyMap<ScanJoint, Point>; distance: number | null };

const ARMS = /Elbow|Wrist/;
/** Below this score a point is a guess, and guesses jump around. Vision's real landmarks usually score well above it. */
const SEEN = 0.3;
/** Rough speaking time, so one instruction does not cut off the last. */
const speaking = (text: string) => text ? 400 + 60 * text.length : 0;
const CORRECTIONS: ReadonlySet<Prompt> = new Set(Object.values(FIX));

function sampleOf({ observation }: CaptureReading, at: number, heightCm: number | null): Sample {
  const { joints, capture } = observation;
  const points = new Map<ScanJoint, Point>();
  // Camera pixels, because each check may crop a slightly different part of the frame.
  const { x, y, width, height } = capture.crop ?? { x: 0, y: 0, width: capture.widthPx, height: capture.heightPx };
  for (const name of reliedOn(observation)) {
    const joint = joints[name];
    if (joint && joint.confidence >= SEEN) points.set(name, { x: x + joint.x * width, y: y + joint.y * height });
  }
  const nose = points.get('nose'), ankle = points.get('leftAnkle') ?? points.get('rightAnkle');
  const issue = poseIssue(observation);
  return { at, issue, dim: issue === null && viewIssue(observation) === 'low_confidence', person: observation.personCount > 0 && observation.poseCount > 0,
    span: nose && ankle ? ankle.y - nose.y : 0, hip: points.get('leftHip') ?? points.get('rightHip') ?? null,
    points, distance: distanceM(observation, heightCm) };
}

/** True when no clearly seen point moved more than its limit across these samples. */
export function steady(samples: readonly Pick<Sample, 'span' | 'points'>[], slack = 1): boolean {
  const span = Math.max(...samples.map(s => s.span));
  if (!(span > 0)) return false;
  const [first, ...rest] = samples;
  for (const name of first!.points.keys()) {
    if (rest.some(s => !s.points.has(name))) continue;
    const limit = (ARMS.test(name) ? GUIDE.armSway : GUIDE.bodySway) * span * slack;
    for (const axis of ['x', 'y'] as const) {
      const values = samples.map(s => s.points.get(name)![axis]);
      if (Math.max(...values) - Math.min(...values) > limit) return false;
    }
  }
  return true;
}

export function planShots(views: readonly CaptureView[], stands: number): readonly Shot[] {
  return Array.from({ length: stands }, (_, i) => views.map(view => ({ view, stand: i + 1 }))).flat();
}

export type ScanGuide = Readonly<{ handle(event: GuideEvent): readonly GuideEffect[]; view(): GuideView }>;

export function createScanGuide({ views, heightCm = null, maxRoundDifference = MAX_ROUND_DIFFERENCE }: {
  views: readonly CaptureView[]; heightCm?: number | null; maxRoundDifference?: number | null;
}): ScanGuide {
  let shots = planShots(views, GUIDE.stands);
  let index = 0;
  let phase: GuidePhase = 'ready';
  let timed = false, wait = 0;
  let prompt: Prompt = views[0] === 'side' ? STEP.side_start : STEP.front_start;
  let count: number | null = null;
  let samples: Sample[] = [];
  let effects: GuideEffect[] = [];
  let shotSince = 0, phaseSince = 0, lastReading = 0, passingSince: number | null = null;
  let quietUntil = 0, spokenAt = -Infinity, spoken: Prompt | null = null;
  let candidate: Prompt | null = null, candidateSince = 0;
  let trouble = false, suggestion: { prompt: Prompt; until: number } | null = null, optionalUntil: number | null = null;
  let anchor: Sample | null = null, lastGood = 0;
  let verify = false, capturedAt: number | null = null, burst: Sample[] = [];
  let away = 0;
  let burstFrames: CapturedObservation[] = [];
  const taken: Record<CaptureView, CapturedObservation[]> = { front: [], side: [] };
  const accepted = new Set<CaptureView>(), suggested = new Set<Prompt>();

  const shot = () => shots[index]!;
  const latest = () => samples.at(-1) ?? null;
  const say = (next: Prompt, at: number) => {
    prompt = next; spoken = next; spokenAt = at; quietUntil = at + speaking(next.say);
    candidate = null;
    if (next.say) effects.push({ type: 'say', text: next.say });
  };
  const enter = (next: GuidePhase, at: number) => { phase = next; phaseSince = at; count = null; };
  /** Shows a correction once it has lasted, and repeats it aloud only after a pause. */
  const correct = (next: Prompt, at: number) => {
    if (candidate !== next) { candidate = next; candidateSince = at; }
    if (at - candidateSince < GUIDE.cueSettle) return;
    if (at < quietUntil) {
      // The screen need not wait for the voice, once the problem being spoken about is no longer the main one.
      if (spoken && CORRECTIONS.has(spoken)) prompt = next;
      return;
    }
    if (spoken !== next || at - spokenAt >= GUIDE.repeatAfter) { const kept = candidateSince; say(next, at); candidate = next; candidateSince = kept; }
    prompt = next;
  };

  function finish(at: number) {
    enter('done', at);
    say(STEP.done, at);
    effects.push({ type: 'signal', kind: 'done' }, { type: 'done' });
  }
  function begin(at: number, opening: Prompt) {
    samples = []; passingSince = null; shotSince = at; lastReading = at;
    enter('guiding', at);
    say(opening, at);
  }
  function take(at: number, checked: boolean) {
    enter('capturing', at);
    verify = checked; capturedAt = null; burst = []; burstFrames = [];
    prompt = STEP.taking;
    effects.push({ type: 'capture', shot: shot() });
  }
  function advance(at: number) {
    accepted.add(shot().view);
    taken[shot().view].push(...burstFrames);
    effects.push({ type: 'signal', kind: 'taken' });
    trouble = false;
    const before = shot();
    if (index === shots.length - 1 && !timed && maxRoundDifference !== null && before.stand < MAX_STANDS
      && (roundsApart(taken) ?? 0) > maxRoundDifference) {
      shots = planShots(views, before.stand + 1);
    }
    if (index === shots.length - 1) { finish(at); return; }
    index += 1;
    if (timed) { wait = shot().view === 'side' ? GUIDE.timerNext : GUIDE.timerAgain; begin(at, timerPrompt()); return; }
    if (shot().stand > before.stand) {
      optionalUntil = at + GUIDE.optionalFor;
      anchor = burst.at(-1) ?? null; away = 0; samples = [];
      enter('clearing', at);
      say(STEP.step_away, at);
    } else begin(at, before.stand > 1 ? STEP.side_again : STEP.turn);
  }
  function judge(at: number) {
    if (capturedAt === null || at - capturedAt < GUIDE.burstSettle) return;
    if (verify) {
      const good = burst.filter(s => s.issue === null);
      if (good.length < GUIDE.minGoodFrames || !steady(good, 1.5)) { begin(at, STEP.moved); return; }
    }
    advance(at);
  }

  function guide(at: number) {
    if (at - lastReading > GUIDE.stalled) { samples = []; passingSince = null; correct(STEP.camera_wait, at); return; }
    const recent = samples.filter(s => at - s.at <= GUIDE.hold);
    if (recent.length < GUIDE.minReadings) return;
    const passing = recent.filter(s => s.issue === null);
    const now = latest()!;
    if (now.issue === null && passing.length >= recent.length * GUIDE.passShare) {
      passingSince ??= at;
      // Things that would help but must not stop the scan. Each is asked once, after the opening instruction has been
      // heard, and only for the first photo: changing the room or the spot later would make the photos differ.
      const better = passing.every(s => s.distance !== null && s.distance < NEAR_DISTANCE_M) ? STEP.more_room
        : passing.every(s => s.dim) ? FIX.low_confidence : null;
      if (better && index === 0 && !suggested.has(better)) {
        suggested.add(better);
        suggestion = { prompt: better, until: Math.max(at, quietUntil) + GUIDE.suggestFor };
      }
      if (better && suggestion?.prompt === better && at < suggestion.until) { correct(better, at); return; }
      // The hold is long enough only once the oldest check in it is nearly that old.
      if (now.at - recent[0]!.at >= GUIDE.hold * 0.75 && steady(passing)) {
        anchor = now; lastGood = at;
        enter('counting', at);
        say(STEP.hold_still, at);
        return;
      }
      if (at - passingSince > GUIDE.hold * 1.5) correct(STEP.hold_still, at);
      return;
    }
    passingSince = null;
    const tally = new Map<ScanReason, number>();
    for (const { issue } of recent) if (issue) tally.set(issue, (tally.get(issue) ?? 0) + 1);
    const main = [...tally].reduce<[ScanReason, number] | null>((most, entry) => !most || entry[1] >= most[1] ? entry : most, null);
    if (main) correct(FIX[main[0]], at);
    if (shot().stand === 1 && at - shotSince > GUIDE.troubleAfter && at >= quietUntil) {
      trouble = true; shotSince = at; say(STEP.trouble, at);
    }
  }

  function countDown(at: number) {
    if (at - lastGood > GUIDE.grace) {
      const issue = latest()?.issue ?? null;
      begin(at, at - lastReading > GUIDE.grace ? STEP.camera_wait : issue ? FIX[issue] : STEP.hold_still);
      return;
    }
    const elapsed = at - phaseSince - GUIDE.countLead;
    if (elapsed < 0) return;
    const next = GUIDE.countFrom - Math.floor(elapsed / GUIDE.countStep);
    if (next < 1) take(at, true);
    else if (next !== count) tell(next, at);
  }
  function tell(next: number, at: number) {
    count = next;
    quietUntil = at + GUIDE.countStep;
    effects.push({ type: 'say', text: String(next) }, { type: 'signal', kind: 'count' });
  }
  const timerPrompt = () => shot().view === 'side' ? STEP.timer_side : shot().stand > 1 ? STEP.timer_again : STEP.timer_front;
  function timer(at: number) {
    const left = Math.ceil((wait - (at - phaseSince)) / 1000);
    if (left < 1) { take(at, false); return; }
    if (left === count) return;
    if (left <= GUIDE.countFrom) tell(left, at); else count = left;
  }
  function clear(at: number) {
    const now = latest();
    const span = anchor?.span ?? 0;
    const gone = !!now && at - now.at < GUIDE.stalled && (!now.person || (span > 0 && !!now.hip && !!anchor?.hip
      && (Math.abs(now.hip.x - anchor.hip.x) > GUIDE.stepAside * span || Math.abs(now.span - span) > GUIDE.stepDepth * span)));
    if (gone && away === 0) away = at;
    if (!gone && now) away = 0;
    if (away > 0 && at - away >= GUIDE.grace) { begin(at, views[0] === 'side' ? STEP.side_back : STEP.front_back); return; }
    if (at >= quietUntil && at - spokenAt > GUIDE.repeatAfter * 1.5) say(STEP.step_away, at);
  }

  function step(at: number) {
    if (optionalUntil !== null && at >= optionalUntil && (phase === 'guiding' || phase === 'clearing')) { finish(at); return; }
    if (phase === 'guiding') { if (timed) timer(at); else guide(at); }
    else if (phase === 'counting') countDown(at);
    else if (phase === 'capturing') judge(at);
    else if (phase === 'clearing') clear(at);
  }

  return Object.freeze({
    handle(event: GuideEvent) {
      effects = [];
      const { at } = event;
      if (phase === 'done') return effects;
      if (event.type === 'reading') {
        if (event.reading.view !== shot().view) return effects;
        const sample = sampleOf(event.reading, at, heightCm);
        lastReading = at;
        samples = [...samples.filter(s => at - s.at <= 2 * GUIDE.hold), sample];
        if (phase === 'capturing' && event.reading.held) {
          burst.push(sample);
          burstFrames.push({ ...event.reading.observation, stand: shot().stand });
        }
        if (phase === 'counting' && sample.issue === null && anchor && steady([anchor, sample], 1.5)) lastGood = at;
        step(at);
      } else if (event.type === 'start') {
        if (event.mode === 'timer') {
          timed = true; trouble = false; wait = GUIDE.timerFirst; optionalUntil = null;
          // A burst that has begun is kept. Nothing is left to check it with.
          if (phase === 'capturing') verify = false; else begin(at, timerPrompt());
        } else if (phase === 'ready') begin(at, prompt);
      } else if (event.type === 'shutter') {
        if (phase !== 'capturing') take(at, false);
      } else if (event.type === 'captured') {
        if (phase !== 'capturing' || capturedAt !== null) return effects;
        if (event.ok) capturedAt = at; else begin(at, STEP.moved);
      } else if (event.type === 'finish') {
        if (views.every(view => accepted.has(view)) && phase !== 'capturing') finish(at);
      } else step(at);
      return effects;
    },
    view: () => Object.freeze({ phase, shot: shot(), step: index + 1, steps: shots.length, prompt, count,
      posed: latest()?.issue === null, trouble, canFinish: views.every(view => accepted.has(view)) }),
  });
}
