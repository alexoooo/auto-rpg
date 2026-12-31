# A sword slash that cuts whatever it meets

**Planned 2026-12-30.** The owner: "I want to develop a sword attack. It should be implemented in a clean and general way, similarly in concept to the existing new strike plan
(i.e. it shouldn't have anything about the target hard-coded)." Of the kind of attack, a diagonal slash, and of whom it is made on, the Warrior with a sword and an empty off hand: "Yes to both".

**The slash**: the sword comes down from over the shoulder of the hand that holds it to the opposite hip. It is `sword/slash`, shown as "Sword slash", the first strike made as
[the strike plan](2026-12-29-strike-aiming.md) means strikes to be: it does one motion, says what that motion would meet, and the Option says whether that is worth it.

## Why this one

- **One sweep passes every height from a head to a thigh**, so one motion is of use on many foes. A thrust meets one point, a level cut one height.
- **The sword has only its thrust**, which landed none of 16 in the fingerprint's drill cells on 2026-12-29.
  In a fight it does land: in one bout against a still foe and one against himself, the other hand empty, the point went in three times, for 1.3 of a man's 6 hp each time on average.
  His fist took .12 a touch, grazes counted.
- **The rules favour an edge**: a joule of it wounds 5.7 times a blunt one, and only a cut takes a limb off.

## What is true today

- **There was a cut, and it failed**: 7 of 288 trials landed, 127 missed, 33 fell (`c414a4d99`). It was the club's swing with an edge: each foot placed for the target, then pushes timed blind.
- **A blade cuts only edge first**: where the surface it meets faces the edge within 37 degrees (`alignment` .8, `src/core/bodies/items/sword.ts`). Else the touch is blunt.
  The grip lays the blade square to the hand, so the wrist has to bring the edge round (`13ad8999e`).
- **A blow along a set path was weak**: 2 to 7 J, a tenth of a swing's ([weapon strikes](../approaches/weapon-strikes.md)). But the low kick is a set path too, joint by joint, and it is the Warrior's best blow.
- **His Mind does not know what a blade is worth.** The thrust is priced by a guess: it lands three times in ten, at 5 m/s, and hurts as a blunt blow does (`blowLife`).
  In those two bouts that came to .02 to .03 of the foe's life a throw, no more than a punch (.03) and less than a kick (.04 to .05), and a thrust that went in took up to .25. A slash would be priced as low.
- **The kick already works as the slash should.** It knows its path from its own joints (`legSwing`), finds the first part of the foe that path crosses and how fast
  (`firstCrossing`, `src/skills/perception/sweep.ts`), and is priced by that. It is aimed at the region `any`.

## The motion

Written by hand from how a person cuts, stage by stage, each begun when the body is there and not by a clock:

1. **Wind**: the trunk turns toward the sword hand, the hand goes up over its shoulder, the elbow bent, the blade back.
2. **Cut**: the trunk turns back, the upper arm comes down and across, the elbow straightens, and the wrist keeps the edge on the way the blade goes.
3. **Follow**: on past what it met, to the opposite hip.
4. **Recover**: back to the guard.

- **It holds the arm and the trunk and leaves the legs alone**, so it can be thrown on a walk, as his punches are. It places no feet: that took 1.4 of the old swing's 1.9 s.
- **Its joint angles are one set for the right hand**, mirrored for the left. Its path is worked out from the body's own arm and the item's own edge, so another body or a longer blade changes the path and not the code.
- **Not trained.** Its settings are times and angles. A network is a later question, and only if the hand-written motion works some of the time.

## What it answers, and what it never names

- Asked about a foe, it answers with the first part the blade would cross, where, how fast and when, from the hilt end, the middle and the far end of the edge.
- **A part it would meet with the flat, or with the hilt or the hand first, it does not claim to cut.** That is read from the item's own faces.
- Not in reach, it says where to stand: where the middle of its path would cross the foe's nearest surface.
- It crosses nothing: it is not on offer there. So a man lying flat is left to other skills, by the path and not by a rule about lying.
- **No part, no height, no kind of foe is named** in the skill or its Option. Its region is `any`.

## What is shared and not copied

The kick's forecast is written for a leg. What it does with a path once it has one (go on with the foe's motion, find the crossing, say `ready` or `position`) moves into one place
that both use, and the kick then plays the same to the last digit. If that cannot be done cleanly the slash gets its own, and the commit says why.
The strike plan's step 2 (`stroke-path.ts`) is that same place: whichever is built first, the other uses it.

## The steps

Each is committed on main by itself. **No fight without the slash may move** (the fingerprint), but where step 3 makes the new price every Mind's own: that commit names each case it moves.

**"Surely"** is past the 95 in 100 error of the same starts paired, as the hub says it. Falls are told beside every reading and decide nothing: wins do.

**The plan ends in one of three ways**, each with what was read written down: he has the slash; it stays to be picked; or it stopped at step 1 or 2, and nothing new is in the game.

### 1. Can the body do it?

About 30 slashes in the air, from standing and walking, no foe, and his straight punch thrown the same way beside them. Read from the physics: how fast the middle and the far end of the edge go, how far the edge is from the way it goes, how far
the blade strays from the path worked out, and whether he falls. For scale, men swing a .65 m rod at 23.9 m/s at the tip ([strikes](../reference/human-strike-reference.md)).

**It goes on if**, over the middle half of the cut:

- the edge is within its 37 degrees in at least 9 throws of 10;
- by the game's own rules (the mass, the speed read, the price of an edge), the middle throw would take more life from a bare chest than the punch's middle throw;
- he falls no more often than with the punch.

**It stops if** the first motion and three reworkings of it, each for a cause seen in a trace, do not get there. Then the approaches say what was read, and the plan ends.

### 2. It foretells what it meets

Thrown 100 times at the Warrior and 100 at the Crypt's skeleton, half of each standing and half walking: is the part it meets the one it foretold, edge first?

- **It goes on if** over the 200 it is right more often than "the nearest part to the blade", by more than twice the error.
- **It stops if** it is not after two mends, as the strike plan stops there: an Option that chose by it would be guessing.

### 3. It can be picked

- In the Skills panel, the Mind editor and the orders: "Sword slash", by its own label as "Sword thrust" is. Its data, its Option (`strike-slash`) and its drill come from its line in `STRIKES`.
- A look at it by the hub, and by eye in the Arena.
- **No character has it yet.** *Done when* over 16 bouts a Warrior given it throws it of his own choice, and at least one throw wounds with the edge.
  Where that is not so after two mends, it stays to be picked, and the plan ends.
- **The guess prices a blow by what it would meet the foe with**: the edge as an edge, the point as a point, by the game's own rules. The forecast says which.
  This is for every blade and names none, so it changes how often he thrusts too. It is a commit of its own and a setting of the Mind, off, and the hub plays it before the slash:
  the Warrior with a sword, with it beside without it, 144 starts against himself. Not surely worse, it becomes every Mind's own price and the setting goes, so a blow is priced one way. Surely worse, it stays off, and step 4 plays the slash both with it and without.

### 4. Is it any good?

By the hub, the Warrior with a sword and an empty off hand, with the slash beside the same without it, on the same starts:

1. in bouts against himself, 144 starts, by score;
2. in the Crypt, 144 starts, by wins, then by the time to clear. **The hub cannot arm him there yet**: a set plays the map's own hero, whose hands are empty (`fielding`, `hub/crypt-play.mjs`).
   So `POST /tasks/rootbound` first takes what he holds, a fighter of `hub/focus.json` as everywhere else.

| Read | Then |
| --- | --- |
| surely better in one, not surely worse in the other | he has it whenever he holds a sword, with what it was measured to bring, in one commit |
| surely in neither | 144 new starts of each, once, and both sets read together. Still neither: it stays to be picked, and the approaches say what its misses were |
| surely worse in either | it stays to be picked, and the approaches say why |

### 5. The documents, and the plan goes

[Weapon strikes](../approaches/weapon-strikes.md) says what was read. This plan is deleted.

## Not in this plan

- **A low cut** for a foe lying down, **a cut back the other way** following the first, and a level or an overhead cut. Each is a new variation of `sword`, with its own angles and the same code.
- **The thrust made the new way** (`sword/thrust`): the strike plan's step 6.
- **The buckler** in the other hand, and the other characters: when the owner says.
