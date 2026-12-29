import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, View } from 'react-native';
import * as Speech from 'expo-speech';
import { Ask } from '../ask/Ask';
import type { Prefs } from '../contract';
import { weigh } from '../data/weight';
import { useHost, useNav } from '../nav';
import { Choice } from '../paper/Choice';
import { Changed, useChange } from '../paper/Changed';
import { Button, TextLink } from '../paper/controls';
import { glide, native, Tap, Tick } from '../paper/motion';
import { useCalm, useSkin, useTextScale, Words } from '../theme';
import { Prose, Reveal } from './learnParts';
import { Page } from './Page';
import { travel, z } from './settings.tokens';

type Key = keyof Prefs;
/** What was changed last, said under the control that changed it, with the way back. */
type Last = ReturnType<typeof useChange> & { key: Key | null };

/** The line under a setting: what it does now, or what just changed. The room is the same for both, so nothing below moves. */
function Under({ it, last, children }: { it: Key; last: Last; children: string }) {
  return <View style={z.under}>{last.key === it && last.change ? <Changed {...last} /> : <Words as="small" soft>{children}</Words>}</View>;
}

function Toggle({ it, label, value, change, about, last, after }: { it: Key; label: string; value: boolean; change(next: boolean): void; about: string; last: Last; after?: ReactNode }) {
  const skin = useSkin();
  const calm = useCalm();
  const slide = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => {
    if (calm) { slide.setValue(value ? 1 : 0); return; }
    const move = Animated.timing(slide, { toValue: value ? 1 : 0, duration: 260, easing: glide, useNativeDriver: native, isInteraction: false });
    move.start();
    return () => move.stop();
  }, [value, calm, slide]);
  return <View>
    <Tap label={label} hint={about} role="switch" state={{ checked: value }} onPress={() => change(!value)} lift={0.3}>
      <View style={z.toggle}>
        <Words as="label" style={z.words}>{label}</Words>
        <View style={[z.track, { backgroundColor: value ? skin.action : skin.idle }]}>
          <Animated.View style={[z.knob, { backgroundColor: skin.surface, transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [0, travel] }) }] }]}>
            {value && <Tick color={skin.action} size={18} />}
          </Animated.View>
        </View>
      </View>
    </Tap>
    <Under it={it} last={last}>{about}</Under>
    {after}
  </View>;
}
const sizes = [{ id: 0, label: 'Regular' }, { id: 1, label: 'Larger' }, { id: 2, label: 'Largest' }] as const;
const rests = [30, 45, 60, 90, 120].map(id => ({ id, label: id < 120 ? `${id} s` : '2 min', say: id < 120 ? `${id} seconds` : '2 minutes' }));
const units = [{ id: 'lb', label: 'Pounds' }, { id: 'kg', label: 'Kilograms' }] as const;
const reminder = 'Stand tall, and take your time.';

export function Settings({ reset }: { reset(): void }) {
  const { prefs, setPrefs } = useHost();
  const nav = useNav();
  const skin = useSkin();
  const calm = useCalm();
  const roomy = useTextScale() < 1.2;
  const say = useChange();
  const [key, setKey] = useState<Key | null>(null);
  const last: Last = { ...say, key };
  const [sure, setSure] = useState(false);
  const ask = useRef<View>(null);
  // The coach button steps aside while an Undo is on offer, so it can't sit on top of it.
  const offering = !!say.change;
  const { busy } = nav;
  useEffect(() => { busy(offering); return () => busy(false); }, [offering, busy]);
  useEffect(() => {
    if (!sure) return;
    // In a browser the question moves up from behind the bar once it has opened.
    const timer = setTimeout(() => (ask.current as unknown as { scrollIntoView?(how: object): void } | null)?.scrollIntoView?.({ block: 'center', behavior: calm ? 'auto' : 'smooth' }), calm ? 0 : 380);
    return () => clearTimeout(timer);
  }, [sure, calm]);
  const change = (it: Key, patch: Partial<Prefs>, text: string) => {
    const was = { [it]: prefs[it] } as Partial<Prefs>;
    setPrefs(patch);
    setKey(it);
    say.say(text, () => { if (it === 'spoken') void Speech.stop(); setPrefs(was); });
  };
  const speak = () => { void Speech.stop(); Speech.speak(reminder, { rate: 0.95 }); };
  const rest = rests.find(r => r.id === prefs.rest)?.say ?? `${prefs.rest} seconds`;
  return <Page title="Settings" back>
    <View style={[z.size, { backgroundColor: skin.surface }]}>
      <Words as="heading">Text size</Words>
      <Prose>Sit back as if you’re finding a chair, then press the floor away.</Prose>
      <Choice label="Text size" fill={roomy} options={sizes} value={prefs.textSize} onChange={textSize => { if (textSize !== prefs.textSize) change('textSize', { textSize }, `${sizes[textSize].label} text everywhere`); }} />
      <Under it="textSize" last={last}>{`${sizes[prefs.textSize].label} text, everywhere in the app.`}</Under>
    </View>

    <View style={z.groupFirst}>
      <Toggle label="Calmer screens" value={prefs.calm} it="calm" last={last} change={next => change('calm', { calm: next }, next ? 'Screens hold still now' : 'People move again')}
        about={prefs.calm ? 'People hold still, and pages change without movement.' : calm ? 'Your device already asks for less movement, so screens stay calm.' : 'People move as they show each exercise.'} />
      <Toggle label="Question marks" value={prefs.notes} it="notes" last={last} change={notes => change('notes', { notes }, notes ? 'Question marks are back' : 'Question marks are hidden')}
        about={prefs.notes ? 'Small ? buttons explain a word where it’s used.' : 'The small ? buttons are hidden.'} />
    </View>

    <View style={z.group}>
      <Words as="title">During a workout</Words>
      <View style={z.one}>
        <View style={z.groupHead}><Words as="label">Rest between sets</Words><Ask topic="rest" /></View>
        <Choice label="Rest between sets" fill={roomy} options={rests} value={prefs.rest} onChange={next => { if (next !== prefs.rest) change('rest', { rest: next }, `Rest is now ${rests.find(r => r.id === next)?.say}`); }} />
        <Under it="rest" last={last}>{`${rest[0].toUpperCase()}${rest.slice(1)} after each set, or longer whenever you like.`}</Under>
      </View>
      <View style={z.one}>
        <Words as="label">Weights in</Words>
        <Choice label="Weights in" fill={roomy} options={units} value={prefs.unit} onChange={unit => { if (unit !== prefs.unit) change('unit', { unit }, `Weights are now in ${unit === 'lb' ? 'pounds' : 'kilograms'}`); }} />
        <Under it="unit" last={last}>{`A 20-pound dumbbell shows as ${weigh(20, prefs.unit)}.`}</Under>
      </View>
      <Toggle label="Spoken cues" value={prefs.spoken} it="spoken" last={last} change={spoken => { change('spoken', { spoken }, spoken ? 'Cues will be spoken' : 'Cues are silent'); if (spoken) speak(); else void Speech.stop(); }}
        about={prefs.spoken ? 'You hear a reminder as each set begins.' : 'Sets begin quietly.'}
        after={<Reveal open={prefs.spoken}><TextLink icon="sound" label="Hear an example" onPress={speak} /></Reveal>} />
    </View>

    <View style={z.group}>
      <Words as="title">About this app</Words>
      <View>
        <TextLink icon="learn" label="Why movement matters" onPress={() => nav.go({ screen: 'learn', id: 'quick' })} />
        <TextLink icon="turn" label="Start this sample again" onPress={() => setSure(true)} />
      </View>
      <Reveal open={sure}><View ref={ask} style={[z.sure, { backgroundColor: skin.sunPale }]}>
        <Words as="heading">Start again from the first day?</Words>
        <Words>This clears favourites, places in articles, ticks, settings and any changes to workouts on this device. It can’t be undone.</Words>
        <View style={z.sureKeys}>
          <Button label="Start again" onPress={() => { setSure(false); say.clear(); reset(); nav.say('The sample is back to its first day.'); }} />
          <Button quiet label="Keep my changes" onPress={() => setSure(false)} />
        </View>
      </View></Reveal>
    </View>
    <View style={z.figure}><Words as="small" soft>About the figure: Muscle map adapted from BodyParts3D, © The Database Center for Life Science, CC BY 4.0. Body based on Blender Studio’s Human Base Meshes, CC0.</Words></View>
  </Page>;
}
