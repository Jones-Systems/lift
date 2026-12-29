// One question on a screen. The answer replies where it was tapped, and what it changes is said there in plain words.
import { rescueFocus } from './keys';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { useEffect } from 'react';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Arrive, Say, Set, useLook } from './look';
import {
  AGE_CHANGES, AGE_REPLY, AGES, AREAS, areasPhrase, buildPlan, CHECK_REPLY, CHECKS, COUNT_WORD, DAY_LETTERS, DAY_NAMES, daysPhrase, daysReply, EXPERIENCE_REPLY, EXPERIENCES,
  GOAL_REPLY, GOALS, hasNeighbours, HEART_REPLY, HEARTS, KIT, kitForPlace, MAX_DAYS, mainCount, MINUTE_CHOICES, minutesReply, PART, PLACES, stepDays, toggleKit,
  type Answers, type Area, type DayIndex, type Step,
} from './model';
import { Help, Lines, Question, ReplyLine, TextButton, Words, type OpenSource, Glyph } from './parts';
import { color, faces, g, motion } from './tokens';

export type Explain = (title: string, text: readonly string[]) => void;
export type QuestionProps = {
  step: Step; answers: Answers; update: (patch: Partial<Answers>) => void; onSource: OpenSource; explain: Explain; onUrgent: () => void;
  onPlace: (top: number, bottom: number) => void; onLean: (lean: number) => void;
};

const OTHER_REPLY = { text: 'Please have it looked at first. We cannot tell what loads it, so your plan waits until then.' };

export function QuestionBody(p: QuestionProps) {
  const { step, answers: a, update, onSource, explain, onPlace, onLean } = p;
  const lines = { onSource, onPlace };
  const look = useLook();
  switch (step) {
    case 'read':
      return (
        <>
          <Question text="Is this comfortable to read?" note="Before the questions, let us set the page for your eyes." />
          <Lines name="Reading size" {...lines} value={a.look} onChange={(look) => update({ look })}
            options={[{ id: 'standard', title: 'Yes, leave it as it is', detail: 'The standard look' }, { id: 'clear', title: 'Larger and clearer, please', detail: 'Bigger words and darker ink' }]}
            specimen={{ clear: { fontFamily: faces[look.face].clearText, fontSize: g.specimen, lineHeight: g.specimen * 1.2, color: color.inkClear } }}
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
          <Lines name="New, severe or getting worse" {...lines} options={CHECKS} value={a.worsening} replies={a.areas.includes('other') ? { ...CHECK_REPLY, yes: OTHER_REPLY, unsure: OTHER_REPLY } : a.areas.some((x) => x === 'knee' || x === 'hip') ? { ...CHECK_REPLY, no: { ...CHECK_REPLY.no, source: 'osteo' } } : CHECK_REPLY} onChange={(worsening) => update({ worsening })} />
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
          <View style={s.ages} accessibilityRole="radiogroup" accessibilityLabel="Age">
            {AGES.filter((x) => x.id !== 'private').map((x, i) => {
              const on = a.age === x.id;
              return (
                <Arrive key={x.id} index={i} style={look.reading > 1.5 ? s.ageWide : s.age}>
                  <Pressable testID={`q-${x.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={`${x.title}. ${x.detail}`}
                    onPress={() => { update({ age: x.id }); onLean(i - 1); }} style={({ pressed }) => [s.ageTile, { backgroundColor: on ? look.fill : look.wash }, pressed && s.pressed]}>
                    <Say role={look.reading > 1.5 ? 'answer' : 'passage'} tone={on ? 'onFill' : 'ink'} center>{x.title}</Say>
                  </Pressable>
                </Arrive>
              );
            })}
          </View>
          {a.age ? (
            <Arrive soon key={a.age} style={s.tight} onPlace={(y, h) => onPlace(y, y + h)}>
              <Say role="heading">{AGE_CHANGES[a.age]}</Say>
              <ReplyLine reply={AGE_REPLY[a.age]} onSource={onSource} testID="q-reply" />
            </Arrive>
          ) : null}
        </>
      );
    default: return null;
  }
}

const placed = (onPlace: QuestionProps['onPlace']) => (e: LayoutChangeEvent) => onPlace(e.nativeEvent.layout.y, e.nativeEvent.layout.y + e.nativeEvent.layout.height);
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
  const step = (by: 1 | -1) => { update({ days: stepDays(a.days, by) }); rescueFocus(by === 1 ? 'q-days-less' : 'q-days-more'); };
  const flip = (day: DayIndex) => {
    if (a.days.includes(day)) update({ days: a.days.filter((d) => d !== day) });
    else if (n < MAX_DAYS) update({ days: [...a.days, day].sort((x, y) => x - y) as DayIndex[] });
  };
  return (
    <>
      <Question text="How many days can you train?" />
      <Arrive index={1} style={s.count}>
        <Round icon="minus" label="One day fewer" disabled={n <= 1} onPress={() => step(-1)} testID="q-days-less" />
        <View style={s.numeral} accessible accessibilityLabel={`${COUNT_WORD[n]} ${n === 1 ? 'day' : 'days'} a week`} accessibilityLiveRegion="polite"><Numeral value={String(n)} /></View>
        <Round icon="plus" label="One day more" disabled={n >= MAX_DAYS} onPress={() => step(1)} testID="q-days-more" />
      </Arrive>
      <Arrive index={1} style={s.under}><Say role="body" tone="soft" center>{n === 1 ? 'day a week' : 'days a week'}</Say></Arrive>
      <Arrive index={2} style={[s.week, look.narrow && s.weekNarrow]}>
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
        <Say role="heading" live>{n ? `${daysPhrase(a.days)}.` : 'No days yet.'}</Say>
        <ReplyLine reply={daysReply(a.days)} onSource={onSource} testID="q-reply" />
        {hasNeighbours(a.days) ? <Say role="body">Some of these touch. A day between them gives you more time to recover.</Say> : null}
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
      <Glyph name={icon} size="standard" color={look.ink} />
    </Pressable>
  );
}

function MinutesQuestion({ answers: a, update, onSource, onLean }: QuestionProps) {
  const look = useLook();
  const plan = buildPlan({ ...a, minutes: a.minutes ?? 30 });
  return (
    <>
      <Question text="How long should a session be?" note="From the first set to the last." />
      <Arrive index={1} style={[s.lengths, look.reading > g.footScrollsFrom && s.lengthsTall]}>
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
          <Arrive key={a.minutes} soon style={s.tight}>
            <Say role="small" tone="soft">Every session works</Say>
            <Say role="heading">{sentence(plan.moves.map((m) => PART[m.slot]).filter((x, i, all) => all.indexOf(x) === i))}</Say>
          </Arrive>
          <ReplyLine reply={minutesReply(a.minutes, a.days.length, mainCount(plan))} onSource={onSource} testID="q-reply" />
        </View>
      ) : <Arrive index={4}><Say role="body" tone="soft">Twenty minutes holds four movements. Thirty holds five, and forty-five holds seven.</Say></Arrive>}
    </>
  );
}

function PlaceQuestion({ answers: a, update, onPlace }: QuestionProps) {
  const plan = a.kit.length ? buildPlan(a) : null;
  const names = plan?.moves.map((m) => m.move.name) ?? [];
  return (
    <>
      <Question text="Where will you train, and with what?" />
      <Words name="Where" single options={PLACES} selected={a.place ? [a.place] : []} onToggle={(place) => update({ place, kit: kitForPlace(place, a.kit, a.place) })} />
      {a.place ? (
        <View style={s.block}>
          <Arrive><Say role="body" tone="soft">{a.place === 'home' ? 'What do you have at home?' : 'What would you like to use?'}</Say></Arrive>
          <Words name="Equipment" options={a.place === 'home' ? KIT.filter((k) => k.id !== 'machines') : KIT} selected={a.kit} onToggle={(kit) => update({ kit: toggleKit(a.kit, kit) })} />
        </View>
      ) : null}
      {plan ? (
        <View style={s.block} accessibilityLiveRegion="polite" testID="q-reply" onLayout={placed(onPlace)}>
          <Say role="body" tone="soft">{a.kit.includes('none') ? 'Your own weight is enough to begin. Your sessions use' : 'Your sessions use'}</Say>
          <Arrive key={names.join()}><Say role="heading">{`${names.map((x, i) => (i ? x.toLowerCase() : x)).join(', ')}.`}</Say></Arrive>
          <Say role="body" tone="soft">You can swap any of these on your plan.</Say>
        </View>
      ) : a.place ? null : <Arrive index={4}><Say role="body" tone="soft">Every part of your plan has a version that needs no equipment at all.</Say></Arrive>}
    </>
  );
}

function Careful({ answers: a, update, onSource, explain, onPlace }: QuestionProps) {
  const toggle = (area: Area | 'none') => {
    if (area === 'none') { update({ areas: [], areasNone: !a.areasNone, areasSkipped: false, worsening: null }); return; }
    update({ areas: a.areas.includes(area) ? a.areas.filter((x) => x !== area) : [...a.areas, area], areasNone: false, areasSkipped: false, worsening: null });
  };
  const changed = a.areas.length ? buildPlan({ ...a, worsening: 'no' }).moves.filter((m) => m.changed) : [];
  return (
    <>
      <Question text="What should we be careful with?" note="Old injuries, sore spots or surgeries. This isn’t a diagnosis."
        help={{ label: 'Why we ask, and what we do with it', onPress: () => explain('Why we ask', ['So the plan can choose movements that suit you, and leave out ones that do not.', 'You can skip this. Your answer stays on this phone unless you choose to save it with your plan.']) }} />
      <Words name="Areas to be careful with" options={[...AREAS, { id: 'none' as const, title: 'Nothing right now' }]} selected={a.areasNone ? ['none' as const] : a.areas} onToggle={toggle} />
      {a.areas.length ? (
        <View style={s.block} accessibilityLiveRegion="polite" testID="q-reply" onLayout={placed(onPlace)}>
          {changed.length ? (
            <Arrive key={changed.map((m) => m.move.id).join()} style={s.tight}>
              {changed.slice(0, 2).map((m) => (
                <View key={m.slot}><Say role="heading">{m.move.name}</Say><Say role="body" tone="soft">{m.changed}</Say></View>
              ))}
            </Arrive>
          ) : <Say role="body">Noted. You can stop or swap any movement that bothers it.</Say>}
        </View>
      ) : a.areasNone ? (
        <ReplyLine testID="q-reply" onSource={onSource} reply={{ text: 'Good. If something comes up later, you can add it under Answers.' }} />
      ) : null}
    </>
  );
}

function LeftOut({ answers }: { answers: Answers }) {
  const plan = buildPlan(answers);
  if (plan.wait) {
    return <Say role="heading">{answers.areas.includes('other') ? 'We do not know what loads this, so your plan waits until you have asked someone.' : 'Too little is left for a workout, so your plan waits until you have been seen.'}</Say>;
  }
  const kept = plan.moves.map((m, i) => (i ? m.move.name.toLowerCase() : m.move.name));
  return (
    <View style={s.tight}>
      <Say role="small" tone="soft">What you can still do</Say>
      <Say role="heading">{`${kept.join(', ')}.`}</Say>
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
  under: { marginTop: -g.s28 },
  round: { width: g.s56, height: g.s56, borderRadius: g.s28, alignItems: 'center', justifyContent: 'center' },
  weekNarrow: { marginHorizontal: -g.s12 },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { flex: 1, minHeight: g.target, alignItems: 'center', justifyContent: 'center' },
  dayMark: { width: g.s40, height: g.s40, borderRadius: g.s20, alignItems: 'center', justifyContent: 'center' },
  ages: { flexDirection: 'row', flexWrap: 'wrap', gap: g.s10 },
  age: { width: g.half, flexGrow: 1 },
  ageWide: { width: g.full },
  ageTile: { minHeight: g.s64 + g.s20, borderRadius: g.s28, paddingHorizontal: g.s10, alignItems: 'center', justifyContent: 'center' },
  lengths: { flexDirection: 'row', gap: g.s10 },
  lengthsTall: { flexDirection: 'column' },
  length: { flex: 1, borderRadius: g.s28, paddingTop: g.s16, paddingBottom: g.s14, minHeight: g.s64 + g.s48 },
});
