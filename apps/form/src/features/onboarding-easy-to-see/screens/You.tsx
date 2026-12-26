// About you: only what the plan uses. A name badge that writes itself, the weights you think in, and body weight for the
// one place it counts. Age and height are not asked, because nothing here uses them.
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Say, useLook } from '../look';
import { loadLabel } from '../model';
import { Ask, Glyph, RoundButton, Settle, type Explain } from '../parts';
import { lights, measure as M } from '../tokens';
import type { StepProps } from '../types';
import { Sub } from './bits';
import { pick } from './choicetokens';
import { page as P } from './screentokens';
import { UnitDumbbell } from './UnitDumbbell';

const WHY: Explain = {
  title: 'Where your weight is used',
  body: [
    'In one place. When a move has no weights, such as sit to stand, it lets that work count in your total lifted.',
    'It doesn’t change which moves you get. Leave it out and those moves simply count as repetitions.',
    'We don’t ask your age or height, because this plan doesn’t use them.',
  ],
};
const KG_PER_LB = 0.45359237;
const FIRST_KG = 70;
/** The badge is printed: it keeps its own colours in every light, so the words on it read the same. */
const PRINT = lights.sunny.art;

/** The size at which the longest word of `text` still fits on one line, so a long name shows from its first letter. */
function fit(text: string, size: number, room: number, wide: number): number {
  const longest = Math.max(1, ...text.split(/[\s-]+/).map((word) => word.length));
  return Math.max(pick.nameMin, Math.min(size, room / (longest * wide)));
}

export function YouStep({ a, set, ask }: StepProps) {
  const look = useLook();
  const { c } = look;
  const [weigh, setWeigh] = useState(a.bodyKg !== null);
  const kg = a.bodyKg;
  const step = (d: number) => {
    if (kg === null) { set({ bodyKg: FIRST_KG }); return; }
    const raw = a.unit === 'kg' ? Math.round(kg) + d : (Math.round(kg / KG_PER_LB) + d) * KG_PER_LB;
    set({ bodyKg: Math.min(500, Math.max(15, raw)) });
  };
  const shown = kg === null ? '–' : String(Math.round(a.unit === 'kg' ? kg : kg / KG_PER_LB));
  const name = a.name.trim();
  const page = look.width - M.gutter * 2;
  const title = look.px('title');
  const inside = page - (look.small ? M.tight : P.badgePad) * 2 - M.gap * 2;
  // The box holds one line, so the whole name is made to fit it, spaces and all.
  const typed = fit(a.name.replace(/[\s-]/g, '_') || 'your name', title, inside, pick.nameWide);
  const hello = fit(name, title, page, pick.titleWide);
  return (
    <View>
      <View style={[s.badge, look.small && s.badgeSmall, { backgroundColor: PRINT.tomatoDeep, borderColor: c.edge, borderWidth: c.edgeWidth, transform: [{ rotate: P.badgeTilt }] }]}>
        <Say role="strong" color={PRINT.cream} align="center">Hello, I’m</Say>
        <TextInput testID="ets-name" value={a.name} onChangeText={(next) => set({ name: next })} maxLength={P.badgeMaxChars} allowFontScaling={false} autoComplete="given-name"
          accessibilityLabel="Your first name or a nickname, optional" placeholder="your name" placeholderTextColor={PRINT.woodDeep} returnKeyType="done"
          style={[s.input, look.type('title'), { fontSize: typed, backgroundColor: PRINT.cream, color: PRINT.ink }]} />
      </View>
      <View style={s.meet}>
        <Say role="title" accessibilityRole="header">{name ? <>Lovely to meet you, <Say role="title" style={{ fontSize: hello, lineHeight: title * 1.08 }}>{`${name}.`}</Say></> : 'What should we call you?'}</Say>
        {name ? null : <Say role="lead">A nickname is fine. So is leaving it blank.</Say>}
      </View>
      <Sub>Weights in</Sub>
      <View style={s.units}>
        <UnitDumbbell unit={a.unit} onPick={(unit) => set({ unit })} width={page} />
        <Say role="body" align="center" testID="ets-so" accessibilityLiveRegion="polite">{`A light dumbbell will read ${loadLabel(3, a.unit).replace(' ', '\u00A0')}.`}</Say>
      </View>
      {weigh ? (
        <Settle style={s.weigh} from={1.04}>
          <View style={s.weighRow}>
            <RoundButton glyph="minus" label="Less" onPress={() => step(-1)} testID="ets-weight-less" />
            <View accessible accessibilityLiveRegion="polite" accessibilityLabel={kg === null ? 'No body weight entered' : `${shown} ${a.unit}`} style={s.fill}>
              <Say role="title" align="center">{kg === null ? shown : `${shown} ${a.unit}`}</Say>
            </View>
            <RoundButton glyph="plus" label="More" onPress={() => step(1)} testID="ets-weight-more" />
          </View>
          <Pressable testID="ets-weight-skip" accessibilityRole="button" accessibilityLabel="I’d rather not say" onPress={() => { set({ bodyKg: null }); setWeigh(false); }}
            style={({ pressed }) => [s.plain, { opacity: pressed ? 0.7 : 1 }]}>
            <Say role="body" align="center" style={s.under}>I’d rather not say</Say>
          </Pressable>
        </Settle>
      ) : (
        <Pressable testID="ets-weight-add" accessibilityRole="button" accessibilityLabel="Body weight (optional)" onPress={() => setWeigh(true)}
          style={({ pressed }) => [s.quiet, { backgroundColor: c.tile, borderColor: c.edge, borderWidth: c.edgeWidth, transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
          <View style={s.keep}><Glyph name="plus" size={M.bead * 2} color={c.tileInk} /></View>
          <Say role="body" color={c.tileInk} style={s.shrink}>Body weight (optional)</Say>
        </Pressable>
      )}
      <Ask label="Where is that used?" onPress={() => ask(WHY)} testID="ets-ask-weight" />
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  badge: { borderRadius: P.badgeRadius, padding: P.badgePad, paddingTop: M.gap - 4, gap: M.tight, marginTop: M.tight, marginBottom: M.wide },
  badgeSmall: { padding: M.tight, paddingTop: M.tight, marginBottom: M.gap },
  input: { minHeight: P.badgeInput, borderRadius: P.badgeRadius / 2, textAlign: 'center', paddingHorizontal: M.gap, width: '100%' },
  shrink: { flexShrink: 1 },
  keep: { flexShrink: 0 },
  under: { textDecorationLine: 'underline' },
  meet: { gap: P.headGap, paddingBottom: M.gap },
  units: { gap: M.tight + 2, paddingTop: M.tight, paddingBottom: M.gap },
  weigh: { maxWidth: M.target * 5 },
  weighRow: { flexDirection: 'row', alignItems: 'center' },
  plain: { minHeight: pick.footMin, justifyContent: 'center' },
  quiet: { minHeight: pick.footMin, borderRadius: pick.quietRadius, paddingHorizontal: pick.quietPad, paddingVertical: M.tight, flexDirection: 'row', alignItems: 'center', gap: M.tight, alignSelf: 'flex-start', maxWidth: '100%' },
});
