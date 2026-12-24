// Public entry for the Activity lane (root wiring imports only from here).
// Contracts, resources and drafts are owned by the parser lane; screens/model.ts is the UI presentation model.
// ActivityEntryConsumer connects authoritative reads and the root-owned draft controller without rendering.
// Screens live in ./presentation and are off by default. With EXPO_PUBLIC_FORM_ACTIVITY=1 the root passes
// createActivityRenderer() to FormRuntime, and ActivityHomeEntry shows the Home entry unless the server has activity off.
export type * from './contracts';
export { ActivityResources } from './resources';
export type { ActivityApi, ActivityEntryQuery, ActivityListQuery } from './resources';
export { DraftController, freezeCaptureContext } from './drafts';
export type { CaptureContext, DraftPhase, DraftResult, DraftState } from './drafts';
export * from './screens/model';
export { ActivityEntryConsumer } from './entryConsumer';
export type { ActivityEntryBinding, ActivityEntryState, ActivityCaptureInput, ActivityRead, ActivityVoidIntent, ActivityScheduleInput, ActivityScheduleIntent, ActivityPersonalCreateIntent, ActivityPersonalChangeIntent, ActivityCalendarIntent } from './entryConsumer';
