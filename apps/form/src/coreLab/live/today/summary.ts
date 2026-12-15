import type { Exercise, PerformedSet, Plan, PlanItem, Preferences, ScheduleDay, WorkoutSession } from '../../../api/domain';
import { formatDay, formatTime } from '../../../features/schedule/dates';
import { movementWord, setWord } from '../../../features/shared/copy';
import { figureMovementFor, type FigureMovement } from '../../../features/shared/illustration';
import { TC } from '../../../features/training/copy';
import { HC } from '../../../features/training/hubCopy';
import { isConfirmed, loadLabel, orderedOccurrences, plannedSets, plural, repsRange, startedTime } from '../../../features/training/model';
import type { TodayCardProps } from '../../../features/training/TodayCard';
import type { Direction } from '../../contract';

export type LiveTodayProps = TodayCardProps & {
  design: Direction;
  exercises?: Readonly<Record<string, Pick<Exercise, 'name'>>>;
  loadUnit?: Preferences['loadUnit'];
};

type SummaryProps = Pick<LiveTodayProps, 'card' | 'exercises' | 'loadUnit'>;
type Move = Pick<PlanItem, 'id' | 'exerciseId' | 'targetKg'> & {
  name: string;
  movement?: FigureMovement;
  target: string;
  recorded: PerformedSet[];
};
export type Workout = {
  moves: Move[];
  next: number;
  total: number;
  logged?: number;
  metric: string;
  facts: string[];
  loadUnit?: Preferences['loadUnit'];
};
export type Summary = {
  eyebrow?: string;
  title?: string;
  note?: string;
  firstPlan?: boolean;
  workout?: Workout;
};

export function load(kg: number, unit?: Preferences['loadUnit']) {
  return unit && kg > 0 ? ` at ${loadLabel(kg, unit)}` : '';
}

function describeWorkout(card: { session: WorkoutSession } | { plan: Plan }, { exercises, loadUnit }: SummaryProps): Workout {
  const move = (item: PlanItem, index: number): Move => {
    const name = exercises?.[item.exerciseId]?.name;
    return {
      id: item.id, exerciseId: item.exerciseId, targetKg: item.targetKg,
      name: name || `Movement ${index + 1}`, movement: figureMovementFor({ exerciseId: item.exerciseId, name }) ?? undefined,
      target: `${setWord(item.setTarget)} of ${repsRange(item.repMin, item.repMax)}${load(item.targetKg, loadUnit)}`,
      recorded: [],
    };
  };
  if ('plan' in card) {
    const { items, minutes } = card.plan;
    const total = items.reduce((sum, item) => sum + item.setTarget, 0);
    return { moves: items.map(move), next: 0, total, metric: `${minutes} min`, facts: [movementWord(items.length), setWord(total)] };
  }

  const { session } = card;
  const confirmed = session.sets.filter(isConfirmed);
  const occurrences = orderedOccurrences(session);
  const moves = occurrences.map(({ id, exerciseId, target }, index) => move({ ...target, id, exerciseId }, index));
  const byOccurrence = new Map(moves.map(move => [move.id, move] as const));
  for (const set of confirmed) byOccurrence.get(set.occurrenceId)?.recorded.push(set);
  const next = occurrences.findIndex((occurrence, index) => moves[index].recorded.length < occurrence.target.setTarget);
  return { moves, next, loadUnit, total: plannedSets(session), logged: confirmed.length,
    metric: plural(confirmed.length, 'set logged', 'sets logged'), facts: [] };
}

const nextLine = (next: ScheduleDay | null) => next ? HC.next(formatDay(next.date, 'short'), next.planName) : HC.nothingElse;
const withTime = (label: string, day: ScheduleDay | null) => [label, formatTime(day?.time)].filter(Boolean).join(' · ');

export function summarize(props: SummaryProps): Summary {
  const { card } = props;
  switch (card.kind) {
    case 'active':
      return { eyebrow: HC.inProgress(startedTime(card.session.startedAt)), title: card.session.planSnapshot.name,
        workout: describeWorkout(card, props) };
    case 'scheduled':
      return { eyebrow: withTime(HC.today, card.day), title: card.day.planName,
        workout: card.plan ? describeWorkout({ plan: card.plan }, props) : undefined,
        note: card.day.movedFrom ? HC.movedFrom(formatDay(card.day.movedFrom, 'short')) : undefined };
    case 'fallback':
      return { eyebrow: HC.yourPlan, title: card.plan.name, workout: describeWorkout(card, props) };
    case 'done':
    case 'skipped':
      return { eyebrow: card.kind === 'done' ? HC.doneToday : HC.skippedToday, title: card.day.planName, note: nextLine(card.next) };
    case 'rest':
      return { eyebrow: HC.restDay, title: card.templateEmpty ? HC.noTrainingDays : HC.nothingScheduled,
        note: card.templateEmpty ? HC.pickDays : nextLine(card.next) };
    case 'firstPlan':
      return { firstPlan: true, title: TC.firstPlan.title, note: TC.firstPlan.body };
    case 'preview': {
      const { day, plan, date, isPast } = card;
      return { eyebrow: withTime(formatDay(date, 'short'), day), title: day?.planName ?? HC.rest,
        note: day && isPast ? day.status === 'done' ? HC.done : day.status === 'skipped' ? HC.skipped : HC.notLogged : undefined,
        workout: day && !isPast && plan ? describeWorkout({ plan }, props) : undefined };
    }
    case 'loading':
    case 'noPlan':
      return {};
  }
}
