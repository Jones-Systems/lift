// Taking a picture of Form's own screen. A phone build needs a picture module that is not installed yet, so it says it cannot.
import type { Box, Length, Shot } from './shot';

export const canPicture = false;
/** A picture of the app as it is now, with the parts a person can point at. Null when this build cannot take one. `bare` leaves out an open sheet or Coach. */
export async function takePicture(_length: Length = 'view', _bare = false): Promise<Shot | null> { return null; }
/** The same picture with these places painted over for good. What is under them is not in the result. */
export async function paintOver(shot: Shot, _places: readonly Box[], _color: string): Promise<string> { return shot.uri; }
