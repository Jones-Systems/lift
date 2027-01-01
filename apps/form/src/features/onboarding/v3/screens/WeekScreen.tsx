// Week: the card of seven days and the hint that appears when a rest day is tapped with nothing picked up.
// The container owns the move (`moveWorkoutDay`) and which day is picked; this screen only draws them.
import { Txt } from '../../../../variants/a/primitives';
import { Entrance } from '../../../shared/motionPrimitives';
import type { Weekday } from '../../flow';
import { RefusalFlash, ScreenBody, ScreenHead, useRefusal } from '../controls';
import { COPY } from '../copy';
import { WeekCard } from '../WeekCard';
import type { ScreenCtx } from './context';

export function WeekScreen({ ctx, minutes, picked, hint, onCell }: {
  ctx: ScreenCtx; minutes: number; picked: Weekday | null; hint: boolean; onCell: (day: Weekday) => void;
}) {
  const gate = useRefusal();
  return (
    <>
      <ScreenHead title={COPY.week.title} sub={COPY.week.sub} titleRef={ctx.titleRef} />
      <ScreenBody>
        <Entrance from="scale">
          <WeekCard weekdays={ctx.draft.weekdays ?? []} minutes={minutes} today={ctx.today} picked={picked} onCell={onCell} />
        </Entrance>
        <RefusalFlash trigger={gate.count}>
          {hint ? <Txt role="meta" tone="secondary" testID="a-week-hint">{COPY.week.hint}</Txt> : null}
        </RefusalFlash>
      </ScreenBody>
    </>
  );
}
