import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { floorChalk } from "./chalk.ts";
import type { GroundPoint } from "../../../skills/framework/movement.ts";

/**
 * A route as the floor draws it: where it starts, the points it goes through, whether it is forced or an attack, and, where
 * it goes to a place, whose choice the place is: the person's, or the fighter's own.
 */
export interface DrawnRoute {
  readonly from: GroundPoint;
  readonly points: readonly GroundPoint[];
  readonly forced: boolean;
  readonly attacking: boolean;
  readonly goal: "person" | "own" | null;
}

/** Half a route's stroke across, m. */
const HALF_WIDTH = .045;

/** The cross where a route ends: how far its arms reach, and half their strokes across, m; the nearest a fighter is to it with it drawn. */
const CROSS = Object.freeze({ person: { arm: .34, halfWidth: .055 }, own: { arm: .22, halfWidth: .025 }, gone: .6 });

/** `points` without each point that stands where the one before it does. */
const withoutRepeats = (points: readonly GroundPoint[]): GroundPoint[] =>
  points.filter((point, i) => i === 0 || point.x !== points[i - 1]!.x || point.z !== points[i - 1]!.z);

/** The two strokes of a cross at `at` whose arms reach `arm`, an X to one who looks the way `yaw` (rad from +z toward +x). */
const cross = (at: GroundPoint, arm: number, yaw: number): GroundPoint[][] => [-1, 1].map(side => {
  const x = Math.sin(yaw + side * Math.PI / 4) * arm;
  const z = Math.cos(yaw + side * Math.PI / 4) * arm;
  return [{ x: at.x - x, z: at.z - z }, { x: at.x + x, z: at.z + z }];
});

/** The routes drawn on the floor (`movementRoutes`). */
export interface MovementRoutes {
  /** Draws `routes`, and no other. */
  update(routes: readonly DrawnRoute[]): void;
  dispose(): void;
}

/** Flat chalk strokes share floor-anchored grain as their paths change. */
export function movementRoutes(scene: Scene): MovementRoutes {
  const state = { strokes: [] as { mesh: Mesh; path: readonly GroundPoint[]; halfWidth: number }[] };
  const chalk = floorChalk(scene);
  const cool = chalk.stick("forced movement route", "#70d8e0");
  const warm = chalk.stick("movement route", "#ffe2a4");
  const attack = chalk.stick("attack route", "#ed6258");
  return {
    update(routes: readonly DrawnRoute[]): void {
      const looks = scene.activeCamera?.getForwardRay(1).direction;
      const yaw = looks ? Math.atan2(looks.x, looks.z) : 0;
      const shown = routes.flatMap(route => {
        const path = withoutRepeats([route.from, ...route.points]);
        if (path.length < 2) return [];
        const stick = route.forced ? cool : route.attacking ? attack : warm;
        const end = path.at(-1)!;
        const marked = route.goal && !route.attacking && Math.hypot(end.x - route.from.x, end.z - route.from.z) > CROSS.gone
          ? CROSS[route.goal] : null;
        return [{ path, halfWidth: HALF_WIDTH, stick },
          ...(marked ? cross(end, marked.arm, yaw).map(arm => ({ path: arm, halfWidth: marked.halfWidth, stick })) : [])];
      });
      while (state.strokes.length > shown.length) state.strokes.pop()!.mesh.dispose(false, false);
      shown.forEach(({ path, halfWidth, stick }, i) => {
        let stroke = state.strokes[i];
        if (!stroke) {
          const mesh = new Mesh("movement route", scene);
          mesh.isPickable = false;
          mesh.hasVertexAlpha = true;
          stroke = state.strokes[i] = { mesh, path: [], halfWidth };
        }
        const moved = stroke.halfWidth !== halfWidth || stroke.path.length !== path.length
          || path.some((point, j) => point.x !== stroke.path[j]!.x || point.z !== stroke.path[j]!.z);
        if (moved) {
          stroke.path = path.map(point => ({ x: point.x, z: point.z }));
          stroke.halfWidth = halfWidth;
          chalk.stroke(stroke.mesh, stroke.path, halfWidth);
        }
        stroke.mesh.material = stick;
      });
    },
    dispose(): void {
      for (const { mesh } of state.strokes) mesh.dispose(false, false);
      state.strokes = [];
      chalk.dispose();
    },
  };
}
