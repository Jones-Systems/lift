import { useRef, useState } from 'react';
import { View } from 'react-native';
import { haptic } from '../../../../features/shared/motion';
import { Fold, useFold } from '../plan/fold';
import { WayBack } from '../plan/WayBack';
import { d } from '../ui';

type Change<Key> = { at: Key; id: number; text: string; undo(): void };

/** Keeps the last change made on a page, and which of its controls made it. */
export function useChanged<Key extends string>() {
  const [change, set] = useState<Change<Key>>();
  return {
    change,
    said: (at: Key, text: string, undo: () => void) => set(old => ({ at, id: (old?.id ?? 0) + 1, text, undo })),
    clear: () => set(undefined),
  };
}

/** What just changed, opening right under the control that changed it, with the way back beside it. */
export function Changed<Key extends string>({ at, changed: { change, clear } }: { at: Key; changed: ReturnType<typeof useChanged<Key>> }) {
  const mine = change?.at === at ? change : undefined;
  const fold = useFold(!!mine);
  // The words stay while the line closes.
  const last = useRef(mine);
  if (mine) last.current = mine;
  const shown = last.current;
  return (
    <Fold fold={fold}>
      {shown && <View style={{ paddingTop: d.gap.xs }}><WayBack key={shown.id} text={shown.text} undo={() => { haptic('light'); shown.undo(); clear(); }} /></View>}
    </Fold>
  );
}
