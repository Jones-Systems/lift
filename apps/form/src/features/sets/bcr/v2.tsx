// 2. Standard: I have this long. The person gives the time they have; what fits is drawn on the same ruler. Learned from
// recipe apps that start from what is in the kitchen: begin with what someone has, not with a program.
import { useState } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import { clock, fits, mins, split, TALK, TALKS, type Fit, type Legs, type Place, type Talk } from './cardio';
import { Bar, Box, Btn, DayStrip, Elsewhere, I, Level, Rise, Stage, st, StopLine, T, Tabs, Tap, useEnv, useWalk, type TabId, type VersionProps } from './kit';
import { sp } from './tokens';

const LEAST = 10, MOST = 60, STEP = 5;
const snap = (n: number) => Math.max(LEAST, Math.min(MOST, Math.round(n / STEP) * STEP));

/** One ruler for the hour. Drag it, tap it, or use the two buttons. */
function Ruler({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const { look } = useEnv(), [wide, setWide] = useState(1);
  const move = (e: GestureResponderEvent) => onChange(snap((e.nativeEvent.locationX / wide) * MOST));
  return (
    <View accessibilityRole="adjustable" accessibilityLabel="Minutes you have" accessibilityValue={{ min: LEAST, max: MOST, now: value, text: mins(value) }} testID="ruler"
      onLayout={(e) => setWide(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderGrant={move} onResponderMove={move} onResponderTerminationRequest={() => false}
      onAccessibilityAction={(e) => onChange(snap(value + (e.nativeEvent.actionName === 'increment' ? STEP : -STEP)))} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      style={{ height: sp.s64, justifyContent: 'flex-end' }}>
      <View pointerEvents="none" style={[st.row, { alignItems: 'flex-end', justifyContent: 'space-between', height: sp.s56 }]}>
        {Array.from({ length: 31 }, (_, i) => i * 2).map((m) => {
          const ten = m % 10 === 0, on = m <= value;
          return <View key={m} style={{ width: ten ? sp.s4 : sp.s2 + sp.hair, height: m === value || (m === value - 1) ? sp.s56 : ten ? sp.s40 : sp.s24, borderRadius: sp.s2, backgroundColor: on ? look.accent : look.quiet2 }} />;
        })}
      </View>
    </View>
  );
}
/** The session on the ruler's own scale: easy, the main part, easy. */
function Shape({ fit, big }: { fit: Fit; big?: boolean }) {
  const { look } = useEnv(), total = fit.split.reduce((a, b) => a + b, 0), high = big ? sp.s40 : sp.s24, main = high * (fit.aim === 'words' ? 1 : 0.7);
  return (
    <View accessible={false} style={[st.row, { alignItems: 'flex-end', gap: sp.s2 + sp.hair, height: high, width: `${(total / MOST) * 100}%` }]}>
      {fit.split.map((m, i) => <View key={i} style={{ flex: m, height: i === 1 ? main : high * 0.35, borderRadius: sp.s6, backgroundColor: i === 1 ? look.accent : look.mid }} />)}
    </View>
  );
}
const inWords = (f: Fit) => `${f.split[0]} easy, ${f.split[1]} ${f.aim === 'words' ? 'up hard and down easy' : 'where you can talk'}, ${f.split[2]} easy`;

function Condition({ label, icon, onPress }: { label: string; icon: 'refresh-cw'; onPress: () => void }) {
  const { look } = useEnv();
  return <Tap label={`${label}. Tap to change`} onPress={onPress} style={{ backgroundColor: look.quiet, borderRadius: look.pill, paddingHorizontal: sp.s16, minHeight: sp.s48 }}><Box row g={8} al="center"><T f="strong">{label}</T><I name={icon} size={16} c={look.soft} /></Box></Tap>;
}

function Moving({ fit, total, onTotal, onDone }: { fit: Fit; total: number; onTotal: (n: number) => void; onDone: (seconds: number) => void }) {
  const { look, short } = useEnv(), [run, setRun] = useState(true), [at] = useWalk(6 * 60 + 20, run), left = Math.max(0, total * 60 - at), half = (total * 60) / 2 - at, back = fit.kind === 'walk' || fit.kind === 'errand';
  const part = at < fit.split[0] * 60 ? 0 : left <= fit.split[2] * 60 ? 2 : 1;
  return (
    <Stage bg={look.quiet} time="12:36" foot={(
      <Box g={10}>
        <Box row g={10}><Btn grow kind="quiet" bg={look.paper} icon={run ? 'pause' : 'play'} label={run ? 'Pause' : 'Carry on'} onPress={() => setRun(!run)} /><Btn grow label={left ? 'Finish' : 'Done'} onPress={() => onDone(at)} /></Box>
        <StopLine />
      </Box>
    )}>
      <Box flex={1} ju="center" g={short ? 10 : 18}>
        <T s={19} f="strong">{fit.title}</T>
        <Box><T s={short ? 108 : 136} f="display" num lh={0.95}>{Math.ceil(left / 60)}</T><T s={26} f="display">{Math.ceil(left / 60) === 1 ? 'minute left' : 'minutes left'}</T></Box>
        <Bar share={at / (total * 60)} h={14} bg={look.paper} />
        <T s={22} f="strong" live>{!run ? 'Paused' : left === 0 ? 'That was your time.' : part === 1 ? (fit.aim === 'words' ? 'Up hard, down easy' : 'Talking pace: words come, a song wouldn’t') : part === 0 ? 'Start gently' : 'Ease down to the end'}</T>
        <T s={18} c={look.soft}>{back && half > 0 ? `Turn round in ${Math.max(1, Math.round(half / 60))} min` : back ? 'You’re on the way back' : `${clock(at)} so far`}</T>
        <Box row g={8} wrap><Btn small kind="quiet" bg={look.paper} icon="minus" label="5 min less" disabled={total * 60 - at < 330} onPress={() => onTotal(total - 5)} /><Btn small kind="quiet" bg={look.paper} icon="plus" label="5 min more" onPress={() => onTotal(total + 5)} /></Box>
        <T s={16} c={look.soft}>Sample walk, sped up</T>
      </Box>
    </Stage>
  );
}

export default function V2({ start }: VersionProps) {
  const { look, short } = useEnv(), later = start === 'later', [tab, setTab] = useState<TabId>('today'), [screen, setScreen] = useState(start === 'inside' || later ? 'today' : start);
  const [minutes, setMinutes] = useState(20), [place, setPlace] = useState<Place>(start === 'inside' ? 'inside' : 'outside'), [legs, setLegs] = useState<Legs>(later ? 'fresh' : 'heavy'), [pick, setPick] = useState(0), [total, setTotal] = useState(20), [did, setDid] = useState(20), [felt, setFelt] = useState<Talk | null>(null);
  const list = fits(minutes, legs, place), best = list[Math.min(pick, list.length - 1)], other = list.find((f) => f !== best);
  if (tab !== 'today') return <Elsewhere tab={tab} onGo={setTab} />;
  if (screen === 'moving') return <Moving fit={{ ...best, split: split(total) }} total={total} onTotal={setTotal} onDone={(s) => { setDid(Math.max(1, Math.round(s / 60))); setFelt(null); setScreen('done'); }} />;
  if (screen === 'done') return (
    <Stage time="12:58" foot={<Btn label="Back to today" onPress={() => setScreen('saved')} />}>
      <Box flex={1} ju="center" g={18}>
        <T s={36} f="display" head>{did} minutes, in the time you had.</T>
        <T s={21} f="strong">How was talking, most of the way?</T>
        <Box row g={8}>
          {TALKS.map((t) => (
            <Tap key={t} role="radio" on={felt === t} label={TALK[t].say} onPress={() => setFelt(t)} style={{ flex: 1, justifyContent: 'flex-start', backgroundColor: felt === t ? look.quiet2 : look.quiet, borderRadius: look.radius, padding: sp.s14, minHeight: short ? 128 : 148 }}>
              <Box flex={1} ju="space-between" g={10}><Level talk={t} size={32} /><T s={17} f="strong" lh={1.25}>{t === 'sing' ? 'Could have sung' : t === 'talk' ? 'Talked, not sung' : 'A few words'}</T></Box>
            </Tap>
          ))}
        </Box>
        {felt ? <Rise id={felt}><T s={18}>{felt === 'words' ? 'Harder than you meant, the day after heavy legs. It counts double. Tomorrow, take the flat path or a day off.' : felt === 'talk' ? `All ${did} minutes count toward your week, and it sits well next to yesterday’s legs.` : 'An easy one. Good for you, and just right after heavy legs. It isn’t part of the 150.'} You can change this later.</T></Rise> : null}
      </Box>
    </Stage>
  );
  const saved = screen === 'saved';
  return (
    <Stage time={later ? '12:10' : '12:29'} id={screen} tabs={<Tabs at="today" onGo={(t) => { setTab(t); if (t === 'today') setScreen('today'); }} />} foot={saved ? undefined : <Btn label={`Start ${mins(minutes)}`} onPress={() => { setTotal(minutes); setScreen('moving'); }} />}>
      <Box mt={8}><DayStrip today={later ? 3 : 2} mark={(d) => (d < 2 || (d === 2 && (saved || later)) ? 'done' : d === 4 ? 'plan' : 'none')} /></Box>
      {saved ? (
        <Box flex={1} ju="center" g={14}>
          <T s={36} f="display" head>You’ve moved on three days this week.</T>
          <T s={19}>Today: {best.title.toLowerCase()}, {mins(did)}{felt ? `. ${TALK[felt].say}.` : '. You haven’t said how it felt.'}</T>
          <Box row g={8} wrap><Btn small kind="quiet" icon="pencil" label={felt ? 'Change how it felt' : 'Say how it felt'} onPress={() => setScreen('done')} /><Btn small kind="quiet" label="I have more time" onPress={() => setScreen('today')} /></Box>
          <T c={look.soft}>Strength: legs done, upper body on Friday. General guidance for adults is about 150 talking-pace minutes a week and two days of strength.</T>
        </Box>
      ) : (
        <Box flex={1} g={short ? 10 : 16} pt={short ? 8 : 20}>
          <T s={22} f="strong" head>{later ? 'Like yesterday, I have' : 'I have'}</T>
          <Box row al="flex-end" ju="space-between">
            <Box flex={1}><Box row al="flex-end" g={8}><T s={short ? 64 : 84} f="display" num lh={1}>{minutes}</T><Box pb={12}><T s={22} f="strong">minutes</T></Box></Box></Box>
            <Box row g={8}><Tap label="Five minutes less" onPress={() => setMinutes(snap(minutes - 5))} style={[st.round, { width: sp.s48, height: sp.s48, backgroundColor: look.quiet }]}><I name="minus" /></Tap><Tap label="Five minutes more" onPress={() => setMinutes(snap(minutes + 5))} style={[st.round, { width: sp.s48, height: sp.s48, backgroundColor: look.quiet }]}><I name="plus" /></Tap></Box>
          </Box>
          <Ruler value={minutes} onChange={setMinutes} />
          <Rise id={`${best.id}`} style={{ gap: sp.s8 }}>
            <Shape fit={best} big />
            <T s={26} f="display">{best.title}</T>
            <T>{best.why}. {inWords(best)}.</T>
          </Rise>
          <Box row g={8} wrap><Condition icon="refresh-cw" label={place === 'outside' ? 'Outside' : 'Icy, inside'} onPress={() => { setPlace(place === 'outside' ? 'inside' : 'outside'); setPick(0); }} /><Condition icon="refresh-cw" label={legs === 'heavy' ? 'Heavy legs' : 'Fresh legs'} onPress={() => { setLegs(legs === 'heavy' ? 'fresh' : 'heavy'); setPick(0); }} /></Box>
          {other ? <Tap label={`Instead: ${other.title}`} onPress={() => setPick(list.indexOf(other))} style={{ paddingVertical: sp.s4 }}><Box row g={10} al="center"><Box flex={1}><T c={look.soft}>Or <T f="strong" c={look.ink}>{other.title.charAt(0).toLowerCase() + other.title.slice(1)}</T></T></Box><I name="chevron-right" c={look.soft} /></Box></Tap> : null}
        </Box>
      )}
    </Stage>
  );
}
