import React, { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';
import * as Speech from 'expo-speech';
import { Ask } from '../ask/Ask';
import { useHost, useNav } from '../nav';
import { Chip, TextLink } from '../paper/controls';
import { Cutout } from '../paper/Cutout';
import { Icon, type Glyph } from '../paper/Icon';
import { native, Snip, Tap } from '../paper/motion';
import type { Shape } from '../paper/shapes';
import { Torn } from '../paper/Torn';
import { useCalm, useSkin, Words } from '../theme';
import { Page } from './Page';
import { g } from './page.tokens';
import { sampleSizes, travel, z } from './settings.tokens';

function Toggle({ label, about, icon, shape, color, value, change }: {
  label: string; about: string; icon: Glyph; shape: Shape; color: string; value: boolean; change(next: boolean): void;
}) {
  const skin = useSkin();
  const calm = useCalm();
  const slide = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => {
    if (calm) { slide.setValue(value ? 1 : 0); return; }
    const move = Animated.spring(slide, { toValue: value ? 1 : 0, stiffness: 300, damping: 17, mass: 0.8, useNativeDriver: native, isInteraction: false });
    move.start();
    return () => move.stop();
  }, [value, calm, slide]);
  return <Tap label={`${label}. ${about}`} role="switch" state={{ checked: value }} onPress={() => change(!value)} lift={0.4}>
    <View style={z.toggle}>
      <View style={z.art}><Cutout flat shape={shape} color={color} style={g.paper} /><Icon name={icon} color={skin.ink} size={23} /></View>
      <View style={z.words}><Words as="label">{label}</Words><Words as="small" soft>{about}</Words></View>
      <View style={z.track}>
        <Cutout flat shape="pill" color={value ? skin.action : skin.line} style={z.trackPaper} />
        <Animated.View style={[z.knob, { transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [0, travel] }) },
          { rotate: slide.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '110deg'] }) }] }]}>
          <Cutout shape="seed" color={skin.page} style={g.paper} />
        </Animated.View>
      </View>
    </View>
  </Tap>;
}

export function Settings({ reset }: { reset(): void }) {
  const { prefs, setPrefs } = useHost();
  const nav = useNav();
  const skin = useSkin();
  const p = skin.papers;
  return <Page title="Settings" back>
    <View style={z.lead}>
      <Torn edge="b" color={skin.sunPale} style={z.leadPaper} />
      <Words as="heading">Text that suits your eyes</Words>
      <View style={z.sizes} accessibilityRole="radiogroup">{(['Regular', 'Larger', 'Largest'] as const).map((label, i) => {
        const on = prefs.textSize === i;
        return <Tap key={label} label={label + ' text'} role="radio" state={{ checked: on, selected: on }} style={z.size} onPress={() => setPrefs({ textSize: i as 0 | 1 | 2 })}>
          <View style={z.sizeInner}>
            <Cutout shape={(['dot', 'tab', 'pebble'] as const)[i]} color={on ? skin.sun : skin.page} style={g.paper} />
            <Words as="title" style={{ fontSize: sampleSizes[i], lineHeight: sampleSizes[i] * 1.2 }}>Aa</Words>
            <Snip count={on ? 1 : 0} />
          </View>
        </Tap>;
      })}</View>
      <Words soft>{['Regular', 'Larger', 'Largest'][prefs.textSize]}. Changes everywhere, right away.</Words>
    </View>
    <Toggle label="Calmer screens" about="People hold still and paper stops swinging" icon="body" shape="pebble" color={p.back.sheet} value={prefs.calm} change={calm => setPrefs({ calm })} />
    <Toggle label="Question marks" about="Small notes that explain a word" icon="learn" shape="clover" color={p.chest.sheet} value={prefs.notes} change={notes => setPrefs({ notes })} />
    <Toggle label="Spoken cues" about="Hear a reminder as each set begins" icon="sound" shape="seed" color={p.middle.sheet} value={prefs.spoken} change={spoken => { setPrefs({ spoken }); if (spoken) Speech.speak('Stand tall, and take your time.', { rate: 0.95 }); else void Speech.stop(); }} />
    <View style={g.block}>
      <View style={g.row}><Words as="heading">Rest between sets</Words><Ask topic="rest" /></View>
      <View style={g.wrap}>{[30, 45, 60, 90, 120].map(rest => <Chip key={rest} label={rest < 120 ? `${rest} sec` : '2 min'} selected={prefs.rest === rest} onPress={() => setPrefs({ rest })} />)}</View>
    </View>
    <View style={g.block}>
      <Words as="heading">Weights in</Words>
      <View style={g.wrap}><Chip label="Pounds" selected={prefs.unit === 'lb'} onPress={() => setPrefs({ unit: 'lb' })} /><Chip label="Kilograms" selected={prefs.unit === 'kg'} onPress={() => setPrefs({ unit: 'kg' })} /></View>
    </View>
    <View style={g.block}>
      <TextLink icon="learn" label="Why movement matters" onPress={() => nav.go({ screen: 'learn', id: 'quick' })} />
      <TextLink icon="turn" label="Start this sample again" onPress={() => { reset(); nav.say('Fresh start. The sample is back to day one.'); }} />
    </View>
  </Page>;
}
