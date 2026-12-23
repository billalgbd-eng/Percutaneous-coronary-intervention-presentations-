# How the on-device reader was tested

Data: CardioSyntax v2 holdouts (CC BY 4.0, huggingface.co/datasets/MesserMMP/coronary-angiography-syntax), six expert scores a study.
Tuning used 32 random Philips studies (287 runs). The test used all 20 Siemens studies (187 runs), and 19 expert calculator records for lesions.
The decision threshold was chosen on Philips and applied to Siemens. Images are not stored in this repository.

| Siemens, held out | Result |
|---|---|
| Lesions found in the right segment | 29 of 71 (41%); 41 of 71 with the "less likely" list |
| Left main lesions | 0 of 5 |
| Occlusions flagged in the right segment | 1 of 6 |
| Suggestions in the right segment | 26 of 43 (60%); 38 of 43 in a diseased vessel |
| Automatic score against the expert mean | r = -0.05, mean absolute error 9.7, bias -6.5 (always guessing the mean gives 7.2) |
| Side of >22 | 12 of 20 |
| Exact view from the picture | 34%; LAO/RAO/neither 50%, cranial/caudal/neither 60% |

Philips tuning set, same threshold: r = 0.39 (n = 32). Side of the heart, both sets: 97.5% of recognised frames. Dominance, both sets: 40 of 41.
These are small samples. The browser and Python versions pick frames with the same method but are separate code.

To repeat: in an empty folder put the scripts from `validation/`, the two JSON files from `test_data/`, and the shrunk networks as `m/anat.q.onnx`
and `m/sten.q.onnx` (unzip `build/heart-team-ai/*.bin`); run get.py > urls.txt, dl.py, proc.py 0..3, view.py 100, ev.js. For les.js, put the calculator PDFs and `pdftotext -layout` output in `pdf/`.
