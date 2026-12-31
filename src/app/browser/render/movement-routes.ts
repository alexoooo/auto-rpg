import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { floorChalk } from "./chalk.ts";
import type { GroundPoint } from "../../../skills/framework/movement.ts";

/** A route as the floor draws it: where it starts, the points it goes through, and whether it is forced or an attack. */
export interface DrawnRoute {
  readonly from: GroundPoint;
  readonly points: readonly GroundPoint[];
  readonly forced: boolean;
  readonly attacking: boolean;
}

/** Half a route's stroke across, m. */
const HALF_WIDTH = .045;

/** `points` without each point that stands where the one before it does. */
const withoutRepeats = (points: readonly GroundPoint[]): GroundPoint[] =>
  points.filter((point, i) => i === 0 || point.x !== points[i - 1]!.x || point.z !== points[i - 1]!.z);

/** The routes drawn on the floor (`movementRoutes`). */
export interface MovementRoutes {
  /** Draws `routes`, and no other. */
  update(routes: readonly DrawnRoute[]): void;
  dispose(): void;
}

/** Flat chalk strokes share floor-anchored grain as their paths change. */
export function movementRoutes(scene: Scene): MovementRoutes {
  const state = { strokes: [] as { mesh: Mesh; path: GroundPoint[] }[] };
  const chalk = floorChalk(scene);
  const cool = chalk.stick("forced movement route", "#70d8e0");
  const warm = chalk.stick("movement route", "#ffe2a4");
  const attack = chalk.stick("attack route", "#ed6258");
  return {
    update(routes: readonly DrawnRoute[]): void {
      const shown = routes
        .map(route => ({ ...route, points: withoutRepeats([route.from, ...route.points]) }))
        .filter(route => route.points.length > 1);
      while (state.strokes.length > shown.length) state.strokes.pop()!.mesh.dispose(false, false);
      shown.forEach((route, i) => {
        let stroke = state.strokes[i];
        if (!stroke) {
          const mesh = new Mesh("movement route", scene);
          mesh.isPickable = false;
          mesh.hasVertexAlpha = true;
          stroke = state.strokes[i] = { mesh, path: [] };
        }
        const moved = stroke.path.length !== route.points.length
          || route.points.some((point, j) => point.x !== stroke.path[j]!.x || point.z !== stroke.path[j]!.z);
        if (moved) {
          stroke.path = route.points.map(point => ({ x: point.x, z: point.z }));
          chalk.stroke(stroke.mesh, stroke.path, HALF_WIDTH);
        }
        stroke.mesh.material = route.forced ? cool : route.attacking ? attack : warm;
      });
    },
    dispose(): void {
      for (const { mesh } of state.strokes) mesh.dispose(false, false);
      state.strokes = [];
      chalk.dispose();
    },
  };
}
