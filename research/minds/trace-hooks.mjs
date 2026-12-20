/**
 * **The load hooks a bout's decisions are read by** (`trace.mjs`): the tree search's root and the
 * Options it weighed (`move-prior-hook.mjs`), and the Option the selection took and the set that ran
 * on (`option-fork-hook.mjs`). Neither changes a decision unless asked to. They are registered before
 * the Mind's code loads, so a thread that traces imports this first, and the game's code after.
 */
import { register } from "node:module";

register("./move-prior-hook.mjs", import.meta.url);
register("../option-fork-hook.mjs", import.meta.url);
