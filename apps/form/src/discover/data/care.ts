/** People mention pain in a search box as readily as to a person. Those words never get an exercise back. */
const breath = "(can ?not|cant|can’t|can't|cannot|trouble|hard to|struggl\\w* to|difficulty) (catch\\w* my )?breath\\w*|short(ness)? of breath|breathless|catch my breath";
const hurting = /\b(hurt\w*|pain\w*|sore\w*|ach(e|es|ed|ing|y)|injur\w*|sprain\w*|strain(ed)?|swollen|swelling|numb\w*|tingl\w*|fell|fall(en)?|cramp\w*|bleeding|broke(n)?|popped|torn|pulled a)\b/i;
const urgent = new RegExp(`\\b(chest (is |feels )?(pain|hurts?|tight\\w*|pressure|heavy|discomfort)|(pain|pressure|tightness) in my chest|faint\\w*|dizz\\w*|light ?-?headed\\w*|pass(ed|ing)? out|black(ed|ing)? out|collaps\\w*|palpitation\\w*|heart (is )?(racing|pounding|fluttering)|slurr\\w*|face (is )?droop\\w*|having a (stroke|heart attack)|(arm|face|leg|side) (is |has gone |went |feels )?(numb|weak)|numb (arm|face|side)|sudden\\w* (weak|numb|headache|confus)\\w*|${breath})\\b`, 'i');
const despair = /\b(suicid\w*|kill(ing)? myself|end(ing)? my life|want to die|hurt(ing)? myself|harm(ing)? myself|self.?harm\w*)\b/i;
/** Named as something happening now. "I had a stroke last year" is a question for the care team instead. */
const attack = (text: string) => /\b(heart attack|stroke)\b/i.test(text) && !/\b(had|after|since|ago|history|previous|last|recover\w*|survivor)\b/i.test(text);
const danger = (text: string) => urgent.test(text) || attack(text);
export const isUrgent = (text: string) => danger(text) || despair.test(text);
export const mentionsPain = (text: string) => hurting.test(text) || isUrgent(text);
export const care = (text: string) => despair.test(text)
  ? 'I’m glad you said so. Please talk to someone now. Call your local emergency number, or in the US call or text 988 at any hour.'
  : danger(text)
    ? 'Please stop and rest. If you have chest pain, trouble breathing or feel faint, call your local emergency number now.'
    : 'I’m sorry to hear that. Resting today is fine. If the pain is new, strong or getting worse, talk with your care team before you exercise again.';
