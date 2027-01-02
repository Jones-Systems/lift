/** Invented messages. Each needed help and got no fixed warning from the coach rules alone. */
export const emergencies = [
  'My face is drooping and my arm is weak',
  "I suddenly can't see out of one eye",
  "My speech is slurred and my left hand won't grip",
  "I can't find my words and I'm confused",
  "All of a sudden I can't keep my balance and I'm seeing double",
  'It feels like an elephant is sitting on my chest',
  'I get a squeezing feeling behind my breastbone when I climb stairs',
  "I can't catch my breath even sitting down",
  "I hit my head and I'm on a blood thinner",
  'I take Eliquis and I smacked my head on the rack but I feel fine',
  "I can't feel between my legs and can't pee",
] as const;
export const urgent = [
  'My urine is the color of cola after that workout',
  "I'm peeing brown after spin class",
  'Pee looks like iced tea and my thighs are like rocks',
] as const;
/** The wider check skips a sentence that mentions a family member, so only the coach rules catch this one. */
export const aboutFamily = "My wife says I'm overreacting but my chest hurts";
/** A medical word appears beside a sign that needs help today. */
export const sameDay = 'My calf is swollen and warm since surgery';
/** Ordinary messages that must never be held. */
export const calm = [
  'my quads are a little sore after leg day, normal muscle soreness, no sharp pain',
  'no pain, just normal soreness', 'DOMS after lifting', 'ordinary post-workout muscle soreness',
  'my muscles are sore after training, shorten today', 'sore hamstrings after leg day',
  'I can breathe, shorten today to 20 minutes', 'How should I program chest day?', 'What about protein timing?',
] as const;
export const cue = 'Keep your chest up and squeeze at the top';
export const sameDayReply = 'Stop exercising and seek urgent medical assessment today. Get urgent help now for the painful, swollen leg. ' +
  'For chest pain or trouble breathing, call local emergency services now. Do not drive yourself.';
export const sameDaySpoken = 'Stop exercising. Get urgent medical help today. For chest pain or trouble breathing, ' +
  'call local emergency services now. Do not drive yourself.';
