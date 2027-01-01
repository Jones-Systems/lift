// A sentence is the control of a page. Its marked words can be changed; when one changes, from anywhere, it slides in and glows once.
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { wash } from '../shared/tokens';
import { Icon, Txt, type IconName, type TxtProps } from '../../whole/kit';
import { makeStyles, motion, space, useLook } from '../../whole/look';
import { k } from './tokens';

export type Mark = { id: string; text: string; onPress: () => void; /** What a screen reader says it does. */ hint?: string; icon?: IconName; /** In focus right now. */ on?: boolean; spoken?: string };
export type Bit = string | Mark;
const LONG = 66;
type Role = NonNullable<TxtProps['role']>;

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const numberWord = (n: number) => NUMBERS[n] ?? `${n}`;
export const sayList = (words: readonly string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);
/** For the middle of a sentence. Names such as "T raise" keep their first letter. */
export const low = (name: string) => (/^[A-Z][a-z]/.test(name) ? name[0].toLowerCase() + name.slice(1) : name);
export const capital = (words: string) => words[0].toUpperCase() + words.slice(1);

/** Where the last pressed word was, so the page that changes it can pick it up from there. */
export const from: { spot: { x: number; y: number; w: number; h: number } | null } = { spot: null };

/** The size of a page's sentence: as large as the phone and the text size leave room for. */
export function useBig(): Role { const { roomy, short, narrow } = useLook(); return roomy ? 'sectionTitle' : short || narrow ? 'exerciseTitle' : 'display'; }

export function Sentence({ bits, role, tone, testID }: { bits: readonly Bit[]; role?: Role; tone?: TxtProps['tone']; testID?: string }) {
  const styles = useStyles(), { roomy, short } = useLook(), big = useBig();
  const whole = bits.map((b) => (typeof b === 'string' ? b : b.text)).join(' ').replace(/\s+([,.?:])/g, '$1');
  // A longer sentence steps down a size, so what it is about stays in view under it.
  const size = role ?? (whole.length <= LONG || roomy ? big : short ? 'sectionTitle' : 'exerciseTitle'), small = size === 'sectionTitle' || size === 'bodyStrong' || size === 'body';
  return <View testID={testID}>
    <Txt role="body" accessibilityRole="header" style={styles.unseen}>{whole}</Txt>
    <View style={[styles.sentence, small && styles.tight]}>{bits.map((b, i) => {
      if (typeof b !== 'string') { const next = bits[i + 1], tail = typeof next === 'string' ? /^[,.?:]+/.exec(next)?.[0] : undefined; return <Marked key={b.id} mark={b} role={size} tail={tail} />; }
      const words = (i && typeof bits[i - 1] !== 'string' ? b.replace(/^[,.?:]+/, '') : b).trim().split(/\s+/).filter(Boolean);
      return words.map((w, n) => <Txt key={`${i}-${n}`} role={size} tone={tone} aria-hidden accessibilityElementsHidden importantForAccessibility="no" style={styles.word}>{w}</Txt>);
    })}</View>
  </View>;
}
/** One marked phrase. It may run over two lines, so each of its words carries its own piece of the mark. */
function Marked({ mark, role, tail }: { mark: Mark; role: Role; tail?: string }) {
  const styles = useStyles(), { calm } = useLook(), node = useRef<View>(null), was = useRef(mark.text), [glow] = useState(() => new Animated.Value(1)), words = mark.text.split(' ');
  useEffect(() => {
    if (was.current === mark.text) return; was.current = mark.text; glow.setValue(0);
    Animated.timing(glow, { toValue: 1, duration: calm ? motion.quick : 1100, useNativeDriver: false }).start();
  }, [mark.text, glow, calm]);
  const press = () => { from.spot = null; node.current?.measureInWindow?.((x, y, w, h) => { from.spot = { x, y, w, h }; }); mark.onPress(); };
  const moving = { opacity: glow.interpolate({ inputRange: [0, 0.3], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ translateY: glow.interpolate({ inputRange: [0, 0.3], outputRange: [calm ? 0 : 16, 0], extrapolate: 'clamp' }) }] };
  return <>{words.map((w, i) => { const first = !i, last = i === words.length - 1; return <View key={i} style={styles.pieceBox}>
    <Pressable ref={first ? node : undefined} testID={first ? `word-${mark.id}` : undefined} onPress={press} accessible={first} aria-hidden={!first} tabIndex={first ? 0 : -1} accessibilityRole="button" accessibilityState={{ selected: !!mark.on }}
      accessibilityLabel={first ? mark.spoken ?? mark.text : undefined} accessibilityHint={mark.hint ?? 'Changes this'} style={({ pressed }) => [styles.piece, first && styles.first, last && styles.last, last && !tail && styles.apart, mark.on && styles.on, pressed && styles.down]}>
      <Animated.View pointerEvents="none" style={[styles.glow, { opacity: glow.interpolate({ inputRange: [0, 0.4, 1], outputRange: [1, 1, 0] }) }]} />
      {first && mark.icon ? <Icon name={mark.icon} tone="action" box={role === 'sectionTitle' ? 18 : 22} /> : null}
      <Animated.View style={moving}><Txt role={role}>{w}</Txt></Animated.View>
    </Pressable>{last && tail ? <Txt role={role} aria-hidden style={styles.tail}>{tail}</Txt> : null}</View>; })}</>;
}
/** A marked word on its own, for a choice in a line or a name in a list. */
export const Word = ({ mark, role = 'bodyStrong' }: { mark: Mark; role?: Role }) => <View style={useStyles().alone}><Marked mark={mark} role={role} /></View>;

const useStyles = makeStyles(({ c }) => ({
  sentence: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', rowGap: k.rowGap }, tight: { rowGap: k.smallGap }, alone: { flexDirection: 'row', flexWrap: 'wrap', rowGap: k.smallGap },
  unseen: { position: 'absolute', width: k.hair, height: k.hair, overflow: 'hidden', ...k.gone }, word: { marginRight: k.markGap, paddingBottom: k.under, maxWidth: '100%' },
  pieceBox: { flexDirection: 'row', alignItems: 'flex-end', maxWidth: '100%' }, piece: { flexDirection: 'row', alignItems: 'center', gap: space.s4, backgroundColor: wash.leaf, borderBottomWidth: k.under, borderBottomColor: c.action, paddingRight: k.markGap, flexShrink: 1, overflow: 'hidden' },
  first: { borderTopLeftRadius: k.markRadius, paddingLeft: k.markPad }, last: { borderTopRightRadius: k.markRadius, paddingRight: k.markPad }, apart: { marginRight: k.markGap }, tail: { marginLeft: k.under, marginRight: k.markGap, paddingBottom: k.under }, on: { backgroundColor: c.chosen }, down: { backgroundColor: c.chosen },
  glow: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: wash.glow },
}));
