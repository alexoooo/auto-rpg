# His feet take account of what lies on the ground

**Planned 2026-12-26.** The owner, having watched the Rootbound Crypt: "many other times he fell because he was walking next to a
fallen skeleton, and his feet would not consider the skeleton". Agreed the same night: built in balance, as a setting off by default.

## The fault

The way to a place goes round a body lying; the steps on it do not read one. Balance (`src/control/balance/`) puts each landing within
the leg's reach (`reachableStep`) and off the other foot (`clearOfBearer`), and knows of nothing else on the ground. A step that leaves
the way, a catch or a kick's foot coming down, lands on whatever is there.

A first, rough count, from the traces of 255 falls in 144 starts of the crypt with the way round each limb (`ed7537e8c`), the kicking
foot left out: a foot up on a body lying or against it before 96, within .25 m of one before 58, clear of any before 101.

## The change

One rule in balance, for every landing, whoever asked the step: a walk's, a catch, the one that ends a walk, a skill's placed foot.

- **Balance is told shapes, not bodies.** What lies about the feet comes to it with its goal, as shapes in the world. It reads no
  senses and names no body, foe or level. One place gives them, for whatever skill has the legs: first the bodies lying, by the
  colliders the way already reads (`stepObstacle`).
- **The landing** is the wanted one where the sole is clear there; else the nearest place to it that is clear, within the leg's reach
  and off the other foot. A place taken is kept while it stays clear, so a step under way does not flicker between two.
- **The lift** takes the sole over what its path crosses, as high as the leg can within the step's time. What it cannot pass over it
  goes round or lands short of.
- **With no clear place in reach** the step is the one it is today: staying up comes before a clean footing.
- **It is a setting of the balance a character holds**, its default unmoved. Off, nothing differs.

It is not a new balance, a new gait or a rule of the walk alone. The kick's own swing is no step and is left alone.

## Read, each before the next

1. **Off, the fingerprint moves in no case.** On, with nothing lying near, it moves in none either.
2. **A walk past a body lying and one over its limb**, and a push beside one: he stays up more often than today, on starts that did
   not choose a setting. Someone who did not make it looks at the strips.
3. **The moments before the crypt's own falls**, played on from there with it on and off.
4. **144 starts of the crypt**, on and off, all else the same. What decides is falls a start; then wins with no gap over 10 s, and wins.
5. **300 ordinary bouts**, on and off: no more falls and no fewer wins than chance allows.
6. **Its cost** a step of the game, mean and slowest tenth, with none, one and three lying.

What each reading must show is written with its numbers before it is played. One that fails is reported, not played again until it
passes.

## Not in this plan

Falls clear of any body: their cause is being read, and a change for them is a plan of its own. Other bodies than the empty-handed
Warrior are not tuned for.
