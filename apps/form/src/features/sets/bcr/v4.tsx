// 4. Standard: say a line out loud. The talk test is the whole feature. Every few minutes the phone gives one line to say, and
// the bottom of the screen, where a thumb is, becomes three large answers. Learned from hearing tests: ask, answer, adjust.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { clock, mins, TALK, TALKS, type Talk } from './cardio';
import { Box, Btn, DayStrip, Elsewhere, I, Level, Rise, Stage, st, StopLine, T, Tabs, Tap, Undone, useBig, useEnv, useWalk, type TabId, type VersionProps } from './kit';
import { sp } from './tokens';

const LINES = ['I’m walking past the last house on the road and it’s colder than I thought.', 'When I get home I’m putting the kettle on before I take my shoes off.', 'There are more dogs than people out here this afternoon.'] as const;
const ANSWERS: Record<Talk, { big: string; small: string }> = {
  sing: { big: 'Easily', small: 'I could have sung it' }, talk: { big: 'Yes, with a breath', small: 'I could say it, not sing it' }, words: { big: 'Not in one go', small: 'Only a few words at a time' },
};
const EVERY = 4 * 60;
type Check = { at: number; talk: Talk };

/** The walk as a line of answers: each stretch stands as high as it felt. */
function Track({ checks, total, on, onPick }: { checks: readonly Check[]; total: number; on?: number | null; onPick?: (i: number) => void }) {
  const { look } = useEnv();
  return (
    <View style={[st.row, { alignItems: 'flex-end', gap: sp.s4, height: sp.track }]}>
      {checks.map((c, i) => {
        const long = (checks[i + 1]?.at ?? total) - c.at, bar = <View style={{ height: 32 + 32 * TALKS.indexOf(c.talk), borderRadius: sp.s12, backgroundColor: on === i ? look.accent : look.mid }} />;
        return onPick ? <Tap key={c.at} role="radio" on={on === i} label={`From minute ${Math.round(c.at / 60)}: ${TALK[c.talk].say}. Change it`} onPress={() => onPick(i)} style={{ flex: Math.max(60, long), minWidth: sp.s44, justifyContent: 'flex-end', height: '100%' }}>{bar}</Tap> : <View key={c.at} style={{ flex: Math.max(60, long) }}>{bar}</View>;
      })}
    </View>
  );
}

function Walk({ start, aim, onDone }: { start: string; aim: Talk; onDone: (checks: readonly Check[], total: number) => void }) {
  const { look, short } = useEnv(), big = useBig(), early = start === 'moving' ? 3 * 60 + 10 : start === 'check' || start === 'hard' ? 12 * 60 : 0;
  const [checks, setChecks] = useState<readonly Check[]>(start === 'today' ? [{ at: 0, talk: 'talk' }] : start === 'hard' ? [{ at: 0, talk: 'talk' }, { at: 480, talk: 'talk' }, { at: 720, talk: 'words' }] : [{ at: 0, talk: 'talk' }]);
  const [asking, setAsking] = useState(start === 'check'), [run, setRun] = useState(true), [reply, setReply] = useState<'eased' | 'meant' | null>(null), [line, setLine] = useState(0), [at] = useWalk(early, run && !asking), [next, setNext] = useState(start === 'moving' ? EVERY : early + EVERY);
  const now = checks[checks.length - 1].talk, above = TALKS.indexOf(now) > TALKS.indexOf(aim), over = above && !reply;
  useEffect(() => { if (at >= next && !asking) setAsking(true); }, [at, next, asking]);
  const answer = (talk: Talk) => { setChecks([...checks, { at, talk }]); setReply(null); setAsking(false); setLine((line + 1) % LINES.length); setNext(at + (TALKS.indexOf(talk) > TALKS.indexOf(aim) ? 90 : EVERY)); };
  if (asking) return (
    <Stage bg={look.quiet} time="3:32" scroll={big} foot={<StopLine />}>
      <Box flex={1} ju="center" g={10}><Box row g={8} al="center"><I name="message-circle" c={look.soft} size={20} /><T c={look.soft}>Say this out loud</T></Box><T s={short ? 27 : 32} f="display" head live>{LINES[line]}</T></Box>
      <Box g={8}>
        {TALKS.map((t) => (
          <Tap key={t} label={`${ANSWERS[t].big}. ${ANSWERS[t].small}`} onPress={() => answer(t)} style={{ minHeight: short ? 82 : 112, borderRadius: look.radius, backgroundColor: look.paper, paddingHorizontal: sp.s20, paddingVertical: sp.s8 }}>
            <Box row g={18} al="center"><Level talk={t} size={36} /><Box flex={1}><T s={short ? 23 : 27} f="display">{ANSWERS[t].big}</T><T s={17} c={look.soft} lh={1.3}>{ANSWERS[t].small}</T></Box></Box>
          </Tap>
        ))}
      </Box>
    </Stage>
  );
  return (
    <Stage bg={over ? look.quiet2 : look.quiet} time="3:32" foot={(
      <Box g={10}>
        {over ? <Box row g={10}><Btn grow label="I’ll ease off" onPress={() => { setReply('eased'); setNext(at + 120); }} /><Btn grow kind="quiet" bg={look.paper} label="I meant it" onPress={() => setReply('meant')} /></Box>
          : <Box row g={10}><Btn grow kind="quiet" bg={look.paper} icon={run ? 'pause' : 'play'} label={run ? 'Pause' : 'Carry on'} onPress={() => setRun(!run)} /><Btn grow kind="quiet" bg={look.paper} label="I’m home" onPress={() => onDone(checks, Math.max(at, 60))} /></Box>}
        <StopLine />
      </Box>
    )}>
      <Box flex={1} ju="center" g={short ? 14 : 22}>
        <T s={short ? 88 : 112} f="display" num lh={1}>{clock(at)}</T>
        <Rise id={`${now}${over}${reply}`} style={{ gap: sp.s10 }}>
          <Box row g={14} al="center"><Level talk={now} size={34} /><Box flex={1}><T s={24} f="strong" live>{over ? 'Harder than you meant' : above ? (reply === 'eased' ? 'Easing off' : 'Hard, on purpose') : now === aim ? 'Right where you meant it' : 'Easier than you meant'}</T></Box></Box>
          <T s={20}>{over ? 'Slow down until a whole sentence comes out. Nothing is lost by it.' : above ? (reply === 'eased' ? 'The next line comes in two minutes, to see if talking is back.' : 'These minutes count twice. Ease off whenever you like.') : now === aim ? 'Keep the pace where talking works and singing doesn’t.' : 'That’s fine. Lengthen your stride if you’d like more.'}</T>
        </Rise>
        <View style={st.row}><Btn kind="text" icon="message-circle" label="Check me now" onPress={() => setAsking(true)} /></View>
        <T s={16} c={look.soft}>Next line in about {Math.max(1, Math.ceil((next - at) / 60))} min. Your phone taps you once, without a sound. Sample walk, sped up.</T>
      </Box>
    </Stage>
  );
}

const SAMPLE: readonly Check[] = [{ at: 0, talk: 'talk' }, { at: 480, talk: 'talk' }, { at: 720, talk: 'words' }, { at: 840, talk: 'talk' }, { at: 1260, talk: 'sing' }];

export default function V4({ start }: VersionProps) {
  const { look, short } = useEnv(), [tab, setTab] = useState<TabId>('today'), [screen, setScreen] = useState(['moving', 'check', 'hard'].includes(start) ? 'walk' : start), [aim, setAim] = useState<Talk>('talk'), [entry, setEntry] = useState(start);
  const [result, setResult] = useState<{ checks: readonly Check[]; total: number }>({ checks: SAMPLE, total: 1500 }), [open, setOpen] = useState<number | null>(null), [before, setBefore] = useState<readonly Check[] | null>(null);
  if (tab !== 'today') return <Elsewhere tab={tab} onGo={setTab} />;
  if (screen === 'walk') return <Walk key={entry} start={entry} aim={aim} onDone={(checks, total) => { setResult({ checks, total }); setOpen(null); setBefore(null); setScreen('done'); }} />;
  if (screen === 'done') {
    const { checks, total } = result, spent = (t: Talk) => Math.round(checks.reduce((n, c, i) => n + (c.talk === t ? (checks[i + 1]?.at ?? total) - c.at : 0), 0) / 60), counted = spent('talk') + 2 * spent('words');
    return (
      <Stage time="3:58" id="done" foot={<Btn label="Keep this walk" onPress={() => setScreen('later')} />}>
        <Box flex={1} ju="center" g={18}>
          <T s={38} f="display" head>{mins(Math.round(total / 60))} out</T>
          <T s={19}>{spent('talk')} where you could talk{spent('words') ? `, ${spent('words')} where only a few words came` : ''}{spent('sing') ? `, ${spent('sing')} easy enough to sing` : ''}. That adds {counted} to your week.</T>
          <Track checks={checks} total={total} on={open} onPick={(i) => setOpen(open === i ? null : i)} />
          {open === null ? <T c={look.soft}>Each block is one answer, as high as it felt. Tap one to change it.</T> : (
            <Rise id={open} style={{ gap: sp.s8 }}><T f="strong">{open === 0 ? 'From the start' : `From minute ${Math.max(1, Math.round(checks[open].at / 60))}`}, it was really</T><Box row g={8} wrap>{TALKS.map((t) => <Btn key={t} small kind={checks[open].talk === t ? 'main' : 'quiet'} label={ANSWERS[t].big} onPress={() => { setBefore(checks); setResult({ total, checks: checks.map((c, i) => (i === open ? { ...c, talk: t } : c)) }); setOpen(null); }} />)}</Box></Rise>
          )}
          <Undone said={before ? 'Changed. The minutes above follow it.' : null} onUndo={() => { if (before) setResult({ total, checks: before }); setBefore(null); }} />
        </Box>
      </Stage>
    );
  }
  const later = screen === 'later';
  return (
    <Stage time={later ? '3:20' : '3:15'} id={screen} tabs={<Tabs at="today" onGo={(t) => { setTab(t); if (t === 'today') setScreen('today'); }} />} foot={<Btn label="Start walking" onPress={() => { setEntry('today'); setScreen('walk'); }} />}>
      <Box mt={8}><DayStrip today={later ? 3 : 2} mark={(d) => (d < 2 || (later && d === 2) ? 'done' : d === 4 ? 'plan' : 'none')} /></Box>
      <Box flex={1} ju="center" g={short ? 10 : 16} pt={12}>
        <T s={36} f="display" head>{later ? 'Last time, the hill took your breath.' : 'How should this walk feel?'}</T>
        <T s={18}>{later ? 'It was at about 12 minutes. Go into it slower, or choose a harder walk on purpose.' : 'You lifted heavy with your legs yesterday, so a pace where you can talk suits today.'}</T>
        <Box g={2} mt={4}>
          {TALKS.map((t) => {
            const on = aim === t;
            return (
              <Tap key={t} role="radio" on={on} label={TALK[t].short} onPress={() => setAim(t)} style={{ borderRadius: look.radius, paddingHorizontal: sp.s16, paddingVertical: on ? sp.s14 : sp.s8, backgroundColor: on ? look.quiet : undefined }}>
                <Box row g={16} al="center"><Level talk={t} size={on ? 36 : 24} /><Box flex={1}><T s={on ? 24 : 19} f={on ? 'display' : 'strong'}>{TALK[t].short}</T>{on ? <T s={16} c={look.soft} lh={1.3}>{TALK[t].how}</T> : null}</Box></Box>
              </Tap>
            );
          })}
        </Box>
        <T s={16} c={look.soft}>No watch needed. You’ll say a line out loud now and then.</T>
      </Box>
    </Stage>
  );
}
