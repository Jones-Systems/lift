// Picture metadata for the story "Go on without me". Files live in public/.
//   w, h    size of one frame in pixels
//   foot    height of the floor line in the picture, 0 top to 1 bottom
//   body    standing height of the person in picture pixels, so a scene shares one scale
//           (leave out for objects: the picture height is used instead)
//   frames  more than 1: a horizontal strip of equal frames, with `loop` and `fps`, or `scrub`
//           Each strip has a -still.webp of its resting frame; one that follows the scroll also has a -start.webp.
export const art = {
  'y-hike': {file: 'gowm-y-hike.webp', w: 860, h: 775, foot: 0.8968, body: 681, frames: 14, alt: 'Two hikers in their late twenties stride along with small packs. She looks back at him, laughing.', loop: true, fps: 10},
  'y-ball': {file: 'gowm-y-ball.webp', w: 517, h: 727, foot: 0.9455, body: 729, frames: 10, alt: 'A tall young man in a green T-shirt dribbles a basketball low and easy, smiling at someone nearby.', loop: true, fps: 13},
  'y-dance': {file: 'gowm-y-dance.webp', w: 939, h: 976, foot: 0.9695, body: 904, frames: 1, alt: 'A woman in her late twenties balances on one foot, one leg long behind her, arms open, smiling toward the light.'},
  'y-summit': {file: 'gowm-y-summit.webp', w: 1736, h: 1382, foot: 0.8622, body: 954, frames: 1, alt: 'The two hikers on top of a rock, she points at the view, both smiling.'},
  'y-shot': {file: 'gowm-y-shot.webp', w: 575, h: 1291, foot: 0.974, body: 633, frames: 14, alt: 'A tall young man in a green T-shirt rises into a jump shot; the basketball leaves his hand and flies up.', scrub: true},
  'y-leap': {file: 'gowm-y-leap.webp', w: 1325, h: 964, foot: 0.9654, body: 734, frames: 12, alt: 'The dancer leaps across the stage, legs in a full split, arms open, high above her own shadow.', scrub: true},
  'm-ice': {file: 'gowm-m-ice.webp', w: 1322, h: 943, foot: 0.9264, body: 1181, frames: 1, alt: 'The basketball player in his forties sits on a wooden bench with one leg out and a towel over his shoulder, half smiling. His basketball rests on the floor.'},
  'm-car': {file: 'gowm-m-car.webp', w: 1060, h: 890, foot: 0.9568, body: 849, frames: 1, alt: 'The dancer in her forties stands by the roadside on the phone, calm, one arm around herself, a stopped car behind her with its hazard light on.'},
  'm-desk': {file: 'gowm-m-desk.webp', w: 1176, h: 886, foot: 0.8609, body: 936, frames: 1, alt: 'The hiker in her forties works at a laptop, her head resting on one hand, a small desk lamp beside her.'},
  'm-ball': {file: 'gowm-m-ball.webp', w: 870, h: 1185, foot: 0.9485, body: 1429, frames: 1, alt: 'The basketball player in his forties bends over, hands on his knees, catching his breath and looking after the others.'},
  'm-others': {file: 'gowm-m-others.webp', w: 1366, h: 1066, foot: 0.952, body: 1023, frames: 1, alt: 'Two other players ahead: one jogs on, the other has turned back with an open hand, asking.'},
  'm-dance': {file: 'gowm-m-dance.webp', w: 679, h: 957, foot: 0.9538, body: 902, frames: 1, alt: 'The dancer in her forties rests one hand on a wooden barre, one heel lifted off the floor, head bowed.'},
  'm-hike': {file: 'gowm-m-hike.webp', w: 1064, h: 1125, foot: 0.9303, body: 942, frames: 1, alt: 'The hiker in her forties has stopped, one boot on a rock and a hand on her thigh, waving the others on.'},
  'still-ball': {file: 'gowm-still-ball.webp', w: 1004, h: 329, foot: 0.5514, frames: 1, alt: 'The basketball on a wooden shelf, a little soft and dusty, beside a folded towel.'},
  'still-shoes': {file: 'gowm-still-shoes.webp', w: 961, h: 582, foot: 1.1907, frames: 1, alt: 'Soft ballet slippers, worn at the toe, hang from a plain wooden peg rail.'},
  'still-boots': {file: 'gowm-still-boots.webp', w: 1033, h: 523, foot: 0.8279, frames: 1, alt: 'Her worn hiking boots on a doormat, her small pack leaning beside them.'},
  'o-stand': {file: 'gowm-o-stand.webp', w: 896, h: 1155, foot: 0.9418, body: 942, frames: 1, alt: 'She is up and stepping toward us with her pack on, one hand raised, calling to the others.'},
  'p-40': {file: 'gowm-p-40.webp', w: 640, h: 786, foot: 0.9389, body: 635, frames: 8, alt: 'A woman of about 40 presses two small dumbbells overhead.', swing: true, period: 3.6},
  'p-60': {file: 'gowm-p-60.webp', w: 680, h: 780, foot: 0.9385, body: 732, frames: 8, alt: 'A man of about 60 lifts a kettlebell from the floor with a straight back.', swing: true, period: 3.8},
  'p-80': {file: 'gowm-p-80.webp', w: 600, h: 676, foot: 0.9172, body: 612, frames: 14, alt: 'A woman of about 80 with white hair and glasses walks at an easy pace with a small dumbbell in each hand.', loop: true, fps: 11},
  'o-stretch': {file: 'gowm-o-stretch.webp', w: 660, h: 722, foot: 0.9341, body: 760, frames: 13, alt: 'The dancer in her late sixties kneels on one knee and reaches one arm up and over, relaxed.', swing: true, period: 5},
  'o-squat': {file: 'gowm-o-squat.webp', w: 760, h: 724, foot: 0.9337, body: 669, frames: 9, alt: 'The hiker lowers herself toward a chair and stands again, arms out in front.', swing: true, period: 4.2},
  'o-lift': {file: 'gowm-o-lift.webp', w: 485, h: 859, foot: 0.9527, body: 812, frames: 7, alt: 'The same man in his late sixties curls an ordinary pair of small dumbbells, calm and at ease.', swing: true, period: 3.6},
  'o-ball': {file: 'gowm-o-ball.webp', w: 517, h: 737, foot: 0.9476, body: 718, frames: 10, alt: 'The same man in his late sixties, grey now, dribbles a basketball with a wide grin.', loop: true, fps: 12},
  'o-dance': {file: 'gowm-o-dance.webp', w: 846, h: 844, foot: 0.9638, body: 792, frames: 13, alt: 'The dancer in her late sixties, hair silver, balances on one leg with her arms wide open and her eyes up.', swing: true, period: 6},
  'o-hike': {file: 'gowm-o-hike.webp', w: 1000, h: 774, foot: 0.8966, body: 673, frames: 14, alt: 'The hiker in her late sixties walks in front and calls back over her shoulder to her partner, who is smiling.', loop: true, fps: 10},
  'm-partner': {file: 'gowm-m-partner.webp', w: 840, h: 1011, foot: 0.9335, body: 948, frames: 1, alt: 'Her partner, further on, turns to look back.'},
  'o-rise': {file: 'gowm-o-rise.webp', w: 774, h: 831, foot: 0.9242, body: 757, frames: 16, alt: 'The hiker, now in her late sixties with grey hair, reaches down to her boot, sits up, stands and takes hold of her pack straps, smiling.', scrub: true}
};
