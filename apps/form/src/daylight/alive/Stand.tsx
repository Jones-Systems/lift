// The person on a page. They stand on the edge of a section, as large as the room allows, and move while their section leads.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import type { Muscle } from '../../movements/contract';
import { movementById } from '../../movements/data/movements';
import { camera } from '../../movements/figure/athlete/space';
import { stills } from '../../movements/figure/body/stills';
import { clipFor } from '../../movements/figure/clips';
import { Mover } from '../../movements/figure/Mover';
import { spotOf, useTurn } from '../../movements/useTurn';
import { nameOf } from '../../whole/core/facts';
import { makeStyles, useLook } from '../../whole/look';
import { MuscleNames, type Spots } from '../shared/person/MuscleNames';
import { useLeads } from './alive';
import { reachOf } from './shape';
import { k } from './tokens';

const ahead = (view: Float32Array) => Math.hypot(view[1], view[5], view[9]);
export type StandProps = {
  id: string; w: number; h: number; /** Colors the muscles at work. */ warm?: boolean; /** Names them too. */ names?: boolean; beat?: Animated.Value; /** Overrides what the section says. */ playing?: boolean; phase?: number;
  onTap?: () => void; onSwipe?: (way: 1 | -1) => void; /** Says where each muscle is, for names drawn outside. */ spots?: Spots; /** A tap anywhere on them means one thing. Muscles are picked by their names. */ plain?: boolean; tapLabel?: string; /** Held where they are: no dragging round. */ fixed?: boolean; style?: StyleProp<ViewStyle>; testID?: string; label?: string; /** Keeps the names clear of something at the foot. */ foot?: number; /** Keep their feet on the ground line. */ ground?: boolean; /** Keeps the names below this. */ head?: number;
};
export function Stand({ id, w, h, warm, names, beat, playing, phase, onTap, onSwipe, plain, spots: theirs, tapLabel, fixed, style, testID = 'person', label, foot = 0, head = 0, ground = true }: StandProps) {
  const styles = useStyles(), { calm, roomy } = useLook(), leads = useLeads(), live = playing ?? leads, item = movementById[id] ?? movementById['calf-raise'], { turn, handlers, onPressIn, wasDrag, stop } = useTurn(calm, undefined, 0, onSwipe), own: Spots = useRef(null), spots = theirs ?? own, pick = useRef<((x: number, y: number) => Muscle | null) | null>(null), [focus, setFocus] = useState<Muscle | null>(null);
  useEffect(() => { stop(); turn.set(0); setFocus(null); }, [id, stop, turn]);
  const list = useMemo(() => [item.main[0], item.also[0] ?? item.main[1]].filter(Boolean) as Muscle[], [item]), reach = useMemo(() => reachOf(item.id, w, h), [item.id, w, h]), drop = ground ? Math.max(0, h - reach.bottom) : 0;
  const [down] = useState(() => new Animated.Value(drop)); useEffect(() => { const run = Animated.timing(down, { toValue: drop, duration: calm ? 1 : k.cross, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [calm, down, drop]);
  const tap = useCallback((e: Parameters<typeof wasDrag>[0]) => { if (wasDrag(e)) return; const hit = names && !plain ? pick.current?.(...spotOf(e)) ?? null : null; if (hit && list.includes(hit)) setFocus((was) => (was === hit ? null : hit)); else if (focus && !plain) setFocus(null); else onTap?.(); }, [focus, list, names, onTap, plain, wasDrag]);
  const said = label ?? `${nameOf(item.id)}, shown by a person`, shown = leads || playing !== undefined;
  return <View testID={testID} style={[{ width: w, height: h }, style]}><Animated.View style={[styles.fill, { transform: [{ translateY: down }] }]} {...(fixed ? null : handlers)}>
    {shown ? <Mover item={item} hero playing={live && !calm} phase={phase} turn={turn} beat={beat} warm={warm || names ? 1 : 0} focus={focus} spots={spots} pick={pick} label={said} /> : <Held id={item.id} w={w} h={h} label={said} />}
    {fixed && !onTap ? null : <Pressable accessibilityRole={onTap ? 'button' : undefined} accessible={!!onTap} accessibilityLabel={onTap ? tapLabel : undefined} testID={`${testID}-tap`} style={styles.fill} onPressIn={onPressIn} onPress={tap} />}
    {names && shown && !roomy ? <MuscleNames key={item.id} spots={spots} list={list} helping={item.also} up={item.family === 'back' ? k.overBack : 0} w={w} h={h} head={Math.max(0, head - drop)} foot={foot} focus={focus} onFocus={setFocus} /> : null}
  </Animated.View></View>;
}
/** The same person, held still, exactly where the moving one will stand. */
function Held({ id, w, h, label }: { id: string; w: number; h: number; label: string }) {
  const clip = clipFor(id), side = (h * ahead(camera(clip, w / h))) / ahead(camera(clip, 1));
  return <View accessible accessibilityRole="image" accessibilityLabel={label}><Image source={stills[id]?.[0]} accessible={false} style={{ position: 'absolute', width: side, height: side, left: (w - side) / 2, top: (h - side) / 2 }} /></View>;
}
const useStyles = makeStyles(() => ({ fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } }));
