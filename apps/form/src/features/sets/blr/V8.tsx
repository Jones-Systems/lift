// 8. Clinical: the exercise's own page. Two lines over the months, and one keypad underneath where "10" means both sides and
// "10/8" means left and right. A set that looks the wrong way around is queried on the spot, the way a bank queries a payment.
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { behind, gap, last, looksSwapped, lunges, months, readSides, rows, sayGap, swap, swapDay, TODAY, lr, type Day, type Pair, type Side } from './model';
import { Btn, Chip, Enter, Go, Page, Press, Row, s, Sudden, T, useRoomy, useStage } from './kit';
import { Icon } from '../../shared/icons';
import { sp } from './tokens';

const LOW = 4, HIGH = 14, KEYS = ['1', '2', '3', '4', '5', 'back', '6', '7', '8', '9', '0', '/'] as const, SETS = 3;
const better = (a: Pair, b: Pair): Pair => ({ left: Math.max(a.left ?? 0, b.left ?? 0) || null, right: Math.max(a.right ?? 0, b.right ?? 0) || null });
const short2 = (p: Pair) => (p.left === p.right ? `${p.left}` : `${p.left}/${p.right}`);

/** The two sides over time. Left is the stronger line because it is the one people ask about. */
function Lines({ days, w, h, pick }: { days: readonly Day[]; w: number; h: number; pick?: number }) {
  const { look } = useStage(), x = (n: number) => 6 + (n * (w - 12)) / Math.max(1, days.length - 1), y = (v: number) => h - 8 - ((v - LOW) / (HIGH - LOW)) * (h - 16);
  const path = (side: Side) => days.map((d, n) => (d[side] === null ? '' : `${x(n)},${y(d[side] as number)}`)).join(' ').trim(), at = pick === undefined ? null : days[pick];
  return (
    <Svg width={w} height={h}>
      {at ? [6, 10, 14].map((v) => <Line key={v} x1={0} x2={w} y1={y(v)} y2={y(v)} stroke={look.quiet} strokeWidth={1} />) : null}
      {at ? <Line x1={x(pick as number)} x2={x(pick as number)} y1={4} y2={h - 4} stroke={look.faint} strokeWidth={2} /> : null}
      <Polyline points={path('right')} fill="none" stroke={look.edge} strokeWidth={at ? 2.5 : 2} strokeLinejoin="round" strokeLinecap="round" />
      <Polyline points={path('left')} fill="none" stroke={look.accent} strokeWidth={at ? 3.5 : 2.5} strokeLinejoin="round" strokeLinecap="round" />
      {at && at.right !== null ? <Circle cx={x(pick as number)} cy={y(at.right)} r={6} fill={look.edge} stroke={look.paper} strokeWidth={2} /> : null}
      {at && at.left !== null ? <Circle cx={x(pick as number)} cy={y(at.left)} r={6} fill={look.accent} stroke={look.paper} strokeWidth={2} /> : null}
    </Svg>
  );
}

export function V8({ state }: { state: string }) {
  const [page, setPage] = useState(['open', 'split', 'query', 'mixed', 'logged', 'rule', 'lower'].includes(state)), [log, setLog] = useState<readonly Day[]>(lunges), [sets, setSets] = useState<Pair[]>(state === 'lower' ? [lr(6, 12)] : state === 'logged' || state === 'done' ? [lr(10, 12), lr(10, 11), ...(state === 'done' ? [lr(9, 10)] : [])] : []);
  const [text, setText] = useState(state === 'split' ? '10/12' : state === 'query' ? '12/9' : ''), [picked, setPicked] = useState<string | null>(state === 'mixed' ? 'Nov24' : null), [least, setLeast] = useState(2), [rule, setRule] = useState(state === 'rule'), [nextWeek, setNextWeek] = useState(false);
  const { look, width, height, short } = useStage(), roomy = useRoomy();
  const days = useMemo<readonly Day[]>(() => (sets.length ? [...log, { id: 'today', date: 'Today', month: 'Dec', ...sets.reduce(better) }] : log), [log, sets]);
  const day = days.find((d) => d.id === picked) ?? last(days), i = days.findIndex((d) => d.id === day.id), now = behind(days, least), typed = readSides(text), half = typed !== null && (typed.left === null || typed.right === null), done = sets.length >= SETS;
  // A logged set three or more below last time is the moment to say what matters, before anything about the difference.
  const latest: Pair | undefined = sets[sets.length - 1], before = last(log), dropped = latest ? (['left', 'right'] as const).find((x) => latest[x] !== null && (before[x] ?? 0) - (latest[x] as number) >= 3) : undefined, low = !!dropped && !rule;
  const asks = !!typed && !half && (gap(typed) ?? 0) <= -2 && !!behind(log, 2);
  const key = (k: string) => setText(k === 'back' ? '' : k === '/' ? (text && !text.includes('/') ? `${text}/` : text) : (text.split('/').pop() ?? '').length < 2 ? text + k : text);
  const save = (pair: Pair) => { setSets([...sets, pair]); setText(''); setPicked(null); };
  const w = width - look.gutter * 2, end = last(days), odd = looksSwapped(days, day.id), step = (by: number) => setPicked(days[Math.max(0, Math.min(days.length - 1, i + by))].id);

  if (!page) return (
    <Page name={done ? 'Workout, lunges done' : 'Workout'} tab="workout" foot={done ? <Btn kind="quiet" label="See next Tuesday" onPress={() => { setLog([...log, { ...last(days), id: 'Dec29', date: 'Dec 29' }]); setSets([]); setNextWeek(true); }} testID="see-later" /> : <Btn label="Start with lunges" onPress={() => setPage(true)} testID="start" />}>
      <View style={s.gap24}>
        <View style={s.gap4}><T r="small" color={look.soft}>{nextWeek ? 'Tuesday, January 5' : TODAY}</T><T r="title" header>Legs and back</T><T r="strong">{done ? '22 minutes left' : '34 minutes'}</T></View>
        <View style={s.gap4}>
          {([['Reverse lunge', days, done ? sets.map(short2).join('   ') : `Last time ${short2(last(log))}`], ['One-arm row', rows, `Last time ${short2(last(rows))}`]] as const).map(([name, list, line], n) => (
            <Press key={name} label={`${name}. ${line}`} onPress={() => { if (n === 0) setPage(true); }} testID={`open-${n}`} style={st.move}>
              <View style={s.fill}><T r="head">{name}</T><T testID={`line-${n}`}>{line}</T></View><Lines days={list} w={96} h={48} />
            </Press>
          ))}
          <View style={st.plain}><T r="head">Calf raise</T><T color={look.soft}>Both legs together</T></View>
        </View>
        <T color={look.soft}>10/12 means 10 on the left and 12 on the right. One number means both.</T>
      </View>
    </Page>
  );

  const endRoom = 82, cw = w - endRoom, h = (short ? Math.max(112, height - 490) : Math.max(150, Math.min(300, height - 598))) - (low ? 48 : 0), endY = (side: Side) => h - 8 - (((end[side] ?? LOW) - LOW) / (HIGH - LOW)) * (h - 16) - 11 + (end.left === end.right ? (side === 'left' ? 10 : -10) : 0);
  return (
    <Page name={sets.length ? `Reverse lunge, ${sets.length} logged` : 'Reverse lunge'} still={!roomy} plain onBack={() => setPage(false)} backLabel="Workout" foot={(
      <View style={s.gap8}>
        <Row style={s.between}>
          <View style={s.shrink}>
            <T r="head" live testID="entry">{asks ? 'Sides mixed up?' : typed ? (half ? `Left ${typed.left}, right …` : typed.left === typed.right ? `${typed.left} on both sides` : `Left ${typed.left}, right ${typed.right}`) : done ? 'All three sets logged' : `Set ${sets.length + 1}, 15 lb`}</T>
            <T r="small" color={look.soft}>{asks ? 'Your right usually does more.' : typed ? (half ? 'Now the right side' : text.includes('/') ? 'Left, then right' : 'Tap / if the right differs') : sets.length ? sets.map(short2).join('   ') : '10 is both sides, 10/8 is each'}</T>
          </View>
          {!text && sets.length ? <Go label="Undo" icon="undo-2" onPress={() => setSets(sets.slice(0, -1))} testID="undo" /> : <T r="number" size={30} color={text ? look.ink : look.faint} testID="typed">{text || '0'}</T>}
        </Row>
        <View style={st.keys}>{KEYS.map((k) => <Press key={k} label={k === 'back' ? 'Clear' : k === '/' ? 'Then the right side' : k} onPress={() => key(k)} testID={`key-${k === '/' ? 'slash' : k}`} style={[st.key, { width: (w - 30) / 6, minHeight: short ? 44 : 50, backgroundColor: k === '/' || k === 'back' ? look.quiet : look.wash }]}>{k === 'back' ? <T r="label" center most={1.1}>Clear</T> : <T r="head" center most={1.2}>{k}</T>}</Press>)}</View>
        {asks && typed ? <Row gap={10}><Btn kind="quiet" label="Swap sides" onPress={() => save(swap(typed))} testID="query-swap" style={s.fill} /><Btn kind="quiet" label="It’s right" onPress={() => save(typed)} testID="query-keep" style={s.fill} /></Row>
          : text ? <Btn label={`Log set ${sets.length + 1}`} disabled={!typed || half} onPress={() => typed && save(typed)} testID="log" /> : done ? <Btn label="Done with lunges" onPress={() => setPage(false)} testID="done" /> : <Btn kind="quiet" label={sets.length ? `Same again, ${short2(sets[sets.length - 1])}` : `Same as last time, ${short2(end)}`} onPress={() => setText(short2(sets[sets.length - 1] ?? end))} testID="same" />}
      </View>
    )}>
      <View style={{ paddingHorizontal: look.gutter, gap: short ? 4 : 12, flex: 1 }}>
        <View>
          <T r="title" header size={short ? 24 : 28}>Reverse lunge</T>
          {low && latest && dropped ? <><T r="strong" testID="low">{`${dropped === 'left' ? 'Left' : 'Right'} ${latest[dropped]}, below last time’s ${before[dropped]}`}</T><Sudden /></> : <><T testID="gap">{now ? <><T r="strong">{`${now.by} more on the ${now.side === 'left' ? 'right' : 'left'}`}</T>. It was 5 in early October.</> : `No steady difference of ${least} or more.`}</T>
          <Go label={rule ? 'Close' : 'What this means'} icon={rule ? 'chevron-up' : 'chevron-down'} onPress={() => setRule(!rule)} testID="rule" style={st.rule} /></>}
        </View>
        {rule ? <Enter style={s.gap8}><T>Everyone has a stronger side. Form mentions it from this many reps, three days in a row:</T><Row gap={8}>{[2, 3, 4].map((n) => <Chip key={n} role="radio" label={`${n}`} on={least === n} onPress={() => setLeast(n)} testID={`least-${n}`} />)}</Row><Sudden /></Enter> : null}
        {rule ? null : (
          <View>
            <View style={{ height: h, width: w }} accessible accessibilityRole="image" accessibilityLabel={`Best set each day. Left went from ${days[0].left} to ${end.left}, right from ${days[0].right} to ${end.right}.`}>
              <Lines days={days} w={cw} h={h} pick={i} />
              {(['right', 'left'] as const).map((side) => <View key={side} style={[st.end, { top: endY(side) }]}><T r="label" size={16} most={1.1} lines={1} color={side === 'left' ? look.accent : look.soft}>{`${side === 'left' ? 'Left' : 'Right'} ${end[side]}`}</T></View>)}
            </View>
            {/* Tap anywhere over a day to pick it. */}
            <View style={[st.touch, { width: cw, height: h }]}>{days.map((d) => <Press key={d.id} label={`${d.date}, left ${d.left}, right ${d.right}`} onPress={() => setPicked(d.id)} testID={`day-${d.id}`} style={st.column}>{null}</Press>)}</View>
            <View style={[st.months, { width: cw }]}>{months.map((m) => { const n = days.findIndex((d) => d.month === m); return <View key={m} style={[st.month, { left: (n * (cw - 12)) / Math.max(1, days.length - 1) }]}><T r="label" most={1.1} color={look.soft}>{m}</T></View>; })}</View>
          </View>
        )}
        <Row gap={2} style={roomy ? s.wrap : null}>
          <Press label="Earlier day" disabled={i === 0} onPress={() => step(-1)} testID="earlier" style={st.arrow}><Icon name="chevron-left" size={24} color={look.accent} /></Press>
          <View style={s.fill}><T r="strong" testID="day">{`${day.date}: left ${day.left}, right ${day.right}`}</T><T r="small" color={look.soft}>{odd ? 'Other days lean right' : sayGap(day)}</T></View>
          {odd ? <Go label="Swap" onPress={() => setLog(swapDay(log, day.id))} testID="swap" /> : day.id === 'Nov24' && log !== lunges ? <Go label="Undo" onPress={() => setLog(lunges)} testID="undo-swap" /> : null}
          <Press label="Later day" disabled={i === days.length - 1} onPress={() => step(1)} testID="later" style={st.arrow}><Icon name="chevron-right" size={24} color={look.accent} /></Press>
        </Row>
      </View>
    </Page>
  );
}

const st = StyleSheet.create({
  keys: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[6] }, key: { borderRadius: sp[14], alignItems: 'center', minWidth: 0 }, rule: { minHeight: sp[44] }, end: { position: 'absolute', right: 0, width: sp[74] },
  touch: { position: 'absolute', top: 0, left: 0, flexDirection: 'row' }, column: { flex: 1, minWidth: 0, alignSelf: 'stretch' }, months: { height: sp[20] }, month: { position: 'absolute', top: 0 }, arrow: { alignItems: 'center' },
  move: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: sp[16], minHeight: sp[72] }, plain: { minHeight: sp[64], justifyContent: 'center' },
});
