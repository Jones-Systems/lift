// The question pages. One question each, big paper answers, no typing needed.
import { StyleSheet, TextInput, View } from 'react-native';
import { AnswerCard, Chip, T, useBook } from '../kit';
import {
  AGES, DAY_KEYS, DAY_NAMES, defaults, EXPERIENCES, GEAR, GOALS, LIFTS, PLACES, TIMES, toggleDay, toggleGear, toggleGoal, weekAdvice,
  type Gear,
} from '../model';
import { Sticker } from '../stickers';
import { cut, face, geo, paint, sp, type } from '../tokens';
import type { PageProps } from './index';

export function Question({ title, note }: { title: string; note?: string }) {
  return (
    <View style={s.question}>
      <T role="display" accessibilityRole="header">{title}</T>
      {note ? <T role="body" tone="soft">{note}</T> : null}
    </View>
  );
}

export function WelcomePage(_: PageProps) {
  return <T role="body">Eight short questions, about three minutes, and one small reason with each. At the end there’s a first plan that’s yours. Nothing starts until you say so.</T>;
}

export function GoalPage({ answers, update }: PageProps) {
  const { large } = useBook();
  return (
    <>
      <Question title="What should feel easier?" note="Choose up to three." />
      <View style={large ? s.stack : s.grid}>
        {GOALS.map((goal, i) => (
          <AnswerCard key={goal.id} index={i} multi title={goal.title} on={answers.goals.includes(goal.id)} testID={`why-goal-${goal.id}`}
            art={<Sticker id={goal.id} size={44} />} onPress={() => update({ goals: toggleGoal(answers.goals, goal.id) })} style={large ? null : s.half} />
        ))}
      </View>
    </>
  );
}

export function ExperiencePage({ answers, update }: PageProps) {
  return (
    <>
      <Question title="How much strength training have you done?" />
      <View style={s.stack} accessibilityRole="radiogroup">
        {EXPERIENCES.map((item, i) => (
          <AnswerCard key={item.id} index={i} title={item.title} detail={item.detail} on={answers.experience === item.id}
            testID={`why-experience-${item.id}`} onPress={() => update({ experience: item.id })} />
        ))}
      </View>
    </>
  );
}

export function YouPage({ answers, update }: PageProps) {
  const book = useBook();
  return (
    <>
      <Question title="What can you lift comfortably today?" />
      <View style={book.large ? s.stack : s.row} accessibilityRole="radiogroup">
        {LIFTS.map((item, i) => (
          <AnswerCard key={item.id} index={i} layout={book.large ? 'row' : 'tile'} title={item.title} detail={item.detail} on={answers.lift === item.id}
            testID={`why-lift-${item.id}`} art={<Sticker id={item.id} size={48} />} onPress={() => update({ lift: item.id })} />
        ))}
      </View>
      <View style={s.group}>
        <T role="strong">Your age, if you like</T>
        <T role="small" tone="soft">Only used to set how long your first rests are. Only you and your coach see it.</T>
        <View style={s.chips}>{AGES.map((item, i) => <Chip key={item.id} index={i} multi={false} label={item.label} on={answers.age === item.id} testID={`why-age-${item.id}`} onPress={() => update({ age: answers.age === item.id ? null : item.id })} />)}</View>
      </View>
      <View style={s.group}>
        <T role="strong">What should your coach call you?</T>
        <TextInput value={answers.name} onChangeText={(name) => update({ name })} placeholder="Name or nickname, optional" placeholderTextColor={book.soft} maxLength={100}
          autoComplete="given-name" accessibilityLabel="What should your coach call you? Optional" testID="why-name"
          style={[s.input, cut.a, { color: book.ink, borderColor: book.line, fontSize: type.body.fontSize * book.scale }]} />
      </View>
      <T role="small" tone="soft">We don’t ask your height or weight here, because your first plan doesn’t use them.</T>
    </>
  );
}

export function GearPage({ answers, update }: PageProps) {
  const list = GEAR.filter((item) => (answers.place === 'home' ? item.id !== 'machines' && item.id !== 'barbell' : true));
  const pickGear = (id: Gear) => update({ gear: toggleGear(answers.gear, id) });
  return (
    <>
      <Question title="Where will you move, and with what?" />
      <View style={s.chips} accessibilityRole="radiogroup">
        {PLACES.map((item, i) => <Chip key={item.id} index={i} multi={false} label={item.title} on={answers.place === item.id} art={<Sticker id={item.id} size={26} />} testID={`why-place-${item.id}`}
          onPress={() => update({ place: item.id, ...(item.id === 'home' ? { gear: answers.gear.filter((g) => g !== 'machines' && g !== 'barbell') } : null) })} />)}
      </View>
      <View style={s.grid}>
        {list.map((item, i) => <AnswerCard key={item.id} index={i} multi title={item.label} on={answers.gear.includes(item.id)} testID={`why-gear-${item.id}`}
          art={<Sticker id={item.id} size={40} />} onPress={() => pickGear(item.id)} style={s.half} />)}
      </View>
    </>
  );
}

export function WeekPage({ answers, update }: PageProps) {
  const { large } = useBook();
  return (
    <>
      <Question title="Which days suit you?" />
      <View style={s.chips}>
        {DAY_KEYS.map((day, i) => <Chip key={day} index={i} label={large ? DAY_NAMES[day] : DAY_NAMES[day].slice(0, 3)} on={answers.days.includes(day)} testID={`why-day-${day}`}
          onPress={() => update({ days: toggleDay(answers.days, day) })} />)}
      </View>
      <T accessibilityLiveRegion="polite" testID="why-week-advice">{weekAdvice(answers.days)}</T>
    </>
  );
}

export function TimePage({ answers, update }: PageProps) {
  const { large } = useBook();
  return (
    <>
      <Question title="How long feels right?" note="Minutes for one workout, rests included." />
      <View style={large ? s.stack : s.row} accessibilityRole="radiogroup">
        {TIMES.map((item, i) => <AnswerCard key={item.id} index={i} layout={large ? 'row' : 'tile'} title={`${item.title} minutes`} detail={item.detail} on={answers.minutes === item.id}
          testID={`why-time-${item.id}`} onPress={() => update({ minutes: item.id })} />)}
      </View>
    </>
  );
}

export function LookPage({ answers, update }: PageProps) {
  const { gear } = defaults(answers);
  void gear;
  return (
    <>
      <Question title="Which is easier to read?" note="Tap one and the whole app changes with you." />
      <View style={s.stack} accessibilityRole="radiogroup">
        <AnswerCard index={0} title="Standard look" detail="Colourful pages, picture-book headings." on={answers.look === 'standard'} testID="why-look-standard" onPress={() => update({ look: 'standard' })} />
        <AnswerCard index={1} title="Easier to see" detail="Bigger, plainer words, white pages and darker outlines." on={answers.look === 'easy'} testID="why-look-easy" onPress={() => update({ look: 'easy' })} />
      </View>
    </>
  );
}

const s = StyleSheet.create({
  question: { gap: sp.s4 },
  stack: { gap: sp.s10 },
  row: { flexDirection: 'row', gap: sp.s8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s10 },
  half: { flexGrow: 1, flexBasis: '46%' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8 },
  group: { gap: sp.s6, paddingTop: sp.s4 },
  input: { minHeight: geo.tap + sp.s4, backgroundColor: paint.white, borderWidth: geo.hair, paddingHorizontal: sp.s16, fontFamily: face.body },
});
