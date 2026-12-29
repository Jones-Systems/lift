// 7. Refined: see for yourself. "It stays on this phone" is a test anyone can run: switch the connection off, check a lift, and it
// still works. The same test shows what really does need to leave, so that question comes last and on its own. Borrowed from
// offline maps, which people trust because they have used them without a signal.
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';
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
          <Clip show="still" front={front} />
          <T c="soft" style={s.m8}>{front ? 'From the front, 14 seconds' : 'Back squat from the side, 14 seconds'}</T>
          <T style={s.m12}>{front ? 'Form follows the bar from the side, so it can’t read this one. The video hasn’t gone anywhere.' : later ? `You tested this with the connection off on ${dateOf(0)}.` : 'You don’t have to take our word for it. Switch the connection off and the check still works.'}</T>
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
          <Clip show={done ? 'read' : 'reading'} />
          {done ? <T c="soft" style={s.m8}>Dotted line: the depth you chose</T> : null}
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

/** The app's own 3D person doing the lift, twelve frames from standing to the bottom, so the video can really play. */
const SQUAT: ImageSourcePropType = require('./assets/squat.webp'), FRONT: ImageSourcePropType = require('./assets/squat-front.webp');
/** How deep each of the five reps goes. The third stops higher. */
const LOW = [1, 0.98, 0.7, 1, 0.97];
/** Where the bar is in each frame, as a share of the picture. This is what Form reads. */
const BAR: readonly (readonly [number, number])[] = [[0.3624, 0.2168], [0.3624, 0.2406], [0.3624, 0.2649], [0.3624, 0.289], [0.3624, 0.3131], [0.3624, 0.3371], [0.3624, 0.3612], [0.3624, 0.3852], [0.3624, 0.4092], [0.3624, 0.4334], [0.3624, 0.4574], [0.3624, 0.4812]];
const last = BAR.length - 1, X = k.clipW, Y = k.clipH, along = (to: number) => BAR.slice(0, to + 1).map(([x, y], i) => `${i ? 'L' : 'M'}${x * X} ${y * Y}`).join('');

function Clip({ show, front }: { show: 'still' | 'reading' | 'read'; front?: boolean }) {
  const skin = useSkin(), { calm, width, height } = useEnv(), [n, setN] = useState(0), [playing, setPlaying] = useState(false), moving = playing || (show === 'reading' && !calm);
  useEffect(() => {
    if (!moving) return undefined;
    const from = Date.now(), all = playing ? k.playMs : k.readMs - k.show, h = setInterval(() => { const x = (Date.now() - from) / all; setN(Math.min(1, x) * LOW.length); if (x >= 1) { clearInterval(h); setPlaying(false); } }, k.frame);
    return () => clearInterval(h);
  }, [moving, playing]);
  const w = (width - 2 * k.gutter) * (height < k.tall ? k.lowClip : 1), h = w * Y / X, rep = Math.min(LOW.length - 1, Math.floor(n)), part = n - rep;
  const frame = show === 'read' ? last : moving ? Math.round((1 - Math.cos(part * 2 * Math.PI)) / 2 * LOW[rep] * last) : 0;
  const reached = (i: number) => (show === 'read' || i < rep ? LOW[i] : i > rep || show !== 'reading' ? 0 : part >= 0.5 ? LOW[i] : (1 - Math.cos(part * 2 * Math.PI)) / 2 * LOW[i]);
  const top = BAR[0][1] * Y, low = BAR[last][1] * Y, reads = show !== 'still';
  return (
    <Pressable disabled={front || reads} onPress={() => { setN(0); setPlaying(!playing); }} accessible accessibilityRole={front || reads ? 'image' : 'button'} testID="clip"
      accessibilityLabel={front ? 'Your video, filmed from the front' : reads ? 'Your video from the side, with the path of the bar and how low each of five reps went' : playing ? 'Stop your video' : 'Play your video, 14 seconds, from the side'} style={[v.clip, { backgroundColor: skin.deep, width: w, height: h }]}>
      <Image source={front ? FRONT : SQUAT} accessible={false} style={[v.film, { width: front ? w : w * BAR.length, height: h, left: front ? 0 : -frame * w }]} />
      <Svg width={w} height={h} viewBox={`0 0 ${X} ${Y}`} style={v.over}>
        {reads ? <>
          <Path d={along(Math.max(1, frame))} stroke={skin.accent} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <Path d={`M${BAR[last][0] * X} ${low}H${X - 28}`} stroke={skin.ink} strokeWidth={2.5} strokeDasharray="2 9" strokeLinecap="round" />
          {LOW.map((_, i) => { const to = reached(i), x = X * k.repsFrom + i * k.repStep; return (
            <G key={i}><SvgText x={x} y={top - 22} fontSize={k.repText} fill={skin.ink} textAnchor="middle" fontFamily="AtkinsonNext600">{i + 1}</SvgText>
              {to ? <Path d={`M${x} ${top}V${top + (low - top) * to}`} stroke={i === 2 ? skin.error : skin.accent} strokeWidth={12} strokeLinecap="round" /> : null}</G>
          ); })}
        </> : front || playing ? null : <><Circle cx={X * 0.72} cy={Y / 2} r={46} fill={skin.panel} /><Path d={`M${X * 0.72 - 13} ${Y / 2 - 21}v42l35-21z`} fill={skin.ink} /></>}
      </Svg>
    </Pressable>
  );
}

const v = StyleSheet.create({
  mid: { alignSelf: 'center' }, clip: { marginTop: sp.s20, borderRadius: rad.message, overflow: 'hidden', alignSelf: 'center' }, film: { position: 'absolute', top: 0 }, over: { position: 'absolute' }, result: { marginTop: sp.s12, gap: sp.s12 },
  plane: { marginTop: sp.s32, borderRadius: rad.message, borderWidth: k.line, padding: sp.s16, flexDirection: 'row', alignItems: 'center', gap: sp.s16 }, track: { width: k.trackW, height: k.trackH, borderRadius: rad.capsule, padding: sp.s2, alignItems: 'flex-start' }, trackOn: { alignItems: 'flex-end' }, knob: { width: k.knob, height: k.knob, borderRadius: rad.capsule },
  needs: { marginTop: sp.s8 }, need: { flexDirection: 'row', alignItems: 'center', gap: sp.s12, minHeight: sp.s40 },
});
