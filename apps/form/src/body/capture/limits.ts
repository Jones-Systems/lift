// Session bounds shared with modules/form-photo-capture/ios/FormPhotoFrames.swift. A test keeps the two files equal.

/** Longest time the camera stays open for one visit while no photo is held. */
export const CAMERA_LIMIT_MS = 300_000;
/** Longest time any photo is held, counted from the first one. Retakes and extra stands never extend it. */
export const PHOTO_LIMIT_MS = 180_000;
/** Burst frames kept each time the person holds a position. */
export const BURST_FRAMES = 10;
/** Most stands held for one view. */
export const MAX_STANDS = 3;
/** Most memory all held frames may use. */
export const MAX_HELD_BYTES = 96 * 1024 * 1024;
