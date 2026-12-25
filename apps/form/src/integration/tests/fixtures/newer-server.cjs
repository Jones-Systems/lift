// The same reply from a server newer than this app: every object in it holds one field the app has never seen.
const newerReply = value => Array.isArray(value) ? value.map(newerReply)
  : value && typeof value === 'object' ? { ...Object.fromEntries(Object.entries(value).map(([key, item]) => [key, newerReply(item)])), addedLater: 1 } : value;
module.exports = { newerReply };
