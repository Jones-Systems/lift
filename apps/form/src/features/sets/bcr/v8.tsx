// 8. Clinical: pulse beside your words. Pulse is information with its source and age written next to it. It never sets the
// advice: that comes from the talk answer. Missing readings stay missing, and one that can't be right is shown and left out.
// Learned from lab reports, which print the source, the time and a flag beside every value.
import { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect } from 'react-native-svg';
import { clock, readPulse, samplePulse, TALK, TALKS, totals, WEEK, type Beat, type Talk } from './cardio';
import { Bar, Box, Btn, Elsewhere, I, Level, Rise, Stage, st, StopLine, T, Tabs, Tap, useEnv, useWalk, type TabId, type VersionProps } from './kit';
import { sp } from './tokens';

type Range = { low: number; high: number } | null;
type Pin = { at: number; talk: Talk };
const LOW = 60, HIGH = 160, SOURCE = 'Sample pulse from a chest strap';

/** The trace. A lost signal is an open gap, an impossible reading is a hollow dot, and your own range is a pale band. */
function Trace({ until, from, range, pins, high = 120 }: { until: number; from: number; range: Range; pins: readonly Pin[]; high?: number }) {
  const { look } = useEnv(), [wide, setWide] = useState(340), step = until - from > 900 ? 20 : 10;
  const beats = useMemo<Beat[]>(() => Array.from({ length: Math.floor((until - from) / step) + 1 }, (_, i) => ({ at: from + i * step, bpm: samplePulse(from + i * step) })), [until, from, step]), read = readPulse(beats);
  const x = (at: number) => ((at - from) / Math.max(1, until - from)) * (wide - 12) + 6, y = (bpm: number) => high - 6 - ((Math.min(HIGH, bpm) - LOW) / (HIGH - LOW)) * (high - 12);
  const runs: string[][] = [[]]; read.forEach((r, i) => { if (r.state === 'ok') runs[runs.length - 1].push(`${x(beats[i].at)},${y(r.bpm!)}`); else if (runs[runs.length - 1].length) runs.push([]); });
  return (
    <View onLayout={(e) => setWide(e.nativeEvent.layout.width)} accessible accessibilityLabel="Sample pulse over time. Gaps are times without a signal.">
      <Svg width={wide} height={high}>
        {range ? <Rect x={0} y={y(range.high)} width={wide} height={Math.max(4, y(range.low) - y(range.high))} rx={10} fill={look.quiet2} opacity={0.6} /> : null}
        {runs.filter((r) => r.length > 1).map((r, i) => <Polyline key={i} points={r.join(' ')} fill="none" stroke={look.accent} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />)}
        {read.map((r, i) => (r.state === 'odd' ? <Circle key={i} cx={x(beats[i].at)} cy={y(r.bpm!)} r={4} fill={look.paper} stroke={look.soft} strokeWidth={2} /> : null))}
        {pins.filter((p) => p.at >= from && p.at <= until).map((p) => <Line key={p.at} x1={x(p.at)} x2={x(p.at)} y1={4} y2={high - 4} stroke={look.ink} strokeWidth={2} strokeDasharray="2 5" strokeLinecap="round" />)}
      </Svg>
    </View>
  );
}

/** Two empty boxes. The app offers no numbers of its own, from age or from the strap. */
function RangeEditor({ range, onChange }: { range: Range; onChange: (r: Range) => void }) {
  const { look, scale } = useEnv(), [low, setLow] = useState(range ? String(range.low) : ''), [high, setHigh] = useState(range ? String(range.high) : ''), from = Number(low), to = Number(high), good = from >= 40 && to <= 220 && from < to, typed = low.length > 1 && high.length > 1;
  const box = (label: string, value: string, set: (v: string) => void) => (
    <Box flex={1} g={4}><T f="strong">{label}</T><TextInput accessibilityLabel={`${label}, beats a minute`} value={value} onChangeText={(v) => set(v.replace(/\D/g, '').slice(0, 3))} inputMode="numeric" placeholder="–" placeholderTextColor={look.soft}
      style={[st.input, { width: '100%', minHeight: sp.s56, borderRadius: sp.s16, borderWidth: sp.line, borderColor: look.line, backgroundColor: look.raised, paddingHorizontal: sp.s16, fontFamily: look.display, fontSize: 26 * Math.min(scale, 1.35), color: look.ink }]} /></Box>
  );
  return (
    <Rise style={{ gap: sp.s10 }}>
      <Box row g={10}>{box('From', low, setLow)}{box('To', high, setHigh)}</Box>
      {typed && !good ? <T live f="strong">The first number needs to be lower than the second, both between 40 and 220.</T> : null}
      <T c={look.soft}>Only you set this. Formulas from your age are rough guesses, and some medicines, such as beta blockers, hold the pulse down. If a doctor gave you numbers, use those. Talking still comes first.</T>
      <Box row g={8} wrap>{good && (range?.low !== from || range?.high !== to) ? <Btn small label={`Show ${from} to ${to} on screen`} onPress={() => onChange({ low: from, high: to })} /> : null}{range ? <Btn small kind="quiet" label="Take the range away" onPress={() => { onChange(null); setLow(''); setHigh(''); }} /> : null}</Box>
    </Rise>
  );
}

function TalkBar({ value, onPick, tall }: { value: Talk | null; onPick: (t: Talk) => void; tall?: boolean }) {
  const { look } = useEnv();
  return (
    <Box row g={6}>
      {TALKS.map((t) => <Tap key={t} role="radio" on={value === t} label={TALK[t].say} onPress={() => onPick(t)} style={{ flex: 1, minHeight: tall ? 132 : 92, borderRadius: look.radius, backgroundColor: value === t ? look.quiet2 : look.raised, paddingHorizontal: sp.s12, paddingVertical: sp.s10 }}>
        <Box flex={1} ju="space-between" g={6}><Level talk={t} size={tall ? 36 : 24} /><T s={16} f="strong" lh={1.2}>{t === 'sing' ? 'Could sing' : t === 'talk' ? 'Can talk' : 'A few words'}</T></Box>
      </Tap>)}
    </Box>
  );
}

function Moving({ from, watch, range, onHide, onDone }: { from: number; watch: boolean; range: Range; onHide: () => void; onDone: (at: number, pins: readonly Pin[]) => void }) {
  const { look, short } = useEnv(), [run, setRun] = useState(true), [at] = useWalk(from, run, 10), [pins, setPins] = useState<readonly Pin[]>([{ at: 300, talk: 'talk' }]), last = pins[pins.length - 1].talk;
  const now = Math.floor(at / 10) * 10, back = Array.from({ length: 14 }, (_, i) => ({ at: now - (13 - i) * 10, bpm: samplePulse(Math.max(0, now - (13 - i) * 10)) })), read = readPulse(back), here = read[read.length - 1], good = [...read].reverse().findIndex((r) => r.state === 'ok'), lastGood = good < 0 ? null : read[read.length - 1 - good].bpm;
  const note = here.state === 'lost' ? { title: 'No signal', text: lastGood ? `Last reading ${lastGood}, ${good * 10} seconds ago. Go by talking.` : 'Nothing for over two minutes. Go by talking.' } : here.state === 'odd' ? { title: 'Not right', text: `The strap says ${here.bpm}. A pulse doesn’t jump that far in ten seconds, so it’s left out.` } : null;
  return (
    <Stage bg={look.quiet} time="8:14" foot={(
      <Box g={8}>
        <T f="strong">How is talking right now?</T>
        <TalkBar value={last} tall={!watch && !short} onPick={(talk) => setPins([...pins, { at, talk }])} />
        <T s={16} live>{last === 'words' ? 'Harder than an easy day needs. Ease off until a sentence comes out.' : last === 'talk' ? 'Good. These minutes count.' : 'Easy. Pick it up a little if you want these minutes to count.'}</T>
        <Box row g={8}><Btn grow kind="quiet" bg={look.raised} label={run ? 'Pause' : 'Carry on'} onPress={() => setRun(!run)} /><Btn grow label="Finish" onPress={() => onDone(at, pins)} /></Box>
        <StopLine />
      </Box>
    )}>
      <Box flex={1} ju="center" g={short ? 6 : 12}>
        <Box row al="flex-end" ju="space-between"><T s={watch ? 34 : 96} f="display" num lh={1}>{clock(at)}</T>{watch ? <T c={look.soft}>Walk</T> : null}</Box>
        {watch ? (
          <>
            {note ? <Rise id={note.title}><T s={short ? 44 : 56} f="display" lh={1.1} live>{note.title}</T><T>{note.text}</T></Rise>
              : <Box row al="flex-end" g={8}><T s={short ? 84 : 112} f="display" num lh={1}>{here.bpm}</T><Box pb={14}><T f="strong">beats a minute</T></Box></Box>}
            <T s={16} c={look.soft}>{SOURCE}, {here.state === 'ok' ? `${Math.floor(at % 10) % 4 + 1} seconds old` : here.state === 'lost' ? 'waiting for it' : 'reading left out'}</T>
            {short ? null : <Trace from={Math.max(0, now - 420)} until={now} range={range} pins={pins} high={96} />}
            {note ? <Btn kind="text" label="Hide pulse for today" onPress={onHide} /> : null}
          </>
        ) : <T s={20}>No watch or strap, nothing missing. Your answer below is all this needs.</T>}
      </Box>
    </Stage>
  );
}

export default function V8({ start }: VersionProps) {
  const { look, short } = useEnv(), [tab, setTab] = useState<TabId>('today'), [screen, setScreen] = useState(['moving', 'lost', 'odd', 'nowatch'].includes(start) ? 'moving' : start === 'range' ? 'today' : start);
  const [watch, setWatch] = useState(start !== 'nowatch'), [range, setRange] = useState<Range>(start === 'today' || start === 'range' ? null : { low: 104, high: 124 }), [editing, setEditing] = useState(start === 'range'), [result, setResult] = useState<{ at: number; pins: readonly Pin[] }>({ at: 1500, pins: [{ at: 300, talk: 'talk' }, { at: 660, talk: 'words' }, { at: 960, talk: 'talk' }] }), [felt, setFelt] = useState<Talk>('talk');
  if (tab !== 'today') return <Elsewhere tab={tab} onGo={setTab} />;
  if (screen === 'moving') return <Moving from={start === 'lost' ? 790 : start === 'odd' ? 1082 : start === 'today' || start === 'range' ? 20 : 600} watch={watch} range={range} onHide={() => setWatch(false)} onDone={(at, pins) => { setResult({ at: Math.max(120, at), pins }); setFelt(pins[pins.length - 1].talk); setScreen('done'); }} />;
  const week = totals(WEEK), tabs = <Tabs at="today" onGo={(t) => { setTab(t); if (t === 'today') setScreen('today'); }} />;
  if (screen === 'done') {
    const minutes = Math.round(result.at / 60), beats = Array.from({ length: Math.floor(result.at / 10) }, (_, i) => ({ at: i * 10, bpm: samplePulse(i * 10) })), read = readPulse(beats), ok = read.filter((r) => r.state === 'ok').map((r) => r.bpm!), lost = read.filter((r) => r.state === 'lost').length * 10, odd = read.filter((r) => r.state === 'odd').length;
    return (
      <Stage time="8:41" id="done" foot={<Btn label="Keep this walk" onPress={() => setScreen('later')} />}>
        <Box g={short ? 12 : 18} pt={12}>
          <Box row al="flex-end" ju="space-between" wrap g={8}><Box><T s={52} f="display" num head>{minutes} min</T><T>{TALK[felt].counts ? `Adds ${minutes * TALK[felt].counts} to your week` : 'Easy, beside the 150'}</T></Box>{watch ? <Box al="flex-end"><T s={26} f="display" num>{Math.min(...ok)}–{Math.max(...ok)}</T><T s={16} c={look.soft}>sample pulse, chest strap</T></Box> : null}</Box>
          {watch ? <Trace from={0} until={result.at} range={range} pins={result.pins} high={short ? 120 : 170} /> : null}
          {watch ? <T s={16} c={look.soft}>{lost ? `The gap is ${clock(lost)} without a signal. ` : ''}{odd ? `${odd} readings couldn’t be right; they’re the hollow dots. ` : ''}Neither changes your minutes.</T> : null}
          <Box g={8}>
            <T s={20} f="strong">What you said on the way</T>
            {result.pins.map((p) => { const bpm = samplePulse(p.at); return <Box key={p.at} row al="center" g={12}><Level talk={p.talk} size={22} /><Box flex={1}><T lh={1.3}>{TALK[p.talk].say}</T></Box><T num c={look.soft}>{clock(p.at)}{watch && bpm && bpm < 180 ? `, pulse ${bpm}` : ''}</T></Box>; })}
          </Box>
          <Box g={8}><T s={20} f="strong">And as a whole?</T><TalkBar value={felt} onPick={setFelt} /></Box>
        </Box>
      </Stage>
    );
  }
  const later = screen === 'later';
  return (
    <Stage time={later ? '7:50' : '8:02'} id={screen} tabs={tabs} foot={<Btn icon="play" label="Start a walk" onPress={() => setScreen('moving')} />}>
      <T s={30} f="display" head style={st.titleTop}>{later ? 'Same hill, two Sundays' : 'Cardio'}</T>
      {later ? (
        <Box g={18} mt={16}>
          {([['6 December', 'words', '129 to 136', 'Only a few words, near the top'], ['20 December', 'talk', '127 to 134', 'Talked the whole way up']] as const).map(([when, talk, pulse, words]) => (
            <Box key={when} row g={16} al="center"><Level talk={talk} size={48} /><Box flex={1}><T c={look.soft}>{when}</T><T s={21} f="strong" lh={1.25}>{words}</T><T c={look.soft}>Pulse read {pulse}, sample data</T></Box></Box>
          ))}
          <T>The pulse hardly moved. What you could say did. That’s why your words come first here.</T>
          <Btn kind="quiet" label={range ? `My range on screen: ${range.low} to ${range.high}` : 'Set my own range'} onPress={() => { setEditing(true); setScreen('today'); }} />
        </Box>
      ) : (
        <Box g={short ? 16 : 24} mt={short ? 8 : 16}>
          <Box g={8}><Box row al="flex-end" g={8}><T s={56} f="display" num>{week.counted}</T><Box pb={8}><T>of about 150 min</T></Box><Box flex={1} al="flex-end" pb={8}><T num>Lifted {week.lifted} of 2</T></Box></Box><Bar share={week.counted / 150} h={10} /></Box>
          <Box g={10}>
            <Tap role="checkbox" on={watch} label="Show pulse while I move" onPress={() => setWatch(!watch)}>
              <Box row al="center" g={12}><Box flex={1}><T s={20} f="strong">Show pulse while I move</T><T c={look.soft}>{watch ? `${SOURCE}, 6 seconds old` : 'Off. Works the same without a watch.'}</T></Box>
                <View style={{ width: sp.s56, height: sp.s32, borderRadius: sp.s16, padding: sp.s4, backgroundColor: watch ? look.accent : look.quiet2, alignItems: watch ? 'flex-end' : 'flex-start' }}><View style={{ width: sp.s24, height: sp.s24, borderRadius: sp.s12, backgroundColor: look.raised }} /></View></Box>
            </Tap>
            {watch ? <Tap label="Your own range" onPress={() => setEditing(!editing)}><Box row al="center" g={12}><Box flex={1}><T s={20} f="strong">Your own range</T><T c={look.soft}>{range ? `${range.low} to ${range.high}, set by you` : 'Not set. You don’t need one.'}</T></Box><I name={editing ? 'chevron-up' : 'chevron-down'} c={look.soft} /></Box></Tap> : null}
            {watch && editing ? <RangeEditor range={range} onChange={setRange} /> : null}
          </Box>
          {editing ? null : <Box bg={look.quiet} r={look.radius} p={18} g={4}><T f="strong">Pulse is for information</T><T>Nothing here tells you to speed up or slow down because of it. While you walk, one tap says how talking feels, and that’s what counts.</T></Box>}
        </Box>
      )}
    </Stage>
  );
}
