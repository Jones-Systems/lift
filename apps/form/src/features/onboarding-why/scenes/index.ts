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
  bags: placeholder('bags', mood.leaf),
  chair: placeholder('chair', mood.sky),
  steady: placeholder('steady', mood.lilac),
  people: placeholder('people', mood.marigold),
  stronger: placeholder('stronger', mood.pink),
  experience: placeholder('book', mood.sky),
  you: placeholder('kettle', mood.marigold),
  gear: placeholder('counter', mood.leaf),
  week: placeholder('moon', mood.dusk),
  time: placeholder('clock', mood.coral),
  careful: placeholder('box', mood.mint),
  look: placeholder('glasses', mood.lilac),
  plan: placeholder('book', mood.marigold),
  save: placeholder('home', mood.sky),
  first: placeholder('chair', mood.pink),
};
