// The camera: for a short clip, or to count reps that line up. It starts only when someone asks. This preview has no camera: the library's person stands in.
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Frame, useCamera } from '../../whole/areas/learn/Clip';
import { Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Person } from '../../whole/person';
import { useGlance } from './glance';
import { Main, Next, Title } from './more';
import { Big, Flat, Link } from './parts';
import { gutter, sizes } from './tokens';

/** What the camera sees, from edge to edge, with four corners once it is on. */
export function View0({ move, on, playing = true, children }: { move: string; on: boolean; playing?: boolean; children?: ReactNode }) { const styles = useStyles(); return <View style={styles.see}><Person id={move} playing={playing} />{on ? <Frame /> : null}{children ? <View accessibilityLiveRegion="polite" style={styles.over}>{children}</View> : null}</View>; }
const LONGEST = 20;
export function Film({ testID, move, onBack, onKeep }: { testID: string; move: string; onBack: () => void; onKeep: (seconds: number) => void }) {
  const [can, allow] = useCamera(), { floor } = useGlance(), { short } = useLook(), [state, setState] = useState<'ready' | 'on' | 'done'>('ready'), [secs, setSecs] = useState(0), time = `0:${String(secs).padStart(2, '0')}`, fresh = () => { setSecs(0); setState('ready'); };
  useEffect(() => { if (state !== 'on') return undefined; const timer = setInterval(() => setSecs((x) => x + 1), 1000); return () => clearInterval(timer); }, [state]);
  useEffect(() => { if (secs >= LONGEST) setState('done'); }, [secs]);
  const act = !can ? { id: 'camera-allow', label: 'Turn on the camera', go: allow } : state === 'ready' ? { id: 'clip-start', label: 'Record', go: () => { setSecs(0); setState('on'); } } : state === 'on' ? { id: 'clip-stop', label: 'Stop', go: () => setState('done') } : { id: 'clip-keep', label: 'Keep it', go: () => onKeep(Math.max(1, secs)) };
  return <Flat testID={testID} floor={floor} foot={<Next testID={act.id} label={act.label} onPress={act.go} onBack={onBack} />}><Main><Title sub={state === 'done' ? 'Keep it to compare with later, or record again.' : state === 'on' ? 'A few slow ones are plenty.' : 'It stays on this phone and only you can see it. Delete it any time.'}>{state === 'done' ? 'Got it' : state === 'on' ? 'Recording' : 'A short clip'}</Title></Main>
    <View0 move={move} on={can} playing={state !== 'done'}>{state === 'ready' ? null : <Big as={short ? sizes.menu : sizes.clock} digits>{time}</Big>}</View0>
    <Main>{state === 'done' ? <Link testID="clip-again" label="Record again" onPress={fresh} /> : null}{can ? <Txt role="meta" tone="soft">Sample camera view. Nothing is really recorded.</Txt> : null}</Main></Flat>;
}
const useStyles = makeStyles(({ c, short }) => ({ see: { ...(short ? sizes.bigShort : sizes.big), marginTop: space.s12, backgroundColor: c.stage }, over: { position: 'absolute', left: gutter, top: space.s12 } }));
