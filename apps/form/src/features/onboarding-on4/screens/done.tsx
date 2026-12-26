// The small win, then the first and easiest question: how did that feel?
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WhyMovement } from '../help';
import type { Feel } from '../model';
import type { ScreenProps } from '../page';
import { Person } from '../person';
import { round, size, sp, white } from '../tokens';
import { Pop, Tap, Txt, useUi, Why } from '../ui';

const FEELS: readonly { id: Feel; title: string; reply: string }[] = [
  { id: 'easy', title: 'Easy', reply: 'Two more in each set' },
  { id: 'right', title: 'Just right', reply: 'We’ll start here' },
  { id: 'hard', title: 'Hard work', reply: 'Fewer, with more rest' },
];
export function DoneScreen({ answers, next }: ScreenProps) {
  const ui = useUi();
  const insets = useSafeAreaInsets();
  const what = answers.move === 'stand' ? 'stand' : 'reach';
  const plural = answers.reps === 1 ? what : `${what}${answers.move === 'reach' ? 'es' : 's'}`;
  const title = answers.reps > 0 ? `${answers.reps} ${plural}. That counts!` : 'You showed up. That counts!';
  const figure = Math.min(ui.width * 0.8, (ui.height - (ui.short ? 340 : 440)) * 0.9);
  return (
    <View style={s.fill}>
      <View style={s.top}>
        <Pop><Txt role="hero" accessibilityRole="header">{title}</Txt></Pop>
        <View style={s.lead}><Txt role="lead" style={s.fill}>That was an exercise snack. It’s already the first thing in your history.</Txt>
          <Why label="What is an exercise snack?" title="Small moves count here"><Txt>An exercise snack is a minute or so of movement tucked into your day. Form adds each one to your minutes, just like a longer workout.</Txt><WhyMovement /></Why></View>
      </View>
      <View style={s.stage}><Person move="reach" size={figure} reduce={ui.reduce} /></View>
      <View style={[s.foot, { paddingBottom: insets.bottom + sp.s20 }]}>
        <Txt role="title" align="center">How did it feel?</Txt>
        <View style={s.row}>
          {FEELS.map((f, i) => (
            <Pop key={f.id} index={i + 2} style={s.fill}><Tap label={`${f.title}. ${f.reply}`} onPress={() => next({ feel: f.id })} testID={`on4-feel-${f.id}`} style={s.feel}><Txt role="strong" align="center">{f.title}</Txt><Txt role="meta" tone="soft" align="center">{f.reply}</Txt></Tap></Pop>
          ))}
        </View>
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 }, top: { paddingHorizontal: size.gutter, gap: sp.s4 }, lead: { flexDirection: 'row', alignItems: 'center' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' }, foot: { paddingHorizontal: size.gutter, gap: sp.s12 },
  row: { flexDirection: 'row', gap: sp.s8 }, feel: { backgroundColor: white, borderRadius: round.l, minHeight: sp.s88, alignItems: 'center', justifyContent: 'center', padding: sp.s8, gap: sp.s2 },
});
