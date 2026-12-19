import { routeTechnique, type StagedConfig } from "../shared/staged/techniques.ts";

/** Turn onto the front and rock back onto the feet in one attempt. */
export const ROCK_UP = routeTechnique("rock-up", "Rock up");

declare module "../shared/technique.ts" {
  interface TechniqueConfigs {
    readonly "rock-up": StagedConfig<"rock-up">;
  }
}
