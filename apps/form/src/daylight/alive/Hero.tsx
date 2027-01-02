// The top of a page: one huge number standing behind one large person. The number counts up, and both hang back a little as the
// page moves on, so the next section slides over them. The same person goes from one movement to the next, in the same room.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Animated, Easing, View } from 'react-native';
import { Txt } from '../../whole/kit';
import { makeStyles, space, useLook, wordsWide } from '../../whole/look';
import { useScrolled } from './alive';
import { isWide, reachOf } from './shape';
import { Stand } from './Stand';
import { big, gutter, k, LINE } from './tokens';
import { Count, Title } from './words';

export type HeroProps = {
  above?: string; title: string; /** What it is for, under the title. */ life?: string; number: number | null; unit: string; say?: (n: number) => string; /** Smaller numbers under the large one. */ facts?: readonly string[];
  id: string; beat?: Animated.Value; onPerson?: () => void; /** A quick swipe goes to the next one, or back. */ onSwipe?: (way: 1 | -1) => void; names?: boolean; /** Counts again when this changes. */ again?: string; size?: number; children?: ReactNode; tone?: 'ink' | 'onAction'; h?: number;
};
export function Hero({ above, title, life, number, unit, say, facts = [], id, beat, onPerson, onSwipe, names, again, size, children, tone = 'ink', h }: HeroProps) {
  const styles = useStyles(), { width: w, short, roomy, scale, calm } = useLook(), y = useScrolled(), wide = isWide(id), high = h ?? (short ? k.heroShort : k.hero), soft = tone === 'ink' ? 'soft' : 'onAction', letters = say && number !== null ? say(number).length : String(number ?? '').length, lengthy = letters > 3;
  // A long number gives up some size before it gives up any digits, and stops before the person.
  const most = lengthy ? (w - gutter * 2 - (short ? k.beside[0] : k.beside[1])) / (letters * 0.44) : (w - gutter * 2) / Math.max(1, letters * 0.52), as = Math.min(size ?? (short ? big.large : big.giant), most), down = useMemo(() => ({ number: Animated.multiply(y, k.slideNumber), person: Animated.multiply(y, k.slide), words: y.interpolate({ inputRange: [0, k.fades], outputRange: [1, 0], extrapolate: 'clamp' }) }), [y]);
  // One room for every movement, so they go from one to the next without a jump. Standing, they keep to the right.
  const long = wordsWide(title, Math.min(scale, 1.5), 19) > w * 0.5 || !!life, tall = long ? 0 : short ? k.tallShort : k.tall, box = { w, h: high + tall }, reach = reachOf(id, box.w, box.h), right = wide ? 0 : Math.max(0, w - reach.right - space.s12);
  // Someone lying down needs the lower half, so the small words go up beside the number.
  const beside = wide && !lengthy && number !== null, off = { x: letters * as * 0.46 + space.s12, y: -as * LINE + space.s12 }, [go] = useState(() => ({ right: new Animated.Value(right), side: new Animated.Value(beside ? 1 : 0) }));
  useEffect(() => { const to = (v: Animated.Value, toValue: number) => Animated.timing(v, { toValue, duration: calm ? 1 : k.cross, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }), run = Animated.parallel([to(go.right, right), to(go.side, beside ? 1 : 0)]); run.start(); return () => run.stop(); }, [beside, calm, go, right]);
  const few = lengthy || short ? (facts.length ? [short && !lengthy ? facts[0] : facts.slice(0, short ? 2 : 3).join(', ')] : []) : facts, room = lengthy ? (wide ? w - gutter * 2 : w * 0.62) : beside ? w - gutter * 2 - off.x : Math.max((short ? k.leastShort : k.leastWords) * Math.min(scale, 1.3), Math.min(w * (scale > 1.2 ? 0.5 : 0.42), reach.left + right - gutter - space.s8));
  return <View>
    <View style={[styles.title, short && styles.tight]}>{above ? <Txt role="bodyStrong" tone={soft}>{short && life ? `${above}. ${life}` : above}</Txt> : null}<Title tone={tone}>{title}</Title>{life && !short ? <Txt role="bodyStrong" tone={tone === 'ink' ? 'action' : 'onAction'}>{life}</Txt> : null}</View>
    <View style={{ height: high }}>
      <Animated.View pointerEvents="none" style={[styles.number, { transform: [{ translateY: down.number }] }]}>{number === null ? null : <Count to={number} as={as} cap={1} say={say} again={again} tone={tone} />}<Animated.View style={{ opacity: down.words, transform: [{ translateX: go.side.interpolate({ inputRange: [0, 1], outputRange: [0, off.x] }) }, { translateY: go.side.interpolate({ inputRange: [0, 1], outputRange: [0, off.y] }) }] }}><Txt role="sectionTitle" tone={tone} maxFontSizeMultiplier={1.3} style={{ maxWidth: room }}>{unit}</Txt>{roomy ? null : few.map((x) => <Txt key={x} role="bodyStrong" tone={soft} digits style={{ maxWidth: room }}>{x}</Txt>)}</Animated.View></Animated.View>
      <Animated.View pointerEvents="box-none" style={[styles.person, { transform: [{ translateX: go.right }, { translateY: down.person }] }]}><Stand id={id} w={box.w} h={box.h} warm names={names} beat={beat} onSwipe={onSwipe} onTap={onPerson} tapLabel={onPerson ? 'See how to do it' : undefined} /></Animated.View>
    </View>
    {roomy && facts.length ? <View style={styles.title}>{facts.slice(0, 1).map((x) => <Txt key={x} role="bodyStrong" tone={soft} digits>{x}</Txt>)}</View> : null}
    {children}
  </View>;
}
const useStyles = makeStyles(() => ({ tight: { paddingTop: 0 }, title: { paddingHorizontal: gutter, paddingTop: space.s12 }, number: { position: 'absolute', left: gutter, top: 0 }, person: { position: 'absolute', left: 0, bottom: 0 } }));
