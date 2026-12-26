// The words and controls on each page of the book. Pictures live in ../scenes.
import type { SharedValue } from 'react-native-reanimated';
import type { TopicId } from '../facts';
import type { Answers, PageId } from '../model';
import { FirstPage, SavePage } from './finish';
import { PlanPage } from './plan';
import { ExperiencePage, GearPage, GoalPage, LookPage, TimePage, WelcomePage, YouPage } from './questions';
import { CarefulPage, CheckPage, PausePage } from './safety';
import { WeekPage } from './week';

export type PageProps = Readonly<{
  page: PageId;
  answers: Answers;
  update: (patch: Partial<Answers>) => void;
  go: (to: PageId) => void;
  openWhy: (topic?: TopicId) => void;
  /** The picture's mechanism, for controls that are part of the picture. */
  p: SharedValue<number>;
  restart: () => void;
}>;

export function PageBody(props: PageProps) {
  switch (props.page) {
    case 'welcome': return <WelcomePage {...props} />;
    case 'goal': return <GoalPage {...props} />;
    case 'experience': return <ExperiencePage {...props} />;
    case 'you': return <YouPage {...props} />;
    case 'gear': return <GearPage {...props} />;
    case 'week': return <WeekPage {...props} />;
    case 'time': return <TimePage {...props} />;
    case 'careful': return <CarefulPage {...props} />;
    case 'check': return <CheckPage {...props} />;
    case 'pause': return <PausePage {...props} />;
    case 'look': return <LookPage {...props} />;
    case 'plan': return <PlanPage {...props} />;
    case 'save': return <SavePage {...props} />;
    case 'first': return <FirstPage {...props} />;
    default: return null;
  }
}
