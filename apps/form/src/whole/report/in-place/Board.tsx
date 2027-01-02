// The held screen: the real picture at its real size, without its color. What someone marks gets its color back, so nothing
// gray is ever mistaken for the live app, and nobody has to hunt for what they marked.
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Animated, Image, Pressable, ScrollView, View, useWindowDimensions, type GestureResponderEvent, type ViewStyle } from 'react-native';
import { Icon, Tap, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { TextScaleOverride } from '../../../variants/a/theme';
import { hiddenOn, type Cover, type Page, type Spot } from '../report';
import { overlaps, type Box } from '../shot';
import { pointOn, useLight } from './page';
import { behindPin, eyesOf, moreOf, numberUnder, pinOf, pinsOf, placeOn, type Pin } from './still';
import { sizes } from './tokens';

export type BoardHandle = { /** Brings a part into view above the tray. */ show: (box: Box) => void };
type Props = {
  page: Page; /** What will be sent, painted over for good. Shown in full color. */ packed?: string | null; /** Room the tray takes. */ lift: number;
  /** A part being looked at in the list. */ glow: Box | null; onPoint: (x: number, y: number, /** The mark whose number was pressed. */ on?: Spot) => void; /** An eye was pressed. */ onEye: (cover: Cover) => void; /** Pressed without pointing: by keyboard, or read aloud. */ onList: () => void; label: string;
};
const GRAY = { filter: 'grayscale(1)' } as ViewStyle;

export const Board = forwardRef<BoardHandle, Props>(function Board({ page, packed, lift, glow, onPoint, onEye, onList, label }, ref) {
  const { shot } = page, styles = useStyles(), { calm, c } = useLook(), { height } = useWindowDimensions(), own = useLight(shot.uri), sent = useLight(packed ?? ''), check = packed !== undefined, uri = (check && sent) || own;
  const pins = useMemo(() => pinsOf(shot, size.radius), [shot]), more = moreOf(shot), scroll = useRef<ScrollView>(null), frame = useRef<View>(null), body = useRef<View>(null), down = useRef(shot.seen.top), [at, setAt] = useState(shot.seen.top);
  const covers = hiddenOn(page), color = check || page.whole, out = check && !!page.noPicture;
  // It opens where the person was, before anything shows.
  const placed = useRef(''); const place = () => { if (placed.current === page.id) return; placed.current = page.id; down.current = shot.seen.top; scroll.current?.scrollTo({ y: shot.seen.top, animated: false }); };
  useEffect(place);
  useImperativeHandle(ref, () => ({ show: (b) => { const clear = height - lift - sizes.band, pin = pinOf(pins, b); scroll.current?.scrollTo({ y: Math.max(0, pin && b.y > more ? more + Math.max(0, b.y - more + b.h + space.s24 - sizes.band - clear) : b.y - sizes.band - Math.max(space.s24, (clear - b.h) / 2)), animated: !calm }); } }), [height, lift, pins, more, calm]);
  const press = (e: GestureResponderEvent) => {
    const event = e.nativeEvent as never, still = pointOn(frame, event), at = pointOn(body, event); if (!at) { onList(); return; }
    const fixed = still && still.y <= shot.seen.height ? still : null, p = still && fixed ? placeOn(pins, still.x, still.y, at.y - still.y) : at; onPoint(p.x, p.y, check ? undefined : numberUnder(page.spots, pins, at, fixed));
  };
  // A first look at what can be tapped: every button, picture and card shows its edge for a moment.
  const [hint] = useState(() => new Animated.Value(0)), id = page.id;
  useEffect(() => { if (check) return undefined; hint.setValue(calm ? 0 : 1); const run = Animated.timing(hint, { toValue: 0, duration: 900, delay: 900, useNativeDriver: false }); run.start(); return () => run.stop(); }, [id, check, hint, calm]);
  const layer = (pin: Pin | null) => {
    const here = <T extends Box>(list: readonly T[]) => list.filter((b) => (pinOf(pins, b) ?? null) === pin), from = pin ?? { x: 0, y: 0 };
    const spot = (b: Box) => ({ left: b.x - from.x, top: b.y - from.y, width: b.w, height: b.h });
    return <>
      {here(covers).map((b) => <View key={b.id} style={[styles.cover, { left: b.x - from.x - 2, top: b.y - from.y - 2, width: b.w + 4, height: b.h + 4 }]} />)}
      {check ? null : <Animated.View style={[styles.fill, { opacity: hint }]}>{here(shot.parts).filter((p) => !p.behind && p.kind !== 'words').map((p) => <View key={p.id} style={[styles.hint, spot(p)]} />)}</Animated.View>}
      {here(page.spots).map((b) => <View key={b.id} testID="mark" style={[styles.mark, { left: b.x - from.x - sizes.ringOut, top: b.y - from.y - sizes.ringOut, width: b.w + sizes.ringOut * 2, height: b.h + sizes.ringOut * 2 }]}>
        {check ? null : <View style={styles.window}><Crop uri={uri} page={page} box={{ x: b.x - sizes.ringOut + sizes.ring, y: b.y - sizes.ringOut + sizes.ring, w: b.w, h: b.h }} />
          {covers.filter((k) => overlaps(k, b)).map((k) => <View key={k.id} style={[styles.cover, { left: k.x - b.x + sizes.ringOut - sizes.ring - 2, top: k.y - b.y + sizes.ringOut - sizes.ring - 2, width: k.w + 4, height: k.h + 4 }]} />)}</View>}
        <View style={[styles.badge, b.x < sizes.badge / 2 && styles.badgeIn]}><TextScaleOverride fontScale={1}><Txt role="caption" tone="onAction">{String(page.spots.indexOf(b) + 1)}</Txt></TextScaleOverride></View>
      </View>)}
      {glow && here([glow]).length ? <View style={[styles.glow, spot(glow)]} /> : null}
    </>;
  };
  // The eyes are real buttons above the picture, so they can be found without seeing it too.
  const all = out ? [] : eyesOf(page), eyes = (pin: Pin | null) => all.filter((e) => (pinOf(pins, e.cover) ?? null) === pin && (pin || !behindPin(pins, e.x, e.y, at, more))).map(({ cover: k, x, y }) => <Tap key={k.id} testID="eye" label={`${k.shown ? 'Hide' : 'Show'} ${k.kind === 'chat' ? 'these chat words' : k.own ? 'what you hid' : 'this private part'}`} onPress={() => onEye(k)} down={null} style={[styles.eyeAt, { left: x - (pin?.x ?? 0) - size.target / 2, top: y - (pin?.y ?? 0) - size.target / 2 }]}><View style={[styles.eye, k.shown && styles.eyeOpen]}><Icon name={k.shown ? 'eye' : 'eye-off'} color={k.shown ? undefined : c.onAction} /></View></Tap>);
  // Film has no eye. It says why instead.
  const films = (pin: Pin | null) => (out ? [] : page.covers).filter((k) => k.film && (pinOf(pins, k) ?? null) === pin).map((k) => <View key={k.id} testID="film-stays" pointerEvents="none" style={[styles.film, { left: k.x - (pin?.x ?? 0), top: k.y - (pin?.y ?? 0), width: k.w, height: k.h }]}><Icon name="camera" color={c.onAction} />{k.w >= sizes.filmWords && k.h >= sizes.filmWords / 2 ? <Txt role="bodyStrong" tone="onAction" style={styles.center}>Your video stays on your phone</Txt> : null}</View>);
  return <ScrollView ref={scroll} testID="held" style={styles.fill} scrollEventThrottle={16} onScroll={(e) => { if (pins.length && all.length) setAt(e.nativeEvent.contentOffset.y); }} onContentSizeChange={place} showsVerticalScrollIndicator={false}>
    <Pressable testID="picture" accessibilityRole="button" accessibilityLabel={label} onPress={press} style={{ height: shot.h }}>
      {/* What stood still on the screen stands still here too, until the picture has no more to scroll. Then it all moves up, clear of the tray. */}
      <View ref={frame} pointerEvents="none" style={[styles.frame, { height: shot.seen.height }]}>{pins.map((pin, i) => <View key={i} style={[styles.pin, { left: pin.x, top: pin.at, width: pin.w, height: pin.h }]}>
        <View style={[styles.cut, { borderRadius: pin.round }, !color && GRAY]}><Crop uri={uri} page={page} box={pin} /></View>{layer(pin)}</View>)}</View>
      <View ref={body} pointerEvents="none" style={[styles.body, { height: shot.h }, { width: shot.w }]}>
        <View style={[styles.fill, !color && GRAY]}>{uri ? <Image source={{ uri }} style={styles.fill} /> : null}{pins.filter((p) => p.round).map((p, i) => <View key={i} style={[styles.patch, { left: p.x - sizes.patch, top: p.y - sizes.patch / 2, width: p.w + sizes.patch * 2, height: p.h + sizes.patch * 2 }]} />)}</View>
        {layer(null)}
      </View>
      {out ? <View style={[styles.fill, styles.out, { height: Math.min(height - lift, shot.h), top: Math.max(0, Math.min(more, shot.seen.top)) }]}><Icon name="eye-off" tone="action" box={34} /><Txt role="bodyStrong" style={styles.center}>This picture stays on your phone</Txt></View> : null}
    </Pressable>
    <View pointerEvents="box-none" style={[styles.over, { height: shot.h }]}>
      <View pointerEvents="box-none" style={[styles.frame, { height: shot.seen.height }]}>{pins.map((pin, i) => <View key={i} pointerEvents="box-none" style={[styles.pin, { left: pin.x, top: pin.at, width: pin.w, height: pin.h }]}>{films(pin)}{eyes(pin)}</View>)}</View>
      <View pointerEvents="box-none" style={[styles.body, { height: shot.h, width: shot.w }]}>{films(null)}{eyes(null)}</View>
    </View>
    <View style={{ height: lift }} />
  </ScrollView>;
});
/** One piece of the picture. */
function Crop({ uri, page, box }: { uri: string; page: Page; box: Box }) { return uri ? <Image source={{ uri }} style={{ position: 'absolute', left: -box.x, top: -box.y, width: page.shot.w, height: page.shot.h }} /> : null; }

const useStyles = makeStyles(({ c }) => ({
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, frame: { position: 'sticky' as never, top: 0, zIndex: 1 }, body: { position: 'absolute', top: 0, left: 0 },
  pin: { position: 'absolute' }, cut: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' }, patch: { position: 'absolute', backgroundColor: c.page },
  cover: { position: 'absolute', backgroundColor: c.soft, borderRadius: space.s4 }, over: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 2 }, eyeAt: { position: 'absolute', width: size.target, height: size.target, alignItems: 'center', justifyContent: 'center' }, eye: { ...sizes.eye, alignItems: 'center', justifyContent: 'center' }, eyeOpen: { backgroundColor: c.panel, ...sizes.thin, borderColor: c.soft }, hint: { position: 'absolute', borderColor: c.action, ...sizes.hint },
  mark: { position: 'absolute', borderWidth: sizes.ring, borderColor: c.action, borderRadius: sizes.round }, window: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden', borderRadius: sizes.round - sizes.ring, backgroundColor: c.page },
  badge: { position: 'absolute', left: -sizes.badge / 2, top: -sizes.badge / 2, width: sizes.badge, height: sizes.badge, borderRadius: sizes.badge / 2, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center', ...sizes.thin, borderColor: c.onAction }, badgeIn: { left: space.s4 },
  glow: { position: 'absolute', borderColor: c.ink, ...sizes.glow }, out: { backgroundColor: c.stage, alignItems: 'center', justifyContent: 'center', gap: space.s12, padding: space.s32 }, center: { textAlign: 'center' }, film: { position: 'absolute', alignItems: 'center', justifyContent: 'center', gap: space.s8, padding: space.s8 },
}));
