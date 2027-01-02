// A new movement plays in full twice, large, with one cue in large words under it. Then every cue leads and the person goes small at the top left. Tap either one to bring it back.
// Coach's words, the seconds of a hold and the count of slow reps use the same two places, so nobody has to look for them.
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, ScrollView, View } from 'react-native';
import { cuesFor, nameOf, perSide } from '../../whole/core/facts';
import { helpFor } from '../../whole/core/care';
import { useForm } from '../../whole/core/store';
import { Icon, LastTime, Txt } from '../../whole/kit';
import { makeStyles, motion, size, space, useLook } from '../../whole/look';
import { Person } from '../../whole/person';
import { useTurns } from '../shared/useTraining';
import { Asked, Calling, Caption, WalkKeys, type Live } from './Live';
import { Edge, Link } from './parts';
import { box, fade, part, text } from './tokens';

export function Middle({ id, moveKey, held, live, children }: { id: string; moveKey: string; /** Something covers it, so the showing waits. */ held: boolean; live: Live; /** Goes under the cues when the text is large. */ children?: React.ReactNode }) {
  const { s, go } = useForm(), { walking, call, coach, slow } = live, turns = useTurns(id, moveKey, held || !!walking || !!call), big = turns.person && !walking, styles = useStyles(), { calm, short, roomy } = useLook(), [room, setRoom] = useState<{ w: number; h: number } | null>(null), [low, setLow] = useState(0), [at] = useState(() => new Animated.Value(big ? 0 : 1));
  useEffect(() => { const run = Animated.timing(at, { toValue: big ? 0 : 1, duration: calm ? motion.quick : motion.move, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, big, calm]);
  const cues = cuesFor(s, id).filter((x) => !x.hidden), name = nameOf(id), tiny = short && roomy, mini = tiny ? box.smallTiny : short || roomy ? box.smallShort : box.small, side = room ? Math.max(mini, Math.min(room.w * (short ? 0.62 : 1), room.h - (short ? 0 : low))) : 0, to = (x: number) => at.interpolate({ inputRange: [0, 1], outputRange: [0, x] }), help = helpFor(s, id), mid = room ? (short ? room.h / 2 : Math.max(side / 2, (room.h - low) / 2)) : 0, left = room ? (short ? 0 : (room.w - side) / 2) : 0;
  // With less motion the person fades between the two places instead of travelling.
  const move = room ? { opacity: calm ? at.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0, 1] }) : 1, transform: [{ translateX: to(size.gutter - space.s8 + mini / 2 - left - side / 2) }, { translateY: to(space.s4 + mini / 2 - mid) }, { scale: at.interpolate({ inputRange: [0, 1], outputRange: [1, side ? mini / side : 1] }) }] } : null;
  const solo = !!walking && (short || roomy), asked = live.live && !!coach.ask && !walking, bare = tiny || (roomy && (solo || asked));
  const talk = live.canWalk && !walking ? <Link icon="volume-2" label="Talk me through it" testID="walk-start" onPress={() => { turns.showCues(); live.walk(); }} /> : null, type = roomy ? undefined : short ? text.cueShort : text.cue;
  const said = live.live && !walking && coach.line ? <Txt testID="live-line" role={short ? 'meta' : roomy ? 'bodyStrong' : 'body'} accessibilityLiveRegion="polite">{coach.line}</Txt> : null;
  const beside = call ? <Calling call={call} /> : walking ? <WalkKeys coach={coach} /> : <>{roomy ? null : said}{asked && short && !roomy ? <Asked coach={coach} /> : null}{roomy ? <Txt role={short ? 'bodyStrong' : 'sectionTitle'} accessibilityRole="header">{name}</Txt> : short && said ? null : talk ?? (perSide(id) ? <Txt tone="soft">Every rep on one side, then the other</Txt> : null)}{roomy || live.live ? null : <Link icon="mic" label="Coach me live" testID="live-start" onPress={live.start} />}</>;
  return <View testID={big ? 'stage-person' : 'stage-cues'} onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; setRoom((was) => (was?.w === w && was.h === h ? was : { w, h })); }} style={styles.room}>
    <Animated.View pointerEvents={big ? 'none' : 'auto'} aria-hidden={big} accessibilityElementsHidden={big} importantForAccessibility={big ? 'no-hide-descendants' : 'auto'} style={[styles.fill, { opacity: at.interpolate({ inputRange: [0, 0.55, 1], outputRange: [0, 0, 1] }) }]}>
      <View style={styles.grow}><Whole key={solo && walking ? walking.words : 'cues'} rows={solo && walking ? [
        // On a small phone or with large text, the words being said have the room to themselves.
        ['cue', walking.cue ? <Txt testID="walk-cue" role="meta" tone="action">{walking.cue}</Txt> : null],
        ['words', <Txt key="words" testID="walk-words" role={tiny && walking.words.length > 62 ? 'meta' : 'bodyStrong'} accessibilityLiveRegion="polite">{walking.words}</Txt>],
      ] : [
        ['top', bare ? null : <View style={[styles.beside, { minHeight: mini + space.s8 }]}>{beside}</View>],
        ['said', walking ? <Caption coach={coach} /> : roomy ? said : null],
        ...(roomy && asked ? [] : cues.length ? cues.map((x, i): Row => { const on = walking?.cue === x.text; return [`${i}-${x.text}`, <View key={i} style={[styles.cue, walking && !on && styles.dim]}><View style={[styles.dot, on && styles.dotOn]} /><Txt role={tiny ? 'meta' : roomy ? 'bodyStrong' : 'button'} style={[type, styles.grow]}>{x.text}</Txt></View>]; }) : [['none', <Txt key="none" tone="soft">You've hidden every cue for this movement.</Txt>] as Row]),
        ['help', help ? <Txt tone="soft">{help}</Txt> : null],
        ['more', walking ? null : <View style={styles.more}>{short && said && !roomy ? talk : null}{roomy ? <>{talk}{live.live ? null : <Link icon="mic" label="Coach me live" testID="live-start" onPress={live.start} />}{tiny ? <Link icon="user-round" label="Show the person" testID="person" onPress={turns.showPerson} /> : null}</> : null}{slow ? <Link icon={slow.on ? 'circle-stop' : 'timer'} tone="soft" label={slow.on ? 'Stop the count' : 'Count slow reps'} testID="slow" onPress={slow.on ? slow.stop : slow.start} /> : null}<Link icon="pencil" tone="soft" label="Edit cues" testID="edit-cues" onPress={() => go('cues', { id })} /></View>],
        ['sees', children], ['last', roomy ? <LastTime id={id} /> : null],
      ]} /></View>{walking && (short || roomy) ? <View style={styles.keys}><WalkKeys coach={coach} /></View> : null}
    </Animated.View>
    {room && !(short && walking) && !(bare && !big) ?<Animated.View style={[styles.person, { left, top: mid - side / 2, width: side, height: side }, move]}>
      <Pressable testID="person" accessibilityRole="button" accessibilityLabel={big ? `${name}. Show the cues` : `Show ${name} large`} onPress={big ? turns.showCues : turns.showPerson} style={styles.fill}><View pointerEvents="none" style={styles.fill}><Person id={id} playing={!held} /></View></Pressable></Animated.View> : null}
    {big ? <Animated.View onLayout={(e) => setLow(e.nativeEvent.layout.height)} style={[styles.under, { opacity: at.interpolate({ inputRange: [0, 0.4, 1], outputRange: [1, 0, 0] }) }]}>{call ? <Calling wide call={call} /> : live.live && coach.talking && coach.line ? <View style={styles.peek}><Txt testID="live-line" role={roomy ? 'bodyStrong' : 'button'} style={styles.grow}>{coach.line}</Txt></View> : <Pressable testID="peek" accessibilityRole="button" accessibilityLabel={`${cues[0]?.text ?? 'No cues'} Show every cue`} onPress={turns.showCues} style={styles.peek}>{tiny ? null : <Txt role={roomy ? 'bodyStrong' : 'button'} style={[type, short ? null : styles.grow]}>{cues[0]?.text ?? name}</Txt>}{cues.length > 1 ? <View style={styles.all}><Txt role="bodyStrong" tone="action">{roomy ? `${cues.length} cues` : `All ${cues.length} cues`}</Txt><Icon name="chevron-right" tone="action" box={size.iconSmall} /></View> : null}</Pressable>}</Animated.View> : null}
  </View>;
}
type Row = readonly [string, ReactNode];
/** A list that ends on a whole line, never through the middle of one. The rest is a slide away. */
function Whole({ rows }: { rows: readonly Row[] }) {
  const styles = useStyles(), [room, setRoom] = useState(0), [ends, setEnds] = useState<Record<string, number>>({}), list = rows.filter(([, x]) => !!x), at = list.map(([k]) => ends[k] ?? 0), cut = room > 0 && Math.max(0, ...at) > room, fit = cut ? Math.max(0, ...at.filter((y) => y <= room)) : 0;
  return <View onLayout={(e) => setRoom(Math.floor(e.nativeEvent.layout.height))} style={styles.grow}><ScrollView testID="cue-list" style={fit ? [styles.fit, { maxHeight: fit }] : undefined} contentContainerStyle={styles.cues}>{list.map(([k, x]) => <View key={k} onLayout={(e) => { const end = Math.ceil(e.nativeEvent.layout.y + e.nativeEvent.layout.height); setEnds((was) => (was[k] === end ? was : { ...was, [k]: end })); }}>{x}</View>)}</ScrollView>{cut && !fit ? <Edge /> : null}</View>;
}

const useStyles = makeStyles(({ c, short, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, fit: { flexGrow: 0 }, room: { flex: 1, minHeight: short && roomy ? box.smallTiny : short || roomy ? box.smallShort : box.small, overflow: 'hidden' }, fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, person: { position: 'absolute' },
  cues: { paddingHorizontal: size.gutter, paddingBottom: box.fade, gap: short || roomy ? space.s8 : space.s12 }, cue: { flexDirection: 'row', gap: space.s12 }, dim: { opacity: fade.out }, dot: { width: box.goalMark, height: box.goalMark, borderRadius: box.goalMark, backgroundColor: c.quietDown, marginTop: short ? space.s8 : box.goalMark }, dotOn: { backgroundColor: c.action },
  beside: { marginLeft: (short && roomy ? box.smallTiny : short || roomy ? box.smallShort : box.small) + space.s8, paddingTop: short ? 0 : space.s8, justifyContent: 'center', alignItems: 'flex-start', gap: space.s2 }, more: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s20 },
  under: short && !roomy ? { position: 'absolute', right: size.gutter, top: 0, bottom: 0, width: part.side, justifyContent: 'center' } : { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: size.gutter, alignItems: short ? 'flex-end' : undefined }, keys: { paddingHorizontal: size.gutter, paddingVertical: space.s4, alignItems: 'center' }, peek: { minHeight: size.button, flexDirection: short && !roomy ? 'column' : 'row', flexWrap: roomy ? 'wrap' : 'nowrap', alignItems: short && !roomy ? 'flex-start' : 'center', columnGap: space.s12, paddingBottom: space.s4 }, all: { flexDirection: 'row', alignItems: 'center', minHeight: roomy || short ? size.buttonSmall : undefined },
}));
