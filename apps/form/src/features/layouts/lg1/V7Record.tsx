// 7. Running record. A conversation that piles up as zones of colour: every set you log stays above as a band, and the newest
// zone at the bottom asks the next thing. How dark a band is reports how much you had left. Added idea: that answer sets the
// weight of the next set.
import { useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, TextInput, type TextStyle } from 'react-native';
import { Icon } from '../../shared/icons';
import { MOVES, SESSION, minutes, moveAt, platesText, readSet, setAt, suggest, thousands, volume, type Log } from './model';
import { MoveLines, RestStep, Top, against, goOn, nextLabel, spokenClock, timer } from './parts';
import { effort, face, input, white } from './tokens';
import { B, Enter, Main, Person, Press, Soft, T, Wash, boxStyle, toneOf, type Session } from './ui';

const LEFT = ['none left', '1 left', '2 left', '3 or more left'];
const bandOf = (l: Log, day: boolean): string => effort[day ? 'pale' : 'steel'][l.left ?? 1];

export function Record({ x }: { x: Session }) {
  const { s, act, short, big } = x, tone = toneOf(x), m = moveAt(s), set = setAt(s), going = s.phase !== 'today' && s.phase !== 'done', last = s.logged[s.logged.length - 1], hint = suggest(s), scroller = useRef<ScrollView>(null);
  const [text, setText] = useState(''), [reply, setReply] = useState<string | null>(null), [seen, setSeen] = useState(false);
  useEffect(() => { setReply(null); setSeen(false); setText(''); }, [s.phase, s.at]);
  const send = () => {
    const read = readSet(text); if (!text.trim()) return; setText('');
    if (!read) { setReply('I can change reps and weight here. Try “5 at 150”.'); return; }
    if (read.reps !== undefined) act({ type: 'put', field: 'reps', value: read.reps }); if (read.weight !== undefined) act({ type: 'put', field: 'weight', value: read.weight });
    setReply(`Changed to ${read.reps ?? s.reps} × ${read.weight ?? s.weight}.`);
  };
  const ask = s.phase === 'today' ? `${SESSION.name} is ${minutes(s)} minutes. Ready to begin?` : s.phase === 'ready' ? `${m.name}, set ${set.n} of ${set.of}. Load ${platesText(s.weight)} each side. ${m.setup}.` : s.phase === 'work' ? `${s.reps} reps at ${s.weight} lb. ${m.cue}`
    : s.phase === 'rest' ? (last?.left === null ? 'How many more could you have done?' : hint !== null && hint !== s.weight && last ? `You had ${LEFT[last.left ?? 0]}. ${hint} lb for the next set?` : set.n === 1 ? `Next is ${m.name.toLowerCase()}: ${platesText(s.weight)} each side.` : `Set ${set.n} is ${s.reps} × ${s.weight}.`) : `${thousands(volume(s.logged))} lb lifted. ${against(s)}.`;
  const change = (field: 'reps' | 'weight', by: 1 | -1, label: string) => <Soft key={label} tone={tone} label={label} onPress={() => act({ type: 'step', field, by })} id={`${field}${by > 0 ? '-more' : '-less'}`} />;
  const answers = s.phase === 'rest' ? (last?.left === null ? ['0', '1', '2', '3 or more'].map((word, value) => <Soft key={word} tone={tone} label={word} onPress={() => act({ type: 'left', value })} id={`left-${value}`} />)
      : hint !== null && hint !== s.weight ? [<Soft key="use" tone={tone} label={`Use ${hint}`} onPress={() => act({ type: 'use', weight: hint })} id="use" />, <Soft key="stay" tone={tone} label={`Stay at ${s.weight}`} onPress={() => { setReply(`Staying at ${s.weight}.`); }} id="stay" />] : [change('weight', -1, '5 lb less'), change('weight', 1, '5 lb more')])
    : s.phase === 'ready' ? [change('weight', -1, '5 lb less'), change('weight', 1, '5 lb more')] : s.phase === 'work' ? [change('reps', -1, 'One less'), change('reps', 1, 'One more')] : [];
  return (
    <Wash to={tone.bg} calm={x.calm} style={full}>
      <B px={22} pt={x.top} pb={10}><Top x={x} tone={tone} line={going ? `${s.logged.length} of ${s.plan.length} sets logged` : undefined} /></B>
      <ScrollView ref={scroller} style={full} contentContainerStyle={grow} onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: !x.calm })} showsVerticalScrollIndicator={false}>
        {s.logged.map((l, i) => {
          const c = { bg: bandOf(l, x.daylight), ink: tone.ink }, first = l.set === 0, newest = i === s.logged.length - 1 && s.phase === 'rest';
          return (
            <Enter key={i} calm={x.calm} from={newest ? 26 : 0} style={boxStyle({ bg: c.bg, px: 22, py: newest ? 10 : 11 })}>
              {first ? <T s={16} c={c.ink}>{MOVES[l.move].name}</T> : null}
              <B row ai="center" jc="space-between" min={newest ? 48 : 30} g={8}>
                <T s={22} f="strong" c={c.ink}>{`${l.reps} × ${l.weight}`}</T>
                <B row ai="center" g={12}>{l.left !== null ? <T s={17} c={c.ink}>{LEFT[l.left]}</T> : null}{newest ? <Press onPress={() => act({ type: 'undo' })} id="undo" label={`Undo. ${s.undo ?? ''}`} style={boxStyle({ row: true, g: 6, min: 48, ai: 'center', px: 6 })}><Icon name="undo-2" size={18} color={c.ink} /><T s={17} f="strong" c={c.ink}>Undo</T></Press> : null}</B>
              </B>
            </Enter>
          );
        })}
        <B f={1} px={22} pt={16} pb={6} jc="flex-end" g={12}>
          {s.phase === 'rest' ? <B row wrap ai="center" jc="space-between" g={10}><T s={short ? 64 : 84} f="num" c={tone.mark} tight={-0.055} id="number" label={spokenClock(x.left)}>{timer(x)}</T><RestStep x={x} tone={tone} /></B> : null}
          {seen && (s.phase === 'ready' || s.phase === 'work') ? <Person x={x} tone={tone} style={boxStyle({ h: short ? 200 : 300 })} /> : null}
          {s.phase === 'today' || s.phase === 'done' ? <B mb={8}><MoveLines s={s} tone={tone} g={14} /></B> : null}
          <Enter key={ask} calm={x.calm} from={10}><T s={short ? 22 : 25} f="strong" c={tone.ink} live id="ask">{ask}</T></Enter>
          {s.phase === 'done' ? <T s={18} c={tone.soft}>{`Next: ${SESSION.next}, ${SESSION.nextDay}`}</T> : null}
          {reply ? <T s={18} c={tone.ink} live>{reply}</T> : null}
        </B>
      </ScrollView>
      <B px={22} pt={8} pb={x.foot} g={10}>
        {going ? (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={still} contentContainerStyle={boxStyle({ row: true, g: 8 })}>{answers}{s.phase === 'ready' || s.phase === 'work' ? <Soft tone={tone} label={seen ? 'Hide' : 'Show me'} onPress={() => setSeen(!seen)} id="show" /> : null}</ScrollView>
            <B row g={8} ai="center" r={28} bg={white} pl={18} pr={4} min={54}>
              <TextInput value={text} onChangeText={setText} onSubmitEditing={send} placeholder={s.phase === 'work' ? 'Or type it: 5 at 150' : 'Type a change: 5 at 150'} placeholderTextColor="#5A6E7E" accessibilityLabel="Type a set or a change" testID="say" returnKeyType="send" style={[field, Platform.OS === 'web' ? bare : null]} />
              <Press onPress={send} id="send" label="Send" style={boxStyle({ w: 46, h: 46, r: 23, ai: 'center', jc: 'center', bg: text ? '#DCE7EF' : white })}><Icon name="send" size={20} color={tone.ink} /></Press>
            </B>
          </>
        ) : s.phase === 'done' && s.back ? <Soft tone={tone} icon="undo-2" label={s.undo === 'Finished early' ? 'Keep going instead' : 'Undo the last set'} onPress={() => act({ type: 'undo' })} id="undo" /> : null}
        <Main label={nextLabel(s)} onPress={goOn(x)} h={big ? 70 : 60} />
      </B>
    </Wash>
  );
}
const full = { flex: 1 } as const, still = { flexGrow: 0 } as const, grow = { flexGrow: 1 } as const, bare = { outlineStyle: 'none' } as unknown as TextStyle, field = [full, input, { fontFamily: face.text }];
