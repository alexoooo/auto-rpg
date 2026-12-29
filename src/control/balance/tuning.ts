/**
 * The balance's tuned constants, and the settings an experiment may pass in their place
 * (`BalanceTuning`). Each is set for balance that holds and walks under the shove and walk
 * batteries (`research/skills/locomotion/walk/walk-sweep.mjs`).
 */

/**
 * The time constants, s, all critically damped: the centre of mass's pull across the ground and in
 * height, the pelvis's turn, and a swinging foot's pull onto its path. The swinging foot's is short:
 * the solve gives the foot the acceleration it asks, and a longer constant lags the path where it
 * rises late under a leg stepping back, so the toes meet the ground short of the landing and drag.
 */
export const BALANCE_SECONDS = { across: 0.3, height: 0.15, turn: 0.15, swing: 0.04 } as const;

/** What an experiment may set in place of the balance's constants. */
export interface BalanceTuning {
  readonly seconds?: { readonly across: number; readonly height: number; readonly turn: number; readonly swing: number };
  /** `BALANCE_TRACK`. */
  readonly track?: number;
  /** How balance on both feet steps to catch a push (`BALANCE_RECOVERY`). */
  readonly recovery?: RecoveryTuning;
  /** How balance walks (`BALANCE_STEP`). */
  readonly step?: StepTuning;
  /**
   * The least time, s, a step of balance's own swings its foot in: a walk's, whatever stride it walks
   * by (`StepTuning.seconds`, a gait's or balance's own), and a catch's (`RecoveryTuning.seconds`,
   * `fast`); none, each its own. The knee bends to lift
   * the foot in the swing's time: asked a 0.2 s swing, the Warrior's swing knee stood at 30 degrees
   * at the swing's middle where one that rose stood at 54, and one swing in ten never left the
   * ground, against one in sixty asked 0.3 s.
   */
  readonly least?: number;
  /**
   * The most, m/s², a walk's pace follows the walk asked at, whatever stride it walks by
   * (`StepTuning.accel`, a gait's or balance's own); none, each its own. In the Warrior's bouts a fifth
   * of his own swings after the walk asked had jumped along his facing stayed on the ground, against
   * one in fifty while it held, and the falls with nothing touching came after jumps.
   */
  readonly follow?: number;
  /**
   * Whether a walk's pace follows a jump that speeds it up forward along its facing, what it asks
   * across met within `follow`, at its stride's own acceleration (`StepTuning.accel`), `follow`
   * holding every other change, a stop's among them; none, `follow` holds all of them. Following at 0.75 m/s² alone, the man's
   * start from a stand to 0.75 to 1 m/s asked took 1.23 s in his bouts, 1.01 s of it the ramp,
   * against the old balance's 0.66 s, and a stop on the paces cell 4.39 landings against 3.37 at
   * the stride's own; his falls after the walk asked jumped came after it swerved.
   */
  readonly ahead?: boolean;
  /**
   * Whether a walk starts the way it is asked, whichever way it faces: falling that way before its first lift
   * (`StepTuning.fallsToStart`), its pace following ahead (`ahead`) only while the body keeps up (`PACE_LEADS`); none, he shifts
   * his weight onto a foot. Asked aside from a stand, the Warrior shifted away from his way to lift the foot on that side, landed it where
   * it stood, and had gone nowhere in 1.1 s: a place 1.2 m off took him 3.8 s, 2.7 with this. Speeding up any way at his
   * stride's own 2 m/s² as well it took 2.4, and told a new way each .3 to 1 s he fell two to four times as often.
   */
  readonly starts?: boolean;
  /**
   * Whether a walk's pace speeds up at its stride's own acceleration (`StepTuning.accel`) whichever way it is asked, in place of
   * `ahead`, while the body goes no other way and keeps up (`QUICKENS`); none, only forward along its facing. Told new ways and
   * stops at random, the Warrior went .33 m in his first second from a stand where he went .21, and stopped from 1 m/s or more 1.3
   * times as often, falling as often a stop. Quick also while he went across or against the new way, 23 of 1796 orders felled
   * him for 3 of 1861.
   */
  readonly quickens?: boolean;
  /**
   * Whether a walk asked to stand stops at once, as a goal's `BalanceGoal.halt` asks; none, its pace comes down within
   * `follow`. Slowed so from 1.3 m/s, the Warrior went on 2.06 m in 7.2 steps, and stopped at once .91 m in 1.9.
   */
  readonly halts?: boolean;
  /**
   * Whether a walk told to go back against its pace stops that pace at once, as `halts` does for a stand, and a step under way lands
   * for the pace now (`ownStep`); none, it comes round within `follow`, from the next step. Told a new way each .3 to 1 s, the
   * Warrior went twice as far the way asked with this and `starts`, falling no more a metre. Stopping also what goes aside of the way,
   * or faster than asked, he lost his speed to each small change of it, and punched skeletons with no weight behind him.
   */
  readonly swerves?: boolean;
  /**
   * Whether a walk's step under way that its leg does not reach by its time lands sooner, as a
   * catch's does (`ownStep`); none, it lands as planned, reach cutting it short. In the man's bouts
   * the leg's reach cut 195 of 208 of his steps that set down outside the capture point, by 0.22 m.
   */
  readonly sooner?: boolean;
  /**
   * Whether a walk's step that no pace has within its leg's reach on the walk's beat, or that is
   * past the steady walk's share of it (`StepTuning.reserve`), is taken on a quicker one before a
   * recovery's catches the body (`quickerStep`): its double support dropped and its swing at the
   * hip's whole strength, down to `least`; none, a recovery's step catches it. A catch, a step to a
   * stand, braked a walk at 1.2 m/s asked back to 0.8 every fourth step, and it held 1.04 at every
   * pace asked past that.
   */
  readonly quicker?: boolean;
  /**
   * Over how many of a walk's landings the plan of a step under way takes where its capture point
   * landed past the plan's, along the walk, a running mean (`StepState.landed`); none, the plan is
   * the forecast's. The forecast of a quick step's landing fell 2.5 cm short of where the capture
   * point landed, at 1.2 m/s asked, and the walk ran on to 1.27; taken over 3 landings, it landed
   * within 1 cm and the walk held 1.21. Taken across the walk too, it wound to its bound inward and
   * the feet crossed.
   */
  readonly landings?: number;
  /**
   * How far past where a catch steps a walk's body may be, by the speed it goes past the walk asked (`pastWalk`), m, for its next
   * step to be the walk's: past it the step is a recovery's catch, whatever pace the walk's leg reaches. None, the walk steps on
   * while its leg reaches a step at any pace between the one asked and the body's own. Of the empty-handed man's own steps in
   * 1,644 bouts, under 0.1 m out so a walk's and a catch's ended alike, seldom, in a fall no blow made within 1.1 s; from 0.1 to
   * 0.15 m 4 to 6% of the walk's did for 0 to 2% of the catches, from 0.2 to 0.3 m 28 to 50% for 7 to 12%. Read by the body's
   * whole speed, it caught a steady walk at 1.2 m/s asked too: 1.8 m gone in 3 s for 2.4.
   */
  readonly thrown?: number;
  /**
   * Whether a walk's steady steps are launched: none, a step's swing begins from rest as its foot
   * lifts; given, each leaving its trailing foot off its toes (`transferStep`) has its swing's
   * progress begin as the stride's own double support does, the trailing foot turning up about its
   * front edge, the ankle pushing, until it lifts, its rate peaking at `peak` of the double support
   * and the swing together and falling over the rest (`StepTuning.launch`, `launchedProgressToRef`),
   * as a person launches the leg before it lifts. Sized on the man's leg (`swingShiftToRef`'s model):
   * a 0.48 m step swung over 0.3 s from rest throws the body back 0.31 to 0.34 m in the swing's first
   * third, as far as a sole holds three times over; launched over 0.1 s and peaking at 0.4, no sixth
   * of the swing asks more than 0.08 m but one, 0.15 m as the shank and foot stop. The double support
   * is the stride's: a fight asks a walk for a third of a second, and held to 0.1 s on both feet a
   * launched one covered less of it than the stride's own, where the launch's lift is what keeps a
   * fast walk from stubbing (at 1.43 m/s a launched step's foot cleared 4.2 to 4.8 cm at mid-swing, an
   * unlaunched one 1.4 to 2.6). The heel rises about the front edge no more than `rise`, rad, a
   * person's toe-off, and the way past it is the swing's: launched as a share of the whole way, a long
   * step asked the man's heel up past 55 degrees on 12 of 35 lifts, 3 of them on end.
   */
  readonly launch?: Launch;
  /**
   * Whether a walk turns by its steps: each lands facing as far toward the heading asked as the hip lets it over the foot that
   * bears it, the steps planned after it turning on from there (`transferStep`), the pelvis asked that step's heading and a catch
   * the one the step in its place would have; none, every step planned faces as the one under way lands, the pelvis is asked the
   * goal's heading, and a catch holds the facing it began at. Who gives the goal then asks the heading at once (`Body.stepwise`).
   */
  readonly stepwise?: boolean;
  /**
   * Whether a turn by steps (`stepwise`) goes on through them: a foot lands as far toward the heading asked as its own hip lets it from
   * where the pelvis is, the pelvis keeps turning past a step's heading while there is more to turn (`turnsOn`), and the ground's
   * moment about up weighs more (`TURN_YAW`); none, a foot lands facing its step's heading, where the pelvis comes to rest. So he came
   * right round at a walk with his hips stopped at each step, 60 degrees behind his feet, and his push off the new way turned them
   * back. With this they came round in 1.59 s for 2.30, 72 turns, and told a new way each .3 to 1 s he fell in 6 of 288 runs for 16. A
   * foot landed as far round from the step's heading, not from where the pelvis had come to, left the hips behind: 13 falls for 15.
   * Told a way more than 60 degrees aside, he loses at once the pace that does not go it (`towardWalk`): a quarter turn at a walk had him
   * going the new way after 1.49 s for 1.89, .92 m past it for 1.31.
   */
  readonly wheels?: boolean;
  /**
   * Whether a swing goes round the bearing sole by its time (`swingBowToRef`, `timed`), and a recovery's time is reckoned on the way
   * it goes, round it and not straight (`askedWay`); none, it bends by its way and the straight way is reckoned on. A walk's
   * step keeps its time: its foot is already moving as it lifts, and the steps planned after it go by its beat.
   */
  readonly roundly?: boolean;
}

/** A walk's steady steps' launch (`BalanceTuning.launch`). */
export interface Launch {
  readonly peak: number;
  readonly rise: number;
}

/** The settings of a walk's steps. */
export interface StepTuning {
  /** Each step's swing time, s, and its lift, m. */
  readonly seconds: number;
  readonly lift: number;
  /** The soles' middles' distance apart across the heading in a steady walk, m. */
  readonly width: number;
  /** The longest step, from the bearing sole's middle, as a fraction of the leg (thigh and shank). */
  readonly longest: number;
  /**
   * The share of the leg's reach (`withinReach`) a walk's steady steps take (`stepsWithin`: the
   * pace the legs can walk at, `fastestPace`, and the height they walk at, `walkHeight`), the rest
   * left for the corrections a step makes when the body misses its plan: each step lands within
   * the whole reach (`walkStep`, `transferStep`). A steady walk at the whole reach lands short as
   * soon as the body lags its plan, the leg being no longer than it is, and the capture point runs
   * past the plan by exp(w T) a step; a step held to the reserve itself, past it, cuts the pace,
   * and the step that catches the body then has no double support. 1 walks at the whole reach.
   */
  readonly reserve: number;
  /**
   * The share of the swing hip's peak torque a step's swing is planned on (`swingSeconds`): a swing
   * the step tuning's `seconds` would ask more of takes longer. Under 1 for the leg's weight, the knee's
   * bend the plan's straight leg has not, and the strength the hip loses at speed.
   */
  readonly effort: number;
  /**
   * How far the swinging sole keeps from the bearing sole beyond the two soles' half-extents, m:
   * the swing's path bows round that box (`swingBowToRef`), and a recovery's landing is kept off it
   * (`clearOfBearer`).
   */
  readonly clearance: number;
  /** How fast the walk's pace goes toward the one asked, m/s^2: a body does not reach a walk in one step. */
  readonly accel: number;
  /**
   * The most the walk lowers the hips below the goal's height for its steps, m: a longer step lands
   * further from a lower hip (`walkHeight`).
   */
  readonly crouch: number;
  /**
   * How long before a step lands, or a double support hands over, s, the pivot the plan falls
   * about is last chosen to bring the capture point to the step's target (`planAcross`); within
   * it the pivot is held where it was chosen. Chosen for the time the step has left, the pivot's
   * response to the capture point's error grows without bound as the step ends, 1 / (exp(w t) - 1)
   * of it, and flips between the sole's ends; chosen for a longer time than is left instead, it
   * aims past the landing and lands the capture point short, and balance catching itself steps
   * on (`walkStep` under way reads the pivot as it is held).
   */
  readonly horizon: number;
  /**
   * A double support before each steady step's lift, s (`transferStep`): both soles bear while the
   * weight goes from the trailing foot to the leading one. 0, and a step lifts the tick the last
   * one lands.
   */
  readonly transfer: number;
  /**
   * The pre-swing, in a walk with a double support: through it the foot about to lift, while the
   * body goes its toes' way, rolls onto its front edge and its knee flexes toward `knee`, rad from
   * straight, critically damped at `seconds`, the ankle going where the leg takes it.
   */
  readonly preswing: { readonly knee: number; readonly seconds: number };
  /**
   * Whether a steady step leaving its trailing foot off its toes is launched in its double support
   * (`BalanceTuning.launch`, `transferStep`): none, its swing's progress is minimum jerk from the
   * lift; given, its progress begins as the stride's double support does, its rate peaking at `peak`
   * of the double support and the swing together, 0 to 1 (`swingWayToRef`). A step another way is
   * not: its swing begins from rest after the double support.
   */
  readonly launch?: { readonly peak: number };
  /**
   * Whether a walk from a stand falls the way it goes before its first lift (`SwingGoal.handover`),
   * its first step planned at the pace the walk will have as it lands; false or none, it shifts
   * onto the bearing sole, and the first step is planned at the walk's pace as it sets off.
   */
  readonly fallsToStart?: boolean;
  /**
   * Whether a recovery is aimed facing the heading asked as it begins (`facingOf`); false or none,
   * facing the way the pelvis faces then.
   */
  readonly holdsHeading?: boolean;
  /**
   * Whether a walk ends standing on its feet as they landed; false or none, feet narrower across than the body's own
   * stance are put back at its width by one step more (`settleStep`).
   */
  readonly standsAsLanded?: boolean;
  /**
   * Through a recovery, and through a walk that pushes (`push`), the share of balance's lever (`leverOf`)
   * its solve weighs a moment the soles cannot give against a force they cannot (`shareGroundWrench`):
   * under 1, the soles hold the body's pitch before its centre's braking or its push; none, 1.
   */
  readonly recoveryLever?: number;
  /**
   * A recovery's own catch, where not the recovery's (`RecoveryTuning`) and the walk's: no longer
   * than `longest` of the leg, its swing timed within `effort` of the hip's strength, and landing
   * past the capture point by `reach` of its distance from the bearing sole.
   */
  readonly catch?: { readonly longest?: number; readonly effort?: number; readonly reach?: number };
  /**
   * Where set, a bearing leg whose hip has passed its sole pushes the body on along the ground the way
   * the walk goes, and one whose sole is ahead of its hip brakes it (`pushOf`), the pelvis leaning into
   * the push and back from the brake as a body accelerating at that leans: the plan asks this
   * acceleration, m/s^2, for each m/s the body goes slower than the walk asked, or faster, as much of it
   * as moves the point the plan falls about no further than the bearing soles (`advancePlan`). The step that
   * leaves the ground behind with no sole down flies (`Swinging.flown`). None, the stance carries the
   * body only as it falls about its pivot, and a walk goes no faster than its fall.
   */
  readonly push?: number;
  /**
   * Where set, a walk's step lifts its foot this much more, m, for each m/s of the walk's pace (`liftAt`):
   * a quicker, longer swing clears the ground by more. None, every step lifts the step tuning's `lift`.
   */
  readonly rise?: number;
  /**
   * Where set, with `push`, a stride runs once the body and the walk asked go past its walk's fastest steady pace
   * (`StepState.running`): each step a flying one (`flyingStep`), its stance a spring-mass runner's (`springOf`) and its
   * feet never down together. None, a stride pushing steps the whole way.
   */
  readonly flies?: true;
  /**
   * Where set, with `flies`, the body is held this much higher, m, for each m/s of the walk's pace (`StepState.pace`): every
   * reader of the goal's height that tick reads it raised (`commandStep`). None, at the goal's height at any pace.
   */
  readonly heightAtPace?: number;
  /**
   * Where set, with `flies`, a flying swing's sole, its bearer taken off and the body coming down, goes back from the body
   * along the heading at this many m/s, and is held as far behind its landing place as it would have gone since the top of
   * the flight at that speed (`swingFoot`): swing-leg retraction (Seyfarth, Geyer and Herr 2003, "Swing-leg retraction: a
   * simple control model for stable running"). None, the held sole moves with the body.
   */
  readonly retracts?: number;
  /**
   * Where set, with `flies`, how far a flying stride leans the trunk the way it goes, rad for each m/s it goes past `RUN_LEAN_FROM`
   * (`turnRoot`), the trunk held there through its flight too (`WholeBodyAsk.turn`). None, its trunk is asked upright and in flight
   * turned by its legs' swing alone, which tips it back: at 2.4 m/s his head rode 10 deg behind his hips. At 0.08 it rides 2 deg
   * ahead of them, and 8 at 2.7 m/s; told new ways, 192 runs of 40 s, he falls as often (0.20 of them, 0.18 without); at 0.12, 0.25.
   */
  readonly leans?: number;
  /**
   * Where set, with `flies`, a flying swing lands on the body's way down (`swingFoot`): its whole way, forward and up, over by its
   * bearer's take-off (`Swinging.flew`), and its held sole's aim brought down from where the sole was as it was held at this many m/s
   * (`Swinging.aim`), or as fast as its step's time left needs (`LANDING_LEAD`), on through the floor to the spring's reach under the
   * centre, so that it meets the floor at about that rate, led on down as it comes. None, its way runs its whole time and its held sole
   * is aimed at the reach, under the floor while the body runs lower than that: it is furthest ahead 0.03 s after its bearer has left
   * the ground, starts the flight 0.18 m up, and dives 2 m/s to the floor. Its lift alone over by the take-off, its way forward on its
   * own time, the sole swept forward low and met the floor going 4.6 m/s over it: 160 of 160 dash trials down. Its whole way quickened
   * by the planned flight from the first step, it caught his bearing leg before he had flown: 160 down. By the flight he last had, the
   * aim held at the floor with no speed, the sole hovered 8 cm over it and each stance began late on a body lower than the last (0.77 m
   * at the touch where 0.95): 160 down. Aimed, flown, at the reach with the body's motion, 6 down, 3 m/s in 2.98 s, touching at 2.24
   * m/s as flying's; at 0.9 of the reach, 160 down, hovering. Brought down at 1 m/s alone from his first step, before he had flown, it
   * touched at 1.1 m/s but late, the centre 0.78 m: 160 down before pace. As fast as its time left needed too, from where the sole was
   * held, it was 0.18 m up at the take-off as flying's and touched at 2.6 m/s: 27 down, 3 m/s in 2.91 s. Held no higher than its
   * quickened way's own height too, its sole passed the bearing leg low and was little lower at the take-off (0.17 m): 148 down. A sole
   * brought low before the take-off, by a clearance, the lift alone quickened or this, passed the bearing leg low each time.
   */
  readonly sinks?: number;
}

/** The settings of a step taken to catch a push. */
export interface RecoveryTuning {
  /** How far the capture point is outside the region the balance holds (`SUPPORT_INSET`) that sets a step off, m. */
  readonly margin: number;
  /** The swing's time, s, and its lift, m. */
  readonly seconds: number;
  readonly lift: number;
  /** The swing's time, s, of a catch whose landing the leg cannot reach in `seconds`; none, every catch swings over `seconds`. */
  readonly fast?: number;
  /** The share of the hip's strength its swing takes, over `seconds` where its way asks longer; none, the walk's (`StepTuning.effort`). */
  readonly effort?: number;
  /**
   * Whether a step a goal asked, its foot in the air, is a catch once the body has left what its bearing sole and its landing
   * hold (`pastLanding`), the same foot's, aimed from there as every catch is; none, it lands where it was asked, whatever the body does.
   */
  readonly asked?: boolean;
  /**
   * How soon, s, a walk's step in the air, or the one that ends a walk, comes down once the body has left what its bearing sole and
   * its landing hold (`pastLanding`), read by its speed past the walk asked (`pastWalk`): a recovery's from there, its swing whole no
   * shorter than the balance's least. None, it lands as the walk has it, and the catch waits for that: its leg straight short of a
   * landing the body has left, it came down more than .13 s late, and a fall followed a fifth to a half of those, 1% of the rest.
   */
  readonly braces?: number;
  /** How far past the capture point the foot lands, as a fraction of its distance from the bearing sole's middle. */
  readonly reach: number;
  /** The longest catch, from the bearing sole's middle, as a fraction of the leg; none, a walk's longest step (`StepTuning.longest`). */
  readonly longest?: number;
  /**
   * How much of what the body's assist holds is counted before it steps, 0 to 1: its capture point
   * may be that share of the assist's reach (`assistReach`) outside what the soles hold, and the
   * assist holds the body there with no step. 0 steps as a body with no assist does.
   */
  readonly assisted: number;
}

/**
 * The least knee bend, rad from straight, the balance holds its height for, and the bend a knee past
 * straight is brought back to (`fixedSolve`). A straight knee is a singular leg: past it the leg's
 * Jacobian shortens the leg by extending the knee further, into its stop.
 */
export const BALANCE_KNEE_BEND = 0.2;

/**
 * A flying stance's spring (`springOf`): the half period it bounces in, s, which its landing is also placed for
 * (`swingFoot`); its rest length over the goal's height; its damping ratio; how much longer its rest is as it lengthens,
 * the work it adds to the bounce; and how far ahead, s, of the centre it aims its push. Its bounce is `quicker` s shorter
 * a m/s the body goes past `from`: on the dash a shorter bounce took the next step faster (0.033 m/s a 0.01 s over 3 m/s).
 * Numeric settings: the bounce probed on the dash from 0.12 to 0.22 s, 0.14 fewest down (11 of 32 where 0.19 had 26).
 */
export const RUN_SPRING = { seconds: 0.14, quicker: 0.01, from: 2.6, length: 1.08, damping: 0.1, thrust: 0.04, ahead: 0.1 };

/**
 * The share of a flying swing's way (`Swinging`) from which its sole is held at its landing (`swingFoot`), its bearer taken
 * off or not. Held from 0.5, a landing touched early in the flight's descent and bounced: a tenth of the way later bounced
 * 0.08 fewer of its landings over 3 m/s, and went down within a second 0.06 less often over 3.5 m/s. Held sooner, the run
 * comes faster to its stop, and its stop goes down more unless it lengthens with less thrust (`RUN_BRAKE.thrust`).
 */
export const RUN_HOLD = 0.575;

/**
 * A run's stop: a flying stance asked a pace slower than its speed lengthens with less thrust (`RUN_SPRING.thrust`) by
 * `thrust`, and its held swing lands `land` m further ahead
 * (`swingFoot`), each a m/s it goes past the pace asked; within `within` m/s of that pace its step's landing is aimed
 * to slow at no less than `least` m/s² and by no more than `most` of its speed past it (`runGoes`); its stance's damping
 * ratio (`RUN_SPRING.damping`) is `damping` more
 * a m/s past it up to the first, all of it through a stop and none at a pace held; and its
 * stride flies on (`StepState.running`) only while the body goes `past` m/s past the walk's fastest pace, the walk's steps
 * stopping it from there. Numeric settings, paired on the dash over its draws: these two with a push aimed further ahead
 * (below), four stops in five came still where one in fifty did; each left out, its stops read worse. A handover at 1 m/s
 * past, more went down; at the stop's order, half. Its stances
 * sank the faster it stopped from: with no thrust less, its stops went down 0.14 more a trial; with 0.01 less a m/s, 0.03
 * fewer, and the run held from sooner in its swing (`RUN_HOLD`) came to them faster and no more went down. A landing 0.01 m
 * further braked its step 0.045 m/s² more and went down no more often; landing 0.02 m further a m/s, its stops came under
 * 0.15 m/s 0.16 s sooner, at 0.04 m 0.28 s sooner with 0.12 more trials down. Damped 0.1 more, 16 of 160 dash trials went
 * down where 29, its stops 0.07 fewer, the run before them unchanged: its third braking stance, still 2 to 2.5 m/s past,
 * had sunk under a knee past its strength and sat him down. 0.15 more, 21 down; 0.2 more everywhere, the run slowed (3 m/s
 * 4 s later); 0.02 to 0.06 a m/s past with no bound, 19 to 31. On the run since, faster to its stops (3.11 m/s at the order
 * where 3.02), 0.25 more: 4 of its 160 stops down where 11, standing 0.09 s sooner; 0.15, 0.2 and 0.3, 7; 0.4, 18; less
 * thrust, or more, 16 and 20. Its push had also aimed 0.02 s further ahead
 * (`RUN_SPRING.ahead`) a m/s past, 0.48 m ahead of the body from 3 m/s: it braked 0.34 m/s more in the stop's first second,
 * and 21 more of 160 dash trials went down (why that braking dropped him is not shown); aimed no further, 6 down where 27,
 * the stop 0.2 s longer; 0.02 s less a m/s, 7. Its step's slowing had been its push times its speed past the pace,
 * least as it went slowest: from 2 m/s its stances lengthened from 0.15 to 0.35 s and each still took off 0.45 m/s,
 * 3 m/s² falling to 1.3. At no less than 6 m/s² within 2 m/s, paired on the dash: slow 0.15 s sooner, standing 0.12 s
 * sooner, no more down within their error; 5 and 7 m/s², as soon; 8, or 6 within 2.5 m/s, or 4.5 at every step, more
 * down, braking harder in the first second; within 1.5 m/s, no sooner. Within 2.5 m/s, 19 of 160 dash trials down, 12
 * in the stop, sat back behind a foot landed 0.46 m ahead, the step aimed to stop him dead: by no more than 0.7 of his
 * speed past, its landing nearer, slow 0.13 s and standing 0.14 s sooner than within 2 m/s at no bound, 10 down for 7
 * (5 in the stop for 3); 0.6, 9 down and 0.05 s less sooner; within 3 m/s, 13; at every speed, 15; within 2 m/s at
 * 0.6, 6 down and 0.06 s later to slow.
 */
export const RUN_BRAKE = { thrust: 0.01, land: 0.02, past: 1.5, damping: 0.25, within: 2.5, least: 6, most: 0.7 };

/**
 * A stand a stride's step brought the body to, or a step from a stand so held, holds it where it comes to rest for
 * `seconds`, s, its goal there within the soles, and then eases that goal onto the feet's middle at `settle`, s, the time
 * it closes all but a third of the way in, until it is within `arrived` of it, m; any other stand holds the middle at once
 * (`planAcross`). Numeric settings, on the dash's stop over five draws a trial, read as his whole place was held: held a
 * second, the stop's measure of his standing is over before the hold ends (a second and a half read the same); eased over
 * half a second he is 2.4 cm off the middle 3.5 s after the order, over a quarter 1.5, handed over at once 0.9 but moving
 * at up to 0.31 m/s, three times the still mark. Within a millimetre of the middle the hold ends.
 */
export const STAND_HELD = { seconds: 1, settle: 0.5, arrived: 0.001 };

/**
 * The ankle dorsiflexion, rad, the balance's height leaves unused. With the feet flat and the pelvis
 * upright, a lower balance tips the shanks forward until the ankle's range (`humanoidSpec`) ends it;
 * asked lower, the balance sinks only as far as the ankles reach less this spare, where held to the
 * height asked it would press its ankles on their stops. A lower
 * balance needs the hip to hinge, which the balance does not do.
 */
export const BALANCE_ANKLE_SPARE = 0.01;

/**
 * Balance on both feet steps to catch a push (`recoveryStep`) once its capture point is `margin` m
 * outside the region its soles hold (`SUPPORT_INSET`), and `assisted` of what its assist holds
 * past that (`assistReach`), swinging the foot over `seconds` lifted `lift` m, and landing it
 * where the capture point will be (`reach` past it, none); a landing the leg cannot reach by then, over `fast`
 * s; no catch longer than `longest` of the leg, a lunge past a walk's longest step. The margin
 * keeps a place held at the edge of that region from setting steps off as the capture point
 * wanders over it.
 */
export const BALANCE_RECOVERY: RecoveryTuning = { margin: 0.01, seconds: 0.3, lift: 0.05, reach: 0, assisted: 1, fast: 0.2, longest: 1.2 };

/**
 * A walk's steps: each swings over `seconds`, or longer if its hip needs it within `effort` of its
 * strength, lifted `lift` m, the soles `width` m apart across the heading, none longer than `longest`
 * of the leg nor past the hip's range, the pace going toward the one asked at `accel` and no faster
 * than the legs can step.
 * A double support of `transfer` s precedes each steady step's lift, through which the trailing
 * foot rolls onto its toes and its knee flexes toward `preswing.knee`, the 35 degrees of a
 * person's knee at toe-off (Simoneau, "Kinesiology of Walking", in Neumann, "Kinesiology of the
 * Musculoskeletal System", 2nd ed., 2010, ch. 15): a leg that lifts still extending asks its hip
 * for more than its strength in a fast walk. The swing's path bows `clearance` clear of the bearing
 * sole, so a swinging foot does not meet the bearing foot at mid-swing and is not thrown up and short.
 */
export const BALANCE_STEP: StepTuning = Object.freeze({
  seconds: 0.3,
  lift: 0.05,
  width: 0.2,
  longest: 0.8,
  reserve: 0.9,
  effort: 0.5,
  clearance: 0.03,
  accel: 2,
  crouch: 0.1,
  horizon: 0.1,
  transfer: 0.08,
  preswing: Object.freeze({ knee: 0.61, seconds: 0.04 }),
});

/** A complete stride has finite geometry, positive timing, and bounded strength and reach reserves. */
export function validStepTuning(value: unknown): value is StepTuning {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const step = value as StepTuning;
  const keys = ["seconds", "lift", "width", "longest", "reserve", "effort", "clearance", "accel", "crouch", "horizon", "transfer"] as const;
  const optional = [
    "preswing", "fallsToStart", "launch", "holdsHeading", "standsAsLanded", "recoveryLever", "catch", "push", "rise", "flies",
    "heightAtPace", "retracts", "leans", "sinks",
  ] as const;
  if (Object.keys(step).some(key => ![...keys, ...optional].some(known => known === key))) return false;
  if (!keys.every(key => Number.isFinite(step[key]))) return false;
  return step.seconds > 0 && step.longest > 0 && step.accel > 0 && step.horizon > 0
    && step.lift >= 0 && step.width >= 0 && step.clearance >= 0 && step.crouch >= 0
    && step.reserve > 0 && step.reserve <= 1 && step.effort > 0 && step.effort <= 1
    && step.transfer >= 0 && (step.launch === undefined || step.launch !== null && typeof step.launch === "object"
      && step.launch.peak > 0 && step.launch.peak < 1)
    && (step.preswing !== null && typeof step.preswing === "object" && !Array.isArray(step.preswing)
      && Object.keys(step.preswing).every(key => key === "knee" || key === "seconds")
      && Number.isFinite(step.preswing.knee) && step.preswing.knee >= 0
      && Number.isFinite(step.preswing.seconds) && step.preswing.seconds > 0)
    && (step.fallsToStart === undefined || typeof step.fallsToStart === "boolean")
    && (step.holdsHeading === undefined || typeof step.holdsHeading === "boolean")
    && (step.standsAsLanded === undefined || typeof step.standsAsLanded === "boolean")
    && (step.recoveryLever === undefined || Number.isFinite(step.recoveryLever) && step.recoveryLever > 0)
    && (step.catch === undefined || validCatch(step.catch))
    && (step.push === undefined || Number.isFinite(step.push) && step.push >= 0)
    && (step.rise === undefined || Number.isFinite(step.rise) && step.rise >= 0)
    && (step.flies === undefined || step.flies === true)
    && (step.heightAtPace === undefined || Number.isFinite(step.heightAtPace))
    && (step.retracts === undefined || Number.isFinite(step.retracts) && step.retracts >= 0)
    && (step.leans === undefined || Number.isFinite(step.leans) && step.leans >= 0)
    && (step.sinks === undefined || Number.isFinite(step.sinks) && step.sinks > 0);
}

/** A recovery's own catch (`StepTuning.catch`): its keys known, its reach not negative, the rest positive, effort at most 1. */
function validCatch(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const own = value as NonNullable<StepTuning["catch"]>;
  if (Object.keys(own).some(key => key !== "longest" && key !== "effort" && key !== "reach")) return false;
  const positive = (x: number | undefined): boolean => x === undefined || Number.isFinite(x) && x > 0;
  return positive(own.longest) && positive(own.effort) && (own.effort ?? 0) <= 1
    && (own.reach === undefined || Number.isFinite(own.reach) && own.reach >= 0);
}

/**
 * The time constant, s, critically damped, at which the centre of mass's errors from its plan are
 * taken up, and a bearing foot's motion damped out.
 */
const BALANCE_TRACK = 0.2;

/**
 * The fraction of a bearing sole's half-length and half-width its centre of pressure is kept from the
 * sole's edges by (`shareGroundWrench`). A centre of pressure on the edge leaves the sole nothing to
 * turn on but the edge, and the feet slide.
 */
export const SOLE_MARGIN = 0.1;

/**
 * The damping of the leg's least-squares Jacobian solve (`fixedSolve`): a numeric setting, not
 * anatomy. A straight knee is a singular leg -- no motion of its freedoms lengthens it -- and
 * without damping a root asked to rise over a straight knee asks the leg for unbounded accelerations.
 */
export const LEG_DAMPING = 0.02;

/**
 * The fraction a sole's edges are drawn in by to give the region a capture point is kept in: for
 * the balance, each edge toward the ankle, what the ankle holds that way bounding the region
 * further (`holdOf`, `FootState.hold`); for a reader of bare soles (`withinSupport`'s default: the
 * rising, a kick's bearing foot, the recovery's readiness), the outline of their corners (their
 * convex hull, across the ground) toward its middle. A centre of pressure at the sole's edge only
 * holds the capture point there, the sole about to roll; drawn in, the ankle has the rest to
 * bring it back.
 */
export const SUPPORT_INSET = 0.5;

/** The balance's settings as it reads them: each one `BalanceTuning`'s, or the constant it stands in for. */
export interface ResolvedBalance {
  readonly seconds: NonNullable<BalanceTuning["seconds"]>;
  readonly recovery: RecoveryTuning;
  readonly step: StepTuning;
  readonly track: number;
  readonly least: number;
  readonly follow: number;
  readonly ahead: boolean;
  readonly starts: boolean;
  readonly quickens: boolean;
  readonly halts: boolean;
  readonly swerves: boolean;
  readonly sooner: boolean;
  readonly quicker: boolean;
  readonly thrown: number;
  readonly landings: number;
  readonly launch: Launch | null;
  readonly stepwise: boolean;
  readonly wheels: boolean;
  readonly roundly: boolean;
}

export function resolveBalance(tuning: BalanceTuning): ResolvedBalance {
  return {
    seconds: tuning.seconds ?? BALANCE_SECONDS,
    recovery: caughtAtLeast(tuning.recovery ?? BALANCE_RECOVERY, tuning.least ?? 0),
    step: tuning.step ?? BALANCE_STEP,
    track: tuning.track ?? BALANCE_TRACK,
    least: tuning.least ?? 0,
    follow: tuning.follow ?? Infinity,
    ahead: tuning.ahead ?? false,
    starts: tuning.starts ?? false,
    quickens: tuning.quickens ?? false,
    halts: tuning.halts ?? false,
    swerves: tuning.swerves ?? false,
    sooner: tuning.sooner ?? false,
    quicker: tuning.quicker ?? false,
    thrown: tuning.thrown ?? Infinity,
    landings: tuning.landings ?? 0,
    launch: tuning.launch ?? null,
    stepwise: tuning.stepwise ?? false,
    wheels: tuning.wheels ?? false,
    roundly: tuning.roundly ?? false,
  };
}

/** `recovery` with its swings no quicker than `least`, s (`BalanceTuning.least`); `recovery` itself where none is quicker. */
function caughtAtLeast(recovery: RecoveryTuning, least: number): RecoveryTuning {
  const fast = recovery.fast;
  if (recovery.seconds >= least && (fast === undefined || fast >= least)) return recovery;
  const seconds = Math.max(recovery.seconds, least);
  return Object.freeze({ ...recovery, seconds, ...(fast === undefined ? {} : { fast: Math.max(fast, least) }) });
}

/** Each stride held to a least swing time and a most following, and launched or not, by stride and all three: made once each. */
const HELD = new WeakMap<StepTuning, Map<string, StepTuning>>();

/**
 * `step` with its swing no quicker than `least`, s (`BalanceTuning.least`), and its pace following
 * the walk asked no faster than `follow`, m/s² (`BalanceTuning.follow`); `step` itself where it is
 * within both; launched by `launch` (`BalanceTuning.launch`, `StepTuning.launch`); and falling to start where it `starts`
 * (`BalanceTuning.starts`), or of itself.
 */
export function strideWithin(
  step: StepTuning, least: number, follow: number, launch: ResolvedBalance["launch"] = null, starts = false,
): StepTuning {
  if (step.seconds >= least && step.accel <= follow && launch === null && !starts) return step;
  let by = HELD.get(step);
  if (!by) HELD.set(step, by = new Map());
  const key = `${least} ${follow} ${launch?.peak} ${starts}`;
  let held = by.get(key);
  if (!held) {
    const launched = launch === null ? {} : { launch: { peak: launch.peak } };
    held = Object.freeze({ ...step, seconds: Math.max(step.seconds, least), accel: Math.min(step.accel, follow), ...launched,
      ...(starts ? { fallsToStart: true } : {}) });
    by.set(key, held);
  }
  return held;
}
