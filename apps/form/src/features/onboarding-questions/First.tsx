// Keeping the plan, and the way into the first workout. The workout is named and listed first and only begins when
// the person says so. Each logged set answers where it was logged; resting is a slow change of light.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { Arrive, Say, Set, useLook } from './look';
import {
  COUNT_WORD, DAY_NAMES, daysPhrase, FELT, feltText, gearFor, isBodyweight, nextDay, placePhrase, usesBand, WATCH, type Answers, type Felt, type Goal, type Move, type Plan,
} from './model';
import { Button, Help, round, TextButton, Undo, type OpenSource, Glyph } from './parts';
import type { ToneId } from './tokens';
import { g, motion } from './tokens';

/* ---------------- keep the plan ---------------- */

export function SavePage({ answers, keepHealth, onKeepHealth, notice }: { answers: Answers; keepHealth: boolean; onKeepHealth: (on: boolean) => void; notice: string | null }) {
  const look = useLook();
  const hasHealth = answers.areas.length > 0 || answers.heart === 'yes';
  return (
    <>
      <Set text="Would you like us to keep this for you?" testID="q-title" />
      <Arrive index={1}><Say role="body">An account keeps your plan and history if you change phones. Without one, everything stays on this phone, and the plan works just the same.</Say></Arrive>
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

export function FirstPage({ answers, plan, session, onSource }: { answers: Answers; plan: Plan; session: Session | null; onSource: OpenSource }) {
  const open = session && !session.ended && session.log.length ? session : null;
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
  const gear = gearFor(plan.moves.map((m) => m.move));
  const count = plan.moves.length;
  return (
    <>
      <Arrive><Say role="body" tone="accent">{`Your ${session?.ended ? 'next' : 'first'} workout, ${placePhrase(answers)}`}</Say></Arrive>
      <Set role="hero" text={count === 0 ? 'This one can wait.' : plan.wait || answers.heart === 'yes' ? 'Ready, once you have asked.' : count < 4 ? 'A short one, to begin.' : 'Whole body, unhurried.'} testID="q-title" />
      {count === 0 ? (
        <Arrive index={2}><Say role="passage">Every movement in this plan would load something you want looked at first. When you have been seen, change your answer and the plan fills in.</Say></Arrive>
      ) : (
        <>
          <Arrive index={2}><Say role="body" tone="soft">{`${COUNT_WORD[count]} ${count === 1 ? 'movement' : 'movements'}, ${COUNT_WORD[plan.sets].toLowerCase()} sets of each, about ${plan.about} minutes.`}</Say></Arrive>
          <View style={s.list}>
            {plan.moves.map((m, i) => <Arrive key={m.slot} index={3 + i}><Say role="passage">{m.move.name}</Say></Arrive>)}
          </View>
          <Arrive index={8}>
            <Say role="body">{`${gear.length ? `Have ready: ${gear.length > 1 ? `${gear.slice(0, -1).join(', ')} and ${gear[gear.length - 1]}` : gear[0]}.` : 'Everything you need is on the gym floor.'}${body === count ? ' All of it is bodyweight.' : ''}`}</Say>
          </Arrive>
          <Arrive index={8} style={s.withHelp}>
            <Say role="body" style={s.fill}>Go slower than you think you need to. Some soreness over the next day or two is normal. Sharp pain is not: stop if you feel it.</Say>
            <View style={s.help}><Help label="How safe is this" onPress={() => onSource('harm')} /></View>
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
export type Session = Readonly<{ plan: Plan; log: readonly Logged[]; at: { move: number; set: number }; weight: Readonly<Record<number, number>>; spent: number; ended: boolean }>;
type Phase = 'set' | 'rest' | 'done' | 'history';

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const firstNumber = (text: string) => Number(/\d+/.exec(text)?.[0] ?? 8);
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

export function WorkoutPage({ plan: planned, session, past, opens, goal, onTone, onLeave, onScreen }: {
  plan: Plan; session: Session | null; past: readonly Session[]; opens: 'set' | 'history'; goal: Goal | null;
  onTone: (tone: ToneId, breathing: number) => void; onLeave: (session: Session) => void; onScreen: (name: string) => void;
}) {
  const look = useLook();
  // A workout someone stepped away from goes on with the plan it began with.
  const kept = session && (!session.ended || opens === 'history') ? session : null;
  const plan = kept?.plan ?? planned;
  const [at, setAt] = useState(kept?.at ?? { move: 0, set: 0 });
  const [phase, setPhase] = useState<Phase>(opens);
  const [log, setLog] = useState<readonly Logged[]>(kept?.log ?? []);
  const [weight, setWeight] = useState<Readonly<Record<number, number>>>(kept?.weight ?? {});
  const [amount, setAmount] = useState<number | null>(null);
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
  const count = amount ?? before?.amount ?? firstNumber(item.sets[at.set].amount);
  const load = weight[at.move] ?? 0;
  const jump = item.move.unit === 'steps' || item.move.unit === 'seconds' ? 5 : 1;
  const next = at.set + 1 < item.sets.length ? { move: at.move, set: at.set + 1 } : at.move + 1 < plan.moves.length ? { move: at.move + 1, set: 0 } : null;
  const left = Math.max(0, Math.ceil((restEnds - now) / 1000));
  const lastLogged = log[log.length - 1];

  const finish = () => { setAsked(false); setEnded(Date.now()); turn('done'); };
  const save = () => {
    setLog((all) => [...all.filter((l) => !(l.move === at.move && l.set === at.set)), { move: at.move, set: at.set, amount: count, weight: body ? null : load, felt: null }]);
    setAmount(null); setNow(Date.now()); setAsked(false);
    if (next) { setRestEnds(Date.now() + plan.restSeconds * 1000); turn('rest'); } else finish();
  };
  const undo = () => { if (!lastLogged) return; setLog((all) => all.slice(0, -1)); setAt({ move: lastLogged.move, set: lastLogged.set }); setAmount(lastLogged.amount); setEnded(null); turn('set'); };
  const go = (to: { move: number; set: number }) => { setAt(to); setAmount(null); setAsked(false); turn('set'); };
  const feel = (felt: Felt) => setLog((all) => all.map((l, i) => (i === all.length - 1 ? { ...l, felt } : l)));
  const spent = (ended ?? now) - begun.current;
  const leaveWith = (finished: boolean) => onLeave({ plan, log, at: phase === 'rest' && next ? next : at, weight, spent, ended: finished });

  const minutes = minutesOf(spent);
  const trained = new globalThis.Set(log.map((l) => l.move)).size;
  const marks = (
    <View style={s.marks} accessible accessibilityLabel={`Movement ${at.move + 1} of ${plan.moves.length}, set ${at.set + 1} of ${item.sets.length}`}>
      {plan.moves.map((m, i) => (
        <View key={m.slot} style={s.markGroup}>
          {m.sets.map((_, j) => {
            const isDone = log.some((l) => l.move === i && l.set === j);
            const here = i === at.move && j === at.set;
            return <SetMark key={j} big={j === 0} done={isDone} here={here} />;
          })}
        </View>
      ))}
    </View>
  );
  if (phase === 'done') {
    return (
      <View style={s.page}>
        <View style={s.grow} />
        <View style={s.lit} aria-hidden>
          {plan.moves.map((m, i) => (
            <Arrive key={m.slot} index={4 + i * 3} style={s.markGroup}>
              {m.sets.map((_, j) => <View key={j} style={[j === 0 ? s.markBig : s.markStep, { backgroundColor: log.some((l) => l.move === i && l.set === j) ? look.accent : look.faint }]} />)}
            </Arrive>
          ))}
        </View>
        <Set role="hero" text={past.length ? 'Another one, done.' : 'Your first workout, done.'} testID="q-title" />
        <View style={s.figures}>
          <Figure value={log.length} label={log.length === 1 ? 'set' : 'sets'} />
          <Figure value={trained} label={trained === 1 ? 'movement' : 'movements'} />
          <Figure value={minutes} label={minutes === 1 ? 'minute' : 'minutes'} />
        </View>
        <Arrive index={10}><Say role="body">You may feel it tomorrow. It usually passes in a day or two.</Say></Arrive>
        {goal ? <Arrive index={14}><Say role="body" tone="soft">{WATCH[goal]}</Say></Arrive> : null}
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
    const now0: Session = { plan, log, at, weight, spent, ended: true };
    return (
      <View style={[s.page, s.history]}>
        <Set text="Your history." testID="q-title" />
        {[now0, ...past].map((one, n) => (
          <View key={n} style={s.entry}>
            <Arrive index={1}><Say role="heading">{n === 0 ? 'Today' : 'Before that'}</Say><Say role="body" tone="soft">{`${many(one.log.length, 'set')} in ${many(minutesOf(one.spent), 'minute')}.`}</Say></Arrive>
            {one.plan.moves.map((m, i) => {
              const mine = one.log.filter((l) => l.move === i);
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
        <View style={s.actions}><Button label="Return to my plan" onPress={() => leaveWith(true)} testID="q-done" /></View>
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
        {lastLogged ? <Undo text={`Logged: ${spokenSet(plan.moves[lastLogged.move].move, lastLogged)}.`} onUndo={undo} /> : null}
        <View style={s.grow} />
        <View style={s.center}>
          <Say role="body" tone="soft" center>{left ? 'Rest. Let your breathing slow down.' : 'Whenever you are ready.'}</Say>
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
          <Say role="body" tone="soft" center live>{lastLogged?.felt ? feltText(lastLogged.felt, plan.moves[lastLogged.move].move) : ' '}</Say>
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
        <Stepper label={BANDS[load]} value="" less="A lighter band" more="A heavier band" onLess={() => setWeight({ ...weight, [at.move]: Math.max(0, load - 1) })} onMore={() => setWeight({ ...weight, [at.move]: Math.min(BANDS.length - 1, load + 1) })} testID="q-weight" />
      ) : (
        <Stepper label={load ? 'pounds' : 'Add your weight'} value={load ? String(load) : ''} less="5 pounds less" more="5 pounds more" onLess={() => setWeight({ ...weight, [at.move]: Math.max(0, load - 5) })} onMore={() => setWeight({ ...weight, [at.move]: load + 5 })} testID="q-weight" />
      )}
      <Say role="body" tone="soft">{`${body ? 'Bodyweight. ' : ''}${stopCue(item.move)}`}</Say>
      <View style={s.actions}>
        <Button label={before ? `Update set ${at.set + 1}` : `Log set ${at.set + 1}`} onPress={save} testID="q-log" />
        <View style={[s.pair, s.centered]}>
          {at.move + at.set > 0 ? <TextButton label="Previous set" tone="ink" onPress={() => go(at.set > 0 ? { move: at.move, set: at.set - 1 } : { move: at.move - 1, set: plan.moves[at.move - 1].sets.length - 1 })} testID="q-previous" /> : null}
          {next ? <TextButton label="Skip this set" tone="ink" onPress={() => go(next)} testID="q-skip-set" /> : log.length ? <TextButton label="Finish here" tone="ink" onPress={finish} testID="q-finish" /> : null}
        </View>
      </View>
    </View>
  );
}

/** A mark that swells once when its set is logged. */
function SetMark({ big, done, here }: { big: boolean; done: boolean; here: boolean }) {
  const look = useLook();
  const t = useSharedValue(1);
  const was = useRef(done);
  useEffect(() => {
    if (done && !was.current && !look.still) t.value = withSequence(withTiming(1.9, { duration: motion.press * 2 }), withTiming(1, { duration: motion.word, easing: Easing.out(Easing.cubic) }));
    was.current = done;
  }, [done, look.still, t]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: t.value }] }));
  return <Reanimated.View style={[big ? s.markBig : s.markStep, { backgroundColor: done ? look.accent : here ? look.ink : look.line }, style]} />;
}

/** A finishing number that counts up to its value. All of them land together. */
function Figure({ value, label }: { value: number; label: string }) {
  const { still } = useLook();
  const [shown, setShown] = useState(still ? value : 0);
  useEffect(() => {
    if (still) { setShown(value); return undefined; }
    const from = Date.now() + motion.countWait;
    const id = setInterval(() => {
      const t = Math.min(1, Math.max(0, (Date.now() - from) / motion.count));
      setShown(Math.round(value * (1 - (1 - t) ** 3)));
      if (t >= 1) clearInterval(id);
    }, 40);
    return () => clearInterval(id);
  }, [value, still]);
  return (
    <View accessible accessibilityLabel={`${value} ${label}`}>
      <Say role="numeralSmall">{shown}</Say>
      <Say role="body" tone="soft">{label}</Say>
    </View>
  );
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
  figures: { flexDirection: 'row', flexWrap: 'wrap', columnGap: g.s28, rowGap: g.s8 },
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
  lit: { flexDirection: 'row', flexWrap: 'wrap', gap: g.s10 },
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
