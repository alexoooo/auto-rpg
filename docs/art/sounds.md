# The sounds

What a fight and a crypt sound of is recorded, in `public/assets/sounds/`: committed as given but for their names, save the
fire and the drips, which are cut from longer ones. All are CC0, from [OpenGameArt](https://opengameart.org). What a touch
is heard as is `soundsOf` and `footOf`, and how loud a swing is, `swishStrength` (`src/game/audio/`); what each sound is made
of is `RECORDINGS` (`src/app/browser/audio/recordings.ts`); the levels are `MIX` (`src/app/browser/audio/game-audio.ts`). Only the crypt's still air, a low noise, is synthesized there.

| Files | Heard as | Pack | Its author | Given as |
| --- | --- | --- | --- | --- |
| `boot-1` to `5` | a boot's heel | [50 RPG sound effects](https://opengameart.org/content/50-rpg-sound-effects) | Kenney | `footstep00` to `03`, `09` |
| `armour-1` to `4` | worn armour shaken | the same | Kenney | `clothBelt`, `clothBelt2`, `beltHandle1`, `beltHandle2` |
| `grit-1` to `6` | a sole's scuff | [Fantozzi's Footsteps](https://opengameart.org/content/fantozzis-footsteps-grasssand-stone) | Fantozzi | `StoneL1`, `R1`, `L2`, `R2`, `L3`, `R3` |
| `pad-1` to `4` | a bare foot or paw | [Footsteps Leather, Cloth, Armor](https://opengameart.org/content/footsteps-leather-cloth-armor) | HaelDB | `step_cloth1` to `4` |
| `claw-1` to `6` | a paw's claws | [Metal footsteps on concrete](https://opengameart.org/content/metal-footsteps-on-concrete) | Thimras | `metal_steps_20` to `25` |
| `bone-step-1` to `6` | a skeleton's foot | the same | Thimras | `metal_steps_01` to `06` |
| `rattle-1` to `10` | the bones over it, or as they fall | [Bones rattle](https://opengameart.org/content/bones-rattle) | congusbongus | `0` to `9` |
| `punch-1` to `8` | a blow on flesh | [37 hits/punches](https://opengameart.org/content/37-hitspunches) | Independent.nu | `hit12`, `14`, `15`, `17`, `18`, `26`, `28`, `29` |
| `pat-1`, `2` | a light touch on flesh | [10 impact/shield blocks](https://opengameart.org/content/10-impactshield-blocks) | StarNinjas | `impact.5`, `7` |
| `cushion-1` | the same | [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack) | artisticdude | `cloth-heavy` |
| `fall-1` to `5` | a body on the ground, and the weight of a heavy blow | [12 wet towel sounds](https://opengameart.org/content/12-wet-towel-hittingfallingpunching-floor-sounds) | qubodup | `03`, `07` to `10` |
| `drop-1`, `2` | the same | [75 breaking, falling, hit](https://opengameart.org/content/75-cc0-breaking-falling-hit-sfx), [80 RPG](https://opengameart.org/content/80-cc0-rpg-sfx) | rubberduck | `bfh1_hit_07`, `misc_02` |
| `bone-1` to `5` | bone struck, or on the ground | [100 metal and wood](https://opengameart.org/content/100-cc0-metal-and-wood-sfx), [100 SFX](https://opengameart.org/content/100-cc0-sfx) | rubberduck | `wood_hit_05`, `06`, `03`; `wooden_02`, `03` |
| `crack-1` to `3` | bone struck hard | 100 metal and wood, 75 breaking | rubberduck | `wood_cracking_02`, `04`; `bfh1_rock_falling_06` |
| `wood-1` to `5` | a club | 100 metal and wood, 80 RPG | rubberduck | `wood_hit_04`, `08`; `wood_02`, `03`, `05` |
| `metal-1` to `4` | a blade or a buckler | [20 Sword Sound Effects](https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes) | StarNinjas | `sword_clash.1`, `5`, `7`, `10` |
| `metal-5`, `6` | the same | 100 metal and wood, 75 breaking | rubberduck | `metal_hit_01`, `bfh1_metal_hit_02` |
| `gore-1`, `2` | flesh cut off | [Impact](https://opengameart.org/content/impact) | qubodup | `qubodupImpactMeat01`, `02` |
| `scatter-1`, `2` | bones cut off, or falling in a heap | 80 RPG | rubberduck | `stones_01`, `04` |
| `swing-1` to `9` | a limb or a blade cutting the air | [Swish: bamboo stick weapon swhoshes](https://opengameart.org/content/swish-bamboo-stick-weapon-swhoshes) | qubodup | `swosh-19`, `18`, `13`, `43`, `39`, `20`, `26`, `03`, `36` |
| `fire-1` | a torch | [Fireplace Sound loop](https://opengameart.org/content/fireplace-sound-loop) | PagDev | `fire`, 12 s from 5 s in, its end faded into its beginning |
| `drip-1` to `6` | water in a crypt | [Dripping water loop](https://opengameart.org/content/dripping-water-loop) | qubodup | `atmosbasement`, the drips at 1.5, 5.6, 6.4, 8.5, 9.6 and 15.6 s |

**A recording is chosen by listening, never by its name**: `chainmail1` of a pack is heard as wet tearing, and one of the 37
punches as a gunshot. A new one needs no editing: as it loads it is cut to where its sound begins, cleared of its rumble and
brought to the others' loudness (`READY`, `recordings.ts`).

**A level is judged over the music, and never from a recording made louder to be heard**: a swing's was once, and played at
-60 dB beside steps at -40.
