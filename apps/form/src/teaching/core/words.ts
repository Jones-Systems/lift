// The words of the lessons. Every lesson here is a DRAFT, and no clinician has reviewed any of them. Nothing in the app may say otherwise.
// A lesson marked `standIn` has no words of its own yet: `held()` only keeps the place and the length. The help cards are stand-ins too.
export type HelpId = 'everyone' | 'fall' | 'ankle-foot' | 'hip' | 'knee' | 'back' | 'shoulder' | 'one-side';
export type Words = {
  order: number; title: string; /** The one thing to understand. */ point: string; steps: readonly string[];
  /** What to do on your own body, its gentler version, and what to notice. */ doThis: string; easier: string; notice: string; seconds: number;
  remember: string; /** Always shown with the thing to do, never behind a tap. */ stop: string; help: readonly HelpId[];
  draft: true; clinicianReview: 'not yet'; /** These words only hold the place. */ standIn?: true;
};
const held = (order: number, title: string, part: string, help: HelpId[], seconds = 40): Words => ({
  order, title, point: `The one idea about ${part} goes here, in a short line.`, steps: [`First, where you meet ${part} in a day.`, 'Second, what you may see when it changes, in about this many words.', 'Third, what else plays a part.'],
  doThis: 'What to try goes here. It takes two or three short sentences. It says where to stand and what to hold. Switch sides.', easier: 'The gentler way goes here, often in a firm chair.', notice: 'What to notice goes here.', seconds,
  remember: 'The line to remember goes here.', stop: 'When to stop goes here, in one or two plain sentences that are always in view.', help: ['everyone', ...help], draft: true, clinicianReview: 'not yet', standIn: true,
});
export const words = {
  'effort-or-pain': held(1, 'Effort or pain', 'effort', []),
  ankles: { order: 2, title: 'How your ankles bend',
    point: 'Your ankle lets your shin lean forward over your foot.',
    steps: ['It bends like this in a squat and going down stairs.', 'With less bend, your heels may lift in a squat, or you may not go as low.', 'Hip movement and thigh length matter too.'],
    doThis: 'Put both hands on a wall. Point one foot at it, a few finger-widths away, and step the other foot back. Bend the front knee toward the wall, heel down. Switch sides.',
    easier: 'Sit in a firm chair. Keep one heel down and slide that foot back under you until the heel wants to lift.',
    notice: 'How close each knee gets.', seconds: 40,
    remember: 'There’s no pass mark.',
    stop: 'Stop for pain or a pinch at the front of the ankle. One calf newly swollen, warm or painful? Get urgent help today. After a recent injury, get it checked first.',
    help: ['everyone', 'ankle-foot'], draft: true, clinicianReview: 'not yet' },
  hips: { order: 3, title: 'Your hips bend, turn and steady',
    point: 'Your hip is a ball in a socket. It lets your leg move almost any way.',
    steps: ['It folds when you sit or squat, and turns your leg in and out.', 'It also carries your weight when you walk.', 'Hip shape varies a lot, even without pain.'],
    doThis: 'Sit tall in a firm chair. Lift one foot slightly. Thigh still, swing that foot slowly out, then in. Three times, then switch.',
    easier: 'Make the swing smaller and hold the sides of the seat.',
    notice: 'Whether both sides turn about the same.', seconds: 40,
    remember: 'Your hips may move differently from someone else’s.',
    stop: 'Stop for groin, hip or knee pain. Had a hip replacement or hip surgery? Ask your surgical team before turning the leg.',
    help: ['everyone', 'hip'], draft: true, clinicianReview: 'not yet' },
  'good-form': held(4, 'What good form is', 'good form', []),
  squat: { order: 5, title: 'Squat as if sitting down',
    point: 'A squat is sitting down and standing up, under control.',
    steps: ['Stand with feet about hip-width apart, both hands on a fixed counter.', 'Send your hips back and bend your knees. Point your knees the way your toes point.', 'Go only as low as you can control, heels down. Then stand up smoothly.'],
    doThis: 'Do five slow ones.',
    easier: 'Use a firm, high chair without wheels, set against a wall. Stand up, then sit down slowly. Use your hands if you need them.',
    notice: 'Whether your heels stay down and you can slow the way down.', seconds: 45,
    remember: 'A small squat you control is a good squat.',
    stop: 'Stop for pain, a knee or hip giving way, or unsteadiness. Chest pain or pressure, fainting, sudden or severe trouble breathing: call 911. Recent leg or back surgery or injury? Ask first.',
    help: ['everyone', 'knee', 'hip', 'fall'], draft: true, clinicianReview: 'not yet' },
  sides: { order: 6, title: 'Left and right rarely match',
    point: 'Small differences between your left and right sides are normal.',
    steps: ['Right-handers aged 60 and up average about a 5% grip gap between hands.', 'In X-ray studies, 9 in 10 people had one leg slightly longer, by about 5 mm (3/16 inch) on average.', 'Scores change between tries, so check again another day.'],
    doThis: 'Hold a fixed counter with both hands. Lift one foot slightly for five seconds, then the other.',
    easier: 'Sit and slowly straighten one knee, then the other.',
    notice: 'Which side feels steadier.', seconds: 30,
    remember: 'A difference you’ve always had doesn’t, by itself, need fixing.',
    stop: 'Sudden weakness or numbness in an arm, hand or leg, or weakness growing over minutes or hours: call 911, even if it passes. Recent fall, or unsteady? Sit instead. Stop for pain.',
    help: ['everyone', 'one-side', 'fall'], draft: true, clinicianReview: 'not yet' },
  'sides-time': { order: 7, title: 'What a gap means over time',
    point: 'What matters is whether a gap is new, growing or getting in your way.',
    steps: ['In 5,347 older men, leg-power gaps weren’t linked to repeated falls, but grip gaps were.', 'In people with or prone to knee arthritis, leg-length gaps of 1 cm (3/8 inch) or more went with more arthritis.', 'In athletes, studies disagree about gaps and injury.'],
    doThis: 'Hold a fixed counter with both hands. Shift your weight onto one foot, then the other.',
    easier: 'Sit and press one foot into the floor, then the other.',
    notice: 'Which side feels easier.', seconds: 30,
    remember: 'New or growing? Get it checked.',
    stop: 'Weakness or numbness that’s sudden or grows over minutes or hours: call 911, even if it passes. One limb weaker over days: get checked today. Over weeks: book a visit.',
    help: ['everyone', 'one-side', 'knee', 'fall'], draft: true, clinicianReview: 'not yet' },
  hinge: held(8, 'How to bend at the hips', 'bending', ['back', 'hip']),
  lineup: { order: 11, title: 'What line-up can tell you',
    point: 'How you stand shows your shape right now. It can’t tell you why something hurts.',
    steps: ['Of 120 young adults without pain, about 8 in 10 had a pelvis that tipped forward.', 'A review of 41 reviews found no agreement that spine posture causes low back pain.', 'In an exercise, steady line-up is one sign of control.'],
    doThis: 'Both hands on a fixed counter, stand normally. Grow taller, breathe once, then relax.',
    easier: 'Do the same thing sitting in a chair.',
    notice: 'How much you can change by choosing to.', seconds: 20,
    remember: 'There’s no single right way to stand.',
    stop: 'Stop for pain or dizziness. Getting shorter, or upper back newly rounded? Skip this and see a doctor first. Sudden severe back pain: call 911.',
    help: ['everyone', 'back'], draft: true, clinicianReview: 'not yet' },
  balance: held(15, 'Standing on one leg', 'balance', ['fall'], 30),
  shoulders: held(19, 'How your shoulders move', 'your shoulders', ['shoulder']),
  pushup: held(20, 'How to do a push-up', 'the push-up', ['shoulder']),
  'side-hold': held(23, 'Holding a side line', 'your sides', ['shoulder', 'back'], 20),
} satisfies Record<string, Words>;
export type LessonId = keyof typeof words;

export type HelpCard = { title: string; call911?: readonly string[]; emergency?: readonly string[]; today?: readonly string[]; soon?: readonly string[] };
const line = 'The signs for this part go here.';
export const helpCards: Record<HelpId, HelpCard> = {
  everyone: { title: 'Stop and get help', call911: ['Chest pain, fainting or sudden trouble breathing.', 'Sudden weakness or numbness, even if it passes.'] },
  fall: { title: 'After a fall', today: [line] }, 'ankle-foot': { title: 'Ankle, calf and foot', today: [line], soon: [line] }, hip: { title: 'Hip', today: [line], soon: [line] }, knee: { title: 'Knee', today: [line], soon: [line] },
  back: { title: 'Back', today: [line], soon: [line] }, shoulder: { title: 'Shoulder', today: [line], soon: [line] }, 'one-side': { title: 'One side weaker', call911: ['Sudden weakness or numbness on one side, even if it passes.'], today: [line] },
};
