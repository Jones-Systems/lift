// Every screen of the app, by name. An area adds its own in its folder; nothing else needs to change.
import type { Screens } from '../core/screen';
import { screens as account } from './account';
import { screens as body } from './body';
import { screens as learn } from './learn';
import { screens as library } from './library';
import { screens as people } from './people';
import { screens as signIn } from './sign-in';
import { screens as snacks } from './snacks';
import { screens as steps, withSteps } from './steps';
import { screens as today } from './today';
import { screens as workout } from './workout';

export const screens: Screens = withSteps({ ...today, ...workout, ...learn, ...body, ...people, ...snacks, ...account, ...library, ...signIn, ...steps });
