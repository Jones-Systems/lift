// Film a set, before any camera: how to set the phone up, shown with the body and one plain phone on a stand. Each of the
// three tips has the view that explains it best. The camera moves there, the phone goes where it should be, and then one
// line is drawn that says why. The words are there at once. The camera only turns on from the button.
import { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Icon } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { useFlowEnv } from '../kit';
import { standPose } from './figure/poses';
import type { KeptCue } from './reviewModel';
import { live3d } from './scanLive3d';
import { CAN_TELL, CANT_TELL, easeInOut, FILM, SET_LINE, TIPS } from './scanModel';
import { GUIDE, guideView, onScreen, PHONE, PHONE_AT, phoneOnStand, type Box, type Look, type PhoneAt, type Place, type Spot } from './scanLayout';
import { Arrives, Drawn, Page, ScanSheet, TopRow, useDrawn, useRoom, useStage, useStepName, useTall } from './ScanParts';
import { scan } from './scan.tokens';
import { tone } from './tone.tokens';
import { Button, Choices, useGrown, W } from './ui';

const C = tone.color, G = tone.space, M = scan.motion;
const STEPS = TIPS.map((tip) => ({ value: tip.id, label: tip.short, spoken: `${tip.short}. ${tip.title}` }));
type TipId = (typeof TIPS)[number]['id'];

export function ScanGuide({ kept, lift, onOpen, onClose }: { kept: KeptCue | null; /** What is lifted, in a few words. */ lift: string; onOpen: () => void; onClose: () => void }) {
  const { compact, large, gutter } = useFlowEnv(), size = useTall();
  const [tip, setTip] = useState(0), [tell, setTell] = useState(false), [room, onRoom] = useRoom();
  useStepName('Film a set');
  const last = tip === TIPS.length - 1, tight = compact || size === 'short', lines = compact || large ? 2 : 1, grown = useGrown('body', 1.9);
  const pan = useSwipe((by) => setTip((now) => Math.min(TIPS.length - 1, Math.max(0, now + by))));
  const open = (label: string, main: boolean) => <Button kind={main ? 'main' : 'word'} label={label} onPress={onOpen} testID="scan-open-camera" style={tight && !main ? s.half : null} />;
  return (
    <Page testID="scan-guide">
      <TopRow onClose={onClose} sample={false}>
        <W kind={tight ? 'heading' : 'title'} cap={1.3} accessibilityRole="header" testID="scan-guide-title">{`Film a ${FILM.exercise.toLowerCase()}`}</W>
        <W kind="small" cap={1.3} ink="soft">{`${SET_LINE} · ${lift}`}</W>
        {kept ? <W kind="small" cap={1.3} ink="brass" testID="scan-kept">{`From set ${kept.set}: ${kept.words.toLowerCase()}`}</W> : null}
      </TopRow>
      <View {...pan.panHandlers} onLayout={onRoom} testID="scan-guide-scene" accessible accessibilityRole="image" accessibilityLabel={`${TIPS[tip].title}. ${TIPS[tip].text}`} style={[s.room, { minHeight: scan.room.guide[size] }]} />
      {room ? <Setup room={room} gutter={gutter} tip={tip} /> : null}
      <ScrollView style={s.words} contentContainerStyle={s.wordsIn} testID="scan-guide-scroll">
        <Choices label="Three filming tips" testID="scan-tip" items={STEPS} value={TIPS[tip].id as TipId} onChange={(id) => setTip(TIPS.findIndex((item) => item.id === id))} style={large ? s.wrap : null} />
        <View accessibilityLiveRegion="polite" testID="scan-tip-words" style={s.tip}>
          <W kind="heading">{TIPS[tip].title}</W>
          <W ink="soft" cap={1.9} style={{ minHeight: tone.type.body.line * grown * lines }}>{TIPS[tip].text}</W>
        </View>
        <View style={s.promise}>
          <Icon name="lock" size={G.s20} color={C.sage} />
          <W kind="small" ink="soft" cap={1.8} style={s.fill} testID="scan-promise">{tight ? 'The camera turns on only when you tap. Your video stays on your phone.' : 'The camera turns on only when you tap. Your video stays on your phone and is never shown to anyone.'}</W>
        </View>
        <Button kind="word" small icon="info" label="What the camera can and can’t tell" onPress={() => setTell(true)} testID="scan-tell-open" style={s.tellOpen} />
      </ScrollView>
      <View style={tight && !large ? s.row : s.stack}>
        {last ? <View style={tight ? s.fill : null}>{open('Open the camera', true)}</View> : (
          <>
            <Button label="Next" accessibilityLabel={`Next tip: ${TIPS[tip + 1].title}`} onPress={() => setTip(tip + 1)} testID="scan-guide-next" style={tight && !large ? s.next : null} />
            {open('I’ve done this before', false)}
          </>
        )}
        {last && !tight ? <Button kind="word" label="Back to the first tip" onPress={() => setTip(0)} testID="scan-guide-first" /> : null}
      </View>
      {tell ? <Tell onClose={() => setTell(false)} /> : null}
    </Page>
  );
}

/** A sideways swipe over the picture goes to the next tip or back. */
function useSwipe(onSwipe: (by: 1 | -1) => void) {
  const go = useRef(onSwipe); go.current = onSwipe;
  return useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, move) => Math.abs(move.dx) > 12 && Math.abs(move.dx) > Math.abs(move.dy) * 1.4,
    onPanResponderRelease: (_, move) => { if (Math.abs(move.dx) > 36) { haptic('selection'); go.current(move.dx < 0 ? 1 : -1); } },
  }), []);
}

/* ---------------- the picture ---------------- */

function Setup({ room, gutter, tip }: { room: Box; gutter: number; tip: number }) {
  const stage = useStage(), reduce = useReduceMotion(), at = useRef<PhoneAt>(PHONE_AT[tip]);
  const view = useMemo(() => {
    // Labels stand beside the lines, so the view keeps a little room for them at its edges.
    const edge = G.s16; return guideView({ x: gutter, y: room.y + edge / 2, width: room.width, height: room.height - edge * 2 }, tip, live3d());
  }, [gutter, room, tip]);
  useEffect(() => {
    const pose = standPose().row, from = at.current, to = PHONE_AT[tip];
    const put = (u: number) => {
      const k = easeInOut(u); at.current = { away: from.away + (to.away - from.away) * k, high: from.high + (to.high - from.high) * k };
      stage.show({ pose, view, breathe: true, solids: phoneOnStand(at.current), glideMs: M.glideMs, still: tip === 0 && !live3d() ? 'side' : 'front' });
    };
    if (reduce || (from.away === to.away && from.high === to.high)) { put(1); return undefined; }
    let start: number | null = null, frame = requestAnimationFrame(function move(now: number) {
      start ??= now; const u = Math.min(1, (now - start) / M.glideMs); put(u); if (u < 1) frame = requestAnimationFrame(move);
    });
    return () => cancelAnimationFrame(frame);
  }, [reduce, stage, tip, view]);
  return <Lines key={`${tip}-${view.perMetre}`} view={view} tip={tip} />;
}

const path = (spots: readonly Spot[]) => spots.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
const long = (spots: readonly Spot[]) => spots.reduce((sum, [x, y], i) => (i ? sum + Math.hypot(x - spots[i - 1][0], y - spots[i - 1][1]) : 0), 0);

/** The lines that explain a tip, drawn once the camera has arrived. */
function Lines({ view, tip }: { view: Look; tip: number }) {
  const live = live3d(), { width, large } = useFlowEnv(), drawn = useDrawn({ wait: M.glideMs - 120 }), on = (place: Place) => onScreen(view, place), all = (places: readonly Place[]) => places.map(on);
  const line = (places: readonly Place[], key: string, faint?: boolean) => {
    const spots = all(places); return <Drawn key={key} drawn={drawn} d={path(spots)} length={long(spots)} {...(faint ? { stroke: C.soft, strokeWidth: scan.line.faint, strokeOpacity: scan.opacity.faint } : null)} />;
  };
  const end = (place: Place, key: string) => { const [cx, cy] = on(place); return <Circle key={key} cx={cx} cy={cy} r={scan.line.dot} fill={C.brass} />; };
  const label = (place: Place, words: string, where: 'over' | 'under' | 'on' | 'after') => {
    const [x, y] = on(place), { labelWidth: w, labelGap: gap, labelTall: h } = scan.line;
    return (
      <Arrives key={words} drawn={drawn} at={0.8} style={[s.label, where === 'after' ? { left: x, top: y + gap } : { left: Math.max(G.s8, Math.min(width - w - G.s8, x - w / 2)), width: w, top: where === 'over' ? y - gap - h : where === 'under' ? y + gap : y - h / 2 }]}>
        <W kind="label" cap={1.25} center>{words}</W>
      </Arrives>
    );
  };
  const middle = (a: Place, b: Place, k = 0.5): Place => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const { faces, beside, level, steps, across, beyond, sees } = GUIDE;
  return (
    <View style={s.layer} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%">
        {live ? null : <PhoneDrawn view={view} at={PHONE_AT[tip]} />}
        {tip === 0 ? [
          line(beside, 'beside'), line(faces, 'faces', true),
          line([[faces[1][0] - 0.07, 0, faces[1][2] - 0.1], faces[1], [faces[1][0] + 0.07, 0, faces[1][2] - 0.1]], 'head', true),
        ] : null}
        {tip === 1 ? line(level, 'level') : null}
        {tip === 2 ? [
          line([sees[0], sees[1]], 'top', true), line([sees[0], sees[2]], 'foot', true), line([steps[0], steps[3]], 'way'),
          ...steps.map((p, i) => line([[p[0], 0, p[2] - across], [p[0], 0, p[2] + across]], `step${i}`)),
        ] : null}
      </Svg>
      {tip === 0 && !large ? [label(faces[1], 'You face this way', 'under'), label(middle(beside[0], beside[1], 0.52), 'Beside you', view.slant ? 'after' : 'over')] : null}
      {tip === 1 ? level.map((place, i) => <Arrives key={i} drawn={drawn} at={i ? 1 : scan.curve.before} style={s.layer}><Svg width="100%" height="100%">{end(place, 'end')}</Svg></Arrives>) : null}
      {tip === 1 && on(level[1])[0] - on(level[0])[0] > scan.line.labelLeast ? label(middle(level[0], level[1], 0.5), 'Level with your hip', 'over') : null}
      {tip === 2 ? [1, 2, 3].map((n) => label([middle(steps[n - 1], steps[n])[0], 0, live ? beyond : 0], String(n), live ? 'on' : 'under')) : null}
    </View>
  );
}

/** Where the body is a saved picture, the phone is drawn over it: from behind in the first tip, and side-on in the others. */
function PhoneDrawn({ view, at: { away, high } }: { view: Look; at: PhoneAt }) {
  const { rim, back, stand, lens } = scan.color, [lensX, lensY] = onScreen(view, [-away, high + 0.085, -0.03]), on = (y: number, z: number) => onScreen(view, [-away, y, z]), { tall, wide, foot } = PHONE;
  return (
    <>
      <Path d={`${path([on(0, 0), on(high, 0)])}${path([on(0, -foot), on(0, foot)])}`} stroke={stand} strokeWidth={scan.line.tick / 2} strokeLinecap="round" />
      <Path d={`${path([on(high - tall, -wide), on(high + tall, -wide), on(high + tall, wide), on(high - tall, wide)])}Z`} fill={back} stroke={rim} strokeWidth={scan.line.main} strokeLinejoin="round" />
      {view.slant ? <Circle cx={lensX} cy={lensY} r={scan.line.dot} fill={lens} /> : null}
    </>
  );
}

/* ---------------- what a camera can and can't tell ---------------- */

function Tell({ onClose }: { onClose: () => void }) {
  const list = (items: readonly string[], can: boolean) => items.map((item) => (
    <View key={item} style={s.tellRow} accessible accessibilityLabel={`${can ? 'Can tell' : 'Can’t tell'}: ${item}`}>
      <Icon name={can ? 'check' : 'minus'} size={G.s20} color={can ? C.pine : C.brassInk} /><W ink="ink" style={s.fill}>{item}</W>
    </View>
  ));
  return (
    <ScanSheet title="What the camera can tell" onClose={onClose} closeLabel="Close" testID="scan-tell" footer={<Button on="sheet" label="Got it" onPress={onClose} testID="scan-tell-close" />}>
      <View style={s.list}>{list(CAN_TELL, true)}</View>
      <W kind="heading" ink="ink" accessibilityRole="header">And what it can’t</W>
      <View style={s.list}>{list(CANT_TELL, false)}</View>
      <W kind="small" ink="inkSoft">Your replay is the set you recorded, for you to look at. It isn’t a score, and it doesn’t change your plan. It is drawn as a 3D figure, seen from the side the phone was on.</W>
    </ScanSheet>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 }, layer: { ...StyleSheet.absoluteFill, pointerEvents: 'none' }, label: { position: 'absolute' },
  room: { flexGrow: 1, flexShrink: 0 }, words: { flexGrow: 0, flexShrink: 1, marginHorizontal: -G.s4 }, wordsIn: { gap: G.s8, paddingBottom: G.s8, paddingHorizontal: G.s4 }, wrap: { flexWrap: 'wrap' },
  tip: { gap: G.s2 }, promise: { flexDirection: 'row', gap: G.s10, marginTop: G.s4 }, tellOpen: { alignSelf: 'flex-start', marginLeft: -G.s14, marginVertical: -G.s6 },
  stack: { gap: G.s4 }, row: { flexDirection: 'row-reverse', gap: G.s8 }, half: { flexShrink: 1, paddingHorizontal: G.s8 }, next: { flexGrow: 1 },
  list: { gap: G.s10 }, tellRow: { flexDirection: 'row', alignItems: 'center', gap: G.s12 },
});
