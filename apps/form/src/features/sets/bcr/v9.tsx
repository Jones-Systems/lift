// 9. Clinical: lamp-post intervals. The street is the timer: hard to one post, easy past the next two. The whole screen is one
// button, so it can be pressed without looking. Learned from step sequencers in music apps, where a pattern is set and repeats.
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { clock, countStretches, missedTap, type Stretch } from './cardio';
import { Box, Btn, Elsewhere, I, Rise, Stage, st, StopLine, T, Tabs, Tap, Toggle, Undone, useBig, useEnv, useWalk, type TabId, type VersionProps } from './kit';
import { sp } from './tokens';

type Unit = 'post' | 'clock' | 'hill' | 'length';
const UNITS: Record<Unit, { tab: string; tap: string; one: string; many: string; each: number }> = {
  post: { tab: 'Lamp posts', tap: 'Tap when you pass it', one: 'lamp post', many: 'lamp posts', each: 0.5 },
  clock: { tab: 'Clock', tap: 'Tap at each minute buzz', one: 'minute', many: 'minutes', each: 1 },
  hill: { tab: 'Hill', tap: 'Tap at the top and the bottom', one: 'trip', many: 'trips', each: 2 },
  length: { tab: 'Pool', tap: 'Tap at the wall', one: 'length', many: 'lengths', each: 0.75 },
};
type Pattern = { unit: Unit; rounds: number; hard: number; easy: number };
const DONE: readonly Stretch[] = [54, 92, 55, 96, 57, 98, 58, 104, 63, 108, 66, 90].map((seconds, i) => ({ hard: i % 2 === 0, seconds }));

/** The pattern, or what really happened: tall is hard, low is easy, width is length. */
function Pattern({ bars, now, high = 120 }: { bars: readonly { hard: boolean; wide: number }[]; now?: number; high?: number }) {
  const { look } = useEnv();
  return (
    <View accessible={false} style={[st.row, { alignItems: 'flex-end', gap: sp.s4, height: high }]}>
      {bars.map((b, i) => <View key={i} style={{ flex: b.wide, height: b.hard ? high : high * 0.3, borderRadius: sp.s8, backgroundColor: b.hard ? look.accent : look.mid, opacity: now !== undefined && i > now ? sp.ghost : 1 }} />)}
    </View>
  );
}
function Stepper({ label, value, word, min, max, onChange }: { label: string; value: number; word: string; min: number; max: number; onChange: (n: number) => void }) {
  const { look } = useEnv(), turn = (n: number) => onChange(Math.max(min, Math.min(max, n)));
  return (
    <Box row al="center" g={12}>
      <Box flex={1}><T s={16} c={look.soft}>{label}</T><Box row al="flex-end" g={6}><T s={30} f="display" num>{value}</T><Box pb={3}><T f="strong">{word}</T></Box></Box></Box>
      <Tap label={`${label}: fewer`} disabled={value <= min} onPress={() => turn(value - 1)} style={[st.round, { width: sp.s48, height: sp.s48, backgroundColor: look.quiet }]}><I name="minus" /></Tap>
      <Tap label={`${label}: more`} disabled={value >= max} onPress={() => turn(value + 1)} style={[st.round, { width: sp.s48, height: sp.s48, backgroundColor: look.quiet }]}><I name="plus" /></Tap>
    </Box>
  );
}

function Live({ p, start, voice, onDone }: { p: Pattern; start: string; voice: boolean; onDone: (s: readonly Stretch[]) => void }) {
  const { look, short } = useEnv(), big = useBig(), u = UNITS[p.unit], seeded = start === 'easy' ? DONE.slice(0, 5) : start === 'missed' ? DONE.slice(0, 6) : start === 'hard' ? DONE.slice(0, 4) : [];
  const [stretches, setStretches] = useState<readonly Stretch[]>(seeded), [run, setRun] = useState(true), begun = seeded.reduce((n, s) => n + s.seconds, 0), [at] = useWalk(begun + (start === 'missed' ? 205 : seeded.length ? 12 : 0), run, 10), [since, setSince] = useState(begun), [passed, setPassed] = useState(0), [soft, setSoft] = useState(false), [ignore, setIgnore] = useState(false);
  const hard = stretches.length % 2 === 0, round = Math.min(p.rounds, Math.floor(stretches.length / 2) + 1), need = hard ? p.hard : p.easy, here = at - since, lost = !ignore && missedTap(stretches, here, hard);
  const close = (seconds: number[]) => {
    const add = seconds.map((s, i) => ({ hard: (stretches.length + i) % 2 === 0 && !soft, seconds: s })), all = [...stretches, ...add];
    if (all.length >= p.rounds * 2) { onDone(all); return; }
    setStretches(all); setSince(at); setPassed(0); setIgnore(false);
  };
  const tap = () => { if (!run) { setRun(true); return; } if (soft) return; if (passed + 1 < need) setPassed(passed + 1); else close([Math.max(5, here)]); };
  const left = need - passed, word = !run ? 'Paused' : hard && !soft ? 'Hard' : 'Easy';
  return (
    <Stage flush scroll={big} bg={hard && !soft ? look.quiet2 : look.quiet} time="5:12" foot={(
      <Box g={8}>
        {lost ? <Rise style={{ gap: sp.s8 }}><T f="strong">This one is taking longer than the others. Missed a tap?</T><Box row g={8}><Btn grow small label="I passed one" onPress={() => close([here * 0.3, here * 0.7])} /><Btn grow small kind="quiet" bg={look.paper} label="Still going" onPress={() => setIgnore(true)} /></Box></Rise>
          : <Box row g={8}><Btn grow kind="quiet" bg={look.paper} label={run ? 'Pause' : 'Carry on'} onPress={() => setRun(!run)} />{soft ? <Btn grow kind="quiet" bg={look.paper} label="Finish now" onPress={() => onDone([...stretches, { hard: false, seconds: Math.max(5, here) }])} /> : <Btn grow kind="quiet" bg={look.paper} label="Ease off" onPress={() => { if (hard) close([Math.max(5, here)]); setSoft(true); }} />}</Box>}
        <StopLine />
      </Box>
    )}>
      <Pressable testID="tap-anywhere" accessibilityRole="button" accessibilityLabel={`${word}. ${left} to go. ${u.tap}`} onPress={tap} style={{ flexGrow: 1, flexShrink: big ? 0 : 1, paddingHorizontal: look.gutter, justifyContent: 'center', gap: short ? sp.s8 : sp.s16 }}>
        <Box row ju="space-between"><T s={20} f="strong" num>Round {round} of {p.rounds}</T><T s={20} num>{clock(at)}</T></Box>
        <Rise id={`${stretches.length}${soft}${run}`}><T s={short ? 96 : 128} f="display" lh={1.12} live>{word}</T><T s={28} f="display">{soft ? 'the rest of the way' : p.unit === 'hill' ? (hard ? 'to the top' : 'back down, slowly') : left === 1 ? `to the next ${u.one}` : `for ${left} more ${u.many}`}</T></Rise>
        <T s={44} f="display" num>{clock(here)}</T>
        <Pattern high={56} now={stretches.length} bars={Array.from({ length: p.rounds * 2 }, (_, i) => ({ hard: i % 2 === 0 && !(soft && i >= stretches.length), wide: i % 2 === 0 ? p.hard : p.easy }))} />
        <T s={20} f="strong">{!run ? 'Tap anywhere to carry on.' : soft ? 'No more taps. Finish when you like.' : `${u.tap}. Anywhere up here works.`}</T>
        <T s={16} c={look.soft}>{voice && !soft ? 'Or say “next”. ' : ''}Sample session, sped up.</T>
      </Pressable>
    </Stage>
  );
}

export default function V9({ start }: VersionProps) {
  const { look, short } = useEnv(), [tab, setTab] = useState<TabId>('workout'), [screen, setScreen] = useState(['hard', 'easy', 'missed'].includes(start) ? 'live' : start), [p, setP] = useState<Pattern>({ unit: 'post', rounds: 6, hard: 2, easy: 3 }), [was, setWas] = useState<Pattern | null>(null), [kept, setKept] = useState(false), [real, setReal] = useState<readonly Stretch[]>(DONE), [talked, setTalked] = useState(false), [entry, setEntry] = useState(start), [voice, setVoice] = useState(false);
  if (tab !== 'workout') return <Elsewhere tab={tab} onGo={setTab} lead={{ title: 'Intervals outdoors', line: 'Six short rounds between lamp posts', to: 'workout' }} />;
  if (screen === 'live') return <Live p={p} start={entry} voice={voice} onDone={(s) => { setReal(s); setTalked(false); setScreen('done'); }} />;
  const u = UNITS[p.unit], sum = countStretches(real), counted = talked ? Math.round(sum.hard + sum.easy) : sum.worth;
  if (screen === 'done') return (
    <Stage time="5:38" id="done" foot={<Btn label="Keep it" onPress={() => setScreen('later')} />}>
      <Box g={short ? 14 : 22} pt={12} flex={1} ju="center">
        <Box><T s={34} f="display" head>{sum.rounds} hard {sum.rounds === 1 ? 'stretch' : 'stretches'} done</T><T>{clock(real.reduce((n, s) => n + s.seconds, 0))} in all, timed by your taps</T></Box>
        <Pattern bars={real.map((s) => ({ hard: s.hard, wide: s.seconds }))} high={short ? 90 : 130} />
        <Rise id={`${talked}`}><Box row g={24} wrap al="flex-end">
          <Box><T s={34} f="display" num>{clock(sum.hard * 60)}</T><T c={look.soft}>hard, counts {talked ? 'once' : 'twice'}</T></Box><Box><T s={34} f="display" num>{clock(sum.easy * 60)}</T><T c={look.soft}>easy, counts once</T></Box><Box><T s={34} f="display" num c={look.accent}>{counted < 1 ? 'Under 1' : counted} min</T><T c={look.soft}>toward your week</T></Box>
        </Box></Rise>
        <Box g={8}><T s={20} f="strong">In the hard parts, could you talk?</T><Box row g={8}><Btn grow small kind={talked ? 'quiet' : 'main'} label="A few words" onPress={() => setTalked(false)} /><Btn grow small kind={talked ? 'main' : 'quiet'} label="Yes, sentences" onPress={() => setTalked(true)} /></Box></Box>
        <T c={look.soft}>Wider bars took longer. {sum.rounds > 4 ? 'The last two were your slowest, which is normal.' : 'Fewer rounds is still a session.'}</T>
      </Box>
    </Stage>
  );
  const later = screen === 'later', rounds = Array.from({ length: p.rounds * 2 }, (_, i) => ({ hard: i % 2 === 0, wide: i % 2 === 0 ? p.hard : p.easy })), warn = !later && !kept && p.rounds > 4;
  return (
    <Stage time={later ? '5:05' : '5:10'} id={screen} tabs={<Tabs at="workout" onGo={(t) => { setTab(t); if (t === 'workout') setScreen('build'); }} />} foot={<Btn icon="play" label={later ? `Do the same, ${p.rounds} rounds` : `Start ${p.rounds} rounds`} onPress={() => { setEntry('build'); setScreen('live'); }} />}>
      <Box g={short ? 10 : 18} pt={12} flex={1}>
        <Box><T s={30} f="display" head>{later ? 'Again?' : 'Intervals outdoors'}</T><T c={look.soft}>{later ? `Last Wednesday: six rounds, ${clock(sum.hard * 60)} hard. Legs are fresh today.` : `About ${Math.round(p.rounds * (p.hard + p.easy) * u.each)} minutes. Hard means only a few words come out.`}</T></Box>
        <Pattern bars={rounds} high={short ? 76 : 130} />
        <Box row wrap g={6}>{(Object.keys(UNITS) as Unit[]).map((k) => <Tap key={k} role="radio" on={p.unit === k} label={UNITS[k].tab} onPress={() => setP({ ...p, unit: k, easy: k === 'hill' ? 1 : p.easy })} style={{ paddingHorizontal: sp.s14, borderRadius: look.pill, backgroundColor: p.unit === k ? look.quiet2 : look.quiet }}><T s={16} f="strong">{UNITS[k].tab}</T></Tap>)}</Box>
        <Undone said={was ? 'Now four rounds. Stay on flat ground.' : null} onUndo={() => { if (was) setP(was); setWas(null); }} />
        {warn ? (
          <Box bg={look.quiet} r={look.radius} p={16} g={10}><T><T f="strong">Heavy legs were yesterday.</T> Four rounds on the flat is plenty today, or keep six if they feel fine.</T><Box row g={8}><Btn grow small label="Make it four" onPress={() => { setWas(p); setP({ ...p, rounds: 4 }); }} /><Btn grow small kind="quiet" bg={look.paper} label="Keep six" onPress={() => setKept(true)} /></Box></Box>
        ) : null}
        <Stepper label="Rounds" value={p.rounds} word={p.rounds === 1 ? 'round' : 'rounds'} min={1} max={10} onChange={(rounds_) => { setWas(null); setP({ ...p, rounds: rounds_ }); }} />
        <Stepper label="Hard for" value={p.hard} word={p.hard === 1 ? u.one : u.many} min={1} max={4} onChange={(hard) => setP({ ...p, hard })} />
        <Stepper label="Easy for" value={p.easy} word={p.easy === 1 ? u.one : u.many} min={1} max={6} onChange={(easy) => setP({ ...p, easy })} />
        <Toggle on={voice} label="Listen for “next”" line={voice ? 'On during rounds. This sample hears nothing and stays silent.' : 'Off. A tap is all it needs.'} onPress={() => setVoice(!voice)} />
      </Box>
    </Stage>
  );
}
