// The page completes itself: the landscape is painted, the date stamped across it, and the day written up underneath.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { dateOf, longDate, weightLike, type Feeling } from '../core/history';
import { EXERCISES, numberText } from '../core/library';
import { useThemeText } from '../core/useFormApp';
import { elapsedMs, sessionVolume, setsDone, workoutSets, type Session } from '../core/model';
import { BrushButton, c, Doodle, jitter, Page, paint, PencilCircle, Reveal, size, Sketch, smooth, sp, Stamp, Tap, Txt, Underline, useGrow, useMotion, wobbleCircle, type DoodleName } from './kit';
import { useRoom, useWide, type Live } from './WorkoutParts';
import { FinishScene } from './WorkoutScene';
import { countWord } from './words';

const FEELINGS: readonly { id: Feeling; icon: DoodleName; label: string; said: string }[] = [
  { id: 'light', icon: 'cloud', label: 'Easy', said: 'Noted. An easy one.' },
  { id: 'good', icon: 'sun', label: 'Good', said: 'Noted. A good one.' },
  { id: 'tough', icon: 'rain', label: 'Tough', said: 'Noted. Tough, and finished.' },
];

/** The date mark's width, and the cancelling lines that run off it. */
const STAMP = 92;
const WAVES = 58;
/** The stamp comes down once the paint is on. */
const STAMP_MS = 1250;

export default function WorkoutDone({ app, session }: Live) {
  const { act, now } = app;
  const { large } = useThemeText();
  const wide = useWide();
  const [feeling, setFeeling] = useState<Feeling | undefined>();
  const { room, compact, onTail } = useRoom(sp[120] + sp[20], 320);
  const sets = setsDone(session);
  const minutes = Math.max(1, Math.round(elapsedMs(session, now) / 60000));
  const kg = sessionVolume(session);
  const complete = sets === workoutSets(session.items);
  const did = session.items.filter((item) => item.sets.some((set) => set.done));
  const picked = FEELINGS.find((one) => one.id === feeling);
  const ways = (
    <View style={large ? null : styles.footer}>
      <BrushButton label="Open it in my history" icon={large ? undefined : 'book'} onPress={() => act({ type: 'save', to: 'history', feeling })} />
      <BrushButton variant="quiet" label="Back to today" accessibilityHint="Saves this workout first" onPress={() => act({ type: 'save', to: 'today', feeling })} style={styles.center} />
    </View>
  );
  return (
    <Page name="finish" style={styles.page} footer={large ? undefined : ways}>
      <View style={styles.hero}><Hero session={session} w={wide + sp[20]} h={Math.max(compact ? sp[180] : sp[240], Math.min(room, sp[320]))} /></View>
      <View onLayout={onTail} style={compact ? styles.wordsShort : styles.words}>
        <Underline double color={paint.honey.mid} width={4} delay={700} style={styles.title}><Txt role={compact ? 'heading' : 'title'} heading>{complete ? 'Written down, every set.' : 'Written down.'}</Txt></Underline>
        <Txt role={compact ? 'body' : 'lead'}>
          {session.title}: {countWord(sets)} {sets === 1 ? 'set' : 'sets'} in {minutes} {minutes === 1 ? 'minute' : 'minutes'}.{' '}
          {kg ? <>You lifted <Txt role={compact ? 'bodyStrong' : 'lead'} color={paint.coral.deep}>{numberText(kg)} kg</Txt>, about {weightLike(kg)}.</> : 'All with your own bodyweight.'}
        </Txt>
        <View style={did.length > 3 ? styles.did : [styles.did, styles.few]}>
          {did.map((item, i) => (
            <Reveal key={item.key} index={i + 3} tilt={i % 2 ? 6 : -6} rise={sp[20]}>
              <View accessible accessibilityLabel={`${EXERCISES[item.exerciseId].name}, ${item.sets.filter((set) => set.done).length} of ${item.sets.length} sets`} style={styles.one}>
                <Sketch exerciseId={item.exerciseId} size={large ? sp[72] : compact ? sp[52] : sp[60]} square />
                <Txt role="small" align="center">{EXERCISES[item.exerciseId].short}</Txt>
              </View>
            </Reveal>
          ))}
        </View>
        <Txt role="lead" accessibilityLiveRegion="polite">{picked ? picked.said : 'How did it feel?'}</Txt>
        <View accessibilityRole="radiogroup" accessibilityLabel="How did it feel?" style={styles.feelings}>
          {FEELINGS.map(({ id, icon, label }, i) => {
            const here = feeling === id;
            return (
              <Tap key={id} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ selected: here, checked: here }} onPress={() => setFeeling(id)} style={styles.feeling}>
                <PencilCircle on={here} seed={i + 4} spread={3}>
                  <View style={styles.weather}><Doodle name={icon} size={36} color={here ? c.ink : c.pencil} tint={here ? 'honey' : undefined} /><Txt role="label" color={here ? c.ink : c.inkSoft}>{label}</Txt></View>
                </PencilCircle>
              </Tap>
            );
          })}
        </View>
      </View>
      {large ? ways : null}
    </Page>
  );
}

/** The day's landscape paints itself, someone stands at the top of it, and the date is stamped across the corner. */
function Hero({ session, w, h }: { session: Session; w: number; h: number }) {
  const today = dateOf(0);
  const grow = useGrow(1.25);
  const tall = Math.round(h * 0.6);
  const mark = STAMP * grow;
  const { reduceMotion } = useMotion();
  const [stamped, setStamped] = useState(reduceMotion);
  useEffect(() => { const press = setTimeout(() => setStamped(true), STAMP_MS); return () => clearTimeout(press); }, []);
  const letters = { fontSize: sp[14] * grow, lineHeight: sp[16] * grow };
  return (
    <View style={{ height: h }}>
      <FinishScene w={w} h={h} />
      <Sketch exerciseId={session.items[0].exerciseId} cheer floor={false} size={tall} label="You, at the top of the hill with your arms up" style={[styles.free, { left: w * 0.47 - tall / 2, bottom: h * 0.225 }]} />
      <View accessible accessibilityLabel={`Stamped ${longDate(0)}`} style={styles.stamp}>
        <Stamp on={stamped} tilt={-9} ring={paint.coral.mid}>
          <View style={[styles.date, { width: mark, height: mark }]}>
            <Svg width={mark + WAVES} height={mark} viewBox={`${-WAVES} -2 ${STAMP + WAVES + 4} ${STAMP + 4}`} style={styles.postmark}>
              {[0.28, 0.43, 0.58, 0.73].map((k, i) => <Path key={k} d={smooth(Array.from({ length: 8 }, (_, n) => [-WAVES + 4 + n * 8 + jitter(i, 1) * 3, STAMP * k + (n % 2 ? 2.6 : -2.6)] as const))} fill="none" stroke={paint.coral.deep} strokeWidth={2} strokeLinecap="round" strokeOpacity={0.8} />)}
              <Path d={wobbleCircle(STAMP - 2, STAMP - 2, 3, 1)} fill={c.card} fillOpacity={0.9} stroke={paint.coral.deep} strokeWidth={2.6} />
              <Path d={wobbleCircle(STAMP - 14, STAMP - 14, 6, 1)} transform="translate(6 6)" fill="none" stroke={paint.coral.deep} strokeWidth={1.2} />
            </Svg>
            <Txt role="tab" maxFontSizeMultiplier={1} color={paint.coral.deep} style={letters}>{today.weekdayShort}</Txt>
            <Txt role="numberBig" maxFontSizeMultiplier={1} color={paint.coral.deep} style={{ fontSize: sp[32] * grow, lineHeight: sp[32] * grow }}>{today.date}</Txt>
            <Txt role="tab" maxFontSizeMultiplier={1} color={paint.coral.deep} style={letters}>{today.monthShort}</Txt>
          </View>
        </Stamp>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: sp[8] },
  free: { position: 'absolute' },
  words: { gap: sp[8] },
  wordsShort: { gap: sp[6] },
  title: { marginBottom: sp[8] },
  footer: { paddingHorizontal: size.page, paddingTop: sp[6], backgroundColor: c.paper },
  center: { alignSelf: 'center' },
  did: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: sp[4] },
  few: { justifyContent: 'flex-start', gap: sp[28] },
  one: { alignItems: 'center' },
  feelings: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around', marginTop: -sp[4] },
  feeling: { alignItems: 'center', justifyContent: 'center' },
  weather: { flexDirection: 'row', alignItems: 'center', gap: sp[6], paddingHorizontal: sp[10], paddingVertical: sp[6] },
  hero: { marginHorizontal: -sp[10] },
  stamp: { position: 'absolute', right: sp[8], bottom: sp[4] },
  date: { alignItems: 'center', justifyContent: 'center' },
  postmark: { position: 'absolute', right: 0, top: 0 },
});
