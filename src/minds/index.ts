/** Mind construction and entrant manifests, independent of application composition. */
export { controller, NO_POSTURE, type Controller, type MindPreset } from "./catalog/controller.ts";
export { plainHandle, type Mind, type MindState, type MindHandle } from "./mind.ts";
export type { MindWiring, MindSurface } from "./catalog/controller.ts";
export type { MindDescription, ComponentDescription } from "./catalog/description.ts";
export type { BodyHost } from "./mind.ts";
export type { Entrant } from "./catalog/entrant.ts";
export type { Sight } from "./decider.ts";
