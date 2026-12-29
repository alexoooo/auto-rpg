/**
 * **A body's other side**: what one side does, said for the other. A limb's channels change sides, and the trunk's turn and
 * side bend, which are counted toward the right, change sign.
 */

/** A channel's, a segment's or a joint's name on the body's other side: its `.left` and `.right` swapped. */
export const opposite = (name: string): string =>
  name.replace(/\.(left|right)\b/g, (_, side: string) => side === "left" ? ".right" : ".left");

/** The sign a channel's angle or push takes on the other side: the trunk's turn and side bend the other way, all else the same. */
export const mirrorSense = (channel: string): 1 | -1 => / (lateral flexion right|rotation right)$/.test(channel) ? -1 : 1;

/** `posture` for the body's other side. */
export const mirrorPosture = (posture: Readonly<Record<string, number>>): Readonly<Record<string, number>> =>
  Object.fromEntries(Object.entries(posture).map(([name, angle]) => [opposite(name), mirrorSense(name) * angle]));
