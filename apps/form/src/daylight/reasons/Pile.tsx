// A page as a pile of soft bands. Each band says one thing and carries its own control; the last one runs on to the end of the page.
import { Children, createContext, useContext, useState, type ReactNode, type Ref } from 'react';
import { ScrollView, View } from 'react-native';
import { useForm } from '../../whole/core/store';
import { Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Person, Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { wash, type Wash } from '../shared/tokens';
import { Fade, MenuButton, Pill, Pills } from './parts';
import { at, gutter } from './tokens';

export type Tone = Wash | 'stop' | 'care';
export function useWash(name: Tone = 'white'): string { const { c, palette } = useLook(); return name === 'stop' ? c.stopSoft : name === 'care' ? c.careSoft : name === 'white' ? c.panel : name === 'paper' ? c.page : palette === 'day' ? wash[name] : c.stage; }
/** The tones of a pile, in turn, so two bands that touch are never the same. */
export const turn: readonly Tone[] = ['aqua', 'sun', 'leaf'];
const Last = createContext<number | null>(null);

/** `move` stands beside the title, on the first band. Only one person on a page moves. */
export function Pile({ testID, title, over, intro, move, still, trailing, foot, children, scroller, top, bare }: { testID?: string; title?: string; /** A short line above it. */ over?: string; intro?: string; move?: string | null; /** Holds the person still. */ still?: boolean; trailing?: ReactNode; /** Stays in view. */ foot?: ReactNode; children?: ReactNode; scroller?: Ref<ScrollView>; /** Stands in the place of the title. */ top?: ReactNode; /** No way back and no menu: the page has its own. */ bare?: boolean }) {
  const styles = useStyles(), spot = useSpot(), { back } = useForm(), { roomy, short, narrow, c } = useLook(), [under, setUnder] = useState(false), [footHigh, setFootHigh] = useState<number>(size.button), list = Children.toArray(children), end = spot.bottom + space.s24 + (foot ? footHigh + space.s8 : 0), shown = move && !roomy;
  return <View testID={testID} style={styles.page}>
    <ScrollView ref={scroller} testID={testID ? `${testID}-scroll` : undefined} keyboardShouldPersistTaps="handled" scrollEventThrottle={32} onScroll={(e) => { const now = e.nativeEvent.contentOffset.y > space.s8; if (now !== under) setUnder(now); }} contentContainerStyle={[styles.grows, { paddingTop: bare ? spot.top : spot.top + size.target + space.s12 }]}>
      {top ?? <View style={[styles.head, shown && styles.headWith]}><View style={[styles.grow, shown && styles.headWords]}>{over ? <Txt role="meta" tone="soft">{over}</Txt> : null}{title ? <Txt role={roomy && (short || narrow) ? 'exerciseTitle' : 'pageTitle'} accessibilityRole="header">{title}</Txt> : null}{intro ? <Txt tone="soft">{intro}</Txt> : null}</View>
        {shown ? <View style={[styles.headPerson, short ? at.headPersonShort : at.headPerson]}><Person id={move} playing={!still} /></View> : null}</View>}
      {list.map((band, i) => <Last.Provider key={i} value={i === list.length - 1 ? end : null}>{band}</Last.Provider>)}
    </ScrollView>
    {bare ? under ? <View pointerEvents="none" style={[styles.clock, { height: spot.top }]} /> : null : <View pointerEvents="box-none" style={[styles.top, { paddingTop: spot.top }, under && styles.topOn]}><IconButton bare icon="chevron-left" label="Back" testID="back" onPress={back} /><View style={styles.topEnd}>{trailing}{spot.place === 'cover' ? null : <MenuButton />}</View></View>}
    {foot ? <View pointerEvents="box-none" onLayout={(e) => setFootHigh(Math.max(size.button, e.nativeEvent.layout.height - spot.bottom))} style={[styles.foot, { paddingBottom: spot.bottom - (spot.place === 'cover' ? 0 : space.s12) }]}><View pointerEvents="none" style={styles.fade}><Fade color={c.panel} id="foot-fade" by={0.18} /></View>{foot}</View> : null}
  </View>;
}
/** One band. Its words are on the tone itself; nothing inside it has a box of its own. */
export function Band({ tone = 'white', title, sub, move, live, big, side, children, testID, beside }: { /** The words and controls stand beside the person, not under. */ beside?: boolean; tone?: Tone; title?: string; sub?: string | null; /** Someone doing this, at the right. */ move?: string | null; /** Moves. One on a page. */ live?: boolean; /** The line someone should read first. */ big?: boolean; side?: ReactNode; children?: ReactNode; testID?: string }) {
  const styles = useStyles(), ground = useWash(tone), end = useContext(Last), { roomy, narrow } = useLook(), box = narrow ? at.bandPicSmall : at.bandPic;
  return <View testID={testID} style={[styles.band, { backgroundColor: ground }, end !== null && { flexGrow: 1, paddingBottom: end }]}>
    {title || sub || move ? <View style={styles.bandHead}><View style={styles.grow}>{title ? <Txt role={big ? 'exerciseTitle' : 'sectionTitle'} accessibilityRole="header">{title}</Txt> : null}{sub ? <Txt>{sub}</Txt> : null}{beside ? <View style={styles.beside}>{children}</View> : null}</View>
      {move && !roomy ? <View style={{ width: box, height: box }}>{live ? <Person id={move} /> : <Pic id={move} box={box} start plain />}</View> : side}</View> : null}
    {beside ? null : children}
  </View>;
}

/* ---------------- choosing, on a band ---------------- */

/** A line with a round mark: one of a few, or on and off. */
export function Mark({ title, sub, on, onPress, testID, role = 'radio', left, last }: { title: string; sub?: string | null; on: boolean; onPress: () => void; testID?: string; role?: 'radio' | 'checkbox' | 'switch'; left?: ReactNode; last?: boolean }) {
  const styles = useStyles();
  return <Tap testID={testID} role={role} chosen={on} label={[title, sub].filter(Boolean).join(', ')} onPress={onPress} style={[styles.mark, !last && styles.markUnder]}>{left}<View style={styles.grow}><Txt role={on ? 'bodyStrong' : 'body'}>{title}</Txt>{sub ? <Txt role="meta" tone="soft">{sub}</Txt> : null}</View>
    {role === 'switch' ? <View style={[styles.track, on && styles.trackOn]}><View style={[styles.knob, on && styles.knobOn]} /></View> : <View style={[styles.ring, role === 'checkbox' && styles.square, on && styles.ringOn]}>{on ? <Icon name="check" tone="onAction" box={size.iconSmall} /> : null}</View>}</Tap>;
}
/** A few words, one of them chosen. */
export function OneOf<T extends string>({ options, value, onChange, testID, label, quiet }: { /** On a white sheet. */ quiet?: boolean; options: readonly { id: T; label: string }[]; value: T | null; onChange: (id: T) => void; testID: string; label: string }) {
  return <View accessibilityRole="radiogroup" accessibilityLabel={label}><Pills>{options.map((o) => <Pill key={o.id} ground={!quiet} role="radio" testID={`${testID}-${o.id}`} label={o.label} on={o.id === value} onPress={() => onChange(o.id)} />)}</Pills></View>;
}
/** Steps to follow, in order. */
export const Steps = ({ of, tone = 'action' }: { of: readonly string[]; tone?: 'action' | 'stop' }) => { const styles = useStyles(); return <View style={styles.steps}>{of.map((x, i) => <View key={x} style={styles.step}><Txt role="sectionTitle" tone={tone} digits style={at.stepNo}>{`${i + 1}`}</Txt><Txt style={styles.stepWords}>{x}</Txt></View>)}</View>; };

const useStyles = makeStyles(({ c, short, narrow }) => ({
  page: { flex: 1, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, grows: { flexGrow: 1 },
  head: { paddingHorizontal: gutter, paddingBottom: at.shoulder + space.s20 }, headWith: { flexDirection: 'row', alignItems: 'flex-end', paddingBottom: at.shoulder }, headWords: { alignSelf: 'center', paddingBottom: space.s16, gap: space.s4 }, headPerson: { marginRight: -gutter + space.s4 },
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: gutter - space.s12, paddingBottom: space.s4, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, topOn: { backgroundColor: c.page, borderBottomWidth: at.line, borderBottomColor: c.line }, topEnd: { flexDirection: 'row', alignItems: 'center', gap: space.s4 },
  clock: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: c.page },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: gutter, paddingTop: space.s32, gap: space.s8 }, fade: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  band: { borderTopLeftRadius: at.shoulder, borderTopRightRadius: at.shoulder, marginTop: -at.over, paddingHorizontal: gutter, paddingTop: short ? space.s24 : space.s32, paddingBottom: at.over + space.s20, gap: space.s12 }, bandHead: { flexDirection: 'row', alignItems: 'center', gap: narrow ? space.s8 : space.s12 },
  beside: { gap: space.s12, paddingTop: space.s8 }, mark: { minHeight: size.button, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s8 }, markUnder: { borderBottomWidth: at.line, borderBottomColor: c.stageDeep }, ring: { ...at.ring, borderColor: c.soft, alignItems: 'center', justifyContent: 'center' }, square: at.ringSquare, ringOn: { backgroundColor: c.action, borderColor: c.action },
  track: { ...at.track, backgroundColor: c.soft }, trackOn: { backgroundColor: c.action }, knob: { ...at.knob, backgroundColor: c.panel }, knobOn: at.knobOn, steps: { gap: space.s12 }, step: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s12 }, stepWords: { flex: 1, paddingTop: space.s4 },
}));
