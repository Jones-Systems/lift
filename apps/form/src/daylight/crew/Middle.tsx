// A new movement plays in full twice, large. Then its cues lead and the person goes small at the top left. Tap either one to bring it back.
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, View } from 'react-native';
import { cuesFor, nameOf, perSide } from '../../whole/core/facts';
import { helpFor } from '../../whole/core/care';
import { useForm } from '../../whole/core/store';
import { LastTime, Txt } from '../../whole/kit';
import { makeStyles, motion, size, space, useLook } from '../../whole/look';
import { Person } from '../../whole/person';
import { useTurns } from '../shared/useTraining';
import { Link } from './parts';
import { box, round, text } from './tokens';

export function Middle({ id, moveKey, held }: { id: string; moveKey: string; /** Something covers it, so the showing waits. */ held: boolean }) {
  const { s, go } = useForm(), turns = useTurns(id, moveKey, held), { person: big } = turns, styles = useStyles(), { calm, short, roomy } = useLook(), [room, setRoom] = useState<{ w: number; h: number } | null>(null), [at] = useState(() => new Animated.Value(big ? 0 : 1));
  useEffect(() => { const run = Animated.timing(at, { toValue: big ? 0 : 1, duration: calm ? motion.quick : motion.move, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, big, calm]);
  const cues = cuesFor(s, id).filter((x) => !x.hidden), name = nameOf(id), mini = short || roomy ? box.smallShort : box.small, side = room ? Math.min(room.w, room.h) : 0, to = (x: number) => at.interpolate({ inputRange: [0, 1], outputRange: [0, x] }), help = helpFor(s, id);
  // With less motion the person fades between the two places instead of travelling.
  const move = room ? { opacity: calm ? at.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0, 1] }) : 1, transform: [{ translateX: to(size.gutter - space.s8 + mini / 2 - room.w / 2) }, { translateY: to(space.s4 + mini / 2 - room.h / 2) }, { scale: at.interpolate({ inputRange: [0, 1], outputRange: [1, side ? mini / side : 1] }) }] } : null;
  return <View testID={big ? 'stage-person' : 'stage-cues'} onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; setRoom((was) => (was?.w === w && was.h === h ? was : { w, h })); }} style={styles.room}>
    <Animated.View pointerEvents={big ? 'none' : 'auto'} aria-hidden={big} accessibilityElementsHidden={big} importantForAccessibility={big ? 'no-hide-descendants' : 'auto'} style={[styles.fill, { opacity: at.interpolate({ inputRange: [0, 0.55, 1], outputRange: [0, 0, 1] }) }]}>
      <ScrollView testID="cue-list" contentContainerStyle={styles.cues}>
        <View style={styles.beside}>{short || roomy ? null : <Txt tone="soft">{perSide(id) ? 'Do every rep on one side, then the other' : 'Keep these in mind'}</Txt>}<Link icon="pencil" label="Edit cues" testID="edit-cues" onPress={() => go('cues', { id })} /></View>
        {cues.length ? cues.map((x, i) => <Txt key={`${i}-${x.text}`} role="button" style={[short || roomy ? undefined : text.cue, styles.cue]}>{x.text}</Txt>) : <Txt tone="soft">You've hidden every cue for this movement.</Txt>}
        {help ? <Txt tone="soft">{help}</Txt> : null}{roomy ? <LastTime id={id} /> : null}
      </ScrollView>
    </Animated.View>
    {room ? <Animated.View style={[styles.person, { left: (room.w - side) / 2, top: (room.h - side) / 2, width: side, height: side }, move]}>
      <Pressable testID="person" accessibilityRole="button" accessibilityLabel={big ? `${name}. Show the cues` : `Show ${name} large`} onPress={big ? turns.showCues : turns.showPerson} style={styles.fill}><View pointerEvents="none" style={styles.fill}><Person id={id} playing={!held} /></View></Pressable></Animated.View> : null}
    {big ? <Pressable testID="peek" accessibilityRole="button" accessibilityLabel={`Cues. ${cues[0]?.text ?? ''}`} onPress={turns.showCues} style={styles.peek}><Txt role="bodyStrong" tone="action">Cues</Txt>{roomy || short ? null : <Txt role="meta" numberOfLines={4}>{cues[0]?.text ?? ''}</Txt>}</Pressable> : null}
  </View>;
}
const useStyles = makeStyles(({ c, short, roomy }) => ({
  room: { flex: 1, minHeight: short || roomy ? box.smallShort : box.small, overflow: 'hidden' }, fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, person: { position: 'absolute' },
  cues: { paddingHorizontal: size.gutter, paddingBottom: space.s16, gap: short || roomy ? space.s4 : space.s14, ...(short || roomy ? { paddingLeft: size.gutter + box.smallShort + space.s8 } : null) }, cue: { paddingTop: 0 },
  beside: short || roomy ? { alignItems: 'flex-start' as const } : { marginLeft: box.small + space.s4, minHeight: box.small + space.s8, justifyContent: 'center', alignItems: 'flex-start' },
  peek: { position: 'absolute', left: size.gutter, top: space.s12, width: box.small, minHeight: size.target, justifyContent: 'center', borderRadius: round.field, backgroundColor: c.panel },
}));
