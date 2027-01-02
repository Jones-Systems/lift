// Warning signs and safety questions: what each one asks someone to do. Form never says what is wrong and never clears anyone.
// Design draft: no clinician has approved the words. Urgency is never lower than `features/adaptive/safety.ts` (checked in the test).
import type { Place } from '../../core/care';
import type { Warning } from '../../../features/adaptive/safety';

export type Urgency = 'now' | 'help' | 'today' | 'soon';
export type Sign = {
  id: string; /** On a chip. */ name: string; urgency: Urgency; /** The same sign in the app's own safety rules. */ rule?: Warning;
  steps: readonly string[]; /** Everything waits, or only this part of the body. */ waits: 'all' | 'part'; /** Only asked about these parts. */ only?: readonly Place[];
};
const CALL = 'Call 911. Outside the US, call your local emergency number.', RIDE = 'Don’t drive yourself. Ask someone to stay with you.', SIT = 'Stop, and sit or lie down.';
export const signs: readonly Sign[] = [
  { id: 'chest', name: 'Chest pain or tightness', urgency: 'now', rule: 'chest_pain_or_pressure', steps: [SIT, CALL, RIDE], waits: 'all', only: ['chest', 'neck', 'upper-back', 'shoulders', 'front-arms', 'back-arms'] },
  { id: 'heart', name: 'Chest pain, pressure or tightness', urgency: 'now', rule: 'chest_pain_or_pressure', steps: [SIT, CALL, RIDE], waits: 'all', only: [] },
  { id: 'breath', name: 'Trouble breathing', urgency: 'now', rule: 'severe_breathlessness', steps: [SIT, CALL, RIDE], waits: 'all', only: [] },
  { id: 'faint', name: 'Fainted, or about to', urgency: 'now', rule: 'fainted_during_exercise', steps: ['Lie down, or sit if you can’t.', CALL, RIDE], waits: 'all', only: [] },
  { id: 'speech', name: 'Sudden weakness or numbness, or trouble speaking', urgency: 'now', rule: 'sudden_neurological_change', steps: [SIT, CALL, RIDE], waits: 'all', only: [] },
  { id: 'saddle', name: 'Numb between my legs', urgency: 'now', rule: 'back_pain_with_new_saddle_or_bladder_bowel_changes', steps: ['Stop exercising.', CALL, RIDE], waits: 'all', only: ['lower-back', 'glutes', 'back-thighs', 'hip'] },
  { id: 'bladder', name: 'New bladder or bowel trouble', urgency: 'now', rule: 'back_pain_with_new_saddle_or_bladder_bowel_changes', steps: ['Stop exercising.', CALL, RIDE], waits: 'all', only: ['lower-back', 'glutes', 'back-thighs', 'hip'] },
  { id: 'severe', name: 'Sudden or severe', urgency: 'help', rule: 'unexpectedly_severe_muscle_pain', steps: ['Call 911 for sudden severe pain in your head, neck, back or belly, or for any chest pain or trouble breathing.', 'Call 911 too for severe muscle pain with weakness, fainting, confusion, or less urine than usual.', 'For anything else, stop and go to an emergency room now. Don’t drive yourself. If you have no safe way there, call 911.'], waits: 'all' },
  { id: 'numb', name: 'Numb, tingling or weak', urgency: 'help', rule: 'weakness_preventing_usual_tasks', steps: ['Call 911 if you’re both numb and weak, if it came on suddenly or is on one side, or if it changes your face or speech.', 'Otherwise get medical help now. That includes weakness that has built up over days in an arm, a hand or a leg.', 'Stop, and rest it.'], waits: 'all' },
  { id: 'swollen', name: 'Swollen, hot or red', urgency: 'help', rule: 'hot_swollen_joint', steps: ['Call 911 if you also have chills or shivering, chest pain or any trouble breathing.', 'Otherwise get it looked at now. With a fever, swelling in one leg or a painful calf, go to an emergency room.', 'Rest it, and keep weight off it.'], waits: 'all' },
  { id: 'fall', name: 'After a fall or a twist', urgency: 'help', rule: 'traumatic_loss_of_arm_lift', steps: ['Call 911 if you hit your head, or if your head, neck, back or hip may be hurt.', 'Call 911 too if you can’t put weight on it, or it looks out of shape.', 'If anything else hurts, or you don’t feel well, get medical help now. Leave what hurts alone until then.'], waits: 'all' },
  { id: 'sharp', name: 'New and sharp', urgency: 'soon', rule: 'new_or_unusual', steps: ['Stop using it for now.', 'See a doctor or physical therapist before you train it again.', 'If it gets a lot worse, get help that day.'], waits: 'part' },
  { id: 'worse', name: 'Worse or spreading', urgency: 'soon', rule: 'worsening', steps: ['Stop using it for now.', 'See a doctor or physical therapist soon. Don’t wait it out.', 'If it gets a lot worse, get help that day.'], waits: 'part' },
  { id: 'night', name: 'Wakes me at night', urgency: 'soon', rule: 'new_or_unusual', steps: ['Leave it alone for now.', 'See a doctor or physical therapist soon.', 'If it gets a lot worse, get help that day.'], waits: 'part' },
  { id: 'fever', name: 'A fever', urgency: 'soon', steps: ['Rest. No workouts with a fever.', 'Call a doctor if it is high, lasts more than three days, or you feel worse.', 'Wait until it has been gone for a full day before you train.'], waits: 'part', only: [] },
];
export const signById = (id?: string) => signs.find((x) => x.id === id);
const order: readonly Urgency[] = ['now', 'help', 'today', 'soon'];
/** The strongest sign decides what happens. */
export const strongest = (ids: readonly string[]): Sign | undefined => signs.filter((x) => ids.includes(x.id)).sort((a, b) => order.indexOf(a.urgency) - order.indexOf(b.urgency))[0];
/** The signs to ask about for one part of the body, the ones that can't wait first. */
export const signsFor = (place: Place) => signs.filter((x) => !x.only || x.only.includes(place));
export const wholeBody = ['heart', 'breath', 'faint', 'speech'] as const;
/** `help` and `now` always make everything wait: the page they lead to has the Call button, and nothing on it says to keep going. */
export const urgencyTitle: Record<Urgency, string> = { now: 'Get help now', help: 'Get medical help now', today: 'See someone today', soon: 'See someone soon' };

/* ---------------- safety questions ---------------- */

export type Topic = { id: string; name: string; sub: string; /** In their own voice, for the page they take along. */ mine: string; /** `always` waits for someone to be seen. `talked` waits unless they already said yes to training. `part` leaves one part alone. */ waits: 'always' | 'talked' | 'part' };
export const topics: readonly Topic[] = [
  { id: 'chest', name: 'Chest pain or tightness', sub: 'At rest, on the stairs, any time lately', mine: 'I’ve had chest pain or tightness.', waits: 'always' },
  { id: 'faint', name: 'Dizzy spells or fainting', sub: 'Lately, or more than once', mine: 'I’ve had dizzy spells or fainted.', waits: 'always' },
  { id: 'watched', name: 'Told to exercise only with someone there', sub: 'By a doctor, nurse or physical therapist', mine: 'I was told to exercise only with someone there.', waits: 'always' },
  { id: 'heart', name: 'A heart problem or high blood pressure', sub: 'Even if it’s under control', mine: 'I have a heart problem or high blood pressure.', waits: 'talked' },
  { id: 'condition', name: 'A long-term condition or regular medicine', sub: 'Diabetes, asthma, a blood thinner', mine: 'I have a long-term condition or take a regular medicine.', waits: 'talked' },
  { id: 'operation', name: 'Getting over an operation', sub: 'Or told to take it easy after one', mine: 'I’m getting over an operation.', waits: 'talked' },
  { id: 'pregnancy', name: 'Pregnant, or a recent birth', sub: 'At any stage', mine: 'I’m pregnant or gave birth recently.', waits: 'talked' },
  { id: 'joint', name: 'A joint, bone or back problem', sub: 'We’ll ask where, and leave it alone', mine: 'I have a joint, bone or back problem.', waits: 'part' },
  { id: 'unsure', name: 'I’m not sure about one of these', sub: 'Then it’s worth asking', mine: 'I’m not sure whether something on Form’s health list applies to me.', waits: 'always' },
];
export const topicById = (id: string) => topics.find((x) => x.id === id);
/** Which answers wait for someone to be seen, given the ones they were already told are fine. */
export const waitsFor = (picked: readonly string[], cleared: readonly string[]) => topics.filter((x) => picked.includes(x.id) && (x.waits === 'always' || (x.waits === 'talked' && !cleared.includes(x.id)))).map((x) => x.id);
