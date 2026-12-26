import { useState, type ReactNode, type RefObject } from 'react';
import { StyleSheet, View, type ScrollView } from 'react-native';
import type { Plan, Profile } from '../contract';
import type { PageContent } from '../intake/Page';
import type { Aim, EditTarget } from '../intake/Preview';
import { countLabel, type setupProgress, type Step } from '../intake/model';
import { moveWords, plural, type PacePlan } from './model';
import { BodyPicture } from './setupBody';
import { SetupFrame } from './setupFrame';
import { GoalBend, RisingLane } from './setupGoal';
import { KitFloor } from './setupKit';
import { MinuteLap } from './setupMinutes';
import { FirstWorkout, MoveStage } from './setupMoves';
import { NameField } from './setupName';
import { Room, SunScene, type Setup, type Words } from './setupParts';
import { PracticeLap, TwoSets } from './setupPractice';
import { PlanPicture } from './setupReview';
import { u } from './setup.tokens';
import { DaysPath } from './setupWeek';
import { TypeNumber } from './workout/Numbers';

type Props = {
  step: Step; content: PageContent; progress: ReturnType<typeof setupProgress>; editing: boolean; quick: boolean; playable: boolean;
  shortcut?: { label: string; testID?: string; onPress(): void }; scrollRef: RefObject<ScrollView | null>; back(): void;
  profile: Profile; plan: Plan; today: Date; update(profile: Profile): void; edit(step: EditTarget): void;
  practice: { reps: number; confirmed: boolean; change(reps: number): void; undo(): void };
  aim: Aim; setAim(aim: Aim): void; reveal(): void; openBody(): void; openAccount(): void;
};

const quietly = <Room least={u.sun.least} most={u.sun.most}>{size => <SunScene {...size} />}</Room>;

/**
 * Pace's way through setup. The intake owns the answers, the order of the questions and what every button does. Each
 * question here has its own picture and its own words.
 */
export function PaceSetup({
  step, content, progress, editing, quick, playable, shortcut, scrollRef, back, plan: shared, practice, aim, setAim, reveal, openBody, openAccount, ...rest
}: Props) {
  const { profile, update } = rest;
  // Pace always plans with its own sets, which can differ from one to the next.
  const plan = shared as PacePlan;
  const [typing, setTyping] = useState(false);
  const setup: Setup = { ...rest, plan, update: changes => update({ ...profile, ...changes }) };
  const paused = profile.avoid === 'pause';
  const name = profile.name.trim();
  const first = plan.moves[0];
  const loaded = plan.moves.find(move => move.weighted && move.kg > 0);
  const page = (): [Words, ReactNode] => {
    switch (step) {
      case 'practice': return [
        practice.confirmed ? { title: 'That’s one set', lead: 'In a workout, one tap after your last rep logs the set. This one was only for practice.' }
          : { title: 'Try a practice set', lead: 'Change the reps if you like, then log the whole set with one tap.', primary: 'Log this set', hint: `Logs ${countLabel(practice.reps, 'rep')} for this practice squat` },
        <PracticeLap {...practice} type={() => setTyping(true)} />,
      ];
      case 'sample': return [{ title: 'Two sets, side by side', lead: 'This is how your sets compare over time. Neither of these goes into your history.' }, <TwoSets reps={practice.reps} />];
      case 'goal': return [{ title: 'What matters most?', lead: name ? `Hi, ${name}. Pick one and we’ll build around it.` : 'Pick one and we’ll build around it.' }, <GoalBend {...setup} />];
      case 'experience': return [{
        title: 'Your starting point', lead: 'Think about the last few months.',
        note: paused || !first ? undefined : `You’d open with ${first.name}\n${moveWords(first, profile.unit)}`,
      }, <RisingLane {...setup} />];
      case 'equipment': return [{
        title: 'What’s within reach?', lead: 'Choose what you’ll use most often.',
        note: paused ? undefined : profile.equipment !== 'bodyweight' && !loaded ? `You’ll start without weights. Add them later and you’ll see ${profile.unit}.`
          : loaded ?? first ? `${(loaded ?? first).name}, ${moveWords(loaded ?? first, profile.unit).split(' · ')[2]}` : undefined,
      }, <KitFloor {...setup} />];
      case 'days': return [{ title: 'How many days?', lead: 'Pick a rhythm that fits. You can move days later.' }, <DaysPath {...setup} />];
      case 'minutes': return [{ title: 'How long do you have?', lead: 'Pick a time for each workout.' }, <MinuteLap {...setup} />];
      case 'avoid': return [{
        title: 'Anything to avoid?', lead: 'Pick a spot and your plan changes to suit it.', primary: editing && profile.avoid === 'none' ? undefined : 'Continue',
        note: profile.avoid === 'none' ? undefined : paused ? 'You can look around without starting a workout.' : 'Next, you’ll see the exercises before you decide.',
      }, <BodyPicture {...setup} />];
      case 'check': return [{ title: 'How do these look?', lead: `Picked with your ${profile.avoid} in mind. Tap one to see it.`, primary: 'Keep these exercises' }, <MoveStage {...setup} />];
      case 'pause': return [{ title: 'Take your time', lead: 'You can look around without starting a workout, and keep a week ready for later.', secondary: 'Change my answer', note: 'You can change this in your profile whenever you like.' }, quietly];
      case 'week': return [{
        title: paused ? 'A week for later' : 'Your next seven days', primary: editing ? undefined : 'See my plan',
        lead: !paused && plan.total ? `${plan.name}, ${plural(plan.moves.length, 'exercise')} each time` : undefined,
      }, content.children];
      case 'name': return [{ title: 'What do we call you?', lead: 'Any nickname you like.' }, <NameField name={profile.name} change={next => setup.update({ name: next })} next={content.primary?.onPress ?? back} />];
      case 'profile':
      case 'review': return [{
        title: step === 'profile' ? 'Your plan' : quick ? 'Here’s a plan to try' : 'Does this fit?',
        lead: paused ? 'Training is paused. Your week is here for later.' : step === 'profile' ? 'Tap anything to change it.' : 'Tap anything to change it. No account needed.',
        primary: step === 'profile' ? undefined : quick && playable ? 'See the workout' : 'Looks good',
      }, <PlanPicture {...setup} openBody={openBody} openAccount={openAccount} />];
      case 'ready': return playable ? [
        { title: plan.name, lead: `About ${plan.minutes} minutes · ${plural(plan.moves.length, 'exercise')} · ${plural(plan.total, 'set')}` },
        <FirstWorkout {...setup} aim={aim} setAim={setAim} reveal={reveal} />,
      ] : [{
        title: paused ? 'Training is paused' : 'No workout yet', lead: 'Have a look around. You can change your answers later.', secondary: 'Back to my plan',
        note: `${countLabel(profile.days.length, 'workout')} a week, whenever you’re ready`,
      }, quietly];
    }
  };
  const [words, body] = page();
  return (
    <View style={s.fill}>
      <SetupFrame step={step} content={content} words={words} progress={progress} back={back} shortcut={shortcut} scrollRef={scrollRef}>{body}</SetupFrame>
      {typing && step === 'practice' && (
        <TypeNumber field="reps" value={{ reps: practice.reps, kg: 0 }} unit={profile.unit} setUnit={() => {}} close={() => setTyping(false)}
          done={next => { if (next.reps) practice.change(next.reps); }} />
      )}
    </View>
  );
}

const s = StyleSheet.create({ fill: { flex: 1 } });
