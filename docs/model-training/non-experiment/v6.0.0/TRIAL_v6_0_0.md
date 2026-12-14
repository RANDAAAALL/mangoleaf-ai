# MangoLeaf AI V6.0.0 training and evaluation

**Adopted in the repository on December 14, 2026.** The calibrated eight-class Keras model correctly classified **395 of 408 mango test photos (96.81%)** before rejection. Under the 85% rule it accepted 377 correct and 7 incorrect diagnoses. It rejected 994 of 995 previously evaluated unsupported images. The app uses the TensorFlow.js export. Both [APK 0.1.13](../../../versions/history/ANDROID_APK_HISTORY.md#v600-receipt-comparison) and [APK 0.1.14](../../../versions/history/ANDROID_APK_HISTORY.md#v0136-release) contain the adopted V6.0.0 model files, as do their signed OTA archives. APK 0.1.12 used V5.1.0.

## Repository adoption

The maintainer selected the completed V6.0.0 run. The [adoption receipt](artifacts/review/adoption.json) records the source and destination folders, hashes of the 107 evidence files and six notebook files, model file hashes, and the V5.1.0 rollback commit. The trial report was revised after moving. Original notebooks, references, run receipts and figures retain their exact bytes. Earlier `experiment/` paths in those receipts identify their original locations. Google Drive run names also stay unchanged.

| Identity                    | Before adoption                                                    | Adopted checkout                                                   |
| --------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------ |
| Report and About            | `v6.0.0-experiment`                                                | `v6.0.0`                                                           |
| TensorFlow.js runtime label | `model-v6.0.0-experiment`                                          | `model-v6.0.0`                                                     |
| Browser worker cache        | `mangoleaf-model-cache-v6-0-0-experiment`                          | `mangoleaf-model-cache-v6-0-0`                                     |
| Runtime config SHA-256      | `280b09c1fbddaf3831654c9a6bf507dab9988597eea1e959de5d6c0a210d891b` | `7b46c99ff9c73b2fa3ca5aca42605d92641cfd75952ef08d631ae9d8d5b30aa2` |

The [experimental runtime configuration](artifacts/review/experiment_runtime_config.json) and [original Colab configuration](artifacts/training/tfjs/model_config.json) are preserved separately. The graph and all three weight shards match the training receipt. Input processing, class order, folded temperature and rejection rules are unchanged. No retraining or threshold fitting took place. The small WebGL comparison below does not establish full numerical parity.

Historical reports stay readable with their original labels. The app checks the saved version before reusing a result. A resubmitted experimental photo requires fresh inference under `v6.0.0`. See [APK build selection](../../../versions/ANDROID_APK_VERSIONING.md#working-model-debug-build) for the committed model and local Debug overrides.

### Rollback to V5.1.0

1. Prepare a new reviewed build. Restore all five `public/model/` files and the matching model constants together from `76759e4be44b187c06e16bbd3b230b757a97126f`. Check their hashes against the adoption receipt. Keep V6 evidence and saved reports.
2. Verify the seven-output policy at 70%. Restore the V5.1.0 worker cache identity, remove it from the retired list and retire both V6 cache names. Regenerate the worker through the build.
3. Rebuild and verify a schema-2-compatible host, matching bundle and model. Check About, offline inference, exact-version duplicate handling and retained History. Keep SQLite, photos, backup and credentials in place. Follow the [Android rollback rules](../../../versions/ANDROID_APK_VERSIONING.md#current-native-identity).

## Completed run

- [Executed training notebook](../../../../notebooks/non-experiment/v6.0.0/MangoLeaf_AI_Training_v6_0_0_Post_Training.ipynb) and [training receipt](artifacts/training/complete.json) identify `trial-001`, attempt `f6e44c5e37eb4637817c419b98b5738e`.
- [Executed evaluation notebook](../../../../notebooks/non-experiment/v6.0.0/MangoLeaf_AI_Evaluate_v6_0_0_Results.ipynb) and [evaluation receipt](artifacts/evaluation/complete.json) identify `20261213T153945Z-ef80abb0fa`. The receipt links the run to the training receipt and calibrated model.
- [Original training figures](figures/training/), [original evaluation figures](figures/evaluation/) and [manuscript figures](figures/manuscript/) preserve the 5, 10 and 10 PNGs respectively. The last cell of the executed evaluation notebook used the saved reports to draw the manuscript figures after Step 11. The separate copy manifest records their hashes.

### Data and training

#### Final dataset by class

The completed V6.0.0 dataset contained **5,614 photographs** across eight classes. The seven mango classes retained all 2,720 photos, labels and split assignments from [v5.1.0](../../non-experiment/v5.1.0/TRIAL_v5_1_0.md#dataset-membership-and-split). Only the Unknown class received a new split, with approximately 70% for training, 15% for validation and 15% for testing. The table counts each original photograph once, before training augmentation.

| Class                 |  Training | Validation |    Test |     Total |
| --------------------- | --------: | ---------: | ------: | --------: |
| Anthracnose           |       346 |         74 |      74 |       494 |
| Bacterial Black Spot  |       210 |         45 |      45 |       300 |
| Bacterial Canker      |       350 |         75 |      75 |       500 |
| Healthy Fruit         |       115 |         24 |      24 |       163 |
| Healthy Leaf          |       361 |         78 |      78 |       517 |
| Mango Scab            |       167 |         36 |      36 |       239 |
| Sooty Mold            |       355 |         76 |      76 |       507 |
| **Mango subtotal**    | **1,904** |    **408** | **408** | **2,720** |
| Unknown               |     2,026 |        434 |     434 |     2,894 |
| **Eight-class total** | **3,930** |    **842** | **842** | **5,614** |

The [input manifest](artifacts/training/input_manifest.json) records **408 mango photos and 434 Unknown photos** in the 842-photo test set. The validation set has the same class counts but contains different photographs. The **995 unsupported benchmark photos** form a separate evaluation collection. They are excluded from the 5,614-photo dataset.

#### How the Unknown class was assembled

V6.0.0 reused the 2,511 images previously used for Outlier Exposure (2,011 original images and 500 from the earlier unsupported collection). Of 386 additional candidates, [candidate 145](artifacts/training/oversized_exclusion.json) exceeded Pillow's pixel safety limit and [candidates 180 and 324](artifacts/training/review/decisions.json) were exact duplicates. The remaining 383 brought the Unknown class to **2,894 photos**. V6.0.0 trained Unknown as an eighth class using supervised classification with no auxiliary exposure loss. The [source breakdown](#drive-inputs) shows how each folder contributed to the split.

#### Data checks and training

The inventory matched all 6,226 reference identities and added 383 newly approved photos. Across the resulting 6,609 manifest records, file hashes and decoded RGB hashes were unique. The review found 41 retained image pairs within five perceptual hash bits. Every pair and every recorded group stayed within its partition. These checks use saved identifiers. They cannot rule out unrecorded repeated subjects or verify the original labels.

The [class weights](artifacts/training/class_weights.json) match the 3,930 training records, including a weight of 0.24247 for Unknown. The [history](artifacts/training/history.json) records five head epochs and ten fine-tuning epochs. Epoch 14, the ninth fine-tuning epoch, had the lowest validation loss of 0.0463184. It classified 824 of 842 validation images correctly (97.86%). [Temperature scaling](artifacts/training/temperature.json) fitted on these 842 validation images yielded `T = 0.9057985821`. Recalculation from the stored validation logits confirmed the decrease in negative log-likelihood from 0.0463184 to 0.0460338. Calibration preserves class order and is already folded into the export.

### Test results before rejection

| Collection                                                  | Correct | Accuracy | Macro F1 | Weighted F1 |
| ----------------------------------------------------------- | ------: | -------: | -------: | ----------: |
| [Eight-class test](artifacts/evaluation/raw_metrics.csv)    | 829/842 |   98.46% |   0.9639 |      0.9846 |
| [Mango photos only](artifacts/evaluation/mango_metrics.csv) | 395/408 |   96.81% |   0.9591 |      0.9706 |

Both rows use the same 408 mango images. The first row also includes all 434 held-out Unknown images, which the model classified correctly. Seven Bacterial Black Spot photos were classified as Mango Scab, and four Mango Scab photos were classified as Bacterial Black Spot. One Anthracnose photo and one Sooty Mold photo were classified as Unknown. The [confusion matrix](figures/manuscript/mango_raw_confusion_matrix.png) accounts for all 13 errors.

### Results under the 85% rule

| Outcome                                                 | Mango test (408) | Held-out Unknown (434) | Unsupported benchmark (995) |
| ------------------------------------------------------- | ---------------: | ---------------------: | --------------------------: |
| Correctly accepted as mango                             |              377 |                      0 |                           0 |
| Incorrectly accepted as mango                           |                7 |                      0 |                           1 |
| Rejected because Unknown ranked first                   |                2 |                    434 |                         991 |
| Rejected because the leading mango score fell below 85% |               22 |                      0 |                           3 |

The [decision summary](artifacts/evaluation/decisions.json) shows **94.12% coverage** (384/408). Correct acceptances account for **92.40% of all mango tests** (377/408). **Accuracy among accepted mango predictions was 98.18%** (377/384). Of the 22 low-confidence rejections, 18 had the correct mango class in first place and four had an incorrect class. All seven accepted errors involved Bacterial Black Spot and Mango Scab. With rejections included in the denominators, [recall](artifacts/evaluation/confidence_85_metrics.csv) for these classes was 31/45 (68.89%) and 24/36 (66.67%), respectively.

The benchmark rejection rate was **99.90%** (994/995). The sole false acceptance was Bacterial Canker at 94.61% confidence. The internal Unknown result of 434/434 and this separate result measure different image collections. Neither establishes rejection performance on every type of unsupported photo.

### Comparison on the same photos

| Model and rule     | Correct mango answers | Wrong mango answers | Rejected mango photos | Unsupported images accepted |
| ------------------ | --------------------: | ------------------: | --------------------: | --------------------------: |
| v5.1.0, 70%        |                   390 |                  10 |                     8 |                         193 |
| v5.1.0, 85% replay |                   381 |                   7 |                    20 |                          77 |
| v6.0.0, 85%        |                   377 |                   7 |                    24 |                           1 |

Compared with v5.1.0 at 70%, v6.0.0 accepted 192 fewer unsupported images and gave 13 fewer correct mango answers. At a matched 85%, v6.0.0 accepted 76 fewer unsupported images and gave four fewer correct mango answers. The [matched comparison](artifacts/evaluation/comparison.json) uses previously scored collections. The model, data and training objective changed together. Independent blind testing is still needed to measure performance on new field photos.

## Experimental app verification

The [Debug integration record](artifacts/review/debug_integration_20261214.json) is separate from the original Colab receipts. The experimental build used the exact TensorFlow.js graph and all three exported weight shards. Its runtime configuration added the experimental identity, decision rule and provenance. The [app policy](../../../../src/lib/model-policy.ts) reproduced the recorded decisions on all 1,837 saved probability vectors. This replay checks rejection logic without running the model again.

The [updated Debug build](artifacts/review/scan_badge_debug_20261214.json) changes the display of V6 rejections. When Unknown wins at 85% or above, the badge reads **Not A Mango Class** without a percentage. Lower scores keep **Uncertain / Unrecognized** with the top score. Both outcomes count as rejections. This display change leaves the evaluation counts intact.

Chromium WebGL with 16-bit textures produced matching top classes and decisions for the eight preprocessed validation tensors. The largest absolute probability difference from Keras was 0.011381 (about 1.14 percentage points). This small comparison bypasses camera decoding and browser resizing. Scores near 85% can cross the threshold on another runtime. The original Keras accuracy and rejection rates remain specific to those evaluation runs. See the [Debug phone checklist](../../../testing/ANDROID_TESTING.md#v600-debug-checks).

## Reproducing the prepared workflow

The [December 13 preparation record](artifacts/review/preparation.json) predates training. It preserves the original template and input hashes. The clean training template stops on oversized images. For the original candidate set, refer to the executed Step 5 recovery cells and the recorded exclusion before repeating the inventory. Keep the safety limit enabled. Review dependency findings before any new run.

1. Upload the complete [reference-inputs folder](../../../../notebooks/non-experiment/v6.0.0/reference-inputs/) to `MyDrive/mangoleaf_v6_0_0_inputs/reference-inputs/`. Keep both JSON files byte-for-byte unchanged. Leave the v5.1.0 folders and all images in place.
2. Open [Training](../../../../notebooks/non-experiment/v6.0.0/MangoLeaf_AI_Training_v6_0_0.ipynb) in Colab. Choose a T4 GPU and runtime 2026.04 with Python 3.12 if listed. Otherwise choose an available Python 3.12 runtime and let the notebook check compatibility. The guard also permits Python 3.11. See [Colab runtime availability](https://research.google.com/colaboratory/runtime-version-faq.html).
3. Run Step 1, restart the session once on the same virtual machine, rerun Step 1 and continue in order. Choose a unique `RUN_NAME` in Step 3. Step 4 checks conversion before training.
4. **Pause at Steps 6 and 7.** Inspect the numbered contact sheets and `review/index.json` in the printed attempt directory. Check the originals for mango content, uncertain labels, repeated views and permission to use the images. In `EXCLUDE` record reasons for unsuitable or ambiguous photos. Exclude any new views related to older groups. Put related new views in `RELATED`. Paste the printed `APPROVED_REVIEW` token only after review. Save the decisions for resumption.
5. Inspect actual counts, weights and the eight preview rows before Step 13 starts training. Save a private executed notebook. After Step 18 retain the training folder path and completion SHA-256 separately.
6. Open [Evaluation](../../../../notebooks/non-experiment/v6.0.0/MangoLeaf_AI_Evaluate_v6_0_0.ipynb) in a fresh GPU session. Repeat the setup and restart. Set `TRAINING_FOLDER` and `COMPLETION_SHA` in Step 3. Use only a trusted completed run. Step 4 defines the decision rule. Keep the executed notebook and receipt.

Run the cells in order through the setup and review stops. Both templates include their own Python code. No separate helper, application build or Supabase change is needed.

## Drive inputs

Paths are relative to `MyDrive/`. These counts reflect the [completed dataset](#final-dataset-by-class) after review. Keep the original folders separate. The notebook combines their records in the manifest.

| Source folder                               | Use in V6.0.0           |  Training | Validation |    Test |  Retained |
| ------------------------------------------- | ----------------------- | --------: | ---------: | ------: | --------: |
| `final_mangoleafai_dataset_public_and_bpi/` | Original mango          |     1,854 |        398 |     397 |     2,649 |
| `new_dataset/`                              | Additional v5.1.0 mango |        50 |         10 |      11 |        71 |
| `mangoleafai_oe_images/`                    | Unknown                 |     1,408 |        301 |     302 |     2,011 |
| `mango_ood_test_v4_4_0/`                    | Unknown                 |       350 |         75 |      75 |       500 |
| `mangoleafai_oe_images_v2/`                 | Unknown                 |       268 |         58 |      57 |       383 |
| **Total**                                   |                         | **3,930** |    **842** | **842** | **5,614** |

- **New Unknown candidates.** Keep all 386 source files in `mangoleafai_oe_images_v2/` to reproduce the original review numbers. Step 5 stopped on the 199,756,800-pixel image. The recorded recovery skipped that image and preserved the original numbering for the other 385 candidates. Two duplicate exclusions left 383 retained photos.
- **Separate benchmark.** `open-images-cvdf-validation-1000-20261018T183623Z-ff6129df/images/` supplied 995 previously evaluated unsupported photos for the post-training benchmark.
- **Reference files.** `mangoleaf_v6_0_0_inputs/reference-inputs/` contains `identities.json` and `baseline.json`. These files do not add photographs to the dataset.

The notebook uses recorded relative paths for the existing sources and ignores extra files there. It scans the new v2 folder recursively. Investigate any count mismatch or unreadable image before continuing.

### Sharing and recovery

- For a permitted shared input, add its shortcut in the mounted account's My Drive, point Step 3 to it and enable `ALLOW_SHARED_INPUT_SHORTCUTS` after checking its target. Provide read-only access where appropriate. Sharing folders does not transfer a running session. Follow Colab usage limits.
- Training writes to owned storage under `MyDrive/mangoleaf_experiments/v6.0.0/training/<RUN_NAME>/`. Evaluation writes under `evaluation/<timestamp-id>/` in the same version. A trusted completed training folder can be read through an approved shortcut.
- Stop the previous writer first. To resume, use the same files and runtime versions, set `RESUME = True` and repeat the same decisions. If authorized to transfer work, copy the **entire** inactive run into owned storage and keep the original. Never use two writers. A changed plan, package set, split or checkpoint hash stops recovery. Use a new name for a changed experiment.
- Each attempt gets separate logs, review files and figures. A completed epoch has a full Keras checkpoint with optimizer state and a JSON marker. Partial epochs repeat. A fresh attempt can repeat calibration and export from the original selected checkpoint. Once `complete.json` exists, switch to evaluation. GPU restarts can change floating-point results.
- Allow VM space for cached files and the converter. Allow Drive space for 15 checkpoints, logs, exports and retries. Keep contact sheets, originals, permissions and personal data private.

## Frozen protocol

The [v5.1.0 trial](../../non-experiment/v5.1.0/TRIAL_v5_1_0.md) supplies mango assignments, approved exposure identities, the benchmark and seven validation illustrations. `identities.json` preserves paths, file and decoded RGB hashes, dimensions, sizes, perceptual hashes and groups. `baseline.json` holds matched identities, truth labels, predicted labels and confidence for evaluation only.

Changed bytes or decoded pixels stop inventory. Perceptual hashes are approximate. When exact checks agree, drift goes into `phash_drift.json`. Inventory screens all pairs again at Hamming distance up to five. New exact duplicates are excluded. Retained near pairs, existing groups and manual links are joined before splitting. Blank group IDs default to individual file identities. Protected overlaps stop the run. Investigate them without silently changing any fixed partition. Hash checks cannot establish complete subject or source independence.

The following planning targets assumed all 386 new candidates would qualify. Use the [final dataset by class](#final-dataset-by-class) for reporting. The three exclusions reduced the planned total from 5,617 to 5,614.

| Collection                               | Training | Validation | Test | Total |
| ---------------------------------------- | -------: | ---------: | ---: | ----: |
| Fixed mango                              |    1,904 |        408 |  408 | 2,720 |
| Unknown target if all candidates qualify |    2,028 |        435 |  434 | 2,897 |
| Eight-class target                       |    3,932 |        843 |  842 | 5,617 |

Only Unknown receives a new 70/15/15 split. Seed 42 orders groups deterministically, larger groups first. Allocation considers remaining capacity and source balance. Group integrity takes priority over exact percentages. Use the realized counts in the manifest after exclusions. The 995 benchmark images never enter these totals or any fitting step.

Output order is `anthracnose`, `bacterial_black_spot`, `bacterial_canker`, `healthy_fruit`, `healthy_leaf`, `mango_scab`, `sooty_mold`, `unknown`. The previous model saw 2,511 of these photos during Outlier Exposure. Initialize from ImageNet MobileNetV3-Large with a fresh eight-output head. Remove the former auxiliary loss.

- **Inputs.** Use 224 by 224 RGB, bilinear resizing, float32 values from 0 to 255 and internal rescaling. Training uses horizontal and vertical flips, rotation up to 30 degrees, zoom 0.2, shear 0.2, brightness 0.2 and contrast 0.1. The preview and Grad-CAM use the same seven validation identities as v5.1.0 plus the lowest SHA-256 among Unknown validation images. Heatmaps illustrate true-class logit contributions. They cannot prove a diagnosis.
- **Objective.** Use sparse categorical cross-entropy. Each class gets weight `N / (8 * n_c)` from training counts alone. Each epoch visits each retained training photo once. Equal total class weight cannot guarantee better recognition.
- **Schedule.** Batch size 32, dropout 0.2 and Adam. Train five frozen-backbone epochs at 0.001. Restore the best head checkpoint and fine-tune ten epochs at 0.00001 with frozen batch normalization. Choose the lowest clean, unweighted eight-class validation loss across all 15 epochs.
- **Calibration.** Minimize negative log-likelihood across all validation logits. Use temperature 1 if fitting fails to improve loss. Fold the selected temperature once into the final linear layer. Check class stability and reload agreement. Export a float32 TensorFlow.js graph, metadata and binary shards. Preserve validation tensors and expected probabilities for later numerical comparison.

## Evaluation only

**The 85% rule applies after inference.** A top Unknown score always causes rejection. Otherwise accept the mango class only when its unrounded probability is at least 0.85. This order gives exactly one reason per rejected photo. The evaluation notebook and the experimental app use this rule. Training does not apply a confidence cutoff.

| Question                                                                 | Evidence to report                                                                                                                                                                                                             |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| How well does the eight-class model classify its own test set?           | Raw accuracy and per-class precision, recall, F1 and support, including macro and weighted means. Include Unknown.                                                                                                             |
| How well does it classify the same 408 mango photos?                     | Raw correct / 408. Count a predicted Unknown as an error. Compare with the previous 396/408.                                                                                                                                   |
| What happens to those 408 after the decision rule?                       | Correctly accepted, incorrectly accepted, top Unknown and low confidence. Report coverage, correct / 408 and correct / accepted separately. The last is undefined if none are accepted. Rejection counts against class recall. |
| Does it reject unsupported photos?                                       | Report top Unknown, rejected by confidence, accepted as mango and false acceptances by class. Report the internal Unknown test and external 995 separately.                                                                    |
| How much can the original model achieve by changing the threshold alone? | Replay v5.1.0 scores at 70% and 85% on the identical 408 and 995 alongside v6.0.0 at 85%.                                                                                                                                      |

The saved v5.1.0 replay at 70% gives 390 correct acceptances, 10 incorrect and 8 rejected mango images, with 193 unsupported acceptances. At 85% the same stored scores give 381 correct, 7 incorrect and 20 rejected mango images, with 77 unsupported acceptances. These are **historical score calculations**. They do not alter the published v5.1.0 model.

Inspect the cost of rejecting valid mango photos alongside any improvement in unsupported rejection. Review Bacterial Black Spot and Mango Scab in both directions. The comparison changes training data, class structure and objective. It cannot isolate the effect of Unknown alone. These reused collections provide a matched benchmark. Reserve new, independently labeled images for blind testing before making claims about field performance. Do not tune on these test outcomes.

## Evidence and reproducibility

The [copy manifest](artifacts/review/evidence_copy_manifest.json) records both completed notebook hashes, the repository base, original relative paths, file sizes and SHA-256 digests. The review compared all 141 files under the supplied `brain/v6.0.0` directory, including 67 training-attempt artifacts, 28 evaluation artifacts and 15 checkpoint weight files against their corresponding original records. Both completion digests matched the printed notebook outputs. The attempt directory is flattened under [training](artifacts/training/), and [evaluation](artifacts/evaluation/) retains its separate reports and receipt. Original figures are stored separately. The original receipts retain their source paths.

The 99 independent copies total 42,036,919 bytes. A null archive path records an external-only file, including the full model and checkpoints, converter probes, contact sheets and recoverable validation pixels. Keep the full run for resumption or repeat inference. The [original TensorFlow.js export](artifacts/training/tfjs/) contains the graph, three shards and unmodified metadata. The [validation reference outputs](artifacts/training/parity/expected.json) are for numerical checks on eight examples. Using these examples to test an export cannot establish full test-set accuracy on a phone.

Run the following read-only checks from the repository root with Python 3.11 or later. The optional final command also verifies each original file against the copy manifest.

```sh
python tools/verify-v6-notebooks.py
python tools/verify-v6-evidence.py
python tools/verify-v6-evidence.py --source "<path-to-brain>/v6.0.0"
```

The template check compiles the clean notebooks and checks references, grouping, decision boundaries and baseline scores. The archive check verifies copied files, receipts, checkpoint history, splits and weights. It recalculates decisions and per-class metrics from 1,837 saved predictions and compares the matched baseline scores. Both checks use the Python standard library and run without loading a model. The additional calibration review used the saved validation logits and probabilities.

### Environment and limitations

Both executed notebooks specify a T4 GPU in their Colab metadata. The runtime records confirm GPU execution, Python 3.12.13, TensorFlow 2.19.0 and Keras 3.15.1. The recorded training dependency audit passed. The [Colab provider check](artifacts/training/environment/provider-pip-check.log) logged a missing Jedi dependency and four version conflicts involving requests, Pillow, NumPy and scikit-learn. The [converter audit](artifacts/training/converter_checks/audit-summary.json) retained unresolved findings.

The preparation audit resolved Linux binary dependencies for Python 3.12 training and the separate 3.11 converter. The updated `filelock==4.3.0` training resolution returned no known findings. The converter still reports advisories in `setuptools==81.0.0` and `wheel==0.45.1`. The existing compatibility review is limited to the Linux wheel-only installation and the unused source-build, Windows legacy installer and wheel unpack operations. See [setuptools build](https://github.com/advisories/GHSA-h35f-9h28-mq5c), [legacy installation](https://github.com/advisories/GHSA-xmj3-9gf7-h52w) and [wheel unpacking](https://github.com/advisories/GHSA-8rrh-rw8j-w5fx). The notebooks recheck installed versions, retain findings and stop on other advisories or incomplete checks. Review new findings before use. No historical package snapshot is an installer.

The original receipts document the Keras evaluation. The [repository adoption](#repository-adoption) records the maintainer's choice. Separate checks are needed on physical Android devices, on independent field data and before any production release.
