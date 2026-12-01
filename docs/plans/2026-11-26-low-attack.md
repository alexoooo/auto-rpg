# The low attack

**Begun 2026-11-26**, the next step of [the kicker's falls](2026-11-25-kicker-falls.md#after-it):
the low attack in the game's Mind, by its own profile, so the Mind prices it by measurement.

## The goal, in the owner's words

On 2026-11-24: "Re the excessive falls after kicking, I do want that addressed, but only after
modelling and better low attack (stomp)"; on the low attack, "it doesn't have to be a stomp, it
can be like kicking a football or anything". On 2026-11-26, judging the front kick: "we don't have
any good way to capitalize on opponent falls".

Later on 2026-11-26, the Warrior keeping the front kick: "that way we will see falls for the low
kick to act on. We don't need anything re the club, again we are looking at empty handed warrior
only [...] And now that we have the new kick with more falls, I am hoping that the low kick can
bring faster knockouts."

So the low attack's bar is faster knockouts in the empty-handed Warrior's mirror, the Warrior
holding the front kick: the Warrior with the low attack against the same Warrior without it, on
the scorecard (warrior-drawn), read by its knockouts within 60 s, its time to a knockout and its
share of a bout with either body down. Everything it is searched, looked at and read on is the
empty-handed man.

Once it is tuned, it is read on warrior-drawn, the empty-handed man alone:
- **Its pace**: the scorecard's mirrors of three subjects in one run, the Warrior with no kick,
  with the front kick, and with the front kick and the low front kick: knockouts within 60 s,
  time to a knockout and ground share. The front kick's row against the front and low kick's
  says what the low kick adds; the no-kick row, whether it reaches the punching pace.
- **Its winning**: the match of the Warrior with the front and low kick against the Warrior with
  no kick, the punching Warrior. The owner, on the punching Warrior falling less on his own: "if
  we can['t] beat it then that's an indicator that one or both of front/low kick needs more work.
  If the front and low kick are working properly, then I don't see why they wouldn't win." So a
  lost match is not a trade recorded: it is more work on whichever kick the readings point to.

## Next, in order: the strike, then the walk to it

Set 2026-11-30 (the owner: "yes, update the plan"). On the rebuilt Mind a foe down loses about
0.004 of a life a second (the known issues' reading, below). With the foe on his back the Warrior
begins a walk to the stomp's window at about 13 % of his decisions and throws the stomp at 0.1 %
(`offer-read.mjs`, the mirror's 186 bouts played at `b89f9a727`); of 2,348 walks to a low attack
begun with the foe down, 5 reached their strike. The low front kick lands 5 of 18 on its look's
rung, off the mark along the body, and in fights dealt 0.009 against 0.078 modelled (where it
stands, below). A Mind pricing each act by its skill's predictor does not keep walking to a strike
that lands that little, so the strike is made worth reaching before the walks are mended.

1. **The low attack read where it is thrown, the Mind's walk left out**: on the laid rung
   (`sparring-laid`: the foe shoved down from 0.5 to 0.8 m ahead, 0.8 to 1.2 stepping in, and the
   drill walking the striker to its window and ordering the strike there), the empty-handed man,
   by how the foe lies (his back, his front, a side): the share of its starts that land on the
   mark, the life dealt, the kicker down, and its frames looked at.
   *Read* (2026-11-30, at `866e4f1b2`, the rung's 80 held-out starts at the man, 120 Hz, each
   attack on the same starts; paired intervals bootstrapped over the starts):

   | | life dealt a start | starts dealing any | on the mark | kicker down | of them before the strike began | the kicker's own life lost |
   | --- | --- | --- | --- | --- | --- | --- |
   | the stomp | 0.044 | 30 | 3 | 36 | 27 | 0.873 |
   | the low front kick | 0.357 | 43 | 11 | 27 | 16 | 0.228 |
   | the front kick | 0.299 | 26 | 0 (29 off the mark) | 2 | 0 | 0.113 |

   The two front kicks deal the same within the spread (the low one 0.059 more, -0.158 to
   0.267); the low one's kicker goes down 0.313 more a start (0.212 to 0.412) and loses 0.116 more
   of his life (0.016 to 0.220). The front kick deals 0.255 more than the stomp (0.138 to 0.428).
   Its 24 starts refused were a target out of its leg's reach. *Its frames* (whole trials, the
   strike's own and the drill's walk): the stomping kickers' falls before their strike are the
   walk round to a window at the foe's side tripping over the body lying across it; the front
   kick's window is ahead of him. Every strike began within 0.01 s of its skill reading ready,
   ready a median 5.9 to 8.0 s into the trial with the foe down from about 0.9 s: the drill's
   walk in is slow, and the front kick often begins as the foe gets up, meeting him kneeling.
   By how the foe lay as the strike began, the starts split unevenly between the attacks (the
   foe read as he was by then), so no posture's row is read apart.
2. **The three low attacks on it, the best the Warrior's**: the stomp (`stomp/stomp`), the low
   front kick (`stomp/front`) and the front kick (`kick/front`), which admits a lying foe its leg
   reaches (`08501dfff`). Where none lands most of its starts, the low front kick's aim along the
   body is mended first (where it stands, below), seen in frames before any search (the skill
   recipe). The known issue "the low front kick's try" is this step's.
   *Read* (2026-11-30): on step 1's rung the front kick is the best of the three, the low front
   kick dealing as much and falling far more, the stomp far less (step 1). The Warrior holds the
   front kick and the stomp; without the stomp (`npm run match -- option-tuned --previous
   option-tuned --ablate options.strike-stomp=null --protocol warrior-drawn`), over 144 units, he
   scores 0.472 (0.431 to 0.510) against himself with it, margin -0.000 (-0.023 to 0.022),
   knockouts within 60 s 0.229 against 0.236: even, so the Warrior keeps the stomp. Which low
   attack he holds moves no fight while the Mind seldom throws one at a foe down (0.1 % of his
   decisions with the foe on his back): that is step 3's.
   *Then* the stomp was removed on the owner's word (2026-12-01: "the point of the low attack
   work is to replace the stomp which is not a real attack"): the Warrior's low attack is the
   front kick.
3. **The walks kept to a strike worth reaching**: the known issues "walks to a lying foe are cut"
   and "the gait and navigation churn", read again once step 2 has its strike. What cut the walks
   at the last reading is the Mind taking another line on one run of the search, and twice the
   runs did not keep them (0.491).
   *Read* (2026-11-30, the mirror's 186 bouts at `b89f9a727`, the predictors' Mind): of 3,598
   walks to a low attack begun standing over a foe down, none ended in its strike; each ran a
   median 0.10 s before the next choice, 41 % for a walk to another window, 34 % the same walk
   taken again, 16 % another gait to the same window, 5 % hold. At the switch the walk had one run
   of the search (median) and the line taken was worth a median 0.000 more: a tie. *Its cause is
   the strike's price, not the walk*: where a low strike itself was weighed over a foe down (597
   decisions, one taken), the kick's model prices it at 0.048 of a life over 2.0 s (its predictor,
   0.278 hp at 0.89 m, the foe down, against 0.30 a start on step 1's rung) and `brings` at 0.000
   to 0.003; the stomp's model at 0.004 to 0.009 over 6.5 to 7.9 s, `brings` 0.000. `brings` is
   fitted on what the record's Options dealt while they ran, by the state and the price, not the
   kind; the record has almost no strike at a foe down, so it reads one as dealing what the walks
   and holds beside him did, and the Mind that plays by it throws none: a loop. A walk to a strike
   worth nothing is worth what every other walk is, so the choice among them is a tie each
   decision. *And the walks fall*: on the forked bank at `fdc8705eb` (forked at `bc2345ad5`, each
   Option on offer forced), of the walks to a low attack begun standing over a foe down, 68 of
   544 to a stomp's window and 16 of 80 to a kick's ended with the walker down, as step 1's
   stompers fell walking round the body; 442 of the stomp's ran to their end standing, the foe
   still down. No banked state over a foe down had a low strike itself on offer, so no fork says
   what one brings there.
   *Read again* (2026-11-30, at `626d61346`): the record's play now explores (`measure.mjs
   --explore`, a kind drawn alike in place of the Mind's pick). The mirror's 144 measuring bouts
   explored at 0.2 drew 11 kicks and 44 stomps at a foe down (drawing the strike kind takes its
   best, most often the stomp); the foe lost 0.027 of a life over a drawn kick's 2.0 s and 0.056
   over a drawn stomp's 7.2 s. `brings` refitted with them still prices the kick over a foe down
   at a median 0.000 (mean 0.006, against 0.007 before), and the Mind on it scored 0.729 (0.677 to
   0.781) against `option-original`, against the installed one's 0.774: not kept. *The Mind without
   `brings`* (the field unset, as the Mind editor offers it), on the same 48 measuring bouts of
   the mirror, took a low kick standing over a foe down 721 times against 6, the bouts 46.6 s
   against 59.5. Its scorecard mirror (warrior-drawn), against the installed Mind's: knockout
   within 60 s 0.730 (0.630 to 0.812) against 0.488 (0.386 to 0.592); silent 0.371 against
   0.527; the longest stretch with no blow landing 9.3 s against 15.6; downs a bout 1.51 against
   2.15. Matched against the installed Mind it scored 0.483 (0.427 to 0.542), margin 0.008
   (−0.040 to 0.054); against `option-original` 0.663 (0.604 to 0.719), against the installed one's 0.774 (0.726 to
   0.819): faster, and beating the other Mind less. The preset keeps `brings`; the Mind without
   it is picked in the editor by leaving the field unset.
   *Its cause, read again* (2026-11-30): the selection runs a set of Options at once, a strike
   running on while the decisions after it take a guard, a hold or a walk beside it, but `brings`
   counted each Option only until its side's next root took another, so every strike's run was
   0.04 to 0.15 s of its 1 to 2 s, before its blow lands, and walks at a standing foe were read
   to deal 0.021 a second. The record now keeps until when each Option ran (`until`,
   `e718698fc`), and `brings` reads each over that. Read so, the low strikes over a foe down
   still ran a median 2 % of their seconds (292 of them): the Mind, pricing the running kick at
   nothing, let it go for a hold at the next decision, the drawn ones too. So the exploring play
   now runs a drawn Option with an end of its own through, taken again while it runs
   (`924cb3630`): the strikes drawn at a foe down ran a median 0.62 of their seconds. On the
   mirror's measuring bouts played again so (plain and exploring at 0.2, 288 bouts), the strikes
   over a foe down ran 1 to 2 s and dealt 0.012 to 0.077 a second, a kick priced 0.028 dealing
   0.015. `brings` refitted on them prices the kick there at 0.020 (the stomp 0.040; before,
   nothing), and the Mind on it, on step 2's 48 measuring bouts, took 43 kicks and 256 stomps over
   a foe down against 6 and 56, the bouts 46.0 s against 59.5. Fitted instead as the error of
   each Option's own price from none (so where the record says nothing the price stands), its
   held-out dealt correlates 0.658 with what followed against the rate's 0.407 (the installed
   one's 0.25), and it prices the kick at 0.038. Against `option-original` over warrior-drawn (144
   units):

   | `brings` | score | margin | mirror knockout within 60 s |
   | --- | --- | --- | --- |
   | installed (the old spans) | 0.774 (0.726 to 0.819) | 0.259 | 0.488 (0.386 to 0.592) |
   | the true spans, the rate | 0.653 (0.604 to 0.701) | 0.153 | 0.682 (0.609 to 0.747) |
   | the true spans, the error | 0.688 (0.635 to 0.740) | 0.161 | 0.652 (0.579 to 0.718) |
   | none | 0.663 (0.604 to 0.719) | 0.177 | 0.730 (0.630 to 0.812) |

   Every `brings` that reads the strikes over a foe down as dealing plays faster and beats
   `option-original` less. *Landed* on the owner's word (2026-12-01: a Mind that never closes on a
   foe down is not the goal, and the stomp it threw most was removed): `brings` is the error form.
4. **The bar**: the goal's readings, its pace and its winning (above).

## The known issues

Paused by the owner's word until the Mind's rebuild (the measured-mind and forked-record plans,
the Warrior's mirror) landed (2026-11-30, the plans deleted). Then each item was read again on the rebuilt Mind, its
reading named; an item the rebuild answers is struck from the list. The open ones are the steps'
above. An item checked is answered by its reading, mended, or so by design; each says which.

*Read on the rebuilt Mind's mirror* (the record's 144 measuring bouts played at `c7a180243`,
against its plays at `3ba714a06` and `8ce642f6b`; standing over a foe down, a stretch 0.3 s or
more): 51 stretches over 467 s, where they were 164 over 1,092 s and 147 over 889: a third as
many downs. A low strike or a kick was begun in 17 of them (29 strikes), against 93 (1,539) and
37 (573), and 3,332 walks were begun, 7 a second. Over them the foe down lost 0.0041 of his life
a second and the body standing over him 0.0040, the end's drain the most of both; the foe lost
0.0036 a second where a low strike was begun and 0.0047 where none was (0.0031 and 0.0015 at
`3ba714a06`). In no play does the low attack take much from a foe down, and the rebuilt Mind,
pricing it as the record's strikes brought, mostly does not try it: what the low attack lands is
the skills' work, not the Mind's.

- [x] **A strike's price counts its recovery.** Over the 24 downs of the refit scorecard
  (7a8b6e60c), a low strike begun at a body down is priced at 4.46 s and its action runs 1.68 s; a
  kick at a body standing, 2.65 s against 1.83 (the forked record's finding, read here; a walk to
  a low attack carries it in its price). *Read again on the rebuilt Mind*: priced to its exit
  (`strikesTo`, `d69d34c9e`) beside measured walks, even (0.518), so not the Warrior's then; it
  is the bodies' Minds' since `a2151597c`.
- [ ] **Walks to a lying foe are cut by the chooser's target keep.** Of 84 walks to a low attack
  over those downs, 72 end in hold after a median 0.31 s, priced 2.96 s; 4 reach their strike, in
  3.40 s against 2.84 priced (2695a4ae2; the reading above). *Read again* on the rebuilt Mind's
  mirror (`df9f674d6`, 117 downs): 461 walks, 3.94 a down, priced 0.77 s at the median where they
  were 2.96; 306 end in hold (66 %) after a median 0.11 s, 124 in a walk to another window, 11 reach
  their strike. The price is answered; the cut is not. *Its cause*: at 94 % of those cuts the
  walk's window is gone a root later, the foe as it was (the keep bound 2 %; keeping none lost,
  0.397, `e3b13e0a4`). Probed step by step, the stomp's window holds while the foe lies flat (its
  trunk 0.1 to 0.3 m) and flips, foot by foot, as the trunk rises through the band's top (0.35 to
  0.45 m, getting up through all fours, a crouch or between the feet), then is gone; the kick's
  band is above it all along. So this item is the next one's: a body getting up.
  *Read again* on the record's 144 measuring bouts played at `c7a180243`: 2,348 walks to a low
  attack begun with the foe down, 5 reaching their strike; 55 % ended by a walk elsewhere, 34 % by
  another gait to the same window, 10 % by hold, after a median 0.10 s. At 80 % of those ends the
  walk's window was still on offer, the foe still down: the Mind took another line, worth a median
  0.156 more by the search. There the walk had had one run of the search (the median, at a root of
  27), its worth fallen a median 0.060 from the root before: a walk is dropped on one sample. So
  what cuts these walks now is the search's runs spread over every site, gait and navigator, the
  churn's item below, not the window. A step priced by every way it ends from its first run, not
  the one drawn (a setting since removed), lost a little (0.451, the approaches); twice the runs
  a decision (20) even, 0.491 (0.443 to 0.540) over 144 units of
  `warrior-drawn` (the approaches): more samples of the same search do not keep these walks
  to a better fight.
- [ ] **The gait and navigation churn**: 3.05 changes a second over the downs, 0.57 of them a gait
  or navigation of the same strike and limb; no price for a switch (effff4e0a). *Read again*: 3.76
  a second, 2.18 of them such a twin, the two navigators pricing a walk the same. *Mended in
  part*: the navigators' walks are one model searched as one line (`a426848b3`), every body's:
  over 4 measuring bouts the navigator flips went from 0.86 a side-second to none, and with the
  foe down every walk change from 2.64 a second to 0.71; it won 0.576 against the Mind before.
  Left: the gait flips at one site, the run against the quick start, 3.9 a second over whole
  bouts.
- [x] **A body on hands and knees is between the bands**, its trunk 0.43 to 0.62 m: 39 s of the
  76 the stander holds or does other than a low attack (dfa9bb3f0); no band moved strikes it
  (0fa6f77c5). *Read again*: the foe at fours 140 s over 117 downs, the stander 91 s of it doing
  other than a low attack, in 88 of which none is weighed: the bands, unchanged. Since a band that
  reaches it lands nothing there (0fa6f77c5, each strike's lead-in outlasting the all fours), what
  it waits on is the next item's.
  *Mended*: no band; a kick admits what its leg reaches and the stomp what lies under its chamber,
  each profile read at the target's height (approaches, Unarmed strikes). Over 24 of
  `option-tuned`'s mirror bouts a low strike was begun in 14 of 20 downs against 3 of 19.
- [x] **The start-ups**: the front kick's transfer, its weight shift, 0.63 to 0.68 s from a stand
  (6d40c9664); the stomp's setup and transfer about 1.5 s (0fa6f77c5). *Read again* on each
  skill's own twin trials at 120 Hz with the man's records: the front kick's contact at about
  1.0 s from begun (its transfer 0.65, ending once the centre is over the standing sole, both feet
  bearing and slower than `transferSlow` for `hold`; its chamber 0.30; its extend 0.13), the
  stomp's at about 2.8 s (setup 0.85, transfer 0.62, unload 0.21, chamber 0.77 with a tail to 1.5
  at q90, swing 0.30); no deadline bounds a stage. On the mirror at `df9f674d6` a foe getting up
  from its front is on all fours 1.05 s (median, q90 1.85), the stomp's window holding 0.23 s of
  it: the stomp lands only on a foe that lies; the front kick's lead-in is about the all fours'
  length, so its band brought down to a trunk at 0.4 to 0.6 m and 0.2 s from what its transfer
  waits for (not the pose's speed, which fell 5 of 20 at 0.08 s) would put it there. *Tried*: the
  low front kick with the stepping kick's transfer (`capture` 1, `transferSlow` 1) and its band to
  0.7 of the leg's reach, in place of the stomp on `option-tuned`: on its twin, landed 5 of 18 as
  the record does, none down against its 3; against `option-tuned` over 116 units of
  `warrior-drawn`, 0.504 (0.470 to 0.539), knockouts within 60 s 0.431 against 0.448: even, so
  reaching a body getting up does not move the Warrior's fight.
- [x] **The Mind kicks with the loaded foot**, the profiles parting the feet by the start's sway;
  the free foot would save about 0.07 s (86217be86, ddb24113d). *Read again*: no fault. The loaded foot's
  kick is priced higher because its profile deals more (0.030 against 0.023) and goes down less
  (0.044 against 0.059); the rebuild changed neither profile.
- [x] **The stepping kick's set-down lurch**: it lifts 0.17 s after it begins, but set down the
  kicker comes on into the foe; within 60 s 0.583 against 0.741, downs 2.19 against 1.64; not the
  Warrior's (c88a37bb9). *Mended*: the kick's trunk held upright over its standing foot
  (`ahead` 0, `lean` 0, the stepping kick's record): set down, the
  kicker stands apart again, none of 8 down against the record's 1. Its profile (`sparring-feet`,
  665 trials) landed 10.4 % with the right foot and 6.4 % with the left, down 7.1 and 9.1 %; the
  Warrior holding it against `option-tuned`, over 100 units of `warrior-drawn` with that profile
  written: 0.537 (0.465 to 0.608), margin 0.045 (-0.011 to 0.099), knockouts within 60 s 0.405
  against 0.365. Even, so not the Warrior's; the profile not kept (the next item). The stepping
  kick was removed on the owner's word (2026-11-30).
- [x] **A variation's profile moves the default Minds**: every Mind reads its foe's body's profiles
  by the skill's name, held or not, so the stepping kick's rows moved 19 default fights and are
  not kept (c88a37bb9). *Read again*: by design. A foe is read throwing every strike measured on
  its body because what its character holds is not sensed; reading only those its body's own
  character holds needs the characters' registry, which a Mind may not reach
  (`tests/core-boundary.test.mjs`). The man's profiles hold one variation no Warrior holds by
  default (`stomp/front`), pooled in every Warrior's reading of a man (the push kick and the drive
  punch, the two others, removed on the owner's word, 2026-11-30); a variation's profile is written when the variation is kept.
- [ ] **The low front kick's try**: 0.088 at 120 Hz (0.058 at 480 Hz), 15 falls, 34 of 80
  `beyond` (45248399d). Its search kept the authored record (below), and it is pickable, not the
  Warrior's; forked as a skill added (`fork-bank.mjs --skill`), its walks arrive 0.30 s later
  than modelled and its strike, on offer at 5 of 200 states, dealt 0.009 against 0.078 modelled.

## Where it stands

- **The low front kick (`stomp/front`), authored**: the front kick's executor (`frontKickExecutor`,
  its chamber and its firm, straight drive through the target, the trunk upright) with its window
  where the low kick's (`stomp/kick`) is, at a lying trunk. Its look,
  `research/looks/man/stomp-front/f1766baa92a3`: on the stomping twin it lands 5 of 18 and none
  fall, 10 meeting the body off the mark (below); the low kick on the push kick's record,
  searched on that rung, landed 14 of 18 there with 1 fall, a short jab with no chamber, and was
  removed on the owner's word (2026-11-30). The low front kick is pickable under Stomp in the
  Arena's Skills panel.
- **Where its foot lands off the mark is its aim along the body, not the place it stands.** On
  the look's 18 trials, the first blows of its misses: the pelvis (`lowerTrunk`) 3, the head 3, a
  thigh 1; the kicker stands beside the body, 0.6 to 0.7 m off its length near its hips (the
  strips' side-on camera reads it as the feet end). A place chosen with the strike's way to the
  target's region clear of the rest of the body (a line at the target's height, followed to where
  it first meets the region) moved the thigh's one trial and nothing else, and was not kept; its
  first form, followed to the mark itself, refused 5 of 17, the pelvis's collider overlapping the
  trunk's mark from every side.
- **Its search kept the authored record.** Searched on the stomping twin at the man alone
  (`skill-search.mjs stomp/front man --target man`, 13 generations to its plateau), its best
  shortened the chamber (0.35 to 0.25 s), halved the brake and widened the window's far edge
  (0.71 to 0.86): on the man's own cases it read 0.405 at 120 Hz with no fall against the
  record's 0.290 and 1, and 0.173 at 480 Hz with 4 falls against 0.100 and 3, so the record holds.
- **Its profile** (`sparring-laid`, a foe laid down fighting back, 240 starts): of the starts it
  began, landed 44 % with the left foot and 30 % with the right, the kicker down after 5 % and
  17 %; the push-based low kick on the same rung landed 15.8 % and fell 31.5 %. At the man, 33 of
  its 80 starts were beyond its height band, the foe sitting up out of it first.
- **The confirmation's falls are within chance, and none was the empty-handed man's**: it refused
  the best on 4 falls against the record's 3 at 480 Hz over 30 cases, where one fall is inside the
  fall counts' spread; and its 30 were 6 cases in each of the man's five loadouts, the record's 3
  falls with a club or a sword, none empty-handed.
- **At the empty-handed man, 120 and 480 Hz agree on the mean**: the record on sparring-laid's 80
  starts at the man, at both rates, valued 0.092 ± 0.090 and 0.061 ± 0.061; case by case, no
  outcome moves between the rates beyond chance (McNemar: beyond the height band 11 at 120 alone
  against 20 at 480 alone, z 1.44; falls 15 against 10, z 0.80; landed 6 against 2, z 1.06), the
  paired value 0.058 ± 0.230. A case's outcome is not kept: 45 of 80 end otherwise at the other
  rate, a foe fighting back growing a step's difference into another bout. The confirmation keeps
  both rates.
- **Read at f5581cb82 (warrior-drawn, `--fresh`)**: the low front kick in place of the stomp is
  no faster, and lands less on a body down than the stomp does. The scorecard's mirrors, 216
  each; every bout a knockout, so a bout's seconds are its time to one:

  | | no kick | front kick | front kick, the low front kick in place of the stomp |
  | --- | --- | --- | --- |
  | knockouts within 60 s | 0.782 (0.723 to 0.832) | 0.417 (0.353 to 0.483) | 0.468 (0.402 to 0.534) |
  | time to a knockout, mean (median), s | 44.6 (41.6) | 61.3 (63.1) | 59.0 (60.4) |
  | share of a bout with either down | 25.5 % | 36.4 % | 33.8 % |
  | blows a second while one is down | 0.89 | 1.04 | 0.75 |
  | blows a second while both stand | 2.79 | 1.74 | 1.76 |
  | downs a bout | 0.95 | 2.58 | 2.39 |

  The match of the front kick with the low front kick in place of the stomp against no kick, 288
  bouts: 0.406 (0.354 to 0.458), margin −0.127 (−0.179 to −0.074). By the owner's words, more
  work on the kicks, which the readings point to:
  - **The front kick's pace standing**: 1.74 blows a second against the punching Warrior's 2.79,
    most of the gap. In the scorecard's pricing, the front kick's Mind prices its strikes into a
    striking foe at three times what they give (7.5 % of a life against 2.5 %, over its 1140
    choices priced to deal there; the punching Mind 1.7 against 2.5, over 984). The front kick's profile is not what overstates it:
    its trials begun with the foe striking (46 and 34 of 2230 and 2224, against the moving
    punch's 382 and 366 of about 3950) deal about a third of its clear ones' and take two to
    three times as much, and a start at a striking foe reads that phase's trials alone
    (`readProfile`). Where the price comes from is the first thing traced.
  - **The low front kick on a body down**: 0.75 blows a second there against the stomp's 1.04.
- **Its time goes to the walk to the foe.** The owner, on its arriving too late: "Re a faster
  approach, yes that might be necessary to make this work." On sparring-laid's 80 empty-handed
  starts at the man, at 120 Hz, the record: the foe is down by 0.3 s and at rest about 2.2 m off by
  1.3 s (the shove); the striker stands 0.4 s more, then closes at 0.31 m/s (median), and is in its
  window at 6.1 s (median); the 22 kicks begun began 0.01 s after their window first admitted them,
  at 0.37 m/s, under the admitting speed (0.6), and took 0.59 s to commit. Of its 43 starts
  `beyond` its band, 26 came as the foe began to rise, at 4.4 s (median), his trunk's centre
  0.3 m up; the other 17 within 1.5 s of the shove, the foe just landed, where a trial ends at its
  first `beyond` (`Ending`: "standing as the drill stands it, it stays so", which a body laid down
  does not), and a trial not offered is not counted. So the lever is how the Mind closes on a
  lying foe, not the kick's admitting speed.
- **In the game's bouts, the Mind goes for a lying foe and arrives after he is up.** Replayed, 24
  warrior-drawn mirrors each, every down with the other standing: the standing Warrior began a low
  attack in 2 of 48 downs with the low front kick in place of the stomp, and in 2 of 51 with the
  stomp. A down lasted 7.3 s (median); the stander, 1.5 m off at the fall and 1.9 m a second later,
  was 1.4 m off at its end, moving at 0.38 m/s (median) and at most 0.89. Its menu through a down
  (one bout, printed at 0.5, 1.5, 3 and 5 s in): from 1.5 s it chooses to run to a stomp's window,
  each route priced 4 to 8 s from about 2 m, 2.5 s from 0.94 m, and the window it runs to changes
  foot and side from one decision to the next. How long a walk takes is priced by hand
  (`scripts/inventory.mjs`: "a walk: 24 on offer: by hand"). What holds the close in the bout is
  not yet read: the speed asked, the gait not making it, or the route changing windows.
- **The walk-run envelope was stale, and is not what holds the Warrior.** The asset predated the
  envelope's turns onto a way (`turnings`); re-measured whole (2ac1f7f8b), the empty-handed man's
  walk-run holds 4.0 m/s forward (was 0.7), 1.0 to each side (0.7), 0.7 back (1.5), and above
  0.7 m/s no turn at any rate. The empty-handed man's mirror did not move with it: the Warrior
  walks in the stance (`stance-walk`, its own envelope, 2.0 m/s forward, 1.4 back, 0.7 to each
  side), and the walk-run he also holds is not what caps him in these bouts.
- **The walk-run stalls its first second.** Asked to run forward at 2 m/s from standing (the walk
  trial of `stance-trials.mjs` by the walk-run, traced), the man goes 0.03 to 0.12 m/s for 1.1 s:
  the walk's weight shift (0.45 s, the centre still), a short first step, then the left foot set
  0.36 m behind the start before the drive; 0.9 m/s at 1.7 s and 1.8 at 2.2, then 2.5 to 2.9 m/s
  against the 2 asked.
- **Ordered by the owner**, on the run gait, seen in the game: "it has ok top speed but it's quite
  slow to get there", and "i think we'll need to fix both these issues". The back walk's 0.7 m/s is
  the walk-run's, not the Warrior's: his legs walk back by the stance walk, 1.2 m/s on today's code
  (47944b7dc). The window a route runs to, changing foot and side between decisions, and the run's
  overshoot are noted, not started.
- **In the bouts the stander does not make the pace asked, and the limits are not why.** Twelve
  front kick and low front kick mirrors, every 0.1 s with one side down and the other standing:
  the stance walk is asked 0.70 m/s on 272 of its 340 steps asked to move, the fastest pace its
  envelope turns at while the heading still turns (`steeredPace`), and the body makes 0.45 (median).
  Each changed by hand and replayed (24 bouts) moved the close by nothing: the man's stance turns
  allowed at every speed (asked pace 0.82, made 0.45), his side walks to 2 m/s, the stance's
  stopping 0.5 to 2 m/s².
- **Every gait he holds went nowhere for its first second from standing**: braced, staggered, the
  stance's own walk and the walk-run passed 0.2 m/s at 0.9 to 1.1 s, whatever pace was asked. The
  first step from a stand was planned at the pace of the walk's first instant (its acceleration
  over one step, about 0.02 m/s) and its weight shift took the body onto the bearing sole and no
  further, so it landed where it stood and the walk went from the second step.
- **The quick start (`stance-walk/quick-start`), the Warrior's walk since `4c05f9961`.** Steps
  that fall to start (`GaitTuning.fallsToStart`): a step from a stand planned at the pace the walk
  will have as it lands, and its shift falling about both soles toward the capture point it needs
  at the lift (`SwingGoal.handover`), lifting there or at the swing's time. By it, from standing,
  the man passes 0.2 m/s at 0.23 s (0.91 braced), makes 0.40 to 0.49 m/s over the first second
  (0.05), is 0.87 m on by 1.3 s (0.25), the first step 0.20 m forward; seen from the side, the feet
  part at 0.4 s and he strides with a heel strike by 0.8 s, the trunk upright. As the stance's
  default it closed the walk-run's stall too (90 % of 2 m/s at 1.33 s, 2.23 before); as a
  variation, the walk-run keeps its stall.
- **As the default, the start slowed knockouts in every subject**, and so it is a variation for
  now. The scorecard (warrior-drawn, 216 bouts each, `--fresh`), today's code with and without it:

  | | no kick | front kick | front kick, low front kick |
  | --- | --- | --- | --- |
  | knockouts within 60 s, without → with | 0.769 → 0.625 | 0.509 → 0.366 | 0.546 → 0.421 |
  | time to a knockout, mean, s | 45.1 → 52.0 | 56.8 → 62.9 | 54.2 → 59.9 |
  | downs a bout | 1.03 → 2.07 | 2.08 → 3.13 | 2.12 → 3.09 |

  The falls, no kick, 24 bouts, a fall after at least 0.5 s up, by what its stance was doing 0.25 s
  before:

  | | falls | in a step to catch a push | standing, no step | in a walking step |
  | --- | --- | --- | --- | --- |
  | without | 17 | 11 | 3 | 2 |
  | the first step's pace alone | 28 | | | |
  | with | 37 | 19 | 10 | 7 |

  Of 37 starts given up before their lift, one was followed by a fall. Most falls came mid-way
  through a step to catch the body; why the start makes more of them is not read. The owner: "I don't care if it make something worse, that
  just reveals another broken thing that must be fixed."
- **Picked, the quick start costs a little, its mechanism unread.** The Warrior holding the quick
  start in the braced walk's place and the staggered walk (`+stance-walk/quick-start+stance-walk/staggered`;
  a variation named replaces every one of its skill's), offered in the braced walk's place
  (2b7847483: walks priced alike, a tie goes to the gait listed first), on the scorecard
  (warrior-drawn, 216 bouts each, `--fresh`), against HEAD:

  | | front kick | front kick, low front kick |
  | --- | --- | --- |
  | knockouts within 60 s | 0.509 → 0.435 | 0.546 → 0.481 |
  | time to a knockout, mean, s | 56.8 → 59.8 | 54.2 → 58.1 |
  | downs a bout | 2.08 → 2.48 | 2.12 → 2.60 |

  Each knockout gap is about 1.4 standard errors. The falls in 24 of the front kick's bouts, a fall
  after at least 0.5 s up: 48 on HEAD (35 in a step to catch a push, 11 standing, 2 in a walking
  step), 40 with the quick start (29, 8, 3). It stayed off in the default on this reading.
- **The falls in a catch step are the kicker's own, not blows.** On HEAD's default Warrior (front
  kick, 24 bouts), of 35 falls in a catch step, 30 lost no life in the 0.5 s before the catch
  began, and 22 were kicking as it began (most having just chosen a back step); its foot was
  already off the ground in all but four, and the capture point 0.2 to 1.0 m from where it was to
  land. About 20 never landed before the fall. These are the falls [the kicker's falls](2026-11-25-kicker-falls.md)
  reads ("no catch spares these falls").
- **The front kick held forward: landed.** The kick's centre held 0.1 m ahead of the standing
  sole and its trunk forward (lean 0.4), against 0 and 0: in fights the kicker is down after
  half as many kicks (sparring-feet, 9,600 trials: 7.3 % and 5.8 % of kicks begun against 13.2 %
  and 13.8 %), and lands a third as many (5.9 % and 10.1 % against 24.8 % and 23.0 %); the
  scorecard on its own profile, knockouts within 60 s 0.556 (0.489 to 0.620) against 0.509, downs a
  bout 1.62 against 2.08. Its falls now go forward as well as back (its look's one fall,
  f862c1860d0f). The centre held ahead with the trunk upright lands less still on the drill (4
  and 5 of 16 at 0.1 and 0.2 m): it is the centre held ahead that lowers the kick.
- **Searched from there, the front kick is a kick at the knee: landed.** Its window nearer and its
  extension quicker (414a8c586), it meets the foe's shin or knee on every drill trial. Against a
  foe fighting back it is begun less (1,891 and 1,882 against 2,252 and 2,247), its kicker down
  less (5.7 % and 3.4 %), and it deals less and costs more a kick (dealt 0.215 and 0.247, taken
  0.894 and 0.851). The scorecard: knockouts within 60 s 0.676 (0.611 to 0.735), downs a bout
  1.44, blows a second 3.02: the Mind kicking less, falling less, fighting more between kicks.
- **Most time down is both lying, choosing to.** In the 24 bouts of that scorecard, 659 s down over
  1,330 s of bouts (both sides): 55 % on the back, 33 % on the front; 72 % with both down, and in
  4 bouts both lie to the end. A fall on the back lasts 36.6 s on the mean and rises in 4 of 10,
  one on the front 11.9 s and 19 of 21. Lying, each Mind takes `flatten` over every way up: the
  fitted value (`assets/minds/fitted-value.json`, fit at 33be0e76f) prices a body lying on its back
  as dealing more over the next 20 s than one standing (0.230 against 0.155, bout 8 at 50 s, the
  side behind), a rise of the bouts it was fit on in that price, while the tree's own rise from the
  back (a roll, then front-sit-back, 7.8 s) pays its time; and on the front, lying is safer than
  standing near a foe lying (life taken 0.10 against 0.17, bout 13 at 75 s, the side ahead). What
  would change it: a lying body made costly to lie (the low attack, below), then the value fitted
  again on the empty man's mirror, where a body that lies stays down.
- **The quick start is the Warrior's walk.** Under the kick at the knee it matches the braced
  walk's knockouts (0.671, 0.606 to 0.730, against 0.676), stands silent less (0.169 against
  0.216) and out of reach less (0.208 against 0.245), downs a bout 1.57 against 1.44; it takes
  the braced walk's place in the Warrior's skills, the braced walk pickable beside it.
- **A body lying is reached late.** On `sparring-laid` the low front kick refused 56 of 80 trials
  at the man as `beyond` (85150ba18 keeps a laid target a target while the striker senses it
  down). One traced: the man lies in the kick's band from 0.5 s to 4.5 s, the kicker 1.7 to 2.3 m
  off, in reach at 6 s as the man sits up. The kicker stands the first 0.75 s; asks no more than
  0.95 m/s, braked for its spot; its spot moves each second, from 1.0 to 1.8 s away from the man;
  and its legs go over to the walk and run at 1.26 s, whose start stalls.
- **The walk and run's start stalls; its quick start falls.** The run sets off at 0.2 m/s by
  0.77 to 1.11 s from a stand, its first second's mean 0.00 to 0.05 m/s. Its walk stepping as the
  quick start does (`walk-run/quick-start`, e44bacd2f, pickable, not picked) sets off by 0.18 s,
  but under it the scorecard's knockouts within 60 s are 0.542 against 0.671, downs a bout 2.38
  against 1.57, most falls at 1.7 to 2.5 m/s as the walk or the back step takes a body off a run.
- **The run stops on its place, slower.** At the empty man's envelope the run is about one
  speed, 1.6 to 1.9 m/s: its slowest clip goes 2.75 m/s, and under it the run shortens its swing at
  its cadence. Asked slower, it ran on, handing back to its walk only at a landing at 0.954 m/s or
  slower, and sent 4 to 15 m at its 0.2 m/s² ended 0.95 to 1.20 m past (the `arrive` trial,
  `stance-trials.mjs`). Asked under its walk's takeover, it now brakes as asked to stand and its
  walk takes the pace: at 0.2 it ends 0.64 to 1.04 m past, at 0.15 0.04 to 0.32, at 0.1 within
  3 cm. No bout of the scorecard asks it so.
- **Each walk's stop is measured; the walk and run's waits.** The speed rule brakes each stretch
  of a gait's speeds at the fastest rate it was measured to stop within the place's nearness at
  (`assets/skills/locomotion/stops.json`, rates from 0.1), and a walk to a spot stands within the
  spot's own nearness, a window's half the window (`windowNear`). The walk and run's walk stretch
  braked after its walk's lag (0.38 s), measured or not, costs the scorecard's knockouts within
  60 s 0.40 to 0.50 against 0.68, downs a bout 2.6 to 2.9 against 1.6: unmeasured, it is braked
  with no lag, and its entries are kept out of the asset (`stance-stops.mjs --gaits
  walk-run,quick-run` measures them). The falls that lag brings are a walk taking a body over from
  the back step moving: one traced, the quick start takes it backing off at 0.94 m/s, and it goes
  on to 2.78 m/s and falls.
- **A step falls to start only from a stand.** The quick start planned its first step as from a
  stand, falling toward it, wherever it had no stride of its own, so a body it took over moving
  was thrown on the way it went. Now only a body whose capture point is over its feet falls to
  start (`fallsToStart`, `gait.ts`): the scorecard's knockouts within 60 s 0.741 (0.678 to 0.795)
  against 0.713, downs a bout 1.38 against 1.55; its start from a stand as it was. And only about a
  bearing sole reaching back to the body's centre the way it walks: a back step left the man on
  his front foot, 0.61 m ahead of his centre, and asked to walk on, he fell back off it at 2 m/s.
- **The walk and run's walk stretch after its walk's lag, read again**: with its measured stops,
  the scorecard's knockouts within 60 s 0.528 against 0.741, downs a bout 2.50 against 1.38, before
  the bearing sole's test; 0.611 against 0.745 after it; and on the shared Mind defaults, 0.542
  (0.475 to 0.607) against 0.597 (0.531 to 0.660) at 44d1aa1dd, downs a bout 2.11 against 1.93. Kept
  out still, the cost narrowing as the walk's starts are mended. Its falls, twelve bouts each: 23
  against 13, the back step's 13 against 4, 9 of them at more than 1 m/s.
- **The back step throws a body moving back.** One traced on main (bout 0, 8.4 to 10.1 s, no blow
  taken): its sway asks the centre 0.1 m past the rear sole (`BEYOND`) as the body already goes
  back at 0.3 m/s; the stance's catching steps (the left at 8.95 s, the right at 9.15 s) never
  bring the capture point back within the feet, which it leaves by 0.09, then 0.17, then 0.5 m, and
  the man goes on back to 2.07 m/s and down. The low front kick's close waits on the same: it
  brakes at the run's unmeasured 0.2 m/s² over its walk stretch (from 3 s, 0.76 to 0.24 m/s over
  1.1 m), arriving at 6.5 s, the man rising at 4.4; 40 of its 80 trials on its twin end `beyond`.
  Swayed by its capture point since (the approaches' back step), it falls in 1 drill fight of 48
  against 10, and the scorecard reads 0.667 against 0.597.
- **The walk and run's honest stop still costs.** Read on three trees since: 0.639 against 0.667,
  0.602 against 0.662, and on 2937bbf5d (the value refit) 0.625 (0.559 to 0.687) against 0.704
  (0.640 to 0.761), downs 2.12 a bout against 1.82. Its falls in twelve bouts there are as many
  (27 against 28), more of them at speed (22 over 1 m/s against 15), the quick start's 11 against
  6; the low front kick's record gains nothing from it on its twin (`beyond` 41 against 40). Kept
  out. The back step's falls lead on that tree either way: 16 of the 28.
- **A start fell the way one instant asked.** 33 of the low front kick's 80 trials on its twin
  first walked back, 19 of the 37 `beyond`: on one step, the drill's settling stand beside a foe
  just fallen is walked out of him (`keepOut`, nothing exempt on a stand), and the quick start's
  step from a stand, planned from that one step's walk and never re-aimed before it lifts, fell
  the body back for a second against the spot asked forward after. A step not yet lifted whose
  walk has turned from the one it was planned at is now planned again: the traced trial arrives at
  5.26 s against 6.51, the kick's record on the twin scores 0.133 against 0.005 at 120 Hz (0.006 at
  480 Hz), 39 `beyond` against 40; the scorecard 0.662 (0.597 to 0.722) against 0.667.
- **The low front kick waits on its arrival.** Searched again at the empty-handed man on
  `sparring-laid`'s twin (`--loadout empty,empty --target man`), its record scoring 0.005 with 17
  falls: the first generation's best 0.131 (0.030 at 480 Hz, 18 falls), the next three's 0.075,
  0.077 and 0.070, their medians about 0.04, stopped there. With half its trials `beyond`, its
  timings do not move it: its arrival does.
- **The back step stepped in on a foot in the air.** Traced in a fight's fall with no blow (the
  bodies at contact, 0.41 m): its step in began while the stance's own catch swung the other
  foot, bearing on it, and was read lifted by that catch's swing; the foot asked to bear was
  driven as a swing on the ground, and the body sank 0.4 m in 0.3 s at under 0.2 m/s with the legs
  under a third of their strength, read as a rise. Its step in now begins on a square stance, as
  its follow did, and a step is lifted only by its own foot's swing: that fall is gone, the
  scorecard 0.722 (0.659 to 0.778) against 0.704, downs 1.67 a bout against 1.82, the back step's
  drill as it was (fell 0.021). The back step still begins 15 of the fights' 32 falls.
- **The back step's falls are fewer than counted.** Of the 15 a fall names the back step in (the
  gait running as the body lands), 8 chose it on a body already going down, 0.67 to 0.78 m over
  its support against 0.90 standing, 5 of them after a blow. Of the 7 it chose upright, 3 fell in
  the sway out, 4 in the sway back; 2 of those after a blow, 2 already going back near 0.9 m/s.
  The clearest (no blow, standing, 0.91 m apart) never swayed: a kick ended with its foot in the
  air, the back step waited armed for a square stance, and the stance's catch of that foot,
  re-aimed each step, never set it down while the bearing foot slid 0.8 m out from under him.
- **A kick handed the legs over with its foot in the air.** 6 of the fights' 32 falls followed a
  kick ended with its kicking foot up, 5 of them into the back step: the kick released its stroke
  at its retract, and the strike Option yields there. Its release now waits for the foot set down.
  It moves the man's kick/front profiles (`recovers`, 1.083 s to 0.750 on the same 1,383 trials;
  its run the same), measured again on sparring-feet; stomp/front's trials are the same to the
  last. With them, the scorecard 0.736 (0.674 to 0.790) against 0.722, downs 1.43 a bout against
  1.67. The fitted value was fit before it.
- **The value refit after it** (7a8b6e60c): the scorecard 0.741 (0.678 to 0.795) against 0.736,
  downs 1.64 a bout (1.38 to 1.94) against 1.43 (1.20 to 1.66), their intervals overlapping: the
  next reading tells whether the rise holds. It moves the empty man's mirror at every gap from
  0.6 to 3 m, the straight-punch data and the option entrant, against 4d44b5579's value. The low
  front kick's try on its twin there scores 0.088 at 120 Hz (0.058 at 480 Hz), 15 falls, 34 of
  80 `beyond`.
- **The close on a lying foe stalls, in the drill and in fights.** On the twin, the 34 `beyond`
  trials share one shape: the foe lies at 0.45 s 1.4 to 2.2 m off, the kicker walks about twice
  that (a route round the body to its side, re-planned as the body moves 0.6 to 1.4 m) at a pace
  near 0.6 m/s, arrives 6 to 9 s in, and the foe is up about a second later, the kick ready in 4.
  The drill's cap (1 m/s, braking on the straight distance) is not what slows it: the navigator
  slows for the route's corners round the body. Fights close no faster: over 25 downs on
  7a8b6e60c, the stander 1.27 m off at the fall, 1.91 a second later, 1.35 at the end, closing at
  0.09 m/s; a stomp begun in 3.
- **The stander chooses the approach whenever it is offered, and changes it 3 times a second.**
  Over those downs (160 s): the stomp's approach 0.47 of the time and the stomp 0.07, hold 0.37,
  the back step 0.06; the low attack, offered, is the one chosen. The chosen Option changed 489
  times: 0.57 to the same strike and limb by another gait or navigation (run, quick start,
  staggered; visibility, local), 0.32 to or from hold, 0.09 to another strike or limb. A walk's
  price matches its route (3.6 to 4.8 m priced 5.2 s with the stomp, near the gaits' speeds); a
  walk by a gait other than the legs' own is charged nothing for the switch, nor the walk under
  way credited, so near-equal variants flip: whose that pricing is waits on the owner's word.
- **Spots beside a lying body come and go.** The hold flickers are the approach's worth falling
  below hold's for a step: a side's spot drops out, and the other's re-planned route is longer
  (5.25 s to 7.12). The place held beside the body (`besideLying`) is let go every 0.05 to 0.1 s:
  its way is planned grazing the body (`LYING.footRadius`) and checked again at that clearance,
  so a body turning 0.6 rad/s breaks it before the place's own drift (0.3 m, `CROWD.settled`)
  would.
- **Holding that way changes nothing.** The held place checked by its feet alone, its way kept
  within the drift: the try the same in every trial, the scorecard 0.736 against 0.741, downs 1.66
  against 1.64, 2.87 changes a second against 3.05 (hold 0.34 against 0.32), closing 0.10 m/s.
  The re-plan lands about where the hold was. At the flicker read, the near side was not asked for
  at all that step: which sides the Mind asks for, not the menu's hold.
- **The hold flickers are the chooser's target keep.** Every site beside the body has its spot
  each step (the near side's one leg away), but within `Deciding.keep` of a walk aimed at a site,
  each walk claiming the legs is priced at that site alone: when its route grows (5.25 s to 7.12)
  all of them fall below hold, which has no target and is not held to one, and hold runs a step
  before another site is chosen. A flicker's step keeps the walk's speed (0.48 m/s); the 58 s of
  hold over the downs are long stretches, at 0.31 m/s against an approach's 0.45. The keep is
  the chooser's, with the gait switch's price, for the owner's word.
- **Most of the long holds are a body rising from its front, between the bands.** Of the 76 s over
  the 24 downs the stander holds with no low attack on offer or does something else, 39 s are the
  foe on its front getting up (hands and knees), its trunk's middle aimed at 0.43 to 0.62 m: over
  the stomp's band (its top 0.4 of the leg's reach, 0.385 m; half that time within 0.1 m over it)
  and under the front kick's (from 0.9 of the reach, 0.87 m). The low front kick's band (to 0.45,
  0.43 m) misses most of it as well. The rest: the stander's own back step, rising and falling (about 26 s),
  offered and priced under hold (7 s), no site's spot (1 s).
- **Neither band moved strikes a body on hands and knees.** On sparring-laid's twin (48 trials, the
  record's settings but the band): the front kick from 0 of the reach began 13 kicks at a body
  down and landed none; begun at one getting up from its front, it holds its weight transfer 0.55
  to 0.7 s and meets the foe's shin once it is up. The stomp's top at 0.7 landed the 8 the record
  lands, at bodies lying, and none of the 4 begun at a body getting up from its front: its setup
  and transfer take about 1.5 s before its stroke. Each strike's lead-in is longer than the drill's
  foe stays on all fours. And a band admits by the aim's height, while where a kick lands is its
  path's (aimed at the trunk, it meets the knee): a band read from where trials meet the target
  would admit a kick at bodies its aim never reaches.
- **The front kick's transfer is the body's weight shift, 0.63 to 0.68 s from a stand.** On the
  kick's own twin trials (20 kicks), every tick of it timed: the centre is off the standing sole
  (9.6 s of 13.1 with its speed over `transferSlow`, 0.6 alone) or there but still moving (1.9 s).
  Holding a pose, the stance takes its centre to the sole at the pose's response, 1 /
  `transferSeconds`: 0.17 m from between the feet, its speed at most 0.48 m/s, over the sole at
  0.55 s and slower than 0.12 m/s at 0.65. Walking in adds nothing to it (0.33 to 0.87 s at a body
  laid down); `ahead` at 0 changes nothing; a quicker pose is slower and falls (`transferSeconds`
  0.08: 0.75 to 2 s, 5 of 20 down; 0.05: 11 down).
- **The Mind kicks with the foot that bears the weight.** Over the 24 bouts' 129 kicks, at each
  one's begin the kicking foot bore more than 0.6 of the ground's push in 118 (the median all of
  it), often with the other foot off the ground. Where both feet's kicks were on offer (113), the
  chosen foot was the loaded one in 103, and the free foot's was priced lower every time (by 0.12
  at the median, 0.23 of the chosen's worth). Neither lead nor rear decides it (the feet within
  0.02 m of square at the median; the rear foot 68 times, the lead 45). The price cannot count the
  weight shift: a profile's start is its range, velocity, place in the window and stance numbers
  (stagger, width, height), and none of them says which foot bears.
- **It is the two feet's profiles, and the free foot would save little.** At the 103 begins, the
  free foot's kick read through the loaded foot's profile reads as the loaded one's every time;
  its range, window place or stagger's sign swapped changes nothing. The profiles part by the
  start's velocity across the line, which follows the sway onto the bearing foot (a left kick
  begun swaying one way 46 times to 21): the loaded foot's deals more (0.030 against 0.023) and
  goes down less (0.044 against 0.059). And measured in the bouts, a kick begun on its free foot
  holds its transfer 0.46 s at the median (7 kicks), one on its loaded foot 0.53 (119): its
  transfer waits for the centre over the standing sole and still, whichever foot bears.
  `transferSlow` at 0.25 takes 0.09 s off it, from a stand, with 2 of 20 kickers down; at 0.4 no
  more, the centre's way onto the sole then the whole of it (0.55 s).
- **The stepping front kick lifts as a step does, and loses.** Its transfer waits for the capture
  point over the standing sole (`capture` 1): it lifts 0.17 s after it begins; its look meets the
  shin and knee as the front kick's does, its set-down lurching on into the foe; its profile runs
  1.49 s against 1.9, landing a little less and falling more; on the scorecard 0.583 within 60 s
  against 0.741 (c88a37bb9). Removed on the owner's word (2026-11-30); kick/front stays the
  Warrior's.
- **Next**: the order above.

## Then: a strike's price, every start a number

The owner, on 2026-11-26, on pricing a strike with the foe attacking: "I do think that we need
that and many other features. But I want to make sure to do it in a simple and general way that
is scalable." Then: "Yes, queue the pricing approach."

The profile's reading (`src/skills/framework/profile/nearest.ts`, `reading.ts`), the empty-handed
man first:
1. **Every feature of a start is a number in the nearest trials' distance**, each with its span:
   the foe striking, how far into its strike, and the rest. No feature splits the trials by
   category (as the foe's phase does now); a new feature is a number recorded, not a new path in
   code.
2. **Spans fitted, not set by hand**: each chosen by the error of predicting the profile's own
   trials held out, a feature that does not predict given a span wide enough to drop out, so
   features are added freely. The fitted spans replace the hand-set ones (`NEAREST`,
   `STANCE_SPANS`, `STRUCK_SPANS`, `HELD_SPANS`).
3. **Coverage and confidence**: where the game's Mind asks for prices in real bouts is recorded,
   and a profile's starts are sampled there; a reading whose nearest trials are far leans toward
   a broader mean rather than trusting a few distant trials.

**Its gate**: the scorecard's priced dealt over given, by slice, near 1 in every slice; the front
kick's slice with the foe striking, 3.04 now, the first. A part that proves not simple in the
code is said so before it is built.

## After the kicks land: shorter fights

The merge of the shared Mind defaults (f3743dea2) made the Warrior's Mind beat its old self and its
own mirror slower: on the scorecard (warrior-drawn), knockouts within 60 s 0.583 (0.517 to 0.647)
at f74a3df3b against 0.745 (0.683 to 0.799) at e62f6ff59, downs a bout 1.92 against 1.49. The
owner, on 2026-11-27: "Stronger and slower is fine for now, but after we land the two kicks and
other changes, we can come back and see how to make fights shorter (perhaps increase aggression
or something else)." So once the front and the low front kick have landed, fights are made
shorter, read on the same scorecard against the baseline then.
