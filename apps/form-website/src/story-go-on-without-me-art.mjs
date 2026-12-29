// Picture metadata for the story "Go on without me". Files live in public/.
//   w, h    size of one frame in pixels
//   foot    height of the floor line in the picture, 0 top to 1 bottom
//   body    standing height of the person in picture pixels, so a scene shares one scale
//           (leave out for objects: the picture height is used instead)
//   frames  more than 1: a horizontal strip of equal frames, with `loop` and `fps`, or `scrub`
//   breath  optional second picture, same size, slowly cross-faded over the first
export const art = {
  'y-hike': {breath: null, file: 'gowm-y-hike.webp', w: 676, h: 615, foot: 0.9356, body: 562, frames: 12, alt: 'Two hikers in their late twenties stride along with small packs. She looks back at him, laughing.', loop: true, fps: 9},
  'y-ball': {breath: null, file: 'gowm-y-ball.webp', w: 442, h: 559, foot: 0.9442, body: 491, frames: 1, alt: 'A tall young man in a green T-shirt dribbles a basketball low and easy, smiling at someone nearby.'},
  'y-dance': {breath: null, file: 'gowm-y-dance.webp', w: 807, h: 851, foot: 0.9394, body: 762, frames: 1, alt: 'A woman in her late twenties balances on one foot, one leg long behind her, arms open, smiling toward the light.'},
  'y-summit': {breath: null, file: 'gowm-y-summit.webp', w: 1333, h: 1063, foot: 0.8625, body: 732, frames: 1, alt: 'The two hikers on top of a rock, she points at the view, both smiling.'},
  'y-shot': {breath: null, file: 'gowm-y-shot.webp', w: 425, h: 544, foot: 0.9625, body: 321, frames: 1, alt: 'A tall young man in a green T-shirt rises into a jump shot; the basketball leaves his hand and flies up.'},
  'y-leap': {breath: null, file: 'gowm-y-leap.webp', w: 1073, h: 688, foot: 0.9494, body: 514, frames: 10, alt: 'The dancer leaps across the stage, legs in a full split, arms open, high above her own shadow.', scrub: true},
  'm-ice': {breath: null, file: 'gowm-m-ice.webp', w: 630, h: 463, foot: 0.9222, body: 567, frames: 1, alt: 'The basketball player in his forties sits on a wooden bench with one leg out, holding an ice pack in a towel on his knee, half smiling. The ball rests on the floor.'},
  'm-car': {breath: 'gowm-m-car-b.webp', file: 'gowm-m-car.webp', w: 1060, h: 890, foot: 0.9568, body: 849, frames: 1, alt: 'The dancer in her forties stands by the roadside on the phone, calm, one arm around herself, a stopped car behind her with its hazard light on.'},
  'm-desk': {breath: null, file: 'gowm-m-desk.webp', w: 903, h: 682, foot: 0.8613, body: 718, frames: 1, alt: 'The hiker at a desk late in the evening, chin in her hand, lit by a small lamp and a laptop.'},
  'm-ball': {breath: null, file: 'gowm-m-ball.webp', w: 480, h: 570, foot: 0.9368, body: 567, frames: 1, alt: 'The basketball player in his forties bends over, hands on knees, catching his breath and looking after the others.'},
  'm-others': {breath: null, file: 'gowm-m-others.webp', w: 1075, h: 832, foot: 0.938, body: 785, frames: 1, alt: 'Two other players ahead: one jogs on, the other has turned back with an open hand, asking.'},
  'm-dance': {breath: null, file: 'gowm-m-dance.webp', w: 664, h: 811, foot: 0.9512, body: 761, frames: 1, alt: 'The dancer in her forties rests one hand on a wooden barre, one heel lifted off the floor, head bowed.'},
  'm-hike': {breath: null, file: 'gowm-m-hike.webp', w: 817, h: 717, foot: 0.928, body: 723, frames: 1, alt: 'The hiker in her forties has stopped, one boot on a rock and a hand on her thigh, waving the others on.'},
  'still-ball': {breath: null, file: 'gowm-still-ball.webp', w: 1004, h: 329, foot: 0.5514, frames: 1, alt: 'The basketball on a wooden shelf, a little soft and dusty, beside a folded towel.'},
  'still-shoes': {breath: null, file: 'gowm-still-shoes.webp', w: 972, h: 590, foot: 1.1746, frames: 1, alt: 'Soft ballet slippers, worn at the toe, hang from a plain wooden peg rail.'},
  'still-boots': {breath: null, file: 'gowm-still-boots.webp', w: 1033, h: 523, foot: 0.8279, frames: 1, alt: 'Her worn hiking boots on a doormat, her small pack leaning beside them.'},
  'o-stand': {breath: null, file: 'gowm-o-stand.webp', w: 688, h: 946, foot: 0.9455, body: 723, frames: 1, alt: 'She is up and stepping toward us with her pack on, one hand raised, calling to the others.'},
  'p-40': {breath: null, file: 'gowm-p-40.webp', w: 640, h: 940, foot: 0.9489, body: 635, frames: 8, alt: 'A woman of about 40 presses two small dumbbells overhead.', swing: true, period: 3.6},
  'p-60': {breath: null, file: 'gowm-p-60.webp', w: 680, h: 780, foot: 0.9385, body: 732, frames: 8, alt: 'A man of about 60 lifts a kettlebell from the floor with a straight back.', swing: true, period: 3.8},
  'p-80': {breath: null, file: 'gowm-p-80.webp', w: 589, h: 579, foot: 0.9299, body: 658, frames: 1, alt: 'A woman of about eighty with white hair and glasses lifts a kettlebell from the floor with a long, easy back.'},
  'o-stretch': {breath: null, file: 'gowm-o-stretch.webp', w: 715, h: 736, foot: 0.9299, body: 755, frames: 1, alt: 'The dancer in her late sixties kneels on one knee and reaches one arm up and over, relaxed.'},
  'o-squat': {breath: null, file: 'gowm-o-squat.webp', w: 627, h: 597, foot: 0.9337, body: 552, frames: 9, alt: 'The hiker lowers herself toward a chair and stands again, arms out in front.', swing: true, period: 4.2},
  'o-lift': {breath: null, file: 'gowm-o-lift.webp', w: 602, h: 872, foot: 0.9408, body: 812, frames: 1, alt: 'The same man in his late sixties curls an ordinary pair of small dumbbells, calm and at ease.'},
  'o-ball': {breath: null, file: 'gowm-o-ball.webp', w: 731, h: 828, foot: 0.9377, body: 812, frames: 1, alt: 'The same man in his late sixties, grey now, dribbles a basketball with a wide grin.'},
  'o-dance': {breath: null, file: 'gowm-o-dance.webp', w: 806, h: 830, foot: 0.9378, body: 755, frames: 1, alt: 'The dancer in her late sixties, hair silver, balances on one leg with her arms wide open and her eyes up.'},
  'o-hike': {file: 'gowm-o-hike.webp', w: 1100, h: 1200, foot: 0.95, body: 1080, frames: 1, breath: null, alt: 'The hiker in her late sixties walking in front, turning to call to her partner behind her.'},
  'm-partner': {breath: null, file: 'gowm-m-partner.webp', w: 645, h: 778, foot: 0.9337, body: 728, frames: 1, alt: 'Her partner, further on, turns to look back.'},
  'o-rise': {breath: null, file: 'gowm-o-rise.webp', w: 774, h: 831, foot: 0.9242, body: 757, frames: 16, alt: 'The hiker, now in her late sixties with grey hair, ties her boot, sits up, stands and takes hold of her pack straps, smiling.', scrub: true}
};
