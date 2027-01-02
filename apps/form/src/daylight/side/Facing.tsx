// Side by side without a person: a field of color on one side says what it is about, or what an answer does, and what you can do about it
// stands on the other. With the largest words the field goes on top.
import type { ReactNode } from 'react';
import { ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { Icon, Tap, Txt, type IconName } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Big, Steady } from './parts';
import { useSeam } from './Stand';
import { k, sizes, tone } from './tokens';

/** Two sides. `left` stands in the field. */
export function Facing({ tint = tone.work, left, children, h, share, style, testID, flip }: { tint?: string; left: ReactNode; children?: ReactNode; /** At least this tall. */ h?: number; /** How much of the width the field takes. */ share?: number; /** The field stands on the right. */ flip?: boolean; style?: StyleProp<ViewStyle>; testID?: string }) {
  const styles = useStyles(), { roomy } = useLook(), { seam, gap, edge, width } = useSeam(), wide = share ? Math.round(width * share) : seam;
  if (roomy) return <View testID={testID} style={style}><View style={[styles.onTop, { backgroundColor: tint, paddingHorizontal: edge }]}>{left}</View><View style={{ paddingHorizontal: edge, paddingTop: space.s12 }}>{children}</View></View>;
  const field = <View key="field" style={[styles.field, flip && styles.flip, { width: wide, backgroundColor: tint, [flip ? 'paddingRight' : 'paddingLeft']: edge }]}>{left}</View>, words = <View key="words" style={[styles.words, flip ? { paddingLeft: edge, paddingRight: gap } : { paddingLeft: gap, paddingRight: edge }]}>{children}</View>;
  return <View testID={testID} style={[styles.row, h ? { minHeight: h } : null, style]}>{flip ? [words, field] : [field, words]}</View>;
}
/** What an answer comes to, large, with a few words under it. */
export function Says({ big, words, sub, testID, icon }: { big?: string; words: string; sub?: string; testID?: string; icon?: IconName }) {
  const styles = useStyles(), { narrow } = useLook(), long = (big?.length ?? 0) > 5;
  return <View testID={testID} accessible accessibilityLiveRegion="polite" accessibilityLabel={[big, words, sub].filter(Boolean).join(' ')} style={styles.says}>{icon ? <Icon name={icon} tone="action" /> : null}{big ? <Big as={long || narrow ? sizes.figureNarrow : sizes.figure} cap={1.2}>{big}</Big> : null}<Txt role="bodyStrong">{words}</Txt>{sub ? <Txt role="meta">{sub}</Txt> : null}</View>;
}
/** A column of choices. The one that is on is a bar of color. */
export function Choices<T extends string>({ options, value, onPick, label, many, testID, end }: { options: readonly { id: T; label: string; sub?: string }[]; value: readonly T[]; onPick: (id: T) => void; label: string; many?: boolean; testID: string; end?: (id: T) => ReactNode }) {
  const styles = useStyles();
  return <View accessibilityRole={many ? undefined : 'radiogroup'} accessibilityLabel={label}>{options.map((o) => { const on = value.includes(o.id); return <View key={o.id}><Tap role={many ? 'checkbox' : 'radio'} chosen={on} testID={`${testID}-${o.id}`} label={[o.label, o.sub].filter(Boolean).join('. ')} onPress={() => onPick(o.id)} style={[styles.choice, on && styles.choiceOn]}><View style={styles.grow}><Txt role="bodyStrong">{o.label}</Txt>{o.sub ? <Txt role="meta" tone="soft">{o.sub}</Txt> : null}</View>{on ? <Icon name="check" tone="action" box={size.iconSmall} /> : null}</Tap>{on && end ? end(o.id) : null}</View>; })}</View>;
}
/** A list of parts down the field, and the part that is open beside it. With the largest words the parts are a row on top. */
export function Index<T extends string>({ parts, at, onPick, tint = tone.today, children, h, foot }: { parts: readonly { id: T; label: string; mark?: boolean }[]; at: T; onPick: (id: T) => void; tint?: string; children: ReactNode; h?: number; /** Under the parts. */ foot?: ReactNode }) {
  const styles = useStyles(), { roomy, narrow } = useLook(), { edge } = useSeam();
  const one = (p: { id: T; label: string; mark?: boolean }) => <Tap key={p.id} role="tab" testID={`part-${p.id}`} chosen={p.id === at} label={p.label} onPress={() => onPick(p.id)} style={roomy ? [styles.top, p.id === at && styles.topOn] : [styles.part, { marginLeft: -edge, paddingLeft: edge }, p.id === at && styles.partOn]}><Steady to={narrow ? 1.2 : k.cue}><Txt role={p.id === at ? 'bodyStrong' : 'body'}>{p.label}</Txt></Steady>{p.mark ? <View style={styles.mark} /> : null}</Tap>;
  if (roomy) return <View><ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" style={{ backgroundColor: tint }} contentContainerStyle={{ paddingHorizontal: edge, gap: space.s8 }}>{parts.map(one)}</ScrollView><View style={{ paddingHorizontal: edge, paddingTop: space.s12 }}>{children}</View></View>;
  return <Facing tint={tint} h={h} share={k.index} left={<View accessibilityRole="tablist" style={styles.parts}>{parts.map(one)}{foot}</View>}>{children}</Facing>;
}
const useStyles = makeStyles(({ c }) => ({
  row: { flexDirection: 'row', alignItems: 'stretch' }, field: { ...sizes.fieldEnd, paddingVertical: space.s16, paddingRight: space.s8 }, flip: { ...sizes.fieldStart, paddingRight: 0, paddingLeft: space.s16 }, onTop: { ...sizes.block, paddingVertical: space.s16 }, words: { flex: 1, minWidth: 0 }, grow: { flex: 1, minWidth: 0 }, says: { gap: space.s4 },
  choice: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: space.s4, paddingVertical: space.s8, paddingHorizontal: space.s8, marginHorizontal: -space.s8, marginBottom: space.s2, ...sizes.setRow }, choiceOn: { backgroundColor: tone.today },
  parts: { marginVertical: -space.s4 }, part: { minHeight: size.target, justifyContent: 'center', marginRight: -space.s8 }, partOn: { backgroundColor: c.page, ...sizes.partOn }, top: { minHeight: size.target, justifyContent: 'center' }, topOn: { ...sizes.partTop, borderBottomColor: c.ink }, mark: { position: 'absolute', right: space.s8, top: space.s8, ...sizes.nameDot, backgroundColor: c.care },
}));
