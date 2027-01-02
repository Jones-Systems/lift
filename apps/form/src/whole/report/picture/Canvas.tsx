// The real picture, nearly as large as life, with the marks on it. Long pages scroll; "look closer" makes it larger still.
import { useEffect, useRef, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, View, type GestureResponderEvent } from 'react-native';
import { Arrive, Icon, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import type { Page } from '../report';
import type { Box } from '../shot';
import type { Item } from './model';
import { MOST, sizes } from './tokens';

/** A number in a round mark, the same on the picture, beside the words and in the check. */
export function Badge({ n, small }: { n: number; small?: boolean }) {
  const styles = useStyles(); return <View style={[styles.badge, small && styles.badgeSmall]}><Txt role="bodyStrong" tone="onAction" digits maxFontSizeMultiplier={1} style={small ? sizes.badgeSmallNumber : sizes.badgeNumber}>{`${n}`}</Txt></View>;
}
/** Places painted over, drawn exactly where the sent picture has them. */
export function Covers({ page, scale }: { page: Page; scale: number }) {
  const styles = useStyles(), { c } = useLook();
  return <>{page.covers.map((b) => <View key={b.id} pointerEvents="none" style={[styles.cover, { left: (b.x - 2) * scale, top: (b.y - 2) * scale, width: (b.w + 4) * scale, height: (b.h + 4) * scale, borderRadius: 8 * scale }]}>{b.h * scale > 22 && b.w * scale > 40 ? <Icon name="eye-off" color={c.onAction} box={Math.min(size.icon, b.h * scale - space.s4)} /> : null}</View>)}</>;
}
/** Where each number goes: the top left corner of its part, or the end of a line of words, moved along when another number is there. */
export function badgeSpots(marks: readonly { box: Box }[], scale: number, wide: number): { x: number; y: number }[] {
  const at: { x: number; y: number }[] = [], d = sizes.badge.width;
  for (const { box } of marks) {
    // Beside a line of words, where there is room, so the number does not hide how the line begins.
    const end = (box.x + box.w) * scale + sizes.out - d * 0.2, thin = box.h * scale < d && end + d <= wide;
    const y = Math.max(0, thin ? (box.y + box.h / 2) * scale - d / 2 : (box.y - sizes.out) * scale - d * 0.45); let x = thin ? end : Math.min(Math.max(0, (box.x - sizes.out) * scale - d * 0.35), wide - d);
    while (at.some((o) => Math.abs(o.x - x) < d && Math.abs(o.y - y) < d) && x + d * 2 < wide) x += d + 2;
    at.push({ x, y });
  }
  return at;
}
export function Marks({ items, scale, w, h, chosen }: { items: readonly Item[]; scale: number; w: number; h: number; chosen?: string | null }) {
  const styles = useStyles(), spots = badgeSpots(items, scale, w * scale);
  return <>{items.map((x, i) => {
    const o = sizes.out, left = Math.max(-2, x.box.x * scale - o), top = Math.max(-2, x.box.y * scale - o), right = Math.min(w * scale + 2, (x.box.x + x.box.w) * scale + o), foot = Math.min(h * scale + 2, (x.box.y + x.box.h) * scale + o), on = !!x.spot && chosen === x.spot.id;
    return <View key={x.spot?.id ?? 'whole'} pointerEvents="none" style={[styles.halo, { left, top, width: right - left, height: foot - top }]}><View style={styles.mark}>{on ? <View style={styles.tint} /> : null}</View></View>;
  })}{items.map((x, i) => <View key={`n-${x.spot?.id ?? 'whole'}`} testID={`mark-${x.n}`} pointerEvents="none" style={[styles.badgeAt, { left: spots[i].x, top: spots[i].y }]}><Arrive fast rise={6}><Badge n={x.n} /></Arrive></View>)}</>;
}

export function Canvas({ page, items, chosen, closer, foot = 0, onPoint, label, testID }: {
  page: Page; items: readonly Item[]; /** The mark being changed. */ chosen?: string | null; closer?: boolean; /** Room under the picture, so nothing hides behind what floats there. */ foot?: number; onPoint: (x: number, y: number) => void; label: string; testID?: string;
}) {
  const styles = useStyles(), [box, setBox] = useState({ w: 0, h: 0 }), { shot } = page, down = useRef<ScrollView>(null), across = useRef<ScrollView>(null), y = useRef(0), x = useRef(0);
  const fit = box.w ? (box.w - size.gutter * 2) / shot.w : 0, scale = fit * (closer ? sizes.closer : 1), was = useRef({ scale: 0, page: '' }), mark = items.find((i) => i.spot && i.spot.id === chosen)?.box;
  // Opens where the person was. Looking closer keeps the same place, or the chosen mark, in the middle.
  useEffect(() => {
    if (!scale) return undefined; const before = was.current; was.current = { scale, page: page.id }; if (before.scale === scale && before.page === page.id) return undefined;
    const fresh = before.page !== page.id, mid = (fresh ? 0 : (y.current + box.h / 2) / before.scale), side = mark ? mark.x + mark.w / 2 : fresh ? 0 : (x.current + box.w / 2) / before.scale;
    const to = fresh && !mark ? (shot.seen.top > 1 ? (shot.seen.top + 50) * scale : 0) : mark ? (mark.y + mark.h / 2) * scale - box.h / 2 : mid * scale - box.h / 2;
    const timer = setTimeout(() => { down.current?.scrollTo({ y: Math.max(0, to), animated: false }); across.current?.scrollTo({ x: Math.max(0, side * scale - box.w / 2), animated: false }); }, 0); return () => clearTimeout(timer);
  }, [scale, page.id, box.h, box.w, mark, shot.seen.top]);
  // A mark that sits under what floats at the foot comes up into view.
  useEffect(() => { if (!mark || !scale) return; const low = Math.min((mark.y + mark.h) * scale + space.s24, mark.y * scale + box.h / 2), over = low - (y.current + box.h - foot); if (over > 0) down.current?.scrollTo({ y: y.current + over, animated: true }); }, [mark, scale, foot, box.h]);
  const press = (e: GestureResponderEvent) => { const n = e.nativeEvent as GestureResponderEvent['nativeEvent'] & { offsetX?: number; offsetY?: number }, px = Platform.OS === 'web' ? n.offsetX : n.locationX, py = Platform.OS === 'web' ? n.offsetY : n.locationY; if (px !== undefined && py !== undefined) onPoint(px / scale, py / scale); };
  const drawn = scale ? <View style={{ width: shot.w * scale, height: shot.h * scale }}>
    <View style={styles.sheet}><Image source={{ uri: shot.uri }} accessibilityIgnoresInvertColors style={{ width: shot.w * scale, height: shot.h * scale }} /><Covers page={page} scale={scale} /></View>
    <Pressable testID={testID} accessibilityRole="image" accessibilityLabel={label} focusable={false} onPress={press} style={styles.over} />
    <Marks items={items} scale={scale} w={shot.w} h={shot.h} chosen={chosen} />
  </View> : null;
  return <View style={styles.room} onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; if (Math.abs(w - box.w) > 1 || Math.abs(h - box.h) > 1) setBox({ w, h }); }}>
    <ScrollView ref={down} scrollEventThrottle={32} onScroll={(e) => { y.current = e.nativeEvent.contentOffset.y; }} style={styles.fill} contentContainerStyle={{ paddingTop: space.s20, paddingBottom: space.s20 + foot }}>
      <ScrollView ref={across} horizontal scrollEnabled={!!closer} scrollEventThrottle={32} onScroll={(e) => { x.current = e.nativeEvent.contentOffset.x; }} showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: size.gutter }}>{drawn}</ScrollView>
    </ScrollView>
  </View>;
}

/** One part of the picture by itself, whole, with a little of what is around it. What is covered stays covered. */
export function Crop({ page, box, wide, high }: { page: Page; box: Box; wide: number; high: number }) {
  const styles = useStyles(), { shot } = page, pad = 8, w = Math.min(shot.w, box.w + pad * 2), h = Math.min(shot.h, box.h + pad * 2), tall = Math.min(high, Math.max(size.target, h * Math.min(1, wide / w))), scale = Math.min(1, wide / w, tall / h), place = (from: number, span: number, room: number, all: number) => (all * scale < room ? (room - all * scale) / 2 : Math.min(0, Math.max(room - all * scale, (room - span * scale) / 2 - from * scale)));
  return <View pointerEvents="none" style={[styles.crop, { width: wide, height: tall, borderRadius: sizes.thumb.borderRadius }]}><View style={{ position: 'absolute', left: place(box.x - (w - box.w) / 2, w, wide, shot.w), top: place(box.y - (h - box.h) / 2, h, tall, shot.h) }}>
    {shot.uri ? <Image source={{ uri: shot.uri }} accessibilityIgnoresInvertColors style={{ width: shot.w * scale, height: shot.h * scale }} /> : null}<Covers page={page} scale={scale} /></View></View>;
}

const useStyles = makeStyles(({ c }) => ({
  room: { flex: 1, minHeight: 0, backgroundColor: c.quiet }, fill: { flex: 1 }, over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  sheet: { overflow: 'hidden', backgroundColor: c.page, ...sizes.picture, borderColor: c.line, outlineWidth: size.line, outlineColor: c.stageDeep, outlineStyle: 'solid' as const }, cover: { position: 'absolute', backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  halo: { position: 'absolute', ...sizes.halo, borderColor: c.panel }, mark: { flex: 1, ...sizes.mark, borderColor: c.action, overflow: 'hidden' }, tint: { flex: 1, backgroundColor: c.action, ...sizes.tint },
  badgeAt: { position: 'absolute' }, badge: { ...sizes.badge, backgroundColor: c.action, borderColor: c.panel, alignItems: 'center', justifyContent: 'center' }, badgeSmall: sizes.badgeSmall,
  crop: { overflow: 'hidden', backgroundColor: c.quiet, borderWidth: size.line, borderColor: c.line },
}));
