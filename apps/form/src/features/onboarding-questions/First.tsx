// Keeping the plan, and the way into the first workout. The workout is named and listed first and only begins when
// the person says so. Each logged set answers where it was logged; resting is a slow change of light.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { Arrive, Say, Set, useLook } from './look';
import {
  DAY_NAMES, daysPhrase, FELT, feltText, gearFor, isBodyweight, lastOf, mainCount, nextDay, nextStep, placePhrase, shapeOf, usesBand, WATCH, type Answers, type Felt, type Move, type Plan,
} from './model';
import { Button, Help, round, TextButton, Undo, type OpenSource, Glyph } from './parts';
import { rescueFocus } from './keys';
import type { ToneId } from './tokens';
import { g, motion } from './tokens';

/* ---------------- keep the plan ---------------- */

export function SavePage({ answers, plan, keepHealth, onKeepHealth, notice }: { answers: Answers; plan: Plan; keepHealth: boolean; onKeepHealth: (on: boolean) => void; notice: string | null }) {
  const look = useLook();
  const hasHealth = answers.areas.length > 0 || answers.heart === 'yes';
  return (
    <>
      <Set text="Where shall we keep your plan?" testID="q-title" />
      <Arrive index={1} style={s.tight}>
        <Say role="passage">{`${daysPhrase(answers.days)}, ${plan.minutes} minutes ${placePhrase(answers)}.`}</Say>
        {plan.moves.length ? <Say role="body" tone="soft">{`${plan.moves.map((m, i) => (i ? m.move.name.toLowerCase() : m.move.name)).join(', ')}.`}</Say> : null}
      </Arrive>
      <Arrive index={1}><Say role="body">It stays on this phone, and works just the same. An account also brings it, and your history, to a new phone.</Say></Arrive>
      {hasHealth ? (
        <Arrive index={2}>
          <Pressable testID="q-keep-health" accessibilityRole="checkbox" accessibilityState={{ checked: keepHealth }} aria-checked={keepHealth} onPress={() => onKeepHealth(!keepHealth)}
            accessibilityLabel="Also keep what I said about my health" style={({ pressed }) => [s.consent, { backgroundColor: look.wash }, pressed && s.pressed]}>
            <View style={[s.box, look.grow > 1 && round(g.mark * look.grow, true), { borderColor: keepHealth ? look.accent : look.line, backgroundColor: keepHealth ? look.accent : undefined }]}>
              {keepHealth ? <Glyph name="check" size="inline" color={look.onFill} /> : null}
            </View>
            <View style={s.fill}>
              <Say role="strong">Also keep what I said about my health</Say>
              <Say role="body" tone="soft">{keepHealth ? 'It will be saved with your plan, and used only to choose movements.' : 'Left out unless you tick this. Your plan keeps its changes either way.'}</Say>
            </View>
          </Pressable>
        </Arrive>
      ) : null}
      {notice ? <Arrive key={notice}><View accessibilityLiveRegion="polite" testID="q-save-notice"><Say role="body" tone="accent">{notice}</Say></View></Arrive> : null}
    </>
  );
}

/* ---------------- before it begins ---------------- */

const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;

export function FirstPage({ answers, plan, open, waiting, kept, finished, onSource }: {
  answers: Answers; plan: Plan; /** A workout to go on with. */ open: Session | null; /** Sets of a workout that goes on once a clinician has agreed. */ waiting: number; /** Sets kept from a workout that no longer suits the plan. */ kept: number; /** Workouts finished so far. */ finished: number; onSource: OpenSource;
}) {
  const look = useLook();
  if (open) {
    return (
      <>
        <Arrive><Say role="body" tone="accent">Your workout, as you left it</Say></Arrive>
        <Set role="hero" text="Pick up where you stopped." testID="q-title" />
        <View style={s.list}>
          {open.plan.moves.map((m, i) => {
            const n = open.log.filter((l) => l.move === i).length;
            return <Arrive key={m.slot} index={2 + i}><Say role="passage">{m.move.name}</Say><Say role="body" tone="soft">{n ? `${n} of ${m.sets.length} sets logged` : `${m.sets.length} sets to go`}</Say></Arrive>;
          })}
        </View>
      </>
    );
  }
  const body = plan.moves.filter((m) => isBodyweight(m.move.id)).length;
  const gear = gearFor(plan.moves.map((m) => m.move), answers.experience);
  const count = plan.moves.length;
  const shape = shapeOf(plan);
  const whole = (['legs', 'push', 'pull'] as const).every((slot) => plan.moves.some((m) => m.slot === slot));
  const title = whole ? 'Whole body, unhurried.' : mainCount(plan) < 4 ? (finished ? 'A short one.' : 'A short one, to begin.') : 'Your workout, unhurried.';
  return (
    <>
      <Arrive><Say role="body" tone="accent">{`Your ${finished ? 'next' : 'first'} workout, ${placePhrase(answers)}`}</Say></Arrive>
      <Set role="hero" text={count === 0 ? 'This one can wait.' : plan.wait || answers.heart === 'yes' ? 'Ready, once you have asked.' : title} testID="q-title" />
      {count === 0 ? (
        <Arrive index={2}><Say role="passage">Too little is left for a workout until you have been seen. After that, change your answer and the plan fills in.</Say></Arrive>
      ) : (
        <>
          <Arrive index={2}><Say role="body" tone="soft">{`${shape.count}, ${shape.sets}${shape.balance ? ', and a little balance' : ''}. About ${plan.about} minutes.`}</Say></Arrive>
          <View style={s.list}>
            {plan.moves.map((m, i) => <Arrive key={m.slot} index={3 + i}><Say role="passage">{m.move.name}</Say>{m.learned ? <Say role="body" tone="soft">{m.learned}</Say> : null}</Arrive>)}
          </View>
          {waiting ? <Arrive index={8}><Say role="body" tone="accent">{`The ${many(waiting, 'set')} you logged ${waiting === 1 ? 'is' : 'are'} kept. You go on from there.`}</Say></Arrive> : null}
          {kept ? <Arrive index={8}><Say role="body" tone="accent">{`Your plan has changed, so this workout starts fresh. The ${many(kept, 'set')} you logged ${kept === 1 ? 'goes' : 'go'} to your history.`}</Say></Arrive> : null}
          <Arrive index={8}>
            <Say role="body">{`${gear.length ? `Have ready: ${gear.length > 1 ? `${gear.slice(0, -1).join(', ')} and ${gear[gear.length - 1]}` : gear[0]}.` : 'Everything you need is on the gym floor.'}${body === count ? ' All of it is bodyweight.' : ''}`}</Say>
          </Arrive>
          <Arrive index={8} style={look.reading > 1.5 ? undefined : s.withHelp}>
            <Say role="body" style={look.reading > 1.5 ? undefined : s.fill}>Go slowly. Some soreness afterward is normal. Sharp pain is not: stop if you feel it.</Say>
            <View style={look.reading > 1.5 ? s.helpWide : s.help}><Help label="How safe is this" onPress={() => onSource('harm')} /></View>
          </Arrive>
        </>
      )}
    </>
  );
}

export function LaterPage({ answers, wait, finished }: { answers: Answers; wait: boolean; finished: boolean }) {
  const next = nextDay(answers.days);
  return (
    <>
      <Set role="hero" text={finished ? 'Rest well.' : 'It will be here when you are.'} testID="q-title" />
      <Arrive index={2}><Say role="passage">{`${wait ? 'Speak with your clinician first. ' : ''}${next === null ? 'Choose your days whenever you like.' : `Your days are ${daysPhrase(answers.days)}. Next is ${DAY_NAMES[next]}.`}`}</Say></Arrive>
      {answers.goal ? <Arrive index={3}><Say role="body">{WATCH[answers.goal]}</Say></Arrive> : null}
      <Arrive index={4}><Say role="body" tone="soft">Everything is kept on this phone. If that day goes by, nothing is lost.</Say></Arrive>
    </>
  );
}

/* ---------------- the first workout ---------------- */

type Logged = { move: number; set: number; amount: number; weight: number | null; felt: Felt | null };
/** One workout, kept while someone steps away from it, and listed in the history once it is finished. */
export type Session = Readonly<{ plan: Plan; log: readonly Logged[]; at: { move: number; set: number }; spent: number; ended: boolean; /** Left behind when the plan moved on. Kept in the history, but not a finished workout. */ partial?: boolean }>;
type Phase = 'set' | 'rest' | 'done' | 'history';

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const BANDS = ['Light band', 'Medium band', 'Heavy band'] as const;
const unitOf = (move: Move) => (move.unit === 'steps' ? 'steps' : move.unit === 'seconds' ? 'seconds a side' : move.unit === 'each side' ? 'repetitions each side' : 'repetitions');
function spokenSet(move: Move, l: Pick<Logged, 'amount' | 'weight'>): string {
  const amount = `${l.amount} ${move.unit === 'steps' ? 'steps' : move.unit === 'seconds' ? 'seconds' : move.unit === 'each side' ? 'a side' : l.amount === 1 ? 'repetition' : 'repetitions'}`;
  if (isBodyweight(move.id)) return `${amount}, bodyweight`;
  if (usesBand(move)) return `${amount}, ${BANDS[l.weight ?? 0].toLowerCase()}`;
  return l.weight ? `${amount} at ${l.weight} lb` : `${amount}, no weight noted`;
}
function stopCue(move: Move): string {
  if (move.id === 'carry') return 'Stop when you start to lean, or your grip tires.';
  if (move.unit === 'steps' || move.unit === 'seconds') return 'Touch the wall or counter whenever you like.';
  return 'Stop while you could still do one or two more.';
}
const minutesOf = (spent: number) => Math.max(1, Math.round(spent / 60000));

export function WorkoutPage({ plan: planned, session, past, opens, onTone, onLeave, onBack, onTop, onScreen }: {
  plan: Plan; session: Session | null; past: readonly Session[]; opens: 'set' | 'history';
  onTone: (tone: ToneId, breathing: number) => void; onLeave: (session: Session) => void; /** Closes a history opened from the plan. */ onBack: () => void; /** A new screen starts at its top. */ onTop: () => void; onScreen: (name: string) => void;
}) {
  const look = useLook();
  // A workout someone stepped away from goes on with the plan it began with.
  const kept = session && session.ended === (opens === 'history') ? session : null;
  const plan = kept?.plan ?? planned;
  const [at, setAt] = useState(kept?.at ?? { move: 0, set: 0 });
  const [phase, setPhase] = useState<Phase>(opens);
  const [log, setLog] = useState<readonly Logged[]>(kept?.log ?? []);
  const [amount, setAmount] = useState<number | null>(null);
  const [weight, setWeight] = useState<number | null>(null);
  /** The log and the place before the last save, so Undo can put back a set that was changed as well as one that was added. */
  const saved = useRef<{ log: readonly Logged[]; at: { move: number; set: number } } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const begun = useRef(Date.now() - (kept?.spent ?? 0));
  const [restEnds, setRestEnds] = useState(0);
  const [ended, setEnded] = useState<number | null>(kept?.ended ? Date.now() : null);
  const [asked, setAsked] = useState(false);
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(id); }, []);
  /** The words and the light change together, in one step. */
  const turn = (to: Phase) => {
    setPhase(to);
    onTone(to === 'rest' ? 'rest' : to === 'done' ? 'done' : to === 'history' ? 'plan' : 'workout', to === 'rest' ? plan.restSeconds : 0);
    onScreen(to === 'set' ? 'workout' : `workout-${to}`);
    onTop();
    rescueFocus('q-title');
  };
  useEffect(() => { if (opens === 'history') turn('history');
    // Only for a workout opened straight into its history.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const item = plan.moves[at.move];
  const body = isBodyweight(item.move.id);
  const band = usesBand(item.move);
  const unit = unitOf(item.move);
  const before = log.find((l) => l.move === at.move && l.set === at.set);
  const count = amount ?? before?.amount ?? item.sets[at.set].count;
  const load = weight ?? before?.weight ?? [...log].reverse().find((l) => l.move === at.move)?.weight ?? item.start;
  const jump = item.move.unit === 'steps' || item.move.unit === 'seconds' ? 5 : 1;
  /** The next set not logged yet, so a set changed later never sends anyone through finished ones again. */
  const next = plan.moves.flatMap((m, move) => m.sets.map((_, set) => ({ move, set })))
    .find((x) => (x.move > at.move || (x.move === at.move && x.set > at.set)) && !log.some((l) => l.move === x.move && l.set === x.set)) ?? null;
  const left = Math.max(0, Math.ceil((restEnds - now) / 1000));
  const lastLogged = log[log.length - 1];

  const finish = () => { setAsked(false); setEnded(Date.now()); turn('done'); };
  const save = () => {
    saved.current = { log, at };
    setLog((all) => [...all.filter((l) => !(l.move === at.move && l.set === at.set)), { move: at.move, set: at.set, amount: count, weight: body ? null : load, felt: before?.felt ?? null }]);
    setAmount(null); setWeight(null); setNow(Date.now()); setAsked(false);
    if (next) { setRestEnds(Date.now() + plan.restSeconds * 1000); turn('rest'); } else finish();
  };
  const undo = () => {
    if (!lastLogged) return;
    const was = saved.current;
    const changed = was?.log.some((l) => l.move === lastLogged.move && l.set === lastLogged.set);
    setLog(was ? was.log : log.slice(0, -1)); setAt({ move: lastLogged.move, set: lastLogged.set });
    setAmount(changed ? null : lastLogged.amount); setWeight(changed ? null : lastLogged.weight);
    saved.current = null; setEnded(null); turn('set');
  };
  const go = (to: { move: number; set: number }) => { setAt(to); setAmount(null); setWeight(null); setAsked(false); turn('set'); };
  const feel = (felt: Felt) => setLog((all) => all.map((l, i) => (i === all.length - 1 ? { ...l, felt } : l)));
  const spent = (ended ?? now) - begun.current;
  const leaveWith = (finished: boolean) => onLeave({ plan, log, at: phase === 'rest' && next ? next : at, spent, ended: finished });

  const minutes = minutesOf(spent);
  const marks = (
    <View style={[s.marks, plan.moves.length > 5 && s.marksMany]} accessible accessibilityLabel={`Movement ${at.move + 1} of ${plan.moves.length}, set ${at.set + 1} of ${item.sets.length}`}>
      {plan.moves.map((m, i) => (
        <View key={m.slot} style={[s.markGroup, plan.moves.length > 5 && s.markClose]}>
          {m.sets.map((_, j) => {
            const isDone = log.some((l) => l.move === i && l.set === j);
            const here = i === at.move && j === at.set;
            return <SetMark key={j} big={j === 0} small={plan.moves.length > 5} done={isDone} here={here} />;
          })}
        </View>
      ))}
    </View>
  );
  const did = plan.moves.map((m, i) => ({ m, i })).filter(({ i }) => log.some((l) => l.move === i));
  if (phase === 'done') {
    return (
      <View style={s.page}>
        <View style={s.grow} />
        <Set role="hero" text={past.some((x) => !x.partial) ? 'Another one, done.' : 'Your first workout, done.'} testID="q-title" />
        <Arrive index={3}><Say role="body" tone="soft">{`${many(log.length, 'set')}, ${many(minutes, 'minute')}.`}</Say></Arrive>
        <View style={s.didList} testID="q-did">
          {did.some(({ i }) => lastOf(log, i).felt) ? <Arrive index={4}><Say role="small" tone="accent">What you did, and what comes next time</Say></Arrive> : null}
          {did.map(({ m, i }, n) => {
            const { felt, weight: used } = lastOf(log, i);
            return (
              <Arrive key={m.slot} index={5 + n * 3} style={s.did}>
                <View style={s.didHead}>
                  <Say role="passage" style={s.fill}>{m.move.name}</Say>
                  <View style={s.markGroup} aria-hidden>{m.sets.map((_, j) => <Lit key={j} order={n * 3 + j} on={log.some((l) => l.move === i && l.set === j)} />)}</View>
                </View>
                {felt ? <Say role="body" tone="soft">{nextStep(felt, m, used)}</Say> : null}
              </Arrive>
            );
          })}
        </View>
                <View style={s.grow} />
        <View style={s.actions}>
          <Button label="See it in your history" onPress={() => turn('history')} testID="q-history" />
          <View style={[s.pair, s.centered]}>
            <TextButton tone="ink" label="Return to my plan" onPress={() => leaveWith(true)} testID="q-done" />
            <TextButton tone="ink" label="Undo the last set" onPress={undo} testID="q-undo-last" />
          </View>
        </View>
      </View>
    );
  }
  if (phase === 'history') {
    const all: readonly Session[] = log.length ? [{ plan, log, at, spent, ended: true }, ...past] : past;
    return (
      <View style={[s.page, s.history]}>
        <Set text="Your history." testID="q-title" />
        {all.map((one, n) => (
          <View key={n} style={s.entry}>
            <Arrive index={1}><Say role="heading">{one.partial ? 'Not finished' : n === 0 ? 'Today' : 'Before that'}</Say><Say role="body" tone="soft">{`${many(one.log.length, 'set')} in ${many(minutesOf(one.spent), 'minute')}.`}</Say></Arrive>
            {one.plan.moves.map((m, i) => {
              const mine = one.log.filter((l) => l.move === i).sort((x, y) => x.set - y.set);
              return mine.length ? (
                <Arrive key={m.slot} index={2 + i}>
                  <Say role="answer">{m.move.name}</Say>
                  {mine.map((l) => <Say key={l.set} role="body" tone="soft">{`${spokenSet(m.move, l)}${l.felt ? `. ${FELT.find((f) => f.id === l.felt)?.title}` : ''}.`}</Say>)}
                </Arrive>
              ) : null;
            })}
          </View>
        ))}
        <Arrive index={8}><Say role="body">Your next workout will appear above this one.</Say></Arrive>
        <View style={s.grow} />
        <View style={s.actions}><Button label="Return to my plan" onPress={() => (opens === 'history' ? onBack() : leaveWith(true))} testID="q-done" /></View>
      </View>
    );
  }

  const head = (
    <View style={s.head}>
      <Pressable accessibilityRole="button" accessibilityLabel="Leave the workout" onPress={() => setAsked(true)} testID="q-leave" style={({ pressed }) => [s.leave, pressed && s.pressed]}><Glyph name="x" size="standard" color={look.ink} /></Pressable>
      <View style={s.fill}>{marks}</View>
      <Say role="answer" label={`Time so far ${clock(spent / 1000)}`} testID="q-clock">{clock(spent / 1000)}</Say>
    </View>
  );
  const leave = asked ? (
    <Arrive soon><View style={[s.asked, { backgroundColor: look.wash }]} testID="q-leave-ask">
      <Say role="body">{log.length ? `Stop for now? Your ${log.length === 1 ? 'set stays' : `${log.length} sets stay`} here for when you come back.` : 'Leave this workout? You have not logged a set yet.'}</Say>
      <View style={s.pair}>
        <TextButton label="Stay" onPress={() => setAsked(false)} testID="q-leave-no" />
        <TextButton label="Leave for now" onPress={() => leaveWith(false)} testID="q-leave-yes" />
        {log.length ? <TextButton label="Finish here" onPress={finish} testID="q-finish-early" /> : null}
      </View>
    </View></Arrive>
  ) : null;

  if (phase === 'rest' && next) {
    const upcoming = plan.moves[next.move];
    return (
      <View style={s.page}>
        {head}{leave}
        {lastLogged ? <Undo text={`Logged: ${spokenSet(plan.moves[lastLogged.move].move, lastLogged)}.`} onUndo={undo} quiet /> : null}
        <View style={s.grow} />
        <View style={s.center}>
          <Say role="body" center>{left ? 'Rest. Let your breathing slow down.' : 'Whenever you are ready.'}</Say>
          <Say role="numeral" center testID="q-rest" label={`${left} seconds of rest left`}>{clock(left)}</Say>
          <Say role="body" center testID="q-next-line">{`Next: ${next.move === at.move ? '' : `${upcoming.move.name.toLowerCase()}, `}set ${next.set + 1}, ${upcoming.sets[next.set].amount}`}</Say>
          <View style={s.pair}>
            <TextButton label="15 seconds less" onPress={() => setRestEnds((e) => Math.max(Date.now(), e - 15000))} tone="ink" />
            <TextButton label="15 more" onPress={() => setRestEnds((e) => Math.max(Date.now(), e) + 15000)} tone="ink" />
          </View>
        </View>
        <View style={s.grow} />
        <View style={s.tight}>
          <Say role="heading" center>How did that feel?</Say>
          <View style={[s.pair, s.centered, s.feltRow]} accessibilityRole="radiogroup" accessibilityLabel="How did that feel?">
            {FELT.map((f) => {
              const on = lastLogged?.felt === f.id;
              return (
                <Pressable key={f.id} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => feel(f.id)} testID={`q-felt-${f.id}`}
                  style={({ pressed }) => [s.felt, { backgroundColor: on ? look.fill : look.wash }, pressed && s.pressed]}><Say role="strong" tone={on ? 'onFill' : 'ink'}>{f.title}</Say></Pressable>
              );
            })}
          </View>
          <View style={s.nextTime}><Say role="body" center live>{lastLogged?.felt ? feltText(lastLogged.felt, plan.moves[lastLogged.move], lastLogged.weight) : ' '}</Say></View>
        </View>
        <View style={s.actions}>
          <Button label={next.move === at.move ? `Begin set ${next.set + 1}` : `Begin ${upcoming.move.name.toLowerCase()}`} onPress={() => go(next)} testID="q-next" />
        </View>
      </View>
    );
  }

  return (
    <View style={[s.page, look.squeeze < 1 && s.pageShort]}>
      {head}{leave}
      <Set key={item.slot} text={item.move.name} testID="q-title" />
      <View style={[s.how, look.squeeze < 1 && s.howShort]}>
        {item.move.how.map((h, i) => <Arrive key={h} index={i}><Say role="passage">{h}</Say></Arrive>)}
      </View>
      <View style={s.grow} />
      <Say role="heading">{`Set ${at.set + 1} of ${item.sets.length}`}</Say>
      <Stepper label={unit} value={String(count)} less={`${jump} fewer`} more={`${jump} more`} onLess={() => setAmount(Math.max(jump, count - jump))} onMore={() => setAmount(count + jump)} testID="q-amount" />
      {body ? null : band ? (
        <Stepper label={BANDS[load]} value="" less="A lighter band" more="A heavier band" onLess={() => setWeight(Math.max(0, load - 1))} onMore={() => setWeight(Math.min(BANDS.length - 1, load + 1))} testID="q-weight" />
      ) : (
        <Stepper label={load ? 'pounds' : 'Add your weight'} value={load ? String(load) : ''} less="5 pounds less" more="5 pounds more" onLess={() => setWeight(Math.max(0, load - 5))} onMore={() => setWeight(load + 5)} testID="q-weight" />
      )}
      <Say role="body" tone="soft">{`${body ? 'Bodyweight. ' : ''}${stopCue(item.move)}`}</Say>
      <View style={s.actions}>
        <Button label={before ? `Update set ${at.set + 1}` : `Log set ${at.set + 1}`} onPress={save} testID="q-log" />
        <View style={[s.pair, s.centered]}>
          {at.move + at.set > 0 ? <TextButton label="Previous set" tone="ink" onPress={() => go(at.set > 0 ? { move: at.move, set: at.set - 1 } : { move: at.move - 1, set: plan.moves[at.move - 1].sets.length - 1 })} testID="q-previous" /> : null}
          {next ? <TextButton label={before ? 'Leave it as it is' : 'Skip this set'} tone="ink" onPress={() => go(next)} testID="q-skip-set" /> : log.length ? <TextButton label="Finish here" tone="ink" onPress={finish} testID="q-finish" /> : null}
        </View>
      </View>
    </View>
  );
}

/** A mark that swells once when its set is logged. */
function SetMark({ big, small, done, here }: { big: boolean; small: boolean; done: boolean; here: boolean }) {
  const look = useLook();
  const t = useSharedValue(1);
  const was = useRef(done);
  useEffect(() => {
    if (done && !was.current && !look.still) t.value = withSequence(withTiming(1.9, { duration: motion.press * 2 }), withTiming(1, { duration: motion.word, easing: Easing.out(Easing.cubic) }));
    was.current = done;
  }, [done, look.still, t]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: t.value }] }));
  return <Reanimated.View style={[big ? (small ? s.markMid : s.markBig) : s.markStep, { backgroundColor: done ? look.accent : here ? look.ink : look.line }, style]} />;
}

/** A set of the finished workout, lighting in the order it was done. */
function Lit({ on, order }: { on: boolean; order: number }) {
  const look = useLook();
  const t = useSharedValue(look.still || !on ? 1 : 0);
  useEffect(() => {
    if (look.still || !on) { t.value = 1; return; }
    t.value = withDelay(motion.countWait + order * motion.litStep, withTiming(1, { duration: motion.lit, easing: Easing.out(Easing.cubic) }));
  }, [look.still, on, order, t]);
  const style = useAnimatedStyle(() => ({ opacity: t.value, transform: [{ scale: 0.4 + 0.6 * t.value }] }));
  return <View style={[s.markBig, { backgroundColor: look.faint }]}>{on ? <Reanimated.View style={[s.markBig, { backgroundColor: look.accent }, style]} /> : null}</View>;
}

function Stepper({ label, value, less, more, onLess, onMore, testID }: { label: string; value: string; less: string; more: string; onLess: () => void; onMore: () => void; testID: string }) {
  const look = useLook();
  const round = (icon: 'minus' | 'plus', onPress: () => void, spoken: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={spoken} onPress={onPress} testID={`${testID}-${icon}`} style={({ pressed }) => [s.round, { backgroundColor: look.wash }, pressed && s.pressed]}><Glyph name={icon} size="standard" color={look.ink} /></Pressable>
  );
  return (
    <View style={s.stepper}>
      {round('minus', onLess, less)}
      <View style={[s.stepperText, look.reading > 1.5 && s.stepperTall]} accessible accessibilityLabel={`${value} ${label}`} accessibilityLiveRegion="polite">{value ? <Say role="numeralSmall" testID={testID}>{value}</Say> : null}<Say role="body" tone={value ? 'soft' : 'ink'} style={look.reading > 1.5 ? undefined : s.fill}>{label}</Say></View>
      {round('plus', onMore, more)}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  pressed: { opacity: g.dim },
  page: { flexGrow: 1, gap: g.s14 },
  pageShort: { gap: g.s8 },
  howShort: { gap: g.s4 },
  grow: { flexGrow: 1 },
  consent: { flexDirection: 'row', gap: g.s14, borderRadius: g.washRadius, padding: g.s16 },
  box: { width: g.mark, height: g.mark, borderRadius: g.s8, borderWidth: g.stroke, alignItems: 'center', justifyContent: 'center' },
  list: { gap: g.s2 },
  withHelp: { flexDirection: 'row', alignItems: 'flex-start', gap: g.s4 },
  history: { paddingTop: g.s40 },
  help: { marginTop: -g.s10, marginRight: -g.s12 },
  tight: { gap: g.s6 },
  helpWide: { marginLeft: -g.s6 },
  didList: { gap: g.s10 },
  did: { gap: g.s0 },
  didHead: { flexDirection: 'row', alignItems: 'center', gap: g.s12 },
  nextTime: { minHeight: g.s48 },
  marksMany: { gap: g.s6 },
  markClose: { gap: g.s2 },
  markMid: { width: g.s10, height: g.s10, borderRadius: g.s6 },
  actions: { gap: g.s4, paddingTop: g.s8 },
  head: { flexDirection: 'row', alignItems: 'center', gap: g.s8, minHeight: g.target },
  leave: { width: g.target, height: g.target, alignItems: 'center', justifyContent: 'center', marginLeft: -g.s14 },
  marks: { flexDirection: 'row', alignItems: 'center', gap: g.s10, flexWrap: 'wrap' },
  markGroup: { flexDirection: 'row', alignItems: 'center', gap: g.s4 },
  markBig: { width: g.s14, height: g.s14, borderRadius: g.s8 },
  markStep: { width: g.s6, height: g.s6, borderRadius: g.s4 },
  asked: { borderRadius: g.washRadius, paddingHorizontal: g.s16, paddingTop: g.s12 },
  entry: { gap: g.s12 },
  feltRow: { columnGap: g.s6, rowGap: g.s6 },
  pair: { flexDirection: 'row', flexWrap: 'wrap', gap: g.s16 },
  centered: { justifyContent: 'center', columnGap: g.s24, rowGap: g.s0 },
  center: { alignItems: 'center', gap: g.s4 },
  felt: { minHeight: g.target, borderRadius: g.s24, paddingHorizontal: g.s12, justifyContent: 'center' },
  how: { gap: g.s10 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: g.s16 },
  stepperTall: { flexDirection: 'column', alignItems: 'flex-start', gap: g.s0 },
  stepperText: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: g.s12 },
  round: { width: g.s56, height: g.s56, borderRadius: g.s28, alignItems: 'center', justifyContent: 'center' },
});
