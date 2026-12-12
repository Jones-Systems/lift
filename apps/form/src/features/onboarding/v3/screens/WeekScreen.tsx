// Week: the card of seven days and the hint that appears when a rest day is tapped with nothing picked up.
// The container owns the move (`moveWorkoutDay`) and which day is picked; this screen only draws them.
import { useLiveDesign } from '../../../../coreLab/live/context';
import { Txt } from '../../../../variants/a/primitives';
import { Entrance } from '../../../shared/motionPrimitives';
import type { Weekday } from '../../flow';
import { ScreenHead } from '../../../../coreLab/live/onboarding/Head';
import { RefusalFlash, ScreenBody, useRefusal } from '../controls';
import { COPY } from '../copy';
import { WeekCard } from '../WeekCard';
import { WEEKDAY_LONG } from '../weekPlacement';
import type { ScreenCtx } from './context';

export function WeekScreen({ ctx, minutes, picked, hint, onCell }: {
  ctx: ScreenCtx; minutes: number; picked: Weekday | null; hint: boolean; onCell: (day: Weekday) => void;
}) {
  const gate = useRefusal();
  const theme = useLiveDesign()?.theme;
  const sub = theme && picked !== null ? COPY.week.moving(`${WEEKDAY_LONG[picked - 1]}’s workout`) : COPY.week.sub;
  return (
    <>
      <ScreenHead display={!!theme} title={COPY.week.title} sub={sub} titleRef={ctx.titleRef} />
      <ScreenBody>
        <Entrance from="scale">
          <WeekCard weekdays={ctx.draft.weekdays ?? []} minutes={minutes} today={ctx.today} picked={picked} onCell={onCell} />
        </Entrance>
        <RefusalFlash trigger={gate.count}>
          {hint ? <Txt role="meta" tone="secondary" testID="a-week-hint"
            style={theme && { color: theme.muted, fontFamily: theme.body }}>{COPY.week.hint}</Txt> : null}
        </RefusalFlash>
      </ScreenBody>
    </>
  );
}
