import React, { useEffect, useId, useState } from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';
import { dayText, minutes, shift, timeText } from '../dates';
import type { Movement } from '../athlete/contract';
import type { Journey } from '../model';
import type { Move, Routine, Session } from '../port';
import { count } from '../progress/records';
import { entryText, targetText } from '../shared/Workout';
import { nextDraft } from '../training/progress';
import { Figure } from './Figure';
import { useTone } from './Ground';
import { Icon, type SymbolName } from './Icon';
import { Pop, Squeeze } from './motion';
import { moveName } from './SnackModel';
import { useSnack } from './SnackOffer';
import { useStage } from './stage';
import { useExtras } from './store';
import { color, deep, kit, s } from './tokens';
import { heroShape, todayKit as t } from './today.tokens';
import { Along, News } from './todayBand';
import { Action, pending, T, useLayout } from './ui';

const { most, least, line, letter, whole, one, tight } = heroShape.name;
/** The largest size that keeps a name on one line. When that would be small, the name wraps and every word still fits its column. */
function nameFace(name: string, column: number, scale: number, small = false) {
  const words = name.split(/\s+/);
  const cap = (words.length > 2 ? most * 0.74 : most) * (small ? heroShape.name.short : Math.min(scale, 1.1));
  const single = column / (name.length * whole);
  const fontSize = Math.round(single >= one ? Math.min(cap, single) : Math.max(least, Math.min(cap, column / (Math.max(...words.map(word => word.length)) * letter))));
  return { fontSize, lineHeight: Math.round(fontSize * line), letterSpacing: fontSize * tight };
}

/** A quiet choice under a main button. Its words follow the tone it stands on unless `ink` is given. */
export function Quiet({ label, icon, ink, onPress, reason, testID, spoken }: {
  label: string; icon?: SymbolName; ink?: string; onPress(): void; reason?: string; testID?: string; spoken?: string;
}) {
  const tint = ink ?? (useTone() === 'deep' ? deep.ink : color.ink);
  return <Squeeze accessibilityRole="button" accessibilityLabel={spoken ?? label} accessibilityState={{ disabled: !!reason }} aria-disabled={!!reason} accessibilityHint={reason}
    testID={testID} onPress={() => { if (!reason) onPress(); }} style={t.quiet}>
    {icon && <Icon name={icon} size={18} tint={tint} />}<T kind="label" style={{ color: tint }}>{label}</T>
  </Squeeze>;
}

/** The main button. A reason that clears at once never flashes; one that lasts is written underneath. */
function Go({ label, hint, onPress, reason }: { label: string; hint?: string; onPress(): void; reason?: string }) {
  const [lasting, last] = useState(false);
  const id = useId();
  const waiting = !!reason;
  useEffect(() => {
    if (!waiting) { last(false); return; }
    const timer = setTimeout(() => last(true), heroShape.patience);
    return () => clearTimeout(timer);
  }, [waiting]);
  const shut = waiting && lasting, ink = shut ? deep.soft : color.ink;
  return <View style={t.heroAction}>
    <Squeeze accessibilityRole="button" accessibilityLabel={label} accessibilityHint={reason ?? hint} accessibilityState={{ disabled: waiting }} aria-disabled={waiting}
      disabled={Platform.OS !== 'web' && waiting} testID="primary" {...(Platform.OS === 'web' && waiting ? { 'aria-describedby': id, tabIndex: 0 as const } : {})}
      onPress={() => { if (!reason) onPress(); }} style={[s.button, s.primary, t.go, kit.darkPrimary, shut && kit.darkSecond]}>
      <Icon name="play" size={20} tint={ink} />
      <T kind="action" style={[s.shrink, s.centered, { color: ink }]}>{label}</T>
    </Squeeze>
    {shut && <T kind="small" nativeID={id} style={[s.centered, s.top8, s.soft]}>{reason}</T>}
  </View>;
}

/** The open workout at a glance: one large mark per exercise, with its sets as small steps after it. */
function Steps({ session, now }: { session: Session; now?: Move }) {
  const { moves } = session.routine;
  const logged = (move: Move) => session.sets.filter(set => set.key === move.key).length;
  return <View style={t.steps} accessible accessibilityRole="image"
    accessibilityLabel={moves.map(move => `${move.name}, ${Math.min(logged(move), move.sets)} of ${count(move.sets, 'set')}`).join('. ')}>
    {moves.map((move, i) => {
      const done = logged(move), full = done >= move.sets, current = move.key === now?.key;
      return <React.Fragment key={move.key}>
        <Along index={i}><Pop mark={full} style={[t.stepMark, current && t.stepNow, full && t.stepDone]}>
          {full ? <Icon name="check" size={18} /> : <T kind="digit" maxFontSizeMultiplier={1.2} style={current ? t.stepInk : s.soft}>{i + 1}</T>}
        </Pop></Along>
        <View style={t.ticks}>{Array.from({ length: move.sets }, (_, n) =>
          <Pop key={n} mark={n < done} style={[t.tick, n < done ? t.tickDone : current && n === done && t.tickNow]} />)}</View>
      </React.Fragment>;
    })}
  </View>;
}

const level = new Set<Movement>(['supported-row', 'floor-press', 'dead-bug', 'glute-bridge', 'push-up', 'forearm-plank']);
/** The figure stands beside the words with nothing behind it. Its square stage may run under them. */
function Art({ move, small: less }: { move?: Pick<Move, 'movement' | 'name'>; small?: boolean }) {
  const { width } = useLayout();
  const { most, part, small, tight } = heroShape.figure, close = useTight();
  const short = useWindowDimensions().height < heroShape.shortScreen;
  if (!move?.movement) return null;
  const flat = level.has(move.movement);
  const side = close ? tight : short || less ? small : Math.min(most, width * part);
  return <Figure movement={move.movement} name={move.name} style={[t.heroFigure, flat && t.heroFlat, { width: side, height: side }]} />;
}

/** Larger text on a short phone: the page gives up air so its main button still shows at once. */
export function useTight() {
  const { large } = useLayout();
  const { height } = useWindowDimensions();
  return large && height < heroShape.shortScreen;
}

/** Nothing is planned for today and nothing is under way. */
export function isRest(j: Journey) {
  const day = j.week.days.find(item => item.today);
  return !!j.data.schedule?.value && !!day && !day.planned && !day.done && !j.data.paused && !j.data.active;
}

/** A day off. The main button starts a short snack at once; the workout stays one quiet tap away. */
function Rest({ j, plan, ahead, reason }: { j: Journey; plan: Routine; ahead?: string; reason?: string }) {
  const stage = useStage();
  const { width, scale } = useLayout();
  const { removeSnack } = useExtras();
  const { next, done, minutes: spent } = useSnack(j);
  const small = useWindowDimensions().height < heroShape.shortScreen, tight = useTight();
  const { sample } = j.data;
  const column = (width - 44) * heroShape.column, title = 'Rest day';
  const later = !!ahead && <T kind="detail" style={[s.soft, t.heroFacts]}>Next: {plan.name}, {ahead}</T>;
  const start = `Do ${plan.name} today`;
  return <View style={t.hero}>
    <View style={[t.heroTop, small && t.heroTopShort, tight && t.heroTopTight]}>
      <Art move={sample ? { movement: next.movement, name: moveName(next.movement) } : plan.moves[0]} />
      <View style={{ width: column }}>
        <T kind="display" testID="session" style={nameFace(title, column, scale, tight || small)}>{title}</T>
        {!sample ? <T kind="label" style={t.heroFacts}>{plan.name} is ready if you want it.</T>
          : done.length ? <View style={t.heroDone}>
            <Icon name="check" size={18} tint={deep.honey} />
            <T kind="label" accessibilityLiveRegion="polite">{spent} min done{tight ? '' : ' today'}</T>
            <Quiet label="Undo" spoken={`Undo ${done[done.length - 1].name}`} onPress={() => removeSnack(done[done.length - 1].id)} />
          </View> : <T kind="label" style={[!tight && t.factsTop, t.heroFacts]}>{next.name}, {next.minutes} min</T>}
        {later}
      </View>
    </View>
    {!sample ? <Action kind="secondary" icon="play" label={start} testID="primary" reason={reason} onPress={stage.start} style={t.heroAction} />
      : done.length ? <Action kind="secondary" icon="play" label={`Start ${next.name}`} hint={next.line} testID="primary" onPress={() => stage.play(next.id)} style={t.heroAction} />
        : <Go label="Start 5-minute snack" hint={`${next.name}. ${next.line}.`} onPress={() => stage.play(next.id)} />}
    <View style={t.heroLinks}>
      {sample ? <Quiet label={start} reason={reason} onPress={stage.start} /> : <Quiet label="See workout" onPress={() => j.select('plan')} />}
      {sample ? <Quiet label="Other snacks" onPress={stage.snack} />
        : !!j.beginBlock && plan.minutes > 5 && <Quiet icon="short" label="Try a 5 min block" reason={pending(j.data)} onPress={() => j.go('shorten')} />}
    </View>
  </View>;
}

/** Today's workout: what it is, how long it takes and one large way to start it. */
export function Hero({ j, plan }: { j: Journey; plan: Routine }) {
  const stage = useStage();
  const { width, scale } = useLayout();
  const { height } = useWindowDimensions();
  const tight = useTight(), short = height < heroShape.shortScreen;
  const { data, week } = j;
  const { sample, prefs } = data;
  const session = data.paused ?? data.active;
  const day = week.days.find(item => item.today);
  const schedule = data.schedule?.value;
  const reason = pending(data) ?? (data.historyLoading ? 'Checking your workout history.'
    : !plan.moves.length ? 'Choose a plan with exercises first.' : undefined);
  const column = (width - 44) * heroShape.column;
  const top = [t.heroTop, short && t.heroTopShort, tight && t.heroTopTight];

  if (session) {
    const next = plan.moves.find(move => session.sets.filter(set => set.key === move.key).length < move.sets);
    const started = next && session.sets.some(set => set.key === next.key) ? nextDraft(session, next) : null;
    const detail = next && (started ? `Set ${started.number} of ${next.sets} · ${entryText(started.draft, prefs.unit)}` : targetText(next, prefs.unit)).replace(/ (\S+)$/, '\u00a0$1');
    const total = plan.moves.reduce((sum, move) => sum + move.sets, 0);
    const title = next?.name ?? 'All sets logged';
    // The steps need room of their own, so the person stands a little smaller here.
    return <View style={t.hero}>
      <View style={[t.heroTop, t.heroTopShort, tight && t.heroTopTight]}>
        <Art move={next ?? plan.moves[plan.moves.length - 1]} small />
        <View style={{ width: column }}>
          <T kind="label" testID="session" style={[s.honey, t.heroFacts]}>{plan.name}, in progress</T>
          <T kind="display" style={nameFace(title, column, scale, tight || short)}>{title}</T>
          <T kind="label" style={[s.top8, t.heroFacts]}>{detail ?? 'Open it to finish.'}</T>
        </View>
      </View>
      <Steps session={session} now={next} />
      <Go label="Resume workout" onPress={j.begin} reason={reason} />
      {(!short || !sample) && <View style={t.heroLinks}>
        <T kind="label" style={[s.soft, t.heroCount]}>{session.sets.length} of {count(total, 'set')} logged</T>
        {sample ? <Quiet label="Ask the coach" icon="coach" onPress={() => stage.coach('not-working')} />
          : <Quiet label="See workout" onPress={() => j.select('plan')} />}
      </View>}
    </View>;
  }

  const saved = day?.sessions[0];
  const ahead = schedule?.days.find(row => row.status === 'planned' && row.date > schedule.today)?.date;
  const upcoming = ahead && schedule && (ahead === shift(schedule.today, 1) ? 'tomorrow' : 'on ' + dayText(ahead, { weekday: 'long' }));
  const time = schedule?.days.find(row => row.date === schedule.today)?.time;
  if (isRest(j)) return <Rest j={j} plan={plan} ahead={upcoming || undefined} reason={reason} />;
  const timed = time && time.kind !== 'any' ? 'Today · ' + timeText(time) : undefined;
  // A short phone keeps only the words that say something the button and the week do not.
  const kicker = day?.done ? 'Done for today' : timed ?? (short ? undefined : day ? 'Planned for today' : 'Your next workout');
  const follow = day?.done && upcoming ? `Next: ${plan.name}, ${upcoming}` : undefined;
  const undo = sample?.undoToday;
  const shorten = !saved && !undo && (sample || j.beginBlock) && plan.minutes > 5;
  const title = saved?.routine.name ?? plan.name;
  return <View style={t.hero}>
    <View style={top}>
      <Art move={(saved?.routine ?? plan).moves[0]} />
      <View style={{ width: column }}>
        {!!kicker && <View style={t.kicker}>
          {!!day?.done && <Icon name="check" size={18} tint={deep.honey} />}
          <T kind="label" style={s.honey}>{kicker}</T>
        </View>}
        <T kind="display" testID="session" style={nameFace(title, column, scale, tight || short)}>{title}</T>
        <T kind="label" style={[!tight && t.factsTop, t.heroFacts]}>{saved ? `${count(saved.sets.length, 'set')} · ${minutes(saved) || '<1'} min`
          : `${plan.minutes} min · ${count(plan.moves.length, 'exercise')}`}</T>
        {!!follow && !tight && <T kind="detail" style={[s.soft, t.heroFacts]}>{follow}</T>}
      </View>
    </View>
    {saved ? <Action kind="secondary" label="View workout" onPress={() => sample ? stage.history(saved.id) : j.go('detail', { session: saved })} style={t.heroAction} />
      : <Go label="Start workout" onPress={stage.start} reason={reason} />}
    <View style={t.heroLinks}>
      {saved ? <Quiet icon="play" label="Start workout" testID="primary" reason={reason} onPress={stage.start} />
        : <Quiet label="See workout" onPress={() => j.select('plan')} />}
      {!!shorten && <Quiet icon="short" label={!sample ? 'Try a 5 min block' : tight ? 'Shorten' : 'Shorten to 5 min'} spoken={sample ? 'Shorten to 5 min' : undefined} reason={pending(data)} onPress={() => j.go('shorten')} />}
      {undo && !saved && <View style={t.heroChange}>
        <News text="Shortened today" style={s.soft} />
        <Quiet label="Undo" spoken="Undo, restore today’s plan" reason={pending(data)} onPress={undo} />
      </View>}
    </View>
  </View>;
}
