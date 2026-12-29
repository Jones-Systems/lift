import type { Glyph } from '../paper/Icon';
import type { Route } from '../contract';
import { care, isUrgent, mentionsPain } from './care';
import { lookup, type Found } from './lookup';
import { movementById, plain } from './movements';

export type Way = { label: string; icon: Glyph; route: Route };
export type Reply = { text: string; found?: Found[]; ways?: Way[] };

const people = (...ids: string[]): Found[] => ids.map(id => ({ key: id, title: movementById[id].name, about: '', item: movementById[id], icon: 'library', route: { screen: 'movement', id } }));
const article = (label: string, id: string): Way => ({ label, icon: 'learn', route: { screen: 'article', id } });
const injury: Way = { label: 'Returning after an injury', icon: 'learn', route: { screen: 'learn', id: 'quick', note: 'Returning after an injury' } };
const change: Way = { label: 'Change my workout', icon: 'workout', route: { screen: 'workout' } };
const gentle: Way = { label: 'See gentle movements', icon: 'library', route: { screen: 'library', level: 1 } };
const all: Way = { label: 'See all movements', icon: 'library', route: { screen: 'library' } };

const unwell: Reply = { text: 'Then rest today. Your plan will wait. If you have chest pain, trouble breathing or feel faint, call your local emergency number now. If you’ve been ill, your care team can tell you when to start again.', ways: [change] };
const tired: Reply = { text: 'Rest counts too, and your plan will wait. If you’d still like to move a little, these are gentle.', found: people('standing-march', 'wall-push-up', 'side-leg-lift') };
const notWorking: Reply = { text: 'Thank you for saying so. We can change it. You can swap any movement in your plan, or look through the gentler ones.', ways: [change, gentle] };
const chair: Reply = { text: 'A chair is plenty. Start with these.', found: people('sit-to-stand', 'calf-raise', 'side-leg-lift') };
const week: Reply = { text: 'A good week starts with the days you really have. This is a short read about that.', ways: [article('Plan a movement week around your actual calendar', 'a-movement-week-that-fits')] };
/** Suggestions, answered by hand so none of them depends on a search. */
export const openers: [text: string, reply: Reply][] = [
  ['I’m not feeling well', unwell], ['This isn’t working for me', notWorking], ['I only have a chair', chair], ['Help me plan my week', week],
];

/** In a workout, "not feeling well" is about stopping, never about another exercise. */
export const stopFirst = 'Stop here if that feels right. Your plan will wait. If you have chest pain, trouble breathing or feel faint, call your local emergency number now.';

/** Common questions in people's own words. The first that fits answers. */
const topics: [asks: RegExp, reply: Reply][] = [
  [/\b(blood pressure|hypertension|heart (condition|disease|attack|failure)|cardiac|pacemaker|stroke|diabet\w*|osteopor\w*|arthrit\w*|asthma|copd|cancer|pregnan\w*|surgery|operation|replacement|medicine|medication\w*|pills|blood thinner\w*|doctor|physio\w*|therapist|allowed|safe)\b/,
    { text: 'That’s a question for your doctor or care team, because they know you. Once they say what suits you, I can help you find it here.',
      ways: [article('Prepare what to ask them', 'ask-about-access-before-a-visit'), article('What a clearance note does and doesn’t say', 'a-clearance-note-is-not-a-training-program')] }],
  [/\b(sick|ill|unwell|fever|flu|nausea|not (feeling|well)|dont feel (well|good))\b/, unwell],
  [/\b(tired|exhausted|slept|no energy)\b/, tired],
  [/\b(bored|boring|something (else|new|different)|variety|too (hard|easy)|hate|dont like|not working|isnt working|swap|change)\b/, { text: 'Let’s change it. Open a movement in your plan to swap it for an easier one, a harder one, or something else.', ways: [change, all] }],
  [/\b(how many|sets|reps|repeats|how often|how much (should|do))\b/, { text: 'Your plan already has a number of sets for each movement, and doing fewer is fine. You can change any set in your workout.',
    ways: [change, article('Before your first strength plan: questions worth asking', 'before-your-first-strength-plan')] }],
  [/\b(how heavy|heavier|lighter|what weight|which weight|pounds|kilos)\b/, { text: 'Choose a weight you can lift steadily all the way to the last repeat. You can change it beside each set while you train.', ways: [change] }],
  [/\b(week|schedule|calendar|busy|no time|plan)\b/, week],
  [/\bchair\b/, chair],
];
const small = new Set('a an the i im me my you your is are am was be do does did can could should would will what which who how when where why for to of in on at with and or but it its this that these those have has had got get want need like help please some any good best exercise exercises movement movements show find tell about there'.split(' '));

export function answer(words: string): Reply {
  if (isUrgent(words)) return { text: care(words) };
  if (mentionsPain(words)) return { text: care(words), ways: [injury] };
  const text = plain(words);
  const topic = topics.find(([asks]) => asks.test(text));
  if (topic) return topic[1];
  // A few words can be looked up. A longer question deserves an honest "I don't know" over a guess.
  const asked = text.split(' ').filter(word => word && !small.has(word));
  const found = asked.length > 0 && asked.length <= 3 ? lookup(asked.join(' '), 3) : [];
  return found.length ? { text: 'I found this in the app.', found }
    : { text: 'I don’t have a good answer for that yet. These are good places to look.', ways: [all, { label: 'Learning center', icon: 'learn', route: { screen: 'learn' } }] };
}
