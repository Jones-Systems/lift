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
      'Keep your torso still.': 'While your arm moves, the rest of you stays right where it is.',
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
      'Keep your neck in line with your back.': 'And let your neck carry on in the same line as your back.',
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
      'Sink straight down.': 'You’re not stepping forward on this one, so just let yourself go straight down.',
      'Keep your front heel grounded.': 'As you go down and come up, your front heel stays on the floor.',
      'Give your feet space for balance.': 'And leave some space between your feet, so it’s easier to balance.',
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
      'Keep wrists steady.': 'And hold your wrists nice and steady as the weights go up and down.',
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
      'Keep your back level.': 'The whole time, your back should stay level, like a table.',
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
  'sit-to-stand': {
    open: 'Okay, let’s go through sit to stand. Take a seat, and we’ll go from there.',
    lines: {
      'Lean forward before you rise.': 'To begin, bring yourself forward before you start to come up.',
      'Press the floor away.': 'Then stand up by pushing down into the floor, as if you’re moving it away from you.',
      'Land on the seat softly.': 'And when you sit back down, try to touch the seat as gently as you can.',
    },
    close: 'That’s sit to stand. Start whenever you’re ready.',
  },
  'bodyweight-squat': {
    open: 'Let’s go through the bodyweight squat. Get yourself set, and I’ll talk you through it.',
    lines: {
      'Keep your whole foot grounded.': 'All the way through, your whole foot should stay on the floor.',
      'Let your knees follow your toes.': 'As you bend, your knees should go the same way your toes are pointing.',
      'Stand tall to finish.': 'Then come all the way back up until you’re standing nice and tall.',
    },
    close: 'That’s your squat. Go ahead when you’re ready.',
  },
  'wall-sit': {
    open: 'Okay, this one is the wall sit. Get your back against the wall, and we’ll go through it.',
    lines: {
      'Let the wall hold your back.': 'You can rest your back on the wall and let it do that part for you.',
      'Keep breathing.': 'While you’re holding, don’t forget to breathe.',
      'Slide up a little when it gets tough.': 'And if it starts to feel like too much, just slide up the wall a bit.',
    },
    close: 'That’s the wall sit. Begin whenever you like.',
  },
  'reverse-lunge': {
    open: 'All right, let’s go through the reverse lunge. Stand up tall, and we’ll take it in order.',
    lines: {
      'Step back, then sink.': 'You take your step back first, and only then do you go down.',
      'Keep your weight over your front foot.': 'While you’re down there, most of you should be over the foot in front.',
      'Stand tall before the next one.': 'Then come all the way up and get tall again before you do another.',
    },
    close: 'That’s a reverse lunge. Start when you feel set.',
  },
  'single-leg-calf-raise': {
    open: 'Let’s go through the single-leg calf raise. Get steady on one foot, and I’ll take you from there.',
    lines: {
      'Rise straight up.': 'When you come up, think about going right up toward the ceiling.',
      'Press through your big toe.': 'As you get higher, push down into the floor with your big toe.',
      'Take your time on the way down.': 'And then there’s no hurry at all as you lower.',
    },
    close: 'That’s it for the calf raise. Go ahead when you’re steady.',
  },
  'single-leg-squat': {
    open: 'Okay, let’s go through the single-leg squat. Get your balance first, and then we’ll start.',
    lines: {
      'Keep your heel down.': 'The heel you’re standing on should stay on the floor the whole time.',
      'Let your knee follow your toes.': 'As you bend, your knee should point the same way as your toes.',
      'Only go as low as you can come back from.': 'And how deep you go is up to you, as long as you can get back up from there.',
    },
    close: 'That’s the whole movement. Start when you feel steady.',
  },
  'single-leg-deadlift': {
    open: 'All right, this is the single-leg deadlift. Find your balance, and we’ll go through it.',
    lines: {
      'Tip forward from the hips as one leg rises.': 'You lean forward by bending at your hips, and one leg comes up behind you as you go.',
      'Point your belt buckle at the floor.': 'While you’re leaning, imagine your belt buckle is facing straight down at the floor.',
      'Reach long through your back heel.': 'And with the leg that’s behind you, push that heel away so you feel long.',
    },
    close: 'That’s the single-leg deadlift. Take it from here when you’re ready.',
  },
  'single-leg-bridge': {
    open: 'Let’s go through the single-leg bridge. Lie down and get comfortable, and then we’ll begin.',
    lines: {
      'Keep your hips level.': 'As you come up, both sides of your hips should stay at the same height.',
      'Press through your heel.': 'The push comes from the heel that’s on the floor.',
      'Lower slowly.': 'And when you come back down, take your time with it.',
    },
    close: 'That’s your bridge. Begin whenever you like.',
  },
  'side-leg-lift': {
    open: 'Okay, let’s go through the side leg lift. Get yourself steady, and I’ll talk you through it.',
    lines: {
      'Stay tall as you lift.': 'When your leg goes out to the side, the rest of you stays nice and tall.',
      'Lead with your heel.': 'Let your heel be the part that goes first.',
      'Small and slow is good.': 'And it doesn’t need to be big or fast, so a little lift is just fine.',
    },
    close: 'That’s the side leg lift. Go ahead when you’re ready.',
  },
  'bridge-march': {
    open: 'All right, let’s go through the bridge march. Get up into your bridge, and we’ll go from there.',
    lines: {
      'Keep your hips level.': 'While your feet take turns, your hips should stay even from side to side.',
      'Put each foot down softly.': 'Each time a foot comes back to the floor, set it down gently.',
      'Rest whenever your hips drop.': 'And if you feel your hips start to sink, that’s your sign to take a break.',
    },
    close: 'That’s the bridge march. Start when you feel set.',
  },
  'knee-push-up': {
    open: 'Let’s go through the knee push-up. Get your hands and knees on the floor, and we’ll start there.',
    lines: {
      'Keep one line from head to knees.': 'From your head down to your knees, you want to stay in one straight line.',
      'Keep your shoulders away from your ears.': 'As you go, don’t let your shoulders creep up toward your ears.',
      'Press the floor away.': 'And to come back up, push the floor away from you.',
    },
    close: 'That’s a knee push-up. Begin whenever you’re ready.',
  },
  'push-up': {
    open: 'Okay, let’s go through the push-up. Get yourself into position, and I’ll talk you through it.',
    lines: {
      'Move as one piece.': 'The main thing is that your whole body goes down and up together.',
      'Keep your shoulders away from your ears.': 'While you’re moving, don’t let your shoulders creep up toward your ears.',
      'Press the floor away.': 'And on the way up, think of it as pushing the floor away from you.',
    },
    close: 'That’s your push-up. Go ahead when you’re ready.',
  },
  'one-arm-push-up': {
    open: 'All right, this is the one-arm push-up. Get yourself set, and we’ll take it a step at a time.',
    lines: {
      'Keep your hips square to the floor.': 'As you go down, try to have your hips facing straight at the floor.',
      'Spread your feet for balance.': 'If you set your feet wide apart, it’s easier to stay balanced.',
      'Move as one piece.': 'And then your whole body goes down and comes up together.',
    },
    close: 'That’s the one-arm push-up. Start when you feel steady.',
  },
  'back-lift': {
    open: 'Let’s go through the back lift. Lie down on your front, and we’ll go from there.',
    lines: {
      'Small and smooth is plenty.': 'You don’t have to come up far, so a small, smooth lift is all you need.',
      'Reach your hands toward your feet.': 'As you come up, let your hands reach back in the direction of your feet.',
      'Keep your neck long.': 'And the whole time, your neck stays nice and long.',
    },
    close: 'That’s the back lift. Begin whenever you like.',
  },
  'reverse-fly': {
    open: 'Okay, let’s go through the reverse fly. Get yourself set with your weights, and we’ll begin.',
    lines: {
      'Open your arms out to the sides.': 'You’re going to take both arms out wide, one to each side.',
      'Keep your elbows soft.': 'As they go out, your elbows can stay a little bent.',
      'Lift with your back, without swinging.': 'And let your back do the lifting, so nothing has to swing.',
    },
    close: 'That’s the reverse fly. Go ahead when you feel set.',
  },
  'long-arm-back-lift': {
    open: 'All right, this is the back lift with long arms. Lie down on your front, and I’ll talk you through it.',
    lines: {
      'Small and smooth is plenty.': 'It only takes a small lift, as long as it’s a smooth one.',
      'Reach long, then lift.': 'First stretch your arms out long, and once they’re there, come up.',
      'Keep your neck long.': 'And while you’re up, your neck stays long too.',
    },
    close: 'That’s the whole thing. Start when you’re ready.',
  },
  'side-raise': {
    open: 'Let’s go through the side raise. Pick up your weights, and we’ll go from there.',
    lines: {
      'Reach out toward the walls.': 'As your arms come up, imagine you’re reaching for the walls on either side of you.',
      'Keep your shoulders away from your ears.': 'While they’re going up, don’t let your shoulders come up with them.',
      'Lower slowly.': 'And then let your arms come down nice and slowly.',
    },
    close: 'That’s your side raise. Begin whenever you’re ready.',
  },
  'hammer-curl': {
    open: 'Okay, let’s go through the hammer curl. Pick up your weights, and I’ll take you from there.',
    lines: {
      'Keep your thumbs on top.': 'You hold these with your thumbs facing up, the way you’d hold a hammer.',
      'Keep your elbows by your sides.': 'When you lift, your elbows stay right there next to you.',
      'Lower the weights slowly.': 'And on the way back down, take your time.',
    },
    close: 'That’s the hammer curl. Go ahead when you’re ready.',
  },
  'bicep-curl': {
    open: 'All right, let’s go through the biceps curl. Pick up your weights, and we’ll start from there.',
    lines: {
      'Keep your elbows by your sides.': 'As the weights come up, your elbows stay close in next to you.',
      'Hold your wrists steady.': 'Your wrists shouldn’t bend while you’re lifting, so hold them still.',
      'Lower the weights slowly.': 'And then bring the weights back down without rushing.',
    },
    close: 'That’s your biceps curl. Start when you feel set.',
  },
  'triceps-kickback': {
    open: 'Let’s go through the triceps kickback. Get yourself set, and we’ll take it in order.',
    lines: {
      'Keep your elbows high and still.': 'Your elbows stay up, and they don’t move while you do this.',
      'Reach back until your arms are long.': 'From there, send your hands back behind you until your arms are straight and long.',
      'Return slowly.': 'And then take your time coming back to where you began.',
    },
    close: 'That’s the kickback. Begin whenever you like.',
  },
  'overhead-triceps': {
    open: 'Okay, this one is the overhead triceps press. Get your weight up overhead, and I’ll talk you through it.',
    lines: {
      'Point your elbows forward.': 'While the weight is up there, your elbows should be facing the front.',
      'Keep your ribs over your hips.': 'Try to have your ribs stay right above your hips the whole time.',
      'Lower slowly behind you.': 'And then let the weight come down behind you, nice and slowly.',
    },
    close: 'That’s the overhead press for your triceps. Go ahead when you’re ready.',
  },
  'standing-march': {
    open: 'All right, let’s go through the standing march. Stand up, and we’ll go from there.',
    lines: {
      'Stand tall on the leg that stays down.': 'One leg is always on the floor, so stay nice and tall on that one.',
      'Lift your knee, keep your chest up.': 'As the other knee comes up, your chest stays up too.',
      'Land softly.': 'And when that foot comes back down, set it down gently.',
    },
    close: 'That’s the march. Start whenever you’re ready.',
  },
  'suitcase-carry': {
    open: 'Let’s go through the suitcase carry. Pick up your weight, and we’ll get going.',
    lines: {
      'Stand as tall as you can.': 'Before you walk and all the while you’re walking, stay as tall as you can manage.',
      'Keep your shoulders level.': 'While you carry it, both of your shoulders should stay at the same height.',
      'Take slow, short steps.': 'And there’s no hurry, so your steps can be small and slow.',
    },
    close: 'That’s the suitcase carry. Set off when you feel steady.',
  },
  'toe-taps': {
    open: 'Okay, let’s go through toe taps. Lie down on your back, and we’ll start there.',
    lines: {
      'Keep your back settled on the floor.': 'The whole time, let your back rest down on the floor and stay there.',
      'Tap as lightly as you can.': 'When your foot comes down, just touch the floor as gently as you’re able.',
      'Breathe out as you lower.': 'And each time a foot goes down, let your breath go out with it.',
    },
    close: 'That’s toe taps. Begin whenever you like.',
  },
  'knee-plank': {
    open: 'All right, let’s go through the knee plank. Get down on your forearms and knees, and I’ll take you from there.',
    lines: {
      'Press down through both forearms.': 'While you’re there, push down into the floor with both of your forearms.',
      'Keep breathing.': 'As you hold it, don’t forget to breathe.',
      'Keep one line from head to knees.': 'And from your head to your knees, try to stay in one straight line.',
    },
    close: 'That’s the knee plank. Start when you feel set.',
  },
  'plank-leg-lift': {
    open: 'Let’s go through the plank leg lift. Get into your plank, and we’ll go from there.',
    lines: {
      'Keep your hips still.': 'As your leg goes up, your hips shouldn’t move at all.',
      'Lift from the back of your hip.': 'The lift should come from behind your hip.',
      'Keep breathing.': 'And don’t hold your breath while you’re doing it.',
    },
    close: 'That’s the plank leg lift. Go ahead when you’re ready.',
  },
};
/** Every step of a walk-through, or null when one of the cues has no line yet. It never falls back to reading a cue. */
export function walkFor(f: Pick<Facts, 'cues'>, id: string): Step[] | null {
  const script = scripts[id], shown = cuesFor(f, id).filter((x) => !x.hidden); if (!script || !shown.length) return null;
  const steps = shown.map((x): Step | null => (script.lines[x.text] ? { cue: x.text, words: script.lines[x.text] } : x.own ? { cue: x.text, words: `And the one you wrote for yourself: ${x.text}` } : null));
  return steps.every((x): x is Step => !!x) ? [{ cue: null, words: script.open }, ...steps, { cue: null, words: script.close }] : null;
}
