import { EMPTY_LOADOUT } from "../../core/bodies/items/carried.ts";
import { deepFreeze } from "../../core/state.ts";
import type { DungeonBattle, DungeonMap } from "./map.ts";
import type { TorchPlacement } from "./dressing.ts";

/** The Rootbound Crypt's single encounter, shared by setup and the run. */
export const REFERENCE_BATTLE: DungeonBattle = deepFreeze({
  exitDoor: 0,
  leave: "cleared",
  loadout: EMPTY_LOADOUT,
  party: { kind: "clearer" },
  enemies: { kind: "mob" },
  enemy: { model: "skeleton", attributes: { hp: 2 } },
});

/** Authored metre-space layout. Rendering and headless gameplay consume the same obstacles. */
export function referenceChamber(seed = 271828): DungeonMap {
  const size=22;
  const floor=new Uint8Array(size*size);
  const room=(x0:number,z0:number,x1:number,z1:number)=>{for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++)floor[z*size+x]=1;};
  room(4,5,15,13);
  room(8,2,10,4);
  room(8,14,10,18);
  return {seed,size,floor,battle:REFERENCE_BATTLE,rooms:[{id:0,min:{x:4,z:5},max:{x:15,z:13},centre:{x:9,z:9}}],
    doors:[{id:0,point:{x:9,z:14},axis:"z",open:false}],start:{x:9,z:5.5},exit:{x:9,z:15.5},
    spawns:[{x:5.5,z:10.5},{x:12.5,z:10.5},{x:12,z:8.5}],
    obstacles:[{id:"reference.sarcophagus",x:12.8,z:6.6,width:2.5,depth:1.15,height:1.1,blocksSight:false}]};
}
/** The reference chamber's opening vertical half-span, m, set by eye. */
export const REFERENCE_ZOOM=6.5;
/** The reference chamber's two fires, each in a niche of its wall: the wall cell it stands in, the way it faces, and where its
 * flame and its light stand, m. */
export const REFERENCE_TORCHES: readonly TorchPlacement[] = [
  {kind:"niche",room:0,cell:{x:3,z:9},facing:{x:1,z:0},flame:{x:3.2,y:1.45,z:9},light:{x:3.6,y:1.5,z:9},intensity:16},
  {kind:"niche",room:0,cell:{x:12,z:14},facing:{x:0,z:-1},flame:{x:12.4,y:1.45,z:13.8},light:{x:12.4,y:1.5,z:13.4},intensity:16},
];
