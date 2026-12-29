// 10. Clinical: there is no test day. One leg at a time is already in the warm-up, so the numbers collect by themselves, and
// each side is read against its own usual range, the way a lab result is. Inside the range, nothing is said.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Name, SIDES, swap, tests, TODAY, usual, warmups, lr, type Pair, type Side } from './model';
import { Btn, Chip, Enter, Go, Page, Row, s, Sudden, Switch, T, useClock, useGlide, useLook, useStage } from './kit';
import { Figure } from './Figure';
import { sp } from './tokens';

const TOP = 45, reasons = ['Tired', 'Different shoes', 'In a hurry'];
const range = { left: usual(warmups.left)!, right: usual(warmups.right)! } as const;
type Where = 'in' | 'low' | 'high';
const where = (side: Side, n: number): Where => (n < range[side].from ? 'low' : n > range[side].to ? 'high' : 'in');

export function V10({ state }: { state: string }) {
  const preset: Pair = state === 'low' ? lr(9, 33) : state === 'result' ? lr(21, 32) : { left: null, right: null };
  const [at, setAt] = useState<'today' | 'warm' | 'ranges' | 'later'>(state === 'later' ? 'later' : state === 'low' || state === 'result' || state === 'warm' ? 'warm' : state === 'ranges' || state === 'old' ? 'ranges' : 'today'), [pair, setPair] = useState<Pair>(preset), [side, setSide] = useState<Side>('left'), [why, setWhy] = useState<string | null>(null), [on, setOn] = useState(true), [kept, setKept] = useState<Pair | null>(null), [skipped, setSkipped] = useState(false), [quiet, setQuiet] = useState(false);
  const clock = useClock(), look = useLook(), { short } = useStage(), full = pair.left !== null && pair.right !== null, low = SIDES.filter((x) => pair[x] !== null && where(x, pair[x] as number) === 'low');
  const open = () => { setPair({ left: null, right: null }); setSide('left'); setWhy(null); setSkipped(false); setAt('warm'); };
  const stop = () => { const next = { ...pair, [side]: Math.min(TOP, clock.stop()) }; clock.clear(); setPair(next); if (side === 'left' && next.right === null) setSide('right'); };

  if (at === 'later') return (
    <Page name="Two weeks on, worth a mention" tab="today" foot={<Btn label="Start warm-up" onPress={() => { setKept(null); open(); }} testID="start" />}>
      <View style={s.gap24}>
        <View style={s.gap4}><T r="small" color={look.soft}>Tuesday, January 12</T><T r="title" header>Upper body</T><T r="strong">30 minutes</T></View>
        <Sudden />
        {quiet ? <Row style={s.between}><T style={s.shrink} live testID="quieted">Left out of the warm-up for two weeks.</T><Go label="Undo" icon="undo-2" onPress={() => setQuiet(false)} testID="undo-quiet" /></Row> : (
          <View style={[st.panel, { backgroundColor: look.quiet }]} testID="mention">
            <T r="head">Your left leg has stood for less, three times in a row</T>
            <T><T r="strong">14, 13 and 15 seconds.</T> Its usual is 17 to 22. Your right hasn’t moved.</T>
            <T>A cold, poor sleep or new shoes can do that. If it goes on, or the leg feels different, ask a doctor.</T>
            <Row wrap gap={18}><Go label="Leave it out for two weeks" onPress={() => setQuiet(true)} testID="quiet" /><Go label="Usual ranges" onPress={() => setAt('ranges')} testID="to-ranges" /></Row>
          </View>
        )}
      </View>
    </Page>
  );
  if (at === 'warm') return (
    <Page name={full ? (low.length ? 'Below the usual range' : 'Inside the usual range') : `Warm-up, ${side} leg`} onBack={() => { clock.clear(); setAt('today'); }} backLabel="Today" foot={full ? (
      <><Btn label="Next: Hip circles" onPress={() => { setKept(pair); setAt('today'); }} testID="next" /><Row wrap style={s.between}><Go label="Mixed up my legs" icon="repeat" onPress={() => setPair(swap(pair))} testID="swap" /><Go label="Again" onPress={open} testID="again" /></Row></>
    ) : (
      <><Btn label={clock.running ? 'Stop' : `Start, ${side} leg`} onPress={() => (clock.running ? stop() : clock.start())} testID="clock" /><Go center label="Skip it today" onPress={() => { clock.clear(); setSkipped(true); setAt('today'); }} testID="skip" /></>
    )}>
      <View style={s.gap16}>
        <View style={s.gap4}><T r="small" color={look.soft}>Warm-up, 2 of 4</T><T r="title" header>Stand on one leg</T>{full ? null : <T r="strong">{tests.stand.safe}</T>}</View>
        {full || clock.running ? null : <Sudden style={st.first} />}
        {full ? (
          <Enter style={s.gap24}>
            {SIDES.map((x) => <Range key={x} side={x} value={pair[x] as number} />)}
            {low.length ? (
              <View style={[st.panel, { backgroundColor: look.quiet }]}>
                <T r="strong" live testID="verdict">{`${low.map((x) => Name[x]).join(' and ')} below usual today`}</T><Sudden /><T>One low day isn’t a change. Form brings it up only after three in a row.</T>
                <Row wrap gap={8}>{reasons.map((r) => <Chip key={r} label={r} on={why === r} onPress={() => setWhy(why === r ? null : r)} testID={`why-${r}`} style={why === r ? null : { backgroundColor: look.card }} />)}</Row>
                {why ? <T r="small" live>{`Noted: ${why.toLowerCase()}. This one won’t count toward your range.`}</T> : null}
              </View>
            ) : <T r="strong" live testID="verdict">Both inside your usual range. Nothing to mention.</T>}
          </Enter>
        ) : (
          <>
            {clock.running ? null : <Figure pose="stand" side={side} bg={look.paper} label={`3D person standing on the ${side} leg`} style={{ height: short ? 150 : 270 }} />}
            {clock.running ? <View style={st.clock}><T r="number" size={96} testID="secs">{clock.secs}</T><T color={look.soft}>{`seconds, ${side} leg`}</T></View> : pair.left !== null && side === 'right' ? <Row style={s.between}><T live testID="half">{`Left: ${pair.left} seconds. Now the right.`}</T><Go label="Undo" icon="undo-2" onPress={() => { setPair({ left: null, right: null }); setSide('left'); }} testID="undo-left" /></Row> : <T>{tests.stand.how}</T>}
          </>
        )}
      </View>
    </Page>
  );
  if (at === 'ranges') return (
    <Page name="Your usual ranges" onBack={() => setAt('today')} backLabel="Today">
      <View style={s.gap24}>
        <View style={s.gap4}><T r="title" header>Your usual ranges</T><T>From your own last seven warm-ups, without the best and the worst. Nobody else’s numbers are in here.</T></View>
        <View style={s.gap16}><Row style={s.between}><T r="head">Stand on one leg</T><Switch on={on} label="Keep it in the warm-up" onPress={() => setOn(!on)} testID="toggle" /></Row>{SIDES.map((x) => <Range key={x} side={x} value={kept?.[x] ?? null} old={!on} />)}<T r="small" color={look.soft} live testID="toggle-note">{on ? 'Part of every warm-up.' : 'Out of the warm-up. After a month a range is too old to use, and it fades out here.'}</T></View>
        <View style={s.gap4}><T r="head">One-hand carry</T><T>Two tries so far, in October and December. A range needs four.</T></View>
        <View style={s.gap4}><T r="head">One-leg sit to stand</T><T testID="old">Two tries so far. November was empty, and that’s fine.</T></View>
        <Sudden />
      </View>
    </Page>
  );
  return (
    <Page name={kept ? 'Today, warm-up done' : 'Today'} tab="today" foot={kept || skipped ? <Btn kind="quiet" label="See two weeks on" onPress={() => setAt('later')} testID="see-later" /> : <Btn label="Start warm-up" onPress={open} testID="start" />}>
      <View style={s.gap24}>
        <View style={s.gap4}><T r="small" color={look.soft}>{TODAY}</T><T r="title" header>Legs and back</T><T r="strong">34 minutes</T></View>
        <View style={s.gap12}>
          <T r="head">Warm-up, 5 minutes</T>
          {['March on the spot', 'Stand on one leg', 'Hip circles', 'Easy lunges'].map((name, n) => (
            <View key={name} style={s.gap8}>
              <Row style={s.between}><T r={n === 1 ? 'strong' : 'body'}>{name}</T>{n === 1 ? <T r="small" color={look.soft} testID="warm-line">{kept ? `${kept.left} left, ${kept.right} right` : skipped ? 'Skipped today' : 'Timed, each side'}</T> : null}</Row>
              {n === 1 ? SIDES.map((x) => <Range key={x} side={x} value={kept?.[x] ?? null} />) : null}
            </View>
          ))}
          {skipped ? <Go label="Do it after all" icon="undo-2" onPress={open} testID="undo-skip" /> : null}
        </View>
        <View style={s.gap4}><T>{kept ? 'Saved. You’ll hear about it only if a side stays outside its usual range.' : 'The bands are your usual range on each leg. Nothing is said while you’re inside them.'}</T><Go label="Your usual ranges" icon="chevron-right" onPress={() => setAt('ranges')} testID="ranges" /></View>
      </View>
    </Page>
  );
}

/** One side against its own usual range: the band is what's ordinary for that side, the mark is today. */
function Range({ side, value, old }: { side: Side; value: number | null; old?: boolean }) {
  const look = useLook(), glide = useGlide(), { from, to } = range[side], at = (n: number) => `${(Math.min(TOP, n) / TOP) * 100}%` as const, state = value === null ? 'in' : where(side, value);
  return (
    <View style={s.gap8} testID={`range-${side}`}>
      <Row style={[s.between, s.base]}><T r="strong">{Name[side]}</T>{value === null ? <T>{`${from} to ${to} seconds`}</T> : <Row gap={8} style={s.base}><T r="number" size={36} testID={`value-${side}`}>{value}</T><T r="small" color={look.soft}>{state === 'in' ? `usual ${from} to ${to}` : state === 'low' ? `below ${from} to ${to}` : `above ${from} to ${to}`}</T></Row>}</Row>
      <View style={[st.track, { backgroundColor: look.quiet }]}>
        <View style={[st.band, { left: at(from), width: at(to - from), backgroundColor: old ? look.faint : '#8fb3cd', opacity: old ? 0.6 : 1 }, glide('opacity', 300)]} />
        {value === null ? null : <View style={[st.mark, { left: at(value), backgroundColor: look.ink, borderColor: look.paper }, glide('left', 420)]} />}
      </View>
    </View>
  );
}

const st = StyleSheet.create({ first: { marginVertical: -sp[8] }, clock: { alignItems: 'center', paddingVertical: sp[40] }, panel: { borderRadius: sp[22], padding: sp[18], gap: sp[10] }, track: { height: sp[14], borderRadius: sp[7] }, band: { position: 'absolute', top: 0, bottom: 0, borderRadius: sp[7] }, mark: { position: 'absolute', top: -sp[4], width: sp[22], height: sp[22], marginLeft: -sp[11], borderRadius: sp[11], borderWidth: sp[3] } });
