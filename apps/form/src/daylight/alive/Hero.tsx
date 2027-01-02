// The top of a page: one huge number standing behind one large person. The number counts up, and both hang back a little as the
// page moves on, so the next section slides over them.
import { useMemo, type ReactNode } from 'react';
import { Animated, View } from 'react-native';
import { Txt } from '../../whole/kit';
import { makeStyles, space, useLook, wordsWide } from '../../whole/look';
import { useScrolled } from './alive';
import { isWide, reachOf } from './shape';
import { Stand } from './Stand';
import { big, gutter, k } from './tokens';
import { Count, Title } from './words';

export type HeroProps = {
  above?: string; title: string; number: number | null; unit: string; say?: (n: number) => string; /** Smaller numbers under the large one. */ facts?: readonly string[];
  id: string; beat?: Animated.Value; onPerson?: () => void; names?: boolean; /** Counts again when this changes. */ again?: string; size?: number; children?: ReactNode; tone?: 'ink' | 'onAction'; h?: number;
};
export function Hero({ above, title, number, unit, say, facts = [], id, beat, onPerson, names, again, size, children, tone = 'ink', h }: HeroProps) {
  const styles = useStyles(), { width: w, short, roomy, scale } = useLook(), y = useScrolled(), wide = isWide(id), high = h ?? (short ? k.heroShort : k.hero), soft = tone === 'ink' ? 'soft' : 'onAction', letters = say && number !== null ? say(number).length : String(number ?? '').length;
  // A long number gives up some size before it gives up any digits, and stops before the person.
  const most = letters > 3 ? (w - gutter * 2 - (short ? k.beside[0] : k.beside[1])) / (letters * 0.44) : (w - gutter * 2) / Math.max(1, letters * 0.52), as = Math.min(size ?? (short ? big.large : big.giant), most), down = useMemo(() => ({ number: Animated.multiply(y, k.slideNumber), person: Animated.multiply(y, k.slide), words: y.interpolate({ inputRange: [0, k.fades], outputRange: [1, 0], extrapolate: 'clamp' }) }), [y]);
  // They stand as far to the right as the movement allows. A long title keeps its own room above their head.
  const long = wordsWide(title, Math.min(scale, 1.5), 19) > w * 0.5, tall = long ? 0 : short ? k.tallShort : k.tall, box = { w, h: wide ? Math.min(high * 0.9, w * 0.8) : high + tall }, reach = reachOf(id, box.w, box.h), right = wide ? 0 : Math.min(0, reach.right - w + space.s12);
  return <View>
    <View style={[styles.title, short && styles.tight]}>{above ? <Txt role="bodyStrong" tone={soft}>{above}</Txt> : null}<Title tone={tone} style={wide || roomy ? undefined : { maxWidth: w - gutter * 2 }}>{title}</Title></View>
    <View style={{ height: high }}>
      <Animated.View pointerEvents="none" style={[styles.number, { transform: [{ translateY: down.number }] }]}>{number === null ? null : <Count to={number} as={as} cap={1} say={say} again={again} tone={tone} />}<Animated.View style={{ opacity: down.words }}><Txt role="sectionTitle" tone={tone} maxFontSizeMultiplier={1.3} style={{ maxWidth: w * (letters > 3 ? 0.62 : wide ? 0.36 : scale > 1.2 ? 0.5 : 0.42) }}>{unit}</Txt>{roomy ? null : (short && facts.length ? [facts.slice(0, 2).join(', ')] : facts).map((x) => <Txt key={x} role="bodyStrong" tone={soft} digits>{x}</Txt>)}</Animated.View></Animated.View>
      <Animated.View pointerEvents="box-none" style={[styles.person, { right, transform: [{ translateY: down.person }] }]}><Stand id={id} w={box.w} h={box.h} warm names={names} beat={beat} onTap={onPerson} tapLabel={onPerson ? 'See how to do it' : undefined} /></Animated.View>
    </View>
    {roomy && facts.length ? <View style={styles.title}>{facts.map((x) => <Txt key={x} role="bodyStrong" tone={soft} digits>{x}</Txt>)}</View> : null}
    {children}
  </View>;
}
const useStyles = makeStyles(() => ({ tight: { paddingTop: 0 }, title: { paddingHorizontal: gutter, paddingTop: space.s12 }, number: { position: 'absolute', left: gutter, top: 0 }, person: { position: 'absolute', bottom: 0 } }));
