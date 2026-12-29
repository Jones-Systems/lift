// 8. The upright panels of version 1 as raised white paper on a cool page. The set number is the one large figure. While
// you rest, the next panel lies flat and the page is a shade deeper; it lifts back into the light as the rest runs out.
import { useState } from 'react';
import { Animated, StyleSheet, View, type ViewStyle } from 'react-native';
import { Arrive, Big, C, fit, In, k, Press, RestLine, Stepper, T, UndoNote, useBox, useGlide, useRoom, Watch, Words, type Tone, type VersionProps } from './kit';
import { FAR } from './person/look';
import { TallChoices } from './Tall';
import { agoWords, cueOf, loadWords, NAME, nowOf, planWords, REST_SECONDS, restLeft, setNow, setsDone, setsLeft, totalWords, type Ex } from './plan';

const PAGE = '#edf2f3', RESTING = '#d3dfe2', WHITE = '#ffffff', DONE = '#cfe3dc';
export const RAISED: Tone = { bg: PAGE, ink: C.ink, soft: C.soft, link: C.green, step: WHITE, stepInk: C.ink, fill: C.green, onFill: C.paper };
const GAP = 10, SLIVER = 44, EDGE = 18;

export function V8Raised({ state, act }: VersionProps) {
  const room = useRoom(), [box, onBox] = useBox(), [peek, setPeek] = useState(0);
  const on = state.phase === 'on', half = state.phase === 'half', x = nowOf(state), set = setNow(x), n = on ? x.sets : state.exs.length, open = on ? set : half ? state.exs.indexOf(x) : Math.min(peek, n - 1), wide = box.w - (n - 1) * (SLIVER + GAP);
  // 1 when it is time to lift, near 0 just after a set, and rising in between.
  const rest = restLeft(state, room.now), lift = useGlide(rest ? 0.7 * (1 - rest / REST_SECONDS) : 1, 700);
  return (
    <In tone={RAISED}>
      <Animated.View style={[k.fill, s.page, { paddingTop: room.top, paddingBottom: room.bottom, backgroundColor: lift.interpolate({ inputRange: [0, 1], outputRange: [RESTING, PAGE] }) }]}>
        <View style={[k.between, s.head]}>
          <View style={k.fill}>
            <T title={!on} size={on ? 20 : room.small ? 27 : 32} weight="700" most={1.3} accessibilityRole="header">{on ? x.name : NAME[state.plan]}</T>
            {on ? null : <T size={17} color={C.soft} most={1.35}>{half ? `${setsDone(state)} sets done, ${setsLeft(state)} to go. You stopped ${agoWords(state.leftAt, room.now)}.` : totalWords(state)}</T>}
          </View>
          {on ? <Words label="Stop" onPress={() => act({ type: 'leave', now: Date.now() })} testID="lq3-leave" a11y="Stop here for now" /> : null}
        </View>
        <View style={[k.fill, s.panels]} onLayout={onBox}>
          {box.w && state.choosing ? <TallChoices state={state} act={act} height={box.h} colors={[WHITE, WHITE, '#f6f9f9']} /> : null}
          {box.w && !state.choosing ? Array.from({ length: n }, (_, i) => {
            const e = on ? x : state.exs[i];
            return <Panel key={on ? `${x.id}-${i}` : e.id} e={e} set={on ? i : null} open={i === open} wide={wide} height={box.h} state={state} lift={lift} onOpen={() => setPeek(i)} />;
          }) : null}
        </View>
        <View style={[k.between, s.status]}>
          {on ? <><RestLine state={state} act={act} /><UndoNote state={state} act={act} about="set" /></> : state.choosing ? <Words label="Keep it as it is" onPress={() => act({ type: 'choose', open: false })} testID="lq3-keep" />
            : <><Words label={half ? 'Start again' : 'Change it'} onPress={() => act(half ? { type: 'again' } : { type: 'choose', open: true })} testID={half ? 'lq3-again' : 'lq3-change'} /><UndoNote state={state} act={act} about="plan" />{half ? <Words label="Save what I did" onPress={() => act({ type: 'save' })} testID="lq3-save" /> : null}</>}
        </View>
        <View style={s.controls}>{on ? <><Stepper state={state} act={act} field="reps" style={k.fill} /><Stepper state={state} act={act} field="weight" style={k.fill} /></> : <T size={17} color={C.soft} style={[k.fill, k.centre]}>{state.choosing ? '' : half ? `Next: ${x.name.toLowerCase()}, set ${set + 1} of ${x.sets}` : `First, ${loadWords(state.exs[0]).replace(/^./, (c) => c.toLowerCase())}`}</T>}</View>
        <Big label={on ? `Log set ${set + 1}` : half ? 'Carry on' : 'Start workout'} onPress={() => act(on ? { type: 'log', now: Date.now() } : { type: half ? 'carry-on' : 'start' })} testID={on ? 'lq3-log' : half ? 'lq3-carry' : 'lq3-start'} />
      </Animated.View>
    </In>
  );
}

function Panel({ e, set, open, wide, height, state, lift, onOpen }: { e: Ex; /** Null before the start, when a panel is a whole exercise. */ set: number | null; open: boolean; wide: number; height: number; state: VersionProps['state']; lift: Animated.Value; onOpen: () => void }) {
  const room = useRoom(), w = useGlide(open ? wide : SLIVER, 560), log = set === null ? undefined : e.logged[set], done = !!log || (set === null && e.logged.length >= e.sets), cue = cueOf(e, set ?? setNow(e)), [text, onText] = useBox();
  const size = fit(cue.say, wide - 38, height * 0.13, 30, 21, 1.2), name = set === null ? e.name : log ? `${log.reps}${log.weight ? ` at ${log.weight} lb` : ' reps'}` : `Set ${set + 1}`;
  return (
    <Animated.View style={[{ width: w }, open ? null : s.low]}>
      {/* The shadow under the paper is its height above the page. */}
      {open ? <Animated.View style={[StyleSheet.absoluteFill, s.shadow, { opacity: lift }]} /> : null}
      <View style={[k.fill, s.panel, open ? s.open : done ? s.done : s.shut]}>
        {open ? (
          <Arrive style={[k.fill, { width: wide }]} y={0} ms={560} wait={140}>
            {/* With very large words on a small phone the cue keeps the panel to itself. */}
            {text.h && text.h < height * 0.62 ? <Watch move={e.id} rest={set === null ? 0 : FAR[e.id]} greet={set !== null && !state.restEnds} style={[s.person, { top: Math.min(text.h - 16, height * 0.6) }]} words={s.show} /> : null}
            <View style={s.words} pointerEvents="none" onLayout={onText}>
              {set === null ? <><T size={24} weight="700" most={room.small ? 1 : 1.3}>{e.name}</T><T size={17} color={C.soft} most={1.35}>{planWords(e)}</T><T size={19} weight="600" style={s.gap}>{cue.say}</T></> : (
                <>
                  <View style={s.count}><T title size={room.small ? 44 : 72} tight={0.95} most={1.05}>{`${set + 1}`}</T><T size={17} color={C.soft} most={1.3}>{`of ${e.sets}`}</T></View>
                  <T size={size} weight="700" tight={1.2} most={1.08} accessibilityRole="header" testID="lq3-cue">{cue.say}</T><T size={17} color={C.soft} most={1.3} style={s.small}>{cue.more}</T>
                </>
              )}
            </View>
          </Arrive>
        ) : (
          <Press onPress={onOpen} disabled={set !== null} accessibilityLabel={log ? `Set ${set! + 1} done, ${log.reps} reps` : `${name}, ${set === null ? planWords(e) : 'to do'}`} style={s.sliver}>
            <View style={[s.side, { width: height - 90 }]}><T size={18} weight="600" most={1.25} numberOfLines={1} color={done ? C.ink : C.soft}>{name}</T></View>
          </Press>
        )}
      </View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  page: { paddingHorizontal: EDGE }, head: { minHeight: 54, gap: 12, marginBottom: 12 }, panels: { flexDirection: 'row', gap: GAP },
  panel: { overflow: 'hidden' }, open: { backgroundColor: WHITE, borderRadius: 28 }, low: { marginVertical: 34 }, shut: { backgroundColor: '#f7fafa', borderRadius: SLIVER / 2 }, done: { backgroundColor: DONE, borderRadius: SLIVER / 2 },
  shadow: { borderRadius: 28, backgroundColor: WHITE, boxShadow: '0px 18px 36px rgba(25,61,56,0.16), 0px 3px 8px rgba(25,61,56,0.08)' } as ViewStyle,
  words: { padding: 20, paddingRight: 16 }, count: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 6 }, gap: { marginTop: 10 }, small: { marginTop: 6 }, person: { position: 'absolute', left: 0, right: 0, bottom: 0 }, show: { right: 18, bottom: 10 },
  sliver: { flex: 1, alignItems: 'center', justifyContent: 'center' }, side: { transform: [{ rotate: '-90deg' }], alignItems: 'center' }, status: { minHeight: 50, marginTop: 4 }, controls: { flexDirection: 'row', alignItems: 'center', gap: 22, height: 60, marginBottom: 12 },
});
