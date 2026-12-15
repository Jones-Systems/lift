// A Movement Assessment is numbers and short coaching text. A client that tries to send a clip, photo, frame, pose
// landmark series or device location learns that raw media is never accepted here, not merely that a field is unknown.
// This runs before schema parsing so every refusal of media carries one dedicated code.

const mediaKey = new RegExp([
  'video', 'frame', 'image', 'photo', 'picture', 'pixel', 'jpe?g', 'png', 'heic', 'base64', 'bytes', 'blob', 'data.?url',
  'uri', 'url', 'landmark', 'joint', 'keypoint', 'skeleton', 'exif', 'location', 'gps', 'media', 'thumbnail', 'snapshot',
  'audio', 'recording', 'clip(?:data|file|path|uri)?$',
].join('|'), 'i');
// The only schema field whose name contains a media word: a numeric ratio of usable frames, never frame content.
const allowedKeys = new Set(['validFrameRatio']);
const maxDepth = 6, maxNodes = 4000, maxString = 256, maxArray = 256;
const embedded = /^data:|[A-Za-z0-9+/=_-]{120,}/;

export function containsMedia(value: unknown): boolean {
  let nodes = 0;
  const visit = (current: unknown, depth: number): boolean => {
    if (++nodes > maxNodes || depth > maxDepth) return true;
    if (typeof current === 'string') return current.length > maxString || embedded.test(current);
    if (Array.isArray(current)) return current.length > maxArray || current.some(item => visit(item, depth + 1));
    if (current && typeof current === 'object') {
      return Object.entries(current).some(([key, child]) => (!allowedKeys.has(key) && mediaKey.test(key)) || visit(child, depth + 1));
    }
    return false;
  };
  return visit(value, 0);
}

const ownerFields = ['accountId', 'account_id', 'ownerId', 'owner_id', 'userId', 'user_id', 'email', 'id', 'createdAt'];
/** Identity comes from the verified session, never from the request body. */
export function claimsIdentity(value: unknown): boolean {
  return !!value && typeof value === 'object' && !Array.isArray(value) && ownerFields.some(field => Object.hasOwn(value, field));
}
