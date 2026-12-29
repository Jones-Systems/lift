// 5. Turn the pages. The workout lies sideways as wide pages, with the next one always showing at the edge: what to set out
// first, then one movement on each.
// New here: a list of what to set out, to tick off before you begin.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, PanResponder, View } from 'react-native';
import { Icon } from '../../../variants/a/art';
import { cuesOf } from '../../../variants/d/moves';
import { isOn, planFor, say, setsIn, weight, type Move } from './model';
import { Changed, Cue, DayBody, DayDetail, Ease, Fig, IconTap, Lengths, Log, Page, Quiet, SnackLine, StartButton, T, Tabs, Tap, useCurrent, useLt2, Week, WorkoutBar } from './ui';

/** Swipe, or use the arrows. */
export function usePages(count: number) {
  const [page, setPage] = useState(0), go = (to: number) => setPage(Math.min(count - 1, Math.max(0, to))), at = Math.min(page, count - 1);
  const pan = useMemo(() => PanResponder.create({ onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6, onPanResponderRelease: (_, g) => { if (Math.abs(g.dx) > 40) setPage((p) => Math.min(count - 1, Math.max(0, p - Math.sign(g.dx)))); } }), [count]);
  return { page: at, go, pan };
}
export function Pager({ page, count, go, children }: { page: number; count: number; go: (n: number) => void; children: ReactNode }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: -12 }}><View style={{ opacity: page ? 1 : 0.25 }}><IconTap testID="lt2-prev" icon="chevron-left" label="Page before" onPress={() => go(page - 1)} /></View><View style={{ flex: 1 }}>{children}</View><View style={{ opacity: page < count - 1 ? 1 : 0.25 }}><IconTap testID="lt2-next" icon="chevron-right" label="Next page" onPress={() => go(page + 1)} /></View></View>;
}
export function SetOut({ plan }: { plan: readonly Move[] }) {
  const { look, short } = useLt2(), [ready, setReady] = useState<readonly string[]>([]);
  return <View>{plan.filter((m) => m.id !== 'bent-over-row' && m.id !== 'romanian-deadlift').map((m) => { const on = ready.includes(m.id); return (
    <Tap key={m.id} role="radio" on={on} testID={`lt2-out-${m.id}`} onPress={() => setReady(on ? ready.filter((x) => x !== m.id) : [...ready, m.id])} style={{ minHeight: short ? 44 : 50 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: on ? 0 : 1.5, borderColor: '#759087', backgroundColor: on ? look.green : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{on ? <Icon name="check" size={16} color="#fff" /> : null}</View><T style={{ flexShrink: 1 }} soft={on}>{m.needs}</T></View></Tap>); })}</View>;
}
export function Today() {
  const { s, act, look, short, big, W, calm } = useLt2(), plan = planFor(s.minutes), on = isOn(s), count = on ? plan.length + 1 : 1, { page, go, pan } = usePages(count), words = say(s), wide = W - 72, x = useRef(new Animated.Value(0)).current;
  useEffect(() => { const to = -page * (wide + 12); if (calm) x.setValue(to); else Animated.timing(x, { toValue: to, duration: 460, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }).start(); }, [page, wide, calm, x]);
  const sheet = { width: wide, borderRadius: 28, padding: short ? 16 : 22, backgroundColor: look.tint, overflow: 'hidden' as const };
  return (
    <View style={{ flex: 1, backgroundColor: look.page }}>
      <View style={{ flex: 1 }}><Page foot={<StartButton />}>
        <Week style={{ marginHorizontal: -10 }} />
        {s.selected !== s.today ? <Ease on={s.selected} style={{ paddingTop: 24 }}><DayDetail day={s.selected} /><Quiet label="Back to today" onPress={() => act({ type: 'home' })} /></Ease> : <View {...pan.panHandlers} style={{ flex: big ? undefined : 1, paddingTop: short ? 2 : 14 }}>
          <T r="title" size={short ? 26 : 31}>{words.title}</T><T soft>{words.line}</T><Changed place="day" />
          {!on ? <DayBody style={{ marginTop: 14, flex: 1 }} /> : <>
            <Animated.View style={{ flex: big ? undefined : 1, minHeight: short ? 240 : 300, flexDirection: 'row', gap: 12, marginTop: short ? 6 : 14, transform: [{ translateX: x }] }}>
              <View style={sheet}><T r="head">Set out first</T><View><SetOut plan={plan} /></View>{short ? null : <><T r="label" soft style={{ marginTop: 16, marginBottom: 8 }}>Minutes today</T><Lengths tone={look.raised} /></>}<Changed place="length" /></View>
              {plan.map((m, i) => { const now = page === i + 1; const inside = <>
                <T r="head" numberOfLines={now ? 2 : 1}>{m.name}</T><T soft>{`${m.sets === 1 ? '1 set' : `${m.sets} sets`} of ${m.reps}, ${weight(m.kg, m.each)}`}</T>
                <View style={{ flex: 1, minHeight: big ? 220 : 90, marginHorizontal: short ? -16 : -22 }}>{now ? <Fig move={m.id} ground={look.tint} style={{ flex: 1 }} /> : null}</View>
                {short ? null : <T r="lede" size={19}>{`${cuesOf(m.id)[0]}.`}</T>}</>;
                return now ? <View key={m.id} style={sheet}>{inside}</View> : <Tap key={m.id} testID={`lt2-page-${i + 1}`} label={`Turn to ${m.name}`} onPress={() => go(i + 1)} style={[sheet, { justifyContent: 'flex-start' }]}>{inside}</Tap>; })}
            </Animated.View>
            <Pager page={page} count={count} go={go}><T r="small" soft center>{page ? `Movement ${page} of ${plan.length}` : `Then ${plan.length} movements`}</T></Pager></>}
          <SnackLine />
        </View>}
      </Page></View>
      <Tabs />
    </View>
  );
}
export function Workout() {
  const { s, act, short, H } = useLt2(), { plan, m, all } = useCurrent();
  return (
    <Page foot={<Log />}>
      <WorkoutBar><T r="small" soft>{`${setsIn(plan) ? s.log.flat().length : 0} of ${all} sets recorded`}</T></WorkoutBar>
      <Pager page={s.move} count={plan.length} go={(i) => act({ type: 'move', index: i })}><T r="title" size={short ? 25 : 29} center>{m.name}</T></Pager>
      <Fig style={{ height: short ? 140 : H * 0.32, marginHorizontal: -24 }} />
      <Cue style={{ minHeight: 88 }} />
    </Page>
  );
}
