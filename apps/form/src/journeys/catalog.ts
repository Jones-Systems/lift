import type { Movement } from './athlete/contract';
import type { Guide } from './port';

function guide(id: Movement, name: string, focus: string, equipment: string, loadLabel: string, steps: string[], cues: string[]): Guide {
  return { id, name, movement: id, focus, equipment, loadLabel, steps, cues,
    constraints: ['Move within a comfortable range. Stop if you feel pain.'] };
}

const body = 'Bodyweight';
const one = 'One dumbbell';
const pair = 'Each dumbbell';

export const guides: Record<Movement, Guide> = {
  'goblet-squat': guide('goblet-squat', 'Goblet squat', 'Legs & hips', 'Dumbbell', one, [
    'Stand with your feet comfortably apart. Cup one dumbbell close to your chest.',
    'Bend your knees and hips together, keeping your whole foot on the floor.',
    'Press the floor away and stand tall again.',
  ], ['Sit back as if you’re finding a chair.', 'Keep your heels on the floor.', 'Keep the weight near your chest.']),
  'floor-press': guide('floor-press', 'Dumbbell floor press', 'Chest & arms', 'Dumbbells', pair, [
    'Lie on your back, knees bent and feet flat. Hold a dumbbell in each hand.',
    'With wrists over elbows, press the weights up over your chest.',
    'Lower slowly until your upper arms gently touch the floor.',
  ], ['Stack wrists over elbows.', 'Press straight up.', 'Touch down softly.']),
  'supported-row': guide('supported-row', 'One-arm row', 'Back & arms', 'Dumbbell & bench', 'One dumbbell · reps per side', [
    'Place one hand and the same-side knee on a stable bench. Plant the other foot.',
    'Let the dumbbell hang under your shoulder, then draw the elbow toward your hip.',
    'Lower with control. Repeat on the other side.',
  ], ['Draw your elbow toward your hip.', 'Keep your torso still.', 'Lower the weight slowly.']),
  'dumbbell-hinge': guide('dumbbell-hinge', 'Dumbbell deadlift', 'Hips & hamstrings', 'Dumbbells', pair, [
    'Stand tall with the weights close to your thighs. Keep a little bend in your knees.',
    'Reach your hips back, letting the weights travel close to your legs.',
    'As your hamstrings tighten, bring your hips forward and stand tall.',
  ], ['Reach back with your hips.', 'Keep the weights close.', 'Keep your neck in line with your back.']),
  'calf-raise': guide('calf-raise', 'Calf raise', 'Lower legs', body, body, [
    'Stand tall with feet parallel. Use a stable support for balance if needed.',
    'Lift both heels, keeping even pressure across the front of each foot.',
    'Pause briefly, then slowly lower your heels.',
  ], ['Rise straight up.', 'Pause at the top.', 'Lower with control.']),
  'bodyweight-squat': guide('bodyweight-squat', 'Bodyweight squat', 'Legs & hips', body, body, [
    'Stand with your feet comfortably apart. Reach your arms forward for balance.',
    'Sit down and back, letting your knees follow your toes.',
    'Press through your feet and return to standing.',
  ], ['Keep your whole foot grounded.', 'Let your knees follow your toes.', 'Stand tall to finish.']),
  'push-up': guide('push-up', 'Push-up', 'Chest & arms', body, body, [
    'Start on hands and toes with your hands just wider than your shoulders.',
    'Bend your elbows and lower your chest, keeping your body in one line.',
    'Press through both palms to return.',
  ], ['Move as one piece.', 'Keep your shoulders away from your ears.', 'Press the floor away.']),
  'split-squat': guide('split-squat', 'Split squat', 'Legs & balance', body, 'Bodyweight · reps per side', [
    'Step one foot forward and lift your back heel. Find a steady stance.',
    'Bend both knees and lower straight down.',
    'Press through your front foot to rise. Repeat on the other side.',
  ], ['Sink straight down.', 'Keep your front heel grounded.', 'Give your feet space for balance.']),
  'dead-bug': guide('dead-bug', 'Dead bug', 'Trunk control', body, 'Bodyweight · reps per side', [
    'Lie on your back. Reach up with both arms and lift your bent knees over your hips.',
    'Slowly reach one leg and the opposite arm away while keeping your back steady.',
    'Return to the middle, then change sides.',
  ], ['Reach long and low.', 'Keep your ribs still.', 'Breathe out as you reach.']),
  'wall-push-up': guide('wall-push-up', 'Wall push-up', 'Chest & arms', 'Wall', body, [
    'Place your hands on a sturdy wall around shoulder height. Step back slightly.',
    'Bend your elbows as your chest moves toward the wall.',
    'Keep your body aligned and push away.',
  ], ['Move from head to heels together.', 'Keep your shoulders relaxed.', 'Press evenly through both hands.']),
  'overhead-press': guide('overhead-press', 'Overhead press', 'Shoulders & arms', 'Dumbbells', pair, [
    'Stand with a dumbbell by each shoulder. Keep your wrists over your elbows.',
    'Press overhead with your torso steady. Use a comfortable range.',
    'Lower both weights to shoulder level.',
  ], ['Keep your ribs over your hips.', 'Reach straight up.', 'Keep wrists steady.']),
  'glute-bridge': guide('glute-bridge', 'Glute bridge', 'Hips & hamstrings', body, body, [
    'Lie on your back with knees bent, feet flat and arms by your sides.',
    'Press into your feet and lift your hips until your shoulders, hips and knees line up.',
    'Pause, then gently return to the floor.',
  ], ['Push the floor away.', 'Pause with your hips lifted.', 'Keep your ribs settled.']),
  'forearm-plank': guide('forearm-plank', 'Forearm plank', 'Trunk control', body, body, [
    'Place your forearms on the floor with elbows under shoulders.',
    'Lift onto your toes. Keep a line from head through hips to heels.',
    'Breathe easily, then lower your knees to rest.',
  ], ['Press down through both forearms.', 'Keep breathing.', 'Keep your hips steady.']),
  'bicep-curl': guide('bicep-curl', 'Biceps curl', 'Arms', 'Dumbbells', pair, [
    'Stand tall holding a dumbbell in each hand, palms facing forward.',
    'Bend your elbows and bring the weights toward your shoulders.',
    'Slowly straighten your arms without swinging.',
  ], ['Keep your elbows by your sides.', 'Hold your wrists steady.', 'Lower the weights slowly.']),
};
