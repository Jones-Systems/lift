// The story, scene by scene. Shared by the build (still pictures) and the page (moving pictures).
// World units: every scene is 900 units tall and `width` units wide. `foci` is where the camera looks
// (x, in world units) as the visitor scrolls; `length` is how many screens of scrolling the scene lasts.
export const scenes = [
  {id: 'young', width: 1600, length: 1.5, foci: [300, 800, 1300], at: .5, say: ['You could do', 'anything.'],
    alt: 'Morning. A curly-haired hiker and her partner stride uphill, a tall man dribbles a basketball, and a dancer turns on her toes. Points of light glow at every joint.'},
  {id: 'joy', width: 4800, length: 2.4, foci: [800, 2400, 4000], at: .5, say: ['And it felt', 'like flying.'],
    alt: 'The hiker throws her arms wide on a summit, the basketball player rises into a jump shot, and the dancer crosses the stage in a full leap.'},
  {id: 'life', width: 3000, length: 2.1, foci: [560, 1500, 2440], at: .5, say: ['Then', 'life happened.'],
    alt: 'The basketball player sits on a bench holding an ice pack to his ankle. The dancer stands by a stopped car, talking quietly on the phone. The hiker works at a cubicle desk by lamplight. One by one, points of light dim.'},
  {id: 'slow', width: 1600, length: 1.2, foci: [560, 1080], at: .5, say: ['Keeping up', 'got harder.'],
    alt: 'On the court the others race away with the ball. The basketball player, a little older, slows with his hands on his knees.'},
  {id: 'wait', width: 2200, length: 1.7, foci: [560, 1640], at: .5, say: ['Some days,', 'the body said wait.'],
    alt: 'In the studio the dancer prepares for a turn, then stops with a hand on her back. On the trail the hiker leans on her pole while her partner looks back and waits.'},
  {id: 'away', width: 1600, length: 1, foci: [330, 800, 1290], at: .5, say: ['So they', 'put it away.'],
    alt: 'Late light in a quiet garage. A basketball rests on a shelf, dance shoes hang from a hook and hiking boots stand by the door. On the wall fall the faint shadows of the three as they used to move.'},
  {id: 'turn', width: 1600, length: 3, foci: [300, 800, 1300, 800], at: .96, say: ['But it doesn’t', 'have to be this way.'],
    alt: 'The hiker, the basketball player and the dancer sit folded and small. Light returns joint by joint, sideways across all three, until they rise and fill the screen again.'},
  {id: 'told', width: 3300, length: 2.4, foci: [560, 1500, 2740], at: .5, say: ['We were told older', 'means less.'],
    alt: 'The three friends watch, cheering, as a swimmer of about 40, a runner of about 60 and a climber of about 80 go past in full stride.'},
  {id: 'ordinary', width: 1600, length: 1.5, foci: [300, 800, 1300], at: .5, say: ['Nothing extreme.', 'Move well. Lift a little.'],
    alt: 'A bright living room. The hiker squats holding one round weight, the basketball player loosens his hips and ankles, and the dancer lifts two small dumbbells.'},
  {id: 'back', width: 1600, length: 1.6, foci: [300, 800, 1300], at: .6, say: ['Back in', 'what they love.'],
    alt: 'Silver-haired now, the hiker and her partner reach a ridge, the basketball player shoots, and the dancer turns. Every point of light is glowing and they fill the view.'},
];
