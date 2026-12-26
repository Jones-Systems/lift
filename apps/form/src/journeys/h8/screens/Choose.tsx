import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { AppContext, useApp, useTheme } from '../app';
import { Icon } from '../parts/Icon';
import { shadow } from '../parts/paint';
import { Button, Page, T, Tap } from '../parts/ui';
import { base, type Look } from '../theme.tokens';
import { choose as s, clinical } from './choose.tokens';
import { Today } from './Today';

/** The real Today page, made small. What you see is what you get. */
function Sample({ look, width }: { look: Look; width: number }) {
  const app = useApp();
  const scale = width / s.page.width;
  return <View aria-hidden pointerEvents="none" style={[base.clip, base.cover]}>
    <View style={[s.page, { transform: [{ scale }] }]}>
      <AppContext.Provider value={{ ...app, calm: true, current: false, state: { ...app.state, settings: { ...app.state.settings, look, lettering: 'match', textSize: 'standard' } } }}>
        <Today />
      </AppContext.Provider>
    </View>
  </View>;
}

export const versions: Record<Look, { name: string; line: string; more: string }> = {
  composed: { name: 'Composed', line: 'Warm, settled and a little more formal.', more: 'Brown ink, graceful lettering and pages that turn. It asks once before anything that matters.' },
  friendly: { name: 'Friendly', line: 'Soft, green and easygoing.', more: 'Rounded shapes, sun and pale blue, and livelier movement.' },
};

/** Chosen by looking, not by describing yourself. */
export function Choose() {
  const { state: { settings, live }, flip, back, canBack, go } = useApp();
  const { c, composed, shape } = useTheme();
  const [picked, pick] = useState<Look>(settings.look);
  const [width, measure] = useState(0);
  const done = () => { if (canBack) back(); else go('today'); };
  return <Page back={canBack} title={canBack ? 'Version' : undefined}
    footer={<Button label={'Use ' + versions[picked].name} testID="use-version" onPress={() => { if (picked !== settings.look) flip(picked); done(); }} />}>
    <T role="title" accessibilityRole="header">Which page feels like yours?</T>
    <T tone="soft" style={s.intro}>The same Thursday, set in two ways.{live ? ' Your workout carries on.' : ''}</T>
    <View style={s.pair} role="radiogroup" aria-label="Version">
      {(['composed', 'friendly'] as const).map(look => {
        const on = picked === look;
        return <View key={look} style={base.fill}>
          <Tap role="radio" checked={on} label={versions[look].name + '. ' + versions[look].line} onPress={() => pick(look)} testID={'choose-' + look}>
            <View onLayout={e => measure(e.nativeEvent.layout.width)} style={[s.frame, shape.small, { borderColor: on ? c.action : c.edge }, on && s.frameOn, shadow(on ? '0 10px 26px #2B1D1340' : '0 3px 10px #2B1D131F')]}>
              {width > 0 && <Sample look={look} width={width} />}
              {on && <View style={[s.tick, { backgroundColor: c.action }]}><Icon name="check" color={c.onAction} size={21} weight={2.6} /></View>}
            </View>
            <T role={composed ? 'heading' : 'subheading'} style={s.name}>{versions[look].name}</T>
            <T role="note" tone="soft">{versions[look].line}</T>
          </Tap>
        </View>;
      })}
    </View>
    <T style={s.more}>{versions[picked].more}</T>
    <View style={s.other} accessible aria-label="Clinical. Steel blue and white, exact and spare. It comes from another design and cannot be opened here.">
      <View style={[s.plate, { backgroundColor: clinical.page }]} aria-hidden>
        <View style={[s.plateTop, { backgroundColor: clinical.steel }]} />
        <Svg width={56} height={30} viewBox="0 0 56 30"><Path d="M2 26 14 19 26 21 38 9 54 4" stroke={clinical.steel} strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>
      </View>
      <View style={base.grow}>
        <T role="label">Clinical</T>
        <T role="note" tone="soft">Steel blue and white, exact and spare. It comes from another design, so it is not open here.</T>
      </View>
    </View>
  </Page>;
}
