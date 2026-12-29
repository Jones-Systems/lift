// 3. The body is the map. Before the start each exercise is written beside the part of the body it is for; after it, the
// cues are, each with a line to the place it is about. The one for this set is large. The log is one bar at the foot.
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Arrive, Big, C, fit, In, k, PAPER, Press, QUIET, RestLine, Stepper, T, UndoNote, useBox, useRoom, Watch, Words, type VersionProps } from './kit';
import { FAR, SIDE } from './person/look';
import type { Points } from './person/types';
import { agoWords, choicesOf, NAME, nowOf, plural, setNow, setsDone, setsLeft, totalWords, type Part } from './plan';

type Note = { id: string; part: Part; title: string; more: string; right: boolean; on?: () => void; now?: boolean; out?: boolean };
const NOTE = 112, BAR = 112, EDGE = 18;

/** Where the parts of the body are, once they have moved enough to matter. */
export function usePoints(): [Points, (p: Points) => void] {
  const [points, set] = useState<Points>({}), seen = useRef<Points>({});
  const take = useCallback((p: Points) => { const far = Object.entries(p).some(([part, at]) => { const was = seen.current[part as Part]; return !was || Math.hypot(was.x - at.x, was.y - at.y) > 1; }); if (far) { seen.current = p; set(p); } }, []);
  return [points, take];
}

export function V3Map({ state, act }: VersionProps) {
  const room = useRoom(), [box, onBox] = useBox(), [points, onPoints] = usePoints(), [missing, setMissing] = useState(false), on = state.phase === 'on', half = state.phase === 'half', x = nowOf(state), set = setNow(x), [picked, setPicked] = useState<number | null>(null), [top, onTop] = useBox();
  useEffect(() => setPicked(null), [x.id, set, on]);
  const lead = picked ?? set % 3, cue = x.cues[lead], width = room.w - EDGE * 2, size = fit(cue.say, width, room.small ? 74 : 98, 46, 26), gone = useCallback(() => setMissing(true), []);
  const notes: Note[] = on ? x.cues.map((c, i) => ({ id: `${x.id}-${i}`, part: c.part, title: c.say, more: '', right: true, on: () => setPicked(i), now: i === lead }))
    : state.exs.map((e) => ({ id: e.id, part: e.part, title: e.name, more: state.choosing ? (e.out ? 'Put it back' : 'Leave it out') : e.out ? 'Left out' : e.logged.length >= e.sets ? 'Done' : e.logged.length ? `${e.logged.length} of ${e.sets} sets` : plural(e.sets, 'set'), right: e.part === 'chest' || e.part === 'hips', out: e.out, on: state.choosing ? () => act({ type: 'skip', id: e.id }) : undefined }));
  // The words are measured, so the body and its lines begin where they end.
  const head = room.top + (top.h || (on ? 160 : 120)) + 10;
  return (
    <In tone={QUIET}>
      <View style={[k.fill, s.page]}>
        <View style={[s.map, { top: head - 8, bottom: BAR + room.bottom + 50 }]} onLayout={onBox}>
          {<>
            <Watch key={on ? x.id : 'stand'} move={on ? x.id : 'stand'} rest={on ? FAR[x.id] : 0} view={on ? SIDE[x.id] : undefined} greet={on && !state.restEnds} onPoints={onPoints} onMissing={gone} fade={on ? 'right' : undefined} style={[s.person, on && s.aside]} hide />
            {box.w ? <Notes notes={notes} points={missing ? {} : points} shift={on ? -0.09 * box.w : 0} box={box} /> : null}
          </>}
        </View>
        <View style={[s.head, { top: room.top }]} pointerEvents="box-none" onLayout={onTop}>
          <View style={k.between}>
            <T size={17} weight="600" color={C.soft} most={1.35}>{on ? `${x.name}, set ${set + 1} of ${x.sets}` : half ? `${setsDone(state)} sets done, ${setsLeft(state)} to go` : 'Today'}</T>
            {on ? <Words label="Stop" onPress={() => act({ type: 'leave', now: Date.now() })} testID="lq3-leave" a11y="Stop here for now" /> : half ? <Words label="Start again" onPress={() => act({ type: 'again' })} testID="lq3-again" /> : <Words label={state.choosing ? 'Keep it' : 'Change it'} onPress={() => act({ type: 'choose', open: !state.choosing })} testID={state.choosing ? 'lq3-keep' : 'lq3-change'} />}
          </View>
          <Arrive key={on ? cue.say : state.phase} y={10}>
            <T title size={on ? size : room.small ? 32 : 38} most={1.05} accessibilityRole="header" testID={on ? 'lq3-cue' : undefined}>{on ? cue.say : NAME[state.plan]}</T>
            <T size={17} color={C.soft} most={1.35} style={s.more}>{on ? cue.more : state.choosing ? `${totalWords(state)}. Tap one to leave it out.` : half ? `You stopped ${agoWords(state.leftAt, room.now)}` : totalWords(state)}</T>
          </Arrive>
        </View>
        <In tone={PAPER}>
          <View style={[s.foot, { paddingBottom: room.bottom }]}>
            <In tone={QUIET}><View style={[k.between, s.status]}>{on ? <><RestLine state={state} act={act} /><UndoNote state={state} act={act} about="set" /></> : state.choosing ? <View style={[k.row, s.picks]}>{choicesOf(state).map((c) => <Press key={c.pick} testID={`lq3-pick-${c.pick}`} accessibilityLabel={`${c.say}. ${c.more}`} onPress={() => act({ type: 'pick', pick: c.pick })} style={s.pick}><T size={17} weight="600" most={1.2} color={C.green} numberOfLines={1}>{c.pick === 'short' ? 'Shorter' : c.pick === 'upper' ? 'Upper body' : c.pick === 'full' ? 'Full one' : 'Tomorrow'}</T></Press>)}</View> : <><UndoNote state={state} act={act} about="plan" />{half ? <Words label="Save what I did" onPress={() => act({ type: 'save' })} testID="lq3-save" /> : null}</>}</View></In>
            <View style={s.bar}>
              {on ? <><Stepper stacked state={state} act={act} field="reps" size={44} /><Stepper stacked state={state} act={act} field="weight" size={44} /><Big label="Log" a11y={`Log set ${set + 1}`} onPress={() => act({ type: 'log', now: Date.now() })} testID="lq3-log" style={s.log} size={22} /></>
                : <Big label={half ? `Carry on with set ${set + 1}` : 'Start workout'} onPress={() => act({ type: half ? 'carry-on' : 'start' })} testID={half ? 'lq3-carry' : 'lq3-start'} style={s.log} size={22} />}
            </View>
          </View>
        </In>
      </View>
    </In>
  );
}

/** Words at both sides of the body, each with a line to its place. Two that would touch are moved apart. */
function Notes({ notes, points: seen, shift, box }: { notes: Note[]; points: Points; shift: number; box: { w: number; h: number } }) {
  const points = Object.fromEntries(Object.entries(seen).map(([part, p]) => [part, { x: p.x + shift, y: p.y + 10 }])) as Points;
  const room = useRoom(), rows = [false, true].flatMap((right) => {
    const side = notes.filter((n) => n.right === right && !n.now).map((n, i) => ({ n, y: (points[n.part]?.y ?? box.h * (0.3 + i * 0.35)) - 24 })).sort((a, b) => a.y - b.y); let low = 0;
    side.forEach((r) => { r.y = Math.max(low, Math.min(r.y, box.h - 70)); low = r.y + 78 * Math.min(room.scale, 1.35); });
    return side;
  }), lead = notes.find((n) => n.now), at = lead && points[lead.part];
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Svg width={box.w} height={box.h} style={StyleSheet.absoluteFill} pointerEvents="none">
        {rows.map(({ n, y }) => { const p = points[n.part]; if (!p) return null; const from = n.right ? box.w - EDGE - NOTE - 9 : EDGE + NOTE + 7, mid = (from + p.x) / 2; return <Path key={n.id} d={`M${from} ${y + 14}C${mid} ${y + 14} ${mid} ${p.y} ${p.x} ${p.y}`} stroke={C.soft} strokeWidth={1.5} fill="none" opacity={0.55} />; })}
        {rows.map(({ n }) => { const p = points[n.part]; return p ? <Circle key={n.id} cx={p.x} cy={p.y} r={4} fill={C.soft} /> : null; })}
        {at ? <><Path d={`M${EDGE + 10} 0C${EDGE + 10} ${at.y * 0.5} ${at.x - 90} ${at.y} ${at.x} ${at.y}`} stroke={C.green} strokeWidth={2.5} fill="none" /><Circle cx={at.x} cy={at.y} r={13} fill={C.green} opacity={0.22} /><Circle cx={at.x} cy={at.y} r={6.5} fill={C.green} /></> : null}
      </Svg>
      {rows.map(({ n, y }) => (
        <Press key={n.id} onPress={n.on ?? (() => undefined)} disabled={!n.on} testID={`lq3-note-${n.id}`} accessibilityLabel={n.more ? `${n.title}, ${n.more}` : n.title} style={[s.note, n.right ? { right: EDGE } : { left: EDGE }, { top: y }]}>
          <T size={17} weight="600" most={1.3} tight={1.18} color={n.out ? '#6f8580' : undefined} style={[n.right ? s.right : null, n.out ? s.out : null]}>{n.title}</T>{n.more ? <T size={16} weight={n.on ? '600' : '400'} color={n.on ? C.green : C.soft} most={1.3} style={n.right ? s.right : null}>{n.more}</T> : null}
        </Press>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  page: { backgroundColor: C.quiet }, map: { position: 'absolute', left: 0, right: 0 }, person: { position: 'absolute', top: 10, bottom: 0, left: 0, right: 0 }, aside: { left: '-9%', right: '17%' }, out: { textDecorationLine: 'line-through' }, picks: { flex: 1, gap: 8 }, pick: { flex: 1, minHeight: 46, borderRadius: 23, backgroundColor: C.paper, alignItems: 'center', justifyContent: 'center' },
  head: { position: 'absolute', left: EDGE, right: EDGE }, more: { marginTop: 4 }, note: { position: 'absolute', width: NOTE, minHeight: 48 }, right: { textAlign: 'right' },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0 }, status: { minHeight: 46, paddingHorizontal: EDGE }, bar: { height: BAR, marginHorizontal: 12, borderRadius: 30, backgroundColor: C.paper, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, gap: 12 }, log: { flex: 1, height: 78, borderRadius: 24 },
});
