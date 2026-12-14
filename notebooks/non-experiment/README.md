# Current and older model notebooks

**V6.0.0** is the adopted repository model. [APK 0.1.14](../../docs/versions/history/ANDROID_APK_HISTORY.md#v0136-release) retains the model introduced in [APK 0.1.13](../../docs/versions/history/ANDROID_APK_HISTORY.md#v600-receipt-comparison). APK 0.1.12 used V5.1.0.

This folder contains the current adopted model and older models kept as evidence. A version being here does not mean the app still uses it.

| Folder | Purpose |
| --- | --- |
| [v6.0.0](v6.0.0/) | Current model with eight outputs. Two templates, two executed notebooks and two reference files. |
| [v5.1.0](v5.1.0/) | Published baseline with seven outputs, completed notebooks and reference inputs. |
| [v4.5.0](v4.5.0/) | Previous adopted model: clean templates and completed training/threshold result notebooks. |
| [v4.3.0](v4.3.0/) | Previous adopted model and rollback baseline: templates and completed results. |
| [v3](v3/) | Previous adopted model: templates, partial and completed training results, and threshold-fitting results. |
| [v2.1](v2.1/) | Older model: training template, completed training, and threshold-fitting results. |
| [v2](v2/) | Older Trial 2 training workflow. |
| [v1](v1/) | Original Trial 1 training workflow. |

## V6.0.0 training and evaluation

Start with the [trial and Drive setup](../../docs/model-training/non-experiment/v6.0.0/TRIAL_v6_0_0.md). Copy both [reference files](v6.0.0/reference-inputs/) unchanged. Run [Training](v6.0.0/MangoLeaf_AI_Training_v6_0_0.ipynb) first and [Evaluation](v6.0.0/MangoLeaf_AI_Evaluate_v6_0_0.ipynb) only after a sealed run. Both links open unexecuted templates. The 85% rule applies to evaluation and app inference after training.

The completed [training notebook](v6.0.0/MangoLeaf_AI_Training_v6_0_0_Post_Training.ipynb) and [evaluation notebook](v6.0.0/MangoLeaf_AI_Evaluate_v6_0_0_Results.ipynb) preserve the run outputs. The [archived evidence](../../docs/model-training/non-experiment/v6.0.0/artifacts/) includes the original export, predictions and receipts. Keep the [manuscript plots](../../docs/model-training/non-experiment/v6.0.0/figures/manuscript/) separate from the original evaluation plots.

Keep completed notebooks unchanged: rerunning their cells can overwrite saved evidence. Use a copy of a clean template under [`notebooks/experiment/`](../experiment/README.md) for a new experiment. Original repository and Google Drive paths inside preserved notebooks remain as provenance; use these folder links for current repository locations.

See the [overall notebook index](../README.md) and [AI model versioning guide](../../docs/versions/AI_MODEL_VERSIONING.md) for the distinction between notebook workflows, adopted model assets, and releases.
