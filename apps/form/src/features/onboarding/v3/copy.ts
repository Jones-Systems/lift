// Every string the v3 onboarding shows, in one place so review can read them top to bottom. Names are "workout"
// (never "session"), "this iPhone", and "Form" for the app. Nothing here claims a plan exists: only the Ready
// copy does, and it is rendered from a verified plan.
import type { CommitStage, CommitStatus } from '../commit';
import type { BlockedReason } from './route';

export const COPY = {
  welcome: {
    title: 'Step onto the mat.',
    body: 'Try one practice set, answer a few questions, and get a first plan built around your week.',
    start: 'Get started',
    signIn: 'I already have an account',
  },
  try: {
    eyebrow: 'Practice · nothing is saved',
    title: 'Try a practice set',
    body: 'Do 3 squats. Tap after each one and the figure follows.',
    bodyDone: 'That’s how you’ll log sets in Form: one tap when it’s done.',
    rep: 'Log a rep',
    done: 'Done',
    chip: 'Practice set · 3 squats',
    skip: 'Skip practice',
    announcement: 'Practice set done. 3 reps.',
    value: (reps: number) => `${reps} of 3`,
  },
  name: {
    title: 'What should we call you?',
    placeholder: 'First name',
    caption: 'This is how Form will greet you.',
  },
  goals: {
    title: (name: string) => `${name}, what do you want strength for?`,
    titleNoName: 'What do you want strength for?',
    sub: 'Pick up to three.',
    count: (n: number) => `${n} of 3 picked`,
    cap: 'You’ve picked three. Tap one to remove it first.',
    echo: (goal: string) => `${goal.charAt(0).toUpperCase()}${goal.slice(1)}.`,
  },
  experience: {
    title: 'How much have you trained?',
    details: 'Add details',
    detailsLabel: 'Anything we should know?',
    detailsCaption: 'Sent with your answers when you save your plan.',
  },
  equipment: {
    title: 'What can you train with?',
    exclusive: 'Body weight only replaces the others.',
  },
  days: {
    title: 'How many days a week?',
    option: (n: number) => `${n}`,
    optionLabel: (n: number) => `${n} days a week`,
  },
  length: {
    title: 'How long can each workout be?',
    option: (minutes: number) => `${minutes} min`,
  },
  body: {
    title: 'A few body details',
    sub: 'Optional. Skip any you’d rather not share.',
    skip: 'Skip',
    set: 'Set',
    close: 'Close',
    rather: 'Rather not say',
    fieldTitle: { age: 'Age', height: 'Height', weight: 'Weight' },
    add: 'Add',
    notShared: 'Not shared',
    feet: 'ft',
    inches: 'in',
    spokenSet: (title: string, value: string) => `${title}, ${value}`,
  },
  workAround: {
    title: 'Anything to work around?',
    sub: 'Pick any areas that hurt or need care.',
    note: 'Add a note',
    notePlaceholder: 'What happened, what still bothers you',
    noteLabel: 'Anything to add?',
    skip: 'Skip',
  },
  check: {
    title: 'Is any of it new, severe or getting worse?',
    sub: (phrase: string) => `${phrase ? `About your ${phrase}.` : 'About what you told us.'} If it is, we’ll suggest getting it checked first.`,
    no: 'No, it’s been like this a while',
    yes: 'Yes',
    unsure: 'Not sure',
  },
  pause: {
    title: 'Let’s get that checked first.',
    notice: (phrase: string) =>
      `New, severe or worsening pain should be checked by a clinician before you train it. Until then, skip movements that load your ${phrase || 'sore area'}.`,
    stays: 'This stays with your answers. Update it in Account once you’ve been seen.',
    urgent: 'When to get urgent care',
    urgentTitle: 'Get help now',
    urgentIntro: 'Stop exercising and call 911 or go to an emergency department if you have any one of these:',
    urgentFlags: [
      'Chest pain or pressure, severe or unusual shortness of breath, or fainting',
      'Sudden weakness or numbness in your face, arm or leg, or trouble speaking',
      'New numbness around your groin or buttocks, or new bladder or bowel problems',
      'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine',
      'A limb that looks deformed, or is cold, pale or numb',
    ],
    urgentNote: 'Form can’t assess symptoms. If you’re unsure, contact a clinician.',
  },
  week: {
    title: 'Here’s your week',
    sub: 'Tap a workout to move it.',
    confirm: 'Looks good',
    hint: 'Tap a workout day first to free it up.',
    eachWorkout: (minutes: number) => `Each workout · ${minutes} min`,
    rest: 'Rest',
    workout: (minutes: number) => `Workout · ${minutes} min`,
    moving: (day: string) => `Moving ${day}`,
    ribbon: (days: string) => `Your week: ${days}`,
    cellHint: 'Double-tap to move this workout.',
    pickedHint: 'Double-tap an empty day to place it.',
  },
  commit: {
    title: 'Try it for four weeks?',
    perWeek: (days: number, labels: string) => `${days} workouts a week · ${labels}`,
    span: (start: string, end: string) => `Week 1 starts ${start}. Week 4 ends ${end}.`,
    caption: 'Kept on this iPhone.',
    in: 'I’m in',
    notNow: 'Not now',
    saveFailed: 'Couldn’t keep this on this iPhone. You can still continue.',
    savePlan: 'Save my plan',
    buildPlan: 'Build my plan',
    continue: 'Continue',
  },
  building: {
    title: 'Building your plan',
    rows: {
      answers: 'Saving your answers',
      complete: 'Setting up your account',
      plan: 'Building your first plan',
      schedule: 'Adding it to your week',
    } satisfies Record<CommitStage, string>,
    skipped: { answers: 'Kept the answers already on your account.', complete: 'Account already set up.' },
    unknown: 'We couldn’t confirm this step.',
    inProgress: 'In progress',
    retry: 'Try again',
    check: 'Check again',
    edit: 'Edit answers',
    planBuilt: 'Plan built.',
    status: (label: string, status: CommitStatus | 'pending', message?: string) => {
      switch (status) {
        case 'running': return `${label}, in progress`;
        case 'done': case 'skipped': return `${label}, done`;
        case 'failed': return `${label}, failed${message ? `: ${message}` : ''}`;
        case 'unknown': return `${label}, ${message ?? 'not confirmed'}`;
        default: return `${label}, waiting`;
      }
    },
  },
  ready: {
    title: (name: string) => `${name}, your first plan is ready.`,
    more: (n: number) => `and ${n} more`,
    today: 'Go to Today',
    start: 'Start my first workout',
    starting: 'Starting your workout…',
  },
  unavailable: {
    title: (name: string) => `Your answers are saved, ${name}.`,
    body: 'We couldn’t build your first plan just now.',
    retry: 'Try again',
    make: 'Make my own plan',
    today: 'Go to Today',
  },
  existing: {
    title: (name: string) => `You already have a plan, ${name}.`,
    body: 'Your account is unchanged. The answers from this iPhone weren’t used.',
    today: 'Go to Today',
  },
  nav: { back: 'Back', skip: 'Skip', continue: 'Continue', today: 'Today' },
  /** Said next to a dimmed Continue (and as its VoiceOver hint): what one tap would make it available. */
  blocked: {
    name: 'Add your first name to continue.',
    goals: 'Pick at least one goal to continue.',
    experience: 'Pick how much you’ve trained to continue.',
    equipment: 'Pick at least one option to continue.',
    days: 'Pick how many days to continue.',
    length: 'Pick a workout length to continue.',
    check: 'Pick an answer to continue.',
    week: 'Place each workout on a day to continue.',
  } satisfies Record<BlockedReason, string>,
  draft: {
    /** A calm, non-blocking line while the device draft can't be written; it goes once a later save works. */
    unsaved: 'Couldn’t save your progress on this iPhone. You can keep going; we’ll try again.',
  },
} as const;
