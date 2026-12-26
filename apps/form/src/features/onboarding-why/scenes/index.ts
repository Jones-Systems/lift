// Every picture in the book, by topic.
import type { SceneDef } from '../kit';
import type { TopicId } from '../facts';
import { mood } from '../tokens';
import { cover } from './Cover';
import { placeholder } from './Placeholder';
import { stairs } from './Stairs';

export const SCENES: Readonly<Record<TopicId, SceneDef>> = {
  welcome: cover,
  goal: { ...stairs, tab: null },
  stairs,
  bags: placeholder('bags', mood.meadow),
  chair: placeholder('chair', mood.aqua),
  steady: placeholder('steady', mood.mist),
  people: placeholder('people', mood.sunrise),
  stronger: placeholder('stronger', mood.apricot),
  experience: placeholder('book', mood.aqua),
  you: placeholder('kettle', mood.sunrise),
  gear: placeholder('counter', mood.meadow),
  week: placeholder('moon', mood.dusk),
  time: placeholder('clock', mood.clay),
  careful: placeholder('box', mood.mint),
  look: placeholder('glasses', mood.mist),
  plan: placeholder('book', mood.sunrise),
  save: placeholder('home', mood.aqua),
  first: placeholder('chair', mood.apricot),
};
