import { CENTRE_AIM } from "../../skills/perception/centre-aim.ts";
import { NEAREST_AIM } from "../../skills/perception/nearest-aim.ts";
import { SURFACE_AIM } from "../../skills/strikes/aims/surface.ts";
import { TELLING_AIM } from "../../skills/strikes/aims/telling.ts";

/** The registered aiming implementations, in picker order. */
export const AIMS = Object.freeze({ centre: CENTRE_AIM, surface: SURFACE_AIM, nearest: NEAREST_AIM, telling: TELLING_AIM });
