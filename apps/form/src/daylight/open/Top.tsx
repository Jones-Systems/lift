// A page no person leads: its title, and the one thing people came for, on a color of its own. The rest of the page follows below.
import { createContext, useContext, useState, type ReactNode, type Ref } from 'react';
import { ScrollView, View } from 'react-native';
import { useForm } from '../../whole/core/store';
import { Txt, type TxtProps } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { useLightClock } from '../shared/clock';
import { rich } from '../shared/tokens';
import { Curve, Glass } from './Mat';
import { k, SAFE, sizes } from './tokens';

/** `deep` is full green with white words. `plain` is the page itself. */
export type TopTone = 'deep' | 'aqua' | 'leaf' | 'sun' | 'peach' | 'plain';
const color: Record<Exclude<TopTone, 'deep' | 'plain'>, string> = { aqua: rich.wash.aqua, leaf: rich.wash.leaf, sun: rich.wash.sun, peach: rich.wash.sandDeep };
const Deep = createContext(false);
export const useDeep = () => useContext(Deep);
/** Words that turn white, or pale, on full green. */
export function On({ quiet, style, ...rest }: Omit<TxtProps, 'tone'> & { quiet?: boolean }) { const deep = useDeep(), styles = useStyles(); return <Txt {...rest} tone={deep ? 'onAction' : quiet ? 'soft' : 'ink'} style={[deep && quiet && styles.pale, style]} />; }

export function Top({ tone = 'aqua', title, sub, end, head, children, foot, testID, scroller, noBack }: {
  tone?: TopTone; title?: string; /** A line under the title. */ sub?: string; /** Beside the title. */ end?: ReactNode; /** What stands on the color. */ head?: ReactNode; children?: ReactNode; /** Stays in view at the bottom. */ foot?: ReactNode; testID?: string; scroller?: Ref<ScrollView>; /** A tab, even when something lies under it. */ noBack?: boolean;
}) {
  const styles = useStyles(), { c, palette, roomy } = useLook(), { back } = useForm(), spot = useSpot(), [tall, setTall] = useState<number>(k.pageTop), [past, setPast] = useState<'top' | 'on' | 'off'>('top'), canBack = spot.canBack && !noBack, deep = tone === 'deep';
  const fill = tone === 'plain' ? c.page : deep ? c.action : palette === 'day' ? color[tone] : c.stage, moved = (y: number) => { const now = y < 4 ? 'top' : y > tall - SAFE.top - (canBack ? sizes.glass.height : 0) ? 'off' : 'on'; if (now !== past) setPast(now); };
  useLightClock(deep && past !== 'off' && spot.showing);
  return <View testID={testID} style={styles.page}>
    <ScrollView ref={scroller} testID={testID ? `${testID}-scroll` : undefined} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} scrollEventThrottle={16} onScroll={(e) => moved(e.nativeEvent.contentOffset.y)} contentContainerStyle={{ paddingBottom: foot ? space.s24 : spot.bottom }}>
      <Deep.Provider value={deep}><View onLayout={(e) => setTall(e.nativeEvent.layout.height)} style={[styles.top, tone === 'plain' && styles.topPlain, { backgroundColor: fill }]}>
        {title || end ? <View style={[styles.head, canBack && !roomy && styles.headBack, canBack && roomy && styles.headLow]}><View style={styles.words}>{title ? <On role="pageTitle" accessibilityRole="header">{title}</On> : null}{sub ? <On role="meta" quiet digits>{sub}</On> : null}</View>{end}</View> : canBack ? <View style={styles.room} /> : null}
        {head}{tone === 'plain' ? null : <View pointerEvents="none" style={styles.edge}><Curve /></View>}
      </View></Deep.Provider>
      <View style={[styles.body, tone === 'plain' && styles.bodyPlain]}>{children}</View>
    </ScrollView>
    {past === 'top' ? null : <View pointerEvents="none" style={[styles.clock, canBack && styles.clockBack, { backgroundColor: past === 'on' ? fill : c.page }]} />}
    {canBack ? <View style={styles.back}><Glass icon="chevron-left" label="Back" testID="back" onPress={back} /></View> : null}
    {foot ? <View style={[styles.foot, { paddingBottom: spot.place === 'cover' ? spot.bottom : spot.bottom - space.s12 }]}>{foot}</View> : null}
  </View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  page: { flex: 1, backgroundColor: c.page }, pale: { color: rich.wash.aquaDeep }, top: { paddingTop: SAFE.top, paddingHorizontal: size.gutter, paddingBottom: k.curve + space.s8, gap: space.s16 }, topPlain: { paddingBottom: space.s8 }, edge: { position: 'absolute', left: 0, right: 0, bottom: 0, height: k.curve },
  head: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', gap: space.s12, minHeight: sizes.glass.height }, headBack: { paddingLeft: sizes.glass.width + space.s4 }, headLow: { paddingTop: sizes.glass.height + space.s8 }, words: roomy ? {} : { flex: 1, minWidth: 0 }, room: { height: sizes.glass.height - space.s8 },
  body: { paddingHorizontal: size.gutter, paddingTop: space.s8, gap: space.s32 }, bodyPlain: { paddingTop: space.s8 }, clock: { position: 'absolute', top: 0, left: 0, right: 0, height: SAFE.top - space.s8 }, clockBack: { height: SAFE.top + sizes.glass.height + space.s4 },
  back: { position: 'absolute', left: space.s12, top: SAFE.top, backgroundColor: c.panel, ...sizes.glass, alignItems: 'center', justifyContent: 'center' }, foot: { paddingHorizontal: size.gutter, paddingTop: space.s8, backgroundColor: c.page },
}));
