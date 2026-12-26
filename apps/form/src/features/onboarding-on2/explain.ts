// The short explanations behind the question-mark buttons. Words only.
// A health statement appears only with a source this repository already cites, and says no more than that source is
// recorded as supporting. Everything else is worded as what we chose, because it is.

export type Source = Readonly<{ text: string; url: string }>;
export type Explanation = Readonly<{ id: ExplainId; title: string; body: string; source?: Source; note?: string }>;
export type ExplainId =
  | 'movement' | 'goal' | 'experience' | 'restDays' | 'minutes' | 'kit' | 'care' | 'age' | 'noBody'
  | 'look' | 'muscles' | 'warmup' | 'rest' | 'account';

/** Goes under every explanation that has a source, and nowhere else. */
export const GENERAL_NOTE = 'General information, not medical advice.';

// apps/form-website/content/editorial-sites.json records this page as supporting "General adult activity
// recommendations"; articles/a-movement-week-that-fits.json words the two figures used here.
const CDC_ADULTS: Source = {
  text: 'CDC: Adult Activity: An Overview',
  url: 'https://www.cdc.gov/physical-activity-basics/guidelines/adults.html',
};
const sourced = (id: ExplainId, title: string, body: string, source: Source): Explanation => ({ id, title, body, source, note: GENERAL_NOTE });
const ours = (id: ExplainId, title: string, body: string): Explanation => ({ id, title, body });

export const EXPLAIN: Readonly<Record<ExplainId, Explanation>> = {
  movement: sourced('movement', 'Why movement matters',
    'For adults in general, the CDC suggests 150 minutes of moderate activity a week, and muscle-strengthening activity on at least two days. That’s a direction, not a starting line. You begin with what fits your week.',
    CDC_ADULTS),
  goal: ours('goal', 'What your answer changes',
    'It helps choose the moves in your plan, and for some goals how many repeats you do. The basics stay much the same for everyone. You can change it whenever you like.'),
  experience: ours('experience', 'Why we ask',
    'It decides how many sets you do, and which moves you meet first. If you’re new, most of them begin with just your body. There’s no wrong answer here.'),
  restDays: sourced('restDays', 'Why there are gaps',
    'For adults in general, the CDC suggests muscle-strengthening activity on at least two days a week. We leave a day between where we can, because that’s how we like to start. Any days you pick will work.',
    CDC_ADULTS),
  minutes: ours('minutes', 'How long is enough?',
    'Pick what you can really spare. Shorter sessions have fewer moves, not faster ones. The time includes your warm-up and your rests.'),
  kit: ours('kit', 'What if I have nothing?',
    'Then your plan uses your own body weight. We only choose moves you can do with what’s here. When you add something, your plan changes to use it.'),
  care: ours('care', 'Why we ask about sore spots',
    'So we can ease a move, or leave it out. We use it to shape your plan, and it isn’t a diagnosis. Skip it and we keep nothing, or change your answer any time.'),
  age: ours('age', 'Why we ask your age',
    'It changes two things: how long you warm up, and how long you rest between sets. That’s our choice, to start gently. You can skip it and we’ll use the usual pace.'),
  noBody: ours('noBody', 'Why we don’t ask your weight',
    'Nothing in your first plan uses your height or your weight. So we don’t ask.'),
  look: ours('look', 'Two ways to see form',
    'Easier to see has bigger words, stronger contrast and calmer movement. Everything else is the same. You can switch any time.'),
  muscles: ours('muscles', 'What lights up',
    'The warm colour shows which muscles a move uses most. It’s a guide to where you may feel it. Turn the figure to see the back.'),
  warmup: ours('warmup', 'What’s in the warm-up',
    'Easy versions of what’s coming, done slowly. We chose the length, and you can take longer.'),
  rest: ours('rest', 'Resting between sets',
    'Sit, stand or stroll. The next set waits until you say so. The time we show is a suggestion.'),
  account: ours('account', 'Do I need an account?',
    'Not to see your plan or try a move. Until you make one, your answers stay on this phone. An account keeps your plan if you change phones.'),
};
