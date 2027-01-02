// How a page without a large person begins: its own tone, one huge number or its name, and a line about it. Also the few controls
// those pages share: a line that turns something on or off, and a question that opens its answer.
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Arrive, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { wash } from '../shared/tokens';
import { Band, type Tone } from './alive';
import { big, gutter, sizes } from './tokens';
import { Top } from './Top';
import { Count, Title } from './words';

/** `number` counts up as the page opens, with `unit` beside it. */
export function Lead({ tone = 'dawn', title, number, say, unit, line, right, children, testID }: { tone?: Tone; title: string; number?: number; say?: (n: number) => string; unit?: string; line?: string; right?: ReactNode; children?: ReactNode; testID?: string }) {
  const styles = useStyles(), { short, width } = useLook(), on = tone === 'green' ? 'onAction' as const : 'ink' as const, letters = number === undefined ? 1 : (say ? say(number) : `${number}`).length;
  return <Band id="lead" tone={tone} first testID={testID}><Top right={right ?? <View />} on="white" /><View style={styles.lead}><Title tone={on}>{title}</Title>
    {number === undefined ? null : <View accessible accessibilityLabel={`${say ? say(number) : number} ${unit ?? ''}`} style={styles.number}><Count to={number} say={say} as={Math.min(short ? big.large : big.hero, (width - gutter * 2) / (letters * 0.5))} cap={1} tone={on} /><Txt role="sectionTitle" tone={on} style={styles.unit}>{unit}</Txt></View>}
    {line ? <Txt tone={on}>{line}</Txt> : null}{children}</View></Band>;
}
/** Something that is on or off. */
export function Flip({ title, sub, on, onChange, testID, bare }: { /** No line above it. */ bare?: boolean; title: string; sub?: string; on: boolean; onChange: (on: boolean) => void; testID: string }) {
  const styles = useStyles();
  return <Tap role="switch" testID={testID} chosen={on} label={[title, sub].filter(Boolean).join('. ')} onPress={() => onChange(!on)} style={[styles.flip, bare && styles.bare]}><View style={styles.grow}><Txt role="bodyStrong">{title}</Txt>{sub ? <Txt role="meta" tone="soft">{sub}</Txt> : null}</View><View style={[styles.track, bare && styles.trackBare, on && styles.trackOn]}><View style={[styles.knob, bare && !on && styles.knobBare]} /></View></Tap>;
}
/** A question in plain words. Its answer opens under it. */
export function Ask({ q, children, testID }: { q: string; children: string; testID: string }) {
  const [open, setOpen] = useState(false), styles = useStyles();
  return <View><Tap testID={testID} label={q} open={open} onPress={() => setOpen(!open)} style={styles.flip}><Txt role="bodyStrong" style={styles.grow}>{q}</Txt><Icon name={open ? 'chevron-up' : 'chevron-down'} tone="action" box={size.iconSmall} /></Tap>{open ? <Arrive fast><Txt style={styles.answer}>{children}</Txt></Arrive> : null}</View>;
}
const useStyles = makeStyles(({ c }) => ({
  bare: { borderTopWidth: 0 }, grow: { flex: 1, minWidth: 0 }, lead: { paddingHorizontal: gutter, paddingTop: space.s4, paddingBottom: space.s20, gap: space.s4 }, number: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.s12 }, unit: { flexShrink: 1 }, answer: { paddingBottom: space.s16 },
  flip: { flexDirection: 'row', alignItems: 'center', gap: space.s16, minHeight: sizes.row.minHeight, paddingVertical: space.s8, borderTopWidth: sizes.hair, borderTopColor: c.line }, track: { ...sizes.track, backgroundColor: wash.leafDeep, justifyContent: 'center', alignItems: 'flex-start' }, trackBare: { backgroundColor: c.panel }, knobBare: { backgroundColor: c.off }, trackOn: { backgroundColor: c.action, alignItems: 'flex-end' }, knob: { ...sizes.knob, backgroundColor: c.panel },
}));
