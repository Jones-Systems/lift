// 10. The body map of version 3 as a study in plain clay and daylight. The person fills the page, the only colour is the
// bar and the place the cue is about, and the view comes close to that place each time the cue changes.
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Line, Rect, Stop } from 'react-native-svg';
import { Arrive, Big, C, Choices, fit, In, k, Press, RestLine, Stepper, T, UndoNote, useBox, useRoom, Watch, Words, type Tone, type VersionProps } from './kit';
import { FAR, SIDE } from './person/look';
import { agoWords, listWords, NAME, nowOf, setNow, setsDone, setsLeft, totalWords } from './plan';
import { usePoints } from './V3Map';

const D = { top: '#fdfcf9', low: '#e9e3d8', ink: '#2b2f2b', soft: '#5f5b52', line: '#2b2f2b' } as const;
export const DAY: Tone = { bg: D.top, ink: D.ink, soft: D.soft, link: C.green, step: '#f6f2ea', stepInk: D.ink, fill: C.green, onFill: C.paper };

export function V10Study({ state, act }: VersionProps) {
  const room = useRoom(), [box, onBox] = useBox(), [points, onPoints] = usePoints(), on = state.phase === 'on', half = state.phase === 'half', x = nowOf(state), set = setNow(x), [picked, setPicked] = useState<number | null>(null), [far, setFar] = useState(false), [top, onTop] = useBox();
  useEffect(() => { setPicked(null); setFar(false); }, [x.id, set, on]);
  const lead = picked ?? set % 3, cue = x.cues[lead], at = on ? points[cue.part] : undefined, size = fit(cue.say, room.w - 48, room.small ? 70 : 92, 42, 25), lost = useCallback(() => setFar(true), []);
  const words = room.top + (top.h || 150) + 8, foot = room.bottom + 172;
  return (
    <In tone={DAY}>
      <View style={[k.fill, s.page]}>
        <Svg width={room.w} height={room.h} style={StyleSheet.absoluteFill}><Defs><LinearGradient id="lq3-day" x1="0" y1="0" x2="0.35" y2="1"><Stop offset="0" stopColor={D.top} /><Stop offset="0.55" stopColor="#f6f2ea" /><Stop offset="1" stopColor={D.low} /></LinearGradient></Defs><Rect width={room.w} height={room.h} fill="url(#lq3-day)" /></Svg>
        <View style={[s.stage, { top: words - (on ? 0 : 20), bottom: foot - 40 }]} onLayout={onBox}>
          {state.choosing ? null : <Watch key={on ? x.id : 'stand'} move={on ? x.id : 'stand'} look="clay" rest={on ? FAR[x.id] : 0} view={on ? SIDE[x.id] : undefined} focus={on && !far && (!!state.restEnds || picked !== null) ? cue.part : null} greet={on && !state.restEnds} onPoints={onPoints} onMissing={lost} style={k.fill} hide />}
          {at && box.w ? <Svg width={box.w} height={box.h} style={StyleSheet.absoluteFill} pointerEvents="none"><Line x1={24} y1={0} x2={24} y2={Math.max(0, at.y)} stroke={C.green} strokeWidth={1.25} /><Line x1={24} y1={at.y} x2={at.x} y2={at.y} stroke={C.green} strokeWidth={1.25} /><Circle cx={at.x} cy={at.y} r={5} fill={C.green} /></Svg> : null}
        </View>
        <View style={[s.words, { top: room.top }]} pointerEvents="box-none" onLayout={onTop}>
          <View style={k.between}>
            <T size={17} color={D.soft} most={1.35} style={k.shrink}>{on ? `${x.name}, set ${set + 1} of ${x.sets}` : half ? `You stopped ${agoWords(state.leftAt, room.now)}` : totalWords(state)}</T>
            {on ? <Words label="Stop" onPress={() => act({ type: 'leave', now: Date.now() })} testID="lq3-leave" a11y="Stop here for now" /> : half ? <Words label="Start again" onPress={() => act({ type: 'again' })} testID="lq3-again" /> : <Words label={state.choosing ? 'Keep it' : 'Change it'} onPress={() => act({ type: 'choose', open: !state.choosing })} testID={state.choosing ? 'lq3-keep' : 'lq3-change'} />}
          </View>
          <Arrive key={on ? cue.say : state.phase + state.plan} y={8} ms={500}>
            <T title size={on ? size : room.small ? 34 : 42} most={1.08} accessibilityRole="header" testID={on ? 'lq3-cue' : undefined}>{on ? cue.say : NAME[state.plan]}</T>
            {on ? <T size={17} color={D.soft} most={1.3} style={s.more}>{cue.more}</T> : null}
          </Arrive>
          {state.choosing ? <Arrive y={20} style={s.choices}><Choices state={state} act={act} /></Arrive> : null}
        </View>
        <View style={[s.foot, { paddingBottom: room.bottom }]}>
          <View style={[k.between, s.status]}>
            {on ? <><RestLine state={state} act={act} /><UndoNote state={state} act={act} about="set" />{state.restEnds || state.undo ? null : <Others state={state} act={act} lead={lead} onPick={setPicked} />}</>
              : state.choosing ? null : <><View style={k.fill}>{state.undo ? <UndoNote state={state} act={act} about="plan" /> : <T size={18} most={1.35}>{half ? `${setsDone(state)} sets done, ${setsLeft(state)} to go. Next is ${x.name.toLowerCase()}, set ${set + 1}.` : `${listWords(state.exs.map((e, i) => (i ? e.name.toLowerCase() : e.name)))}.`}</T>}</View></>}
          </View>
          <View style={s.controls}>{on ? <><Stepper state={state} act={act} field="reps" style={k.fill} size={46} /><Stepper state={state} act={act} field="weight" style={k.fill} size={46} /></> : half ? <Words label="Save what I did" onPress={() => act({ type: 'save' })} testID="lq3-save" /> : null}</View>
          <Big label={on ? `Log set ${set + 1}` : half ? 'Carry on' : 'Start workout'} onPress={() => act(on ? { type: 'log', now: Date.now() } : { type: half ? 'carry-on' : 'start' })} testID={on ? 'lq3-log' : half ? 'lq3-carry' : 'lq3-start'} />
        </View>
      </View>
    </In>
  );
}

/** The other two cues of this exercise, one tap away. */
function Others({ state, lead, onPick }: VersionProps & { lead: number; onPick: (i: number) => void }) {
  const x = nowOf(state), next = (lead + 1) % 3;
  return <Press onPress={() => onPick(next)} testID="lq3-next-cue" accessibilityLabel={`Another cue: ${x.cues[next].say}`} style={s.other}><T size={16} color={D.soft} most={1.3}>Also  </T><T size={17} weight="600" most={1.3} color={C.green} numberOfLines={1} style={k.shrink}>{x.cues[next].say}</T></Press>;
}

const s = StyleSheet.create({
  page: { backgroundColor: D.top }, stage: { position: 'absolute', left: 0, right: 0, overflow: 'hidden' }, words: { position: 'absolute', left: 24, right: 24 }, more: { marginTop: 4 }, choices: { marginTop: 40 },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 24 }, status: { minHeight: 46 }, controls: { flexDirection: 'row', gap: 22, height: 58, alignItems: 'center', marginBottom: 10 }, other: { flexDirection: 'row', alignItems: 'center', minHeight: 44, flexShrink: 1 },
});
