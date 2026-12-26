// About you: only what the plan uses. A name for the kit-bag tag, the weights you think in, and body weight for the one
// place it counts. Age and height are not asked, because nothing here uses them.
import { StyleSheet, TextInput, View } from 'react-native';
import { Say, useLook } from '../look';
import { loadLabel } from '../model';
import { Ask, type Explain } from '../parts';
import { lights, measure as M } from '../tokens';
import type { StepProps } from '../types';
import { Sub } from './bits';
import { BodyWeight } from './BodyWeight';
import { pick } from './choicetokens';
import { NameTag } from './NameTag';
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
/** The slip on the tag is paper: it keeps its own colours in every light, so the words on it read the same. */
const PRINT = lights.sunny.art;

/** The size at which the longest word of `text` still fits on one line, so a long name shows from its first letter. */
function fit(text: string, size: number, room: number, wide: number): number {
  const longest = Math.max(1, ...text.split(/[\s-]+/).map((word) => word.length));
  return Math.max(pick.nameMin, Math.min(size, room / (longest * wide)));
}

export function YouStep({ a, set, ask }: StepProps) {
  const look = useLook();
  const name = a.name.trim();
  const page = look.width - M.gutter * 2;
  const title = look.px('title');
  const inside = page - pick.tagLeft - pick.tagInset - pick.tagPad * 2;
  // The line holds one row, so the whole name is made to fit it, spaces and all.
  const typed = fit((a.name || 'your name').replace(/[\s-]/g, '_'), title, inside, pick.nameWide);
  const hello = fit(name, title, page, pick.titleWide);
  return (
    <View>
      <View style={[s.tag, look.small && s.tagSmall]}>
        <NameTag>
          <Say role="small" color={PRINT.ink}>Name</Say>
          <TextInput testID="ets-name" value={a.name} onChangeText={(next) => set({ name: next })} maxLength={P.badgeMaxChars} allowFontScaling={false} autoComplete="given-name"
            accessibilityLabel="Your first name or a nickname, optional" placeholder="your name" placeholderTextColor={PRINT.woodDeep} returnKeyType="done"
            style={[s.input, look.type('title'), { fontSize: typed, color: PRINT.ink, borderBottomColor: PRINT.ink }]} />
        </NameTag>
      </View>
      <View style={s.meet}>
        <Say role="title" accessibilityRole="header">{name ? <>Good to meet you, <Say role="title" style={{ fontSize: hello, lineHeight: title * 1.08 }}>{`${name}.`}</Say></> : 'What should we call you?'}</Say>
        {name ? null : <Say role="lead">A nickname is fine. So is leaving it blank.</Say>}
      </View>
      <Sub>Weights in</Sub>
      <View style={s.units}>
        <UnitDumbbell unit={a.unit} onPick={(unit) => set({ unit })} width={page} />
        <Say role="body" align="center" testID="ets-so" accessibilityLiveRegion="polite">{`A light dumbbell will read ${loadLabel(3, a.unit).replace(' ', '\u00A0')}.`}</Say>
      </View>
      <BodyWeight key={a.unit} kg={a.bodyKg} unit={a.unit} onChange={(bodyKg) => set({ bodyKg })} />
      <Ask label="Where is that used?" onPress={() => ask(WHY)} testID="ets-ask-weight" />
    </View>
  );
}

const s = StyleSheet.create({
  tag: { marginTop: M.tight, marginBottom: M.wide },
  tagSmall: { marginBottom: M.gap },
  input: { minHeight: pick.lineTall, borderBottomWidth: pick.lineEdge, width: '100%' },
  meet: { gap: P.headGap, paddingBottom: M.gap },
  units: { gap: M.tight + 2, paddingTop: M.tight, paddingBottom: M.gap },
});
