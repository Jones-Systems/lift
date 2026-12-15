import { COPY } from '../copy';
import { BuildingRows, type BuildRow } from '../BuildingRows';
import { ScreenHead } from '../../../../coreLab/live/onboarding/Head';
import { ScreenBody } from '../controls';
import type { ScreenCtx } from './context';

/** Building: the rows say what is happening and what to do about a failure. There is no Back while it runs. */
export function BuildingScreen({ ctx, rows, onEditAnswers }: { ctx: ScreenCtx; rows: readonly BuildRow[]; onEditAnswers?: () => void }) {
  return (
    <>
      <ScreenHead title={COPY.building.title} titleRef={ctx.titleRef} />
      <ScreenBody><BuildingRows rows={rows} onEditAnswers={onEditAnswers} /></ScreenBody>
    </>
  );
}
