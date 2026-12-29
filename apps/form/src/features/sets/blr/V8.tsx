// 8. Clinical: the exercise's own page. Two lines over the months, and one keypad underneath where "10" means both sides and
// "10/8" means left and right. A set that looks the wrong way round is queried on the spot, the way a bank queries a payment.
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { behind, gap, last, looksSwapped, lunges, readSides, sayGap, swap, swapDay, type Day, type Pair } from './model';
import { Btn, Chip, Enter, Go, Page, Press, Row, s, Sudden, T, useRoomy, useStage } from './kit';
import { Icon } from '../../shared/icons';

const LOW = 4, HIGH = 14, KEYS = ['1', '2', '3', '4', '5', 'back', '6', '7', '8', '9', '0', '/'] as const;
const better = (a: Pair, b: Pair): Pair => ({ left: Math.max(a.left ?? 0, b.left ?? 0) || null, right: Math.max(a.right ?? 0, b.right ?? 0) || null });

export function V8({ state }: { state: string }) {
  const [log, setLog] = useState<readonly Day[]>(lunges), [sets, setSets] = useState<Pair[]>(state === 'logged' ? [{ left: 10, right: 12 }, { left: 10, right: 11 }] : []), [text, setText] = useState(state === 'split' ? '10/12' : state === 'query' ? '12/9' : ''), [picked, setPicked] = useState<string | null>(state === 'mixed' ? 'Nov24' : null), [least, setLeast] = useState(2), [rule, setRule] = useState(state === 'rule'), [ok, setOk] = useState(false), [safe, setSafe] = useState(false);
  const { look, width, short } = useStage(), roomy = useRoomy();
  const days = useMemo<readonly Day[]>(() => (sets.length ? [...log, { id: 'today', date: 'Today', month: 'Dec', ...sets.reduce(better) }] : log), [log, sets]);
  const day = days.find((d) => d.id === picked) ?? last(days), i = days.findIndex((d) => d.id === day.id), now = behind(days, least), typed = readSides(text), half = typed !== null && (typed.left === null || typed.right === null);
  const asks = !!typed && !half && !ok && (gap(typed) ?? 0) <= -2 && !!behind(log, 2);
  const key = (k: string) => { setOk(false); setText(k === 'back' ? text.slice(0, -1) : k === '/' ? (text && !text.includes('/') ? `${text}/` : text) : (text.split('/').pop() ?? '').length < 2 ? text + k : text); };
  const save = (pair: Pair) => { setSets([...sets, pair]); setText(''); setOk(false); setPicked(null); };
  const w = width - look.gutter * 2, h = short ? 128 : 208, endRoom = 58, x = (n: number) => 6 + (n * (w - endRoom - 12)) / Math.max(1, days.length - 1), y = (v: number) => h - 8 - ((v - LOW) / (HIGH - LOW)) * (h - 16);
  const path = (side: 'left' | 'right') => days.map((d, n) => (d[side] === null ? '' : `${x(n)},${y(d[side] as number)}`)).join(' ').trim();
  const end = last(days), odd = looksSwapped(days, day.id), step = (by: number) => setPicked(days[Math.max(0, Math.min(days.length - 1, i + by))].id);

  return (
    <Page name={sets.length ? `Reverse lunge, ${sets.length} logged` : 'Reverse lunge'} still foot={(
      <View style={s.gap8}>
        <Row style={s.between}>
          <View style={s.shrink}>
            <T r="head" live testID="entry">{asks ? 'Right way round?' : typed ? (half ? `Left ${typed.left}, right …` : typed.left === typed.right ? `${typed.left} on both sides` : `Left ${typed.left}, right ${typed.right}`) : sets.length ? `Set ${sets.length + 1}` : 'Today, 15 lb'}</T>
            <T r="small" color={look.soft}>{asks ? `Left ${typed?.left}, right ${typed?.right}. Your right usually does more.` : typed ? (half ? 'Now the right side' : 'Press / to give the right its own number') : sets.length ? sets.map((p) => (p.left === p.right ? `${p.left}` : `${p.left}/${p.right}`)).join('   ') : '10 is both sides. 10/8 is left 10, right 8.'}</T>
          </View>
          {!text && sets.length ? <Go label="Undo" icon="undo-2" onPress={() => { setSets(sets.slice(0, -1)); }} testID="undo" /> : <T r="number" size={30} color={text ? look.ink : look.faint} testID="typed">{text || '0'}</T>}
        </Row>
        <View style={st.keys}>{KEYS.map((k) => <Press key={k} label={k === 'back' ? 'Delete' : k === '/' ? 'Then the right side' : k} onPress={() => key(k)} testID={`key-${k === '/' ? 'slash' : k}`} style={[st.key, { width: (w - 30) / 6, minHeight: short ? 44 : 50, backgroundColor: k === '/' ? look.quiet : look.wash }]}>{k === 'back' ? <Icon name="chevron-left" size={22} color={look.ink} /> : <T r="head" center most={1.2}>{k}</T>}</Press>)}</View>
        {asks && typed ? <Row gap={10}><Btn kind="quiet" label="Swap sides" onPress={() => save(swap(typed))} testID="query-swap" style={s.fill} /><Btn kind="quiet" label="It’s right" onPress={() => save(typed)} testID="query-keep" style={s.fill} /></Row>
          : text ? <Btn label={`Log set ${sets.length + 1}`} disabled={!typed || half} onPress={() => typed && save(typed)} testID="log" /> : <Btn kind="quiet" label={`Same as last time, ${end.left}/${end.right}`} onPress={() => setText(`${end.left}/${end.right}`)} testID="same" />}
      </View>
    )}>
      <View style={{ paddingHorizontal: look.gutter, gap: short ? 6 : 12, flex: 1 }}>
        <View>
          <Row style={s.between}><T r="title" header size={short ? 24 : 28}>Reverse lunge</T><Press label="Safety" onPress={() => { setSafe(!safe); setRule(false); }} testID="safe" style={st.info}><Icon name="info" size={22} color={look.accent} /></Press></Row>
          {safe ? <Sudden /> : <Press onPress={() => setRule(!rule)} testID="rule" style={st.rule}><T testID="gap">{now ? <><T r="strong">{`${now.by} more on the ${now.side === 'left' ? 'right' : 'left'}`}</T>. It was 5 in early October.</> : `Nothing steady from ${least} reps up, so nothing to mention.`} <T r="strong" color={look.accent}>{rule ? 'Close' : 'When to say'}</T></T></Press>}
        </View>
        {rule ? <Enter style={s.gap8}><T r="small">Mention a side once it’s behind by this many reps, three days running</T><Row gap={8}>{[2, 3, 4].map((n) => <Chip key={n} role="radio" label={`${n}`} on={least === n} onPress={() => setLeast(n)} testID={`least-${n}`} />)}</Row></Enter> : null}
        {rule && short ? null : (
          <View style={{ height: h, width: w }} accessible accessibilityRole="image" accessibilityLabel={`Best set each day. Left went from ${days[0].left} to ${end.left}, right from ${days[0].right} to ${end.right}.`}>
            <Svg width={w} height={h}>
              {[6, 10, 14].map((v) => <Line key={v} x1={0} x2={w - endRoom + 6} y1={y(v)} y2={y(v)} stroke={look.quiet} strokeWidth={1} />)}
              <Line x1={x(i)} x2={x(i)} y1={4} y2={h - 4} stroke={look.faint} strokeWidth={2} />
              <Polyline points={path('right')} fill="none" stroke={look.edge} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
              <Polyline points={path('left')} fill="none" stroke={look.accent} strokeWidth={3.5} strokeLinejoin="round" strokeLinecap="round" />
              <Circle cx={x(i)} cy={y(day.right ?? LOW)} r={6} fill={look.edge} stroke={look.paper} strokeWidth={2} /><Circle cx={x(i)} cy={y(day.left ?? LOW)} r={6} fill={look.accent} stroke={look.paper} strokeWidth={2} />
            </Svg>
            {(['right', 'left'] as const).map((side) => <View key={side} style={[st.end, { top: Math.max(-4, Math.min(h - 22, y(end[side] ?? LOW) - 12 + (end.left === end.right ? (side === 'left' ? 9 : -9) : 0))) }]}><T r="label" size={15} most={1.1} color={side === 'left' ? look.accent : look.soft}>{`${side === 'left' ? 'Left' : 'Right'} ${end[side]}`}</T></View>)}
            <View style={StyleSheet.absoluteFill} pointerEvents="box-none"><View style={[st.touch, { width: w - endRoom + 6 }]}>{days.map((d) => <Press key={d.id} label={`${d.date}, left ${d.left}, right ${d.right}`} onPress={() => setPicked(d.id)} testID={`day-${d.id}`} style={st.column}>{null}</Press>)}</View></View>
          </View>
        )}
        <Row gap={2} style={roomy ? s.wrap : null}>
          <Press label="Earlier day" disabled={i === 0} onPress={() => step(-1)} testID="earlier"><Icon name="chevron-left" size={22} color={look.accent} /></Press>
          <View style={s.fill}><T r="strong" testID="day">{`${day.date}: left ${day.left}, right ${day.right}`}</T><T r="small" color={look.soft}>{odd ? 'Leans the other way from its neighbors' : sayGap(day)}</T></View>
          {odd ? <Go label="Swap" icon="repeat" onPress={() => setLog(swapDay(log, day.id))} testID="swap" /> : day.id === 'Nov24' && log !== lunges ? <Go label="Undo" icon="undo-2" onPress={() => setLog(lunges)} testID="undo-swap" /> : null}
          <Press label="Later day" disabled={i === days.length - 1} onPress={() => step(1)} testID="later"><Icon name="chevron-right" size={22} color={look.accent} /></Press>
        </Row>
      </View>
    </Page>
  );
}

const st = StyleSheet.create({ keys: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 }, key: { borderRadius: 14, alignItems: 'center', minWidth: 0 }, rule: { alignSelf: 'flex-start' }, info: { alignItems: 'center' }, end: { position: 'absolute', right: 0, width: 54 }, touch: { flex: 1, flexDirection: 'row' }, column: { flex: 1, minWidth: 0 } });
