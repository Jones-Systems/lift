// 7. Running record. Every set you log stays on the screen as a block of colour, side by side with the other sets of that
// movement, and the zone below it asks the next thing. How deep a block is reports how much you had left. Added idea: that
// answer sets the weight of the next set.
import { useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, TextInput, type TextStyle } from 'react-native';
import { Icon } from '../../shared/icons';
import { MOVES, SESSION, minutes, moveAt, platesText, readSet, setAt, suggest, thousands, volume } from './model';
import { RestStep, Top, against, goOn, nextLabel, planned, spokenClock, timer } from './parts';
import { effort, face, input, inputLarge, white } from './tokens';
import { B, Enter, Main, Num, Person, Press, Soft, T, Wash, boxStyle, toneOf, type Session } from './ui';

const LEFT = ['none left', '1 left', '2 left', '3 or more left'], BRIEF = ['0 left', '1 left', '2 left', '3+ left'];

export function Record({ x }: { x: Session }) {
  const { s, act, short, big } = x, tone = toneOf(x), m = moveAt(s), set = setAt(s), going = s.phase !== 'today' && s.phase !== 'done', last = s.logged[s.logged.length - 1], scroller = useRef<ScrollView>(null);
  const [text, setText] = useState(''), [reply, setReply] = useState<string | null>(null), [settled, setSettled] = useState(false), hint = settled ? null : suggest(s), [asked, setAsked] = useState<boolean | null>(null);
  useEffect(() => { setReply(null); setSettled(false); setText(''); }, [s.phase, s.at]);
  const send = () => {
    const read = readSet(text); if (!text.trim()) return; setText('');
    if (!read) { setReply('I can change reps and weight here. Try “5 at 150”.'); return; }
    if (read.reps !== undefined) act({ type: 'put', field: 'reps', value: read.reps }); if (read.weight !== undefined) act({ type: 'put', field: 'weight', value: read.weight });
    // While resting the question itself says the next set once you have decided.
    const answered = s.phase === 'rest' && last?.left !== null; setSettled(answered); setReply(answered ? null : `Changed to ${read.reps ?? s.reps} × ${read.weight ?? s.weight}.`);
  };
  const ask = s.phase === 'today' ? `Ready to begin ${SESSION.name}?` : s.phase === 'ready' ? `${m.name}, set ${set.n} of ${set.of}. Load ${platesText(s.weight)} each side. ${m.setup}.` : s.phase === 'work' ? `${s.reps} reps at ${s.weight} lb. ${m.cue}`
    : s.phase === 'rest' ? (last?.left === null ? 'How many more could you have done?' : hint !== null && hint !== s.weight && last ? `You had ${LEFT[last.left ?? 0]}. ${hint} lb for the next set?` : set.n === 1 ? `Next is ${m.name.toLowerCase()}: ${platesText(s.weight)} each side.` : `Set ${set.n} is ${s.reps} × ${s.weight}.`) : `${against(s)}. Next is ${SESSION.next} on ${SESSION.nextDay}.`;
  const change = (field: 'reps' | 'weight', by: 1 | -1, label: string) => <Soft key={label} tone={tone} label={label} onPress={() => act({ type: 'step', field, by })} id={`${field}${by > 0 ? '-more' : '-less'}`} />;
  const answers = s.phase === 'rest' ? (last?.left === null ? ['0', '1', '2', '3 or more'].map((word, value) => <Soft key={word} tone={tone} label={word} onPress={() => act({ type: 'left', value })} id={`left-${value}`} />)
      : hint !== null && hint !== s.weight ? [<Soft key="use" tone={tone} label={`Use ${hint}`} onPress={() => act({ type: 'use', weight: hint })} id="use" />, <Soft key="stay" tone={tone} label={`Stay at ${s.weight}`} onPress={() => setSettled(true)} id="stay" />] : [change('weight', -1, '5 lb less'), change('weight', 1, '5 lb more')])
    : s.phase === 'ready' ? [change('weight', -1, '5 lb less'), change('weight', 1, '5 lb more')] : s.phase === 'work' ? [change('reps', -1, 'One less'), change('reps', 1, 'One more')]
      : s.phase === 'today' ? [s.cut ? null : <Soft key="rests" tone={tone} label="Shorter rests" onPress={() => act({ type: 'shorten', how: 'rests' })} id="shorter" />, s.plan.length > 5 ? <Soft key="set" tone={tone} label="One set less" onPress={() => act({ type: 'shorten', how: 'set' })} id="fewer" /> : null, s.back ? <Soft key="undo" tone={tone} icon="undo-2" label="Undo" onPress={() => act({ type: 'undo' })} id="undo" /> : null]
      : s.back ? [<Soft key="undo" tone={tone} icon="undo-2" label={s.undo === 'Finished early' ? 'Keep going instead' : 'Undo the last set'} onPress={() => act({ type: 'undo' })} id="undo" />] : [];
  const shown = MOVES.map((move, i) => ({ move, i, logs: s.logged.filter((l) => l.move === i) })).filter(({ logs }) => s.phase === 'today' || logs.length), numberSize = short ? 60 : s.phase === 'rest' ? 84 : 96;
  const seen = asked ?? (!short || shown.length < 2);
  return (
    <Wash to={tone.bg} calm={x.calm} style={full}>
      <B px={22} pt={x.top} pb={10}><Top x={x} tone={tone} /></B>
      <ScrollView ref={scroller} style={full} contentContainerStyle={grow} onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: !x.calm })} showsVerticalScrollIndicator={false}>
        <B px={22} pt={6} g={short ? 10 : 18}>
          {s.phase === 'today' ? <T s={17} c={tone.soft}>In blocks: what you did last time</T> : null}
          {shown.map(({ move, i, logs }) => (
            <B key={move.id} g={6}>
              <B row ai="center" jc="space-between" g={8} min={s.phase === 'rest' && last?.move === i ? 48 : undefined}>
                <T s={18} f="strong" c={tone.ink}>{move.name}</T>
                {s.phase === 'today' ? <T s={18} c={tone.soft}>{planned(s, i)}</T> : s.phase === 'rest' && last?.move === i ? <Press onPress={() => act({ type: 'undo' })} id="undo" label={`Undo. ${s.undo ?? ''}`} style={boxStyle({ row: true, g: 6, min: 48, ai: 'center', px: 14, r: 24, bg: tone.panel })}><Icon name="undo-2" size={18} color={tone.ink} /><T s={17} f="strong" c={tone.ink}>Undo</T></Press> : null}
              </B>
              <B row wrap g={6} ai="center">
                {s.phase === 'today' ? move.last.map(([reps, weight], n) => <Block key={n} bg={tone.panel} ink={tone.ink} calm={x.calm} text={`${reps} × ${weight}`} />)
                  : logs.map((l, n) => <Block key={n} bg={l.left === null ? tone.panel : effort[x.daylight ? 'pale' : 'steel'][l.left]} ink={tone.ink} calm={x.calm} rise={l === last && s.phase === 'rest'} text={`${l.reps} × ${l.weight}`} sub={l.left === null ? undefined : BRIEF[l.left]} />)}
              </B>
            </B>
          ))}
        </B>
        <B f={1} px={22} pt={14} pb={6} jc="flex-end" g={10}>
          {seen && !big && (s.phase === 'ready' || s.phase === 'work') ? <Person x={x} tone={tone} mode={s.phase === 'ready' ? 'show' : 'hold'} left={48} right={48} top={6} bottom={12} style={boxStyle({ f: 1, min: short ? 170 : 230, mt: -8, mx: -22 })} /> : null}
          {s.phase === 'rest' ? <B row wrap ai="center" jc="space-between" g={10}><T s={numberSize} f="num" c={tone.mark} tight={-0.055} id="number" label={spokenClock(x.left)}>{timer(x)}</T><RestStep x={x} tone={tone} /></B> : null}
          {!going ? <B row wrap ai="baseline" g={8}><Num value={s.phase === 'today' ? String(minutes(s)) : thousands(volume(s.logged))} calm={x.calm} s={numberSize} f="num" c={tone.mark} tight={-0.055} id="number" /><T s={20} f="strong" c={tone.soft}>{s.phase === 'today' ? 'minutes' : 'lb lifted'}</T></B> : null}
          <Enter key={ask} calm={x.calm} from={10}><T s={short ? 22 : 25} f="strong" c={tone.ink} live id="ask">{ask}</T></Enter>
          {reply ? <T s={18} c={tone.ink} live>{reply}</T> : null}
        </B>
      </ScrollView>
      <B px={22} pt={8} pb={x.foot} g={10}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={still} contentContainerStyle={boxStyle({ row: true, g: 8 })}>{answers}{s.phase === 'ready' || s.phase === 'work' ? <Soft tone={tone} label={seen ? 'Hide' : 'Show me'} onPress={() => setAsked(!seen)} id="show" /> : null}</ScrollView>
        {going ? (
          <B row g={8} ai="center" r={28} bg={white} pl={18} pr={4} min={54}>
            <TextInput value={text} onChangeText={setText} onSubmitEditing={send} placeholder={s.phase === 'work' ? 'Or type it: 5 at 150' : 'Type a change: 5 at 150'} placeholderTextColor="#5A6E7E" accessibilityLabel="Type a set or a change" testID="say" returnKeyType="send" style={[field, big ? inputLarge : null, Platform.OS === 'web' ? bare : null]} />
            <Press onPress={send} id="send" label="Send" style={boxStyle({ w: 46, h: 46, r: 23, ai: 'center', jc: 'center', bg: text ? '#DCE7EF' : white })}><Icon name="send" size={20} color={tone.ink} /></Press>
          </B>
        ) : null}
        <Main label={nextLabel(s)} onPress={goOn(x)} h={big ? 70 : 60} />
      </B>
    </Wash>
  );
}
/** One set: what was done, and how much was left. */
const Block = ({ text, sub, bg, ink, calm, rise }: { text: string; sub?: string; bg: string; ink: string; calm: boolean; rise?: boolean }) => (
  <Enter calm={calm} from={rise ? 26 : 0} style={boxStyle({ f: 1, min: sub ? 58 : 48, r: 20, bg, ai: 'center', jc: 'center', px: 8, py: 6 })}><T s={19} f="strong" c={ink} lines={1}>{text}</T>{sub ? <T s={16} c={ink} line={1.15} lines={1}>{sub}</T> : null}</Enter>
);
const full = { flex: 1 } as const, still = { flexGrow: 0 } as const, grow = { flexGrow: 1 } as const, bare = { outlineStyle: 'none' } as unknown as TextStyle, field = [full, input, { fontFamily: face.text }];
