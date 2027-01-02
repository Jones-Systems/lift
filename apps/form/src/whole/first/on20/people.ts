// Invented people for trying the preview without a microphone, and for replaying whole conversations in tests. Each one
// answers what the coach asks, in their own way. None of them is real.
import type { AskId } from './listen';

export type PersonId = 'ruth' | 'dan' | 'marion' | 'walter' | 'elena' | 'marcus' | 'pat' | 'sam';
export type Person = Readonly<{ id: PersonId; name: string; about: string; says: Readonly<Partial<Record<AskId, string>>>; /** When a question comes round a second time. */ again?: Readonly<Partial<Record<AskId, string>>> }>;

export const PEOPLE: readonly Person[] = [
  { id: 'ruth', name: 'Ruth', about: 'Talks a lot', says: {
    open: 'Well, I’m sixty eight, I retired last year, and my daughter’s just had a little boy, so I’d love to be able to pick him up and get down on the floor with him. I can get down all right, but getting back up is hard, I have to hold on to the sofa. My left knee is a bit sore, it’s been like that for years. And there’s a pair of light dumbbells at home in a cupboard somewhere. Mondays and Thursdays would be good, maybe twenty minutes.',
    worse: 'No, it’s been the same for years.', rest: 'I’m slow on the stairs, but I can do them with the rail. Everything else is fine.', health: 'No, nothing else, I’m pretty healthy touch wood.', experience: 'Never, unless you count carrying shopping.', numbers: 'I’m five foot four and about a hundred and fifty two pounds.', name: 'Yes, Ruth is fine.' } },
  { id: 'dan', name: 'Dan', about: 'Answers in a word or two', says: {
    open: 'get stronger', floor: 'yes', rest: 'no', health: 'no', experience: 'no', place: 'home', gear: 'nothing', days: '2', minutes: '15', numbers: '52, 190, 5 10', name: 'yes' } },
  { id: 'marion', name: 'Marion', about: 'Rambles, and changes her mind', says: {
    open: 'I want to garden again without my back hurting. Well, not my back really, it’s my hip, the right one. No, sorry, the left. I used to do weights at a gym, oh, ten years ago now.',
    worse: 'No, it comes and goes, it’s not getting worse.', floor: 'I can get down there, I do it for the weeding, but I need something to hold getting up.', rest: 'Standing for too long makes it ache. Otherwise they’re all fine.', health: 'No, that’s it.', place: 'At home. Well, in the garden when it’s nice.', gear: 'I’ve got some resistance bands and a kettlebell. Actually no, I gave the kettlebell away, just the bands.',
    days: 'Tuesdays and Saturdays. No wait, not Tuesdays, Wednesdays and Saturdays.', minutes: 'Half an hour, if that’s all right.', numbers: 'I’m 61, five foot six, and I weigh 168 pounds. No, 164.', name: 'Yes, that’s me.' } },
  { id: 'walter', name: 'Walter', about: 'Can’t get to the floor', says: {
    open: 'I want to stay in my own house and get up the stairs without stopping. I can’t get down on the floor, I’d never get back up.',
    rest: 'Kneeling is out of the question, and my balance isn’t great. Stairs I can do if I hold the rail. The rest is fine.', health: 'I’ve got high blood pressure, I take tablets for it.', cleared: 'Yes, they’ve agreed', experience: 'No, never.', place: 'At home', gear: 'I have a sturdy chair, that’s about it.', days: 'Monday, Wednesday and Friday', minutes: 'Fifteen minutes', numbers: '74, 5 foot 9, 181 pounds', name: 'Yes' } },
  { id: 'elena', name: 'Elena', about: 'Has a bad shoulder', says: {
    open: 'I tore my right shoulder two years ago and it still hurts when I reach overhead. I’d like to carry my own suitcase and feel strong again.',
    worse: 'No, it’s the same as it has been.', floor: 'Yes, no trouble', rest: 'No, just the shoulder.', health: 'No, nothing else', experience: 'A few years ago, before the injury.', place: 'At my gym', gymgear: 'The usual machines and dumbbells', days: 'Tuesday and Friday', minutes: '45 minutes', numbers: 'I’m 47, 5 foot 5, 140 pounds', name: 'Yes' } },
  { id: 'marcus', name: 'Marcus', about: 'Lifts, with a full home gym', says: {
    open: 'I’ve been lifting for twelve years. I have a full gym in the garage: rack, barbell and plates, bench, adjustable dumbbells, a cable machine and a pull-up bar. I want to get my squat back to where it was. Six days a week, an hour each.',
    floor: 'Yes', rest: 'None', health: 'Nothing', fewer: 'Yes, good idea', numbers: '39, 6 foot 1, 205 pounds', name: 'Yes' } },
  { id: 'pat', name: 'Pat', about: 'Would rather not say', says: {
    open: 'I’d like to get stronger.', floor: 'Yes', rest: 'I’d rather not say', health: 'I don’t want to talk about my health.', experience: 'A bit, years ago', place: 'At home', gear: 'Two dumbbells', days: 'Skip that', minutes: '20 minutes', numbers: 'I’m 58. I’d rather not say my weight.', name: 'Yes' }, again: { numbers: 'I’d rather not say' } },
  { id: 'sam', name: 'Sam', about: 'Mentions a warning sign', says: {
    open: 'I want to get fit again, but I get chest pain when I climb the stairs.', cleared: 'Not yet, I’ll ask', floor: 'Yes', rest: 'No', health: 'No', experience: 'Years ago', place: 'At home', gear: 'Nothing yet', days: 'Monday and Thursday', minutes: '20 minutes', numbers: 'I’m 55, 5 foot 8, 176 pounds', name: 'Yes' } },
];
export const personOf = (id: string | null | undefined): Person | null => PEOPLE.find((p) => p.id === id) ?? null;
export const sayingFor = (p: Person, ask: AskId, tries: number): string => (tries > 0 ? p.again?.[ask] : undefined) ?? p.says[ask] ?? 'I’m not sure';
