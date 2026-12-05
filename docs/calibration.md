# Calibration protocol: tape vs camera

The camera measurements use starting estimates (`CALIBRATION_TODO` in `packages/measure/src/constants.ts`). Until this session is run, stored sets are marked `calibrated: false`, and the review screen shows wider ± ranges. This protocol turns those estimates into measured values.

## Goal

For each body dimension (chest, waist, hip, shoulder, arm, inseam), estimate the camera's **bias** (mean of camera minus tape) and **spread** (standard deviation). Then:

1. Correct the bias through the constants.
2. Set the default uncertainty from the spread.
3. Decide whether a dimension is good enough to drive matching on its own.

## Volunteers and ethics

- 5–10 adult volunteers (18+), with a mix of heights, builds and genders. Do not include minors.
- Written consent: explain that photos are taken only on the volunteer's own phone (or a session phone), stay on that device, and are deleted after the session. Only tape and camera numbers are recorded, without names.
- Assign each volunteer an ID (V01, V02, …). The results sheet holds only the ID, numbers and clothing notes.

## Equipment

- A flexible tailor's tape (cm), a wall with a plain background, and good, even light.
- A phone on a stand at waist height, 2–3 m away (the wizard's distance hints apply).
- The app running locally (`npm run dev`), with the volunteer signed in as a test seeker.

## Procedure (per volunteer, about 10 minutes)

1. **Clothing:** a fitted T-shirt and leggings or slim trousers. Note anything loose. Then repeat once in everyday loose clothing, to measure the clothing effect.
2. **Tape measurements** (the same person measures everyone, each value twice, then averaged):
   - **Height:** barefoot, against the wall.
   - **Chest:** fullest part, under the arms, tape level.
   - **Waist:** natural waist, the narrowest point above the navel.
   - **Hip:** fullest part of the seat.
   - **Shoulder:** across the back, from one shoulder point to the other.
   - **Arm:** from the shoulder point to the wrist bone, arm relaxed.
   - **Inseam:** from the crotch to the floor, barefoot.
3. **Camera:** run _Measure myself_ three times in a row (front and side each time), entering the taped height. Record the review values each time, and do not save them.
4. Record everything in the sheet:

   | ID  | clothing | dim | tape | cam1 | cam2 | cam3 | notes |
   | --- | -------- | --- | ---- | ---- | ---- | ---- | ----- |

## Analysis

For each dimension, across all volunteers and runs, compute:

- **bias** = mean(cam − tape)
- **spread** = standard deviation of (cam − tape)
- **repeatability** = mean of the within-person standard deviation across the 3 runs
- **loose-clothing effect** = mean(cam_loose − cam_fitted)

A spreadsheet is enough. Ten volunteers × 3 runs gives 30 differences per dimension.

## Updating the constants (`packages/measure/src/constants.ts`)

| Finding                                                                           | Change                                                                                              |
| --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Circumferences are consistently too large (positive bias on chest, waist and hip) | Lower `CLOTHING_CORRECTION`, e.g. 0.97 → 0.95, and re-check the bias                                |
| Bias on only one circumference                                                    | Move its row: `ROWS.chest`, the `ROWS.waistBand` range, or `ROWS.hipBand`. Then re-run.             |
| Spread per dimension                                                              | Set `DEFAULT_UNCERTAINTY.circumference` and `.length` to roughly 1.5 × spread, rounded up to 0.5 cm |
| Many "arms merged" failures                                                       | Tune `MAX_WIDTH_TO_SHOULDER_SPAN` and the `POSE.armsOutMinRatio` hint                               |
| Pose check too strict or too lenient                                              | Adjust the `POSE` thresholds (visibility, centring, span ratios, feet apart)                        |

After the changes:

1. Run `npm test` (the measurement package has robustness and fixture tests). Update fixtures only where the change is intended.
2. Replace each `CALIBRATION_TODO` comment with the session date and the measured bias and spread.
3. Once errors are within the fit engine's tolerances, set the saved payload's `calibrated: true`. Today the server forces `false` in `apps/web/src/app/actions/measurements.ts`.
4. Record the before and after numbers in `.claude/PRPs/plans/PROGRESS.md`, and use them in the demo and on Devpost.

## Acceptance targets (suggested)

- Chest, waist and hip: |bias| ≤ 1.5 cm, spread ≤ 3 cm.
- Shoulder, arm and inseam: |bias| ≤ 1 cm, spread ≤ 2 cm.
- Repeatability ≤ 1.5 cm for every dimension.

If a dimension misses its target, keep the wider uncertainty for it. The fit engine already widens its tolerance when uncertainty is larger.
