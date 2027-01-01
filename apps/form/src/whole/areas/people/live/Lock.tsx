// Live coaching on a locked phone: the workout's card, with what the coach is saying, whether it can hear, and Mute.
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { TextScaleOverride } from '../../../../variants/a/theme';
import { endRest, logSet } from '../../../core/facts';
import { useForm } from '../../../core/store';
import { Button, Icon, Txt } from '../../../kit';
import { makeStyles, size, space, useLook } from '../../../look';
import { useSpot } from '../../../place';
import { LiveCard, LockFace } from '../../snacks/Home';
import { first } from '../../snacks/keep';
import { sizes } from '../tokens';
import { hearsWords } from './session';
import { useLiveCoach } from './useLiveCoach';

export function LiveLock() {
  const { s, set, go, mine } = useForm(), [k] = mine('snacks', first), styles = useStyles(), { scale, narrow } = useLook(), { top, bottom } = useSpot(), coach = useLiveCoach(), [now, setNow] = useState(() => Date.now()), locked = useRef(coach.setLocked), live = s.live;
  useEffect(() => { locked.current = coach.setLocked; });
  useEffect(() => { const lock = locked; lock.current(true); return () => lock.current(false); }, []);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(timer); }, []);
  const over = live?.phase === 'rest' && live.restEnds !== null && now >= live.restEnds && live.pausedAt === null;
  useEffect(() => { if (over) set(endRest); });
  const { on, mic, muted, hears } = coach, unmuted = mic === 'always' && !muted && hears.why !== 'refused', open = () => go('workout');
  return <View testID="live-lock" style={[styles.page, { paddingTop: top, paddingBottom: bottom }]}><TextScaleOverride fontScale={Math.min(scale, 1.2)}>
    <LockFace whole foot={<>{live ? <LiveCard live={live} now={now} units={s.profile.units} names={k.open} onOpen={open} onLog={() => set((f) => logSet(f, Date.now()))} onSkip={() => set(endRest)}>
      {on ? <View style={styles.coach}>
        {coach.line && k.open ? <Txt role="meta">{coach.line}</Txt> : null}
        <View style={styles.row}><View style={[styles.sign, hears.is ? styles.hears : null]}><Icon name={mic === 'hold' ? 'lock' : hears.is ? 'mic' : hears.why === 'coach-talking' ? 'volume-2' : 'mic-off'} tone={hears.is ? 'onAction' : 'soft'} box={size.iconSmall} /></View>
          <View style={styles.grow} accessibilityLiveRegion="polite"><Txt testID="lock-sign" role="bodyStrong">{mic === 'hold' ? 'Unlock to talk' : hearsWords[hears.why]}</Txt></View>
          {mic === 'always' && hears.why !== 'refused' ? <Button small kind="quiet" icon={narrow ? undefined : unmuted ? 'mic-off' : 'mic'} testID="lock-mute" label={unmuted ? 'Mute' : 'Unmute'} onPress={() => coach.setMuted(unmuted)} /> : null}</View>
      </View> : null}
    </LiveCard> : null}<Txt role="caption" tone="soft" style={styles.center}>A sample locked phone. Tap the workout to unlock it.</Txt></>} />
  </TextScaleOverride></View>;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.stage }, coach: { borderTopWidth: size.line, borderTopColor: c.line, paddingTop: space.s12, gap: space.s12 }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, grow: { flex: 1, minWidth: 0 }, center: { textAlign: 'center' as const },
  sign: { ...sizes.signSpot, backgroundColor: c.quiet, alignItems: 'center', justifyContent: 'center' }, hears: { backgroundColor: c.action },
}));
