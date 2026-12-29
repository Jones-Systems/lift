// Questions about what has been done, answered from the same training log the Progress page adds up, so the coach
// and the charts can never say two different things. Everything else goes to `readRequest`.
import { gymRequest } from './gym';
import { readRequest, type AppState, type Intent, type IntentId, type PageId, type Reply } from './model';
import { bucketsOf, entriesOf, grouped, headlineOf, valueOf, weekEntries, WEEKS, type Bucket } from './pages/progressModel';
import { restingAfter } from './pages/workoutRest';

const CARING: readonly IntentId[] = ['unwell', 'help', 'sore', 'health', 'family', 'hurt-elsewhere', 'pause', 'no-change'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const kilos = (bucket: Bucket) => `${grouped(valueOf(bucket.sum, 'all'))} kg`;
const workouts = (bucket: Bucket) => `${bucket.sum.workouts} workout${bucket.sum.workouts === 1 ? '' : 's'}`;
const said = (headline: string, why: string, offers: readonly IntentId[]): Reply => ({ looking: [], lookingSay: 'Looking at your training', steps: [], headline, why, offers });

const ASKS = /^(what|when|why|how|which|who|where|should|is|are|am|does|did|will|have|has)\b/i;

type Fact = (app: AppState) => Reply;
const FACTS: readonly (readonly [RegExp, Fact])[] = [
  [/calorie|\bkcal|burn(ed|ing|t)?\b/i, () => said('I don’t count calories.', 'They’re only ever a guess. I can show you your minutes and the weight you’ve lifted.', ['my-week', 'my-month'])],
  [/how many (workouts|sessions|times).*week|what did i do (last|this) week|how was last week|(show|see) (me )?last week/i, (app) => {
    const all = bucketsOf(app, 'week');
    const [last, now] = all.slice(-2);
    return said(`Last week: ${workouts(last)}, ${kilos(last)}.`, `This week so far: ${workouts(now)}, ${kilos(now)}.`, ['open-history', 'my-week']);
  }],
  [/how many (workouts|sessions|times)|how (much|many).*(lift|kilos?|kg|weight).*(total|altogether|ever|this year|so far|overall|since)|how (much|many) (have|did) i (lift|train|do|done)/i, (app) => {
    const all = bucketsOf(app, 'lifetime');
    const total = all[all.length - 1];
    return said(`${workouts(total)} and ${kilos(total)} so far.`, 'That’s everything since you started in February.', ['my-month', 'open-history']);
  }],
  [/getting (any )?(stronger|fitter|better)|(am i|i.?m) (improving|progressing|making progress)|any (better|stronger)/i, (app) => {
    const squats = (week: number) => weekEntries(entriesOf(app), week).flatMap((entry) => entry.moves).filter((item) => item.move === 'dumbbell-squat').flatMap((item) => item.sets.map((set) => set.kg ?? 0));
    const weeks = Array.from({ length: WEEKS }, (_unused, week) => Math.max(0, ...squats(week))).filter((kg) => kg > 0);
    const [from, to] = [weeks[0] ?? 0, weeks[weeks.length - 1] ?? 0];
    return to > from ? said('Yes, you are.', `Your squats have gone from ${from} kg to ${to} kg in six weeks.`, ['just-squats', 'my-month']) : said('You’re holding steady.', `Your squats are at ${to} kg, the same as six weeks ago.`, ['just-squats', 'my-month']);
  }],
  [/^(why|how come|what).*(number|weight|total|chart|graph|bar|progress)s?\b.*(down|drop|fall|fell|lower|less)/i, (app) => {
    const months = bucketsOf(app, 'month');
    const { fact } = headlineOf(app, months, 'month', 'all', months.length - 1);
    return said('This month has only just begun.', `So far you’ve lifted ${fact.charAt(0).toLowerCase()}${fact.slice(1)}`, ['my-month', 'my-week']);
  }],
];

/** "Show me September": that month in words, with the months on the chart. */
function monthFact(words: string): Intent | null {
  const name = MONTHS.find((month) => new RegExp(`\\b${month}\\b`, 'i').test(words) && (month !== 'May' || /\b([Ii]n|[Ss]how|[Ss]ee|[Hh]ow|[Ff]or)\b.*\bMay\b/.test(words)));
  if (!name) return null;
  return {
    id: 'fact', page: 'progress', say: '', opener: '', match: /$^/,
    reply: (app) => {
      const month = bucketsOf(app, 'month').find((item) => item.words.startsWith(name));
      if (!month) return said(`I don’t have ${name} yet.`, 'Your months start in February and run up to October.', ['my-month', 'open-history']);
      const headline = `${month.words}: ${kilos(month)}.`;
      const why = `${workouts(month)} on ${month.sum.days} active days. Tap its bar to see more.`;
      if (app.progress.range === 'month' && app.progress.lift === 'all') return said(headline, why, ['my-week', 'open-history']);
      return {
        looking: ['chart'], lookingSay: 'Opening your months', headline, why, view: 'Back to the chart before', mark: 'Coach opened your months', undoneSay: 'Back to where you were.',
        steps: [{ target: 'chart', say: 'Opening your months', apply: (now) => ({ ...now, progress: { range: 'month', lift: 'all' } }) }],
        undo: (now, before) => ({ ...now, progress: before.progress }),
      };
    },
  };
}

/** What someone has asked for, in their own words. How they feel always comes first, then facts, then changes. */
export function understand(words: string, page: PageId, app: AppState, offered: readonly IntentId[]): Intent {
  const request = readRequest(words, page, app, offered);
  if (CARING.includes(request.id)) return request;
  // A question is answered; anything else about the set in hand is done.
  const gym = ASKS.test(words) ? null : gymRequest(words, app, app.workout.status === 'active' ? restingAfter() : null);
  if (gym) return gym;
  const found = FACTS.find(([asks]) => asks.test(words));
  if (found) return { id: 'fact', page: null, say: '', opener: '', match: /$^/, reply: found[1] };
  return monthFact(words) ?? request;
}
