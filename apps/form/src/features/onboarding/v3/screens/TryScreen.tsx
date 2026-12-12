import type { Ref } from 'react';
import type { Text } from 'react-native';
import { COPY } from '../copy';
import { ScreenBody, ScreenHead } from '../controls';
import { TryCard, type Reps } from '../TryCard';

/** The practice set. Nothing here is saved; the figure above follows `reps`. */
export function TryScreen({ reps, onRep, titleRef }: { reps: Reps; onRep: () => void; titleRef?: Ref<Text> }) {
  return (
    <>
      <ScreenHead eyebrow={COPY.try.eyebrow} title={COPY.try.title} sub={reps === 3 ? COPY.try.bodyDone : COPY.try.body} titleRef={titleRef} />
      <ScreenBody><TryCard reps={reps} onRep={onRep} /></ScreenBody>
    </>
  );
}
