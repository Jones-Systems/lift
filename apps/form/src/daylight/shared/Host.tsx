// Runs one version: the shared facts around it, the Daylight colors, the text size, and the name of the screen in view.
import { useEffect } from 'react';
import { View } from 'react-native';
import { announceScreen } from '../../gallery/announce';
import { SimulatedChrome } from '../../variants/a/frame';
import { TextScaleOverride, useAccessibilityPrefs, useTextScale } from '../../variants/a/theme';
import { fromFirst } from '../../whole/core/facts';
import { FormProvider, useForm } from '../../whole/core/store';
import type { Nav, State } from '../../whole/core/types';
import { firstLaunches } from '../../whole/first';
import { Txt } from '../../whole/kit';
import { LookProvider, makeStyles, textScale } from '../../whole/look';
import { mark, markSpot } from './tokens';
import { holdsPlace, type Version } from './version';

/** The screen on top right now. */
export const inView = (nav: Nav) => nav.sheet ?? nav.covers.at(-1) ?? nav.stacks[nav.tab].at(-1);

export function Host({ version, start }: { version: Version; start: () => State }) {
  return <FormProvider start={start}><Lit version={version} /></FormProvider>;
}
function Lit({ version }: { version: Version }) {
  const { s } = useForm(), asked = useTextScale().fontScale, system = useAccessibilityPrefs();
  return <LookProvider palette={system.increaseContrast ? 'clear' : s.prefs.palette} scale={Math.max(asked, textScale[s.prefs.text])} calm={s.prefs.calm || system.reduceMotion}><Inside version={version} /></LookProvider>;
}
function Inside({ version }: { version: Version }) {
  const { s, endFirst } = useForm(), styles = useStyles(), { Frame } = version, First = version.First ?? firstLaunches.on6 ?? firstLaunches.simple;
  const name = s.first ? 'first' : s.nav.coach ? 'coach' : inView(s.nav)?.name ?? 'today', holding = s.first ? !version.First : holdsPlace(version, name);
  useEffect(() => { announceScreen(name); }, [name]);
  return <View testID={s.first ? 'first' : 'form-app'} style={styles.app}>
    {s.first ? <First onDone={(result) => endFirst((facts) => fromFirst(facts, result))} /> : <Frame />}
    {holding ? <View pointerEvents="none" testID="stand-in" style={styles.spot}><TextScaleOverride fontScale={1}><View style={styles.mark}><Txt role="caption">Stand-in, not designed yet</Txt></View></TextScaleOverride></View> : null}
    <SimulatedChrome />
  </View>;
}
const useStyles = makeStyles(({ c }) => ({
  app: { flex: 1, backgroundColor: c.page, overflow: 'hidden' },
  spot: { position: 'absolute', left: 0, right: 0, ...markSpot, alignItems: 'center' }, mark: { ...mark, backgroundColor: c.careSoft },
}));
