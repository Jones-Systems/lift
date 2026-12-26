import React, { useId, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { AccountHome } from './account';
import { JourneyView } from './JourneyView';
import type { Launch } from './launch';
import type { Direction } from './port';
import { SampleHome, type Recovery } from './sample';
import { Action, Appearance, Choice, Copy, Link, Screen, Well } from './shared/ui';
import { Icon } from './shared/Icon';
import { palettes, s, veil } from './shared/tokens';
import { Bands } from './tempo/Bands';
import { previewSeed } from './tempo/preview';

function ProfileRecovery({ state, back, variant }: { state: Recovery; back?: () => void; variant: Direction }) {
  const [confirm, setConfirm] = useState(false);
  if (state.loading) return <View style={[s.fill, s.center, s.stack, { backgroundColor: palettes[variant].paper }]}>
    <ActivityIndicator accessibilityLabel="Opening your sample" color={palettes[variant].action} />
  </View>;
  return <Appearance value={{ variant, large: false }}>
    <Screen title="Your sample didn’t open" onBack={back}>
      <Copy>This device couldn’t read the saved workout. Try again or explore a temporary copy without changing your saved sample.</Copy>
      <Action label="Try again" onPress={state.retry} />
      <Action tint label="Open temporary copy" onPress={state.temporary} />
      {confirm ? <Well>
        <Copy variant="heading">Clear this example?</Copy>
        <Copy>Any workout and history in this sample will be lost. Other samples stay as they are.</Copy>
        <Action destructive label="Clear and start again" onPress={state.reset} />
        <Link label="Cancel" onPress={() => setConfirm(false)} />
      </Well> : <Link destructive label="Reset this sample" onPress={() => setConfirm(true)} />}
    </Screen>
  </Appearance>;
}

function HarborCover() {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const mist = palettes.harbor.light;
  return <>
    <Image accessible={false} resizeMode="cover" style={s.horizon} source={require('../../assets/journeys/dawn.jpg')} />
    <Svg width="100%" height="100%" style={s.shade}>
      <Defs>
        <LinearGradient id={id} x1="0" x2="1" y1="0" y2="0">
          {veil.map(stop => <Stop key={stop.at} offset={stop.at} stopColor={mist} stopOpacity={stop.opacity} />)}
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={'url(#' + id + ')'} />
    </Svg>
  </>;
}

function Option({ variant, choose }: { variant: Direction; choose(): void }) {
  const { width, fontScale } = useWindowDimensions();
  const fullText = width < 365 || fontScale > 1.15;
  const harbor = variant === 'harbor';
  const name = harbor ? 'Harbor' : 'Tempo';
  const description = harbor ? 'One guided session at a time.' : 'Build a rhythm for your week.';
  const p = palettes[variant];
  return <Appearance value={{ variant, large: false }}>
    <Pressable accessibilityRole="button" accessibilityLabel={'Open ' + name} accessibilityHint={description}
      onPress={choose} testID={'choose-' + variant} style={({ pressed }) => [s.option, pressed && s.pressed]}>
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        style={[s.shade, fullText && s.quietArt]}>
        {harbor ? <HarborCover /> : <View style={s.loop}><Bands days={3} quiet /></View>}
      </View>
      <View style={s.optionContent}>
        <View style={[!fullText && s.chooserText, s.close]}>
          <Copy variant="hero">{name}</Copy>
          {/* Non-breaking spaces keep the closing phrase together when the line wraps beside the art. */}
          <Copy variant="label">{description.replace(/ (\S+) (\S+)$/, '\u00a0$1\u00a0$2')}</Copy>
        </View>
        <View style={[s.icon, { backgroundColor: p.action }]}><Icon name="arrow" color={p.white} /></View>
      </View>
    </Pressable>
  </Appearance>;
}

export function Journeys({ launch, onExit, exitLabel = 'Back to sign in' }: {
  launch: Launch; onExit?: () => void; exitLabel?: string;
}) {
  const [variant, choose] = useState(launch.variant);
  const [scenario, setScenario] = useState(launch.scenario);
  const [seed] = useState(() => previewSeed(launch.screen));
  // In the offline comparison the outer toolbar owns switching. Swapping a
  // frame here could mount two independent writers for the same sample.
  const back = launch.embedded ? undefined : () => choose(null);
  if (variant && !launch.local) return <AccountHome variant={variant} />;
  if (variant) return <SampleHome variant={variant} scenario={scenario} seed={variant === 'tempo' ? seed : undefined}
    recover={state => <ProfileRecovery state={state} back={back} variant={variant} />}
    render={(data, temporary) => <JourneyView data={data} compare={back} temporary={temporary} opening={variant === 'tempo' ? launch.screen : undefined} />} />;
  return <SafeAreaView style={[s.fill, s.chooser]}>
    <ScrollView contentContainerStyle={s.starter}>
      <View style={s.pair}>
        <Text style={s.brand} accessibilityRole="header">Form</Text>
        {onExit && <Link label={exitLabel} onPress={onExit} />}
      </View>
      <View style={s.close}>
        <Copy variant="title">Choose your pace.</Copy>
        <Copy muted>{launch.local ? 'Try both designs with separate samples on this device.' :
          'Both designs open the same Form account and training history.'}</Copy>
      </View>
      {launch.local && <View style={s.wrap}>
        <Choice label="First visit" selected={scenario === 'fresh'} onPress={() => setScenario('fresh')} />
        <Choice label="Sample week" selected={scenario === 'week'} onPress={() => setScenario('week')} />
      </View>}
      <Option variant="harbor" choose={() => choose('harbor')} />
      <Option variant="tempo" choose={() => choose('tempo')} />
      {launch.local && <Copy variant="note" muted>Use Settings to switch designs or restart a sample. No account is connected.</Copy>}
    </ScrollView>
  </SafeAreaView>;
}
