// Screens that only hold a place for now. An area takes a screen off its own line once it is really designed.
// Everything not listed here is a designed screen.
export const standIns = {
  today: ['plan', 'day', 'move-day', 'add-move'],
  workout: ['change', 'pause'],
  learn: ['progress', 'session', 'trend', 'learn', 'article', 'alignment'],
  body: ['body', 'sore', 'unwell', 'health', 'get-help'],
  people: ['people', 'group', 'share', 'trainer', 'coach'],
  snacks: ['snacks', 'reminders', 'home-screen'],
  account: ['more', 'membership', 'settings', 'permissions', 'help', 'trouble'],
  library: [],
  first: ['first'],
} as const satisfies Record<string, readonly string[]>;
export const isStandIn = (screen: string) => (Object.values(standIns) as readonly (readonly string[])[]).some((list) => list.includes(screen));
