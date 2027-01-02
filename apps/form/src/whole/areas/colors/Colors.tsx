// Where the colors are chosen, and how a set is counted.
import { useState } from 'react';
import { View } from 'react-native';
import { nameOf } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Params } from '../../core/types';
import { Button, Page, Rows, Section, SheetBody, Tap, Toggle, Txt, Icon } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Pic } from '../../person';
import { alsoWorks, colorOf, keptOf, partName, partOf, parts, recolor, type Part } from './keep';
import { Mark, Round, ShapeSets } from './Mark';
import { colors, sizes, type ColorId } from './tokens';

const ids = Object.keys(colors) as ColorId[];
export function PartColors({ p: asked }: { p: Params }) {
  const { s, change, go } = useForm(), k = keptOf(s), styles = useStyles(), [open, setOpen] = useState<Part | null>(parts.find((x) => x === asked.open) ?? null), own = Object.keys(k.of).length > 0;
  const keep = (words: string, next: typeof k) => change(words, (f) => ({ ...f, areas: { ...f.areas, colors: next } }));
  const pick = (part: Part, to: ColorId) => { if (colorOf(k, part) === to) return; const { next, swapped } = recolor(k, part, to); keep(`${partName[part]} is now ${colors[to].name.toLowerCase()}${swapped ? `, and ${partName[swapped].toLowerCase()} took ${colors[colorOf(k, part)].name.toLowerCase()}` : ''}.`, next); };
  return <Page testID="part-colors" title="Body part colors">
    <Txt tone="soft">Every set you finish shows as a dot in the color of the part it works. Each part keeps its own shape too, so you never need the color to tell them apart.</Txt>
    <Rows><Toggle testID="colors-on" title="Color my sets" on={k.on} onChange={(on) => keep(on ? 'Your sets are in color.' : 'Your sets are plain again.', { ...k, on })} /></Rows>
    {k.on ? <><Section title="Choose your colors">
      <Rows>{parts.map((p) => { const now = colorOf(k, p), on = open === p; return <View key={p}>
        <Tap testID={`color-${p}`} label={`${partName[p]}, ${colors[now].name}`} hint="Shows the colors to choose from" open={on} onPress={() => setOpen(on ? null : p)} style={styles.part}><Mark part={p} box={sizes.markBig} /><View style={styles.grow}><Txt role="bodyStrong">{partName[p]}</Txt><Txt role="meta" tone="soft">{colors[now].name}</Txt></View><Icon name={on ? 'chevron-up' : 'chevron-down'} tone="soft" box={size.iconSmall} /></Tap>
        {on ? <View accessibilityRole="radiogroup" accessibilityLabel={`Color for ${partName[p].toLowerCase()}`} style={styles.swatches}>{ids.map((id) => { const has = parts.find((x) => x !== p && colorOf(k, x) === id); return <Swatch key={id} id={id} part={p} on={now === id} has={has && partName[has]} onPress={() => pick(p, id)} />; })}<Txt role="meta" tone="soft">If another part has that color, the two swap.</Txt></View> : null}
      </View>; })}</Rows>
      {own ? <Button kind="quiet" testID="colors-first" label="Go back to the first colors" onPress={() => { setOpen(null); keep('Back to the first colors.', { ...k, of: {} }); }} /> : null}</Section>
    <Button kind="quiet" testID="how-counted" label="How sets count" onPress={() => go('sets-count')} /></> : null}
  </Page>;
}
function Swatch({ id, part, on, has, onPress }: { id: ColorId; part: Part; on: boolean; has?: string; onPress: () => void }) {
  const styles = useStyles(), { roomy } = useLook();
  return <Tap role="radio" testID={`swatch-${id}`} chosen={on} label={`${colors[id].name}${has ? `, ${has} has it now` : ''}`} onPress={onPress} style={[styles.swatch, roomy && styles.half, on && styles.chosen]}><Mark part={part} as={id} box={sizes.markBig} /><Txt role="caption">{colors[id].name}</Txt>{has ? <Txt role="caption" tone="soft">{has}</Txt> : null}</Tap>;
}
const EXAMPLE = 'supported-row';
export function PartCount() {
  const styles = useStyles(), part = partOf(EXAMPLE), also = alsoWorks(EXAMPLE);
  return <SheetBody testID="sets-count">
    <Txt>One set is one dot. It goes to the part that movement is mostly for, so your dots always add up to the sets you did.</Txt>
    <View style={styles.example}><View style={styles.head}><Round id={EXAMPLE}><Pic id={EXAMPLE} box={size.step} plain playing={false} /></Round><View style={styles.grow}><Txt role="bodyStrong">{nameOf(EXAMPLE)}</Txt><Txt role="meta" tone="soft">{`${partName[part]}. Also works your ${also}`}</Txt></View></View>
      <ShapeSets id={EXAMPLE} sets={[{ reps: 10, load: 25 }, { reps: 10, load: 25 }, { reps: 10, load: 25 }]} /></View>
    <Txt>{`These 3 sets are 3 dots for ${partName[part].toLowerCase()}. Your ${also} worked too, and we say so in words, but don’t count the same set twice.`}</Txt>
    <Txt>Shoulder movements count with arms. Lunges, squats and calf raises are legs. Bridges and deadlifts are hips.</Txt>
    <Txt tone="soft">“See every muscle” counts another way. One set can count for two muscles there, so those numbers can add up to more.</Txt>
  </SheetBody>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, part: { flexDirection: 'row', alignItems: 'center', gap: space.s12, padding: space.s16 }, swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8, paddingHorizontal: space.s12, paddingBottom: space.s16 },
  swatch: { ...sizes.swatch, ...sizes.quarter, flexGrow: 1, alignItems: 'center', justifyContent: 'flex-start', paddingVertical: space.s8, borderRadius: size.small, gap: space.s4 }, half: sizes.half, chosen: { backgroundColor: c.chosen },
  example: { backgroundColor: c.quiet, borderRadius: size.card, padding: space.s16, gap: space.s12 }, head: { flexDirection: 'row', alignItems: 'center', gap: space.s12 },
}));
