// Days without a workout ahead: what was done, or a cup of tea.
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { dateOf, FEELING_LABEL, type HistoryEntry } from '../core/history';
import { SNACKS, type Snack } from '../core/library';
import { doneOn, type State } from '../core/model';
import { useThemeText } from '../core/useFormApp';
import { Blot, BrushButton, c, paint, PaperCard, Reveal, Sketch, smooth, sp, Stamp, Txt, Underline, useBox, useFlip, useMotion, wobbleCircle } from './kit';
import { PlanTrail } from './PlanTrail';
import { countWord, doneText } from './words';

export const dayName = (day: number) => (day === 0 ? 'Today' : dateOf(day).weekday);

/* ---------------- done ---------------- */

export function DoneDay({ entry, fresh, onHistory }: { entry: HistoryEntry; fresh: boolean; onHistory: () => void }) {
  return (
    <View style={styles.stack}>
      <View style={styles.doneHead}>
        <View style={styles.words}>
          <Txt role="hand" color={c.pencil}>{dayName(entry.day)}</Txt>
          <Txt role="title" heading>{entry.title}</Txt>
        </View>
        <Stamp on fresh={fresh} tilt={9} delay={260} ring={paint.sage.mid}><Postmark day={entry.day} /></Stamp>
      </View>
      <Txt>{doneText(entry)}{entry.feeling ? ` ${FEELING_LABEL[entry.feeling]}.` : ''}</Txt>
      <PlanTrail done items={entry.items.map((item, i) => ({ ...item, key: `${entry.id}-${i}` }))} />
      <BrushButton variant="soft" label="Read it in my history" icon="book" onPress={onHistory} style={styles.left} />
    </View>
  );
}

/** The day's own postmark: its date inside two uneven rings of ink. */
function Postmark({ day }: { day: number }) {
  const [box, onLayout] = useBox();
  const date = dateOf(day);
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" onLayout={onLayout} style={styles.postmark}>
      {box.w ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width={box.w} height={box.h} fill="none">
            <Path d={wobbleCircle(box.w - 6, box.h - 6, 5, 1.02)} transform="translate(3 3)" fill={paint.sage.wash} fillOpacity={0.7} stroke={paint.sage.deep} strokeWidth={2.4} strokeLinecap="round" />
            <Path d={wobbleCircle(box.w - 16, box.h - 16, 8, 0.96)} transform="translate(8 8)" stroke={paint.sage.deep} strokeWidth={1.1} strokeLinecap="round" />
          </Svg>
        </View>
      ) : null}
      <Txt role="tab" color={paint.sage.deep} align="center">{date.monthShort}</Txt>
      <Txt role="number" color={paint.sage.deep} align="center">{date.date}</Txt>
      <Txt role="tab" color={paint.sage.deep} align="center">Done</Txt>
    </View>
  );
}

/** Short bursts already counted that day. */
export function SnackNotes({ entries }: { entries: readonly HistoryEntry[] }) {
  return entries.map((entry, i) => (
    <PaperCard key={entry.id} seed={i + 12} tilt={i % 2 ? 0.8 : -0.9} tone="sky" tape="left" style={styles.snack}>
      <Sketch exerciseId={entry.items[0].exerciseId} size={sp[80]} square playing />
      <View style={styles.words}>
        <Txt role="bodyStrong">{entry.title}</Txt>
        <Txt>{countWord(entry.minutes, true)} {entry.minutes === 1 ? 'minute' : 'minutes'}, counted. Every bit helps.</Txt>
      </View>
    </PaperCard>
  ));
}

/* ---------------- rest ---------------- */

const KIND: readonly string[] = [
  'Muscles rebuild while you rest, so this day counts too.',
  'Nothing planned. A short walk is plenty, if you feel like one.',
  'You get stronger between workouts, not only in them.',
];
const pick = <T,>(list: readonly T[], day: number): T => list[((day % list.length) + list.length) % list.length];

export function RestDay({ state, day, onSnack }: { state: State; day: number; onSnack: (snack: Snack) => void }) {
  const { large } = useThemeText();
  const snacks = doneOn(state, day).filter((entry) => entry.kind === 'snack');
  const past = day < 0;
  const text = past ? 'No workout, and that’s fine. Rest is part of training.' : pick(KIND, day);
  const snack = pick(SNACKS, day);
  return (
    <View style={styles.rest}>
      <View style={large ? null : styles.restRow}>
        <TeaCup />
        <View style={styles.words}>
          <Txt role="hand" color={c.pencil}>{dayName(day)}</Txt>
          <Txt role="title" heading>{past ? 'A quiet day.' : 'A rest day.'}</Txt>
          <Txt style={styles.under}>{text}</Txt>
        </View>
      </View>
      <SnackNotes entries={snacks} />
      {past || snacks.length ? null : (
        <Reveal tilt={2.4}>
          <PaperCard seed={9} tilt={0.9} tone="honey" tape="right" style={styles.snack}>
            <Sketch exerciseId={snack.exerciseId} size={sp[96]} square playing />
            <View style={styles.words}>
              <Underline color={paint.honey.deep}><Txt role="handSmall">{snack.line}</Txt></Underline>
              <Txt style={styles.under}>{snack.name}, {countWord(snack.minutes)} minutes, if you feel like it.</Txt>
              {day === 0 ? <BrushButton variant="soft" tone="sage" label="I did it" icon="check" onPress={() => onSnack(snack)} style={styles.left} /> : null}
            </View>
          </PaperCard>
        </Reveal>
      )}
    </View>
  );
}

const STEAM = [0, 1, 2, 3].map((page) => [0, 1, 2].map((wisp) => {
  const x = 62 + wisp * 20;
  const sway = (k: number) => Math.sin(page * 1.57 + wisp * 1.3 + k * 1.5) * (2 + k * 2.2);
  return smooth([[x, 62], [x + sway(1), 48], [x + sway(2), 34], [x + sway(3), 18 - wisp * 2]]);
}));

/** A cup of tea big enough to warm your hands on. Its steam turns pages like every other drawing. */
function TeaCup() {
  const { reduceMotion } = useMotion();
  const page = useFlip(!reduceMotion);
  // Steam is slower than a person: a new drawing every third page.
  const wisps = STEAM[Math.floor(page / 3) % STEAM.length];
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.tea}>
      <Blot w={sp[180]} h={sp[160]} tone="honey" seed={9} rough={0.15} />
      <View style={styles.cup}>
        <Svg width={sp[160]} height={sp[160]} viewBox="0 0 170 170" fill="none">
          {wisps.map((d, i) => <Path key={i} d={d} stroke={c.pencil} strokeWidth={2.6} strokeLinecap="round" strokeOpacity={0.7} />)}
          <Path d="M16 142C46 132 124 131 152 141C140 156 112 160 84 160C54 160 28 156 16 142Z" fill={c.card} stroke={c.ink} strokeWidth={2.8} strokeLinejoin="round" />
          <Path d="M38 145C62 151 106 151 130 144" stroke={c.pencil} strokeWidth={1.6} strokeLinecap="round" strokeOpacity={0.6} />
          <Path d="M124 88C152 78 158 116 116 119" stroke={c.ink} strokeWidth={9} strokeLinecap="round" />
          <Path d="M124 88C152 78 158 116 116 119" stroke={paint.sky.wash} strokeWidth={4} strokeLinecap="round" />
          <Path d="M36 76C38 114 50 142 82 142C114 142 126 114 128 75C100 82 62 83 36 76Z" fill={paint.sky.wash} stroke={c.ink} strokeWidth={2.8} strokeLinejoin="round" />
          <Path d="M46 98C52 124 62 136 80 138C62 128 56 112 54 92Z" fill={paint.sky.mid} fillOpacity={0.5} />
          <Path d="M36 76C44 66 118 65 128 75C116 84 48 85 36 76Z" fill={paint.honey.mid} stroke={c.ink} strokeWidth={2.4} strokeLinejoin="round" />
          <Path d="M54 75C66 71.6 84 71 98 72" stroke={c.card} strokeWidth={2.6} strokeLinecap="round" strokeOpacity={0.8} />
          <Path d="M39 95C64 101 100 101 126 94" stroke={paint.sky.deep} strokeWidth={1.8} strokeLinecap="round" strokeOpacity={0.75} />
          <Path d="M41 101C66 107 98 107 124 100" stroke={paint.sky.deep} strokeWidth={1.1} strokeLinecap="round" strokeOpacity={0.6} />
          <Path d="M104 132C110 128 114 122 117 115M110 134C115 130 119 124 121 118" stroke={c.pencil} strokeWidth={1.4} strokeLinecap="round" strokeOpacity={0.6} />
        </Svg>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: sp[8] },
  doneHead: { flexDirection: 'row', alignItems: 'center', gap: sp[4], marginRight: -sp[4] },
  words: { flex: 1 },
  postmark: { minWidth: sp[72], minHeight: sp[80], paddingHorizontal: sp[12], paddingVertical: sp[10], alignItems: 'center', justifyContent: 'center' },
  left: { alignSelf: 'flex-start' },
  under: { marginTop: sp[6] },
  snack: { flexDirection: 'row', alignItems: 'center', gap: sp[12], paddingHorizontal: sp[16], paddingVertical: sp[14] },
  rest: { gap: sp[24], paddingTop: sp[10] },
  restRow: { flexDirection: 'row', alignItems: 'center', gap: sp[8] },
  tea: { marginLeft: -sp[14] },
  cup: { position: 'absolute', left: sp[12], top: -sp[12] },
});
