// Sample numbers for every piece Form can show on Today or Progress. Invented, and labelled as samples on screen.
export type PieceId =
  | 'workout' | 'shoulder' | 'week' | 'walking' | 'sleep' | 'coach' | 'next' | 'last' | 'squat' | 'count' | 'balance' | 'history' | 'notes' | 'goal';

export type Chart = Readonly<{ kind: 'line' | 'bars'; values: readonly number[]; from: string; to: string }>;

export type Piece = Readonly<{
  id: PieceId;
  /** What people call it. */ name: string;
  /** The same name in the middle of a sentence. */ inline: string;
  /** Leads with a number, or with words. */ value?: string; unit?: string; words?: string;
  /** One supporting sentence. */ line: string;
  /** Shown when the piece is large or opened. */ more?: readonly (readonly [string, string])[];
  chart?: Chart;
  /** The piece as one plain sentence. */ sentence: string;
  /** Before there is anything to show. */ empty: string;
  /** Days opened in the last month, and the last time in words. */ opened: number; lastOpened: string;
}>;

export const TODAY = 'Tuesday 29 December';

export const pieces: Readonly<Record<PieceId, Piece>> = {
  workout: {
    id: 'workout', name: 'Today’s workout', inline: 'today’s workout', words: 'Lower body and shoulders', value: '40', unit: 'minutes', line: '6 movements, about 40 minutes',
    more: [['Back squat', '3 sets of 8'], ['Romanian deadlift', '3 sets of 8'], ['Overhead press', '3 sets of 10']],
    sentence: 'Lower body and shoulders, about 40 minutes.', empty: 'Your first workout. 4 movements, about 20 minutes.', opened: 13, lastOpened: 'yesterday',
  },
  shoulder: {
    id: 'shoulder', name: 'Shoulder work', inline: 'shoulder work', value: '8', unit: 'minutes', line: 'Three short movements before you lift',
    more: [['Wall slide', '2 sets of 10'], ['Band pull-apart', '2 sets of 12'], ['Side-lying raise', '2 sets of 8']],
    sentence: 'Shoulder work: three short movements, 8 minutes.', empty: 'Appears when your plan has shoulder work.', opened: 11, lastOpened: 'yesterday',
  },
  week: {
    id: 'week', name: 'This week', inline: 'this week', value: '1 of 3', unit: 'workouts done', line: 'Next: today, then Friday',
    more: [['Monday', 'Upper body, done'], ['Today', 'Lower body and shoulders'], ['Friday', 'Upper body']],
    sentence: 'One of three workouts done this week.', empty: 'Your workouts will show here day by day.', opened: 12, lastOpened: 'yesterday',
  },
  walking: {
    id: 'walking', name: 'Walking', inline: 'walking', value: '4,200', unit: 'steps so far', line: 'Most days you reach about 6,100',
    chart: { kind: 'bars', values: [5.8, 6.4, 6.1, 7.2, 5.2, 6.3, 4.2], from: 'Wed', to: 'Today' },
    sentence: 'You have walked 4,200 steps so far.', empty: 'Connect your phone’s step count to see this.', opened: 2, lastOpened: '11 December',
  },
  sleep: {
    id: 'sleep', name: 'Sleep', inline: 'sleep', value: '6 h 50', unit: 'last night', line: 'Your usual is close to 7 hours',
    sentence: 'You slept 6 hours and 50 minutes last night.', empty: 'Connect a watch or phone to see this.', opened: 0, lastOpened: '9 October',
  },
  coach: {
    id: 'coach', name: 'From Coach', inline: 'the note from Coach', words: 'Back squat felt easy on Thursday. Want to try 100 lb?', line: 'Written after Thursday’s workout',
    sentence: 'Coach asks whether you want to try 100 lb on back squat.', empty: 'Coach writes after your first workout.', opened: 6, lastOpened: 'Thursday',
  },
  next: {
    id: 'next', name: 'Coming up', inline: 'your next workout', value: 'Friday', unit: 'Upper body, 35 minutes', line: 'Then Monday, full body',
    sentence: 'Friday is upper body, 35 minutes.', empty: 'Your next workouts will show here.', opened: 3, lastOpened: '21 December',
  },
  last: {
    id: 'last', name: 'Last workout', inline: 'your last workout', value: '38', unit: 'minutes on Monday', line: 'Upper body, 14 sets',
    more: [['Bench press', '3 sets, 45 lb'], ['Bent-over row', '3 sets, 50 lb'], ['Biceps curl', '2 sets, 15 lb']],
    sentence: 'Monday was upper body: 38 minutes, 14 sets.', empty: 'Your last workout will show here.', opened: 5, lastOpened: 'yesterday',
  },
  squat: {
    id: 'squat', name: 'Back squat chart', inline: 'your back squat chart', value: '95 lb', unit: 'up from 75 in October', line: 'Three sets of 8 on Thursday',
    chart: { kind: 'line', values: [75, 75, 80, 80, 85, 90, 90, 95], from: 'October', to: 'Now' },
    sentence: 'Back squat is at 95 lb, up from 75 in October.', empty: 'Your weights will show here once you log them.', opened: 9, lastOpened: 'Thursday',
  },
  count: {
    id: 'count', name: 'Workouts each week', inline: 'workouts each week', value: '3', unit: 'last week', line: 'Three in most weeks since November',
    chart: { kind: 'bars', values: [2, 3, 2, 3, 3, 1, 3, 3], from: 'November', to: 'Last week' },
    sentence: 'You did three workouts last week.', empty: 'A mark for every week you train.', opened: 4, lastOpened: '24 December',
  },
  balance: {
    id: 'balance', name: 'Balance', inline: 'balance', value: '31 s', unit: 'on one leg', line: 'It was 22 seconds in November',
    chart: { kind: 'line', values: [22, 23, 25, 24, 28, 29, 31], from: 'November', to: 'Now' },
    sentence: 'You held your balance for 31 seconds on one leg.', empty: 'Try the one-leg stand to start this.', opened: 1, lastOpened: '2 December',
  },
  history: {
    id: 'history', name: 'Recent workouts', inline: 'recent workouts', words: 'Monday, upper body', value: '3', unit: 'in the last nine days', line: '38 minutes, 14 sets',
    more: [['Monday 28 Dec', 'Upper body, 38 min'], ['Thursday 24 Dec', 'Lower body, 41 min'], ['Monday 21 Dec', 'Full body, 36 min']],
    sentence: 'Three workouts in the last nine days.', empty: 'Finished workouts will be listed here.', opened: 12, lastOpened: 'yesterday',
  },
  notes: {
    id: 'notes', name: 'Your notes', inline: 'your notes', words: 'Warm up ten minutes before squats.', line: 'Written 3 December',
    sentence: 'Your note: warm up ten minutes before squats.', empty: 'Write yourself a note and it stays here.', opened: 1, lastOpened: '3 December',
  },
  goal: {
    id: 'goal', name: 'What you’re working toward', inline: 'what you’re working toward', words: 'Carry my own luggage up two flights of stairs', line: 'You wrote this in October',
    sentence: 'You’re working toward carrying your own luggage up two flights of stairs.', empty: 'Say what you’d like to be able to do.', opened: 2, lastOpened: '14 December',
  },
};

export const pieceIds = Object.keys(pieces) as PieceId[];

export type TabId = 'today' | 'plan' | 'coach' | 'progress' | 'history';
export const tabNames: Readonly<Record<TabId, string>> = { today: 'Today', plan: 'Plan', coach: 'Coach', progress: 'Progress', history: 'History' };
