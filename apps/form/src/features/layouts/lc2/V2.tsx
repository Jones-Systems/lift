// 2. The week, page by page. Each day of the group is one wide page. You move sideways, and the days stand at the thumb.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { CompanySheet, DayWord, joinedLine, joinWords, useJoin } from './company';
import { group, listNames, week } from './data';
import { CareSheet, LeftNote } from './shared';
import { Bar, Box, Button, Changed, Letter, Plain, Round, Screen, Tap, useFrame, useRoom, useStoreNow, W } from './ui';
import { space } from './tokens';

export function useDays(first: number) {
  const { calm } = useFrame(), { wide } = useRoom(), [at, setAt] = useState(first), [high, setHigh] = useState(0), scroller = useRef<ScrollView>(null), target = useRef<number | null>(null);
  useEffect(() => { const x = setTimeout(() => scroller.current?.scrollTo({ x: first * wide, animated: false }), 0); return () => clearTimeout(x); }, [first, wide]);
  const go = (i: number) => { target.current = i; setAt(i); scroller.current?.scrollTo({ x: i * wide, animated: !calm }); };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => { const i = Math.max(0, Math.min(6, Math.round(e.nativeEvent.contentOffset.x / wide))); if (target.current !== null) { if (i === target.current) target.current = null; return; } if (i !== at) setAt(i); };
  return { at, go, high, setHigh, wide, scroller, onScroll, day: week[at] };
}
export function V2({ state }: { state: string }) {
  const { look } = useFrame(), s = useStoreNow(), join = useJoin(), { tight, big } = useRoom(), d = useDays(state === 'saturday' ? 5 : 2), [sheet, setSheet] = useState(state === 'report' ? 'care' : ''), day = d.day, joined = s.together.includes(day.id), can = !day.past && !!day.mine && !s.left;
  return <><Screen step={`day-${day.id}`} tabs still pad={false} head={<Bar title={group.name} right={<Round id="group-care" name="ellipsis" label="Report something or leave the group" onPress={() => setSheet('care')} />} />}
    foot={<Box gap={14}>
      <Box min={56} middle>{can ? joined ? <Button id="see-plan" text={day.id === 'sat' ? 'See the plan' : 'See what we will do'} onPress={() => setSheet('company')} /> : <Button id="join" text={joinWords(day)} onPress={() => join(day)} /> : <Box center><Plain id="to-today" text={day.today ? 'Today' : 'Back to today'} onPress={() => d.go(2)} /></Box>}</Box>
      <Box row between>{week.map((w, i) => { const on = i === d.at, mine = s.together.includes(w.id); return <Tap key={w.id} id={`day-${w.id}`} role="tab" on={on} label={`${w.name}${mine ? ', you are joining' : ''}`} center middle min={60} w={46} r={23} bg={on ? look.accent : undefined} onPress={() => d.go(i)}><W k="small" lines={1} c={on ? look.onAccent : look.soft} style={{ fontSize: space.s14 }}>{w.short}</W><W k="smallStrong" c={on ? look.onAccent : look.ink}>{w.date}</W><Box w={5} h={5} r={3} bg={mine ? (on ? look.onAccent : look.accent) : undefined} /></Tap>; })}</Box></Box>}>
    <ScrollView ref={d.scroller} testID="days" horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={32} onScroll={d.onScroll} style={{ flex: 1 }} onLayout={(e) => d.setHigh(e.nativeEvent.layout.height)}>{week.map((w) => <Box key={w.id} w={d.wide} h={d.high || undefined} px={24} middle gap={tight ? 12 : 22}>
      <W k="lead" soft>{w.today ? 'Today, Wednesday' : w.name}</W><W k="display">{s.together.includes(w.id) && w.id !== 'sat' ? `You begin together at ${w.at}.` : w.title}</W><W k="lead">{s.together.includes(w.id) ? joinedLine(w) : w.line}</W>
      {w.who.length ? <Box row center gap={14} pt={tight ? 0 : 10}><Box row gap={6}>{w.who.map((p) => <Letter key={p} who={p} s={tight ? 44 : 54} />)}{s.together.includes(w.id) ? <Letter who="you" on s={tight ? 44 : 54} /> : null}</Box><W f={1} soft>{s.together.includes(w.id) ? listNames(w.who).replace(' and ', ', ') + ' and you' : listNames(w.who)}</W></Box> : null}
      <Changed where={`day-${w.id}`} />{big || tight ? null : <DayWord day={w} />}{w.id === day.id ? <LeftNote /> : null}</Box>)}</ScrollView>
  </Screen>{sheet === 'care' ? <CareSheet onClose={() => setSheet('')} /> : sheet === 'company' ? <CompanySheet day={day} onClose={() => setSheet('')} /> : null}</>;
}
