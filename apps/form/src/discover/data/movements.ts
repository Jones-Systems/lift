import type { Family, Gear, MovementItem, Muscle } from '../contract';

type Item = Omit<MovementItem, 'care'> & { care?: string };

const easyRange = 'Move within a comfortable range. Stop if you feel pain.';
const body = 'Bodyweight';
const one = 'One dumbbell';
const each = 'Each dumbbell';

/**
 * Names, steps and cues of the first fourteen match the workout guides, so a movement reads the
 * same in the library as it does in a set. Every `easier` has the matching `harder` on the other end.
 */
const list: Item[] = [
  // Legs
  {
    id: 'sit-to-stand', name: 'Sit to stand', family: 'legs', level: 1, gear: ['chair'],
    everyday: 'The strength you use to get up from a chair.',
    main: ['front-thighs', 'glutes'], also: ['back-thighs', 'middle'],
    steps: [
      'Sit near the front of a sturdy chair, feet flat and a little behind your knees.',
      'Lean forward from your hips, press through your feet and stand tall.',
      'Reach your hips back and lower slowly until you touch the seat.',
    ],
    cues: ['Lean forward before you rise.', 'Press the floor away.', 'Land on the seat softly.'],
    care: 'Pick a chair that won’t slide. Push off with your hands whenever you’d like. Stop if you feel pain.',
    loadLabel: body, start: { sets: 2, reps: 8 },
    harder: { id: 'bodyweight-squat', how: 'Take the chair away and hold yourself up at the bottom.' },
    words: ['stand up', 'get up', 'chair stand', 'chair squat', 'sofa', 'box squat', 'sitting'],
  },
  {
    id: 'bodyweight-squat', name: 'Bodyweight squat', family: 'legs', level: 2, gear: [],
    everyday: 'Sitting down and standing back up, without the chair.',
    main: ['front-thighs', 'glutes'], also: ['back-thighs', 'calves', 'middle'],
    steps: [
      'Stand with your feet comfortably apart. Reach your arms forward for balance.',
      'Sit down and back, letting your knees follow your toes.',
      'Press through your feet and return to standing.',
    ],
    cues: ['Keep your whole foot grounded.', 'Let your knees follow your toes.', 'Stand tall to finish.'],
    loadLabel: body, start: { sets: 3, reps: 10 },
    easier: { id: 'sit-to-stand', how: 'A chair catches you, so you can rest between each one.' },
    harder: { id: 'goblet-squat', how: 'Hold a dumbbell at your chest to give your legs more to lift.' },
    words: ['air squat', 'crouch', 'knee bend', 'low shelf'],
  },
  {
    id: 'goblet-squat', name: 'Goblet squat', family: 'legs', level: 3, gear: ['dumbbells'],
    everyday: 'Builds the legs you use for stairs and chairs, with a weight held close.',
    main: ['front-thighs', 'glutes'], also: ['middle', 'back-thighs', 'front-arms'],
    steps: [
      'Stand with your feet comfortably apart. Cup one dumbbell close to your chest.',
      'Bend your knees and hips together, keeping your whole foot on the floor.',
      'Press the floor away and stand tall again.',
    ],
    cues: ['Sit back as if you’re finding a chair.', 'Keep your heels on the floor.', 'Keep the weight near your chest.'],
    loadLabel: one, start: { sets: 3, reps: 8 },
    easier: { id: 'bodyweight-squat', how: 'Put the dumbbell down and reach your arms forward for balance.' },
    words: ['weighted squat', 'front squat', 'kettlebell squat'],
  },
  {
    id: 'wall-sit', name: 'Wall sit', family: 'legs', level: 1, gear: ['wall'],
    everyday: 'Holding a seated position, with a wall to lean on.',
    main: ['front-thighs'], also: ['glutes', 'middle'],
    steps: [
      'Lean your back on a sturdy wall, feet hip-width apart and a step in front.',
      'Slide down until your thighs start to work. Partway is plenty.',
      'Hold and breathe, then press through your feet to slide back up.',
    ],
    cues: ['Let the wall hold your back.', 'Keep breathing.', 'Slide up a little when it gets tough.'],
    care: 'Wear shoes that grip the floor. Stay higher if your knees complain. Stop if you feel pain.',
    loadLabel: body, start: { sets: 3, seconds: 20 },
    harder: { id: 'step-up', how: 'Leave the wall and let one leg at a time do the lifting.' },
    words: ['wall squat', 'hold', 'chair pose', 'isometric', 'lean'],
  },
  {
    id: 'step-up', name: 'Step-up', family: 'legs', level: 2, gear: ['step'],
    everyday: 'Practice for stairs, on one low step.',
    main: ['front-thighs', 'glutes'], also: ['back-thighs', 'calves', 'middle'],
    steps: [
      'Stand facing a low, steady step. Place one whole foot on top.',
      'Lean forward slightly and press through that foot to stand up on the step.',
      'Bring the other foot up to meet it, then lower it slowly back to the floor.',
    ],
    cues: ['Press through your whole foot.', 'Stand tall at the top.', 'Step down quietly.'],
    care: 'Use a step that can’t slide, with a rail or wall nearby. Stop if you feel pain.',
    loadLabel: body, perSide: true, start: { sets: 2, reps: 8 },
    easier: { id: 'wall-sit', how: 'Both feet stay on the floor and a wall holds your back.' },
    harder: { id: 'split-squat', how: 'Sink lower, with one foot in front and one behind.' },
    words: ['stairs', 'climb', 'stepping', 'box step', 'curb'],
  },
  {
    id: 'split-squat', name: 'Split squat', family: 'legs', level: 2, gear: [],
    everyday: 'Lowering toward one knee and coming back up, one side at a time.',
    main: ['front-thighs', 'glutes'], also: ['back-thighs', 'calves', 'middle'],
    steps: [
      'Step one foot forward and lift your back heel. Find a steady stance.',
      'Bend both knees and lower straight down.',
      'Press through your front foot to rise. Repeat on the other side.',
    ],
    cues: ['Sink straight down.', 'Keep your front heel grounded.', 'Give your feet space for balance.'],
    loadLabel: body, perSide: true, start: { sets: 2, reps: 8 },
    easier: { id: 'step-up', how: 'Step up onto something low, so your legs bend less.' },
    harder: { id: 'reverse-lunge', how: 'Step back and return each time, so balance joins in.' },
    words: ['static lunge', 'lunge', 'kneel', 'one leg'],
  },
  {
    id: 'reverse-lunge', name: 'Reverse lunge', family: 'legs', level: 3, gear: [],
    everyday: 'A long step back, then up to standing.',
    main: ['front-thighs', 'glutes'], also: ['back-thighs', 'calves', 'middle'],
    steps: [
      'Stand tall with your feet hip-width apart.',
      'Step one foot back, land on the ball of that foot and lower both knees.',
      'Press through your front foot and bring the back foot home.',
    ],
    cues: ['Step back, then sink.', 'Keep your weight over your front foot.', 'Stand tall before the next one.'],
    care: 'Stay near a wall or counter if you feel wobbly. A shorter step is fine. Stop if you feel pain.',
    loadLabel: body, perSide: true, start: { sets: 2, reps: 6 },
    easier: { id: 'split-squat', how: 'Your feet stay where they are and you move up and down.' },
    words: ['lunge', 'step back', 'backward lunge', 'one leg'],
  },
  {
    id: 'calf-raise', name: 'Calf raise', family: 'legs', level: 1, gear: [],
    everyday: 'Rising onto your toes, as you do to reach a high shelf.',
    main: ['calves'], also: ['middle'],
    steps: [
      'Stand tall with feet parallel. Use a stable support for balance if needed.',
      'Lift both heels, keeping even pressure across the front of each foot.',
      'Pause briefly, then slowly lower your heels.',
    ],
    cues: ['Rise straight up.', 'Pause at the top.', 'Lower with control.'],
    loadLabel: body, start: { sets: 2, reps: 12 },
    harder: { id: 'single-leg-calf-raise', how: 'Let one leg do all the lifting.' },
    words: ['heel raise', 'heel lift', 'tiptoe', 'toes', 'ankle', 'high shelf', 'lower leg'],
  },
  {
    id: 'single-leg-calf-raise', name: 'Single-leg calf raise', family: 'legs', level: 2, gear: [],
    everyday: 'Rising onto the toes of one foot, with a hand on the counter if you like.',
    main: ['calves'], also: ['glutes', 'middle'],
    steps: [
      'Stand on one foot beside something sturdy. Bend the other knee to lift that foot.',
      'Press through the front of your foot and rise as high as is comfortable.',
      'Pause, then lower your heel slowly. Repeat on the other side.',
    ],
    cues: ['Rise straight up.', 'Press through your big toe.', 'Take your time on the way down.'],
    care: 'Keep a counter or wall within reach. Stop if you feel pain.',
    loadLabel: body, perSide: true, start: { sets: 2, reps: 8 },
    easier: { id: 'calf-raise', how: 'Share the lift between both feet.' },
    words: ['one leg', 'heel raise', 'tiptoe', 'ankle', 'balance', 'lower leg'],
  },

  // Hips
  {
    id: 'hip-hinge', name: 'Hip hinge', family: 'hips', level: 1, gear: [],
    everyday: 'Bending from the hips with a long back, as when you pick something up.',
    main: ['back-thighs', 'glutes'], also: ['upper-back', 'middle'],
    steps: [
      'Stand tall with your hands on your hips and your knees a little soft.',
      'Send your hips back and let your chest tip forward, back long.',
      'When the backs of your legs feel snug, bring your hips forward and stand tall.',
    ],
    cues: ['Reach back with your hips.', 'Keep your back long.', 'Knees soft, and quite still.'],
    care: 'Tip only as far as your back stays long. Stop if you feel pain.',
    loadLabel: body, start: { sets: 2, reps: 10 },
    harder: { id: 'dumbbell-hinge', how: 'The same movement with a dumbbell in each hand.' },
    words: ['good morning', 'bow', 'bend over', 'pick up', 'lifting', 'deadlift'],
  },
  {
    id: 'dumbbell-hinge', name: 'Dumbbell deadlift', family: 'hips', level: 2, gear: ['dumbbells'],
    everyday: 'The strength for lifting bags of groceries off the floor.',
    main: ['back-thighs', 'glutes'], also: ['upper-back', 'middle'],
    steps: [
      'Stand tall with the weights close to your thighs. Keep a little bend in your knees.',
      'Reach your hips back, letting the weights travel close to your legs.',
      'As your hamstrings tighten, bring your hips forward and stand tall.',
    ],
    cues: ['Reach back with your hips.', 'Keep the weights close.', 'Keep your neck in line with your back.'],
    loadLabel: each, start: { sets: 3, reps: 8 },
    easier: { id: 'hip-hinge', how: 'Leave the weights and rest your hands on your hips.' },
    harder: { id: 'single-leg-deadlift', how: 'Put the weights down and balance on one leg.' },
    words: ['romanian deadlift', 'rdl', 'hinge', 'pick up', 'groceries', 'shopping'],
  },
  {
    id: 'single-leg-deadlift', name: 'Single-leg deadlift', family: 'hips', level: 3, gear: [],
    everyday: 'Reaching down to the floor while balancing on one leg.',
    main: ['back-thighs', 'glutes'], also: ['middle', 'calves', 'upper-back'],
    steps: [
      'Stand on one foot with that knee a little soft.',
      'Tip forward from your hip as your other leg reaches long behind you.',
      'Press through your standing foot and come back up tall. Repeat on the other side.',
    ],
    cues: ['Tip forward from the hips as one leg rises.', 'Point your belt buckle at the floor.', 'Reach long through your back heel.'],
    care: 'Keep a counter or wall within reach and go only as low as feels steady. Stop if you feel pain.',
    loadLabel: body, perSide: true, start: { sets: 2, reps: 6 },
    easier: { id: 'dumbbell-hinge', how: 'Keep both feet down, so balance is easy.' },
    words: ['one leg', 'balance', 'hinge', 'pick up', 'seesaw', 'golfer'],
  },
  {
    id: 'glute-bridge', name: 'Glute bridge', family: 'hips', level: 1, gear: [],
    everyday: 'Lifting your hips, with the muscles that help you stand up and climb.',
    main: ['glutes'], also: ['back-thighs', 'middle'],
    steps: [
      'Lie on your back with knees bent, feet flat and arms by your sides.',
      'Press into your feet and lift your hips until your shoulders, hips and knees line up.',
      'Pause, then gently return to the floor.',
    ],
    cues: ['Push the floor away.', 'Pause with your hips lifted.', 'Keep your ribs settled.'],
    loadLabel: body, start: { sets: 2, reps: 12 },
    harder: { id: 'single-leg-bridge', how: 'Lift with one foot down and the other leg reaching out.' },
    words: ['hip lift', 'hip raise', 'pelvis', 'lying down', 'hip thrust'],
  },
  {
    id: 'single-leg-bridge', name: 'Single-leg bridge', family: 'hips', level: 3, gear: [],
    everyday: 'A glute bridge on one leg, so each side does its own work.',
    main: ['glutes'], also: ['back-thighs', 'middle'],
    steps: [
      'Lie on your back with one foot flat. Reach the other leg out, knees level.',
      'Press through the foot on the floor and lift your hips.',
      'Pause with your hips level, then lower gently. Repeat on the other side.',
    ],
    cues: ['Keep your hips level.', 'Press through your heel.', 'Lower slowly.'],
    care: 'If the back of your leg cramps, put both feet down and rest. Stop if you feel pain.',
    loadLabel: body, perSide: true, start: { sets: 2, reps: 6 },
    easier: { id: 'glute-bridge', how: 'Both feet share the lift.' },
    words: ['one leg', 'hip lift', 'hip raise', 'lying down', 'hip thrust'],
  },
  {
    id: 'side-leg-lift', name: 'Side leg lift', family: 'hips', level: 1, gear: [],
    everyday: 'The strength that steadies you when you step sideways.',
    main: ['glutes'], also: ['middle', 'calves'],
    steps: [
      'Stand tall on one leg, with a hand on a counter if that feels better.',
      'Lift your other leg out to the side, toes facing forward.',
      'Lower it slowly until it almost touches down. Repeat on the other side.',
    ],
    cues: ['Stay tall as you lift.', 'Lead with your heel.', 'Small and slow is good.'],
    care: 'Keep a counter or wall within reach. Stop if you feel pain.',
    loadLabel: body, perSide: true, start: { sets: 2, reps: 10 },
    harder: { id: 'standing-march', how: 'Lift one knee, then the other, balancing as you swap.' },
    words: ['hip abduction', 'outer hip', 'balance', 'one leg', 'side kick', 'leg raise'],
  },

  // Chest
  {
    id: 'wall-push-up', name: 'Wall push-up', family: 'chest', level: 1, gear: ['wall'],
    everyday: 'A push-up standing up, with your hands on a wall.',
    main: ['chest', 'back-arms'], also: ['shoulders', 'middle'],
    steps: [
      'Place your hands on a sturdy wall around shoulder height. Step back slightly.',
      'Bend your elbows as your chest moves toward the wall.',
      'Keep your body aligned and push away.',
    ],
    cues: ['Move from head to heels together.', 'Keep your shoulders relaxed.', 'Press evenly through both hands.'],
    loadLabel: body, start: { sets: 2, reps: 10 },
    harder: { id: 'incline-push-up', how: 'Hands on a bench, so your arms take more of your weight.' },
    words: ['press up', 'pushup', 'standing push-up', 'door'],
  },
  {
    id: 'incline-push-up', name: 'Incline push-up', family: 'chest', level: 2, gear: ['bench'],
    everyday: 'A push-up with your hands raised on a bench.',
    main: ['chest', 'back-arms'], also: ['shoulders', 'middle'],
    steps: [
      'Place your hands on a steady bench, a little wider than your shoulders. Walk your feet back.',
      'Bend your elbows and bring your chest toward the edge, body in one line.',
      'Press through both palms to return.',
    ],
    cues: ['Move as one piece.', 'Bring your chest to the bench.', 'Press the bench away.'],
    care: 'Put the bench against a wall so it can’t slide. Stop if you feel pain.',
    loadLabel: body, start: { sets: 2, reps: 8 },
    easier: { id: 'wall-push-up', how: 'Stand up and push from a wall, which is much lighter.' },
    harder: { id: 'knee-push-up', how: 'Hands on the floor, with your knees down to help.' },
    words: ['press up', 'pushup', 'raised push-up', 'sofa', 'counter'],
  },
  {
    id: 'knee-push-up', name: 'Knee push-up', family: 'chest', level: 2, gear: [],
    everyday: 'A push-up with your knees on something soft.',
    main: ['chest', 'back-arms'], also: ['shoulders', 'middle'],
    steps: [
      'Start on hands and knees. Walk your hands forward until your body makes one line to your knees.',
      'Bend your elbows and lower your chest toward the floor.',
      'Press through both palms to return.',
    ],
    cues: ['Keep one line from head to knees.', 'Keep your shoulders away from your ears.', 'Press the floor away.'],
    care: 'Fold a towel or mat under your knees. Stop if you feel pain.',
    loadLabel: body, start: { sets: 2, reps: 8 },
    easier: { id: 'incline-push-up', how: 'Hands on a bench takes some weight off your arms.' },
    harder: { id: 'push-up', how: 'Lift your knees, so your whole body comes along.' },
    words: ['press up', 'pushup', 'half push-up', 'kneeling'],
  },
  {
    id: 'push-up', name: 'Push-up', family: 'chest', level: 3, gear: [],
    everyday: 'A full push-up from your toes, with your body in one line.',
    main: ['chest', 'back-arms'], also: ['shoulders', 'middle'],
    steps: [
      'Start on hands and toes with your hands just wider than your shoulders.',
      'Bend your elbows and lower your chest, keeping your body in one line.',
      'Press through both palms to return.',
    ],
    cues: ['Move as one piece.', 'Keep your shoulders away from your ears.', 'Press the floor away.'],
    loadLabel: body, start: { sets: 2, reps: 6 },
    easier: { id: 'knee-push-up', how: 'Knees down, so you lift less of your weight.' },
    words: ['press up', 'pushup', 'full push-up'],
  },
  {
    id: 'floor-press', name: 'Dumbbell floor press', family: 'chest', level: 2, gear: ['dumbbells'],
    everyday: 'Pushing something heavy up and away from you.',
    main: ['chest', 'back-arms'], also: ['shoulders'],
    steps: [
      'Lie on your back, knees bent and feet flat. Hold a dumbbell in each hand.',
      'With wrists over elbows, press the weights up over your chest.',
      'Lower slowly until your upper arms gently touch the floor.',
    ],
    cues: ['Stack wrists over elbows.', 'Press straight up.', 'Touch down softly.'],
    loadLabel: each, start: { sets: 3, reps: 8 },
    harder: { id: 'overhead-press', how: 'Stand up and press overhead, so your shoulders do more.' },
    words: ['bench press', 'chest press', 'lying down', 'push'],
  },

  // Back
  {
    id: 'supported-row', name: 'One-arm row', family: 'back', level: 1, gear: ['dumbbells', 'bench'],
    everyday: 'Pulling a weight up to your side, with a bench to lean on.',
    main: ['upper-back'], also: ['front-arms', 'shoulders'],
    steps: [
      'Place one hand and the same-side knee on a stable bench. Plant the other foot.',
      'Let the dumbbell hang under your shoulder, then draw the elbow toward your hip.',
      'Lower with control. Repeat on the other side.',
    ],
    cues: ['Draw your elbow toward your hip.', 'Keep your torso still.', 'Lower the weight slowly.'],
    loadLabel: one, perSide: true, start: { sets: 3, reps: 8 },
    harder: { id: 'bent-over-row', how: 'No bench to lean on, so your back holds you steady too.' },
    words: ['single arm row', 'pull', 'lawnmower', 'lats', 'supported row'],
  },
  {
    id: 'bent-over-row', name: 'Bent-over row', family: 'back', level: 2, gear: ['dumbbells'],
    everyday: 'Pulling two weights up to your sides while you lean forward.',
    main: ['upper-back'], also: ['front-arms', 'shoulders', 'middle', 'back-thighs'],
    steps: [
      'Hold a dumbbell in each hand. Send your hips back until your chest tips forward.',
      'Draw both elbows up and back, close to your sides.',
      'Lower the weights slowly until your arms are long.',
    ],
    cues: ['Draw your elbows toward your hips.', 'Keep your back long and still.', 'Lower the weights slowly.'],
    care: 'Stand up for a rest whenever your lower back feels tired. Stop if you feel pain.',
    loadLabel: each, start: { sets: 3, reps: 8 },
    easier: { id: 'supported-row', how: 'Lean on a bench and row one arm at a time.' },
    words: ['pull', 'two arm row', 'lats', 'barbell row'],
  },
  {
    id: 'back-lift', name: 'Back lift', family: 'back', level: 1, gear: [],
    everyday: 'Lifting your chest a little to strengthen your back.',
    main: ['upper-back'], also: ['glutes', 'shoulders'],
    steps: [
      'Lie face down with your legs long and your arms by your sides.',
      'Lift your chest and arms just off the floor, eyes on the mat.',
      'Pause for a breath, then lower gently.',
    ],
    cues: ['Small and smooth is plenty.', 'Reach your hands toward your feet.', 'Keep your neck long.'],
    care: 'Keep the lift small. A folded towel under your forehead is cozy. Stop if you feel pain.',
    loadLabel: body, start: { sets: 2, reps: 8 },
    harder: { id: 'reverse-fly', how: 'Stand, tip forward and lift light weights out wide.' },
    words: ['back extension', 'superman', 'cobra', 'posture', 'face down', 'lying down', 'lower back', 'prone'],
  },
  {
    id: 'reverse-fly', name: 'Reverse fly', family: 'back', level: 2, gear: ['dumbbells'],
    everyday: 'Opening your arms wide to work the backs of your shoulders.',
    main: ['upper-back', 'shoulders'], also: ['middle', 'back-thighs'],
    steps: [
      'Hold light dumbbells. Send your hips back until your chest tips forward, arms hanging.',
      'With soft elbows, open your arms out to the sides.',
      'Pause as your shoulder blades meet, then lower slowly.',
    ],
    cues: ['Open your arms out to the sides.', 'Keep your elbows soft.', 'Lift with your back, without swinging.'],
    care: 'Light weights are right for this one. Stop if you feel pain.',
    loadLabel: each, start: { sets: 2, reps: 10 },
    easier: { id: 'back-lift', how: 'Lie face down and lift with no weights.' },
    words: ['rear delt', 'bent over fly', 'posture', 'shoulder blades', 'wings', 'butterfly', 'flye'],
  },

  // Shoulders and arms
  {
    id: 'overhead-press', name: 'Overhead press', family: 'arms', level: 2, gear: ['dumbbells'],
    everyday: 'The strength for lifting a suitcase into an overhead bin.',
    main: ['shoulders', 'back-arms'], also: ['middle', 'upper-back'],
    steps: [
      'Stand with a dumbbell by each shoulder. Keep your wrists over your elbows.',
      'Press overhead with your torso steady. Use a comfortable range.',
      'Lower both weights to shoulder level.',
    ],
    cues: ['Keep your ribs over your hips.', 'Reach straight up.', 'Keep wrists steady.'],
    loadLabel: each, start: { sets: 3, reps: 8 },
    easier: { id: 'floor-press', how: 'Lie down, so the floor holds your back while you press.' },
    words: ['shoulder press', 'military press', 'high shelf', 'push'],
  },
  {
    id: 'side-raise', name: 'Side raise', family: 'arms', level: 2, gear: ['dumbbells'],
    everyday: 'Lifting your arms out to shoulder height, slowly.',
    main: ['shoulders'], also: ['upper-back', 'middle'],
    steps: [
      'Stand tall with a light dumbbell in each hand, arms by your sides.',
      'With soft elbows, lift both arms out to about shoulder height.',
      'Pause, then lower slowly.',
    ],
    cues: ['Reach out toward the walls.', 'Keep your shoulders away from your ears.', 'Lower slowly.'],
    care: 'Light weights are right for this one. Stay below shoulder height if that feels better. Stop if you feel pain.',
    loadLabel: each, start: { sets: 2, reps: 10 },
    words: ['lateral raise', 'side lift', 'arm raise', 'delts', 'wings'],
  },
  {
    id: 'hammer-curl', name: 'Hammer curl', family: 'arms', level: 1, gear: ['dumbbells'],
    everyday: 'A curl with your thumbs on top, the way you lift a full jug.',
    main: ['front-arms'], also: ['shoulders'],
    steps: [
      'Stand tall with a dumbbell in each hand, palms facing each other.',
      'Bend your elbows and bring the weights toward your shoulders, thumbs up.',
      'Slowly straighten your arms without swinging.',
    ],
    cues: ['Keep your thumbs on top.', 'Keep your elbows by your sides.', 'Lower the weights slowly.'],
    care: 'If you need to swing, pick a lighter pair. Stop if you feel pain.',
    loadLabel: each, start: { sets: 2, reps: 10 },
    harder: { id: 'bicep-curl', how: 'Turn your palms forward, so the front of your arms works more.' },
    words: ['biceps', 'forearm', 'grip', 'neutral curl', 'jug'],
  },
  {
    id: 'bicep-curl', name: 'Biceps curl', family: 'arms', level: 1, gear: ['dumbbells'],
    everyday: 'The strength for lifting groceries onto the counter.',
    main: ['front-arms'], also: ['shoulders'],
    steps: [
      'Stand tall holding a dumbbell in each hand, palms facing forward.',
      'Bend your elbows and bring the weights toward your shoulders.',
      'Slowly straighten your arms without swinging.',
    ],
    cues: ['Keep your elbows by your sides.', 'Hold your wrists steady.', 'Lower the weights slowly.'],
    loadLabel: each, start: { sets: 2, reps: 10 },
    easier: { id: 'hammer-curl', how: 'Palms face each other, which usually feels easier to lift.' },
    words: ['bicep', 'arm curl', 'groceries', 'shopping'],
  },
  {
    id: 'triceps-kickback', name: 'Triceps kickback', family: 'arms', level: 1, gear: ['dumbbells'],
    everyday: 'Works the backs of your arms, which help you push up from an armchair.',
    main: ['back-arms'], also: ['upper-back', 'shoulders', 'middle'],
    steps: [
      'Hold light dumbbells. Tip forward from your hips and tuck your elbows by your ribs.',
      'Straighten your arms behind you until they’re long.',
      'Bend your elbows slowly to return. Your upper arms stay still.',
    ],
    cues: ['Keep your elbows high and still.', 'Reach back until your arms are long.', 'Return slowly.'],
    care: 'Light weights are right for this one. Stop if you feel pain.',
    loadLabel: each, start: { sets: 2, reps: 10 },
    harder: { id: 'overhead-triceps', how: 'Hold one weight overhead, for a longer reach.' },
    words: ['tricep', 'ski', 'arm extension', 'back of arm'],
  },
  {
    id: 'overhead-triceps', name: 'Overhead triceps press', family: 'arms', level: 2, gear: ['dumbbells'],
    everyday: 'The strength for lifting things down from a high shelf.',
    main: ['back-arms'], also: ['shoulders', 'middle'],
    steps: [
      'Stand tall and hold one dumbbell overhead with both hands.',
      'Bend your elbows to lower the weight behind your head.',
      'Straighten your arms to lift it back up.',
    ],
    cues: ['Point your elbows forward.', 'Keep your ribs over your hips.', 'Lower slowly behind you.'],
    care: 'Check your grip before you lift. Choose the kickback if overhead isn’t comfortable. Stop if you feel pain.',
    loadLabel: one, start: { sets: 2, reps: 8 },
    easier: { id: 'triceps-kickback', how: 'Keep your arms low, with a light weight in each hand.' },
    words: ['tricep', 'arm extension', 'french press', 'back of arm', 'skull crusher'],
  },

  // Core
  {
    id: 'standing-march', name: 'Standing march', family: 'middle', level: 1, gear: [],
    everyday: 'Marching on the spot, slow enough to feel each step.',
    main: ['middle', 'front-thighs'], also: ['glutes', 'calves'],
    steps: [
      'Stand tall with your feet hip-width apart.',
      'Lift one knee to a comfortable height, letting the opposite arm swing.',
      'Lower that foot softly, then lift the other knee.',
    ],
    cues: ['Stand tall on the leg that stays down.', 'Lift your knee, keep your chest up.', 'Land softly.'],
    care: 'Hold a counter or the back of a chair if you’d like. Stop if you feel pain.',
    loadLabel: body, start: { sets: 2, reps: 20 },
    easier: { id: 'side-leg-lift', how: 'Stay on the same leg, with a hand on a counter.' },
    harder: { id: 'suitcase-carry', how: 'Hold a weight in one hand as you step.' },
    words: ['marching', 'knee lift', 'high knees', 'balance', 'warm up', 'walk', 'cardio', 'on the spot'],
  },
  {
    id: 'suitcase-carry', name: 'Suitcase carry', family: 'middle', level: 2, gear: ['dumbbells'],
    everyday: 'Carrying one heavy bag without leaning.',
    main: ['middle', 'shoulders'], also: ['front-arms', 'glutes', 'calves'],
    steps: [
      'Hold one dumbbell by your side, like a suitcase. Stand tall.',
      'Walk slowly, or step on the spot, without tipping toward the weight.',
      'Set it down with bent knees and swap hands.',
    ],
    cues: ['Stand as tall as you can.', 'Keep your shoulders level.', 'Take slow, short steps.'],
    care: 'Clear the floor first and set the weight down before you’re tired. Stop if you feel pain.',
    loadLabel: one, perSide: true, start: { sets: 2, seconds: 30 },
    easier: { id: 'standing-march', how: 'The same steps with your hands free.' },
    words: ['farmer carry', 'farmers walk', 'loaded carry', 'walk', 'grip', 'bags', 'groceries', 'shopping'],
  },
  {
    id: 'dead-bug', name: 'Dead bug', family: 'middle', level: 2, gear: [],
    everyday: 'Reaching long while your back stays steady.',
    main: ['middle'], also: ['front-thighs', 'shoulders'],
    steps: [
      'Lie on your back. Reach up with both arms and lift your bent knees over your hips.',
      'Slowly reach one leg and the opposite arm away while keeping your back steady.',
      'Return to the middle, then change sides.',
    ],
    cues: ['Reach long and low.', 'Keep your ribs still.', 'Breathe out as you reach.'],
    loadLabel: body, perSide: true, start: { sets: 2, reps: 6 },
    harder: { id: 'bird-dog', how: 'Turn over onto hands and knees, so balance joins in.' },
    words: ['beetle', 'lying down', 'opposite arm and leg', 'trunk', 'stability'],
  },
  {
    id: 'bird-dog', name: 'Bird dog', family: 'middle', level: 2, gear: [],
    everyday: 'Reaching long through opposite arm and leg.',
    main: ['middle', 'glutes'], also: ['upper-back', 'shoulders'],
    steps: [
      'Start on hands and knees, hands under shoulders and knees under hips.',
      'Reach one arm forward and the opposite leg back until both are long.',
      'Return softly, then change sides.',
    ],
    cues: ['Reach long before you reach high.', 'Keep your back level.', 'Move slowly between sides.'],
    care: 'Fold a towel or mat under your knees. Stop if you feel pain.',
    loadLabel: body, perSide: true, start: { sets: 2, reps: 6 },
    easier: { id: 'dead-bug', how: 'Lie on your back, so the floor keeps you steady.' },
    words: ['all fours', 'hands and knees', 'pointer', 'opposite arm and leg', 'balance', 'trunk', 'stability', 'lower back'],
  },
  {
    id: 'knee-plank', name: 'Knee plank', family: 'middle', level: 1, gear: [],
    everyday: 'Holding a straight line from head to knees.',
    main: ['middle'], also: ['shoulders', 'glutes'],
    steps: [
      'Place your forearms on the floor with elbows under shoulders and knees down.',
      'Walk your knees back until your head, hips and knees make one line.',
      'Breathe easily, then sit back to rest.',
    ],
    cues: ['Press down through both forearms.', 'Keep breathing.', 'Keep one line from head to knees.'],
    care: 'Fold a towel or mat under your knees. Stop if you feel pain.',
    loadLabel: body, start: { sets: 2, seconds: 20 },
    harder: { id: 'forearm-plank', how: 'Lift your knees and balance on your toes.' },
    words: ['half plank', 'hold', 'kneeling', 'trunk', 'stability', 'isometric'],
  },
  {
    id: 'forearm-plank', name: 'Forearm plank', family: 'middle', level: 3, gear: [],
    everyday: 'Holding a straight line from head to heels.',
    main: ['middle'], also: ['shoulders', 'glutes', 'front-thighs'],
    steps: [
      'Place your forearms on the floor with elbows under shoulders.',
      'Lift onto your toes. Keep a line from head through hips to heels.',
      'Breathe easily, then lower your knees to rest.',
    ],
    cues: ['Press down through both forearms.', 'Keep breathing.', 'Keep your hips steady.'],
    loadLabel: body, start: { sets: 2, seconds: 20 },
    easier: { id: 'knee-plank', how: 'Rest your knees on the floor and hold the same line.' },
    words: ['front plank', 'elbow plank', 'hold', 'trunk', 'stability', 'isometric'],
  },
];

export const movements: MovementItem[] = list.map(item => ({ care: easyRange, ...item }));
export const movementById: Record<string, MovementItem> = Object.fromEntries(movements.map(m => [m.id, m]));

// ---------------------------------------------------------------- search

/** Everyday words for each body area, alongside the ones a trainer would use. */
const familyWords: Record<Family, string[]> = {
  legs: ['legs', 'lower body', 'leg day'],
  hips: ['hips', 'bum', 'bottom', 'butt', 'backside', 'lower body'],
  chest: ['chest', 'push', 'upper body'],
  back: ['back', 'pull', 'posture', 'upper body'],
  arms: ['arms', 'shoulders', 'upper body'],
  middle: ['middle', 'core', 'tummy', 'stomach', 'belly', 'abs', 'trunk'],
};
const muscleWords: Record<Muscle, string[]> = {
  shoulders: ['shoulders', 'delts', 'deltoids'],
  chest: ['chest', 'pecs', 'pectorals'],
  'upper-back': ['upper back', 'lats', 'traps', 'shoulder blades', 'rhomboids'],
  'front-arms': ['front of arms', 'biceps', 'forearms', 'arms'],
  'back-arms': ['back of arms', 'triceps', 'arms'],
  middle: ['middle', 'core', 'tummy', 'stomach', 'belly', 'abs', 'abdominals', 'waist', 'obliques', 'trunk'],
  glutes: ['glutes', 'bum', 'bottom', 'butt', 'backside', 'hips', 'buttocks', 'seat'],
  'front-thighs': ['front of thighs', 'thighs', 'quads', 'quadriceps', 'knees', 'legs'],
  'back-thighs': ['back of thighs', 'thighs', 'hamstrings', 'legs'],
  calves: ['calves', 'calf', 'lower legs', 'ankles', 'shins', 'feet', 'legs'],
};
const gearWords: Record<Gear, string[]> = {
  dumbbells: ['dumbbells', 'weights', 'free weights', 'hand weights', 'db'],
  bench: ['bench'],
  chair: ['chair', 'seat', 'stool'],
  wall: ['wall'],
  step: ['step', 'stairs', 'stair', 'box'],
};
const noGear = ['bodyweight', 'body weight', 'no equipment', 'no weights', 'nothing', 'anywhere', 'home'];
const levelWords = { 1: ['gentle', 'easy', 'beginner', 'light'], 2: ['steady', 'medium'], 3: ['strong', 'hard', 'advanced', 'tough'] };
/** Words that carry no meaning here, so "something for my knees" still finds knees. */
const filler = new Set((
  'a an and any at can do exercise exercises find for get good help how i in is it me movement movements ' +
  'moves move my of on or show some something strength strengthen strong stronger stuff that the to want ' +
  'what with workout workouts'
).split(' '));

export const plain = (text: string) => text.toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

/** A light stem: "curls", "lunges" and "marching" meet "curl", "lunge" and "march". */
function stem(word: string) {
  if (word.length < 4) return word;
  const root = word.replace(/(ies|ing|ers|er|es|s|e)$/, end => end === 'ies' ? 'y' : '');
  return root.length < 3 ? word : root;
}

/** Edits between two words, counting a swapped pair as one. Gives up past `limit`. */
function edits(a: string, b: string, limit: number) {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let older: number[] = [];
  let last = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + same);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        row[j] = Math.min(row[j], older[j - 2] + 1);
      }
    }
    older = last;
    last = row;
  }
  return last[b.length];
}

/** 1 for the same word, a little less for another form of it or its beginning, 0 for no match. */
function sameWord(asked: string, word: string) {
  if (asked === word) return 1;
  if (stem(asked) === stem(word)) return 0.95;
  if (word.startsWith(asked)) return asked.length > 2 ? 0.85 : 0.6;
  return 0;
}
/** For words nothing here has: a small slip still finds what was meant. */
function nearlySameWord(asked: string, word: string) {
  const limit = asked.length >= 8 ? 2 : asked.length >= 4 ? 1 : 0;
  // The first letter is rarely the wrong one, so insist on it for short words.
  if (!limit || (asked.length < 6 && asked[0] !== word[0])) return 0;
  const wrong = Math.min(edits(asked, word, limit), edits(stem(asked), stem(word), limit));
  return wrong > limit ? 0 : 0.5 / wrong;
}

type Entry = { phrase: string; words: string[]; /** For the whole phrase. */ weight: number; /** For one word of it. */ each: number };
const entry = (weight: number, named = false) => (text: string): Entry => {
  const phrase = plain(text);
  const words = phrase.split(' ');
  // "Back" on its own means the back more than it means "step back".
  return { phrase, words, weight, each: named || words.length === 1 ? weight : weight * 0.7 };
};

function describe(item: MovementItem): Entry[] {
  return [
    entry(10, true)(item.name),
    ...item.words.map(entry(7)),
    ...familyWords[item.family].map(entry(5)),
    ...item.main.flatMap(m => muscleWords[m]).map(entry(5)),
    ...(item.gear.length ? item.gear.flatMap(g => gearWords[g]) : noGear).map(entry(4)),
    ...item.also.flatMap(m => muscleWords[m]).map(entry(2)),
    ...levelWords[item.level].map(entry(2)),
    entry(1.5)(item.everyday),
    ...item.cues.map(entry(0.8)),
  ];
}
const described = new WeakMap<MovementItem, Entry[]>();
function entriesOf(item: MovementItem) {
  let entries = described.get(item);
  if (!entries) described.set(item, entries = describe(item));
  return entries;
}

export type SearchOptions = {
  query?: string;
  family?: Family | null;
  /** What someone has. Anything needing more is left out. 'none' means bodyweight only. */
  gear?: (Gear | 'none')[] | Gear | 'none' | null;
  level?: 1 | 2 | 3 | null;
  /** Keep only these ids. */
  favourites?: string[] | null;
};

/** Filters first, then the best matches in order. With nothing typed, the library's own order stays. */
export function searchMovements(items: MovementItem[], options: SearchOptions = {}): MovementItem[] {
  const { query = '', family, level, favourites } = options;
  const chosen = options.gear ? [options.gear].flat() : [];
  const has = chosen.filter((g): g is Gear => g !== 'none');
  const kept = items.filter(item =>
    (!family || item.family === family)
    && (!level || item.level === level)
    && (!favourites || favourites.includes(item.id))
    && (!chosen.length || item.gear.every(g => has.includes(g))));

  const typed = plain(query).split(' ').filter(Boolean);
  // Things that use what someone picked come before things that need nothing.
  const uses = (item: MovementItem) => Number(item.gear.some(g => has.includes(g)));
  if (!typed.length) return has.length ? kept.sort((a, b) => uses(b) - uses(a)) : kept;

  const meaningful = typed.filter(word => !filler.has(word));
  const asked = meaningful.length ? meaningful : typed;
  const phrases = [...new Set([typed.join(' '), asked.join(' ')])];
  // Weigh each different word in the library once. Look for slips only when nothing matches as typed.
  const vocabulary = new Set(items.flatMap(item => entriesOf(item).flatMap(e => e.words)));
  const weigh = (typedWord: string, how: (asked: string, word: string) => number) => {
    const found = new Map<string, number>();
    for (const word of vocabulary) {
      const like = how(typedWord, word);
      if (like) found.set(word, like);
    }
    return found;
  };
  let slip = false;
  const likeness = asked.map(word => {
    const exact = weigh(word, sameWord);
    if (!exact.size) slip = true;
    return exact.size ? exact : weigh(word, nearlySameWord);
  });

  const scored = kept.map((item, order) => {
    const entries = entriesOf(item);
    let score = 0, found = 0;
    for (const like of likeness) {
      let best = 0;
      for (const e of entries) for (const word of e.words) best = Math.max(best, (like.get(word) ?? 0) * e.each);
      if (best >= 1) found++;
      score += best / asked.length;
    }
    // Whole phrases such as "stand up" or "upper back" mean more than their separate words, and a
    // body area on its own means that whole area.
    for (const e of entries) for (const phrase of phrases) {
      if (e.phrase === phrase) score += e.weight + 10;
      else if (phrase.includes(' ') && (' ' + e.phrase).includes(' ' + phrase)) score += e.weight;
    }
    return { item, order, found, score };
  }).filter(result => result.score > 0);
  // Prefer results that answer every word. If none do, offer the ones that answer the most.
  const most = Math.max(0, ...scored.map(r => r.found));
  const close = scored.filter(r => r.found === most);
  const best = Math.max(0, ...close.map(r => r.score));
  return close
    // A slip like "sqat" is close to many words, so only the strongest guesses are worth showing.
    .filter(r => r.score >= best * (slip ? 0.6 : 0.2))
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .map(r => r.item);
}
