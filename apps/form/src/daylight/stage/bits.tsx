// Small parts the pages past the first ones are made of. None of them draws a box: a choice is words with a mark, a group of
// movements is a group of small people, and whatever can be typed can be said.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, TextInput, View } from 'react-native';
import { useInputType } from '../../variants/a/theme';
import { nameOf } from '../../whole/core/facts';
import { Button, Buttons, Field, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { k, sizes } from './tokens';
import { Whole } from './whole';

/** A group of small people with their names, as many to a row as fit. The one on the stage is marked and moves. */
export function Cast({ ids, at, onPick, sub, testID = 'cast', label, many }: { ids: readonly string[]; at: string | null; onPick: (id: string) => void; sub?: (id: string) => string | undefined; testID?: string; label: string; /** More than one can be on. */ many?: (id: string) => boolean }) {
  const styles = useStyles(), { roomy, narrow } = useLook();
  return <View accessibilityRole={many ? undefined : 'radiogroup'} accessibilityLabel={label} style={styles.cast}>{ids.map((id) => { const on = many ? many(id) : id === at, small = sub?.(id); return <Tap key={id} role={many ? 'checkbox' : 'radio'} chosen={on} testID={`${testID}-${id}`} label={[nameOf(id), small].filter(Boolean).join(', ')} onPress={() => onPick(id)} style={[styles.member, roomy && styles.memberWide]}>
    <View style={id === at ? null : styles.faded}><Pic id={id} box={roomy || narrow ? k.figure : k.cast} plain playing={id === at} /></View>
    <View style={[styles.memberWords, roomy && styles.grow]}><Txt role={roomy ? 'bodyStrong' : 'caption'} tone={on ? 'action' : 'ink'} style={roomy ? null : styles.center}>{nameOf(id)}</Txt>{small ? <Txt role="caption" tone="soft" style={roomy ? null : styles.center}>{small}</Txt> : null}{roomy ? null : <View style={[styles.mark, on && styles.markOn]} />}</View></Tap>; })}</View>;
}

/** Ways on, as large words in two columns with how things stand under each. With large text they are one column. */
export function Doors({ list, label }: { list: readonly ({ id: string; title: string; sub?: string; care?: boolean; onPress: () => void } | null | false | undefined)[]; label?: string }) {
  const styles = useStyles(), { roomy } = useLook();
  return <View accessibilityLabel={label} style={styles.doors}>{list.map((x) => (x ? <Whole key={x.id} style={[styles.doorWay, roomy && styles.doorWide]}><Tap testID={x.id} label={[x.title, x.sub].filter(Boolean).join(', ')} onPress={x.onPress} style={styles.door}><Txt role="button">{x.title}</Txt>{x.sub ? <Txt role="meta" tone={x.care ? 'care' : 'soft'}>{x.sub}</Txt> : null}</Tap></Whole> : null))}</View>;
}

/** One answer: words, and a mark that fills when it is yours. */
export function Choice({ title, sub, on, onPress, testID, many, left, right }: { title: string; sub?: string; on: boolean; onPress: () => void; testID?: string; /** More than one can be on. */ many?: boolean; left?: ReactNode; right?: ReactNode }) {
  const styles = useStyles();
  return <Whole><Tap role={many ? 'checkbox' : 'radio'} chosen={on} testID={testID} label={[title, sub].filter(Boolean).join(', ')} onPress={onPress} style={styles.choice}>{left}<View style={styles.grow}><Txt role="button" tone={on ? 'action' : 'ink'}>{title}</Txt>{sub ? <Txt role="meta" tone="soft">{sub}</Txt> : null}</View>{right}
    <View style={[styles.tick, many && styles.tickSquare, on && styles.tickOn]}>{on ? <Icon name="check" tone="onAction" box={size.iconSmall} /> : null}</View></Tap></Whole>;
}
export function Choices({ children, label }: { children: ReactNode; label?: string }) { const styles = useStyles(); return <View accessibilityLabel={label} style={styles.choices}>{children}</View>; }

/** Something that is on or off. */
export function Flip({ title, sub, on, onChange, testID }: { title: string; sub?: string; on: boolean; onChange: (on: boolean) => void; testID?: string }) {
  const styles = useStyles();
  return <Whole><Tap role="switch" chosen={on} testID={testID} label={[title, sub, on ? 'on' : 'off'].filter(Boolean).join(', ')} onPress={() => onChange(!on)} style={styles.choice}><View style={styles.grow}><Txt role="button">{title}</Txt>{sub ? <Txt role="meta" tone="soft">{sub}</Txt> : null}</View><View style={[styles.track, on && styles.trackOn]}><View style={[styles.knob, on && styles.knobOn]} /></View></Tap></Whole>;
}

/** What to do, in order. */
export function Steps({ of, tone = 'action', lit, loose }: { of: readonly string[]; tone?: 'action' | 'stop'; lit?: number; /** In no order. */ loose?: boolean }) {
  const styles = useStyles();
  return <View style={styles.steps}>{of.map((text, i) => <Whole key={text} style={styles.step}><Txt role="button" tone={lit === undefined || lit === i ? tone : 'soft'} digits style={styles.number}>{loose ? '•' : `${i + 1}`}</Txt><Txt tone={lit === undefined || lit === i ? 'ink' : 'soft'} role={lit === i ? 'button' : 'body'} style={styles.grow}>{text}</Txt></Whole>)}</View>;
}
/** A short list of facts, each with a small mark. */
export function Facts({ of, icon = 'check' }: { of: readonly string[]; icon?: 'check' | 'x' }) {
  const styles = useStyles();
  return <View style={styles.facts}>{of.map((text) => <Whole key={text} style={styles.fact}><Icon name={icon} tone={icon === 'x' ? 'soft' : 'action'} box={size.iconSmall} /><Txt style={styles.grow}>{text}</Txt></Whole>)}</View>;
}

/** A line that follows a voice. Flat until something is heard. */
export function Wave({ on, tone = 'action' }: { on: boolean; tone?: 'action' | 'onAction' }) {
  const styles = useStyles(), { calm, c } = useLook(), [bars] = useState(() => Array.from({ length: 24 }, () => new Animated.Value(0.12)));
  useEffect(() => { if (calm || !on) { bars.forEach((b, i) => b.setValue(on ? 0.3 + Math.abs(Math.sin(i * 1.7)) * 0.5 : 0.12)); return undefined; } const timer = setInterval(() => bars.forEach((b, i) => Animated.timing(b, { toValue: 0.15 + Math.abs(Math.sin(Date.now() / 170 + i * 1.7)) * 0.85, duration: 120, useNativeDriver: false }).start()), 120); return () => clearInterval(timer); }, [bars, calm, on]);
  return <View aria-hidden style={styles.wave}>{bars.map((b, i) => <Animated.View key={i} style={[styles.waveBar, { backgroundColor: tone === 'action' ? c.action : c.onAction, height: b.interpolate({ inputRange: [0, 1], outputRange: [4, 36] }) }]} />)}</View>;
}
/** Listening: says plainly whether it hears anything, and shows the words as they come. Nothing is recorded in this preview. */
export function Hearing({ sample, onDone, use = 'Use these words' }: { sample: string; onDone: (words: string | null) => void; use?: string }) {
  const styles = useStyles(), { roomy, short } = useLook(), most = short ? 1.3 : undefined, words = sample.split(' '), [n, setN] = useState(-3), heard = Math.max(0, n), hears = n >= 0;
  useEffect(() => { const timer = setInterval(() => setN((x) => Math.min(words.length, x + 1)), 380); return () => clearInterval(timer); }, [words.length]);
  return <View testID="hearing" style={styles.hearing}>{roomy ? <View style={styles.hearTop}><View style={styles.hearWave}><Wave on={hears && heard < words.length} /></View><IconButton icon="x" testID="heard-cancel" label="Cancel" onPress={() => onDone(null)} /></View> : <Wave on={hears && heard < words.length} />}
    <View accessibilityLiveRegion="polite"><Txt role="bodyStrong" maxFontSizeMultiplier={most}>{heard ? words.slice(0, heard).join(' ') : hears ? 'Go ahead' : 'We are not hearing anything yet'}</Txt><Txt role="meta" tone="soft" maxFontSizeMultiplier={most}>{heard >= words.length ? 'We heard you. Sample words, nothing is recorded.' : hears ? 'We can hear you. Sample words, nothing is recorded.' : 'Hold the phone a little closer.'}</Txt></View>
    <Buttons><Button fill testID="heard-use" label={use} disabled={heard < words.length} onPress={() => onDone(sample)} />{roomy ? null : <Button fill kind="quiet" testID="heard-cancel" label="Cancel" onPress={() => onDone(null)} />}</Buttons></View>;
}
/** Typed or said, in the same place. */
export function Say({ label, hideLabel, placeholder, value, onChange, sample, testID, onSend, multiline, numeric }: { label: string; hideLabel?: boolean; placeholder?: string; value: string; onChange: (words: string) => void; /** What this preview pretends to hear. */ sample: string; testID: string; /** Turns the microphone into a send button once there are words. */ onSend?: (words: string) => void; multiline?: boolean; numeric?: boolean }) {
  const styles = useStyles(), [talking, setTalking] = useState(false), live = useRef(true); useEffect(() => () => { live.current = false; }, []);
  if (talking) return <Hearing sample={sample} use={onSend ? 'Send' : undefined} onDone={(words) => { setTalking(false); if (!words) return; if (onSend) onSend(words); else onChange([numeric ? '' : value.trim(), words].filter(Boolean).join(' ')); }} />;
  return <View style={styles.say}><View style={styles.grow}><Field testID={testID} label={label} hideLabel={hideLabel} placeholder={placeholder} value={value} multiline={multiline} onChangeText={onChange} onSubmitEditing={onSend ? () => value.trim() && onSend(value) : undefined} /></View>
    {onSend && value.trim() ? <IconButton icon="send" label="Send" testID={`${testID}-send`} onPress={() => onSend(value)} /> : <IconButton icon="mic" label="Say it instead" testID={`${testID}-mic`} onPress={() => setTalking(true)} />}</View>;
}

export type Question = { id: string; q: string; a: string; action?: string; onAction?: () => void };
/** Questions as the words they are. Tapping one puts its answer right under it. */
export function Answers({ list }: { list: readonly Question[] }) {
  const styles = useStyles(), [open, setOpen] = useState<string | null>(null);
  return <View style={styles.answers}>{list.map((x) => { const on = open === x.id; return <View key={x.id}><Whole><Tap testID={`ask-${x.id}`} open={on} label={x.q} onPress={() => setOpen(on ? null : x.id)} style={styles.question}><Txt role="button" tone={on ? 'action' : 'ink'} style={styles.grow}>{x.q}</Txt><Icon name={on ? 'chevron-up' : 'chevron-down'} tone="soft" box={size.iconSmall} /></Tap></Whole>
    {on ? <View accessibilityLiveRegion="polite" style={styles.steps}><Txt>{x.a}</Txt>{x.action ? <Buttons><Button small fill kind="quiet" testID={`answer-${x.id}`} label={x.action} onPress={x.onAction} /></Buttons> : null}</View> : null}</View>; })}</View>;
}
/** What happens on which day, along one line. */
export function Dates({ list }: { list: readonly { when: string; what: string; now?: boolean }[] }) {
  const styles = useStyles();
  return <View>{list.map((x, i) => <View key={x.when} accessible accessibilityLabel={`${x.when}. ${x.what}`} style={styles.date}>{i < list.length - 1 ? <View style={styles.dateLine} /> : null}<View style={[styles.dateDot, x.now && styles.markOn]} /><View style={styles.grow}><Txt role="button">{x.when}</Txt><Txt tone="soft">{x.what}</Txt></View></View>)}</View>;
}
/** Words that are changed right where they are read. They count once someone has finished with them. */
export function Inline({ value, onDone, label, testID, placeholder }: { value: string; onDone: (words: string) => void; label: string; testID: string; placeholder?: string }) {
  const styles = useStyles(), { c } = useLook(), type = useInputType('button'), [words, setWords] = useState(value), done = () => { if (words.trim() !== value) onDone(words.trim()); }; useEffect(() => setWords(value), [value]);
  return <TextInput testID={testID} accessibilityLabel={label} accessibilityHint="Tap to change it" multiline value={words} placeholder={placeholder} placeholderTextColor={c.soft} {...type.scaling} onChangeText={setWords} onBlur={done} onSubmitEditing={done} submitBehavior="blurAndSubmit" style={[type.style, styles.inline]} />;
}

const useStyles = makeStyles(({ c, narrow }) => ({
  grow: { flex: 1, minWidth: 0 }, center: { textAlign: 'center' as const }, faded: sizes.faded, mark: { ...sizes.mark }, markOn: { backgroundColor: c.action },
  cast: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.s16, marginHorizontal: -space.s4 }, member: { width: narrow ? '33.33%' : '25%', alignItems: 'center', gap: space.s4, paddingHorizontal: space.s4, minHeight: size.target }, memberWide: { width: '100%', flexDirection: 'row', gap: space.s12 }, memberWords: { alignItems: 'center', gap: space.s4, alignSelf: 'stretch' },
  doors: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.s8, columnGap: space.s16 }, doorWay: { flexGrow: 1, flexBasis: '44%', ...sizes.half }, door: { paddingVertical: space.s8, minHeight: size.target, justifyContent: 'flex-start' }, doorWide: { maxWidth: '100%', flexBasis: '100%' },
  choices: { gap: 0 }, choice: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.button, paddingVertical: space.s8 }, tick: { ...sizes.tick, borderColor: c.soft, alignItems: 'center', justifyContent: 'center' }, tickSquare: sizes.tickSquare, tickOn: { backgroundColor: c.action, borderColor: c.action },
  track: { ...sizes.track, backgroundColor: c.quietDown, justifyContent: 'center' }, trackOn: { backgroundColor: c.action }, knob: { ...sizes.trackKnob, backgroundColor: c.panel }, knobOn: { alignSelf: 'flex-end' },
  answers: { gap: space.s4 }, question: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.target, paddingVertical: space.s8 }, date: { flexDirection: 'row', gap: space.s16, paddingBottom: space.s16 }, dateDot: { ...sizes.dateDot, backgroundColor: c.quietDown }, dateLine: { ...sizes.dateLine, position: 'absolute', backgroundColor: c.line },
  inline: { flex: 1, color: c.ink, minHeight: size.target, paddingVertical: space.s8 }, steps: { gap: space.s16 }, step: { flexDirection: 'row', gap: space.s12 }, number: { minWidth: space.s16 }, facts: { gap: space.s12 }, fact: { flexDirection: 'row', gap: space.s12, alignItems: 'center' },
  hearTop: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, hearWave: { flex: 1, overflow: 'hidden' }, hearing: { gap: space.s12 }, wave: { ...sizes.wave, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }, waveBar: { ...sizes.waveBar }, say: { flexDirection: 'row', alignItems: 'flex-end', gap: space.s8 },
}));
