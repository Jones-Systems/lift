// What the answers add up to: the starting point, the first plan with a reason for each part, keeping it, and the way
// into the first workout, which opens only after the person confirms it.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Icon } from '../shared/icons';
import { Person } from './body/Person';
import { Ahead } from './ahead';
import { useFlow } from './flow';
import { buildPlan, checkFirst, CHECKS, dateText, DAYS, flagged, isReading, list, minutesFor, moveText, nextDays, readingPays, readingText, sameDay, setText, stepAmount, thingsFor, weeksFrom, type Answers, type Move } from './model';
import { ClinicianSaid, Title } from './questions';
import { finishedWorkout, keptWorkout } from './workout';
import { gap, needle, size } from './settings';
import { Button, Chips, Help, IconButton, Opens, SourceButton, Stops, Txt, Undo, useEnv } from './ui';
import { dim } from './tokens';

/* ---------------- starting point ---------------- */

const WEEKS: readonly { id: string; title: string }[] = [{ id: '4', title: '4 weeks' }, { id: '8', title: '8 weeks' }, { id: '12', title: '12 weeks' }, { id: '0', title: 'Later' }];
const LATER: Record<NonNullable<Answers['aim']>, string> = {
  ease: 'Between now and then, watch for small things: a chair you leave without a push, a bag that feels ordinary.',
  steady: 'Between now and then, watch for small things: a sock put on standing, a curb you don’t think about.',
  strong: 'Between now and then, watch for small things: a jar, a suitcase, a weight that has become the light one.',
  active: 'Between now and then, watch for small things: the last hill of a walk, or how your legs feel the day after.',
  return: 'Between now and then, watch for small things: the movements that come back before you expect them to.',
};
const NAMES: Record<string, string> = { rise: 'rising', balance: 'standing on one leg', reach: 'raising your arms' };
export function StartingPoint() {
  const { answers, go, update } = useFlow(), plan = buildPlan(answers), { tone } = useEnv(), today = new Date(), marks = CHECKS.filter((c) => isReading(answers.checks[c.id])), then = answers.compareWeeks ? dateText(weeksFrom(today, answers.compareWeeks)) : undefined;
  return (
    <>
      <Title lead={marks.length ? `${dateText(today)}. Only you see this.` : 'No marks yet, and that is fine. Your plan begins from careful defaults, and you can add a mark any day.'}
        help={<Help title="What a mark means" testID="on16-help-mark">{['The filled dot is you, today. The open ring is the day you chose to look again. The line between them is time, not a scale.', 'There is no good or bad number here. It exists so that, later, you have something true to compare with.']}</Help>}>Your starting point</Title>
      <View style={s.marks}>
        {CHECKS.map((c) => {
          const r = answers.checks[c.id], text = isReading(r) ? readingText(c.id, r) : null, pays = text ? readingPays(c.id, plan) : null;
          return (
            <Pressable key={c.id} testID={`on16-mark-${c.id}`} accessibilityRole="button" accessibilityLabel={`${c.name}. ${text ? `${text.value} ${text.unit}, ${text.detail}. Change` : 'Not done. Add it'}`} onPress={() => go({ screen: 'checks', check: c.id, phase: 'ready' })} style={({ pressed }) => [s.markRow, pressed && { opacity: dim.plan.inline.opacity }]}>
              <View style={s.markHead}><Txt role="smallStrong" soft style={s.fill}>{c.name}</Txt><Txt role="smallStrong" color={tone.action}>{text ? 'Change' : 'Add'}</Txt></View>
              {text ? <View style={s.value}><Txt role={text.unit ? 'reading' : 'heading'} style={text.unit ? null : s.shrink}>{text.value}</Txt><Txt role="small" soft style={s.fill}>{text.unit ? `${text.unit}\n${text.detail}` : text.detail}</Txt></View> : <Txt role="small" soft>Left out for now</Txt>}
              {pays ? <Txt role="small">{pays}</Txt> : null}
            </Pressable>
          );
        })}
      </View>
      {marks.length ? (
        <View style={s.group}>
          <Txt role="strong">When would you like to compare?</Txt>
          <Ahead weeks={answers.compareWeeks} delay={160} from="Today" to={then} />
          <Chips row single label="Compare again in" testID="on16-compare" options={WEEKS} selected={[String(answers.compareWeeks)]} onToggle={(w) => update({ compareWeeks: Number(w) as Answers['compareWeeks'] })} />
          <Txt role="small" soft accessibilityLiveRegion="polite">{then ? `Around ${then}: ${marks.length === CHECKS.length ? 'the same three' : list(marks.map((c) => NAMES[c.id]))}, the same way. ${LATER[answers.aim ?? 'ease']}` : 'You can add or repeat a check-in any day.'}</Txt>
        </View>
      ) : null}
    </>
  );
}

/* ---------------- the first plan ---------------- */

const daysText = (a: Answers) => (a.days.length ? list(a.days.map((d) => DAYS.find((x) => x.id === d)!.name)) : 'No days yet');
export function Plan() {
  const { answers, update, before, undo } = useFlow(), { tone } = useEnv(), moves = buildPlan(answers), [open, setOpen] = useState<string | null>(null), [swapped, setSwapped] = useState<string | null>(null), ask = checkFirst(answers), coming = nextDays(answers.days, new Date(), 4);
  return (
    <>
      <Title lead={`${daysText(answers)}, about ${minutesFor(answers, moves)} minutes. Tap a movement to see it or change it.`}>Your first plan</Title>
      {flagged(answers) ? <View style={[s.panel, { backgroundColor: tone.notice, paddingVertical: gap.s16, gap: gap.s12 }]}>{ask ? <Txt role="small">Please talk with a clinician first. This is the gentlest version: no added weight, two sets of each and something to hold for balance.</Txt> : null}<ClinicianSaid /></View> : null}
      <View style={s.coming}>{coming.map((d, i) => <View key={d.date.toISOString()} style={s.day}><View style={[s.dayDot, { backgroundColor: i ? tone.line : tone.mark }]} /><Txt role={i ? 'small' : 'smallStrong'} soft={!!i} align="center">{DAYS.find((x) => x.id === d.day)!.short}</Txt><Txt role="small" soft align="center">{`${d.date.getMonth() + 1}/${d.date.getDate()}`}</Txt></View>)}</View>
      <View style={s.moves}>
        {moves.map((m) => <MoveRow key={m.id} move={m} open={open === m.id} onOpen={() => setOpen(open === m.id ? null : m.id)} undo={swapped === m.id && before ? () => { undo(); setSwapped(null); } : null}
          onAmount={(dir) => { update({ amounts: { ...answers.amounts, [m.key ?? m.id]: stepAmount(m, dir) } }, true); setSwapped(m.id); }}
          onSwap={() => { update({ swaps: { ...answers.swaps, [m.id]: ((answers.swaps[m.id] ?? 0) + 1) % m.options } }, true); setSwapped(m.id); }} />)}
      </View>
      <View><Txt role="small" soft>The rules behind this plan come from published research. How many repetitions you begin with is Form’s own careful choice, and you can change it in each movement.</Txt><SourceButton id="twice" label="See the main guideline" /></View>
    </>
  );
}
function MoveRow({ move, open, onOpen, onSwap, onAmount, undo }: { move: Move; open: boolean; onOpen: () => void; onSwap: () => void; onAmount: (dir: 1 | -1) => void; undo: (() => void) | null }) {
  const { answers, bringUp } = useFlow(), /* The reason is the same for all, and the notice above says it once. */ gentle = checkFirst(answers), row = useRef<View | null>(null), { tone, calm } = useEnv(), turn = useSharedValue(open ? 1 : 0);
  useEffect(() => { turn.value = calm ? (open ? 1 : 0) : withSpring(open ? 1 : 0, needle); }, [open, calm, turn]);
  const arrow = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 180}deg` }] }));
  return (
    <View ref={row} style={[s.move, { backgroundColor: open ? tone.lift : 'transparent' }, open && s.moveOpen]}>
      <Pressable testID={`on16-move-${move.id}`} accessibilityRole="button" aria-expanded={open} accessibilityLabel={`${move.name}. ${moveText(move, answers.unit)}. ${move.from}.`} onPress={() => { onOpen(); if (!open) bringUp(row.current); }} style={s.moveHead}>
        <View style={s.fill}><Txt role="heading">{move.name}</Txt><Txt role="small">{moveText(move, answers.unit)}</Txt><Txt role="small" soft>{gentle ? move.why : `${move.from}.`}</Txt></View>
        <Reanimated.View style={arrow}><Icon name="chevron-down" size={24} color={tone.soft} /></Reanimated.View>
      </Pressable>
      {undo ? <View style={s.swapped}><Txt role="small" soft style={s.fill}>Changed</Txt><Undo onPress={undo} testID="on16-undo-swap" /></View> : null}
      {open ? (
        <Opens style={s.detail}>
          <Person move={move.figure} mode={calm ? 'still' : 'play'} at={1} tone="paper" easier={move.easier} scene={move.scene} load={move.sets.some((x) => x.load !== null)} person="two" turnable reduceMotion={calm} label={`${move.name}, shown by a person`} style={s.person} />
          {gentle ? null : <Txt role="small" soft>{move.why}</Txt>}
          <View>{move.sets.map((x, i) => <View key={i} style={s.set}><Txt role="small" soft style={s.setName}>{`Set ${i + 1}`}</Txt><Txt role="smallStrong" style={s.fill}>{setText(x, answers.unit, move.pair)}</Txt></View>)}</View>
          <View style={s.amount}><Txt role="small" soft style={s.fill}>{move.sets[0].unit === 'sec' ? 'Seconds in each set' : 'Repetitions in each set'}</Txt><IconButton icon="minus" label="Fewer" onPress={() => onAmount(-1)} testID={`on16-less-${move.id}`} /><Txt role="heading" align="center" style={s.amountNumber}>{move.sets[0].amount}</Txt><IconButton icon="plus" label="More" onPress={() => onAmount(1)} testID={`on16-more-${move.id}`} /></View>
          <View style={{ gap: gap.s4 }}>{move.cues.map((c, i) => <View key={c} style={s.cue}><Txt role="smallStrong" color={tone.action}>{i + 1}</Txt><Txt role="small" style={s.fill}>{c}</Txt></View>)}</View>
          <View style={s.pair}><Button kind="soft" icon="refresh-cw" label="Swap it" onPress={onSwap} testID={`on16-swap-${move.id}`} style={[s.swap, { backgroundColor: tone.room }]} />{move.fact ? <SourceButton id={move.fact} /> : null}</View>
        </Opens>
      ) : null}
    </View>
  );
}

/* ---------------- keeping it ---------------- */

export function Keep() {
  const { answers, update } = useFlow(), { tone } = useEnv(), [asked, setAsked] = useState<string | null>(null);
  return (
    <>
      <Title lead="Nothing has left this phone so far.">Where should Form keep this?</Title>
      <Stops testID="on16-keep-where" label="Where to keep your plan" value={answers.keep ?? 'phone'} onChange={(keep) => update({ keep })} options={[
        { id: 'phone', title: 'Only on this phone', below: <Opens><Txt soft>Everything works. If you change phones, your marks and history stay behind.</Txt></Opens> },
        { id: 'account', title: 'With a free account', below: (
          <Opens style={{ gap: gap.s12 }}>
            <Txt soft>Your plan and marks follow you to a new phone.</Txt>
            <Check on={answers.healthConsent} onPress={() => update({ healthConsent: !answers.healthConsent })} testID="on16-consent" text="Also store my health answers. Without this, they stay on this phone." />
            <View style={{ gap: gap.s8 }}><Button kind="soft" label="Continue with Apple" onPress={() => setAsked('Sign in with Apple would open here.')} testID="on16-apple" /><Button kind="soft" label="Continue with email" icon="mail" onPress={() => setAsked('Email sign-up would open here.')} testID="on16-email" /></View>
            {asked ? <Txt role="small" accessibilityLiveRegion="polite">{`${asked} This is a preview, so nothing is created.`}</Txt> : null}
          </Opens>
        ) },
      ]} />
      <View style={[s.panel, { backgroundColor: tone.lift }]}><Check on={answers.reminders} onPress={() => update({ reminders: !answers.reminders })} testID="on16-reminders" text={`One reminder on ${daysText(answers)}. Rest days stay quiet.`} /></View>
    </>
  );
}
function Check({ on, onPress, text, testID }: { on: boolean; onPress: () => void; text: string; testID: string }) {
  const { tone } = useEnv();
  return <Pressable testID={testID} accessibilityRole="checkbox" aria-checked={on} accessibilityLabel={text} onPress={onPress} style={s.check}><View style={[s.checkBox, { borderColor: on ? tone.action : tone.line, backgroundColor: on ? tone.action : tone.room }]}>{on ? <Icon name="check" size={20} color={tone.onAction} /> : null}</View><Txt role="small" style={s.fill}>{text}</Txt></Pressable>;
}

/* ---------------- the first workout ---------------- */

export function Ready() {
  const { answers } = useFlow(), { tone, calm, big } = useEnv(), { height } = useWindowDimensions(), moves = buildPlan(answers), first = nextDays(answers.days, new Date(), 1)[0], kept = keptWorkout(answers), ask = checkFirst(answers), things = thingsFor(moves, answers);
  const when = !first ? 'Any day you like' : sameDay(first.date, new Date()) ? 'Today, if you like' : `${DAYS.find((d) => d.id === first.day)!.name}, ${dateText(first.date)}`, facts = `${moves.length} movements, about ${minutesFor(answers, moves)} minutes. Nothing starts until you say so.`, today = new Date(), done = finishedWorkout(), then = nextDays(answers.days, new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1), 1)[0];
  return (
    <View style={s.ready}>
      <Person move="stand" mode={calm ? 'still' : 'play'} at={0} tone="deep" person="two" turnable reduceMotion={calm} label="A person standing, at ease" style={{ height: big ? 160 : height < 620 ? 84 : height * 0.38, marginHorizontal: -size.gutter }} />
      {done ? <Title lead={`${done === 1 ? 'One set is' : `${done} sets are`} in your history. ${then ? `The next one is ${DAYS.find((d) => d.id === then.day)!.name}, ${dateText(then.date)}.` : 'The next one can be any day you like.'}`}>Your first workout is done</Title> : kept ? <Title lead={`${kept.done} of ${kept.planned} sets done. Everything you logged is still there.`}>Your workout is waiting</Title> : <Title lead={ask ? `Talk with a clinician first. It will be here when you have. ${facts}` : `${when}. ${facts}`}>{ask ? 'Your gentle first workout is ready' : 'Your first workout is ready'}</Title>}
      {kept || done ? null : <View><Txt role="smallStrong">Have ready</Txt><Txt role="small" soft>{`${things.charAt(0).toUpperCase()}${things.slice(1)}.`}</Txt></View>}
    </View>
  );
}
export function ConfirmBody() {
  const { answers } = useFlow(), { tone } = useEnv(), moves = buildPlan(answers), ask = checkFirst(answers);
  return (
    <View style={{ gap: gap.s16 }}>
      {ask ? <View style={[s.panel, { backgroundColor: tone.notice, paddingVertical: gap.s12 }]}><Txt role="small">Please talk with a clinician before you begin. This plan is kept until then.</Txt></View> : flagged(answers) ? <View style={[s.panel, { backgroundColor: tone.notice, paddingVertical: gap.s12 }]}><ClinicianSaid /></View> : null}
      <Txt soft>{`${moves.length} movements, about ${minutesFor(answers, moves)} minutes. Have ready: ${thingsFor(moves, answers)}.`}</Txt>
      <View style={{ gap: gap.s12 }}>{moves.map((m) => <View key={m.id} style={s.cue}><View style={[s.dayDot, { backgroundColor: tone.mark, marginTop: gap.s8 }]} /><View style={s.fill}><Txt role="smallStrong">{m.name}</Txt><Txt role="small" soft>{moveText(m, answers.unit)}</Txt></View></View>)}</View>
    </View>
  );
}
/** Until the person says a clinician agrees, the workout can be read but not started, and waiting is offered as plainly. */
export function ConfirmFoot({ onStart, onLater }: { onStart: () => void; onLater: () => void }) {
  const { answers, update } = useFlow(), ask = checkFirst(answers);
  return <>{ask ? <Button label="A clinician says I can go ahead" onPress={() => update({ cleared: true })} testID="on16-cleared" /> : <Button label={keptWorkout(answers) ? 'Carry on' : 'Start this workout'} onPress={onStart} testID="on16-start-workout" />}<Button kind={ask ? 'soft' : 'plain'} label="Not now" onPress={onLater} testID="on16-later" /></>;
}

const s = StyleSheet.create({
  fill: { flex: 1 }, group: { gap: gap.s12 }, marks: { gap: gap.s16 }, markRow: { gap: gap.s4, minHeight: dim.plan.markRow.minHeight }, markHead: { flexDirection: 'row', gap: gap.s12 }, value: { flexDirection: 'row', alignItems: 'center', gap: gap.s12 },
  coming: { flexDirection: 'row', gap: gap.s8 }, day: { flex: 1, alignItems: 'center', gap: dim.plan.day.gap }, dayDot: { width: dim.plan.dayDot.width, height: dim.plan.dayDot.height, borderRadius: dim.plan.dayDot.borderRadius, marginBottom: gap.s4 },
  moves: { gap: gap.s4, marginHorizontal: -gap.s16 }, move: { borderRadius: size.round, paddingHorizontal: gap.s16 }, moveOpen: { paddingBottom: gap.s16 }, moveHead: { flexDirection: 'row', alignItems: 'center', gap: gap.s12, paddingVertical: gap.s12, minHeight: dim.plan.moveHead.minHeight },
  swapped: { flexDirection: 'row', alignItems: 'center' }, detail: { gap: gap.s16 }, person: { height: dim.plan.person.height }, set: { flexDirection: 'row', flexWrap: 'wrap', gap: gap.s12, paddingVertical: gap.s4 }, setName: { minWidth: gap.s40 + gap.s12 }, cue: { flexDirection: 'row', gap: gap.s12 }, pair: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: gap.s16 }, swap: { minHeight: size.target },
  panel: { borderRadius: size.round, paddingHorizontal: gap.s20, paddingVertical: gap.s8 }, check: { flexDirection: 'row', alignItems: 'center', gap: gap.s16, minHeight: dim.plan.check.minHeight, paddingVertical: gap.s4 }, checkBox: { width: dim.plan.checkBox.width, height: dim.plan.checkBox.height, borderRadius: dim.plan.checkBox.borderRadius, borderWidth: dim.plan.checkBox.borderWidth, alignItems: 'center', justifyContent: 'center' },
  ready: { gap: gap.s16 }, shrink: { flexShrink: 1 }, amount: { flexDirection: 'row', alignItems: 'center' }, amountNumber: { minWidth: dim.plan.amountNumber.minWidth },
});
