// 7. Refined: one sentence you change by tapping its words. Pick another movement or another month and the sentence says how
// the two sides were then and are now. The days behind it, and what you've told Form about yourself, sit underneath.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { about, behind, change, gap, last, lastIn, leader, LEAST_REPS, looksSwapped, lunges, monthName, rows, sudden, swapDay, tests, type Day, type Month } from './model';
import { Chip, Enter, Go, Page, Press, Row, s, Say, Sudden, T, Two, useLook, useStage } from './kit';
import { sp } from './tokens';

type What = 'lunges' | 'rows' | 'stand' | 'carry' | 'sit';
const names: Record<What, string> = { lunges: 'lunges', rows: 'rows', stand: 'one leg', carry: 'carries', sit: 'getting up' };
const whole: Record<What, string> = { lunges: 'Lunges', rows: 'One-arm rows', stand: 'Standing on one leg', carry: 'One-hand carries', sit: 'Getting up on one leg' };
const thens: Month[] = ['Sep', 'Oct', 'Nov'];

export function V7({ state }: { state: string }) {
  const [what, setWhat] = useState<What>(state === 'level' ? 'rows' : state === 'missing' ? 'stand' : 'lunges'), [then, setThen] = useState<Month>(state === 'missing' || state === 'mixed' ? 'Nov' : 'Oct'), [open, setOpen] = useState<'what' | 'then' | null>(state === 'words' ? 'what' : null);
  const [fixed, setFixed] = useState<readonly Day[]>(lunges), [days, setDays] = useState(state === 'days'), [facts, setFacts] = useState<readonly string[]>(about), [adding, setAdding] = useState(false), [gone, setGone] = useState<string | null>(null);
  const look = useLook(), { care } = useStage(), log: readonly Day[] = what === 'lunges' ? fixed : what === 'rows' ? rows : tests[what].done, least = what === 'lunges' || what === 'rows' ? LEAST_REPS : tests[what].least;
  const unit = what === 'lunges' || what === 'rows' ? 'reps' : tests[what].unit, now = last(log), was = lastIn(log, then), by = Math.abs(gap(now) ?? 0), level = by < least, how = was ? change(was, now, least) : 'unknown', odd = log.find((d) => looksSwapped(log, d.id));
  const Word = ({ id, children }: { id: 'what' | 'then'; children: string }) => <T r="title" size={38} color={look.accent} style={st.word} onPress={() => toggle(id)} label={`${children}, change it`} testID={`open-${id}`}>{children}</T>;
  const toggle = (id: 'what' | 'then') => setOpen(open === id ? null : id);
  const middle = !was ? ' there’s nothing to compare with ' : how === 'closer' ? ', your left is closer to your right than in ' : how === 'wider' ? ', your two sides are further apart than in ' : level ? ', your two sides are level, as they were in ' : ', your left is about where it was in ';

  return (
    <Page name={`${whole[what]}, since ${monthName[then]}`} tab="progress">
      <View style={st.page}>
        <Enter key={`${what}${then}${how}`}><T r="title" size={38} header live testID="sentence">On <Word id="what">{names[what]}</Word>{was ? middle : ','}{was ? <Word id="then">{monthName[then]}</Word> : <>{middle}in <Word id="then">{monthName[then]}</Word></>}.</T></Enter>
        {open ? null : <T color={look.soft} testID="hint">Tap an underlined word to change it.</T>}
        {open === 'what' ? <Enter style={s.gap4}>{(Object.keys(whole) as What[]).map((id) => <Press key={id} role="radio" on={id === what} onPress={() => { setWhat(id); setOpen(null); setDays(false); }} testID={`what-${id}`}><T r={id === what ? 'strong' : 'body'} color={id === what ? look.accent : look.ink}>{whole[id]}</T></Press>)}</Enter> : null}
        {open === 'then' ? <Enter><Row wrap gap={18}>{thens.map((m) => <Press key={m} role="radio" on={m === then} onPress={() => { setThen(m); setOpen(null); }} testID={`then-${m}`}><T r={m === then ? 'strong' : 'body'} color={m === then ? look.accent : look.ink}>{monthName[m]}</T></Press>)}</Row></Enter> : null}

        {open ? null : (
          <Row wrap style={st.pairs} gap={52}>
            {was ? <View style={s.gap4}><T r="strong">{was.date}</T><Two pair={was} past testID="was" /></View> : <View style={st.none}><T r="strong">{monthName[then]}</T><T testID="none">{`Nothing logged. The nearest is ${log.filter((d) => d.month !== 'Dec').slice(-1)[0]?.date ?? now.date}.`}</T></View>}
            <View style={s.gap4}><T r="strong">{now.date}</T><Two pair={now} testID="now" /></View>
          </Row>
        )}
        {open ? null : <T testID="say">{by === 0 ? 'Both sides did the same last time.' : level ? `Last time the ${leader(now)} did ${by === 1 ? 'one' : by} more. That comes and goes, so Form leaves it alone.` : `Last time the ${leader(now)} did ${by} more ${unit}. ${behind(log, least) ? 'The plan starts these on the left, and that’s all it does.' : 'The plan doesn’t change for a check like this.'}`}</T>}
        {odd && !open ? <Enter style={[st.odd, { backgroundColor: look.quiet, borderRadius: look.round }]}><T testID="odd">{`${odd.date} says left ${odd.left}, right ${odd.right}. The days around it lean the other way. Were the sides mixed up?`}</T><Go label="Swap them" icon="repeat" onPress={() => setFixed(swapDay(fixed, odd.id))} testID="swap" /></Enter> : null}
        {fixed !== lunges && what === 'lunges' && !open ? <Row style={s.between}><T style={s.shrink} live testID="swapped">November 24 now reads left 8, right 11.</T><Go label="Undo" icon="undo-2" onPress={() => setFixed(lunges)} testID="undo-swap" /></Row> : null}

        <Go label={days ? 'Hide the days' : 'The days behind this'} icon={days ? 'chevron-up' : 'chevron-down'} onPress={() => setDays(!days)} testID="days" />
        {days ? <Enter style={s.gap4}>{[...log].reverse().map((d) => <Row key={d.id} style={st.dayRow}><T r="strong" style={st.date}>{d.date}</T><T style={s.shrink}>{`Left ${d.left}, right ${d.right}`}</T></Row>)}</Enter> : null}

        <View style={s.gap4}>
          <T r="head">Good to know</T>
          {facts.map((f) => <Row key={f} style={s.between}><T style={s.shrink}>{f}</T><Press label={`Remove ${f}`} onPress={() => { setGone(f); setFacts(facts.filter((x) => x !== f)); }} testID={`remove-${f}`}><T color={look.soft}>Remove</T></Press></Row>)}
          {gone ? <Row style={s.between}><T color={look.soft} style={s.shrink} live>{`Removed “${gone}”.`}</T><Go label="Undo" icon="undo-2" onPress={() => { setFacts([...facts, gone]); setGone(null); }} testID="undo-fact" /></Row> : null}
          {adding ? <Enter style={s.gap12}><Row wrap gap={8}>{['I play tennis', 'A knee operation', 'I carry a child on one hip'].filter((x) => !facts.includes(x)).map((x) => <Chip key={x} label={x} onPress={() => { setFacts([...facts, x]); setAdding(false); }} testID={`add-${x}`} />)}</Row><Say placeholder="Or in your own words" onSend={(x) => { if (sudden(x)) { care(); return; } setFacts([...facts, x]); setAdding(false); }} testID="fact" /></Enter> : <Go label="Add something" icon="plus" onPress={() => setAdding(true)} testID="add" />}
          <T r="small" color={look.soft}>These only explain. They never change what the sentence says.</T>
        </View>
        <Sudden />
      </View>
    </Page>
  );
}

const st = StyleSheet.create({ page: { gap: sp[20], paddingTop: sp[12] }, word: { textDecorationLine: 'underline' }, pairs: { alignItems: 'flex-start', rowGap: sp[16] }, none: { gap: sp[4], flexShrink: 1, minWidth: sp[130], maxWidth: sp[150] }, odd: { padding: sp[18], paddingBottom: sp[6], gap: sp[4] }, dayRow: { minHeight: sp[36] }, date: { width: sp[84] } });
