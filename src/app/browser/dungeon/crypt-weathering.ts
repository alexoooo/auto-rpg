import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import { CRYPT_ROOM_LOOK } from "../../../game/dungeon/crypt-archetypes.ts";
import type { CryptRoomPlan } from "../../../game/dungeon/crypt-plan.ts";
import { valueNoise } from "../render/glsl-noise.ts";

/** Earth walked in over the paving, set by eye: its colour; how wide the track is, and how much wider at its first point, m; and how
 * fast it thins at its edge, m. */
const EARTH = Object.freeze({ colour: "vec3(.062,.043,.028)", wide: .3, spill: 1.5, fades: .8 });
/** The bare ground outside a hole in the wall, set by eye: from so far out of the wall's middle to so far, and so far to either side, m;
 * and all that lies on it and is lower than `flat` is paving. */
const GROUND = Object.freeze({ from: .4, to: 2.1, aside: 1.6, flat: .06 });

/** The GLSL for the earth of `track`: how much of the paving at `p` lies under it, from 0 to 1 (`cryptEarth`), and the paving's colour then
 * (`cryptEarthOver`); how far out of the wall a place is and how far to the side of the hole's middle (`cryptOut`); whether it is on the
 * bare ground outside (`cryptGround`), and past the ragged end of that (`cryptGroundEnds`). */
function earthShader(track: CryptRoomPlan["track"]): string {
  const at = ({ x, z }: CryptRoomPlan["track"][number]) => `vec2(${x.toFixed(2)},${z.toFixed(2)})`;
  return `
    float cryptOff(vec2 p,vec2 a,vec2 b){vec2 along=b-a;return length(p-a-along*clamp(dot(p-a,along)/dot(along,along),0.0,1.0));}
    float cryptEarth(vec2 p){
      float off=length(p-${at(track[0]!)})-${EARTH.spill.toFixed(2)};
      ${track.slice(1).map((to, i) => `off=min(off,cryptOff(p,${at(track[i]!)},${at(to)}));`).join("\n")}
      off+=(cryptNoise(p*1.3+7.1)-.5)*.9+(cryptNoise(p*6.7)-.5)*.5;
      return (1.0-smoothstep(${EARTH.wide.toFixed(2)},${(EARTH.wide + EARTH.fades).toFixed(2)},off))*(.6+.4*cryptNoise(p*3.1+3.7));
    }
    vec2 cryptOut(vec2 p){
      vec2 outward=${at(track[0]!)}-${at(track[1]!)},from=p-${at(track[1]!)};
      return vec2(dot(from,outward),abs(from.x*outward.y-from.y*outward.x));
    }
    bool cryptGround(vec2 p){
      vec2 far=cryptOut(p);
      float from=${GROUND.from.toFixed(2)}+(cryptNoise(p*2.9)-.5)*.5;
      return far.x>from && far.x<${(GROUND.to + 2).toFixed(2)} && far.y<${GROUND.aside.toFixed(2)};
    }
    bool cryptGroundEnds(vec2 p){
      vec2 far=cryptOut(p);
      return length(vec2(max(far.x-.6,0.0),far.y*.9))>${(GROUND.to - .6).toFixed(2)}+(cryptNoise(p*2.3+1.9)-.5)*.9;
    }
    vec3 cryptEarthOver(vec3 paving,vec2 p){return mix(paving,${EARTH.colour}*(.5+cryptNoise(p*23.0)),.9*cryptEarth(p));}`;
}

/** World-space stains follow the actual paving surface, including fractured/sunken pieces. */
export class CryptWeathering extends MaterialPluginBase {
  /** One GLSL `if` a room: inside the room, the stain takes the soil and the strength of the room's kind, and the
   * paving is cleaner along the room's two centre axes. */
  private readonly regions: string;
  /** Whether earth lies on the paving, and the GLSL that says where. */
  private readonly earth: string;
  constructor(material: Material, plan: CryptRoomPlan) {
    super(material,"CryptWeathering",225,{});
    this.regions=plan.map.rooms.map(r=>{
      const {soil,strength}=CRYPT_ROOM_LOOK[plan.archetypes.find(a=>a.room===r.id)!.kind];
      return `if(p.x>${r.min.x-.5} && p.x<${r.max.x+.5} && p.y>${r.min.z-.5} && p.y<${r.max.z+.5}) {
        soil=vec3(${soil.join(',')});strength=${strength.toFixed(2)};
        traffic=1.0-smoothstep(0.5,1.8,min(abs(p.x-${r.centre.x.toFixed(1)}),abs(p.y-${r.centre.z.toFixed(1)})));
      }`;
    }).join('\n');
    this.earth=plan.track.length > 1 ? earthShader(plan.track) : "";
    this._enable(true);
  }
  override getClassName(){return "CryptWeathering";}
  override getCustomCode(shaderType: string){return shaderType==='fragment'?{
    // Nobody paved the ground outside.
    CUSTOM_FRAGMENT_MAIN_BEGIN:this.earth?`if(vPositionW.y<${GROUND.flat} && cryptGround(vPositionW.xz)) discard;`:'',
    CUSTOM_FRAGMENT_DEFINITIONS:`
      ${valueNoise("crypt", [41.73, 289.1])}
      vec3 cryptWeather(vec2 p){
        vec3 soil=vec3(.4,.32,.21);float strength=.35,traffic=0.0;
        ${this.regions??''}
        float broad=cryptNoise(p/2.1+19.7),fine=cryptNoise(p*8.3);
        float stain=smoothstep(.42,.76,broad*.8+cryptNoise(p*.91)*.2+fine*.07);
        return mix(vec3(1.0+traffic*.09),soil,stain*strength*(1.0-traffic*.4));
      }${this.earth??''}`,
    CUSTOM_FRAGMENT_BEFORE_LIGHTS:'surfaceAlbedo *= cryptWeather(vPositionW.xz);'
      +(this.earth?`surfaceAlbedo = cryptEarthOver(surfaceAlbedo,vPositionW.xz);`:''),
    // Earth is dull where wet stone shines. Named even where there is none: Babylon asks for the names from the base constructor.
    CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS:
      this.earth?'metallicRoughness.g = mix(metallicRoughness.g,1.0,cryptEarth(vPositionW.xz));':'',
  }:null;}
}

/** The earth under the paving of `plan`, seen in its joints and on the bare ground outside a hole in the wall, where it ends raggedly. */
export class CryptGround extends MaterialPluginBase {
  private readonly shader: string;
  constructor(material: Material, { track }: CryptRoomPlan) {
    // Without a define of its own it would be drawn by the wall's program (the traps' Babylon section).
    super(material,"CryptGround",225,{CRYPT_GROUND:true});
    this.shader=`${valueNoise("crypt", [41.73, 289.1])}${earthShader(track)}`;
    this._enable(true);
  }
  override getClassName(){return "CryptGround";}
  override getCustomCode(shaderType: string){return shaderType==='fragment'?{
    CUSTOM_FRAGMENT_DEFINITIONS:this.shader??'',
    CUSTOM_FRAGMENT_MAIN_BEGIN:'if(cryptGround(vPositionW.xz) && cryptGroundEnds(vPositionW.xz)) discard;',
    CUSTOM_FRAGMENT_BEFORE_LIGHTS:'surfaceAlbedo = cryptEarthOver(surfaceAlbedo,vPositionW.xz);',
  }:null;}
}
