// Every picture in the book, by topic.
import type { SceneDef } from '../kit';
import type { TopicId } from '../facts';
import { bags } from './Bags';
import { careful } from './Careful';
import { chair } from './Chair';
import { cover } from './Cover';
import { experience } from './Experience';
import { first } from './First';
import { gear } from './Gear';
import { goal } from './Goal';
import { look } from './Look';
import { people } from './People';
import { plan } from './Plan';
import { save } from './Save';
import { stairs } from './Stairs';
import { steady } from './Steady';
import { stronger } from './Stronger';
import { time } from './Time';
import { week } from './Week';
import { you } from './You';

export const SCENES: Readonly<Record<TopicId, SceneDef>> = {
  welcome: cover, goal, stairs, bags, chair, steady, people, stronger,
  experience, you, gear, week, time, careful, look, plan, save, first,
};
