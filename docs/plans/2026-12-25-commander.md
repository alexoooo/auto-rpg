# One Commander interface, and the Option Commander

**The goal, in the owner's words**: "whatever we do there must be general and simple, without any hard-coded hacks"; "there's
not any Mind decision related code in the Commander"; "the commander is only for high level commands, not for granular
fighting decisions"; "nothing can be hard-coded for this level or the Dungeon"; "why do we need to lose anything, when we
have total control of the entire codebase?"

## Done when

- `Commander` is one small interface with equal implementations, and its types cannot name a skill, a limb, a stance or a
  facing. A person's controls and the drills' scripts are no Commanders. **Done**:
  [how it stands](../architecture.md#command).
- A fighter given several foes picks among them by its own Mind. **Built; read once, and no better yet.**
- An Option Commander can be picked in the game beside today's Level-clearer. It draws back, spares the hurt, passes a
  stalled fight or a foe who stays down, and keeps together, because its forecast says so and not by a rule for each.
  The owner says whether the old one goes.

`leaving()`, which let a walk to the exit pass over one fallen body near him, is out of `Team`, and goes back if on seeds 1201 to 1344 he stays standing with
a way open. **Read 2026-12-25** on 48 starts (seeds 1201 to 1248) played again without it: it had a hand in 6, and 5 of them got out from .8 s sooner to 2.4 s later.
Seed 1245 never did: he was sent to a fixed place before the open gate, a dead skeleton lay on it, and a clear way of two legs led from
where he stood to the exit. He is now asked for the exit itself. A closed door is still opened from a fixed place 2 m before it
(`doorApproach`, `src/game/dungeon/door-approach.ts`), which a body may lie on; the crypt has no such door.

## Step 2: the Mind chooses among its foes

`Orders.foes` is "fight these and no other", and the Option Mind weighs them as it weighs all else. The Mob and the
Level-clearer hold a setting, `foes`, for how many each member is given at most: 1 until the reading. Then the better one
stays and the setting goes.

- **Read** through the hub's Rootbound task, one foe against all, start by start on the 144 starts (seeds 1201 to 1344),
  both on one commit of main: wins, the longest gap without damage, how often he attacks a fallen foe while another stands
  near, how often he changes foe, and compute a decision. Starts `reserved` and `fresh` stay unseen for the
  [Crypt plan](2026-12-24-crypt.md). It waits for that plan to settle how a strike is priced, as choosing among foes is made
  of those prices.
- **Read 2026-12-25** on `9fdb63bff`, 144 starts: 126 won handed one foe, 122 choosing among all (−2.8 in a hundred, −11 to +6). He
  works on a fallen foe beside a standing one 1.2% of the fight for 6.9, changes foe 12.3 times a minute for 1.8, and loses .030 of a
  life more (.007 to .053). The longest gap is the same, 19 s. So one foe stays the default, and the setting stays until this is read again
  with his choice steadier: the same unsteadiness swaps the places he walks to about once a second.
- **If he chooses badly**, the fault is in what the Mind expects of each foe and is mended there, never by a rule in a
  Commander. First cause to look at: no price reads the life a foe has left, so a nearly dead one is worth no more to strike
  than a fresh one.

## Step 3: the Option Commander

It works as the Option Mind does: list the plans, forecast each, take the best. `option` is its kind, beside `clearer`, and
no default moves.

- **The input exists.** Every Option Mind reports for each foe it has weighed the share of that foe's life it expects to deal
  a second and of its own to lose (`Prospect`). No Commander reads it. `MemberView` gains it; the kit, the menu and the
  actions stay out.
- **Plans**: all fight, each its share; all go on to the level's next place; all go back the way they came; and fight with the
  most hurt one, two, ... of them going back. That is a few more plans than there are members, not every combination.
- **Forecast**: plain arithmetic, no physics. Each side loses life at the expected rates and whoever reaches zero drops out. A
  foe that stands and is near goes on dealing its damage to those who walk past or away; one that is down deals none. The
  answer is who is left, with how much life, after how long.
- **Choice**: the most life left in the team, less a price on time. A plan that leads nowhere is worth nothing, so where the
  level's way out is shut until every foe is dead the team fights, with no question of what kind of level it is.
- **The level** answers where to go next with one method, `next`: the way out once it is open and known, else the edge of what
  has been explored, else nowhere. `objective` goes from `TeamLevel`. `Team` keeps where each foe was last seen, once, for
  every Commander.
- **Correction**: the life the foes have really lost, against what was expected, scales the expectation. That is what ends a
  stalled fight.
- **A foe nobody has weighed** is taken as the average of those weighed. With none weighed the team fights, and its Minds
  then weigh them.
- **With no foe in sight** the team walks no faster than its slowest member, as a person's group order does (`pace`).
- **Set by hand**: the price of a second, how fast what is seen overrides what was expected, and sight.

Order inside the step:

1. **Read the estimates first**: over the 144 starts, what each `Prospect` said against the life lost in the seconds after it,
   for standing and fallen foes apart. This says how strong the correction must be. Estimates that do not even rank the foes
   rightly are mended in the Mind first.
   **Read 2026-12-25** on the hub's 5,984 bouts of unlike Minds: from full life, the life each has lost so far tells a strong foe from a weak
   one .66 of the time after 1 s, .62 after 10 and .76 after 30 (.5 is chance; 4 fighters, 23 pairings). The best strike's price a second tells
   nothing (.50, .48, .39), and `Prospect` reads only body, phase and weapon, so it cannot. Every bout is Warrior on Warrior: unlike bodies are not covered.
2. Build it. One test holds each of the five behaviours in a made-up team view, with no rule in the code that names it.
3. Play it beside the Level-clearer on battle and escape levels, alone and in a party, and give the owner both to pick from.
