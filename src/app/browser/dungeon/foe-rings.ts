import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Point } from "../../../game/dungeon/map.ts";
import { floorChalk } from "../render/chalk.ts";

/** What a ring is drawn round: where it stands, and how far out the ring goes, m. */
export interface Ringed {
  readonly circle: number;
  feet(): Point;
}

/**
 * How a ring is drawn, set by eye: its colour, how many times the hand goes round and half its stroke across, m. The foe being
 * fought has a heavy red one, gone over twice, and the one a click would pick a pale one.
 */
const RINGS = Object.freeze({
  fought: Object.freeze({ color: "#ff5a48", laps: 2.1, halfWidth: .05 }),
  pointed: Object.freeze({ color: "#fff6e0", laps: 1.5, halfWidth: .05 }),
});

/** The radius the strokes are made at, m, and the points in one time round. A ring of another radius is this one scaled. */
const MADE = Object.freeze({ radius: .7, points: 40 });

/** How far a body's middle goes before its ring comes along, m, so that a ring does not shake with every sway. */
const SWAY = .08;

/** A circle as a hand draws it: not quite round, and never closing where it began. */
function handDrawn(laps: number): Point[] {
  return Array.from({ length: Math.round(laps * MADE.points) + 1 }, (_, i) => {
    const angle = i / MADE.points * 2 * Math.PI;
    const radius = MADE.radius * (1 + .025 * Math.sin(1.7 * angle + 1) + .012 * Math.sin(4.3 * angle));
    return { x: radius * Math.cos(angle), z: radius * Math.sin(angle) };
  });
}

/** One ring: its mesh, what it is round now, and where it lies. */
interface Ring {
  readonly mesh: Mesh;
  round: Ringed | null;
  at: Point;
}

/**
 * **The chalk rings on the floor under two foes**: the one being fought and the one a click would pick. One that is both has
 * the first alone.
 */
export class FoeRings {
  private readonly scene: Scene;
  private readonly chalk;
  private readonly rings = new Map<keyof typeof RINGS, Ring>();

  constructor(scene: Scene) {
    this.scene = scene;
    this.chalk = floorChalk(scene);
  }

  /** Draws the rings where those they are round stand now; null draws none. */
  show(fought: Ringed | null, pointed: Ringed | null): void {
    this.place("fought", fought);
    this.place("pointed", pointed === fought ? null : pointed);
  }

  dispose(): void {
    for (const { mesh } of this.rings.values()) mesh.dispose();
    this.rings.clear();
    this.chalk.dispose();
  }

  private place(name: keyof typeof RINGS, round: Ringed | null): void {
    const ring = this.rings.get(name) ?? (round ? this.make(name) : null);
    if (!ring) return;
    ring.mesh.setEnabled(round !== null);
    if (round) {
      const feet = round.feet();
      const away = Math.hypot(feet.x - ring.at.x, feet.z - ring.at.z);
      const along = ring.round !== round ? 1 : away > SWAY ? 1 - SWAY / away : 0;
      ring.at = { x: ring.at.x + (feet.x - ring.at.x) * along, z: ring.at.z + (feet.z - ring.at.z) * along };
      ring.mesh.position.set(ring.at.x, 0, ring.at.z);
      const scale = round.circle / MADE.radius;
      ring.mesh.scaling.set(scale, 1, scale);
    }
    ring.round = round;
  }

  private make(name: keyof typeof RINGS): Ring {
    const { color, laps, halfWidth } = RINGS[name];
    const mesh = new Mesh(`foe ring.${name}`, this.scene);
    mesh.isPickable = false;
    mesh.hasVertexAlpha = true;
    mesh.material = this.chalk.stick(`foe ring.${name}`, color);
    this.chalk.stroke(mesh, handDrawn(laps), halfWidth);
    const ring: Ring = { mesh, round: null, at: { x: 0, z: 0 } };
    this.rings.set(name, ring);
    return ring;
  }
}
