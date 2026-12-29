// 9. The week as a design: white space and very large lettering. The hour is the picture; there are no panels and no shadows.
import { useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { CompanySheet, DayWord, joinedLine, joinWords, useJoin } from './company';
import { group, listNames, week } from './data';
import { CareSheet, LeftNote } from './shared';
import { Bar, Box, Button, Changed, Plain, Round, Screen, Tap, useFrame, useRoom, useStoreNow, W } from './ui';
import { useDays } from './V2';
import { face, space } from './tokens';

export function V9({ state }: { state: string }) {
  const { look, scale } = useFrame(), s = useStoreNow(), join = useJoin(), { tight } = useRoom(), d = useDays(state === 'saturday' ? 5 : 2), [sheet, setSheet] = useState(''), day = d.day, joined = s.together.includes(day.id), can = !day.past && !!day.mine && !s.left, hour = (tight ? 104 : 148) * Math.min(1.1, scale);
  return <><Screen step={`day-${day.id}`} tabs still pad={false} head={<Bar title={group.name} right={<Round id="group-care" name="ellipsis" label="Report something or leave the group" onPress={() => setSheet('care')} />} />}
    foot={<Box min={56} middle>{can ? joined ? <Button id="see-plan" quiet text={day.id === 'sat' ? 'See the plan' : 'See what we will do'} onPress={() => setSheet('company')} /> : <Button id="join" text={joinWords(day)} onPress={() => join(day)} /> : <Box center><Plain id="to-today" text={day.today ? 'Today' : 'Back to today'} onPress={() => d.go(2)} /></Box>}</Box>}>
    <Box px={12} pt={4}><Box row between>{week.map((w, i) => { const on = i === d.at; return <Tap key={w.id} id={`day-${w.id}`} role="tab" on={on} label={w.name} center middle f={1} onPress={() => d.go(i)}><Text allowFontScaling={false} style={{ fontFamily: on ? 'LC2SerifMedium' : 'LC2Serif', fontSize: on ? 25 : 19, lineHeight: space.s32, color: on ? look.accent : look.soft }}>{w.short}</Text></Tap>; })}</Box></Box>
    <ScrollView ref={d.scroller} testID="days" horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={32} onScroll={d.onScroll} style={{ flex: 1 }} onLayout={(e) => d.setHigh(e.nativeEvent.layout.height)}>{week.map((w) => { const on = s.together.includes(w.id); return <Box key={w.id} w={d.wide} h={d.high || undefined} px={24} pb={8} middle gap={tight ? 6 : 14}>
      <Text accessible={false} allowFontScaling={false} style={{ fontFamily: face.serif, fontSize: w.at ? hour : hour * 0.62, lineHeight: hour * 1.02, letterSpacing: -hour * 0.035, marginLeft: -hour * 0.03, color: on ? look.accent : w.at ? look.ink : look.soft, fontVariant: ['lining-nums'] }}>{w.at ?? 'Rest'}</Text>
      <W k="title" style={{ fontSize: (tight ? 27 : 33) * Math.min(1.4, scale), lineHeight: (tight ? 33 : 40) * Math.min(1.4, scale) }}>{on ? (w.id === 'sat' ? 'You are walking together.' : `You begin with ${listNames(w.who)}.`) : w.title}</W><W k="lead" soft>{s.together.includes(w.id) ? joinedLine(w) : w.line}</W><Changed where={`day-${w.id}`} />{tight ? null : <Box pt={14}><DayWord day={w} /></Box>}{w.id === day.id ? <LeftNote /> : null}</Box>; })}</ScrollView>
  </Screen>{sheet === 'care' ? <CareSheet onClose={() => setSheet('')} /> : sheet === 'company' ? <CompanySheet day={day} onClose={() => setSheet('')} /> : null}</>;
}
