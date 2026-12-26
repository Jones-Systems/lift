// How someone gets Big view, and how they get back. No question about age or eyesight: two real samples at real size, and
// "which is easier to read?". Onboarding shows it once, with the likelier one already picked from the iPhone's own settings;
// after that the same screen is behind "Aa View" in the same corner of both views.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTextScale, type TypeRole } from '../../variants/a/theme';
import { BoldFigure } from './BoldFigure';
import { ez, ezSize, standardSample } from './easytokens';
import { EzIcon, type IconName } from './EzIcon';
import type { Flow } from './flow';
import { BigButton, Head, Pill, Stage, Tabs } from './parts';
import { Say, useEasyScale } from './Say';

export type ViewChoice = 'standard' | 'big';

export function Choose({ flow, onUse }: { flow: Flow; onUse: (view: ViewChoice) => void }) {
  const [picked, setPicked] = useState<ViewChoice>('big');
  const { bottom } = useSafeAreaInsets();
  const { roomy } = useEasyScale();
  const { scaleFor } = useTextScale();
  // Both samples are true to size: the standard one grows with the iPhone's text the way the standard view does.
  const real = (role: 'title' | 'meta' | 'caption', as: TypeRole) => ({ ...standardSample[role], fontSize: standardSample[role].fontSize * scaleFor(as), lineHeight: standardSample[role].lineHeight * scaleFor(as) });
  return (
    <Stage testID="ez-choose" head={<Head><Say role="title" fit={ezSize.sampleTitle} header style={s.shrink}>Which is easier to read?</Say></Head>}
      foot={<View style={[s.foot, { paddingBottom: bottom + ezSize.tight }]}><BigButton testID="ez-use" label={roomy ? 'Use this' : picked === 'big' ? 'Use Big view' : 'Use Standard view'} spoken={picked === 'big' ? 'Use Big view' : 'Use Standard view'} icon="check" onPress={() => (picked === 'big' ? flow.go('today') : onUse('standard'))} /></View>}>
      <View style={s.samples} accessibilityRole="radiogroup">
        <Sample n="1" name="Standard view" on={picked === 'standard'} onPress={() => setPicked('standard')}>
          <View style={s.standard}>
            <View style={s.standardLine}><Text allowFontScaling={false} style={[real('title', 'bodyStrong'), s.standardInk]}>Goblet squat</Text>{roomy ? null : <Text allowFontScaling={false} style={[real('meta', 'meta'), s.standardSoft]}>3 sets</Text>}</View>
            {roomy ? null : <Text allowFontScaling={false} style={[real('meta', 'meta'), s.standardSoft]}>8–10 reps at 12 kg · Last time: 10 reps</Text>}
            {roomy ? null : <Text allowFontScaling={false} style={[real('caption', 'caption'), s.standardSoft]}>Only confirmed sets enter your history.</Text>}
          </View>
        </Sample>
        <Sample n="2" name="Big view" on={picked === 'big'} onPress={() => setPicked('big')}>
          <View style={s.big}>
            <View style={s.shrink}><Say role="heading">Goblet squat</Say><Say>10 times, 12 kg</Say></View>
            {roomy ? null : <BoldFigure move="squat" state="turn" width={ezSize.sampleFigure} height={ezSize.sampleFigure} />}
          </View>
        </Sample>
        <Say center>Change it any time with Aa.</Say>
      </View>
    </Stage>
  );
}

function Sample({ n, name, on, onPress, children }: { n: string; name: string; on: boolean; onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable testID={`ez-sample-${n}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${n}, ${name}`} onPress={onPress} style={[s.sample, on && s.sampleOn]}>
      <View style={s.sampleHead}>
        <View style={[s.number, on && s.numberOn]}>{on ? <EzIcon name="check" tone="white" /> : <Say role="body" fit={ezSize.sampleName}>{n}</Say>}</View>
        <Say role="body" fit={ezSize.sampleName}>{name}</Say>
      </View>
      {children}
    </Pressable>
  );
}

/** Everything the three tabs left out, one tap away and just as large. */
export function More({ flow, onNote }: { flow: Flow; onNote: (text: string) => void }) {
  const short = flow.state.plan === 'short';
  const rows: { id: string; icon: IconName; label: string; onPress: () => void }[] = [
    { id: 'view', icon: 'type', label: 'Change view', onPress: () => flow.go('choose') },
    { id: 'short', icon: 'timer', label: short ? '35 minutes' : 'Just 20 min', onPress: () => { flow.plan(!short); flow.go('today'); } },
    { id: 'plan', icon: 'calendar-days', label: 'My plan', onPress: () => onNote('My plan isn’t in this preview.') },
    { id: 'coach', icon: 'message-circle', label: 'Coach', onPress: () => onNote('Coach isn’t in this preview.') },
  ];
  return (
    <Stage testID="ez-more" head={<Head><Say role="title" header>More</Say></Head>} tail={<Tabs flow={flow} current="more" />}>
      <View style={s.rows}>
        {rows.map(({ id, icon, label, onPress }, index) => (
          <Pressable key={id} testID={`ez-more-${id}`} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[s.row, { backgroundColor: ROW[index] }]}>
            <EzIcon name={icon} size={ezSize.iconLarge} /><Say role="heading" style={s.rowLabel}>{label}</Say><EzIcon name="chevron-right" />
          </Pressable>
        ))}
      </View>
    </Stage>
  );
}
const ROW = [ez.sun, ez.mat, ez.coralPale, ez.mint] as const;

/** Laid over the standard view: the way back is where the way in was. */
export const BackToBig = ({ onPress }: { onPress: () => void }) => <View style={s.back}><Pill testID="ez-back-to-big" label="Aa Big view" onPress={onPress} /></View>;

const s = StyleSheet.create({
  shrink: { flexShrink: 1 },
  foot: { paddingHorizontal: ezSize.gutter, paddingTop: ezSize.gap },
  samples: { flex: 1, paddingHorizontal: ezSize.gutter, paddingTop: ezSize.gap, gap: ezSize.loose },
  sample: { borderRadius: ezSize.mat, borderWidth: ezSize.outline, borderColor: ez.ink, backgroundColor: ez.white, padding: ezSize.gutter, gap: ezSize.gap },
  sampleOn: { backgroundColor: ez.sunPale, borderWidth: ezSize.heavy + ezSize.outline / 3 },
  sampleHead: { flexDirection: 'row', alignItems: 'center', gap: ezSize.gap },
  number: { minWidth: ezSize.icon + ezSize.loose, minHeight: ezSize.icon + ezSize.loose, borderRadius: ezSize.capsule, borderWidth: ezSize.outline, borderColor: ez.ink, alignItems: 'center', justifyContent: 'center' },
  numberOn: { backgroundColor: ez.leaf },
  standard: { gap: ezSize.tight },
  standardLine: { flexDirection: 'row', justifyContent: 'space-between' },
  standardInk: { color: ez.ink },
  standardSoft: { color: ez.matDeep },
  big: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rows: { flex: 1, paddingHorizontal: ezSize.gutter, paddingTop: ezSize.loose, gap: ezSize.loose },
  row: { flexDirection: 'row', alignItems: 'center', gap: ezSize.gap, minHeight: ezSize.step + ezSize.gap, borderRadius: ezSize.mat, paddingHorizontal: ezSize.gutter, paddingVertical: ezSize.gap },
  rowLabel: { flex: 1 },
  back: { position: 'absolute', right: ezSize.gutter, bottom: ezSize.tabs + ezSize.wide + ezSize.gap },
});
