// A first launch that ends by asking how much to show. The questions are ON7's; the last page is the app's own.
import { useState } from 'react';
import { HowMuchFirst } from '../areas/steps/HowMuch';
import type { FirstResult } from '../core/types';
import { LookProvider, textScale } from '../look';
import { SpotContext } from '../place';
import { L } from '../../variants/a/theme';
import { EasyToSeeFirst } from './EasyToSee';
import type { FirstLaunchProps } from './index';

export function StepsFirst({ onDone }: FirstLaunchProps) {
  const [r, setR] = useState<FirstResult | null>(null); if (!r) return <EasyToSeeFirst onDone={setR} />;
  const turn = r.turns?.[0] ?? r, finish = (on: boolean) => onDone({ ...r, areas: { ...r.areas, steps: { on } } });
  return <LookProvider palette={r.palette ?? 'day'} scale={textScale[r.textSize ?? 'standard']} calm={!!r.calm}><SpotContext.Provider value={{ place: 'cover', showing: true, canBack: false, top: L.viewport.safeTop, bottom: L.viewport.safeBottom + 12 }}>
    <HowMuchFirst name={turn.planName} id={turn.moves[0]?.id ?? 'standing-march'} onDone={finish} /></SpotContext.Provider></LookProvider>;
}
