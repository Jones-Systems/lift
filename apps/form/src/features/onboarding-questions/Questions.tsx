// One question on a screen. The answer replies where it was tapped, and what it changes is said there in plain words.
import { Pressable, StyleSheet, View } from 'react-native';
import { useEffect } from 'react';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Icon } from '../shared/icons';
import { Arrive, Say, Set, useLook } from './look';
import {
  AGE_REPLY, AGES, AREAS, areasPhrase, buildPlan, CHECK_REPLY, CHECKS, COUNT_WORD, DAY_LETTERS, DAY_NAMES, daysPhrase, daysReply, EXPERIENCE_REPLY, EXPERIENCES,
  GOAL_REPLY, GOALS, hasNeighbours, HEART_REPLY, HEARTS, KIT, kitForPlace, MAX_DAYS, MINUTE_CHOICES, minutesReply, PART, PLACES, SPREAD, toggleKit,
  type Answers, type Area, type DayIndex, type Step,
} from './model';
import { Help, Lines, Question, ReplyLine, TextButton, Words, type OpenSource } from './parts';
import { g, motion } from './tokens';

export type Explain = (title: string, text: readonly string[]) => void;
export type QuestionProps = {
  step: Step; answers: Answers; update: (patch: Partial<Answers>) => void; onSource: OpenSource; explain: Explain; onUrgent: () => void;
  onPlace: (top: number, bottom: number) => void; onLean: (lean: number) => void;
};

export function QuestionBody(p: QuestionProps) {
  const { step, answers: a, update, onSource, explain, onPlace, onLean } = p;
  const lines = { onSource, onPlace };
  switch (step) {
    case 'read':
      return (
        <>
          <Question text="Is this comfortable to read?" note="Before the questions, let us set the page for your eyes." />
          <Lines name="Reading size" {...lines} value={a.look} onChange={(look) => update({ look })}
            options={[{ id: 'standard', title: 'Yes, leave it as it is', detail: 'The standard look' }, { id: 'clear', title: 'Larger and clearer, please', detail: 'Bigger words and darker ink' }]}
            replies={{ standard: { text: 'Good. You can change this at any time, under Answers.' }, clear: { text: 'Done, here and in every workout. You can change it back under Answers.' } }} />
        </>
      );
    case 'want':
      return (
        <>
          <Question text="What would you like to be stronger for?" />
          <Lines name="What you want" {...lines} options={GOALS} value={a.goal} replies={GOAL_REPLY}
            onChange={(goal) => { update({ goal }); onLean(GOALS.findIndex((x) => x.id === goal) - 2); }} />
        </>
      );
    case 'experience':
      return (
        <>
          <Question text="How much strength work have you done?" />
          <Lines name="Experience" {...lines} options={EXPERIENCES} value={a.experience} replies={EXPERIENCE_REPLY} onChange={(experience) => update({ experience })} />
        </>
      );
    case 'days': return <Days {...p} />;
    case 'minutes': return <MinutesQuestion {...p} />;
    case 'place': return <PlaceQuestion {...p} />;
    case 'careful': return <Careful {...p} />;
    case 'check':
      return (
        <>
          <Question text="Is any of it new, severe or getting worse?" note={`About your ${areasPhrase(a.areas)}.`} />
          <Lines name="New, severe or getting worse" {...lines} options={CHECKS} value={a.worsening} replies={CHECK_REPLY} onChange={(worsening) => update({ worsening })} />
        </>
      );
    case 'pause':
      return (
        <>
          <Set text="Let’s get that checked first." testID="q-title" />
          <Arrive index={1}><Say role="body">{`New, severe or worsening pain should be checked by a clinician before you train it. Until then, skip movements that load your ${areasPhrase(a.areas) || 'sore area'}.`}</Say></Arrive>
          <Arrive index={3}><LeftOut answers={a} /></Arrive>
          <Arrive index={4}><TextButton label="When to get urgent care" onPress={p.onUrgent} testID="q-urgent" /></Arrive>
        </>
      );
    case 'heart':
      return (
        <>
          <Question text="Do any of these apply to you?" note="A heart, kidney or metabolic condition, such as diabetes. Or chest pain, faintness or unusual breathlessness."
            help={{ label: 'Why we ask about your health', onPress: () => explain('Why we ask', ['Some people should talk with a clinician before they start. This one question tells us whether to suggest it.', 'It changes nothing else, and you can leave it out. Form does not diagnose or treat anything.']) }} />
          <Lines name="Your health" {...lines} options={HEARTS} value={a.heart} replies={HEART_REPLY} onChange={(heart) => update({ heart })} />
        </>
      );
    case 'clinician':
      return (
        <>
          <Set text="Please ask your clinician before you begin." testID="q-title" />
          <Arrive index={1}><Say role="body">One question is enough: “Is it all right for me to start light strength training?” You can show them your plan.</Say></Arrive>
          <Arrive index={2}><Say role="body">We will finish writing it now and keep it for you.</Say></Arrive>
          <Arrive index={3}><TextButton label="When to get urgent care" onPress={p.onUrgent} testID="q-urgent" /></Arrive>
        </>
      );
    case 'age':
      return (
        <>
          <Question text="How old are you?" note="It sets your rests, and whether we add balance work."
            help={{ label: 'Why we ask your age, and not your weight', onPress: () => explain('Only what the plan uses', ['Age sets how long you rest between sets, and whether each session ends with balance work. That is all.', 'We do not ask your height or weight, because your first plan does not use them. You can add them later if you want to follow them.']) }} />
          <Lines name="Age" {...lines} options={AGES} value={a.age} replies={AGE_REPLY} onChange={(age) => { update({ age }); onLean(AGES.findIndex((x) => x.id === age) - 2); }} />
        </>
      );
    default: return null;
  }
}

const sentence = (words: readonly string[]) => { const all = words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : words.join(''); return `${all.charAt(0).toUpperCase()}${all.slice(1)}.`; };

/** A number that rolls gently to its next value. */
function Numeral({ value }: { value: string }) {
  const { still } = useLook();
  const t = useSharedValue(1);
  useEffect(() => {
    if (still) { t.value = 1; return; }
    t.value = 0;
    t.value = withTiming(1, { duration: motion.numeral, easing: Easing.out(Easing.cubic) });
  }, [value, still, t]);
  const style = useAnimatedStyle(() => ({ opacity: 0.25 + 0.75 * t.value, transform: [{ translateY: (1 - t.value) * 14 }] }));
  return <Reanimated.View style={style}><Say role="numeral" testID="q-numeral">{value}</Say></Reanimated.View>;
}

function Days({ answers: a, update, onSource }: QuestionProps) {
  const look = useLook();
  const n = a.days.length;
  const set = (count: number) => update({ days: SPREAD[Math.min(MAX_DAYS, Math.max(1, count)) as 1 | 2 | 3 | 4 | 5] });
  const flip = (day: DayIndex) => {
    if (a.days.includes(day)) update({ days: a.days.filter((d) => d !== day) });
    else if (n < MAX_DAYS) update({ days: [...a.days, day].sort((x, y) => x - y) as DayIndex[] });
  };
  return (
    <>
      <Question text="How many days can you protect?" />
      <Arrive index={1} style={s.count}>
        <Round icon="minus" label="One day fewer" disabled={n <= 1} onPress={() => set(n - 1)} testID="q-days-less" />
        <View style={s.numeral} accessible accessibilityLabel={`${COUNT_WORD[n]} ${n === 1 ? 'day' : 'days'} a week`} accessibilityLiveRegion="polite"><Numeral value={String(n)} /><Say role="body" tone="soft" style={s.under}>{n === 1 ? 'day a week' : 'days a week'}</Say></View>
        <Round icon="plus" label="One day more" disabled={n >= MAX_DAYS} onPress={() => set(n + 1)} testID="q-days-more" />
      </Arrive>
      <Arrive index={2} style={s.week}>
        {DAY_LETTERS.map((letter, i) => {
          const day = i as DayIndex;
          const on = a.days.includes(day);
          return (
            <Pressable key={DAY_NAMES[i]} testID={`q-day-${i}`} accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: !on && n >= MAX_DAYS }} aria-checked={on} accessibilityLabel={DAY_NAMES[i]}
              onPress={() => flip(day)} style={({ pressed }) => [s.day, pressed && s.pressed]}>
              <View style={[s.dayMark, { backgroundColor: on ? look.fill : look.wash }]}><Say role="strong" tone={on ? 'onFill' : 'soft'} center>{letter}</Say></View>
            </Pressable>
          );
        })}
      </Arrive>
      <Arrive index={3} style={s.block}>
        <Say role="heading" live>{n ? `${daysPhrase(a.days)}${hasNeighbours(a.days) ? '. Two of these touch, so the second is lighter.' : '.'}` : 'No days yet.'}</Say>
        <ReplyLine reply={daysReply(a.days)} onSource={onSource} testID="q-reply" />
        <Say role="body" tone="soft">A missed week is fine. The plan waits, and picks up where you left it.</Say>
      </Arrive>
    </>
  );
}

function Round({ icon, label, onPress, disabled, testID }: { icon: 'minus' | 'plus'; label: string; onPress: () => void; disabled?: boolean; testID: string }) {
  const look = useLook();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.round, { backgroundColor: look.wash }, disabled && s.off, pressed && s.pressed]}>
      <Icon name={icon} size="standard" color={look.ink} />
    </Pressable>
  );
}

function MinutesQuestion({ answers: a, update, onSource, onLean }: QuestionProps) {
  const look = useLook();
  const plan = buildPlan({ ...a, minutes: a.minutes ?? 30 });
  return (
    <>
      <Question text="How long should a session be?" note="Including the time it takes to begin." />
      <Arrive index={1} style={s.lengths}>
        {MINUTE_CHOICES.map((m) => {
          const on = a.minutes === m;
          return (
            <Pressable key={m} testID={`q-minutes-${m}`} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={`${m} minutes`}
              onPress={() => { update({ minutes: m }); onLean(m === 20 ? 1 : m === 30 ? 0 : -1); }}
              style={({ pressed }) => [s.length, { backgroundColor: on ? look.fill : look.wash }, pressed && s.pressed]}>
              <Say role="numeralSmall" tone={on ? 'onFill' : 'ink'} center>{m}</Say>
              <Say role="small" tone={on ? 'onFill' : 'soft'} center>minutes</Say>
            </Pressable>
          );
        })}
      </Arrive>
      {a.minutes ? (
        <View style={s.block}>
          <ReplyLine reply={minutesReply(a.minutes, a.days.length)} onSource={onSource} testID="q-reply" />
          <Arrive key={a.minutes} index={2} style={s.tight}>
            <Say role="small" tone="soft">Every session works your</Say>
            <Say role="heading">{sentence(plan.moves.map((m) => PART[m.slot]))}</Say>
          </Arrive>
        </View>
      ) : null}
    </>
  );
}

function PlaceQuestion({ answers: a, update }: QuestionProps) {
  const plan = a.kit.length ? buildPlan(a) : null;
  const names = plan?.moves.map((m) => m.move.name) ?? [];
  return (
    <>
      <Question text="Where will you train, and with what?" />
      <Words name="Where" single options={PLACES} selected={a.place ? [a.place] : []} onToggle={(place) => update({ place, kit: kitForPlace(place, a.kit) })} />
      {a.place ? (
        <View style={s.block}>
          <Arrive><Say role="body" tone="soft">{a.place === 'home' ? 'What do you have at home?' : 'What would you like to use?'}</Say></Arrive>
          <Words name="Equipment" options={a.place === 'home' ? KIT.filter((k) => k.id !== 'machines') : KIT} selected={a.kit} onToggle={(kit) => update({ kit: toggleKit(a.kit, kit) })} />
        </View>
      ) : null}
      {plan ? (
        <View style={s.block} accessibilityLiveRegion="polite" testID="q-reply">
          <Say role="body" tone="soft">{a.kit.includes('none') ? 'Your own weight is enough to begin. Then your sessions use' : 'Then your sessions use'}</Say>
          <Arrive key={names.join()}><Say role="heading">{`${names.map((x, i) => (i ? x.toLowerCase() : x)).join(', ')}.`}</Say></Arrive>
          <Say role="body" tone="soft">You can swap any of them. People keep training when they enjoy it.</Say>
        </View>
      ) : null}
    </>
  );
}

function Careful({ answers: a, update, onSource, explain }: QuestionProps) {
  const toggle = (area: Area | 'none') => {
    if (area === 'none') { update({ areas: [], areasNone: !a.areasNone, worsening: null }); return; }
    update({ areas: a.areas.includes(area) ? a.areas.filter((x) => x !== area) : [...a.areas, area], areasNone: false, worsening: null });
  };
  const changed = a.areas.length ? buildPlan({ ...a, worsening: 'no' }).moves.filter((m) => m.changed) : [];
  return (
    <>
      <Question text="What should we be careful with?" note="Old injuries, sore spots or surgeries. This isn’t a diagnosis."
        help={{ label: 'Why we ask, and what we do with it', onPress: () => explain('Why we ask', ['So the plan can choose movements that suit you, and leave out ones that do not.', 'You can skip this. Your answer stays on this phone unless you choose to save it with your plan.']) }} />
      <Words name="Areas to be careful with" options={[...AREAS, { id: 'none' as const, title: 'Nothing right now' }]} selected={a.areasNone ? ['none' as const] : a.areas} onToggle={toggle} />
      {a.areas.length ? (
        <View style={s.block} accessibilityLiveRegion="polite" testID="q-reply">
          {changed.length ? (
            <Arrive key={changed.map((m) => m.move.id).join()} style={s.tight}>
              {changed.slice(0, 2).map((m) => (
                <View key={m.slot}><Say role="heading">{m.move.name}</Say><Say role="body" tone="soft">{m.changed}</Say></View>
              ))}
            </Arrive>
          ) : <Say role="body">Noted. You can stop or swap any movement that bothers it.</Say>}
        </View>
      ) : a.areasNone ? (
        <ReplyLine testID="q-reply" onSource={onSource} reply={{ text: 'Good. Across 378 trials, exercise programs did not raise the risk of serious harm. Small aches were somewhat more common.', source: 'harm' }} />
      ) : null}
    </>
  );
}

function LeftOut({ answers }: { answers: Answers }) {
  const plan = buildPlan(answers);
  const kept = plan.moves.map((m, i) => (i ? m.move.name.toLowerCase() : m.move.name));
  return (
    <View style={s.tight}>
      <Say role="small" tone="soft">What you can still do</Say>
      <Say role="heading">{kept.length ? `${kept.join(', ')}.` : 'We will wait until you have been seen.'}</Say>
      {plan.leftOut.length ? <Say role="body" tone="soft">{`Left out for now: ${plan.leftOut.map((x) => x.covers.toLowerCase()).join('; ')}.`}</Say> : null}
    </View>
  );
}

export { Help };

const s = StyleSheet.create({
  off: { opacity: g.off },
  pressed: { opacity: g.dim },
  block: { gap: g.s12 },
  tight: { gap: g.s4 },
  count: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: g.s24 },
  numeral: { minWidth: g.s64 + g.s40, alignItems: 'center' },
  under: { marginTop: -g.s8 },
  round: { width: g.s56, height: g.s56, borderRadius: g.s28, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { flex: 1, minHeight: g.target, alignItems: 'center', justifyContent: 'center' },
  dayMark: { width: g.s40, height: g.s40, borderRadius: g.s20, alignItems: 'center', justifyContent: 'center' },
  lengths: { flexDirection: 'row', gap: g.s10 },
  length: { flex: 1, borderRadius: g.s28, paddingTop: g.s16, paddingBottom: g.s14, minHeight: g.s64 + g.s48 },
});
