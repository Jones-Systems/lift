import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { haptic } from '../../../../features/shared/motion';
import { useAppActive } from '../../../../features/training/useAppActive';
import { unbroken } from '../../../kit';
import { duration } from '../../common';
import { countOf, dayFrom, snacksFor, weekday } from '../model';
import { useDawn } from '../state';
import { snackChoice } from '../today/snackChoice';
import { SnackSky } from '../today/SnackSky';
import { SnackWindows } from '../today/strips';
import { Button, d, Head, IconButton, theme, Txt, useLarge } from '../ui';

/** Shorter than this is a false start, not a break. */
const least = 5;
const encouragement = ['Nice and easy.', 'That’s it. Keep breathing.', 'Halfway there.', 'Nearly there.'];
/** `1 minute added`, or the exact time for anything between whole minutes. */
const added = (seconds: number) => `${seconds < 60 ? countOf(seconds, 'second') : seconds % 60 ? duration(seconds) : countOf(seconds / 60, 'minute')} added`;
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

export function SnackBreak() {
  const { profile, snacks, addSnack, now, go } = useDawn();
  const active = useAppActive();
  const [id, choose] = useState(snackChoice.id);
  const [step, turn] = useState<'pick' | 'going' | 'done'>('pick');
  const [held, hold] = useState(false);
  const [moved, setMoved] = useState(0);
  const [early, setEarly] = useState(false);
  const large = useLarge();
  const roomy = useWindowDimensions().height > d.snack.tall && !large;
  const spent = useRef(0);
  const ideas = snacksFor(profile);
  const idea = ideas.find(item => item.id === id) ?? ideas[0];
  const running = step === 'going' && !held && active;

  const finish = (seconds: number) => {
    if (seconds < least) { spent.current = 0; setMoved(0); setEarly(true); turn('pick'); return; }
    addSnack({ id: `snack-${Date.now()}`, at: Date.now(), seconds, name: idea.name, movement: idea.movement });
    setMoved(seconds);
    turn('done');
    haptic('success');
  };
  const end = useRef(finish);
  end.current = finish;
  useEffect(() => {
    if (!running) return;
    const began = Date.now() - spent.current;
    const tick = setInterval(() => {
      spent.current = Date.now() - began;
      const seconds = Math.floor(spent.current / 1000);
      if (seconds >= idea.seconds) end.current(idea.seconds);
      else setMoved(seconds);
    }, 200);
    return () => clearInterval(tick);
  }, [running, idea.seconds]);

  const pick = (next: string) => {
    setEarly(false);
    if (next === idea.id) return;
    snackChoice.id = next;
    choose(next);
    spent.current = 0;
    setMoved(0);
  };
  const begin = () => { setEarly(false); hold(false); turn('going'); haptic('light'); };
  const again = () => { spent.current = 0; setMoved(0); turn('pick'); };

  const left = Math.max(0, idea.seconds - moved);
  const share = step === 'done' ? 1 : moved / idea.seconds;
  const monday = dayFrom(now, -weekday(new Date(now))).setHours(0, 0, 0, 0);
  const week = snacks.filter(item => item.at >= monday);
  const top = step === 'pick' ? (
    <>
      <Head title="Exercise snack" back={go.back} />
      <ScrollView style={s.pick} showsVerticalScrollIndicator={false}>
        <View style={s.inset} accessibilityLiveRegion="polite">
          <Txt tone="muted">{early ? 'No problem. It’s here whenever you’re ready.' : 'It all counts toward your minutes.'}</Txt>
        </View>
        <SnackWindows chosen={idea.id} open={pick} />
        <View style={[s.inset, s.words]} accessibilityLiveRegion="polite">
          <Txt role="big" center>{unbroken(idea.name)}</Txt>
          <Txt role="lead" center>{idea.cue}</Txt>
          <Txt tone="muted" center>{moved ? `${duration(left)} to go` : idea.rounds}</Txt>
        </View>
      </ScrollView>
    </>
  ) : step === 'going' ? (
    <>
      <View style={[s.inset, s.top]}>
        <IconButton label="Back" icon="chevron-left" fillColor={theme.card} onPress={() => turn('pick')} />
        <Txt role="title" header style={s.name}>{unbroken(idea.name)}</Txt>
      </View>
      <View accessible accessibilityRole="timer" accessibilityLabel={`${duration(left)} left${held ? ', paused' : ''}`}>
        <Txt role="clock" center style={roomy && d.snack.clock}>{clock(left)}</Txt>
      </View>
      {/* Read from a step away, with the phone set down. */}
      <Txt role={roomy ? 'big' : 'title'} center style={s.inset}>{idea.cue}</Txt>
      <View accessibilityLiveRegion="polite" style={s.beside}><Txt role="lead" tone="muted" center>{held ? 'Take your time.' : encouragement[Math.min(3, Math.floor(share * 4))]}</Txt></View>
    </>
  ) : (
    <View style={[s.inset, s.well]} accessibilityLiveRegion="polite">
      <Txt role={large ? 'big' : 'huge'} header center>{added(moved)}</Txt>
      <Txt role="lead" center>{`${countOf(week.length, 'short break')} this week`}</Txt>
    </View>
  );
  const foot = (
    <View style={[s.inset, s.foot]}>
      {step === 'pick' ? <Button wide icon="play" label={moved ? 'Keep going' : 'Begin'} onPress={begin} testID="dawn-snack-begin" />
        : step === 'going' ? (
          <>
            <Button wide kind="sun" icon={held ? 'play' : 'pause'} label={held ? 'Resume' : 'Pause'} onPress={() => hold(!held)} />
            <Button wide label="I’m done" onPress={() => finish(moved)} />
          </>
        ) : (
          <>
            <Button style={s.grow} kind="sun" label="Another one" onPress={again} />
            <Button style={s.grow} label="Back to Today" onPress={go.today} />
          </>
        )}
    </View>
  );
  return <SnackSky idea={idea} share={share} left={left} running={running} showing={step === 'pick' && active} done={step === 'done'} top={top} foot={foot} />;
}

const s = StyleSheet.create({
  inset: { marginHorizontal: d.gap.page },
  pick: { flexGrow: 0, flexShrink: 1 },
  words: { marginTop: d.gap.xs },
  beside: { marginHorizontal: d.gap.page, marginTop: d.gap.xs },
  top: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md, paddingTop: d.gap.sm },
  name: { flex: 1 },
  grow: { flexGrow: 1, flexShrink: 1 },
  foot: { flexDirection: 'row', flexWrap: 'wrap', gap: d.gap.sm, paddingTop: d.gap.sm, paddingBottom: d.gap.lg },
  well: { gap: d.gap.sm, paddingTop: d.gap.xxl },
});
