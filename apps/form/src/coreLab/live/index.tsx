import { FormRuntime } from '../../FormRuntime';
import { IllustrationProvider } from '../../features/shared/illustration';
import { TrainingSlot } from '../../features/training';
import { SettingsSlot } from '../../settings';
import { AthleteEdition, studioAthlete } from '../athlete';
import type { Edition } from '../contract';
import { dawn } from '../dawn';
import { grove } from '../grove';
import { pace } from '../pace';
import { LiveDesign } from './context';
import { LiveGroups } from './groups';

const directions = { dawn, grove, pace };
const renderers = [studioAthlete];

export function EditionRuntime({ edition }: { edition: Edition }) {
  const design = directions[edition];
  return (
    <LiveDesign.Provider value={design}>
      <AthleteEdition.Provider value={edition}>
        <IllustrationProvider renderers={renderers}>
          <FormRuntime
            renderSettings={ctx => <SettingsSlot {...ctx} />}
            renderHome={ctx => <TrainingSlot {...ctx} />}
            renderCommunity={ctx => <LiveGroups ctx={ctx} design={design} />}
          />
        </IllustrationProvider>
      </AthleteEdition.Provider>
    </LiveDesign.Provider>
  );
}
