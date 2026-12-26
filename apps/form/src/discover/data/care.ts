/** People mention pain in a search box as readily as to a person. Those words never get an exercise back. */
const hurting = /\b(hurt\w*|pain\w*|sore\w*|ach(e|es|ed|ing|y)|injur\w*|sprain\w*|strain(ed)?|swollen|swelling|numb\w*|tingl\w*|fell|fall(en)?|dizz\w*|faint\w*|breathless|(can ?not|cant|can’t|can't) breathe|short(ness)? of breath)\b/i;
const urgent = /\b(chest (pain|hurts?|tight\w*)|pain in my chest|faint\w*|dizz\w*|breathless|(can ?not|cant|can’t|can't) breathe|short(ness)? of breath)\b/i;
export const mentionsPain = (text: string) => hurting.test(text) || urgent.test(text);
export const care = (text: string) => urgent.test(text)
  ? 'Please stop and rest. If you have chest pain, trouble breathing or feel faint, call your local emergency number now.'
  : 'I’m sorry to hear that. Resting today is fine. If the pain is new, strong or getting worse, talk with your care team before you exercise again.';
