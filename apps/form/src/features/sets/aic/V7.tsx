// 7. Refined: see for yourself. "It stays on this phone" is a test anyone can run: switch the connection off, check a lift, and it
// still works. The same test shows what really does need to leave, so that question comes last and on its own. Borrowed from
// offline maps, which people trust because they have used them without a signal.
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';
import { Icon } from '../../shared/icons';
import { dateOf, mayLeave, USE } from './model';
import { App, Btn, Nav, Note, Pair, Screen, Show, s, T, Title, Undone, useAic, useEnv, useScreen, useSkin, Who } from './kit';
import { k, rad, sp } from './tokens';

type Step = 'clip' | 'off' | 'reading' | 'result' | 'needs' | 'end' | 'front';
const NEEDS = [['Checking a lift video', true], ['Workouts and logging', true], ['Your history and plan', true], ['Answers from the written guide', true], ['An answer written by AI', false]] as const;

export function V7({ start }: { start: string }) {
  const later = start === 'later', [state, act] = useAic(...(start === 'end' ? [{ type: 'answer' as const, kind: 'typed' as const, answer: 'no' as const }] : []), ...(later ? [{ type: 'days' as const, days: 30 }] : []));
  const [step, setStep] = useState<Step>(start === 'start' || later ? 'clip' : start as Step), [plane, setPlane] = useState(['reading', 'result'].includes(start)), [saved, setSaved] = useState<'phone' | 'account' | null>(null), { calm } = useEnv(), skin = useSkin();
  useScreen(step);
  useEffect(() => { if (step !== 'reading') return undefined; const h = setTimeout(() => setStep('result'), calm ? k.readCalm : k.readMs); return () => clearTimeout(h); }, [step, calm]);
  const tone = plane ? skin.quiet : skin.paper, answer = (a: 'yes' | 'no') => { act({ type: 'answer', kind: 'typed', answer: a }); setStep('end'); };

  if (step === 'clip' || step === 'front') {
    const front = step === 'front';
    return (
      <App home="progress">
        <Screen testID="v7-clip" head={<Nav title="Check a lift" />}
          footer={front ? <Btn label="Choose another video" onPress={() => setStep('clip')} testID="another" /> : <><Btn label={later ? 'Check this lift' : 'See for yourself'} onPress={() => (later ? setStep('reading') : setStep('off'))} testID="go" /><Btn kind="link" label={later ? 'Run the test again' : 'Skip the test and check my lift'} style={v.mid} onPress={() => setStep(later ? 'off' : 'reading')} testID="skip" /></>}>
          <Title>{front ? 'Filmed from the front' : later ? 'Ready for your next lift.' : 'Your video stays on this phone.'}</Title>
          <Clip progress={0} front={front} />
          <T style={s.m16}>{front ? 'Form follows the bar from the side, so it can’t read this one. The video hasn’t gone anywhere.' : later ? `You tested this with the connection off on ${dateOf(0)}.` : 'You don’t have to take our word for it. Switch the connection off and the check still works.'}</T>
          {front || later ? null : <Btn kind="link" label="Choose another video" onPress={() => setStep('front')} testID="front" />}
        </Screen>
      </App>
    );
  }
  if (step === 'off') {
    return (
      <App home="progress">
        <Screen testID="v7-off" tone={tone} tabs={false} head={<Nav back={{ label: 'Not now', onPress: () => { setPlane(false); setStep('clip'); } }} />} footer={<Btn label="Check my lift" disabled={!plane} onPress={() => setStep('reading')} testID="check" />}>
          <Title>{plane ? 'Nothing can leave now.' : 'Switch on Airplane Mode.'}</Title>
          <T r="lead" style={s.m12}>{plane ? 'This phone has no connection. If the check needed one, it would stop here.' : 'Swipe down from the top right corner of your phone. Form waits until the connection is gone.'}</T>
          <Pressable testID="plane" accessibilityRole="switch" accessibilityLabel="Airplane Mode" accessibilityState={{ checked: plane }} onPress={() => setPlane(!plane)} style={[v.plane, { backgroundColor: skin.panel, borderColor: skin.edge }]}>
            <Icon name={plane ? 'wifi-off' : 'wifi'} size={k.icon} color={skin.accent} /><View style={s.fill}><T r="strong">Airplane Mode</T><T c="soft">{plane ? 'On. No connection' : 'Off. Tap to try it in this preview'}</T></View>
            <View style={[v.track, { backgroundColor: plane ? skin.accent : skin.deep }, plane && v.trackOn]}><View style={[v.knob, { backgroundColor: skin.panel }]} /></View>
          </Pressable>
        </Screen>
      </App>
    );
  }
  if (step === 'reading' || step === 'result') {
    const done = step === 'result';
    return (
      <App home="progress">
        <Screen testID="v7-result" tone={tone} tabs={false} head={<Nav title={plane ? 'No connection' : 'Back squat'} right={plane ? <Icon name="wifi-off" size={k.icon} color={skin.ink} /> : null} />}
          footer={!done ? undefined : saved ? <Btn label="What does need to leave?" onPress={() => { setPlane(false); setStep('needs'); }} testID="next" /> : <Pair no={{ label: 'Keep them here', onPress: () => setSaved('phone'), testID: 'no' }} yes={{ label: 'Save the numbers', onPress: () => setSaved('account'), testID: 'yes' }} />}>
          <Title>{done ? plane ? 'Read with no connection.' : 'Here’s your lift.' : 'Reading your lift'}</Title>
          <Clip progress={1} moving={!done} />
          {done ? <Show style={v.result}>
            <T r="lead">Five reps. Four reached your depth, and rep 3 stopped a little high.</T>
            {saved ? <Undone text={saved === 'phone' ? 'The numbers stay on this phone.' : plane ? 'Saved here. Form will ask again once you’re connected.' : 'The numbers are saved to your Form account.'} onUndo={() => setSaved(null)} /> : <T>Save the numbers to your Form account, so Progress can show them? The video itself has no way out.</T>}
          </Show> : <T style={s.m16}>It’s being read on this phone.</T>}
        </Screen>
      </App>
    );
  }
  if (step === 'needs') {
    return (
      <App home="progress">
        <Screen testID="v7-needs" head={<Nav back={{ label: 'Your lift', onPress: () => setStep('result') }} />} footer={<Pair no={{ label: 'No, keep them here', onPress: () => answer('no'), testID: 'no' }} yes={{ label: 'Yes, typed questions', onPress: () => answer('yes'), testID: 'yes' }} />}>
          <Title>An AI answer is different.</Title>
          <T c="soft" style={s.m8}>What works with no connection:</T>
          <View style={v.needs}>{NEEDS.map(([name, here]) => <View key={name} style={v.need}><Icon name={here ? 'check' : 'arrow-up-right'} size={k.icon} color={skin.accent} /><T r={here ? 'body' : 'strong'} style={s.fill}>{name}{here ? '' : ' has to leave'}</T></View>)}</View>
          <T style={s.m16}>May the questions you type go to <Who kind="typed" />, {USE.typed}? You can stop it in Coach at any time.</T>
        </Screen>
      </App>
    );
  }
  const yes = mayLeave(state, 'typed');
  return (
    <App home="progress">
      <Screen testID="v7-end" head={<Nav title="Check a lift" />} footer={<Btn label="Back to my lifts" onPress={() => { setSaved(null); setPlane(false); setStep('clip'); }} testID="done" />}>
        <Title>{yes ? 'Typed questions may go.' : 'AI answers stay off.'}</Title>
        <T r="lead" style={s.m12}>{yes ? 'Your videos, photos and voice still stay here. Each would need its own question.' : 'Coach answers from the written guide. Everything you just saw keeps working.'}</T>
        <View style={s.m16}><Undone text={yes ? 'You said yes to typed questions.' : 'You said no to AI answers.'} onUndo={state.before ? () => { act({ type: 'undo' }); setStep('needs'); } : undefined} /></View>
        <View style={s.m24}><Note icon="info">The test shows that the check happens here. It can’t show what an app does later, so anything that ever goes is listed in Coach, word for word.</Note></View>
      </Screen>
    </App>
  );
}

/** The video as a plain frame: the path of the bar is what Form reads, and no person is drawn. */
function Clip({ progress, moving, front }: { progress: number; moving?: boolean; front?: boolean }) {
  const skin = useSkin(), { calm, height } = useEnv(), [n, setN] = useState(moving && !calm ? 0 : progress);
  useEffect(() => { if (!moving || calm) { setN(progress); return undefined; } const from = Date.now(), h = setInterval(() => setN(Math.min(1, (Date.now() - from) / (k.readMs - k.show))), k.frame); return () => clearInterval(h); }, [moving, calm, progress]);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={front ? 'Your video, filmed from the front' : `Your video, 14 seconds, from the side${progress ? ', with the path of the bar' : ''}`} style={[v.clip, { backgroundColor: skin.deep, height: height < k.tall ? k.clipLow : k.clipHigh }]}>
      <Svg width="100%" height="100%" viewBox="0 0 320 200">
        <Path d="M20 176H300" stroke={skin.edge} strokeWidth={2} strokeLinecap="round" />
        {progress && !front ? REPS.map((d, i) => { const on = Math.max(0, Math.min(1, n * 5 - i)); return <Path key={i} d={d} stroke={i === 2 ? skin.edge : skin.accent} strokeWidth={4} strokeLinecap="round" fill="none" strokeDasharray={[on * PATH, PATH]} opacity={on ? 1 : 0} />; }) : null}
        {progress && !front ? <><Path d="M20 140H300" stroke={skin.ink} strokeWidth={1.5} strokeDasharray="2 6" strokeLinecap="round" />{REPS.map((_, i) => <SvgText key={i} x={48 + i * 56} y={34} fontSize={16} fill={skin.ink} textAnchor="middle" fontFamily="AtkinsonNext600">{i + 1}</SvgText>)}</> : null}
        {progress ? null : <><Circle cx={160} cy={92} r={30} fill={skin.panel} /><Path d="M152 78v28l22-14z" fill={skin.ink} /></>}
      </Svg>
      <View style={v.stamp}><T r="small">{front ? 'From the front, 0:14' : progress ? 'Dotted line: your depth' : 'Back squat, 0:14'}</T></View>
    </View>
  );
}
/** Five reps side by side: down and up again. The third stops higher. */
const REPS = [0, 1, 2, 3, 4].map((i) => { const x = 48 + i * 56, low = i === 2 ? 118 : 146; return `M${x - 7} 48C${x - 12} 82 ${x - 8} ${low - 18} ${x} ${low}C${x + 10} ${low - 18} ${x + 11} 82 ${x + 7} 48`; });
const PATH = 240;

const v = StyleSheet.create({
  mid: { alignSelf: 'center' }, clip: { marginTop: sp.s20, borderRadius: rad.message, overflow: 'hidden' }, stamp: { position: 'absolute', left: sp.s16, bottom: sp.s8 }, result: { marginTop: sp.s16, gap: sp.s12 },
  plane: { marginTop: sp.s32, borderRadius: rad.message, borderWidth: k.line, padding: sp.s16, flexDirection: 'row', alignItems: 'center', gap: sp.s16 }, track: { width: k.trackW, height: k.trackH, borderRadius: rad.capsule, padding: sp.s2, alignItems: 'flex-start' }, trackOn: { alignItems: 'flex-end' }, knob: { width: k.knob, height: k.knob, borderRadius: rad.capsule },
  needs: { marginTop: sp.s8 }, need: { flexDirection: 'row', alignItems: 'center', gap: sp.s12, minHeight: sp.s40 },
});
