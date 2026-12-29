import { type ReactNode, type RefObject } from 'react';
import { StyleSheet, View, type ScrollView } from 'react-native';
import { Icon, type IconName } from '../../features/shared/icons';
import type { Plan, Profile } from '../contract';
import type { PageContent } from '../intake/Page';
import type { Aim, EditTarget } from '../intake/Preview';
import { countLabel, isQuestion, type setupProgress, type Step } from '../intake/model';
import { p, Txt, useLarge } from './kit';
import { plural, type PacePlan } from './model';
import { BodyAnswers } from './setupBody';
import { SetupFrame } from './setupFrame';
import { GoalAnswers, StartAnswers } from './setupGoal';
import { KitAnswers } from './setupKit';
import { MinuteAnswers } from './setupMinutes';
import { FirstWorkout, MoveRows } from './setupMoves';
import { NameAnswer } from './setupName';
import { listWords, SoFar, useShort, type Setup, type Words } from './setupParts';
import { PracticeSet, TwoSets } from './setupPractice';
import { PlanReview } from './setupReview';
import { DayAnswers, DayRow } from './setupWeek';

type Props = {
  step: Step; content: PageContent; progress: ReturnType<typeof setupProgress>; editing: boolean; quick: boolean; playable: boolean;
  shortcut?: { label: string; testID?: string; onPress(): void }; scrollRef: RefObject<ScrollView | null>; back(): void;
  profile: Profile; plan: Plan; today: Date; update(profile: Profile): void; edit(step: EditTarget): void;
  practice: { reps: number; confirmed: boolean; change(reps: number): void; undo(): void };
  aim: Aim; setAim(aim: Aim): void; reveal(): void; openBody(): void; openAccount(): void;
};

const open: [IconName, string][] = [['calendar-days', 'Plan your week for later'], ['message-circle', 'Ask the coach anything'], ['users-round', 'Say hello to a group']];
/** Someone who is resting still has a week, and plenty to look at. */
function Resting({ profile, today }: Pick<Setup, 'profile' | 'today'>) {
  return (
    <>
      <View style={s.week}><DayRow profile={profile} today={today} /></View>
      <View style={s.open}>
        <Txt role="strong">Still open to you</Txt>
        {open.map(([icon, text]) => <View key={text} style={s.line}><Icon name={icon} size={p.size.iconS} color={p.theme.action} /><Txt style={s.shrink}>{text}</Txt></View>)}
      </View>
    </>
  );
}

/**
 * Pace's way through setup. The intake owns the answers, the order of the questions and what every button does. This
 * gives each question its words and its answers.
 */
export function PaceSetup({
  step, content, progress, editing, quick, playable, shortcut, scrollRef, back, plan: shared, practice, aim, setAim, reveal, openBody, openAccount, ...rest
}: Props) {
  const { profile, update } = rest;
  // Pace always plans with its own sets, which can differ from one to the next.
  const plan = shared as PacePlan;
  const setup: Setup = { ...rest, plan, update: changes => update({ ...profile, ...changes }) };
  const large = useLarge();
  const short = useShort();
  const paused = profile.avoid === 'pause';
  const name = profile.name.trim();
  const page = (): [Words, ReactNode] => {
    switch (step) {
      case 'practice': return [
        practice.confirmed ? { title: 'That’s one set', lead: 'In a workout, one tap after your last rep logs the set. This one was only for practice.' }
          : { title: 'Try a practice set', lead: 'Change the reps if you like, then log the whole set with one tap.', primary: 'Log this set', hint: `Logs ${countLabel(practice.reps, 'rep')} for this practice squat` },
        <PracticeSet {...practice} />,
      ];
      case 'sample': return [{ title: 'Two sets, side by side', lead: 'This is how your sets compare over time. Neither of these goes into your history.' }, <TwoSets reps={practice.reps} />];
      case 'goal': return [{
        title: 'What matters most?', lead: name ? `Hi, ${name}. Pick one and we’ll build around it.` : 'Pick one and we’ll build around it.',
        note: paused || !plan.total ? undefined : `Starts with ${listWords(plan.moves.map(move => move.name.toLowerCase()))}.`,
      }, <GoalAnswers {...setup} />];
      case 'experience': return [{ title: 'Your starting point', lead: 'Think about the last few months.' }, <StartAnswers {...setup} />];
      case 'equipment': return [{
        title: 'What’s within reach?', lead: 'Choose what you’ll use most often.',
        note: !paused && profile.equipment !== 'bodyweight' && !plan.moves.some(move => move.kg > 0) ? `You’ll start without weights. Add them later and you’ll see ${profile.unit}.` : undefined,
      }, <KitAnswers {...setup} />];
      case 'days': return [{ title: 'How many days?', lead: 'Pick a rhythm that fits. You can move days later.' }, <DayAnswers {...setup} />];
      case 'minutes': return [{ title: 'How long do you have?', lead: 'Pick a time for each workout.' }, <MinuteAnswers {...setup} />];
      case 'avoid': return [{
        title: 'Anything to go easy on?', lead: 'Your plan changes to suit it.', primary: editing && profile.avoid === 'none' ? undefined : 'Continue',
        note: profile.avoid === 'none' ? undefined : paused ? 'You can look around without starting a workout.' : 'Next, you’ll see the exercises before you decide.',
      }, <BodyAnswers {...setup} />];
      case 'check': return [{ title: 'How do these look?', lead: `Chosen to go easy on your ${profile.avoid}. Tap one to see it.`, primary: 'Keep these exercises' }, <MoveRows plan={plan} profile={profile} first={short ? -1 : 0} />];
      case 'pause': return [{ title: 'Take your time', lead: 'You can look around without starting a workout, and keep a week ready for later.', secondary: 'Change my answer', note: 'You can change this in your profile whenever you like.' }, <Resting {...setup} />];
      case 'week': return [{
        title: paused ? 'A week for later' : 'Your next seven days', primary: editing ? undefined : 'See my plan',
        lead: !paused && plan.total ? `${plan.name}, ${plural(plan.moves.length, 'exercise')} each time` : undefined,
      }, content.children];
      case 'name': return [{ title: 'What do we call you?', lead: 'Any nickname you like.' }, <NameAnswer name={profile.name} change={next => setup.update({ name: next })} next={content.primary?.onPress ?? back} />];
      case 'profile':
      case 'review': return [{
        title: step === 'profile' ? 'Your plan' : quick ? 'Here’s a plan to try' : 'Does this fit?',
        lead: paused ? 'Training is paused. Your week is here for later.' : step === 'profile' ? 'Tap anything to change it.' : 'Tap anything to change it. No account needed.',
        primary: step === 'profile' ? undefined : quick && playable ? 'See the workout' : 'Looks good',
      }, <PlanReview {...setup} openBody={openBody} openAccount={openAccount} />];
      case 'ready': return playable ? [
        { title: plan.name, lead: `About ${plan.minutes} minutes · ${plural(plan.moves.length, 'exercise')} · ${plural(plan.total, 'set')}` },
        <FirstWorkout {...setup} aim={aim} setAim={setAim} reveal={reveal} />,
      ] : [{
        title: paused ? 'Training is paused' : 'No workout yet', lead: 'Have a look around. You can change your answers later.', secondary: 'Back to my plan',
        note: `${countLabel(profile.days.length, 'workout')} a week, whenever you’re ready`,
      }, <Resting {...setup} />];
    }
  };
  const [words, body] = page();
  // Larger text leaves the small pictures out of two of the questions.
  const pictured = step === 'goal' || step === 'avoid' ? !large : step === 'experience' || step === 'equipment' || step === 'check' || step === 'review' || step === 'profile' ? plan.total > 0 : step === 'ready' && playable;
  return (
    <SetupFrame step={step} content={content} words={words} progress={progress} back={back} shortcut={shortcut} scrollRef={scrollRef} pictured={pictured}
      soFar={isQuestion(step) ? <SoFar profile={profile} plan={plan} /> : undefined}>{body}</SetupFrame>
  );
}

const s = StyleSheet.create({
  shrink: { flexShrink: 1 },
  week: { backgroundColor: p.theme.soft, borderRadius: p.radius.l, paddingHorizontal: p.space.xs, paddingVertical: p.space.s },
  open: { gap: p.space.m, paddingTop: p.space.s },
  line: { flexDirection: 'row', alignItems: 'center', gap: p.space.m },
});
