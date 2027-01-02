// More parts every page shares: a row that opens where it stands, a mark to turn something on, and words someone types or says.
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, TextInput, View } from 'react-native';
import { useInputType } from '../../variants/a/theme';
import { Icon, IconButton, Tap, Txt, type IconName } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { wash } from '../shared/tokens';
import { Big, Steady, Unfold, useLand } from './parts';
import { gutter, sizes } from './tokens';

/** One line of a page. Tapping it opens what it holds right there; without `children` it leads somewhere. */
export function Opens({ title, sub, left, end, open = false, onPress, children, testID, land = false, big, label, icon }: {
  title: string; sub?: string; left?: ReactNode; /** At the right, before the arrow. */ end?: ReactNode; open?: boolean; onPress: () => void; children?: ReactNode; testID?: string; /** An address named it. */ land?: boolean; big?: boolean; label?: string; /** In place of the arrow. */ icon?: IconName;
}) {
  const row = useLand(land), styles = useStyles();
  return <View ref={row} collapsable={false}><Tap testID={testID} open={children === undefined ? undefined : open} label={label ?? [title, sub].filter(Boolean).join('. ')} onPress={onPress} style={styles.row}>{left}<View style={styles.grow}>{big ? <Big as={sizes.name}>{title}</Big> : <Txt role="bodyStrong">{title}</Txt>}{sub ? <Txt role="meta" tone="soft" digits>{sub}</Txt> : null}</View>{end}
    <Icon name={icon ?? (children === undefined ? 'chevron-right' : open ? 'chevron-up' : 'chevron-down')} tone="soft" box={size.iconSmall} /></Tap>
    {children === undefined ? null : <Unfold open={open}><View style={styles.inside}>{children}</View></Unfold>}</View>;
}
/** On or off, as a round mark that fills. */
export function OnOff({ title, sub, on, onChange, testID, disabled }: { title: string; sub?: string; on: boolean; onChange: (on: boolean) => void; testID?: string; disabled?: boolean }) {
  const styles = useStyles();
  return <Tap role="switch" chosen={on} disabled={disabled} testID={testID} label={[title, sub].filter(Boolean).join('. ')} onPress={() => onChange(!on)} style={styles.row}><View style={styles.grow}><Txt role="bodyStrong">{title}</Txt>{sub ? <Txt role="meta" tone="soft">{sub}</Txt> : null}</View><Round on={on} /></Tap>;
}
export const Round = ({ on, small }: { on: boolean; small?: boolean }) => { const styles = useStyles(); return <View aria-hidden style={[styles.round, small && styles.roundSmall, on ? styles.roundOn : styles.roundOff]}>{on ? <Icon name="check" tone="onAction" box={small ? 14 : size.iconSmall} /> : null}</View>; };
/** One person or group, as a round mark with its first letter. */
export function Name({ name, on, small }: { name: string; /** Training right now. */ on?: boolean; small?: boolean }) { const styles = useStyles(); return <View aria-hidden style={[styles.name, small && styles.nameSmall, on && styles.nameOn]}><Steady to={1.1}><Txt role={small ? 'meta' : 'bodyStrong'}>{name[0]}</Txt></Steady></View>; }
/** A week as marks: done in green, planned in pale. */
export function WeekMarks({ done, of, label }: { done: number; of: number; label: string }) { const styles = useStyles(); return <View accessible accessibilityLabel={label} style={styles.weekMarks}>{Array.from({ length: of }, (_, i) => <Round key={i} small on={i < done} />)}</View>; }

/* ---------------- typing and talking ---------------- */

/** Words to type, or to say. Nothing is recorded: talking shows sample words, and says so. */
export function Type({ value, onChange, onSend, label, sample, testID, send = 'Send', focus, multiline }: { value: string; onChange: (words: string) => void; onSend?: () => void; label: string; /** What this preview pretends to hear. */ sample?: string; testID: string; send?: string; focus?: boolean; multiline?: boolean }) {
  const styles = useStyles(), { c } = useLook(), type = useInputType('body'), [hearing, setHearing] = useState(false), ready = !!value.trim();
  return <View style={styles.typing}>{hearing && sample ? <Hearing sample={sample} onWords={onChange} /> : null}
    <View style={styles.type}><TextInput testID={testID} accessibilityLabel={label} placeholder={hearing ? 'Your words show here' : label} placeholderTextColor={c.soft} value={value} autoFocus={focus} multiline={multiline} onFocus={() => setHearing(false)} onChangeText={onChange} onSubmitEditing={onSend ? () => { if (ready) { setHearing(false); onSend(); } } : undefined} {...type.scaling} style={[type.style, styles.input]} />
      {ready && onSend ? <IconButton icon="send" label={send} testID={`${testID}-send`} tone="action" onPress={() => { setHearing(false); onSend(); }} /> : sample ? <IconButton icon={hearing ? 'x' : 'mic'} tone="action" label={hearing ? 'Stop listening' : 'Say it'} testID={`${testID}-mic`} onPress={() => { if (!hearing) onChange(''); setHearing(!hearing); }} /> : null}</View></View>;
}
/** A line that moves with a voice, and words that say it is heard. */
export function Hearing({ sample, onWords }: { sample: string; onWords: (words: string) => void }) {
  const styles = useStyles(), { calm } = useLook(), [heard, setHeard] = useState(0), [bars] = useState(() => Array.from({ length: 16 }, () => new Animated.Value(0.2)));
  useEffect(() => { const all = sample.split(' '); let n = 0; const timer = setInterval(() => { n += 1; if (n > all.length) { clearInterval(timer); return; } setHeard(n); onWords(all.slice(0, n).join(' ')); }, 420); return () => clearInterval(timer); }, [sample]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (calm) return undefined; const timer = setInterval(() => bars.forEach((b, i) => Animated.timing(b, { toValue: 0.15 + Math.abs(Math.sin(Date.now() / 170 + i * 1.7)) * 0.85, duration: 120, useNativeDriver: false }).start()), 120); return () => clearInterval(timer); }, [bars, calm]);
  return <View style={styles.hearing}><View aria-hidden style={styles.wave}>{bars.map((b, i) => <Animated.View key={i} style={[styles.waveBar, { height: b.interpolate({ inputRange: [0, 1], outputRange: [4, sizes.wave.height] }) }]} />)}</View><Txt role="meta" accessibilityLiveRegion="polite">{heard ? 'We can hear you. Sample words, nothing is recorded.' : 'Listening. Say it in your own words.'}</Txt></View>;
}
/** The name of a page under the top line, with a plain line beneath it. */
export const Title = ({ children, sub }: { children: string; sub?: string }) => { const styles = useStyles(); return <View style={styles.title}><Big as={sizes.titleOn} accessibilityRole="header">{children}</Big>{sub ? <Txt tone="soft">{sub}</Txt> : null}</View>; };
/** What to know before going on, said plainly in the page's own voice. */
export const Aside = ({ children, tone = 'care', icon = 'shield-check' }: { children: ReactNode; tone?: 'care' | 'plain'; icon?: IconName }) => { const styles = useStyles(); return <View style={styles.aside}><Icon name={icon} tone={tone === 'care' ? 'care' : 'action'} /><Txt tone={tone === 'care' ? 'care' : 'ink'} style={styles.grow}>{children}</Txt></View>; };
/** Side by side at most sizes, under each other with very large text. */
export const Beside = ({ children }: { children: ReactNode }) => <View style={useStyles().besides}>{children}</View>;
export const Main = ({ children, gap = 'mid' }: { children: ReactNode; gap?: 'mid' | 'wide' }) => { const styles = useStyles(); return <View style={[styles.main, gap === 'wide' && styles.wide]}>{children}</View>; };

const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: sizes.day1.minHeight, paddingVertical: space.s8 }, inside: { paddingTop: space.s4, paddingBottom: space.s20, gap: space.s16 },
  round: { ...sizes.round, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }, roundSmall: sizes.tickMark, roundOn: { backgroundColor: c.action }, roundOff: { backgroundColor: c.quietDown }, name: { ...sizes.heart, alignItems: 'center', justifyContent: 'center', backgroundColor: wash.leaf, flexShrink: 0 }, nameSmall: sizes.tickMark, nameOn: { backgroundColor: wash.glow }, weekMarks: { flexDirection: 'row', gap: sizes.markGap },
  typing: { gap: space.s8 }, type: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, input: { flex: 1, minWidth: 0, color: c.ink, backgroundColor: wash.leafPale, ...sizes.field, paddingHorizontal: space.s20, paddingVertical: space.s12, outlineWidth: 0 }, hearing: { gap: space.s4 }, wave: { ...sizes.wave, flexDirection: 'row', alignItems: 'center' }, waveBar: { ...sizes.waveBar, backgroundColor: c.action },
  title: { gap: space.s4 }, aside: { flexDirection: 'row', gap: space.s12, alignItems: 'flex-start' }, besides: { flexDirection: roomy ? 'column' : 'row', gap: space.s12 }, main: { paddingHorizontal: gutter, paddingTop: space.s8, gap: space.s16 }, wide: { gap: space.s32 },
}));
