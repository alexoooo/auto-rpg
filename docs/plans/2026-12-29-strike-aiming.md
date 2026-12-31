# The two punches and the kick work on whatever they would meet

**The straight punch, the high punch and the low kick, and nothing else.** The owner, 2026-12-31: "the strike-aiming plan was meant only for fixing the existing 2 punches and the kick -- it's not some general purpose plan that
applies to anything else." The sword's attacks have plans of their own, which take nothing from this one.

**Planned 2026-12-29, its idea changed 2026-12-31.** The owner: "I want strikes to work against any opponent in any position, it should be possible to use them as long as
they are able to inflict damage in the current context." And: "I want the strike to do a specific motion, I don't want to move Option decisions
into the strikes." Of this plan: "these should be new versions of strikes, they can re-use the existing strike motions but should be separately
selectable (to compare before vs after)." Of their names: "it should be descriptive and intuitive", "we can have 'Punch' with 'Straight'/'High', and 'Kick' with 'Low'",
"keep in mind that this is a game".

And on 2026-12-31, of the first form of this plan, in which the Option went through the foe's parts and walked to the best: "the aiming plan is broken". "i don't want strike targetting to be body part specific.
for example, a middle strike can hit the torso, or if the enemy is getting up then it can hit their head." "the strike being a motion (the "what") with several variations, and then it picks among those (the "how") is what i want."
"it shouldn't just be a pre-recoded motion, it needs to track the target and adjust accordingly." A strike does not control locomotion.

What today's strikes do is not touched. The new versions are skills of their own beside them, with the same motions and the same training, picked by themselves.

## What is true today

| Strike | Where it is aimed | Does it know what it would hit? |
| --- | --- | --- |
| the two punches | any part, the one a blow tells most on, chosen again at every step (`telling`) | no: whether the part is within the arm's reach and height |
| low kick | any part | yes: it works out its foot's path, the first part that path meets, and how fast |

- **The choice of a part is spread over four places**: the strike's named regions, its aim (`telling`, `surface`), the kick itself (`driveTarget`
  in `src/skills/strikes/low-kick/leg-swing.ts` walks to the heaviest part of a lying foe) and the Option.
- **What is needed is mostly there.** A strike's answer already has
  a place for what it would meet and how fast (`Window.strike`: `segment`, `closing`, `seconds`). Of these three only the kick fills it in with what it would really meet.
- **Under these rules almost any touch does some damage** (`blowDamage`: "every blow is priced, however light"). The exception is a bare hand or foot
  struck by a bare one, which shrugs off a light blow (`Rulebook.fist`). So "can do damage" is a low bar, and what the blow is worth has to do the choosing.

## The one idea

**Each of the three is a motion with a range. It takes the aim that would do most to whatever is there, and keeps it on the foe as it goes. The Option says whether that is worth it.**

| | Decides |
| --- | --- |
| Option | whether to strike, by what the strike says it would do. No part is named or asked about |
| Strike | how: which aim of its range, chosen as it begins and corrected as it goes |
| Walk | where he stands. A strike says from where it could begin, as today, and moves no foot to aim |

- **A range, not a list.** A punch's is the heights and sides its fist was trained to reach; the kick's is where its foot can come down. Neither is changed.
- **What a blow would do is foretold**: its path against the foe's surfaces as they are and as they move, the first it meets, and how fast. The rules turn that into life lost. A part of the body
  comes in there and nowhere else, so a standing man, one getting up and a rat are read alike.
- **It tracks.** Both do already: the punch's trained steer and the kick's last correction bring the blow to a point that moves. They are kept. What is new is that the point is chosen by what the blow would do there.
- **It has a way out.** Where nothing it could do is worth anything any more, it is dropped in its wind-up.
- Where no aim of its range would cost any life, the strike is not on offer there.

**It does not make a motion reach where it does not go.** A punch goes no lower than .25 m under the shoulder, so it still cannot hit a rat or a man lying down. That needs a
motion of its own, trained. What this gives is that such a motion works on every foe from the day it is trained.

**What to expect.** Little for the empty-handed Warrior: his kick has most of this, and an aim that weighs every part already played level for his punches. For the kick, neither a truer
forecast nor a place that meets the heaviest part has won more.

## The new skills, and their names

**A skill is named for what the fighter does, and its variation for how he does it.** The Skills panel already shows a skill with a box for each variation; today it reads "Straight punch: moving, head" and "Low kick: swing".

| In the Skills panel | Same motion as today's | In the code |
| --- | --- | --- |
| **Punch**: Straight | Straight punch, moving | `punch/straight` |
| **Punch**: High | Straight punch, head | `punch/high` |
| **Kick**: Low | Low kick, swing | `kick/low` |

- **Nothing about aiming is in a name.** That a strike goes for whatever it can hurt is how strikes work, not a kind of strike.
- **Today's punches and kick move under a heading of their own, "Old strikes"** (the list below), so nobody has to guess which "punch" is which. In the Mind editor, a flat list, theirs end in "(old)". Their ids stay, so no link and no saved fight changes.
- **A variation is shown with a capital**, "Straight", in the Skills panel (`skill-editor.ts`), which prints its id today. Under Strikes it is shown even where a skill has only one, which the panel leaves out today: "Kick: Low", not "Kick".
- **How moves are named and grouped is one list, apart from the skills** (new, `src/game/skill-names.ts`): for a variation's id, its heading, its skill's name and its own, `"kick/low": ["Strikes", "Kick", "Low"]`. The Skills panel makes its rows from that list
  and not from the ids, and the names shown in a fight (`choices.ts`, `fighter-hud.ts`) come from it too. A skill with no line is shown by its own label, as today. So with more kicks, "Kick" becomes "Straight kick" and "Low kick" by changing words in that list: the ids,
  and with them the motions, the training, saved fighters, links and the hub's record, stay as they are. "Old strikes" is made this way as well.
  One thing goes by the id and not the name: an order, and a Mind's settings, are for the whole skill, so "kick" in an order still means any of them. An order for one variation is a change to `Orders`, made when there is a use for it.

**Before against after is a choice of skills.** In the Arena, one Warrior has the old strikes and the other has Punch and Kick instead. Both may be ticked on one fighter, who then has both.
No character is given the new skills until step 5 says so.

**What this takes in the code:**

- **Each new skill is a strike in `STRIKES`**, of those step 2 leaves, made with today's executors and records and not a copy of them. Its part says `foretells: true` (`ExecutorPart`), which the shared executors
  (`straight-drive.ts`, `kick.ts`) and the Option read. Without it every line runs as it does now.
- **One Option for each skill** (`strike-punch`, `strike-kick`): it names no variation and no part. A body without the skill gets no such Option, so every Mind may list it and no old fighter changes.
  A Mind written out whole in an old link has it not, as with any strike added.
- **It is aimed at the region `any`**, and the aim it takes is its own choice (step 3).
- **What was measured of the old is read for the new**: the entry a Mind makes of a skill (`executorEntry`) carries `measuredAs`, `straight-punch/moving` for `punch/straight`, and `strikeSkill` (`src/skills/framework/profile/lookup.ts`) answers with it.
  Fights with the new ones go under their own name and do not mix into what is fitted for the old.
- **The tool that writes records** (`skill-records.mjs`) lists only strikes with records of their own.

## The proof, for every step

1. `node scripts/fingerprint.mjs --json` and `node scripts/inventory.mjs --json` before, to `.tmp/aiming/`, and `--compare` after. **No existing fight may move, in any step.** Step 4 adds
   two cases: the Warrior with Punch and Kick against himself, and in the Crypt.
2. `--relay 127` from step 4 on, on those two: a strike then remembers the aim it took. `npm run check`, `npm test`, `npm run build`.
3. A fresh session gets the diff and is asked to break it.

## The steps, in order

### 1. The path of each punch is measured

A punch is muscles pushed on a schedule and steered by a small network. Where the fist goes cannot be worked out ahead, so it is recorded.

**The trial** (new, `research/skills/strikes/stroke-path.mjs`): the body throws the strike at a point in the air, with no foe there and no Mind. The skills take such a target already
(`TargetRef` of kind `point`). It is thrown with the settings its throw runs. About 30 throws: five heights over the band it was trained at, three distances over its window, standing and
walking in. At each step from the blow's start it notes where the fist is.

**What is kept**, beside the settings in the body's record: how much of the way from the hand to the aim is done, by time, and past it. Its path is that line, drawn from the hand to the point.

Beside it is kept how far the 30 throws strayed from it, m. A punch that strays more than 5 cm from the straight line at the middle throw is kept as points by height instead.

**The hub plays it**: `POST /measures { by, body, strike, write: true }`, a form to be added beside the one for a balance; with `read: true` it plays step 2's comparison. It refuses a body and items outside `hub/focus.json`, as all else does.

**The kick keeps the path it works out.** Its foot passes .08 m outside it, but foretelling the kick as far as the foot really goes has been tried and lost: 36 of 48 Crypts won for 44 (`fb15a8a06`).

*Done when* the punches have a path, and the commit message says how far they stray.

### 2. A strike answers with what it would meet

**In `src/skills/strikes/shared/stroke-path.ts`**, which works out a path from a body's joints already: the path of a blow and where the body stands in, `SweepSample[]` out. The kick's own tools do the rest (`firstCrossing`, `src/skills/perception/sweep.ts`).

- **Ready**: `Window.strike` is the first thing met from where he stands now. **Not in place**: it is the first met from the middle of the window. **Nothing met**: `beyond`.
- **How the foe moves**: as he goes on now, as the kick reads it.
- **A punch looks past the guard**, which it is built to drive through and whose place at the touch is foretold badly: it answers with the first thing met behind.

**Is the answer right?** Each strike is thrown at a still and a walking foe, standing, getting up and lying, and what was foretold is set against what was met. *Done when* each has been read. **A strike whose answer is no better than a guess stops here**:
an aim chosen by it would be chosen by nothing.

### 3. The strike picks its aim

A few places across its range are foretold as it is asked, and it takes the one where the blow would cost the most life, whatever part that is. It is asked again through the wind-up, for the foe as he is then. The motion, its training and its steer are today's.

- **The punches**: this replaces `telling`, which goes by the part and does not ask whether the fist would get there.
- **The kick**: this replaces `driveTarget`'s walk to the heaviest part of a lying foe. It says from where it could begin, and the walk takes him there.

*Done when* no code of the three names a body part, and each takes surely more life a throw than today's at a foe standing, getting up, lying and going past, or its commit says for which of them it does not.

### 4. They can be picked, and are looked at

A hub task for each, its requirements the owner's words above, and its look answered yes before any fight. I watch them in the game first: each at a foe who stands, walks past, is getting up and lies down. The new skills, their names and the "Old strikes" heading, as above. Then a look in a browser:

- the Skills panel: "Punch: Straight, High" and "Kick: Low" under Strikes, the old ones under their own heading, each ticked and unticked;
- the Arena: a Warrior with Punch and Kick against one with the old strikes, and one with both;
- the Mind editor, and the list of moves he can be ordered to make: the same plain names, and an order at the head with each version;
- the Crypt with the new skills.

*Done when* someone who has not read this plan can tell from the panel alone what each move is, and a decision takes at most a tenth longer: `POST /compute`, which reads only fighters the hub has rated, so the Warrior with the new skills is rated first.

### 5. Before against after

On the empty-handed Warrior, by the hub:

1. `POST /lapses` with the Warrior with Punch and Kick `beside` the Warrior as he is, who is also the opponent: 144 starts.
2. The Crypt, 144 starts, his Mind and skills given whole, and two `changes`, each on in half: `skills: ["punch/straight", "punch/high", "straight-punch/-"]` and `skills: ["kick/low", "low-kick/-"]`. So the punches and the kick are read
   apart. A change must learn that `/-` takes a skill away (`changed`, `hub/crypt-play.mjs`), as a link already has it (`NO_VARIATION`).

About an hour and a half together. What is read: score, falls, time to clear, and the share of blows that cost the foe life.

**What follows:**

| Read | Then |
| --- | --- |
| surely better | the Warrior gets Punch, or Kick, in place of the old, that change alone in its commit |
| level | both stay to be picked |
| surely worse | he keeps the old; what was read goes into the approaches, with the reason if the bouts show one |

**Nothing old is taken out** in any of the three. That is the owner's word to give.

### 6. The documents, and the plan goes

- [The architecture](../architecture.md) and [the skill recipe](../recipes/skill.md): how Punch and Kick choose where to land, and how moves are named and grouped.
- [Unarmed strikes](../approaches/unarmed-strikes.md): what step 5 read. "A punch at whatever is there" is no longer untried.
- This plan is deleted.

## Not in this plan

- **Any other strike**: the sword's slash and stabs, the club, the bite, or another character's.
- **New motions**: a punch at something low.
- **A fit that knows the part struck.** Worth it only where step 5 reads better.
- **Two blows chosen together**, a feint or a guard drawn away.
