// What the coach says in a walk-through: its own sentences, never the written cues read aloud. One line for each written cue,
// with the same meaning, and nothing that the cue does not say.
import { cuesFor } from '../../../core/facts';
import type { Facts } from '../../../core/types';
import type { Step } from './session';

export type Script = { open: string; /** By the written cue, word for word. */ lines: Record<string, string>; close: string };
export const scripts: Record<string, Script> = {
  'goblet-squat': {
    open: 'Okay, let’s go through your goblet squat together. Get set with your weight, and I’ll talk you down.',
    lines: {
      'Sit back as if you’re finding a chair.': 'As you go down, picture a chair behind you and let yourself sit back into it.',
      'Keep your heels on the floor.': 'While you’re down there, your heels should stay on the floor the whole time.',
      'Keep the weight near your chest.': 'And all the way down and up, hold that weight in close to your chest.',
    },
    close: 'That’s your goblet squat. Start whenever you’re ready.',
  },
  'supported-row': {
    open: 'All right, let’s go through the supported row. Get yourself settled, and we’ll take it a step at a time.',
    lines: {
      'Draw your elbow toward your hip.': 'When you pull, think about bringing your elbow back toward your hip.',
      'Keep your torso still.': 'Only your arm is working here, so try not to let your body move with it.',
      'Lower the weight slowly.': 'Then take your time letting the weight back down.',
    },
    close: 'That’s the whole row. Go ahead when you feel set.',
  },
  'incline-push-up': {
    open: 'Let’s go through the incline push-up. Put your hands on the bench, and I’ll take you from there.',
    lines: {
      'Move as one piece.': 'The main thing is that your whole body moves together, all in one piece.',
      'Bring your chest to the bench.': 'On the way down, it’s your chest that should be heading for the bench.',
      'Press the bench away.': 'To come back up, imagine you’re pushing the bench away from you.',
    },
    close: 'And that’s one push-up. Begin when you’re ready.',
  },
  'dumbbell-hinge': {
    open: 'Okay, this one is the dumbbell hinge. Stand with your weights, and we’ll go through it together.',
    lines: {
      'Reach back with your hips.': 'You’re going to start by sending your hips back behind you.',
      'Keep the weights close.': 'As you lean over, let the weights stay close to you the whole way.',
      'Keep your neck in line with your back.': 'And don’t lift your head to look up, so your neck stays in one line with your back.',
    },
    close: 'That’s all there is to it. Start when you’re ready.',
  },
  'dead-bug': {
    open: 'Let’s go through the dead bug. Lie on your back and get comfortable, and then we’ll start.',
    lines: {
      'Reach long and low.': 'When you reach out, go for far away and close to the floor, not up high.',
      'Keep your ribs still.': 'While you’re reaching, your ribs should stay right where they are.',
      'Breathe out as you reach.': 'And let your breath out each time you reach away.',
    },
    close: 'That’s your dead bug. Take it at your own pace.',
  },
  'split-squat': {
    open: 'Okay, let’s go through the split squat. Step into place, one foot in front, and I’ll talk you through it.',
    lines: {
      'Sink straight down.': 'You’re not stepping forward on this one, so just let yourself drop straight down.',
      'Keep your front heel grounded.': 'As you go down and come up, your front heel stays on the floor.',
      'Give your feet space for balance.': 'If you feel wobbly, set your feet a little wider apart so you have room to balance.',
    },
    close: 'That’s your split squat. Go ahead when you feel steady.',
  },
  'floor-press': {
    open: 'All right, this is the floor press. Lie down with your weights, and we’ll go through it.',
    lines: {
      'Stack wrists over elbows.': 'Before you press, check that each wrist is right above its elbow.',
      'Press straight up.': 'From there, push the weights straight up toward the ceiling.',
      'Touch down softly.': 'When you come back down, let your arms meet the floor gently.',
    },
    close: 'That’s the floor press. Start whenever you like.',
  },
  'glute-bridge': {
    open: 'Let’s go through the glute bridge. Lie on your back with your knees bent, and we’ll begin.',
    lines: {
      'Push the floor away.': 'To lift your hips, press through your feet as if you were pushing the floor away from you.',
      'Pause with your hips lifted.': 'Once your hips are up, stay there for a moment before you come down.',
      'Keep your ribs settled.': 'And while you’re up there, let your ribs stay down instead of popping up.',
    },
    close: 'That’s your bridge. Begin when you’re ready.',
  },
  'calf-raise': {
    open: 'Okay, calf raises. Stand tall, and I’ll go through it with you.',
    lines: {
      'Rise straight up.': 'You’re going to come up onto your toes, and you want to go straight up, not forward.',
      'Pause at the top.': 'When you get to the top, hold it there for a moment.',
      'Lower with control.': 'Then bring your heels down slowly, without letting them drop.',
    },
    close: 'That’s a calf raise. Start when you’re ready.',
  },
  'forearm-plank': {
    open: 'All right, let’s set up your plank. Come down onto your forearms, and I’ll take you through it.',
    lines: {
      'Press down through both forearms.': 'First, push both of your forearms down into the floor.',
      'Keep breathing.': 'It’s easy to hold your breath here, so remember to breathe the whole time.',
      'Keep your hips steady.': 'And try to hold your hips in one place, without letting them move around.',
    },
    close: 'That’s your plank. I’ll call out the time as you go.',
  },
  'overhead-press': {
    open: 'Let’s go through the overhead press. Bring your weights up to your shoulders, and we’ll start.',
    lines: {
      'Keep your ribs over your hips.': 'Before you press, line yourself up so your ribs are right above your hips.',
      'Reach straight up.': 'Now when you press, send your hands straight up toward the ceiling.',
      'Keep wrists steady.': 'And as the weights go up and down, don’t let your wrists bend.',
    },
    close: 'That’s your press. Go when you’re ready.',
  },
  'bent-over-row': {
    open: 'Okay, this is the bent-over row. Lean over with your weights, and I’ll talk you through it.',
    lines: {
      'Draw your elbows toward your hips.': 'When you pull the weights up, aim your elbows back toward your hips.',
      'Keep your back long and still.': 'Your back stays long the whole time, and it doesn’t move while you pull.',
      'Lower the weights slowly.': 'Then let the weights down nice and slowly.',
    },
    close: 'That’s the whole row. Begin when you feel set.',
  },
  'step-up': {
    open: 'Let’s go through the step-up. Put one foot on the step, and we’ll go from there.',
    lines: {
      'Press through your whole foot.': 'As you step up, push through all of your foot, from the heel to the toes.',
      'Stand tall at the top.': 'When you get up there, stand all the way up before you come down.',
      'Step down quietly.': 'And see if you can come down so softly that you can’t hear your foot land.',
    },
    close: 'That’s a step-up. Start when you’re ready.',
  },
  'bird-dog': {
    open: 'All right, let’s go through the bird dog. Come onto your hands and knees, and I’ll take you through it.',
    lines: {
      'Reach long before you reach high.': 'When you reach out, think about getting longer first, and only then about lifting.',
      'Keep your back level.': 'Your back should stay flat and even, like a table.',
      'Move slowly between sides.': 'And when you change sides, there’s no rush at all.',
    },
    close: 'That’s your bird dog. Take your time with it.',
  },
  'hip-hinge': {
    open: 'Okay, let’s go through the hip hinge. Stand up tall, and we’ll start from there.',
    lines: {
      'Reach back with your hips.': 'You begin by sending your hips back behind you.',
      'Keep your back long.': 'As you lean forward, your back stays nice and long.',
      'Knees soft, and quite still.': 'Your knees can have a little bend in them, but they shouldn’t move much.',
    },
    close: 'That’s the hinge. Go ahead when you’re ready.',
  },
  'wall-push-up': {
    open: 'Let’s go through the wall push-up. Put your hands on the wall, and I’ll talk you through it.',
    lines: {
      'Move from head to heels together.': 'Your whole body goes in and out as one, all the way from your head to your heels.',
      'Keep your shoulders relaxed.': 'While you do that, let your shoulders stay loose.',
      'Press evenly through both hands.': 'And when you push back out, use both hands the same amount.',
    },
    close: 'That’s a wall push-up. Begin whenever you like.',
  },
  'single-leg-sit': {
    open: 'Okay, this one is sitting and standing on one leg. Take a seat, and we’ll go through it.',
    lines: {
      'Lean forward before you rise.': 'Before you stand up, bring yourself forward a little.',
      'Let your knee follow your toes.': 'As you come up, your knee should point the same way as your toes.',
      'Take your time on the way down.': 'And when you sit back down, go slowly.',
    },
    close: 'That’s the whole thing. Start when you feel steady.',
  },
};
/** Every step of a walk-through, or null when one of the cues has no line yet. It never falls back to reading a cue. */
export function walkFor(f: Pick<Facts, 'cues'>, id: string): Step[] | null {
  const script = scripts[id], shown = cuesFor(f, id).filter((x) => !x.hidden); if (!script || !shown.length) return null;
  const steps = shown.map((x): Step | null => (script.lines[x.text] ? { cue: x.text, words: script.lines[x.text] } : x.own ? { cue: x.text, words: `And the one you wrote for yourself: ${x.text}` } : null));
  return steps.every((x): x is Step => !!x) ? [{ cue: null, words: script.open }, ...steps, { cue: null, words: script.close }] : null;
}
