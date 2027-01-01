// One workout on its own page, reached from Today, Coach and links. The same parts as Plan, with a way back.
import { useForm } from '../../core/store';
import type { Params } from '../../core/types';
import { Empty, Page, Stack, Txt } from '../../kit';
import { facts, WorkoutPlan } from './Moves';
import { sizeOf } from './Today';

export function Day({ p }: { p: Params }) {
  const { s, go } = useForm(), w = s.workouts.find((x) => x.id === p.id);
  if (!w) return <Page testID="day" title="Workout"><Empty title="This workout isn't in your plan any more" action="Open your plan" onAction={() => go('plan')} /></Page>;
  return <Page testID="day" kicker={facts(w)} title={w.name}><Stack gap="s20">{w.done ? null : <Txt tone="soft" digits>{sizeOf(w)}</Txt>}<WorkoutPlan w={w} opened={p.open} /></Stack></Page>;
}
