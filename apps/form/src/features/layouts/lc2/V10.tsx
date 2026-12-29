// 10. The note over the movement as a design: warm stone from edge to edge, the figure at full height, and words on frosted glass.
// The glass rises when you want to read and settles when you want to look.
import { useState } from 'react';
import { Platform, View } from 'react-native';
import { Figure } from './Figure';
import { moveNames, person } from './data';
import { CareSheet } from './shared';
import { size, space } from './tokens';
import { Box, Button, Changed, Choice, Enter, Glyph, Letter, Plain, Round, Tabs, Tap, useFrame, useRoom, useScreen, useStoreNow, W } from './ui';
import { KeptInWorkout, useNotes } from './V3';

export function V10({ state }: { state: string }) {
  const { look } = useFrame(), s = useStoreNow(), n = useNotes(), { short, big } = useRoom(), [open, setOpen] = useState(state !== 'start' || short), [care, setCare] = useState(false), [work, setWork] = useState(false), [cover, setCover] = useState(220), [top, setTop] = useState(104), note = n.note, kept = !!note && s.kept.includes(note.id);
  useScreen(`${note?.id ?? 'none'}-${open}`);
  if (work) return <KeptInWorkout onBack={() => setWork(false)} />;
  return <View style={{ flex: 1, backgroundColor: look.page }}><View style={{ flex: 1 }}>
    <Figure move={n.move} plays={n.plays} yaw={n.move === 'push-up' ? 0.9 : 0.75} over={top} under={open ? Math.min(cover, 460) + 12 : cover + 24} label={`3D figure standing ready for a ${moveNames[n.move].toLowerCase()}, bodyweight.`} />
    <View onLayout={(e) => setTop(e.nativeEvent.layout.height)}><Box row between px={24} pt={short ? size.topShort : size.topTall} gap={8}><Box row wrap gap={8} f={1}>{(['reverse-lunge', 'push-up'] as const).map((m) => <Choice key={m} id={`move-${m}`} role="tab" text={moveNames[m]} on={n.move === m} onPress={() => n.choose(m)} />)}</Box><Round id="play" name="play" label="Show the movement once" onPress={n.play} /></Box></View>
    <View onLayout={(e) => setCover(e.nativeEvent.layout.height)} style={[{ position: 'absolute', left: space.s12, right: space.s12, bottom: space.s12, maxHeight: big ? '66%' : '78%', overflow: 'scroll', borderRadius: look.radius, backgroundColor: look.panel, boxShadow: look.shadow, padding: space.s22, paddingTop: space.s8 }, Platform.OS === 'web' ? ({ backdropFilter: size.glass } as object) : null]}>
      {note ? <><Tap id="glass" open={open} label={open ? 'Make the note smaller' : 'Read the note'} onPress={() => setOpen(!open)} row center gap={12} py={8}><Letter who={note.from} s={44} /><Box f={1}><W k="strong">{person(note.from).name}, {person(note.from).age}</W><W k="small" soft>{note.why}</W></Box><Glyph name={open ? 'chevron-down' : 'chevron-up'} c={look.accent} /></Tap>
        <Enter id={`${note.id}`}><Box gap={12}><W k="heading">{note.short}</W>{open ? <><W k="lead">{note.text}</W><Changed where="note" /><Box row center gap={10}><Button id="keep" f={1} quiet={kept} text={kept ? 'Remove this note' : 'Keep this note'} onPress={() => n.keep(note)} /><Round id="note-next" name="chevron-right" label="The next note" onPress={() => n.step(1)} /></Box>
          <Box row between wrap>{kept ? <Plain id="see-workout" text="See it in the workout" onPress={() => setWork(true)} /> : <W k="small" soft style={{ paddingTop: space.s12 }}>Note {n.at + 1} of {n.list.length}</W>}<Plain id="note-care" text="Report" label={`Report or stop seeing ${person(note.from).name}`} onPress={() => setCare(true)} /></Box></> : <Button id="read" text={`Read ${person(note.from).name}’s note`} onPress={() => setOpen(true)} />}</Box></Enter></> : <Box pt={14} gap={10}><W k="heading">There are no more notes for this movement.</W><Changed where="note" /></Box>}
    </View></View><Tabs />{care && note ? <CareSheet about={note.from} where="note" onClose={() => setCare(false)} /> : null}</View>;
}
