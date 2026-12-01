import { STRAIGHT_PUNCH_DATA } from "../../skills/strikes/straight-punch/data/registration.ts";
import { LOW_KICK_DATA } from "../../skills/strikes/low-kick/data/registration.ts";
import { KICK_DATA } from "../../skills/strikes/kick/data/registration.ts";
import { CLUB_BLOW_DATA } from "../../skills/strikes/club-blow/data/registration.ts";
import { BONK_DATA } from "../../skills/strikes/bonk/data/registration.ts";
import { SWORD_THRUST_DATA } from "../../skills/strikes/sword-thrust/data/registration.ts";
import { STRIKE_PREDICTORS_DATA } from "../../skills/strikes/data/registration.ts";

/** The application's strike data, in catalog registration order. */
export const STRIKE_DATA = {
  ...STRAIGHT_PUNCH_DATA,
  ...LOW_KICK_DATA,
  ...KICK_DATA,
  ...CLUB_BLOW_DATA,
  ...BONK_DATA,
  ...SWORD_THRUST_DATA,
  ...STRIKE_PREDICTORS_DATA,
};
