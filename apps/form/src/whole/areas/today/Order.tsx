// Changing the order: pull a movement by its handle, or use the arrows.
import { useEffect, useRef, useState } from 'react';
import { Animated, PanResponder, View } from 'react-native';
import { nameOf } from '../../core/facts';
import type { PlannedMove } from '../../core/types';
import { Icon, IconButton, Txt } from '../../kit';
import { makeStyles, motion, size, space, useLook } from '../../look';
import { Pic } from '../../person';
import { sizes } from './tokens';

export function Order({ moves, onOrder }: { moves: readonly PlannedMove[]; onOrder: (keys: string[], words: string) => void }) {
  const { roomy } = useLook(), tall = roomy ? sizes.slotRoomy : sizes.slot, real = moves.map((m) => m.key), [keys, setKeys] = useState(real), held = useRef(false), same = real.join();
  useEffect(() => { if (!held.current) setKeys(same.split(',')); }, [same]);
  const shown = keys.filter((k) => real.includes(k)), name = (key: string) => nameOf(moves.find((m) => m.key === key)?.id ?? '');
  const put = (key: string, to: number, save: boolean) => {
    const next = shown.filter((k) => k !== key); next.splice(Math.max(0, Math.min(shown.length - 1, to)), 0, key);
    held.current = !save; if (next.join() !== shown.join()) setKeys(next);
    if (save && next.join() !== same) onOrder(next, `${name(key)} is now ${next[0] === key ? 'first' : next[next.length - 1] === key ? 'last' : `number ${next.indexOf(key) + 1}`}.`);
  };
  return <View style={{ height: moves.length * tall }}>{moves.map((m) => { const at = Math.max(0, shown.indexOf(m.key)); return <Slot key={m.key} m={m} at={at} of={moves.length} tall={tall} onPut={(to, save) => put(m.key, to, save)} />; })}</View>;
}
function Slot({ m, at, of, tall, onPut }: { m: PlannedMove; at: number; of: number; tall: number; onPut: (to: number, save: boolean) => void }) {
  const styles = useStyles(), { calm, narrow } = useLook(), [y] = useState(() => new Animated.Value(at * tall)), [up, setUp] = useState(false), name = nameOf(m.id), from = useRef(0), now = useRef({ at, tall, of, onPut }); now.current = { at, tall, of, onPut };
  useEffect(() => { if (up) return undefined; const run = Animated.timing(y, { toValue: at * tall, duration: calm ? 0 : motion.quick, useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, tall, up, calm, y]);
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { from.current = now.current.at * now.current.tall; setUp(true); },
    onPanResponderMove: (_, g) => { const n = now.current, to = Math.max(0, Math.min((n.of - 1) * n.tall, from.current + g.dy)); y.setValue(to); const slot = Math.round(to / n.tall); if (slot !== n.at) n.onPut(slot, false); },
    onPanResponderRelease: () => { setUp(false); now.current.onPut(now.current.at, true); }, onPanResponderTerminate: () => { setUp(false); now.current.onPut(now.current.at, true); },
  })).current;
  return <Animated.View testID={`order-${m.id}`} style={[styles.slot, { height: tall - space.s8, transform: [{ translateY: y }] }, up && styles.up]}>
    <View {...pan.panHandlers} accessible={false} aria-hidden testID={`grip-${m.id}`} style={styles.grip}><Icon name="grip-vertical" tone="soft" /></View>
    {narrow ? null : <Pic id={m.id} box={size.buttonSmall} playing={false} />}<Txt role="bodyStrong" style={styles.name} numberOfLines={2}>{name}</Txt>
    <IconButton bare icon="arrow-up" testID={`up-${m.id}`} label={`Move ${name} earlier`} disabled={at === 0} onPress={() => onPut(at - 1, true)} />
    <IconButton bare icon="arrow-down" testID={`down-${m.id}`} label={`Move ${name} later`} disabled={at === of - 1} onPress={() => onPut(at + 1, true)} />
  </Animated.View>;
}
const useStyles = makeStyles(({ c }) => ({
  slot: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingRight: space.s4, backgroundColor: c.panel, borderRadius: size.card, borderWidth: size.line, borderColor: c.line }, up: { zIndex: 2, backgroundColor: c.chosen, shadowColor: c.ink, ...sizes.lifted },
  grip: { ...sizes.grip, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', touchAction: 'none', cursor: 'grab', userSelect: 'none' } as object, name: { flex: 1, minWidth: 0 },
}));
