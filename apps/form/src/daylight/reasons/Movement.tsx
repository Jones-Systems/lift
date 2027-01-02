// One movement: what it is for here, how it is done, what it works, and the step below and above.
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { extremeCare, levelMeans, levelName, movementById, muscles, parts, partName, works, type Muscle } from '../../movements';
import { inPart } from '../../movements/data/muscles';
import { Mover } from '../../movements/figure/Mover';
import { spotOf, useTurn } from '../../movements/useTurn';
import { gearLine } from '../../movements/find';
import { answerFor } from '../../whole/core/care';
import { addMove, cuesFor, lastTime, nameOf, removeMove, sayMove, todays } from '../../whole/core/facts';
import { sayDay } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { Leaf, Line, MoveLine, Part, Pill, Pills, Sets, useTone } from './parts';
import { at, gutter } from './tokens';
import { adds, served } from './why';
import { onDay } from './times';

export function Movement({ p }: { p: Params }) { return movementById[p.id] ? <Shown key={p.id} id={p.id} /> : <Leaf title="Not in the library" />; }
function Shown({ id }: { id: string }) {
  const { s, go, set, change } = useForm(), styles = useStyles(), { calm, short, c } = useLook(), spot = useSpot(), m = movementById[id], reasons = served(s, id), tone = useTone(reasons[0]), turning = useTurn(calm), pick = useRef<((x: number, y: number) => Muscle | null) | null>(null);
  const [warm, setWarm] = useState(false), [focus, setFocus] = useState<Muscle | null>(null), [playing, setPlaying] = useState(!calm), star = s.favorites.includes(id), w = todays(s), inToday = w && !w.done ? w.moves.find((x) => x.id === id) : undefined, a = answerFor(s, id), last = lastTime(s, id), cues = cuesFor(s, id).filter((x) => !x.hidden), name = nameOf(id);
  return <Leaf testID="movement" trailing={<IconButton bare icon="star" on={star} tone={star ? 'action' : 'ink'} label={star ? 'Take out of favorites' : 'Add to favorites'} testID="favorite" onPress={() => set((f) => ({ ...f, favorites: star ? f.favorites.filter((x) => x !== id) : [...f.favorites, id] }))} />}>
    <View style={styles.lead}>
      <View style={[styles.stage, short ? at.stageShort : at.stage, { backgroundColor: reasons[0] ? tone : c.quiet }]} {...turning.handlers}>
        <Pressable testID="hero" accessibilityRole="button" accessibilityLabel={`${name}. ${warm ? 'Tap a muscle to name it' : playing ? 'Tap to pause' : 'Tap to play'}. Drag to turn`} onPressIn={turning.onPressIn} style={StyleSheet.absoluteFill}
          onPress={(e) => { if (turning.wasDrag(e)) return; if (!warm) { setPlaying(!playing); return; } const hit = pick.current?.(...spotOf(e)) ?? null; setFocus(hit === focus ? null : hit); }}>
          <Mover hero item={m} playing={playing && spot.showing} turn={turning.turn} warm={warm ? 1 : 0} heat={c.action} focus={focus} pick={pick} label={m.everyday} /></Pressable>
        {short ? null : <View pointerEvents="box-none" style={styles.tools}><Pill ground testID="muscles" label={warm ? 'Hide muscles' : 'Show muscles'} onPress={() => { setWarm(!warm); setFocus(null); }} /><Pill ground testID="turn" icon="rotate-cw" label="Turn" spoken="Turn the person" onPress={() => turning.nudge()} /></View>}
      </View>
      {short ? <Pills><Pill testID="muscles" label={warm ? 'Hide muscles' : 'Show muscles'} onPress={() => { setWarm(!warm); setFocus(null); }} /><Pill testID="turn" icon="rotate-cw" label="Turn" spoken="Turn the person" onPress={() => turning.nudge()} /></Pills> : null}
      {warm ? <Txt accessibilityLiveRegion="polite" testID="muscle-note">{focus ? `${muscles[focus].name}: ${muscles[focus].daily}` : 'The strongest color does most of the work. Tap a muscle to name it.'}</Txt> : null}
      <Txt role="pageTitle" accessibilityRole="header">{name}</Txt>
      {reasons.length ? reasons.map((r) => <Tap key={r.id} testID={`for-${r.id}`} label={`For ${r.about}: ${adds(r, id)}`} onPress={() => go('reason', { id: r.id })} style={styles.why}><Dot r={r} /><Txt style={styles.grow}><Txt role="bodyStrong">{`For ${r.about}. `}</Txt>{adds(r, id)}</Txt><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap>) : <Txt>{m.everyday}</Txt>}
      <Txt role="meta" tone="soft">{`${levelName[m.level]}. ${levelMeans[m.level]} ${gearLine(m.gear)}.`}</Txt>
      {m.level === 4 ? <Txt>{extremeCare}</Txt> : null}
      {a.is === 'never' ? <Txt>{`${a.why}, so Form leaves it out for now. You can change that in Body and health.`}</Txt> : a.is === 'rather' ? <Txt>{`${a.why}. It is still yours to choose.`}</Txt> : a.help ? <Txt>{a.help}</Txt> : null}
      {s.live ? <Pills><Pill testID="back-to-set" label="Back to your set" onPress={() => go('workout')} /></Pills> : inToday && w ? <Pills><Pill testID="in-workout" icon="check" label="In today" spoken={`In today, ${sayMove(inToday, s.profile.units)}. Change it`} onPress={() => go('planned', { id: w.id, key: inToday.key })} />{w.moves.length > 1 ? <Pill testID="take-out" label="Take it out" onPress={() => change(`${name} is out of today.`, (f) => removeMove(f, w.id, inToday.key))} /> : null}</Pills>
        : a.is !== 'never' && w && !w.done && !s.profile.onHold ? <Button testID="add" kind="quiet" icon="plus" label="Add to today" onPress={() => change(`${name} is in today.`, (f) => addMove(f, w.id, id))} style={styles.start} /> : null}
    </View>
    <Part title="Cues" side={<Pill testID="edit-cues" icon="pencil" label="Edit" spoken="Edit the cues" onPress={() => go('cues', { id })} />}>{cues.map((x) => <Txt key={x.text} role="button">{x.text}</Txt>)}</Part>
    <Part title="How to do it">{m.steps.map((x, i) => <View key={x} style={styles.step}><Txt role="sectionTitle" tone="action" digits style={at.stepNo}>{`${i + 1}`}</Txt><Txt style={styles.grow}>{x}</Txt></View>)}<Txt tone="soft">{m.care}</Txt></Part>
    <Part title={last ? `Last time, ${onDay(last.date)}` : 'Your first time'} side={last ? <Pill testID="movement-trend" label="All of them" onPress={() => go('trend', { id })} /> : undefined}>{last ? <Sets id={id} sets={last.sets} /> : <Txt tone="soft">Your sets show up here once you’ve done it.</Txt>}</Part>
    {m.easier || m.harder ? <Part title="Easier and harder"><View>{m.easier ? <MoveLine id={m.easier.id} testID={`step-${m.easier.id}`} title={`Easier: ${nameOf(m.easier.id)}`} sub={`${m.easier.how} Go back to it if ${low(m.easier.when)}`} last={!m.harder} onPress={() => go('movement', { id: m.easier!.id })} /> : null}{m.harder ? <MoveLine id={m.harder.id} testID={`step-${m.harder.id}`} title={`Harder: ${nameOf(m.harder.id)}`} sub={`${m.harder.how} Move up when ${low(m.harder.when)}`} last onPress={() => go('movement', { id: m.harder!.id })} /> : null}</View></Part> : null}
    <Part title="What it works">{parts.map((one) => { const list = inPart(id, one); return list.length ? <View key={one}><Txt role="bodyStrong">{partName[one]}</Txt><View>{list.map((x, i) => <Line key={x} title={muscles[x].name} sub={works[id][one][x]} last={i === list.length - 1} plain onPress={() => { setWarm(true); setFocus(x); }} />)}</View></View> : null; })}<Txt role="caption" tone="soft">General exercise knowledge in plain words. A trainer or clinician has not checked it yet.</Txt></Part>
  </Leaf>;
}
const low = (x: string) => x[0].toLowerCase() + x.slice(1);
function Dot({ r }: { r: ReturnType<typeof served>[number] }) { const tone = useTone(r, true); return <View style={[at.swatch, { backgroundColor: tone }]} />; }
const useStyles = makeStyles(() => ({
  grow: { flex: 1, minWidth: 0 }, lead: { gap: space.s12, marginTop: -space.s16 }, stage: { marginHorizontal: -gutter + space.s8, borderRadius: at.sheetRound, overflow: 'hidden' }, tools: { position: 'absolute', left: space.s12, right: space.s12, top: space.s12, flexDirection: 'row', justifyContent: 'space-between' },
  why: { minHeight: size.buttonSmall, flexDirection: 'row', alignItems: 'center', gap: space.s12 }, start: { alignSelf: 'flex-start' }, step: { flexDirection: 'row', gap: space.s12, alignItems: 'flex-start' },
}));
