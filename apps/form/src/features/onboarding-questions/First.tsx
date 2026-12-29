// Keeping the plan, and the way into the first workout. The workout is named and listed first and only begins when
// the person says so. Each logged set answers where it was logged; resting is a slow change of light.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../shared/icons';
import { Arrive, Say, Set, useLook } from './look';
import { COUNT_WORD, DAY_NAMES, daysPhrase, FELT, isBodyweight, placePhrase, type Answers, type Felt, type Plan } from './model';
import { Button, Help, TextButton, Undo, type OpenSource } from './parts';
import type { ToneId } from './tokens';
import { g } from './tokens';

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
            <View style={[s.box, { borderColor: keepHealth ? look.accent : look.line, backgroundColor: keepHealth ? look.accent : undefined }]}>
              {keepHealth ? <Icon name="check" size="inline" color={look.onFill} /> : null}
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

export function FirstPage({ answers, plan, onSource }: { answers: Answers; plan: Plan; onSource: OpenSource }) {
  return (
    <>
      <Arrive><Say role="body" tone="accent">{`Your first workout, ${placePhrase(answers)}`}</Say></Arrive>
      <Set role="hero" text={answers.heart === 'yes' ? 'Ready, once you have asked.' : 'Whole body, unhurried.'} testID="q-title" />
      <Arrive index={2}><Say role="body" tone="soft">{`${COUNT_WORD[plan.moves.length]} ${plan.moves.length === 1 ? 'movement' : 'movements'}, ${COUNT_WORD[plan.sets].toLowerCase()} sets of each, about ${plan.minutes} minutes.`}</Say></Arrive>
      <View style={s.list}>
        {plan.moves.map((m, i) => <Arrive key={m.slot} index={3 + i}><Say role="passage">{m.move.name}</Say></Arrive>)}
      </View>
      <Arrive index={8}><Say role="body">{weightsLine(plan)}</Say></Arrive>
      <Arrive index={8} style={s.withHelp}>
        <Say role="body" style={s.fill}>Go slower than you think you need to. Some soreness over the next day or two is ordinary. Sharp pain is not: stop if you feel it.</Say>
        <Help label="How safe is this" onPress={() => onSource('harm')} />
      </Arrive>
    </>
  );
}

/** Which movements need a weight, in one sentence. */
function weightsLine(plan: Plan): string {
  const body = plan.moves.filter((m) => isBodyweight(m.move.id)).length;
  if (body === plan.moves.length) return 'All bodyweight. You need nothing but a little floor.';
  if (body === 0) return 'Have one or two light weights beside you.';
  return `Have a light weight beside you. ${COUNT_WORD[body]} ${body === 1 ? 'movement is' : 'movements are'} bodyweight.`;
}

export function LaterPage({ answers, saved }: { answers: Answers; saved: string | null }) {
  const day = [...answers.days].sort((a, b) => a - b)[0];
  return (
    <>
      <Set role="hero" text="It will be here when you are." testID="q-title" />
      <Arrive index={2}><Say role="passage">{`${answers.heart === 'yes' ? 'Speak with your clinician first. Your days are' : 'Your days are'} ${daysPhrase(answers.days)}${day === undefined ? '' : `, beginning with the next ${DAY_NAMES[day]}`}.`}</Say></Arrive>
      <Arrive index={3}><Say role="body" tone="soft">{saved ?? 'Everything is kept on this phone.'} If that day goes by, nothing is lost.</Say></Arrive>
    </>
  );
}

/* ---------------- the first workout ---------------- */

type Logged = { move: number; set: number; amount: number; weight: number | null; felt: Felt | null };
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const firstNumber = (text: string) => Number(/\d+/.exec(text)?.[0] ?? 8);

export function WorkoutPage({ plan, onTone, onLeave, onScreen }: { plan: Plan; onTone: (tone: ToneId, breathing: boolean) => void; onLeave: (finished: boolean) => void; onScreen: (name: string) => void }) {
  const look = useLook();
  const [at, setAt] = useState({ move: 0, set: 0 });
  const [phase, setPhase] = useState<'set' | 'rest' | 'done'>('set');
  const [log, setLog] = useState<Logged[]>([]);
  const [weight, setWeight] = useState<Record<number, number>>({});
  const [amount, setAmount] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const begun = useRef(Date.now());
  const [restEnds, setRestEnds] = useState(0);
  const [ended, setEnded] = useState<number | null>(null);
  const [asked, setAsked] = useState(false);
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(id); }, []);
  useEffect(() => { onTone(phase === 'rest' ? 'rest' : phase === 'done' ? 'done' : 'workout', phase === 'rest'); onScreen(phase === 'set' ? 'workout' : `workout-${phase}`); },
    // Tone follows the phase only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [phase]);

  const item = plan.moves[at.move];
  const planned = item.sets[at.set];
  const body = isBodyweight(item.move.id);
  const unit = item.move.unit === 'steps' ? 'steps' : item.move.unit === 'seconds' ? 'seconds a side' : item.move.unit === 'each side' ? 'repetitions each side' : 'repetitions';
  const count = amount ?? firstNumber(planned.amount);
  const load = weight[at.move] ?? 0;
  const jump = item.move.unit === 'steps' || item.move.unit === 'seconds' ? 5 : 1;
  const next = at.set + 1 < item.sets.length ? { move: at.move, set: at.set + 1 } : at.move + 1 < plan.moves.length ? { move: at.move + 1, set: 0 } : null;
  const left = Math.max(0, Math.ceil((restEnds - now) / 1000));
  const lastLogged = log[log.length - 1];

  const save = () => {
    setLog((all) => [...all.filter((l) => !(l.move === at.move && l.set === at.set)), { move: at.move, set: at.set, amount: count, weight: body ? null : load, felt: null }]);
    setAmount(null);
    if (next) { setRestEnds(Date.now() + plan.restSeconds * 1000); setPhase('rest'); } else { setEnded(Date.now()); setPhase('done'); }
  };
  const undo = () => { if (!lastLogged) return; setLog((all) => all.slice(0, -1)); setAt({ move: lastLogged.move, set: lastLogged.set }); setAmount(lastLogged.amount); setEnded(null); setPhase('set'); };
  const go = (to: { move: number; set: number }) => { setAt(to); setAmount(null); setPhase('set'); };
  const feel = (felt: Felt) => setLog((all) => all.map((l, i) => (i === all.length - 1 ? { ...l, felt } : l)));

  if (phase === 'done') {
    const lifted = log.reduce((sum, l) => sum + (l.weight ?? 0) * l.amount, 0);
    const minutes = Math.max(1, Math.round(((ended ?? now) - begun.current) / 60000));
    return (
      <View style={s.page}>
        <View style={s.grow} />
        <Set role="hero" text="That is your first one done." testID="q-title" />
        <Arrive index={4}><Say role="passage">{`${log.length} sets in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}${lifted ? `, and ${lifted.toLocaleString('en-US')} pounds lifted in all` : ''}.`}</Say></Arrive>
        <Arrive index={7}><Say role="body" tone="soft">You may feel it tomorrow. That is ordinary, and it usually passes in a day or two.</Say></Arrive>
        <View style={s.grow} />
        <Arrive index={9} style={s.tight}>
          <Say role="small" tone="accent">What you did</Say>
          {plan.moves.map((m, i) => {
            const mine = log.filter((l) => l.move === i);
            return mine.length ? <Say key={m.slot} role="body">{`${m.move.name}: ${mine.map((l) => (l.weight ? `${l.amount} at ${l.weight} lb` : String(l.amount))).join(', ')}`}</Say> : null;
          })}
        </Arrive>
        <View style={s.actions}>
          <Button label="Return to my plan" onPress={() => onLeave(true)} testID="q-done" />
          <Button kind="quiet" label="Undo the last set" onPress={undo} testID="q-undo-last" />
        </View>
      </View>
    );
  }

  const marks = (
    <View style={s.marks} accessible accessibilityLabel={`Movement ${at.move + 1} of ${plan.moves.length}, set ${at.set + 1} of ${item.sets.length}`}>
      {plan.moves.map((m, i) => (
        <View key={m.slot} style={s.markGroup}>
          {m.sets.map((_, j) => {
            const isDone = log.some((l) => l.move === i && l.set === j);
            const here = i === at.move && j === at.set;
            return <View key={j} style={[j === 0 ? s.markBig : s.markStep, { backgroundColor: isDone ? look.accent : here ? look.ink : look.line }]} />;
          })}
        </View>
      ))}
    </View>
  );
  const head = (
    <View style={s.head}>
      <Pressable accessibilityRole="button" accessibilityLabel="Leave the workout" onPress={() => setAsked(true)} testID="q-leave" style={({ pressed }) => [s.leave, pressed && s.pressed]}><Icon name="x" size="standard" color={look.ink} /></Pressable>
      <View style={s.fill}>{marks}</View>
      <Say role="strong" label={`Time so far ${clock((now - begun.current) / 1000)}`} testID="q-clock">{clock((now - begun.current) / 1000)}</Say>
    </View>
  );
  const leave = asked ? (
    <View style={[s.asked, { backgroundColor: look.wash }]} testID="q-leave-ask">
      <Say role="body">Leave this workout? The sets you logged are kept.</Say>
      <View style={s.pair}><TextButton label="Leave" onPress={() => onLeave(false)} testID="q-leave-yes" /><TextButton label="Stay" onPress={() => setAsked(false)} testID="q-leave-no" /></View>
    </View>
  ) : null;

  if (phase === 'rest' && next) {
    const upcoming = plan.moves[next.move];
    return (
      <View style={s.page}>
        {head}{leave}
        {lastLogged ? <Undo text={`Set logged: ${lastLogged.amount}${lastLogged.weight ? ` at ${lastLogged.weight} lb` : ''}.`} onUndo={undo} /> : null}
        <View style={s.grow} />
        <View style={s.center}>
          <Say role="body" tone="soft" center>{left ? 'Rest. Let your breathing slow down.' : 'Whenever you are ready.'}</Say>
          <Say role="numeral" center testID="q-rest" label={`${left} seconds of rest left`}>{clock(left)}</Say>
          <View style={s.pair}>
            <TextButton label="15 seconds less" onPress={() => setRestEnds((e) => Math.max(Date.now(), e - 15000))} tone="ink" />
            <TextButton label="15 more" onPress={() => setRestEnds((e) => Math.max(Date.now(), e) + 15000)} tone="ink" />
          </View>
        </View>
        <View style={s.grow} />
        <View style={s.tight}>
          <Say role="heading" center>How did that feel?</Say>
          <View style={[s.pair, s.centered]}>
            {FELT.map((f) => {
              const on = lastLogged?.felt === f.id;
              return (
                <Pressable key={f.id} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => feel(f.id)} testID={`q-felt-${f.id}`}
                  style={({ pressed }) => [s.felt, { backgroundColor: on ? look.fill : look.wash }, pressed && s.pressed]}><Say role="strong" tone={on ? 'onFill' : 'ink'}>{f.title}</Say></Pressable>
              );
            })}
          </View>
          <Say role="body" tone="soft" center live>{FELT.find((f) => f.id === lastLogged?.felt)?.text ?? ' '}</Say>
        </View>
        <View style={s.actions}>
          <Button label={next.move === at.move ? `Begin set ${next.set + 1}` : `Next: ${upcoming.move.name}`} onPress={() => go(next)} testID="q-next" />
        </View>
      </View>
    );
  }

  return (
    <View style={s.page}>
      {head}{leave}
      <Set key={item.slot} text={item.move.name} testID="q-title" />
      <View style={s.how}>
        {item.move.how.map((h, i) => <Arrive key={h} index={i}><Say role="passage">{h}</Say></Arrive>)}
      </View>
      <View style={s.grow} />
      <Say role="heading">{`Set ${at.set + 1} of ${item.sets.length}`}</Say>
      <Stepper label={unit} value={String(count)} onLess={() => setAmount(Math.max(jump, count - jump))} onMore={() => setAmount(count + jump)} testID="q-amount" />
      {body ? <Say role="body" tone="soft">Bodyweight. Stop while you could still do one or two more.</Say> : (
        <>
          <Stepper label={load ? 'pounds' : 'Choose a light weight'} value={load ? String(load) : '–'} onLess={() => setWeight({ ...weight, [at.move]: Math.max(0, load - 5) })} onMore={() => setWeight({ ...weight, [at.move]: load + 5 })} testID="q-weight" />
          <Say role="body" tone="soft">Stop while you could still do one or two more.</Say>
        </>
      )}
      <View style={s.actions}>
        <Button label={`Log set ${at.set + 1}`} onPress={save} testID="q-log" />
        <View style={[s.pair, s.centered]}>
          {at.move + at.set > 0 ? <TextButton label="Previous set" tone="ink" onPress={() => go(at.set > 0 ? { move: at.move, set: at.set - 1 } : { move: at.move - 1, set: plan.moves[at.move - 1].sets.length - 1 })} testID="q-previous" /> : null}
          {next ? <TextButton label="Skip this set" tone="ink" onPress={() => go(next)} testID="q-skip-set" /> : log.length ? <TextButton label="Finish here" tone="ink" onPress={() => { setEnded(Date.now()); setPhase('done'); }} testID="q-finish" /> : null}
        </View>
      </View>
    </View>
  );
}

function Stepper({ label, value, onLess, onMore, testID }: { label: string; value: string; onLess: () => void; onMore: () => void; testID: string }) {
  const look = useLook();
  const round = (icon: 'minus' | 'plus', onPress: () => void, spoken: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={spoken} onPress={onPress} testID={`${testID}-${icon}`} style={({ pressed }) => [s.round, { backgroundColor: look.wash }, pressed && s.pressed]}><Icon name={icon} size="standard" color={look.ink} /></Pressable>
  );
  return (
    <View style={s.stepper}>
      {round('minus', onLess, `Fewer ${label}`)}
      <View style={s.stepperText} accessible accessibilityLabel={`${value} ${label}`} accessibilityLiveRegion="polite"><Say role="numeralSmall" testID={testID}>{value}</Say><Say role="body" tone="soft" style={s.fill}>{label}</Say></View>
      {round('plus', onMore, `More ${label}`)}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  pressed: { opacity: g.dim },
  page: { flexGrow: 1, gap: g.s14 },
  grow: { flexGrow: 1 },
  consent: { flexDirection: 'row', gap: g.s14, borderRadius: g.washRadius, padding: g.s16 },
  box: { width: g.mark, height: g.mark, borderRadius: g.s8, borderWidth: g.stroke, alignItems: 'center', justifyContent: 'center' },
  list: { gap: g.s2 },
  withHelp: { flexDirection: 'row', alignItems: 'flex-start', gap: g.s4 },
  tight: { gap: g.s6 },
  actions: { gap: g.s4, paddingTop: g.s8 },
  head: { flexDirection: 'row', alignItems: 'center', gap: g.s8, minHeight: g.target },
  leave: { width: g.target, height: g.target, alignItems: 'center', justifyContent: 'center', marginLeft: -g.s14 },
  marks: { flexDirection: 'row', alignItems: 'center', gap: g.s10, flexWrap: 'wrap' },
  markGroup: { flexDirection: 'row', alignItems: 'center', gap: g.s4 },
  markBig: { width: g.s14, height: g.s14, borderRadius: g.s8 },
  markStep: { width: g.s6, height: g.s6, borderRadius: g.s4 },
  asked: { borderRadius: g.washRadius, paddingHorizontal: g.s16, paddingTop: g.s12 },
  pair: { flexDirection: 'row', flexWrap: 'wrap', gap: g.s16 },
  centered: { justifyContent: 'center', gap: g.s8 },
  center: { alignItems: 'center', gap: g.s4 },
  felt: { minHeight: g.target, borderRadius: g.s24, paddingHorizontal: g.s14, justifyContent: 'center' },
  how: { gap: g.s10 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: g.s16 },
  stepperText: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: g.s12 },
  round: { width: g.s56, height: g.s56, borderRadius: g.s28, alignItems: 'center', justifyContent: 'center' },
});
