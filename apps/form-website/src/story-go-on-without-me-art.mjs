// Picture metadata for the story "Go on without me". Files live in public/.
//   w, h    size of one frame in pixels
//   foot    height of the floor line in the picture, 0 top to 1 bottom
//   body    standing height of the person in picture pixels, so a scene shares one scale
//           (leave out for objects: the picture height is used instead)
//   frames  more than 1: a horizontal strip of equal frames, with `loop` and `fps`, or `scrub`
//   breath  optional second picture, same size, slowly cross-faded over the first
export const art = {
  'y-hike': {file: 'gowm-y-hike.webp', w: 900, h: 1200, foot: 0.95, body: 1080, frames: 1, breath: null, alt: 'A woman in her late twenties in an ochre top, dark trousers and hiking boots, mid-stride and looking back over her shoulder.'},
  'y-ball': {file: 'gowm-y-ball.webp', w: 900, h: 1200, foot: 0.95, body: 1110, frames: 1, breath: null, alt: 'A tall bearded man in a deep green top and dark shorts, holding a basketball on his hip.'},
  'y-dance': {file: 'gowm-y-dance.webp', w: 900, h: 1200, foot: 0.95, body: 1050, frames: 1, breath: null, alt: 'A Black woman with her hair in a bun, in a slate-blue top and dark practice trousers, one arm raised, ready to dance.'},
  'y-summit': {breath: null, file: 'gowm-y-summit.webp', w: 1161, h: 969, foot: 0.9467, body: 732, frames: 1, alt: 'The two hikers on top of a rock, she points at the view, both smiling.'},
  'y-shot': {file: 'gowm-y-shot.webp', w: 420, h: 700, foot: 0.95, body: 500, frames: 8, scrub: true, breath: null, alt: 'The basketball player rising into a jump shot.'},
  'y-leap': {file: 'gowm-y-leap.webp', w: 700, h: 700, foot: 0.95, body: 470, frames: 8, scrub: true, breath: null, alt: 'The dancer in a wide leap, high off the floor.'},
  'm-ice': {file: 'gowm-m-ice.webp', w: 900, h: 1200, foot: 0.95, body: 1080, frames: 1, breath: null, alt: 'The hiker in her forties, sitting with an ice pack on her knee.'},
  'm-car': {file: 'gowm-m-car.webp', w: 900, h: 1200, foot: 0.95, body: 1110, frames: 1, breath: null, alt: 'The basketball player in his forties with a bag on his shoulder, phone to his ear.'},
  'm-desk': {breath: null, file: 'gowm-m-desk.webp', w: 903, h: 639, foot: 0.9192, body: 718, frames: 1, alt: 'The hiker at a desk late in the evening, chin in her hand, lit by a small lamp and a laptop.'},
  'm-ball': {file: 'gowm-m-ball.webp', w: 900, h: 1200, foot: 0.95, body: 1110, frames: 1, breath: null, alt: 'The basketball player bent forward with his hands on his knees, catching his breath.'},
  'm-others': {file: 'gowm-m-others.webp', w: 1000, h: 1200, foot: 0.95, body: 1080, frames: 1, breath: null, alt: 'Two friends further ahead, stopping to look back.'},
  'm-dance': {file: 'gowm-m-dance.webp', w: 900, h: 1200, foot: 0.95, body: 1050, frames: 1, breath: null, alt: 'The dancer standing still with her arms folded, looking away.'},
  'm-hike': {breath: null, file: 'gowm-m-hike.webp', w: 817, h: 717, foot: 0.928, body: 723, frames: 1, alt: 'The hiker in her forties has stopped, one boot on a rock and a hand on her thigh, waving the others on.'},
  'still-ball': {file: 'gowm-still-ball.webp', w: 700, h: 600, foot: 0.9, frames: 1, breath: null, alt: 'A basketball resting on the floor.'},
  'still-shoes': {file: 'gowm-still-shoes.webp', w: 700, h: 600, foot: 0.9, frames: 1, breath: null, alt: 'A pair of ballet shoes set down side by side.'},
  'still-boots': {breath: null, file: 'gowm-still-boots.webp', w: 1033, h: 523, foot: 0.8279, frames: 1, alt: 'Her worn hiking boots on a doormat, her small pack leaning beside them.'},
  'o-lace': {breath: null, file: 'gowm-o-lace.webp', w: 731, h: 487, foot: 0.894, body: 723, frames: 1, alt: 'The hiker, now in her late sixties with grey hair, bends to tie her boots and looks up with a smile.'},
  'o-stand': {breath: null, file: 'gowm-o-stand.webp', w: 688, h: 946, foot: 0.9455, body: 723, frames: 1, alt: 'She is up and stepping toward us with her pack on, one hand raised, calling to the others.'},
  'p-40': {breath: null, file: 'gowm-p-40.webp', w: 645, h: 844, foot: 0.9389, body: 682, frames: 1, alt: 'A woman of about 50 presses two small dumbbells overhead.'},
  'p-60': {breath: null, file: 'gowm-p-60.webp', w: 731, h: 713, foot: 0.9276, body: 787, frames: 1, alt: 'A man of about 60 lifts a kettlebell from the floor with a straight back.'},
  'p-80': {file: 'gowm-p-80.webp', w: 900, h: 1200, foot: 0.95, body: 1030, frames: 1, breath: null, alt: 'A woman of about 80 standing up from a bench with a light weight in each hand.'},
  'o-stretch': {file: 'gowm-o-stretch.webp', w: 900, h: 1200, foot: 0.95, body: 1050, frames: 1, breath: null, alt: 'The dancer in her late sixties, silver hair in a bun, reaching into a side stretch.'},
  'o-squat': {breath: null, file: 'gowm-o-squat.webp', w: 774, h: 612, foot: 0.9157, body: 719, frames: 1, alt: 'The hiker lowers herself toward a chair and stands again, arms out in front.'},
  'o-lift': {file: 'gowm-o-lift.webp', w: 900, h: 1200, foot: 0.95, body: 1080, frames: 1, breath: null, alt: 'The hiker in her late sixties, lifting a pair of dumbbells.'},
  'o-ball': {file: 'gowm-o-ball.webp', w: 900, h: 1200, foot: 0.95, body: 1110, frames: 1, breath: null, alt: 'The basketball player in his late sixties, ball in hand, about to play.'},
  'o-dance': {file: 'gowm-o-dance.webp', w: 900, h: 1200, foot: 0.95, body: 1050, frames: 1, breath: null, alt: 'The dancer in her late sixties, one arm raised, dancing again.'},
  'o-hike': {file: 'gowm-o-hike.webp', w: 1100, h: 1200, foot: 0.95, body: 1080, frames: 1, breath: null, alt: 'The hiker in her late sixties walking in front, turning to call to her partner behind her.'},
  'm-partner': {breath: null, file: 'gowm-m-partner.webp', w: 645, h: 775, foot: 0.9334, body: 728, frames: 1, alt: 'Her partner, further on, turns to look back.'}
};
