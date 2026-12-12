import type { ComponentProps } from 'react';
import { FormRuntime } from '../../FormRuntime';
import { IllustrationProvider } from '../../features/shared/illustration';
import { AthleteEdition, studioAthlete } from '../athlete';
import type { Edition } from '../contract';
import { dawn } from '../dawn';
import { grove } from '../grove';
import { pace } from '../pace';
import { LiveDesign } from './context';
import { LiveGroups } from './groups';

const directions = { dawn, grove, pace };
const renderers = [studioAthlete];

export function EditionRuntime({ edition, options }: { edition: Edition; options: ComponentProps<typeof FormRuntime> }) {
  const design = directions[edition];
  return (
    <LiveDesign.Provider value={design}>
      <AthleteEdition.Provider value={edition}>
        <IllustrationProvider renderers={renderers}>
          <FormRuntime {...options}
            renderCommunity={ctx => <LiveGroups ctx={ctx} design={design} />}
          />
        </IllustrationProvider>
      </AthleteEdition.Provider>
    </LiveDesign.Provider>
  );
}
