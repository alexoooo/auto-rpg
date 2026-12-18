import { routeTechnique, type StagedConfig } from "../shared/staged/techniques.ts";

/** Rock from the front onto the feet in one push through the hands. */
export const ROCK_UP = routeTechnique("rock-up", "Rock up");

declare module "../shared/technique.ts" {
  interface TechniqueConfigs {
    readonly "rock-up": StagedConfig<"rock-up">;
  }
}
