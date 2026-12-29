/** People mention pain in a search box as readily as to a person. Those words never get an exercise back. */
const breath = "(can ?not|cant|can’t|can't|cannot|trouble|hard to|struggl\\w* to|difficulty) (catch\\w* my )?breath\\w*|short(ness)? of breath|breathless|catch my breath";
const hurting = /\b(hurt\w*|pain\w*|sore\w*|ach(e|es|ed|ing|y)|injur\w*|sprain\w*|strain(ed)?|swollen|swelling|numb\w*|tingl\w*|fell|fall(s|en|ing)?|stumbl\w*|twist(ed|ing)|gave way|giving way|went out|killing me|cramp\w*|bleeding|broke(n)?|popped|torn|pulled a)\b/i;
const urgent = new RegExp(`\\b(faint\\w*|dizz\\w*|light ?-?headed\\w*|pass(ed|ing)? out|black(ed|ing)? out|collaps\\w*|palpitation\\w*|angina|slurr\\w*|face (is )?droop\\w*|(arm|face|leg|side) (is |has gone |went |feels )?(numb|weak)|numb (arm|face|side)|weak on one side|one side (is|of my|feels)|sudden\\w* (weak|numb|headache|confus)\\w*|blurr\\w*|(cant|can.t|can ?not|cannot) see|allergic reaction|low (blood )?sugar|hypo|ambulance|emergency|911|out of breath|${breath})\\b`, 'i');
/** Something wrong in the chest, or with the heartbeat, in whatever order someone says it. */
const chest = /\b(chest|heart)\b/i;
const alarm = /\b(pains?|hurt\w*|tight\w*|pressure|crush\w*|squeez\w*|heavy|heaviness|discomfort|burning|racing|pounding|flutter\w*|skip\w*|(beat\w*|going|really|so|too|very) (\w+ )?fast|irregular|funny|weird|strange)\b/i;
/** An aching left arm, or an arm or jaw with sweating or sickness, may be the heart. */
const arm = (text: string) => /\b(left arm|jaw)\b/i.test(text) && hurting.test(text) && /\b(left arm|sweat\w*|sick|nause\w*|breath\w*)\b/i.test(text);
const despair = /\b(suicid\w*|(kill|hurt|harm|cut)(ing)? myself|end(ing)? (my life|it all)|want to die|wish i (was|were) dead|better off (dead|without me)|(don.?t|do not|dont) want to (live|be here|be alive|wake up|exist)|give up on (life|living)|no (point|reason) (in |to )?(living|live|life|going on)|nothing to live for|self.?harm\w*)\b/i;
/** Named as something happening now. "I had a stroke last year" is a question for the care team instead. */
const past = /\b(had|after|since|ago|history|previous|last|recover\w*|survivor)\b/i;
const attack = (text: string) => /\b(heart attack|stroke)\b/i.test(text) && !past.test(text);
const danger = (text: string) => urgent.test(text) || attack(text) || (chest.test(text) && alarm.test(text)) || arm(text);
export const isUrgent = (text: string) => danger(text) || despair.test(text);
const joint = '(knees?|hips?|back|shoulders?|ankles?|wrists?|elbows?|neck|joints?|foot|feet)';
const worn = new RegExp(`\\b(bad|dodgy|worn|gammy|weak|stuck|locked) ${joint}\\b|\\b${joint} (is|are|feels?|has|have|keeps?) (\\w+ )?(bad|weak|worn|stuck|locked|swollen|gone)\\b`, 'i');
export const mentionsPain = (text: string) => hurting.test(text) || worn.test(text) || isUrgent(text);
export const care = (text: string) => despair.test(text)
  ? 'I’m glad you said so. Please talk to someone now. Call your local emergency number, or in the US call or text 988 at any hour.'
  : danger(text)
    ? 'Please stop and rest. If you have chest pain, trouble breathing or feel faint, call your local emergency number now.'
    : 'I’m sorry to hear that. Resting today is fine. If the pain is new, strong or getting worse, talk with your care team before you exercise again.';
