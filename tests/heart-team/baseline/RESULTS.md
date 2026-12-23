# Stage 1 baseline: the published CardioSyntax network

Run 23 December 2026 on all 97 Philips and 20 Siemens test studies (988 runs), against the mean of six experts.
Weights: `MesserMMP/coronary-syntax-prediction` (CC BY 4.0). Five networks per artery, authors' preprocessing and scaling factors.

| | Correlation (95% interval) | Balanced accuracy at 22 | Mean error | Bias | Scores of 22 or more caught |
|---|---|---|---|---|---|
| Philips, full video | 0.82 (0.74 to 0.88) | 83% | 6.4 | +2.7 | 39 of 44 |
| Philips, one still per run | 0.26 (0.06 to 0.42) | 57% | 12.2 | -7.0 | 6 of 44 |
| Siemens, full video | 0.47 (-0.06 to 0.74) | 64% | 7.8 | -5.7 | 2 of 7 |
| Siemens, one still per run | 0.19 (-0.41 to 0.64) | 50% | 9.9 | -8.4 | 0 of 7 |

Always guessing the average score gives a mean error of 11.5 (Philips) and 7.2 (Siemens).

- **Reproduced.** Authors report r 0.8155 and balanced accuracy 0.8205 on Philips, 0.4699 and 0.6429 on Siemens. The Philips accuracy differs by one study, which we score at 21.98.
- **False alarms.** On Philips video, 12 of 53 studies below 22 were called 22 or more.
- **Few views are enough, if they are video.** Three left and one right Philips runs picked at random (20 draws): r 0.82, mean error 5.8. Three left and two right: r 0.81, mean error 5.8.
- **Stills fail with this network.** Refitting the scale does not rescue them: Philips error 11.2 against 11.6 for guessing the mean.

## Limits
- The still test held one frame (the app's own choice) for 32 frames. The network was trained on moving video only, so this shows that *it* cannot read stills, not that stills lack the information.
- The authors do not say which data set the scaling factors. If it was these test studies, the scaled accuracy and error are flattering; correlation is barely affected. Unscaled Philips video: r 0.82, balanced accuracy 68%, mean error 6.2.
- Siemens has 20 studies and 7 at 22 or more, so its figures are very uncertain.
- The network gives left and right scores only. It cannot locate a lesion or flag left main disease.
- Videos filmed from a monitor with a phone were not tested.
- Calculated in bfloat16. Spot checks against full precision (`chk.py`, single runs, single networks) agreed within 0.04 points.

To repeat: download the weights to `w/`, test videos and JSON files as in `../VALIDATION.md` (named `sie.json`, `phi.json`), put `fr.py` alongside and these scripts in `base/`,
then run `feat.py i 4 sie,phi video` and `... still` for i = 0 to 3, then `score.py x`.
