// How a movement is done: one large person to turn, the cues you train with, what works, and the easier and harder step.
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { movementById } from '../../movements/data/movements';
import { muscles, partName, parts } from '../../movements/data/muscles';
import { Mover } from '../../movements/figure/Mover';
import { useTurn } from '../../movements/useTurn';
import { answerFor } from '../../whole/core/care';
import { addMove, cuesFor, lastTime, nameOf, removeMove, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Icon, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useShowing } from '../../whole/place';
import { Heart } from './Library';
import { bigTitle, Line, Link, Links, Paper, Part, Sets } from './parts';
import { logDay, useCrew } from './people';
import { box, chart, round, text, wash } from './tokens';

export function Movement({ p }: { p: Params }) {
  const { s, go, change } = useForm(), styles = useStyles(), { calm, roomy } = useLook(), showing = useShowing(), { pals } = useCrew(), m = movementById[p.id], turning = useTurn(calm), [playing, setPlaying] = useState(!calm), [lit, setLit] = useState(false);
  if (!m) return <Paper testID="movement" back><Txt role="pageTitle">This movement isn't in the library</Txt></Paper>;
  const last = lastTime(s, m.id), w = todays(s), inside = w?.moves.find((x) => x.id === m.id), answer = answerFor(s, m.id), cues = cuesFor(s, m.id).filter((x) => !x.hidden), works = { most: m.main, help: m.also, steady: m.steady }, near = pals.find((x) => x.going?.moves.some((y) => y.id === m.id) || x.shared.some((y) => y.moves.some((z) => z.id === m.id)));
  return <Paper testID={`movement-${m.id}`} back trailing={<Heart id={m.id} />}>
    <View style={styles.head}><Txt role="display" accessibilityRole="header" style={bigTitle(roomy)}>{m.name}</Txt><Txt tone="soft">{m.everyday}</Txt></View>
    <View>
      <View style={styles.hero} {...turning.handlers}><Pressable testID="hero" accessibilityRole="button" accessibilityLabel={`${m.name}. ${playing ? 'Pause' : 'Play'}. Drag sideways to turn`} accessibilityActions={[{ name: 'increment', label: 'Turn right' }, { name: 'decrement', label: 'Turn left' }]} onAccessibilityAction={({ nativeEvent }) => turning.nudge(nativeEvent.actionName === 'decrement' ? -1 : 1)} onPressIn={turning.onPressIn} onPress={(e) => { if (!turning.wasDrag(e)) setPlaying(!playing); }} style={styles.fill}>
        <Mover hero item={m} playing={playing && showing} turn={turning.turn} warm={lit ? 1 : 0} heat={chart.bar} label={`${m.name}, shown by a person`} /></Pressable></View>
      <View style={styles.tools}><Link icon={playing ? 'pause' : 'play'} label={playing ? 'Pause' : 'Play'} testID="play" onPress={() => setPlaying(!playing)} /><Link icon="rotate-cw" label="Turn" testID="turn" onPress={() => turning.nudge()} /><Link icon="activity" label={lit ? 'Hide muscles' : 'Show muscles'} testID="muscles" onPress={() => setLit(!lit)} /></View>
    </View>
    <Part title="Your cues" trailing={<Link icon="pencil" label="Edit" spoken="Edit your cues" testID="edit-cues" onPress={() => go('cues', { id: m.id })} />}>{cues.map((x, i) => <Txt key={i} role="button" style={roomy ? undefined : text.cue}>{x.text}</Txt>)}</Part>
    <Part title={last ? 'Last time' : 'New to you'}>{last ? <><Txt tone="soft">{logDay(last.date)}</Txt><Sets id={m.id} sets={last.sets} /><Links><Link label="Every time you did it" testID="to-trend" onPress={() => go('trend', { id: m.id })} /></Links></> : <Txt tone="soft">Nothing logged yet. Start light and see how it feels.</Txt>}
      {near ? <Txt tone="soft">{`${near.name} does this one too.`}</Txt> : null}</Part>
    <Part title="Step by step">{m.steps.map((x, i) => <View key={i} style={styles.step}><Txt role="button" tone="action" style={styles.count}>{`${i + 1}`}</Txt><Txt style={styles.grow}>{x}</Txt></View>)}<View style={styles.care}><Icon name="shield-check" tone="care" /><Txt tone="care" style={styles.grow}>{m.care}</Txt></View></Part>
    <Part title="What works">{parts.map((one) => works[one].length ? <View key={one} style={styles.works}><Txt role="meta" tone="soft">{partName[one]}</Txt><Txt role={one === 'most' ? 'button' : 'body'}>{works[one].map((x) => muscles[x].name).join(', ')}</Txt></View> : null)}</Part>
    {m.easier || m.harder ? <Part title="One step easier, one step harder"><View>{([['Easier', m.easier], ['Harder', m.harder]] as const).map(([word, x], i) => x ? <Line key={word} last={i === 1 || !m.harder} testID={word.toLowerCase()} left={<Pic id={x.id} box={box.pic} plain />} title={nameOf(x.id)} sub={answerFor(s, x.id).is === 'never' ? answerFor(s, x.id).why : `${word}. ${x.how}`} onPress={() => go('movement', { id: x.id })} /> : null)}</View></Part> : null}
    {w && !w.done && !s.live ? inside ? <Links><Link icon="check" tone="soft" label="In today's workout. Take it out" testID="take-out" disabled={w.moves.length < 2} onPress={() => change(`${m.name} is out of today.`, (f) => removeMove(f, w.id, inside.key))} /></Links> : answer.is === 'never' ? <Txt tone="care">{`${answer.why}, so it isn't offered to you for now.`}</Txt> : <Links><Link icon="plus" label="Add to today's workout" testID="add-today" onPress={() => change(`${m.name} is in today's workout.`, (f) => addMove(f, w.id, m.id))} /></Links> : null}
    {answer.help ? <Txt tone="soft">{answer.help}</Txt> : null}
  </Paper>;
}
const useStyles = makeStyles(({ short }) => ({
  grow: { flex: 1, minWidth: 0 }, fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, head: { gap: space.s4 }, hero: { height: short ? box.heroShort : box.hero, marginHorizontal: -size.gutter }, tools: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: space.s24 },
  step: { flexDirection: 'row', gap: space.s8, paddingVertical: space.s4 }, count: { width: space.s24 }, care: { flexDirection: 'row', gap: space.s12, backgroundColor: wash.sun, borderRadius: round.field, padding: space.s16, marginTop: space.s8 }, works: { paddingVertical: space.s4 },
}));
