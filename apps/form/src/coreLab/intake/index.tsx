import { tokens as v3 } from '../../features/shared/editions.tokens';
import { PlannedGrip } from '../athlete/PlannedGrip';
import { useRef, useState } from 'react';
import { AccessibilityInfo, Keyboard, Platform, type ScrollView, View } from 'react-native';
import { haptic } from '../../features/shared/motion';
import type { IntakeProps } from '../contract';
import { Type } from '../kit';
import { PaceSetup } from '../pace/setup';
import { useBackStep } from '../pace/web';
import { afterQuestion, countLabel, isQuestion, setupProgress, workoutSize, type Step } from './model';
import { Page, type PageContent } from './Page';
import { PRACTICE_REPS, Practice, SampleHistory } from './Practice';
import { Movements, PlanDetails, Review, WeeklyAim, type Aim } from './Preview';
import { questionPage } from './questions';
import { Week, WeekStrip, WeekTotal } from './Week';

export function Intake(props: IntakeProps) {
  const { design, reduced, profile, update, plan, initialStep = 'practice', finish: exit, openBody, openAccount } = props;
  const scroll = useRef<ScrollView>(null);
  const { theme } = design;
  const [path, setPath] = useState<Step[]>([initialStep]);
  const [reps, setReps] = useState(PRACTICE_REPS);
  const [practice, setPractice] = useState<'draft' | 'typing' | 'confirmed' | 'reviewed'>('draft');
  const confirmed = practice === 'confirmed' || practice === 'reviewed';
  const typing = practice === 'typing';
  const [today] = useState(() => new Date());
  const [aim, setAim] = useState<Aim>('none');
  const step = path[path.length - 1];
  const followUp = step === 'check' || step === 'pause';
  const caller = path[path.length - (followUp ? 3 : 2)];
  const editing = (step === 'week' || isQuestion(step) || followUp || step === 'name')
    && (caller === 'review' || caller === 'profile' || caller === 'week');
  const quick = initialStep === 'review';
  const paused = profile.avoid === 'pause';
  const playable = !paused && plan.total > 0 && plan.moves.length > 0;
  const summary = { profile, theme, plan, today };

  function finish(train: boolean) {
    if (playable && aim !== 'none') {
      update({ ...profile, aim: { from: Date.now(), target: aim === 'first' ? 1 : profile.days.length } });
    }
    exit(train);
  }
  function go(to: Step) {
    Keyboard.dismiss();
    if (practice === 'confirmed') setPractice('reviewed');
    setPath([...path, to]);
  }

  useBackStep(path.length - 1, back);

  // Profile changes are live and survive Back and both overlays.
  function back() {
    Keyboard.dismiss();
    if (step === 'name' && profile.name !== profile.name.trim()) update({ ...profile, name: profile.name.trim() });
    if (path.length === 1) return props.back();
    const prior = path.slice(0, -1);
    const previousStep = prior.at(-1);
    // Review can change an earlier movement preference. Never return to an
    // obsolete check or pause when walking back through that original path.
    if (previousStep === 'check' || previousStep === 'pause') {
      prior.pop();
      const branch = afterQuestion('avoid', profile.avoid);
      if (branch !== 'week') prior.push(branch);
    }
    setPath(prior);
  }

  function finishPreference() {
    if (editing) setPath(path.slice(0, -2));
    else go('week');
  }

  function confirmPractice() {
    if (typing || confirmed) return;
    setPractice('confirmed');
    haptic('success');
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(`Practice set confirmed. ${countLabel(reps, 'rep')}.`);
  }

  function undoPractice() {
    setPractice('draft');
    haptic('selection');
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility('Practice set undone. You can change the reps.');
  }

  function page(): PageContent {
    switch (step) {
      case 'practice':
        return {
          title: confirmed ? 'That’s one set.' : 'Try a practice set.',
          lead: confirmed ? 'In a workout, confirm after the last rep. This practice set won’t be saved.'
              : 'Adjust the reps if you like, then confirm the whole set in one tap.',
          hero: true,
          art: confirmed ? { kind: 'recap', count: 1, total: 1 }
            : { kind: 'practice', movement: 'squat', count: 0, total: 1 },
          children: <Practice theme={theme} reps={reps} confirmed={confirmed} typing={typing}
            change={setReps} onEditing={active => setPractice(active ? 'typing' : 'draft')} undo={undoPractice} />,
          primary: typing ? null : confirmed ? { label: 'Set up my plan', onPress: () => go('goal') }
            : { label: 'Confirm set', hint: `Confirm ${countLabel(reps, 'rep')} for this practice squat`,
              onPress: confirmPractice, testID: 'intake-confirm-set' },
          secondary: confirmed ? { label: 'See sample progress', onPress: () => go('sample') }
            : { label: 'Skip practice', onPress: () => go('goal') },
        };
      case 'sample':
        return {
          title: 'See your sets side by side.',
          lead: 'Here’s how a comparison works. Neither sample goes into your history.',
          art: { kind: 'progress', count: 2, total: 2 },
          children: <SampleHistory theme={theme} reps={reps} />,
          primary: { label: 'Set up my plan', onPress: () => go('goal') },
        };
      case 'check':
        return {
          title: 'How do these look?',
          lead: `You asked to work around your ${profile.avoid}. Tap a movement to see its cue before you decide.`,
          children: <Movements {...summary} />,
          primary: { label: 'Keep these movements', onPress: finishPreference },
          secondary: { label: 'Pause training instead', onPress: () => {
            update({ ...profile, avoid: 'pause' });
            setPath([...path.slice(0, -1), 'pause']);
          } },
        };
      case 'pause':
        return {
          title: 'Take your time.',
          lead: 'You can look around Form without starting a workout.',
          art: { kind: 'community' }, hero: true,
          children: <Type theme={theme}>Keep a schedule for later. You can change this preference in your profile.</Type>,
          primary: { label: editing ? 'Keep training paused' : 'Plan for later', onPress: finishPreference },
          secondary: { label: 'Change preference', onPress: back },
        };
      case 'week':
        return {
          title: paused ? 'A week for later' : 'Your next seven days',
          children: <Week {...summary} edit={go} change={days => update({ ...profile, days })} />,
          primary: { label: editing ? 'Done' : 'Review choices', onPress: editing ? back : () => go('review') },
        };
      case 'profile':
      case 'review': {
        const profileOnly = step === 'profile';
        return {
          quickPlan: quick,
          title: profileOnly ? 'Your profile' : quick ? 'Try a sample plan.' : 'Does this fit?',
          art: quick && playable ? { kind: 'today', movement: plan.moves[0].movement } : undefined,
          lead: paused ? 'Training is paused. Your schedule is here for later.'
            : profileOnly ? 'Edit a choice to see your plan update.'
            : quick ? 'Change any detail to make it yours. No account needed.'
            : 'Edit your choices, then preview your first workout. No account needed.',
          children: <Review {...summary} quick={quick} edit={go} openBody={openBody} openAccount={openAccount} />,
          primary: profileOnly ? { label: 'Done', onPress: back }
            : { label: quick && playable ? 'See workout' : 'Continue as guest', onPress: () => go('ready') },
        };
      }
      case 'ready': {
        const todayAction = { label: 'Go to Today', onPress: () => finish(false), testID: 'intake-today' };
        if (!playable) return {
          title: paused ? 'Training is paused.' : 'No workout yet.',
          lead: 'You can explore Today and change your choices later.',
          art: { kind: 'community' }, hero: true,
          children: <View style={{ gap: v3.space.s16 }}>
            <WeekStrip {...summary} />
            <WeekTotal {...summary} />
          </View>,
          primary: todayAction,
          secondary: { label: 'Review choices', onPress: back },
        };
        return {
          title: plan.name,
          lead: `${workoutSize(plan)} in ${plan.minutes} min`,
          art: { kind: 'ready', movement: plan.moves[0].movement },
          children: (
            <View style={{ gap: v3.space.s12 }}>
              <PlanDetails {...summary} />
              <Type theme={theme} color={theme.muted}>Tap a movement for a cue.</Type>
              <Movements {...summary} />
              <WeeklyAim theme={theme} days={profile.days.length} aim={aim} change={setAim}
                reveal={() => scroll.current?.scrollToEnd({ animated: !reduced })} />
            </View>
          ),
          primary: { label: 'Start workout', onPress: () => finish(true), testID: 'intake-start' },
          secondary: todayAction,
        };
      }
      default:
        return questionPage(step, { ...props, editing, today, next() {
          if (step === 'name') return back();
          const next = afterQuestion(step, profile.avoid);
          if (editing && next !== 'check' && next !== 'pause') back();
          else go(next);
        } });
    }
  }

  const canReview = !editing && isQuestion(step) && step !== 'avoid';
  const shortcut = canReview
    ? { label: 'Review', testID: 'intake-review-now', onPress: () => go('review') }
    : undefined;
  const progress = editing ? null : setupProgress(path, profile.avoid);
  const still = reduced || (step === 'practice' && practice === 'reviewed');
  const content = page();
  if (theme.id === 'pace') return (
    <PaceSetup step={step} content={content} progress={progress} editing={editing} quick={quick} playable={playable} shortcut={shortcut} scrollRef={scroll}
      back={back} {...summary} update={update} edit={go} practice={{ reps, confirmed, change: setReps, undo: undoPractice }}
      aim={aim} setAim={setAim} reveal={() => scroll.current?.scrollToEnd({ animated: !reduced })} openBody={openBody} openAccount={openAccount} />
  );
  return (
    <PlannedGrip move={content.art?.kind === 'ready' || content.art?.kind === 'today' ? plan.moves[0] : undefined}>
      <Page scrollRef={scroll} {...content} design={design} reduced={still} step={step} editing={editing}
        progress={progress} back={back} shortcut={shortcut} />
    </PlannedGrip>
  );
}
