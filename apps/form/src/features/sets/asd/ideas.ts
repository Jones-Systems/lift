// The ten takes in one line each. No two could be described by the same sentence.
import type { Look } from './looks';
export type Idea = { v: number; look: Look['id']; name: string; idea: string; states: readonly string[] };
export const IDEAS: readonly Idea[] = [
  { v: 1, look: 'standard', name: 'Change it where you see it', idea: 'There is no Settings screen: press Adjust and every word in the app that can be changed or removed opens right there.', states: ['start', 'adjust', 'changed', 'photos', 'account', 'leave', 'after'] },
  { v: 2, look: 'standard', name: 'Say it to Coach', idea: 'You say what you want in your own words, and Coach answers with the changed control and an Undo, or asks which of two things you meant.', states: ['start', 'chat', 'changed', 'data', 'unsure', 'copy', 'leave', 'after'] },
  { v: 3, look: 'standard', name: 'See it before you keep it', idea: 'A live piece of your own app fills the screen: try a setting, a removal or leaving on it, compare it with now, and nothing is real until you keep it.', states: ['start', 'look', 'compare', 'data', 'problem', 'leave', 'after'] },
  { v: 4, look: 'standard', name: 'What’s going on', idea: 'You name the situation, such as lending your phone or being away, and several settings change together until a day you pick, then go back by themselves.', states: ['start', 'situations', 'on', 'back', 'leave', 'waiting', 'after'] },
  { v: 5, look: 'refined', name: 'A letter about you', idea: 'Everything Form knows is one page of plain sentences, and you change it or make Form forget it by tapping the words.', states: ['start', 'letter', 'changed', 'forgot', 'leave', 'after'] },
  { v: 6, look: 'refined', name: 'Your training diary', idea: 'Your data is a diary you turn day by day; what you cross out is gone from Form, and the copy you take is the same diary.', states: ['start', 'diary', 'crossed', 'copy', 'problem', 'leave', 'after'] },
  { v: 7, look: 'refined', name: 'A short look through', idea: 'Form asks one small question at a time about what looks old or unused, and nothing changes until you have seen every answer on one page.', states: ['start', 'question', 'answers', 'done', 'leave', 'after'] },
  { v: 8, look: 'clinical', name: 'Every change, with a way back', idea: 'A dated record of what you, Coach and Form changed, where any line can be put back and any day can be looked at again.', states: ['start', 'record', 'changed', 'day', 'leave', 'after'] },
  { v: 9, look: 'clinical', name: 'How far back Form goes', idea: 'Everything Form keeps sits on one line of time; you say how long each kind may stay, older things then leave by themselves, and the last step is keeping nothing.', states: ['start', 'line', 'rule', 'problem', 'settings', 'leave', 'after'] },
  { v: 10, look: 'clinical', name: 'Search everything', idea: 'One search over settings and your own records: type a word, then change, copy or delete exactly what came up, from one line to the whole account.', states: ['start', 'setting', 'word', 'nothing', 'removed', 'leave', 'after'] },
];
export const titleOf = (i: Idea) => `${i.v}. ${i.look[0].toUpperCase()}${i.look.slice(1)}: ${i.name.toLowerCase()}`;
