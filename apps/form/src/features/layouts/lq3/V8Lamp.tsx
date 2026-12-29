// 8. The upright panels of version 1 in a dark, quiet room. The open panel is the only thing with light on it. While you
// rest the light is low, and it comes back as the rest runs out, so a glance from across the room says when to go.
import { useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Rect, Stop, LinearGradient } from 'react-native-svg';
import { Arrive, Big, Choices, fit, In, k, Press, RestLine, Stepper, T, UndoNote, useBox, useGlide, useRoom, Watch, Words, type Tone, type VersionProps } from './kit';
import { FAR } from './person/look';
import { agoWords, cueOf, loadWords, NAME, nowOf, planWords, REST_SECONDS, restLeft, setNow, setsDone, setsLeft, totalWords, type Ex } from './plan';

const L = { room: '#0c2421', wall: '#12322e', lit: '#2c625a', glow: '#8fc6b8', paper: '#f7f5ee', soft: '#a9c4bd', faint: '#1b423d', done: '#bfe0d5', doneInk: '#0c2421' } as const;
export const LAMP: Tone = { bg: L.room, ink: L.paper, soft: L.soft, link: L.done, step: '#1d4741', stepInk: L.paper, fill: L.paper, onFill: L.room };
const GAP = 10, SLIVER = 44, EDGE = 18;

export function V8Lamp({ state, act }: VersionProps) {
  const room = useRoom(), [box, onBox] = useBox(), [peek, setPeek] = useState(0);
  const on = state.phase === 'on', half = state.phase === 'half', x = nowOf(state), set = setNow(x), n = on ? x.sets : state.exs.length, open = on ? set : half ? state.exs.indexOf(x) : Math.min(peek, n - 1), wide = box.w - (n - 1) * (SLIVER + GAP);
  // The light: full when it is time to lift, low just after a set, and rising in between.
  const rest = restLeft(state, room.now), light = useGlide(on ? (rest ? 0.18 + 0.62 * (1 - rest / REST_SECONDS) : 1) : 0.6, 700);
  return (
    <In tone={LAMP}>
      <View style={[k.fill, s.page, { paddingTop: room.top, paddingBottom: room.bottom }]}>
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: light }]} pointerEvents="none"><Glow w={room.w} h={room.h} /></Animated.View>
        <View style={[k.between, s.head]}>
          <View style={k.fill}>
            <T title={!on} size={on ? 19 : room.small ? 27 : 32} weight="600" most={1.3} accessibilityRole="header">{on ? `${x.name}, set ${set + 1} of ${x.sets}` : NAME[state.plan]}</T>
            {on ? null : <T size={17} color={L.soft} most={1.35}>{half ? `${setsDone(state)} sets done, ${setsLeft(state)} to go. You stopped ${agoWords(state.leftAt, room.now)}.` : totalWords(state)}</T>}
          </View>
          {on ? <Words label="Stop" onPress={() => act({ type: 'leave', now: Date.now() })} testID="lq3-leave" a11y="Stop here for now" /> : null}
        </View>
        <View style={[k.fill, s.panels]} onLayout={onBox}>
          {box.w && state.choosing ? <Arrive style={[k.fill, s.choosing]} x={30} y={0}><T size={20} weight="700">What would suit you today?</T><Choices state={state} act={act} /></Arrive> : null}
          {box.w && !state.choosing ? Array.from({ length: n }, (_, i) => {
            const e = on ? x : state.exs[i];
            return <Panel key={on ? `${x.id}-${i}` : e.id} e={e} set={on ? i : null} open={i === open} wide={wide} height={box.h} state={state} act={act} light={light} onOpen={() => setPeek(i)} />;
          }) : null}
        </View>
        <View style={k.between}>
          <View style={[k.between, k.fill, s.status]}>
            {on ? <><RestLine state={state} act={act} /><UndoNote state={state} act={act} about="set" short /></> : state.choosing ? <Words label="Keep it as it is" onPress={() => act({ type: 'choose', open: false })} testID="lq3-keep" />
              : <><Words label={half ? 'Start again' : 'Change it'} onPress={() => act(half ? { type: 'again' } : { type: 'choose', open: true })} testID={half ? 'lq3-again' : 'lq3-change'} /><UndoNote state={state} act={act} about="plan" />{half ? <Words label="Save what I did" onPress={() => act({ type: 'save' })} testID="lq3-save" /> : null}</>}
          </View>
        </View>
        <View style={s.controls}>{on ? <><Stepper state={state} act={act} field="reps" style={k.fill} /><Stepper state={state} act={act} field="weight" style={k.fill} /></> : <T size={17} color={L.soft} style={[k.fill, k.centre]}>{half ? `Next: ${x.name.toLowerCase()}, set ${set + 1} of ${x.sets}` : `First, ${loadWords(state.exs[0]).replace(/^./, (c) => c.toLowerCase())}`}</T>}</View>
        <Big label={on ? `Log set ${set + 1}` : half ? 'Carry on' : 'Start workout'} onPress={() => act(on ? { type: 'log', now: Date.now() } : { type: half ? 'carry-on' : 'start' })} testID={on ? 'lq3-log' : half ? 'lq3-carry' : 'lq3-start'} />
      </View>
    </In>
  );
}

/** Soft light on the back wall of the room. */
function Glow({ w, h }: { w: number; h: number }) {
  return (
    <Svg width={w} height={h}>
      <Defs><RadialGradient id="lq3-glow" cx="46%" cy="36%" rx="78%" ry="46%"><Stop offset="0" stopColor={L.lit} stopOpacity={0.85} /><Stop offset="0.55" stopColor={L.wall} stopOpacity={0.7} /><Stop offset="1" stopColor={L.room} stopOpacity={0} /></RadialGradient></Defs>
      <Rect width={w} height={h} fill="url(#lq3-glow)" />
    </Svg>
  );
}

function Panel({ e, set, open, wide, height, state, act, light, onOpen }: VersionProps & { e: Ex; set: number | null; open: boolean; wide: number; height: number; light: Animated.Value; onOpen: () => void }) {
  const room = useRoom(), w = useGlide(open ? wide : SLIVER, 560), log = set === null ? undefined : e.logged[set], done = !!log || (set === null && e.logged.length >= e.sets), cue = cueOf(e, set ?? setNow(e));
  const inner = wide - 34, size = fit(cue.say, inner, height * (room.small ? 0.4 : 0.3), 46, 24), name = set === null ? e.name : log ? `${log.reps}${log.weight ? ` at ${log.weight} lb` : ' reps'}` : `Set ${set + 1}`;
  return (
    <Animated.View style={[s.panel, { width: w }, !open && (done ? s.done : s.shut)]}>
      {open ? (
        <Arrive style={[k.fill, { width: wide }]} y={0} x={0} ms={620} wait={160}>
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: light }]} pointerEvents="none">
            <Svg width={wide} height={height}>
              <Defs>
                <LinearGradient id="lq3-beam" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={L.glow} stopOpacity={0.1} /><Stop offset="0.7" stopColor={L.glow} stopOpacity={0.3} /><Stop offset="1" stopColor={L.glow} stopOpacity={0.12} /></LinearGradient>
                <RadialGradient id="lq3-pool" cx="50%" cy="50%" rx="50%" ry="50%"><Stop offset="0" stopColor="#d9f0e6" stopOpacity={0.5} /><Stop offset="1" stopColor={L.glow} stopOpacity={0} /></RadialGradient>
              </Defs>
              <Rect width={wide} height={height} fill="url(#lq3-beam)" /><Ellipse cx={wide / 2} cy={height - 52} rx={wide * 0.62} ry={62} fill="url(#lq3-pool)" />
            </Svg>
          </Animated.View>
          <Watch move={e.id} look="night" rest={set === null ? 0 : FAR[e.id]} greet={set !== null && !state.restEnds} style={[s.person, { top: height * (room.small ? 0.4 : 0.34) }]} hide />
          <View style={s.words} pointerEvents="none">
            {set === null ? <><T size={24} weight="700" most={1.3}>{e.name}</T><T size={17} color={L.soft} most={1.35}>{planWords(e)}</T><T size={20} weight="600" style={s.gap}>{cue.say}</T></>
              : <><T title size={size} most={1.08} accessibilityRole="header" testID="lq3-cue">{cue.say}</T><T size={17} color="#c9ddd7" most={1.35} style={s.gap}>{cue.more}</T></>}
          </View>
        </Arrive>
      ) : (
        <Press onPress={onOpen} disabled={set !== null} accessibilityLabel={log ? `Set ${set! + 1} done, ${log.reps} reps` : `${name}, ${set === null ? planWords(e) : 'to do'}`} style={s.sliver}>
          <View style={[s.side, { width: height - 60 }]}><T size={18} weight="600" most={1.25} numberOfLines={1} color={done ? L.doneInk : L.soft}>{name}</T></View>
        </Press>
      )}
    </Animated.View>
  );
}

const s = StyleSheet.create({
  page: { backgroundColor: L.room, paddingHorizontal: EDGE }, head: { minHeight: 54, gap: 12, marginBottom: 12 }, panels: { flexDirection: 'row', gap: GAP }, choosing: { justifyContent: 'center', gap: 14 },
  panel: { borderRadius: 22, overflow: 'hidden' }, shut: { backgroundColor: '#153a35', marginVertical: 40, borderRadius: SLIVER / 2 }, done: { backgroundColor: L.done, marginVertical: 40, borderRadius: SLIVER / 2 },
  words: { padding: 17, paddingRight: 14 }, gap: { marginTop: 8 }, person: { position: 'absolute', left: 0, right: 0, bottom: 0 }, sliver: { flex: 1, alignItems: 'center', justifyContent: 'center' }, side: { transform: [{ rotate: '-90deg' }], alignItems: 'center' },
  status: { minHeight: 50 }, controls: { flexDirection: 'row', alignItems: 'center', gap: 22, height: 60, marginBottom: 12 },
});
