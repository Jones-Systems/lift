// 10. White on color: the sideways steps as white sheets, and the state's color all round them. A finished sheet slides away and the next one
// is already there. The movement is two still moments side by side, so nothing repeats while you train.
import { StyleSheet, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import { Person } from './figure';
import { useFlow } from './flow';
import { Big, Daylight, Ground, Main, PauseButton, Round, Stepper, T, Undo } from './kit';
import { clock, did, logged, moveOf, nextOf, phaseWord, setsOf, totalSets, WORKOUT } from './model';
import { css, ease } from './motion';
import { usePages, type Page } from './pages';
import { Credit, DoneList, Paused, PlanList, ShortSwitch, doneLine, planLine } from './parts';
import { mix, type Phase, type Tone } from './tokens';

/** How much of each waiting sheet shows at the right. */
const PEEK = 13;
export function V10() {
  const flow = useFlow(), { s, toneFor, room } = flow, { pages, now, look, setLook, back, forward, swipe, words } = usePages(flow);
  const phaseAt = (i: number): Phase => { const p = pages[i]; return p.kind === 'set' ? (i === now ? s.phase : i < now ? 'done' : 'ready') : p.kind; }, seen = phaseAt(look), ground = seen === 'today' ? toneFor('ready').bg : toneFor(seen).bg, white = toneFor('today');
  const inset = { top: room.short ? 8 : room.top - 6, bottom: room.bottom + (room.short ? 4 : 2) }, wide = room.w - 12 - PEEK * 2 - 6;
  return (
    <GestureDetector gesture={swipe}>
      <View style={v.page}>
        <Ground color={ground} style={StyleSheet.absoluteFill} />
        {pages.map((p, i) => {
          const d = i - look; if (d < -1 || d > 2) return null; const t: Tone = { ...white, bg: d > 0 ? mix(white.bg, ground, 0.18 * d) : white.bg };
          return (
            <View key={i} pointerEvents={d === 0 ? 'auto' : 'none'} aria-hidden={d !== 0} style={[v.sheet, { zIndex: 50 - i, left: 12, width: wide, top: inset.top + Math.max(0, d) * 9, bottom: inset.bottom + Math.max(0, d) * 9, backgroundColor: t.bg, transform: [{ translateX: d < 0 ? -room.w * 1.15 : d * PEEK }, { scale: 1 }] },
              css({ boxShadow: '0 1px 1px rgba(12,38,34,.08), 0 8px 24px rgba(12,38,34,.10)', transitionProperty: 'transform, top, bottom, background-color', transitionDuration: room.calm ? '0ms' : '620ms, 620ms, 620ms, 700ms', transitionTimingFunction: ease })]}>
              {Math.abs(d) < 2 ? <><Inside page={p} current={i === now} show={d === 0} tone={t} /><Main tone={t} label={d === 0 ? words : 'Next'} icon={!back && s.phase === 'work' ? 'check' : undefined} onPress={back ? () => setLook(now) : forward} testID={d === 0 ? 'lg3-main' : 'lg3-waiting'} /></> : null}
            </View>
          );
        })}
        <Paused />
      </View>
    </GestureDetector>
  );
}

function Inside({ page, current, show, tone }: { page: Page; current: boolean; show: boolean; tone: Tone }) {
  const { s, act, room } = useFlow(), next = nextOf(s), move = moveOf(s, page.m), entry = logged(s, page.m, page.set), after = next ? moveOf(s, next.m) : move, subject = page.kind === 'rest' ? after : move;
  const bar = <View style={v.bar}><T role="label" color={tone.soft} style={v.fill}>{current ? phaseWord(s) : page.kind === 'set' ? 'Saved earlier' : page.kind === 'rest' ? 'Rest' : ' '}</T><Daylight tone={tone} /><PauseButton tone={tone} /></View>;
  // On the floor a movement is wide, so its two moments stand one above the other.
  const low = subject.id === 'push-up', moments = ['Start', 'Halfway'].map((word) => <T key={word} role="small" center={!low} color={tone.soft} style={[v.fill, low && v.beside]}>{word}</T>);
  const title = (words: string) => <T role="title" size={room.short ? 32 : 40} color={tone.fg} accessibilityRole="header">{words}</T>;
  if (page.kind === 'today' || page.kind === 'done') { const over = page.kind === 'done'; return <>{bar}{title(over ? (s.log.length === totalSets(s) ? 'That’s all of it' : 'Saved so far') : WORKOUT)}<T color={tone.soft}>{over ? doneLine(s) : planLine(s)}</T><View style={v.middle}>{over ? <DoneList tone={tone} /> : <PlanList tone={tone} />}</View>{over ? <><Credit tone={tone} /><Undo tone={tone} /></> : <ShortSwitch tone={tone} style={v.left} />}<View style={v.gap} /></>; }
  return (
    <>{bar}
      {page.kind === 'rest' ? <Big size={room.short ? 86 : 112} tight={0.98} color={tone.fg} accessibilityRole="timer">{clock(current ? s.restLeft : 0)}</Big> : title(move.name)}
      <T color={tone.soft}>{page.kind === 'rest' ? `Next, ${next?.m === page.m ? `set ${(next?.set ?? 0) + 1}` : after.name.toLowerCase()}` : `Set ${page.set + 1} of ${setsOf(s, page.m)}`}</T>
      {page.kind === 'rest' ? <View style={v.hold}>{s.note ? <Undo tone={tone} /> : null}</View> : null}
      <View style={low ? v.stage : v.middle}><View style={low ? v.fill : v.two}>{show ? <Person move={subject.id} bg={tone.bg} calm={room.calm} run="pair" zoom={0.9} label={`Two pictures of a ${subject.name.toLowerCase()}: the start and halfway`} /> : null}{low ? <View style={StyleSheet.absoluteFill} pointerEvents="none">{moments}</View> : null}</View>{low ? null : <View style={v.pair}>{moments}</View>}</View>
      <T role="lead" color={tone.fg}>{s.phase === 'ready' && current ? subject.setUp : subject.cues[0].say}</T>
      {room.short ? null : <T role="small" color={tone.soft}>{s.phase === 'ready' && current ? `${subject.cues[0].say}.` : subject.cues[0].more}</T>}
      {current ? <View style={v.controls}><Stepper tone={tone} what="reps" size={32} buttons={48} /><Stepper tone={tone} what="kg" size={32} buttons={48} /></View>
        : <View style={v.controls}><T role="lead" color={tone.fg} style={v.fill}>{entry ? did(entry) : ' '}</T><Round tone={tone} size={48} icon="minus" label="One rep fewer" onPress={() => act({ type: 'fix', m: page.m, set: page.set, by: -1 })} testID="lg3-fix-less" /><Round tone={tone} size={48} icon="plus" label="One rep more" onPress={() => act({ type: 'fix', m: page.m, set: page.set, by: 1 })} /></View>}
    </>
  );
}
const v = StyleSheet.create({
  page: { flex: 1, overflow: 'hidden' }, fill: { flex: 1 }, sheet: { position: 'absolute', borderRadius: 30, paddingHorizontal: 20, paddingTop: 6, paddingBottom: 16 }, bar: { flexDirection: 'row', alignItems: 'center', minHeight: 48, marginRight: -8 }, middle: { flex: 1, justifyContent: 'center' }, left: { alignSelf: 'flex-start' }, gap: { height: 14 },
  stage: { flex: 1, marginHorizontal: -8, marginVertical: 4 }, beside: { paddingLeft: 8 }, two: { aspectRatio: 1.62, flexShrink: 1, marginHorizontal: -8 }, pair: { flexDirection: 'row', marginTop: 2 }, hold: { minHeight: 50, marginTop: 4 }, controls: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 12, minHeight: 62 },
});
