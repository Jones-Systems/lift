import type { Glyph } from '../paper/Icon';
import type { Route } from '../contract';
import { articles } from './articles.generated';
import { care, isUrgent, mentionsPain } from './care';
import { lookup, type Found } from './lookup';
import { movementById, movements, plain } from './movements';
import { notes } from './notes';

export type Way = { label: string; icon: Glyph; route: Route };
export type Reply = {
  text: string; found?: Found[]; ways?: Way[];
  /** Asked in the middle of a workout, this can act on it: stop, or change the movement. */ act?: 'urgent' | 'stop' | 'change';
  /** What to say in the middle of a workout instead. */ during?: string;
};

const people = (...ids: string[]): Found[] => ids.map(id => ({ key: id, title: movementById[id].name, about: '', item: movementById[id], icon: 'library', route: { screen: 'movement', id } }));
const article = (label: string, id: string): Way => ({ label, icon: 'learn', route: { screen: 'article', id } });
const injury: Way = { label: 'Returning after an injury', icon: 'learn', route: { screen: 'learn', id: 'quick', note: 'Returning after an injury' } };
const change: Way = { label: 'Change my workout', icon: 'workout', route: { screen: 'workout' } };
const gentle: Way = { label: 'See gentle movements', icon: 'library', route: { screen: 'library', level: 1 } };
const all: Way = { label: 'See all movements', icon: 'library', route: { screen: 'library' } };

const settings: Way = { label: 'Settings', icon: 'settings', route: { screen: 'settings' } };

/** In a workout, "not feeling well" is about stopping, never about another exercise. */
const stopFirst = 'Stop here if that feels right. Your plan will wait. If you have chest pain, trouble breathing or feel faint, call your local emergency number now.';
const unwell: Reply = { text: 'Then rest today. Your plan will wait. If you have chest pain, trouble breathing or feel faint, call your local emergency number now. If you’ve been ill, your care team can tell you when to start again.', ways: [change], act: 'stop', during: stopFirst };
const tired: Reply = { text: 'Rest counts too, and your plan will wait. If you’d still like to move a little, these are gentle.', found: people('standing-march', 'wall-push-up', 'side-leg-lift'), act: 'stop', during: 'Rest as long as you like, or stop here. Your plan will wait.' };
const stopping: Reply = { text: 'You can stop whenever you like. What you’ve done is kept, and you can carry on later.', ways: [change], act: 'stop', during: 'Of course. Your plan will wait.' };
const notWorking: Reply = { text: 'Thank you for saying so. We can change it. You can swap any movement in your plan, or look through the gentler ones.', ways: [change, gentle], act: 'change' };
const chair: Reply = { text: 'A chair is plenty. Start with these.', found: people('sit-to-stand', 'calf-raise', 'side-leg-lift') };
const week: Reply = { text: 'A good week starts with the days you really have. This is a short read about that.', ways: [article('Plan a movement week around your actual calendar', 'a-movement-week-that-fits')] };
/** Suggestions, answered by hand so none of them depends on a search. */
export const openers: [text: string, reply: Reply][] = [
  ['I’m not feeling well', unwell], ['This isn’t working for me', notWorking], ['I only have a chair', chair], ['Help me plan my week', week],
];

/** Common questions in people's own words. The first that fits answers. */
const topics: [asks: RegExp, reply: Reply][] = [
  [/\b(sick|ill|unwell|fever|flu|nausea|not (feeling|well)|dont feel (well|good|right))\b/, unwell],
  [/^((can|could|may|should) i |i (want|need|have) to |id like to |let me |please )*(stop|quit|end|finish)\b|\bcant (go on|do this|keep going|do any more)\b|\b(had|thats) enough\b/, stopping],
  [/\b(blood pressure|hypertension|heart (condition|disease|attack|failure)|cardiac|pacemaker|stroke|diabet\w*|osteopor\w*|arthrit\w*|asthma|copd|cancer|pregnan\w*|surgery|operation|replacement|medicine|medication\w*|pills|blood thinner\w*|doctor|physio\w*|therapist|allowed|safe)\b/,
    { text: 'That’s a question for your doctor or care team, because they know you. Once they say what suits you, I can help you find it here.',
      ways: [article('Prepare what to ask them', 'ask-about-access-before-a-visit'), article('What a clearance note does and doesn’t say', 'a-clearance-note-is-not-a-training-program')] }],
  [/\b(talk|speak|chat|call|contact|reach)\b.*\b(person|human|someone|somebody|people|trainer)\b|\breal (person|human)\b/, { text: 'I can’t put you through to a person from here. For anything about your health, your care team is the right place to ask.', ways: [{ label: 'Learning center', icon: 'learn', route: { screen: 'learn' } }] }],
  [/\b(text|letters|font|print|words|writing)\b.*\b(size|big\w*|large\w*|small\w*|tiny)\b|\b(big\w*|large\w*|tiny|small\w*) (text|letters|font|print|words|writing)\b/, { text: 'You can make every word larger in Settings.', ways: [settings] }],
  [/\b(no|without|dont have( any)?|havent got( any)?|dont own( any)?)( \w+)? (dumbbells?|weights?|equipment|gear|bench)\b/, { text: 'You don’t need any. These use only your own weight.', found: people('bodyweight-squat', 'glute-bridge', 'dead-bug') }],
  [/\bwhat (is|are|does|do|s)\b.*\b(sets?|reps?|repeats?|repetitions?)\b|\b(sets?|reps?) mean/, { text: notes.set.text, ways: [{ ...notes.set.link!, icon: 'library' }] }],
  [/\b(what|why|how)\b.*\b(total weight|weight lifted)\b/, { text: notes.total.text, ways: [{ label: 'Progress', icon: 'progress', route: { screen: 'progress' } }] }],
  [/\bwhat\b.*\b(gentle|steady|challenging|level)\b/, { text: notes.level.text, ways: [{ ...notes.level.link!, icon: 'library' }] }],
  [/\b(why|how long)\b.*\brest/, { text: notes.rest.text, ways: [settings] }],
  [/\b(tired|exhausted|slept|no energy)\b/, tired],
  [/\b(bored|boring|something (else|new|different)|variety|too (hard|easy|heavy|light|much)|(easier|harder|lighter|heavier) (one|movement|exercise|version)|skip|hate|dont like|not working|isnt working|swap|change)\b/, { text: 'Let’s change it. Open a movement in your plan to swap it for an easier one, a harder one, or something else.', ways: [change, all], act: 'change' }],
  [/\b(how many|sets|reps|repeats|how often|how much (should|do))\b/, { text: 'Your plan already has a number of sets for each movement, and doing fewer is fine. You can change any set in your workout.',
    ways: [change, article('Before your first strength plan: questions worth asking', 'before-your-first-strength-plan')] }],
  [/\b(how heavy|heavier|lighter|what weight|which weight|pounds|kilos)\b/, { text: 'Choose a weight you can lift steadily all the way to the last repeat. You can change it beside each set while you train.', ways: [change] }],
  [/\b(week|schedule|calendar|busy|no time|plan)\b/, week],
  [/\bchair\b/, chair],
];
/** Words that name something in the app: a movement, a part of the body, a piece of equipment, an article or a page. */
const named = new Set(plain([...movements.flatMap(m => [m.name, ...m.gear]), ...articles.map(a => a.title), 'legs hips chest back arms core middle shoulders thighs calves glutes muscles knees balance stairs bodyweight dumbbell weight settings history progress favourites favorites chart'].join(' ')).split(' ').filter(w => w.length > 2));
const names = (word: string) => named.has(word) || named.has(word.replace(/e?s$/, '')) || named.has(word + 's');
const refuses = /\b(no|not|without|dont|cant|wont|never|feel\w*)\b/;
const small = new Set('a an the i im me my you your is are am was be do does did can could should would will what which who how when where why for to of in on at with and or but it its this that these those have has had got get want need like help please some any good best exercise exercises movement movements show find tell about there'.split(' '));

export function answer(words: string): Reply {
  if (isUrgent(words)) return { text: care(words), act: 'urgent' };
  if (mentionsPain(words)) return { text: care(words), ways: [injury], act: 'stop' };
  const text = plain(words);
  const topic = topics.find(([asks]) => asks.test(text));
  if (topic) return topic[1];
  // A few words that name something can be looked up. Anything else deserves an honest "I don't know" over a guess.
  const asked = text.split(' ').filter(word => word && !small.has(word));
  const found = asked.length > 0 && asked.length <= 3 && !refuses.test(text) && asked.every(names) ? lookup(asked.join(' '), 3) : [];
  return found.length ? { text: 'I found this in the app.', found }
    : { text: 'I don’t have a good answer for that yet. These are good places to look.', ways: [all, { label: 'Learning center', icon: 'learn', route: { screen: 'learn' } }] };
}
