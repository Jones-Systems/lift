// The top of a page: one huge number with one large person standing in front of it, and the muscles at work named beside them. The
// same person goes from one movement to the next. Standing they keep to the right; lying down they take the whole width.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, useWindowDimensions, View } from 'react-native';
import { movementById } from '../../movements/data/movements';
import { Txt } from '../../whole/kit';
import { makeStyles, space, useLook, wordsWide } from '../../whole/look';
import type { Spots } from '../shared/person/MuscleNames';
import { useScrolled } from './alive';
import { Names } from './Names';
import { reachOf } from './shape';
import { Stand } from './Stand';
import { big, gutter, k, LINE, sizes } from './tokens';
import { Count, Title } from './words';

export type HeroProps = {
  above?: string; title: string; /** What it is for, under the title. */ life?: string; number: number | null; unit: string; say?: (n: number) => string;
  id: string; beat?: Animated.Value; onPerson?: () => void; /** A quick swipe goes to the next one, or back. */ onSwipe?: (way: 1 | -1) => void; /** Counts again when this changes. */ again?: string; size?: number; children?: ReactNode; tone?: 'ink' | 'onAction'; /** Room the rest of the first screen needs. */ rest?: number; /** On a small phone: what is left of the screen for all of this, and what comes under it if that fits too. */ fit?: { free: number; under: number };
};
export function Hero({ above, title, life, number, unit, say, id, beat, onPerson, onSwipe, again, size, children, tone = 'ink', rest = 0, fit }: HeroProps) {
  const styles = useStyles(), { width: w, short, scale, calm, roomy } = useLook(), { height: H } = useWindowDimensions(), y = useScrolled(), spots: Spots = useRef(null), [titled, setTitled] = useState<number>(short ? k.titledShort : k.titled), left = fit ? fit.free - titled : 0, high = Math.round(fit ? Math.min(k.hero, left - fit.under >= k.fitLeast ? left - fit.under : Math.max(k.fitLeast, left - (fit.under ? k.peek : 0))) : Math.min(k.hero, Math.max(short ? k.heroShort : k.heroLeast, H - (short ? (roomy ? k.underLarge : k.underShort) : k.underTall) - rest))), soft = tone === 'ink' ? 'soft' : 'onAction', letters = say && number !== null ? say(number).length : String(number ?? '').length, lengthy = letters > 3;
  const most = lengthy ? (w - gutter * 2 - (short ? k.beside[0] : k.beside[1])) / (letters * 0.44) : (w - gutter * 2) / Math.max(1, letters * 0.52), as = number === null ? 0 : Math.min(size ?? (short ? big.large : big.giant), most, /* Two names fit under it. */ fit ? Math.max(big.mid, (high - sizes.nameTight.height * 2 - space.s16 - (lengthy ? k.unitHigh : 0)) / LINE) : most), down = useMemo(() => ({ number: Animated.multiply(y, k.slideNumber), person: Animated.multiply(y, k.slide), words: y.interpolate({ inputRange: [0, k.fades], outputRange: [1, 0], extrapolate: 'clamp' }) }), [y]);

  // How large they can be, and where their feet go. Nothing but the words above the number may be in the way of a standing head.
  const clear = Math.max(wordsWide(title, Math.min(scale, 1.5), 22), wordsWide(life ?? '', scale, 16), wordsWide(above ?? '', scale, 16)) + gutter < w * k.free, box = { w, h: Math.round((high + k.tall) * k.spare) }, reach = useMemo(() => reachOf(id, box.w, box.h), [id, box.w, box.h]), wide = reach.right - reach.left, tall = reach.bottom - reach.top, low = wide / tall > k.low, tag = short ? sizes.nameTight.height : sizes.nameTag.height;
  const numberHigh = as * LINE, beside = (low || short) && number !== null && !lengthy, ground = high - (low ? tag + space.s8 : space.s4), head = low ? (short ? (beside ? space.s8 + k.unitHigh * Math.min(scale, 1.3) : space.s8) : numberHigh * k.behind) : clear ? -(short ? k.tallShort : k.tall) : space.s4, by = Math.min((ground - head) / tall, (low ? w - space.s16 : w * k.standing) / wide, k.most);
  // Standing, they step in front of the last digit, and it still reads.
  const aside = w * (1 - k.inward) - wide * by, front = low || short || lengthy || number === null ? 0 : Math.max(0, Math.min(w * k.frontMost, aside - (gutter + letters * as * 0.46 - as * k.front)));
  /** A chair at their side stays clear of the words under the number. */ const chair = !low && !short && !!movementById[id]?.gear.includes('chair');
  const at = { x: w - front - (low || short || lengthy ? space.s12 : w * k.inward) - (w / 2 + (reach.right - w / 2) * by), y: ground - (box.h / 2 + (reach.bottom - box.h / 2) * by), by }, edge = (x: number) => at.x + w / 2 + (x - w / 2) * by, to = { ...at, x: at.x + (chair ? Math.max(0, Math.min(k.nameChair - edge(reach.left), w - space.s4 - edge(reach.right))) : 0) }, off = { x: letters * as * (lengthy ? 0.44 : 0.46) + space.s12, y: -numberHigh + space.s8 };
  const [go] = useState(() => ({ x: new Animated.Value(to.x), y: new Animated.Value(to.y), by: new Animated.Value(by), side: new Animated.Value(beside ? 1 : 0) }));
  useEffect(() => { const move = (v: Animated.Value, toValue: number) => Animated.timing(v, { toValue, duration: calm ? 1 : k.cross, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }), run = Animated.parallel([move(go.x, to.x), move(go.y, to.y), move(go.by, by), move(go.side, beside ? 1 : 0)]); run.start(); return () => run.stop(); }, [beside, by, calm, go, to.x, to.y]);
  const room = beside ? w - gutter - off.x - (low ? gutter : w * (1 - k.standing) * 0.5) : Math.max(k.leastWords, w * 0.42), words = number === null ? 0 : numberHigh + (beside ? space.s8 : k.unitHigh * Math.min(scale, 1.3) * (wordsWide(unit, Math.min(scale, 1.3), 27 * 0.7) > room ? 2 : 1) + space.s8);
  return <View>
    <View onLayout={(e) => { const h = Math.round(e.nativeEvent.layout.height); if (h) setTitled(h); }} style={[styles.title, short && styles.tight]}>{above ? <Txt role="bodyStrong" tone={soft} digits>{short && life && scale < 1.3 ? `${above}. ${life}` : above}</Txt> : null}<Title tone={tone} maxFontSizeMultiplier={fit && wordsWide(title, Math.min(scale, 1.5), 22) > w - gutter * 2 ? 1.1 : undefined}>{title}</Title>{life && !short ? <Txt role="bodyStrong" digits tone={tone === 'ink' ? 'action' : 'onAction'}>{life}</Txt> : null}</View>
    <View style={{ height: high }}>
      <Animated.View pointerEvents="none" style={[styles.number, { transform: [{ translateY: down.number }] }]}>{number === null ? null : <><Count to={number} as={as} cap={1} say={say} again={again} tone={tone} /><Animated.View style={{ opacity: down.words, transform: [{ translateX: go.side.interpolate({ inputRange: [0, 1], outputRange: [0, off.x] }) }, { translateY: go.side.interpolate({ inputRange: [0, 1], outputRange: [0, off.y] }) }] }}><Txt role="sectionTitle" tone={tone} maxFontSizeMultiplier={1.3} style={{ maxWidth: room }}>{unit}</Txt></Animated.View></>}</Animated.View>
      <Animated.View pointerEvents="box-none" style={[styles.person, { width: box.w, height: box.h, transform: [{ translateX: go.x }, { translateY: Animated.add(go.y, down.person) }, { scale: go.by }] }]}><Stand id={id} w={box.w} h={box.h} warm ground={false} plain spots={spots} beat={beat} onSwipe={onSwipe} onTap={onPerson} tapLabel={onPerson ? 'See how to do it' : undefined} /></Animated.View>
      <Animated.View pointerEvents="none" style={[styles.names, { opacity: down.words }]}><Names tight={!low && to.x + w / 2 + (reach.left - w / 2) * by < k.nameRoomy} key={id} id={id} spots={spots} w={w} h={high} top={Math.min(words, high - tag * 2 - space.s12)} across={low} map={([px, py]) => [w / 2 + (px - w / 2) * by + to.x, box.h / 2 + (py - box.h / 2) * by + to.y]} /></Animated.View>
    </View>
    {children}
  </View>;
}
const useStyles = makeStyles(() => ({ tight: { paddingTop: 0 }, title: { paddingHorizontal: gutter, paddingTop: space.s12 }, number: { position: 'absolute', left: gutter, top: 0 }, person: { position: 'absolute', left: 0, top: 0 }, names: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } }));
