import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { haptic } from '../../../../features/shared/motion';
import { useAppActive } from '../../../../features/training/useAppActive';
import { unbroken } from '../../../kit';
import { duration } from '../../common';
import { countOf, dayFrom, snacksFor, weekday } from '../model';
import { DawnScroll, Fill } from '../motion';
import { minutesOf } from '../progress/data';
import { useDawn } from '../state';
import { useDays } from '../today/days';
import { SnackList, SnackStrip } from '../today/lists';
import { snackChoice } from '../today/snackChoice';
import { t } from '../today/tokens';
import { Week } from '../today/Week';
import { BodyCredit, Turnable } from '../Turnable';
import { Button, d, Head, Leaf, Txt, useGround, useGutter, useLarge } from '../ui';

/** Shorter than this is a false start, not a snack. */
const least = 5;
const amount = (seconds: number) => seconds < 60 ? countOf(seconds, 'second') : seconds % 60 ? duration(seconds) : countOf(seconds / 60, 'minute');
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

export function SnackBreak() {
  const { profile, snacks, addSnack, removeSnack, now, go } = useDawn();
  const active = useAppActive();
  const ideas = snacksFor(profile);
  // Picking one on Today leads straight to it. Otherwise the page starts with the list.
  const [id, choose] = useState(() => { const picked = snackChoice.id; snackChoice.id = undefined; return ideas.find(item => item.id === picked)?.id; });
  const idea = ideas.find(item => item.id === id);
  const [step, turn] = useState<'ready' | 'going' | 'done'>('ready');
  const [held, hold] = useState(false);
  const [moved, setMoved] = useState(0);
  const [early, setEarly] = useState(false);
  const spent = useRef(0);
  const running = !!idea && step === 'going' && !held && active;
  /** The snack that was just written, for the way back. */
  const written = useRef<string>(undefined);

  const finish = (seconds: number) => {
    if (!idea) return;
    if (seconds < least) { spent.current = 0; setMoved(0); setEarly(true); turn('ready'); return; }
    const at = Date.now();
    written.current = `snack-${at}`;
    addSnack({ id: written.current, at, seconds, name: idea.name, movement: idea.movement });
    setMoved(seconds);
    turn('done');
    haptic('success');
  };
  const end = useRef(finish);
  end.current = finish;
  const length = idea?.seconds ?? 0;
  useEffect(() => {
    if (!running) return;
    const began = Date.now() - spent.current;
    const tick = setInterval(() => {
      spent.current = Date.now() - began;
      const seconds = Math.floor(spent.current / 1000);
      if (seconds >= length) end.current(length);
      else setMoved(seconds);
    }, 200);
    return () => clearInterval(tick);
  }, [running, length]);

  const fresh = () => { spent.current = 0; setMoved(0); setEarly(false); hold(false); turn('ready'); };
  const list = () => { fresh(); choose(undefined); };
  const begin = () => { setEarly(false); hold(false); turn('going'); haptic('light'); };
  const undo = () => { if (written.current) removeSnack(written.current); haptic('light'); fresh(); };

  if (!idea) return <Choose open={next => { fresh(); choose(next); }} />;
  if (step === 'done') {
    const monday = dayFrom(now, -weekday(new Date(now))).setHours(0, 0, 0, 0);
    const week = snacks.filter(item => item.at >= monday);
    const minutes = week.reduce((sum, item) => sum + minutesOf(item.seconds), 0);
    return <Finished name={unbroken(idea.name)} time={amount(moved)} count={week.length} minutes={minutes} undo={undo}
      again={next => { fresh(); choose(next); }} today={go.today} />;
  }
  return (
    <Live idea={idea} moved={moved} going={step === 'going'} held={held} early={early} running={running}
      back={list} begin={begin} hold={() => hold(!held)} finish={() => finish(moved)} />
  );
}

function Choose({ open }: { open(id: string): void }) {
  const { go } = useDawn();
  const gutter = useGutter();
  return (
    <DawnScroll contentContainerStyle={s.page}>
      <Head title="Exercise snacks" back={go.back} />
      <View style={[s.intro, { paddingHorizontal: gutter }]}>
        <Txt role="big">One or two minutes</Txt>
        <Txt role="lead" tone="muted">A single exercise, whenever it suits you. It counts toward your minutes.</Txt>
      </View>
      <Leaf rise style={{ paddingHorizontal: gutter }}>
        <SnackList open={open} />
        <View style={s.credit}><BodyCredit /></View>
      </Leaf>
    </DawnScroll>
  );
}

function Live({ idea, moved, going, held, early, running, back, begin, hold, finish }: {
  idea: ReturnType<typeof snacksFor>[number]; moved: number; going: boolean; held: boolean; early: boolean; running: boolean;
  back(): void; begin(): void; hold(): void; finish(): void;
}) {
  const ground = useGround();
  const gutter = useGutter();
  const large = useLarge();
  const tall = useWindowDimensions().height > t.live.tall && !large;
  const left = Math.max(0, idea.seconds - moved);
  return (
    <View style={s.fill}>
      <Head title={unbroken(idea.name)} back={back} backLabel="Back" />
      <View style={[s.words, { paddingHorizontal: gutter }]}>
        <View accessible accessibilityRole="timer" accessibilityLabel={`${duration(left)} left${held ? ', paused' : ''}`}>
          <Txt role="clock" style={tall ? t.live.clock : t.live.clockShort}>{clock(left)}</Txt>
        </View>
        <Fill share={moved / idea.seconds} height={t.live.bar} color={ground.mark} back={ground.track} />
        {/* Read from a step away, with the phone set down. */}
        <View style={s.steps}>
          {idea.steps.map((step, i) => (
            <View key={step} style={s.step}>
              <Txt role={tall ? 'lead' : 'body'} tone="accent" figures>{i + 1}</Txt>
              <Txt role={tall ? 'lead' : 'body'} style={s.say}>{step}</Txt>
            </View>
          ))}
        </View>
        <View accessibilityLiveRegion="polite" style={s.note}>
          <Txt tone="muted">{early ? 'That was too short to count. Start again when you like.' : held ? 'Paused. Take your time.' : going ? '' : 'Set the phone down where you can see it.'}</Txt>
        </View>
      </View>
      <View style={s.stage}><Turnable move={idea} playing={running || !going} label={`${idea.name} demonstration`} style={s.fill} corner={{ right: gutter, top: 0, bottom: 'auto' }} /></View>
      <View style={[s.foot, { paddingHorizontal: gutter }]}>
        {going ? (
          <>
            <Button wide kind="soft" icon={held ? 'play' : 'pause'} label={held ? 'Resume' : 'Pause'} onPress={hold} />
            <Button wide label="Finish" onPress={finish} />
          </>
        ) : <Button wide label="Begin" onPress={begin} testID="dawn-snack-begin" />}
      </View>
      <View style={[s.under, { paddingHorizontal: gutter }]}><BodyCredit /></View>
    </View>
  );
}

/** What was just added, where it shows in the week, and the way back beside it. */
function Finished({ name, time, count, minutes, undo, again, today }: {
  name: string; time: string; count: number; minutes: number; undo(): void; again(id: string): void; today(): void;
}) {
  const { week, waiting } = useDays();
  const gutter = useGutter();
  const large = useLarge();
  const inset = { paddingHorizontal: gutter };
  return (
    <DawnScroll contentContainerStyle={s.page}>
      <View style={[s.well, inset]}>
        <View accessibilityLiveRegion="polite" style={s.said}>
          <Txt role="strong" tone="accent">Added to your minutes</Txt>
          <Txt role={large ? 'big' : 'huge'} header>{time}</Txt>
          <Txt role="lead">{name}</Txt>
        </View>
        <View style={s.foot}>
          <Button wide label="Back to Today" onPress={today} />
          <Button kind="soft" icon="undo-2" label="Undo" onPress={undo} />
        </View>
      </View>
      <Leaf rise style={[inset, s.leaf]}>
        <View style={s.part}>
          <View><Txt role="title" header>This week</Txt><Txt tone="muted">{`${countOf(count, 'exercise snack')}, ${countOf(minutes, 'minute')} in all`}</Txt></View>
          <View pointerEvents="none"><Week week={week} waiting={waiting} open={today} /></View>
        </View>
        <View style={s.part}>
          <Txt role="title" header>Another one</Txt>
          <SnackStrip open={again} />
        </View>
        <BodyCredit />
      </Leaf>
    </DawnScroll>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, minHeight: 0 },
  page: { flexGrow: 1 },
  intro: { gap: d.gap.sm, paddingTop: d.gap.md, paddingBottom: d.gap.xxl },
  credit: { marginTop: d.gap.xl },
  words: { gap: d.gap.xs, paddingTop: d.gap.sm },
  steps: { gap: d.gap.xs, marginTop: d.gap.md },
  step: { flexDirection: 'row', gap: d.gap.md },
  say: { flex: 1 },
  // Keeps its line while the time runs, so the person below never changes size.
  note: { minHeight: d.type.body.lineHeight, marginTop: d.gap.xs },
  stage: { flex: 1, minHeight: t.live.least, marginVertical: d.gap.sm },
  foot: { flexDirection: 'row', flexWrap: 'wrap', gap: d.gap.sm, paddingTop: d.gap.sm, paddingBottom: d.gap.sm },
  under: { paddingTop: d.gap.xs, paddingBottom: d.gap.lg },
  well: { gap: d.gap.md, paddingTop: d.gap.xxl, paddingBottom: d.gap.xl },
  said: { gap: d.gap.xs },
  leaf: { gap: d.gap.xxl },
  part: { gap: d.gap.md },
});
