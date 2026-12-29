// 2. The group's week runs down the screen and today is open. Everything the group does happens on its day.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { t } from '../../../variants/a/theme';
import { CHEERS, GROUP, PEOPLE, WEEK, type Day, type DayId, type PersonId } from './data';
import { useApi } from './state';
import { c, st, z } from './tokens';
import { AudiencePick, Btn, Chip, Enter, Icon, Link, NoGroup, PrivacyButton, Said, Screen, Txt, useRoomy, Write } from './ui';

function useWeek() {
  const { d, change, state } = useApi(), [open, setOpen] = useState<DayId | null>(state === 'joined' ? 'thu' : 'wed'), [picking, setPicking] = useState(false), [plan, setPlan] = useState<string | null>(null);
  const line = (day: Day) => d.away.includes(day.id) ? 'You’re away' : day.id === 'thu' && d.joined ? 'Together at 8:30, and you’re in' : day.id === 'sat' && plan ? `${plan}, your idea` : day.who && d.hidden.includes(day.who) ? 'A quiet day' : day.line;
  const tap = (id: DayId) => { if (picking) change('away', d.away.includes(id) ? 'You’re around again.' : 'The group will see you’re away. No reason given.', { away: d.away.includes(id) ? d.away.filter((x) => x !== id) : [...d.away, id] }); else setOpen(open === id ? null : id); };
  return { open, picking, setPicking, plan, setPlan, line, tap };
}
const LATER: readonly DayId[] = ['thu', 'fri', 'sat', 'sun'];
export default function Week() {
  const { d } = useApi(), week = useWeek(), roomy = useRoomy();
  if (!d.inGroup) return <Screen><NoGroup /></Screen>;
  return (
    <Screen>
      <View style={[st.gutter, st.between, st.pb8]}>
        <View style={st.shrink}><Txt role="sectionTitle" accessibilityRole="header">{GROUP.name}</Txt><Txt role="body" style={st.soft}>{week.picking ? 'Tap the days you’re away' : `${GROUP.moved} of ${GROUP.of} moved this week`}</Txt></View><PrivacyButton />
      </View>
      <ScrollView style={st.fill} contentContainerStyle={st.pb8} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {WEEK.map((day) => {
          const open = week.open === day.id && !week.picking, away = d.away.includes(day.id), can = !week.picking || LATER.includes(day.id);
          return (
            <View key={day.id} style={open ? s.open : null}>
              <Pressable testID={`lc3-day-${day.id}`} disabled={!can} accessibilityRole={week.picking ? 'checkbox' : 'button'} accessibilityState={week.picking ? { checked: away, disabled: !can } : { expanded: open }} accessibilityLabel={`${day.long}. ${week.line(day)}`} onPress={() => week.tap(day.id)} style={({ pressed }) => [s.day, pressed && st.pressed, !can && st.faded]}>
                <View style={roomy ? st.fill : [st.fill, s.across]}>
                  <Txt role="bodyStrong" style={[roomy ? null : s.when, open && st.green]}>{day.id === 'wed' ? 'Today' : day.short}</Txt>
                  <Txt role={open ? 'bodyStrong' : 'body'} style={[st.shrink, away && st.soft]}>{week.line(day)}</Txt>
                </View>
                {week.picking ? (away ? <Icon name="check" size={z.icon} color={c.green} /> : null) : <Icon name={open ? 'chevron-up' : 'chevron-down'} size={z.iconSmall} color={c.soft} />}
              </Pressable>
              {open ? <Enter style={s.inside}><DayInside day={day} plan={week.plan} setPlan={week.setPlan} /></Enter> : null}
            </View>
          );
        })}
        <View style={[st.gutter, st.g8]}><Said at="away" /><Link label={week.picking ? 'Done' : 'I’ll be away some days'} onPress={() => week.setPicking(!week.picking)} testID="lc3-away" /></View>
      </ScrollView>
    </Screen>
  );
}
/** What you can do on one day of the group's week. */
function DayInside({ day, plan, setPlan }: { day: Day; plan: string | null; setPlan: (p: string | null) => void }) {
  const { d, change } = useApi(), [writing, setWriting] = useState(false), tone = c.white;
  if (day.id === 'thu') return (
    <View style={st.g12}><Txt role="body">{day.detail}</Txt><Said at="join" tone={tone} />
      {d.joined ? <Btn kind="white" label="I can’t make it after all" style={{ backgroundColor: tone }} onPress={() => change('join', 'No problem. They’ll start without you.', { joined: false })} testID="lc3-unjoin" /> : <Btn label="I’ll join on Thursday" onPress={() => change('join', 'You’re in. We’ll ask again before it starts.', { joined: true })} testID="lc3-join" />}</View>
  );
  if (day.id === 'tue') return <View style={st.g12}><Txt role="body">{day.detail}</Txt><Txt role="bodyStrong">Who sees that you trained</Txt><AudiencePick value={d.showTraining} tone={tone} onPick={(a) => change('tue', 'Changed for every workout from now on.', { showTraining: a })} /><Said at="tue" tone={tone} /></View>;
  if (day.id === 'sat') return <View style={st.g12}><Txt role="body">{plan ? 'The others can say yes when it suits them.' : day.detail}</Txt><View style={st.wrap}>{['A walk at 9', '15 minutes together'].map((x) => <Chip key={x} label={x} tone={tone} on={plan === x} onPress={() => setPlan(plan === x ? null : x)} />)}</View></View>;
  if (day.id === 'sun') return <View style={st.g12}><Txt role="body">{day.detail}</Txt>{d.mine ? <><Txt role="body">{`You: “${d.mine}”`}</Txt><Said at="sun" tone={tone} /></> : <Write tone={tone} lines={['Laying my shoes out the night before.', 'Doing the short version.']} placeholder="Write your own" send="Share with the group" onSend={(text) => change('sun', 'Shared with Morning Crew.', { mine: text, mineFor: 'crew' })} />}</View>;
  if (day.who && d.hidden.includes(day.who)) return <Txt role="body">Nothing to answer here.</Txt>;
  const who: PersonId = day.who ?? 'joan', name = PEOPLE[who].name, said = d.cheer[who], at = `cheer-${who}`, send = (text: string) => { change(at, `Only ${name} sees this.`, { cheer: { ...d.cheer, [who]: text } }); setWriting(false); };
  return (
    <View style={st.g12}><Txt role="body">{day.detail}</Txt>
      {said ? <Txt role="bodyStrong">{`You wrote: “${said}”`}</Txt> : writing ? <Write tone={tone} lines={[]} placeholder={`A private note to ${name}`} send="Send" onSend={send} onCancel={() => setWriting(false)} />
        : <View style={st.wrap}>{(day.id === 'fri' ? ['See you Friday.', 'No hurry back.'] : CHEERS.slice(0, 2)).map((x, i) => <Chip key={x} role="button" label={x} tone={tone} onPress={() => send(x)} testID={`lc3-cheer-${i}`} />)}<Chip role="button" label="Own words" tone={tone} onPress={() => setWriting(true)} testID="lc3-own" /></View>}
      <Said at={at} tone={tone} />
    </View>
  );
}
const g = t.space;
const s = StyleSheet.create({
  day: { flexDirection: 'row', alignItems: 'center', gap: g.s8, minHeight: z.spineDay, paddingHorizontal: z.gutter }, across: { flexDirection: 'row', alignItems: 'center', gap: g.s8 }, when: { width: z.markBig },
  open: { backgroundColor: c.mist, paddingVertical: g.s8 }, inside: { paddingHorizontal: z.gutter, paddingBottom: g.s16 },
});
