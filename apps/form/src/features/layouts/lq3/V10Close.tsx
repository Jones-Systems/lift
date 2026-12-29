// 10. The body map of version 3, close up. The person fills a plain white page and one fine line joins the cue to its
// place. They show the movement in full, then the view comes close to what the cue is about and stays there.
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Arrive, Big, C, Choices, fit, In, k, Press, RestLine, Stepper, T, UndoNote, useBox, useRoom, Watch, Words, type Tone, type VersionProps } from './kit';
import { FAR, SIDE } from './person/look';
import { agoWords, listWords, NAME, nowOf, setNow, setsDone, setsLeft, totalWords, type Part } from './plan';
import { usePoints } from './V3Map';

const WHITE = '#fbfcfc';
export const CLOSE: Tone = { bg: WHITE, ink: C.ink, soft: C.soft, link: C.green, step: '#eaf0f1', stepInk: C.ink, fill: C.green, onFill: C.paper };
const EDGE = 24;
/** Parts on the upper side of the body: the line comes down to them, clear of the face. Others are reached
 * from the left, except in a push-up, where the head is on the left. */
const ABOVE: readonly Part[] = ['elbows', 'back', 'shoulders'];

export function V10Close({ state, act }: VersionProps) {
  const room = useRoom(), [box, onBox] = useBox(), [top, onTop] = useBox(), [points, onPoints] = usePoints(), on = state.phase === 'on', half = state.phase === 'half', x = nowOf(state), set = setNow(x), [picked, setPicked] = useState<number | null>(null), [lost, setLost] = useState(false);
  useEffect(() => setPicked(null), [x.id, set, on]);
  const lead = picked ?? set % 3, cue = x.cues[lead], at = on && !lost ? points[cue.part] : undefined, size = fit(cue.say, room.w - EDGE * 2, room.small ? 70 : 92, 40, 25), missing = useCallback(() => setLost(true), []);
  const y = at ? Math.min(at.y, box.h - 6) : 0, begin = room.top + (top.h || 150) + 6, foot = room.bottom + 184;
  return (
    <In tone={CLOSE}>
      <View style={[k.fill, s.page]}>
        <View style={[s.stage, { top: begin, bottom: foot }]} onLayout={onBox}>
          <Watch key={on ? x.id : 'stand'} move={on ? x.id : 'stand'} rest={on ? FAR[x.id] : 0} view={on ? SIDE[x.id] : undefined} focus={on ? cue.part : null} greet={on && !state.restEnds} onPoints={onPoints} onMissing={missing} fade={on ? 'ends' : undefined} style={state.choosing ? s.asideStage : k.fill} hide />
          {at && box.w ? <Svg width={box.w} height={box.h} style={StyleSheet.absoluteFill} pointerEvents="none"><Path d={x.id === 'push-up' || ABOVE.includes(cue.part) ? `M${at.x} 0V${y}` : `M${EDGE} 0V${Math.max(16, y - 16)}Q${EDGE} ${y} ${EDGE + 16} ${y}H${Math.max(EDGE + 16, at.x)}`} stroke={C.green} strokeWidth={1.5} fill="none" /><Circle cx={at.x} cy={y} r={5.5} fill={C.green} stroke={WHITE} strokeWidth={2} /></Svg> : null}
        </View>
        <View style={[s.words, { top: room.top }]} pointerEvents="box-none" onLayout={onTop}>
          <View style={k.between}>
            <T size={17} color={C.soft} most={1.35} style={k.shrink}>{on ? `${x.name}, set ${set + 1} of ${x.sets}` : half ? `You stopped ${agoWords(state.leftAt, room.now)}` : totalWords(state)}</T>
            {on ? <Words label="Stop" onPress={() => act({ type: 'leave', now: Date.now() })} testID="lq3-leave" a11y="Stop here for now" /> : half ? <Words label="Start again" onPress={() => act({ type: 'again' })} testID="lq3-again" /> : <Words label={state.choosing ? 'Keep it' : 'Change it'} onPress={() => act({ type: 'choose', open: !state.choosing })} testID={state.choosing ? 'lq3-keep' : 'lq3-change'} />}
          </View>
          <Arrive key={on ? cue.say : state.phase + state.plan} y={8} ms={480}>
            <T title size={on ? size : room.small ? 32 : 40} most={1.08} accessibilityRole="header" testID={on ? 'lq3-cue' : undefined}>{on ? cue.say : NAME[state.plan]}</T>
            {on ? <T size={17} color={C.soft} most={1.3} style={s.more}>{cue.more}</T> : null}
          </Arrive>
        </View>
        {state.choosing ? <Arrive y={20} style={[s.choices, { top: begin + (room.small ? 0 : 50) }]}><Choices state={state} act={act} /></Arrive> : null}
        <View style={[s.foot, { paddingBottom: room.bottom }]}>
          <View style={[k.between, s.status]}>
            {on ? (state.restEnds || state.undo ? <><RestLine state={state} act={act} /><UndoNote state={state} act={act} about="set" /></> : <Also state={state} lead={lead} onPick={setPicked} />)
              : state.choosing ? null : <View style={k.fill}>{state.undo ? <UndoNote state={state} act={act} about="plan" /> : <T size={18} most={1.35}>{half ? `${setsDone(state)} sets done, ${setsLeft(state)} to go. Next is ${x.name.toLowerCase()}, set ${set + 1}.` : `${listWords(state.exs.map((e, i) => (i ? e.name.toLowerCase() : e.name)))}.`}</T>}</View>}
          </View>
          <View style={s.controls}>{on ? <><Stepper state={state} act={act} field="reps" style={k.fill} /><Stepper state={state} act={act} field="weight" style={k.fill} /></> : half ? <Words label="Save what I did" onPress={() => act({ type: 'save' })} testID="lq3-save" /> : null}</View>
          <Big label={on ? `Log set ${set + 1}` : half ? 'Carry on' : 'Start workout'} onPress={() => act(on ? { type: 'log', now: Date.now() } : { type: half ? 'carry-on' : 'start' })} testID={on ? 'lq3-log' : half ? 'lq3-carry' : 'lq3-start'} />
        </View>
      </View>
    </In>
  );
}

/** Another cue for this exercise, one tap away. The view goes with it. */
function Also({ state, lead, onPick }: { state: VersionProps['state']; lead: number; onPick: (i: number) => void }) {
  const next = (lead + 1) % 3, say = nowOf(state).cues[next].say;
  return <Press onPress={() => onPick(next)} testID="lq3-next-cue" accessibilityLabel={`Another cue: ${say}`} style={s.also}><T size={17} color={C.soft} most={1.3}>Also  </T><T size={17} weight="600" most={1.3} color={C.green} numberOfLines={1} style={k.shrink}>{say}</T></Press>;
}

const s = StyleSheet.create({
  page: { backgroundColor: WHITE }, stage: { position: 'absolute', left: 0, right: 0, overflow: 'hidden' }, asideStage: { position: 'absolute', top: 0, bottom: 0, right: -40, width: '62%' }, words: { position: 'absolute', left: EDGE, right: EDGE }, more: { marginTop: 4 }, choices: { position: 'absolute', left: EDGE, width: 210 },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: EDGE }, status: { minHeight: 50 }, controls: { flexDirection: 'row', gap: 22, height: 58, alignItems: 'center', marginBottom: 12 }, also: { flexDirection: 'row', alignItems: 'center', minHeight: 44, flexShrink: 1 },
});
