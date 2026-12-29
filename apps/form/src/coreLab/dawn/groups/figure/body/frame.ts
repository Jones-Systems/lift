// Where the camera stands, shared by the live body and its still picture so that one can take the other's place unseen.

/** A long lens: body proportions stay true and the near side does not loom. */
export const FOV = 0.27;
/** Half the height and width a whole rep takes on screen, and how far it comes towards the camera, in metres. */
export type Reach = { tall: number; wide: number; near: number };

/** The distance at which a whole rep fits a picture this many times as wide as it is high. */
export const fitDistance = ({ tall, wide, near }: Reach, aspect: number): number => (Math.max(tall, wide / aspect) / Math.tan(FOV / 2) + near * 0.45) * 1.05;
/** How many picture heights one metre takes at the middle of the body. */
export const metre = (reach: Reach, aspect: number): number => 1 / (2 * Math.tan(FOV / 2) * fitDistance(reach, aspect));
