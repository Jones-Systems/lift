# The sample clips

One file holds both, one after the other. Frames 0 to 394 are the first clip, 395 to 448 the second.

## First: four squats, twice

- "Woman Doing a Squat Exercise" by olia danilevich, Pexels video 5025965:
  https://www.pexels.com/video/woman-doing-a-squat-exercise-5025965/
- Pexels License, https://www.pexels.com/license/ (free to use and change; credit is not required; no endorsement is implied).
- Changed: cropped around the person, steadied, made smaller, sound removed. The person is not altered.

## Second: one squat that stops higher

- Pexels video 4158861: https://www.pexels.com/video/4158861/ . Two people squat facing each other. Only the person on the right is used.
  The maker's name is not known yet: the page that shows it could not be read by a program. The license does not ask for credit.
- Pexels License, as above.
- Changed: cropped around that person, made larger, set to 25 frames a second at the same speed. Sound removed. The person is not altered.

## The points

`points.json` has one row for each of the 449 frames: shoulder, elbow, wrist, hip, knee and ankle on the near side, as x and y in
thousandths of the picture. They were measured from the clips by software and smoothed. None was placed by hand.

- In the first clip, dark leggings make the hip hard to see: a strict check counts it as seen in only a few frames.
- In the second, every point was seen in every frame, with a confidence of 0.65 or more.
- Neither clip says how level the camera was, so angles within 7 degrees of a limit are called too close to call.
