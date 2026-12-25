# What people do: strikes, bodies and joint strengths

The measurements of people the code is set from: how hard an untrained adult strikes (sections 1 to 3b,
the bars `BAR` in `src/evaluation/strike/read.ts`), the human models' size (section 8,
`src/core/bodies/human/model.ts`) and why the joints' strengths are scaled as they are (section 9,
`src/core/bodies/human/muscle.ts`). Values are mean ± SD, SI units. **Derived** marks a number computed
here. A bar is the untrained adult man's mean less one SD.

## 1. Punches (straight jab/cross, hook)

29 untrained men, 87 kg, straight punches at a pad on a wall force plate (Adamec et al. 2021, Int J Legal Med
135:853, Table 3, https://epub.ub.uni-muenchen.de/76042/1/76042.pdf):

| | Dominant hand | Other hand |
|---|---|---|
| Fist speed over its last 10 cm | 8.0 ± 1.2 m/s | 6.2 ± 0.9 m/s |
| Effective mass, impulse over speed | 2.93 ± 0.81 kg | 3.27 ± 0.93 kg |
| Peak force | 1665 ± 401 N | 1506 N |
| Impulse | 22.8 ± 5.7 N s | 20.2 N s |

- **For scale**: seven Olympic boxers' straight punches ran 9.14 ± 2.06 m/s with 2.9 ± 2.0 kg (Walilko, Viano & Bir
  2005, Br J Sports Med 39:710). Skill shows in mass and force more than in speed.
- **Effective mass depends on its definition**, and peak force on the target's stiffness and padding: speed
  and impulse are the figures to compare with.

## 2. One-handed stick/club/baton, and bats as a two-handed ceiling

| Quantity | Value | Source |
|---|---|---|
| Energy into the target, a crutch, 10 volunteers | 75.5 ± 10.7 J | Frantz, Sprenger & Jackowski 2026, Forensic Sci Int, https://pubmed.ncbi.nlm.nih.gov/41478000/ |
| Tip speed, a 1.0 kg, 0.65 m steel rod swung overhead in one hand, 50 volunteers | men 23.9 m/s, women 17.2 m/s | Muggenthaler et al. 2018, Int J Legal Med, https://pubmed.ncbi.nlm.nih.gov/29546494/ |

The rod's own energy at the men's speed is about 95 J (**derived**: a uniform rod about its end, m v² / 6).

## 3a. One-handed thrust: a person's stab

Horsfall, Prosser, Watson & Champion 1999, Forensic Sci Int 102:79-89, Table 1
(https://doi.org/10.1016/S0379-0738(99)00055-9): volunteers stabbed a 12-layer Aeroflex target with an
instrumented knife. The table gives the mean, the 95th percentile and the maximum, no SD.

| Group | Stabs | Energy: mean, 95 %, max (J) | Velocity at impact: mean, 95 %, max (m/s) |
|---|---:|---|---|
| Men, underarm | 142 | 28.1, 54.9, 63.4 | 6.0, 8.3, 10.1 |
| Women, underarm | 15 | 10.8, 22.4, 30.9 | 4.6, 6.0, 7.4 |
| All overarm | 46 | 46.1, 77.3, 114.9 | 8.5, 11.0, 11.6 |

- **Less one SD** (**derived**, the SD as (P95 - mean) / 1.645): men underarm, 6.0 - 1.40 = **4.6 m/s**.
- **The bar is the point's speed, not its energy**: the paper's energy holds the work the muscles go on
  doing as the knife goes in, and the rules' energy is the impact's alone ([wounds](wounds.md#mechanisms)).

## 3b. Stomp

Twelve people stamped on a dummy lying in a simulated ruck, the foot coming in at 4.3 m/s, 2.1 to 6.3 (Oudshoorn,
Driscoll, Dunn & James 2018, J Sports Sci 36(8):914-919, https://doi.org/10.1080/02640414.2017.1346273, the
abstract). **Less one SD** (**derived**): a normal sample of 12 spans about 3.26 SD, so the SD is 1.29 and the
bar 4.3 - 1.29 = **3.0 m/s**.

## 8. The human models

**Stature** is the top of the skin, hair left out: the maximum y of `base__skin` in the lossless GLBs
(`losslessModelPath`), bind pose, soles on 0. x1 is a typical adult man (`typical-adult` in `SOURCES`),
1.77 m and 79 kg, and the Rogue takes the Warrior's factor.

| Model | Skin top at the authored size | At x1 (x 1.77 / 1.880) |
|---|---|---|
| Warrior (`man`) | 1.8805 m | 1.770 m |
| Rogue (`woman`) | 1.7305 m | 1.629 m |

**Volume** (`VOLUME`): the model's skin and clothes closed by voxel flood fill in the bind pose, extrapolated to
a zero voxel from grids of 4.5 to 8 mm. What is enclosed and what is not outside bracket it (litres, at
the authored size):

| Model | Enclosed | Not outside | Taken |
|---|---|---|---|
| Warrior | 107.6 | 111.4 | 109.5 |
| Rogue | 78.0 | 81.6 | 79.8 |

The Rogue's mass is the Warrior's 79 kg times the volumes' ratio, 0.729: 57.6 kg.

## 9. Joint strengths for the core human

A model's torque is young men's measured torque times the model's regional muscle over those men's
(`muscle.ts`; each source is named in `tables/`). The women's measured torques are never an input: they
check the rule.

### 9.1 Three rules weighed

The Rogue's predicted torque over the women's measured torque at her mass:

| Rule for the regional muscle | Shoulder | Elbow and wrist | Hip and knee | Ankle | Trunk | Neck |
|---|---|---|---|---|---|---|
| A. Janssen 2000's upper and lower body | 1.19-1.46 | 0.80-1.25 | 0.82-1.28 | 1.04-1.26 | 0.76-0.87 | 1.28-1.60 |
| **B. Abe 2003 alone, in use** | 1.02-1.24 | 0.63-0.98 | 0.69-1.09 | 1.06-1.28 | 0.65-0.75 | 1.09-1.37 |
| C. Janssen's total shared out by Abe's regions | 1.19-1.45 | 0.73-1.15 | 0.81-1.27 | 1.23-1.50 | 0.76-0.87 | 1.27-1.59 |

- **Why B**: both sexes' muscle was measured on the same people in the same scanner, so their ratio carries no
  difference of method. Its middle ratio is 0.97; scaling by body mass alone gives 1.39.
- **The furthest off**: the trunk, 0.65 to 0.75, which no rule explains; ulnar deviation 0.63; hip flexion and
  extension 0.69; at the other end neck rotation 1.37.

### 9.2 Hip abduction and adduction

DS2009 (`tables/joint-torques.ts`) reads high against the only other isometric source, Gonçalves et al. 2021:
men 185 and 217 N m, women 114 and 124, against 95 to 117 and 90 to 124 with the sexes pooled. It is
kept because it alone splits the sexes, and has the hip from the same laboratory as the knee and ankle.

### 9.3 Limits

- **The spine joints sit on the CERV-MIDH line**, at de Leva's trunk boundaries, not on the spine.
- **The reference pose is not the anatomical position**: the Warrior's elbows are bent 46 degrees, his arms
  abducted 41 and turned out about 5. Each joint's limits are its source's ranges less that bind
  (`src/core/bodies/human/joints.ts`).
- **Neck and spine are taken as neutral** in the reference pose (`reference-pose-assumptions`).
