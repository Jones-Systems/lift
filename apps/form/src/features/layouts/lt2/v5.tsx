// 5. Turn the pages. The workout reads sideways: what to set out first, then one large movement on every page.
// New here: a list of what to set out, to tick off before you begin.
import { useMemo, useState, type ReactNode } from 'react';
import { PanResponder, View } from 'react-native';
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
  const { s, act, look, short, H } = useLt2(), plan = planFor(s.minutes), on = isOn(s), count = on ? plan.length + 1 : 1, { page, go, pan } = usePages(count), m = plan[page - 1], words = say(s);
  return (
    <View style={{ flex: 1, backgroundColor: look.page }}>
      <View style={{ flex: 1 }}><Page foot={<StartButton />}>
        <Week style={{ marginHorizontal: -10 }} />
        {s.selected !== s.today ? <Ease on={s.selected} style={{ paddingTop: 24 }}><DayDetail day={s.selected} /><Quiet label="Back to today" onPress={() => act({ type: 'home' })} /></Ease> : <View {...pan.panHandlers} style={{ flex: 1, paddingTop: short ? 4 : 18 }}>
          <Ease on={page} from={24} sideways style={{ flex: 1 }}>
            {!m ? <><T r="hero" size={short ? 31 : 40}>{words.title}</T><T r="lede" soft>{words.line}</T><Changed place="day" />
              {on ? <><T r="head" style={{ marginTop: short ? 8 : 26, marginBottom: 4 }}>Set out first</T><SetOut plan={plan} /><T r="label" soft style={{ marginTop: short ? 6 : 22, marginBottom: 6 }}>Minutes today</T><Lengths /><Changed place="length" /></> : <DayBody style={{ marginTop: 18, flex: 1 }} />}</>
              : <><Fig key="page" move={m.id} style={{ height: short ? 170 : H * 0.34, marginHorizontal: -24 }} /><T r="title">{m.name}</T><T r="strong" soft>{`${m.sets === 1 ? '1 set' : `${m.sets} sets`} of ${m.reps}, ${weight(m.kg, m.each)}`}</T><T r="lede" style={{ marginTop: 6 }}>{`${cuesOf(m.id)[0]}.`}</T></>}
          </Ease>
          {on ? <Pager page={page} count={count} go={go}><T r="small" soft center>{m ? `${page} of ${plan.length}` : `Look through the ${plan.length} movements`}</T></Pager> : null}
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
