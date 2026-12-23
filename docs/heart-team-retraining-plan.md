# Retraining plan: Heart Team angiogram reader

Written 23 December 2026. Goal: the app finds the lesions and drafts a SYNTAX score as well as a typical expert, and never quietly misses left main disease.

## Why the present reader fails
- It learned from single labelled stills. On 20 held-out Siemens studies it found 29 of 71 lesions and 0 of 5 left main lesions, and its score did not track the experts (r -0.05, mean error 9.7).
- It does not read occlusions, bifurcations, calcium, length, thrombus or tortuosity, which carry many of the points.

## What counts as accurate
Human figures: each of the six experts against the mean of the other five, calculated from the public holdouts.

| Measure | Experts (Philips / Siemens) | Reader now (Siemens) | Pass mark |
|---|---|---|---|
| Mean score error | 4.7 / 5.7 points | 9.7 | 6 or less |
| Correlation | 0.90 / 0.87 | -0.05 | 0.85 or more |
| Same side of 22 | 85% / 82% | 60% | 80% or more |
| Left main lesions found | not measured | 0 of 5 | 95% or more, lower confidence limit above 85% |
| Lesions found, right segment | not measured | 41% | 80% or more |
| False lesions per study | not measured | about 0.9 | 1 or fewer |

The left main mark needs at least 60 left main cases in the final test: 57 of 60 gives a lower 95% limit of 86%.
The pass marks are proposals for the clinical lead to agree **before** any test is run.

## Data available
| Source | Size | Labels | Gap |
|---|---|---|---|
| CardioSyntax main cohort (CC BY 4.0) | 11,209 studies, 86,767 runs, 987 GB, Philips | Score for the study, left side and right side | No lesion positions or segments. 6,808 studies score 0; only 443 score above 22 |
| CardioSyntax holdouts (CC BY 4.0) | 97 Philips, 20 Siemens | Six expert scores; 19 Siemens calculator records | Small. Now partly used for tuning (32 Philips) and inspected (Siemens), so neither is a clean final test |
| ARCADE stills | 3,000 images | Vessel segments, stenosis outlines | Single frames. Confirm the licence before use; one relabelled version is non-commercial |
| Your hospital | To be agreed | None yet | Needed for the scanner you use and for the only test that counts |

The published CardioSyntax network reports r 0.82 on Philips but 0.47 on Siemens. Scanner make matters.

## Stages
**0. Decide (no training).** Confirm the cath-lab make and model. Name a clinical lead and a second reader. Ask the hospital about information governance, research or service-evaluation status, and medical device rules.

**1. Baseline.** Run the published CardioSyntax network on both holdouts and on stills made from them. This shows what full video adds.
*Go on if* it reproduces the published figures. *Outcome:* a study-level score that can cross-check the lesion score, if it holds on your scanner.

**Stage 1 result (23 December 2026): passed on Philips video, failed on Siemens and on stills.** Figures reproduced (r 0.82 and 0.47). Four or five random Philips *videos* did as well as the whole study; single stills did not work (r 0.26).
So the app should ask for short videos or DICOM runs. Stage 3 must train on stills if stills are still wanted. Details: `tests/heart-team/baseline/RESULTS.md`.

**2. Label lesions: the bottleneck.** Choose 300 public studies, weighted to high scores, occlusions and suspected left main disease, plus normals. Mark segment, box, grade, occlusion and adverse features, using this app with an added labelling mode. Double-read 60 to measure agreement.
At an assumed 10 minutes a study, this is about 60 hours of cardiologist time in all.
*Go on if* two readers agree on 80% of lesions. Otherwise tighten the definitions first.

**3. Train.** One network reads several frames from every view together, with four outputs: segment, lesion, occlusion, and left and right score.
- Pre-train on all 11,209 studies using the left and right scores, then fine-tune on the lesion labels and ARCADE.
- Oversample left main, occlusion and scores above 22. Vary contrast, sharpness, crop and monitor-photo effects to copy other scanners and iPhone pictures.
- Split by study, and use patient identifiers where they exist.
- Rules in the app still calculate the score. The network never outputs the final number.
*Needs* a graphics processor (24 GB or more) and about 1 TB of storage for everything. A 2,000-study start needs about 180 GB.
*Go on if* it beats the pass marks on a development set.

**4. Shrink and fit.** Convert for the browser and recheck that accuracy is unchanged. If it is too slow on the iPhone, run it on the hospital PC only.

**5. Local test, once.** At least 150 consecutive past cases from your lab plus enough selected cases to reach 60 with left main disease, reported separately. Two cardiologists score them blind, before seeing the app. Freeze the software first. Test DICOM and iPhone pictures separately.
*Pass:* every mark above. *Fail:* the tool stays a drafting aid with the present warnings.

**6. Silent running, then use.** Run beside normal MDTs without showing the result, then compare. Recheck after any scanner or software change.

## Learning from your confirmations
Every corrected lesion can become a training label, but only with approval to keep the de-identified frames; today's learning log keeps no images. Retrain in batches, retest on the frozen set, and never let the app change itself in clinical use. Confirmations made after seeing a suggestion are biased, so keep some cases blind.

## Main risks
- Left main cases are scarce: only 5 among the 19 lesion records. If 60 cannot be found locally, a second hospital is needed.
- Bifurcation, calcium and thrombus may stay unreliable. If so, the cardiologist keeps entering them.
- Stills lose information that video holds. Accuracy on four or five stills may never match full DICOM runs; stage 1 measures this early.
