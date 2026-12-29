// 4. Time ribbon. The workout lies sideways as bands of colour, each as wide as the time it takes. Press start and the first
// band opens to fill the screen; swipe to look back or ahead. Added idea: a finish time you can bring forward.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, type NativeScrollEvent, type NativeSyntheticEvent, type ViewStyle } from 'react-native';
import { MOVES, SESSION, ahead, clock, minutes, moveAt, platesText, setAt, spans, thousands, timeOfDay, volume, type MoveId, type Span } from './model';
import { MoveLines, RestStep, Top, Undo, against, did, goOn, nextLabel, spokenClock, timer } from './parts';
import { pale, steel, type Tone } from './tokens';
import { B, Enter, Main, Num, Person, Press, Round, Soft, Stepper, T, Wash, boxStyle, toneOf, type Session } from './ui';

const spanNow = (x: Session, list: readonly Span[]) => Math.max(0, list.findIndex((q) => q.slot === x.s.at && q.kind === (x.s.phase === 'rest' ? 'rest' : 'work')));

export function Ribbon({ x }: { x: Session }) {
  const { s, w, short, big } = x, page = (x.daylight ? pale : steel).done, tone = toneOf(x), going = s.phase !== 'today' && s.phase !== 'done', list = spans(s), here = going ? spanNow(x, list) : -1;
  const [looking, setLooking] = useState(here), [open, setOpen] = useState(false), scroller = useRef<ScrollView>(null), wide = w - 52, gap = 8;
  useEffect(() => { if (here < 0) return; setLooking(here); setOpen(false); scroller.current?.scrollTo({ x: here * (wide + gap), animated: !x.calm }); }, [here, wide, x.calm]);
  const seen = (e: NativeSyntheticEvent<NativeScrollEvent>) => { const i = Math.round(e.nativeEvent.contentOffset.x / (wide + gap)); if (i !== looking) setLooking(i); };
  const ends = timeOfDay((s.phase === 'done' ? s.finishedAt : x.now) + ahead(s, x.now) * 1000), quiet = { ...page, panel: page.panel };
  return (
    <Wash to={page.bg} calm={x.calm} style={full}>
      <B f={1} pt={x.top} pb={x.foot}>
        <B px={22}><Top x={x} tone={quiet} /></B>
        <B px={22} row ai="center" jc="space-between" min={48} mt={short ? 0 : 6}>
          <T s={17} f="strong" c={page.ink} id="ends">{s.phase === 'done' ? `Finished at ${ends}` : `Ends at ${ends}`}</T>
          {looking !== here && going ? <Press onPress={() => scroller.current?.scrollTo({ x: here * (wide + gap), animated: !x.calm })} id="back-to-now" label="Back to now" style={link}><T s={17} f="strong" c={page.mark}>Back to now</T></Press>
            : s.back && (s.undo === 'Rests 30 s shorter' || s.undo === 'Last set left out') ? <Press onPress={() => x.act({ type: 'undo' })} id="undo-sooner" label={`Undo. ${s.undo}`} style={link}><T s={17} f="strong" c={page.mark}>{`${s.undo}. Undo`}</T></Press>
            : s.phase !== 'done' ? <Press onPress={() => setOpen(!open)} expanded={open} id="sooner" label="Finish sooner" style={link}><T s={17} f="strong" c={page.mark}>{open ? 'Close' : 'Finish sooner'}</T></Press> : null}
        </B>
        {open ? (
          <Enter calm={x.calm} from={-8} style={boxStyle({ px: 22, pb: 10, g: 8 })}>
            {s.cut ? null : <Soft tone={quiet} onPress={() => { x.act({ type: 'shorten', how: 'rests' }); setOpen(false); }} id="shorter-rests" label={`Rest 30 s less: ends ${timeOfDay(x.now + ahead({ ...s, cut: 30 }, x.now) * 1000)}`} />}
            <Soft tone={quiet} onPress={() => { x.act({ type: 'shorten', how: 'set' }); setOpen(false); }} id="fewer-sets" label={`Leave out the last set: ends ${timeOfDay(x.now + ahead({ ...s, plan: s.plan.slice(0, -1) }, x.now) * 1000)}`} />
          </Enter>
        ) : null}
        {going ? (
          <>
            <Strip x={x} list={list} here={here} looking={looking} page={page} />
            <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} onScroll={seen} scrollEventThrottle={32} snapToInterval={wide + gap} decelerationRate="fast" contentOffset={{ x: here * (wide + gap), y: 0 }}
              style={[full, snap, boxStyle({ mt: 10, mb: 12 })]} contentContainerStyle={boxStyle({ row: true, g: gap, px: 26, h: '100%' })} testID="ribbon">
              {list.map((q, i) => <Band key={i} x={x} q={q} i={i} here={here} w={wide} tone={i === here ? tone : (x.daylight ? pale : steel)[q.kind === 'rest' ? 'rest' : 'work']} />)}
            </ScrollView>
            <B px={22} g={10}>
              <B row={!big} g={10}><Stepper x={x} field="reps" tone={quiet} s={30} grow={!big} /><Stepper x={x} field="weight" tone={quiet} s={30} grow={!big} /></B>
              <Main label={nextLabel(s)} onPress={goOn(x)} />
            </B>
          </>
        ) : s.phase === 'today' ? <Before x={x} page={quiet} /> : <After x={x} page={quiet} />}
      </B>
    </Wash>
  );
}

/** The workout in one line, true to time. The part you are in stands taller. */
function Strip({ x, list, here, looking, page }: { x: Session; list: readonly Span[]; here: number; looking: number; page: Tone }) {
  const t = x.daylight ? pale : steel;
  return (
    <B row ai="center" g={3} px={22} h={26} id="strip">
      {list.map((q, i) => <B key={i} style={{ flexGrow: q.seconds, flexBasis: 0 }} h={i === here ? 24 : i === looking ? 16 : 10} r={7} bg={i < here ? t.today.panel : q.kind === 'work' ? t.work.mat : t.rest.mat}>{i === here && q.kind === 'rest' ? <B h={24} r={7} bg={page.mat} style={{ width: `${x.rested * 100}%` }} /> : null}</B>)}
    </B>
  );
}

/** Turned far enough that the bar stays clear of the words beside it. */
const TURNED: Record<MoveId, readonly [number, number, number]> = { 'back-squat': [0.98, 0.12, 1], 'overhead-press': [0.9, 0.1, 1], 'bent-over-row': [1.15, 0.12, 1] };

function Band({ x, q, i, here, w, tone }: { x: Session; q: Span; i: number; here: number; w: number; tone: Tone }) {
  const { s, short, big } = x, now = i === here, m = MOVES[s.plan[q.slot].move], set = s.plan[q.slot].set + 1, log = q.kind === 'work' ? s.logged[q.slot] : undefined, past = i < here;
  if (Math.abs(i - here) > 3) return <B w={w} r={36} bg={tone.bg} style={center} />;
  return (
    <Wash to={tone.bg} calm={x.calm} r={36} style={[boxStyle({ w, p: short ? 18 : 24, clip: true }), center]}>
      {now && q.kind === 'work' && !big ? <Person x={x} tone={tone} mode={s.phase === 'ready' ? 'show' : 'hold'} view={short ? TURNED[m.id] : undefined} left={short ? w * 0.46 : 20} right={short ? 10 : 20} top={short ? 34 : s.phase === 'ready' ? 176 : 196} bottom={short ? 10 : 60} style={boxStyle({ at: { l: 0, r: 0, t: 0, b: 0 } })} /> : null}
      <B f={1} jc="space-between" touch={now ? 'box-none' : undefined}>
        <B g={2} touch="none">
          <T s={18} f="strong" c={tone.soft}>{q.kind === 'rest' ? 'Rest' : `${m.name}, set ${set}`}</T>
          {q.kind === 'rest' ? <T s={now ? (big ? 80 : short ? 96 : 128) : 72} f="num" c={tone.mark} tight={-0.055} id={now ? 'number' : undefined} label={now ? spokenClock(x.left) : undefined}>{now ? timer(x) : past ? 'Rested' : clock(q.seconds)}</T>
            : now ? <><Num value={s.phase === 'ready' ? String(s.weight) : String(s.reps)} calm={x.calm} s={short || big ? 84 : s.phase === 'ready' ? 112 : 140} f="num" c={tone.mark} tight={-0.055} id="number" /><T s={18} f="strong" c={tone.soft}>{s.phase === 'ready' ? 'lb' : `reps at ${s.weight} lb`}</T></>
            : <T s={62} f="num" c={tone.mark} tight={-0.05}>{log ? `${log.reps} × ${log.weight}` : `${m.reps} × ${s.weights[s.plan[q.slot].move]}`}</T>}
        </B>
        {now ? (q.kind === 'rest' ? <B g={12}>{big ? null : <T s={19} c={tone.ink}>{set === 1 ? `Then ${m.name.toLowerCase()}: ${platesText(s.weight)} each side` : `Then set ${set} of ${setAt(s).of}`}</T>}<RestStep x={x} tone={tone} /><Undo x={x} tone={tone} short /></B> : big && s.phase === 'ready' ? null : <T s={18} f="strong" c={tone.ink} style={big ? undefined : boxStyle({ mw: w * (short ? 0.4 : 0.7) })}>{s.phase === 'ready' ? `${platesText(s.weight)} each side` : moveAt(s).cue}</T>)
          : log ? <B g={8}><T s={17} c={tone.soft}>Change the reps you logged</T><B row g={8}><Round icon="minus" label="One rep less" tone={tone} onPress={() => x.act({ type: 'fix', index: q.slot, field: 'reps', by: -1 })} id={`fix-less-${q.slot}`} /><Round icon="plus" label="One rep more" tone={tone} onPress={() => x.act({ type: 'fix', index: q.slot, field: 'reps', by: 1 })} id={`fix-more-${q.slot}`} /></B></B>
          : <T s={18} c={tone.ink}>{q.kind === 'rest' ? '' : m.cue}</T>}
      </B>
    </Wash>
  );
}

/** Before: the ribbon folded to one band per movement, with the time each one takes. Swipe to look through it. */
function Before({ x, page }: { x: Session; page: Tone }) {
  const { s, w, short, big } = x, t = x.daylight ? pale : steel, wide = w - 52, [look, setLook] = useState(0), list = MOVES.map((m, i) => ({ m, i, sets: s.plan.filter((p) => p.move === i).length })).filter((g) => g.sets);
  // Counted from the start, so that the three add up to the whole.
  const until = (i: number) => minutes({ ...s, plan: s.plan.filter((p) => p.move <= i) }), time = (i: number) => until(i) - until(i - 1);
  return (
    <>
      <B row g={6} px={22} mt={4} id="strip">{list.map(({ m, i }) => <B key={m.id} style={{ flexGrow: time(i), flexBasis: 0 }} h={i === look ? 24 : 12} r={8} mt={i === look ? 0 : 6} bg={i === look ? t.work.mat : t.work.panel} />)}</B>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} onScroll={(e) => { const n = Math.min(list.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.x / (wide + 8)))); if (n !== look) setLook(n); }} scrollEventThrottle={32} snapToInterval={wide + 8} decelerationRate="fast"
        style={[full, snap, boxStyle({ mt: 10, mb: 4 })]} contentContainerStyle={boxStyle({ row: true, g: 8, px: 26, h: '100%' })} testID="ribbon">
        {list.map(({ m, i, sets }) => (
          <Wash key={m.id} to={i === look ? t.work.bg : t.ready.bg} calm={x.calm} r={36} style={[boxStyle({ w: wide, p: short ? 18 : 24, clip: true, jc: 'space-between' }), center]}>
            {i === look && !big ? <Person x={x} tone={t.work} move={m.id} mode="hold" quiet view={short ? TURNED[m.id] : undefined} left={short ? wide * 0.46 : 20} right={short ? 10 : 20} top={short ? 14 : 160} bottom={short ? 70 : 104} style={boxStyle({ at: { l: 0, r: 0, t: 0, b: 0 } })} /> : null}
            <B g={2} touch="none"><T s={22} f="bold" c={t.work.ink}>{m.name}</T><B row ai="baseline" g={6}><T s={short ? 76 : 104} f="num" c={t.work.mark} tight={-0.055} line={0.98}>{String(time(i))}</T><T s={19} f="strong" c={t.work.soft}>min</T></B></B>
            <B touch="none"><T s={19} f="strong" c={t.work.ink}>{`${sets} × ${m.reps} at ${s.weights[i]} lb`}</T><T s={17} c={t.work.soft}>{`Last time ${did(m.last.map(([reps, weight]) => ({ reps, weight })))}`}</T></B>
          </Wash>
        ))}
      </ScrollView>
      <B px={22} pt={short ? 8 : 12} g={short ? 8 : 12}>
        {big ? null : <MoveLines s={s} tone={page} g={short ? 6 : 10} size={short ? 18 : 19} />}
        <Main label={nextLabel(s)} onPress={goOn(x)} />
      </B>
    </>
  );
}

/** After: all of it at once. Each movement is as wide as its time, and a set is as tall as what was lifted in it. */
function After({ x, page }: { x: Session; page: Tone }) {
  const { s, short, big } = x, t = x.daylight ? pale : steel, most = Math.max(1, ...s.logged.map((l) => l.reps * l.weight));
  const groups = MOVES.map((m, i) => ({ m, i, sets: s.plan.map((p, slot) => ({ p, slot })).filter(({ p }) => p.move === i) })).filter((g) => g.sets.length);
  const words = (
    <>
      <B row wrap ai="baseline" g={8}><T s={short ? 50 : 64} f="num" c={page.mark} id="number">{thousands(volume(s.logged))}</T><T s={18} f="strong" c={page.soft}>lb lifted</T></B>
      <MoveLines s={s} tone={page} g={short ? 6 : 10} size={short ? 18 : 19} />
      <T s={17} c={page.soft}>{`${against(s)}. Next: ${SESSION.next}, ${SESSION.nextDay}`}</T>
    </>
  );
  return (
    <>
      {big ? <ScrollView style={full} contentContainerStyle={boxStyle({ px: 22, g: 14 })} showsVerticalScrollIndicator={false}>{words}</ScrollView> : <B f={1} row g={6} px={14} mt={8} id="whole">
        {groups.map(({ m, i, sets }) => (
          <Enter key={m.id} calm={x.calm} from={24} wait={i * 70} style={[{ flexGrow: sets.length * (m.reps * 4 + 20 + m.rest), flexBasis: 0 }, boxStyle({ r: 30, bg: t.ready.bg, p: 12, g: 10 })]}>
            <B f={1} row g={7} ai="flex-end">
              {sets.map(({ slot }) => { const l = s.logged[slot], share = 26 + 74 * ((l?.reps ?? 0) * (l?.weight ?? 0)) / most; return <B key={slot} f={1} h={`${share}%`} r={20} bg={l ? t.work.bg : t.today.panel} jc="flex-end" ai="center" pb={10}><T s={22} f="num" c={t.work.ink}>{l ? String(l.reps) : ''}</T></B>; })}
            </B>
          </Enter>
        ))}
      </B>}
      <B px={22} pt={short ? 10 : 18} g={short ? 8 : 14}>
        {big ? null : words}
        <Undo x={x} tone={page} />
        <Main label={nextLabel(s)} onPress={goOn(x)} />
      </B>
    </>
  );
}
const full = { flex: 1 } as const, link = boxStyle({ min: 48, px: 6, jc: 'center' }), snap = { scrollSnapType: 'x mandatory' } as unknown as ViewStyle, center = { scrollSnapAlign: 'center' } as unknown as ViewStyle;
