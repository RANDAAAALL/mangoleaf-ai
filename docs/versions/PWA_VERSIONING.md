# MangoLeaf AI PWA Versioning Guide

## Current repository snapshot

| Item                     | Verified identity                                        |
| ------------------------ | -------------------------------------------------------- |
| Shared app/web bundle    | `0.13.6` in the checkout (unreleased)                    |
| Public website           | `Web v0.13.5 / Modelo v6.0.0` observed December 14, 2026 |
| Production APK candidate | `0.1.14` / code `15`                                     |
| Debug APK candidate      | `0.1.14-dev` / code `15`                                 |
| Published Production APK | `v0.1.13` / code `14`                                    |
| Bundled web version      | `0.13.4` in the published APK                            |
| OTA                      | Published sequence `11` for host code `14`               |
| Bridge / SQLite schema   | `1` / `2` on hosts 14 and 15                             |
| Adopted repository model | MobileNetV3-Large V6.0.0 with Unknown and an 85% cutoff  |

The [live website](history/PWA_RELEASE_HISTORY.md#v0135-website-footer-december-14-2026) displays Web v0.13.5. The website provides information and Android installation. Scanning runs in the APK. [V6.0.0](AI_MODEL_VERSIONING.md#current-repository-model-v600) remains the default model. Use the [explicit Debug build](ANDROID_APK_VERSIONING.md#working-model-debug-build) only for uncommitted model overrides.

Web v0.13.6 adds a bilingual [About guide to scan results](history/PWA_RELEASE_HISTORY.md#v0136-scan-results-guide-december-14-2026). The [new Android candidate](ANDROID_APK_VERSIONING.md#current-native-identity) packages the same bundle for host 15. Website deployment is independent of Android installation. The default 15-15 bundle cannot activate on a code 14 phone.

[GitHub release v0.13.4](https://github.com/RANDAAAALL/mangoleaf-ai/releases/tag/v0.13.4) lists the official APK and signed OTA assets. The [public website](https://mangoleafai.vercel.app/) is the companion PWA. Users install and update the Android APK through Android's package installer. Current APK Settings keeps language and private backup, plus Diagnostic logs in Debug. Native signed web-bundle checks remain available on compatible Production builds. See the [published artifact record](history/ANDROID_APK_HISTORY.md#v600-receipt-comparison) for the four matching file hashes and the difference between the receipt and tag commits.

<details>
<summary>Earlier release preparation bookmarks</summary>

<a id="security-dependency-follow-up-november-18-2026"></a>
<a id="app-updates-removal-candidate-november-17-2026"></a>
<a id="unreleased-settingsdownload-source-november-10-2026"></a>
<a id="published-observation-november-7-2026"></a>

See the [November 18 dependency change](history/PWA_RELEASE_HISTORY.md#v0133-security-dependency-follow-up-november-18-2026), [November 17 Settings changes](history/PWA_RELEASE_HISTORY.md#v0133-app-updates-removal-candidate-november-17-2026), and [earlier preparation and observations](history/PWA_RELEASE_HISTORY.md).

</details>

## Version labels and release rules

The app and AI model have separate version numbers:

- **Web bundle version.** Edit `version` in `package.json`. The build supplies it through `next.config.ts`. The website labels it `Web`. Android shows the active bundle in About and uses `App` in the footer only until a valid installed APK version is available.
- **Model version:** identifies the adopted model bundle. Its label comes from `src/lib/constants.ts`; follow the [model guide](AI_MODEL_VERSIONING.md) when replacing it.
- Keep these labels out of environment files and hosting settings. Both are included at build time, so changing either requires a rebuild.

For app releases before `1.0.0`, use these project examples:

| Change                                      | Example            |
| ------------------------------------------- | ------------------ |
| Small fix to an existing release            | `0.6.0` to `0.6.1` |
| Substantial feature or workflow update      | `0.6.1` to `0.7.0` |
| First approved stable, field-tested release | `1.0.0`            |

Give changed shipped builds distinct labels. Older patch releases sometimes included features; their original decisions remain in the history. Documentation-only changes do not require an app or model version bump.

## Candidate testing and promotion

A **candidate** is a proposed release. A pushed commit, published GitHub tag, and live production deployment are separate events.

1. **Prepare the candidate.** Finalize source, version labels, and affected documentation together. Preserve existing user data and any model rollback files.
2. **Check the final source.** Run the commands below. Complete the approved browser and reliability scope in [TESTING.md](../testing/TESTING.md); record physical-device results in the [device checklist](../testing/PHYSICAL_RELIABILITY_CHECKLIST.md) when they are part of that scope. R03 is an explicit 30-minute session, not part of the core suite.
3. **Commit and push the candidate.** Keep Git hooks enabled. If formatting or another edit changes application inputs, rebuild and repeat affected checks.
4. **Check the staged deployment.** For manual promotion, confirm Vercel's **Auto-assign Custom Production Domains** is disabled for the Production branch. A staged Production build still uses Production environment variables.
5. **Wait for CI and required approval.** Match the commit, deployment URL, web and model versions, asset hashes, and recorded results. A version number alone does not prove a build was tested or deployed.
6. **Promote and verify.** Promote that exact tested deployment, then confirm the live Web and model labels and intended cached assets. Record the deployment and observed footer in the [release history](history/PWA_RELEASE_HISTORY.md). For an Android release, follow the publication steps below.

Before publishing an app release, run these commands in order on the final source. If formatting changes any inputs, use the formatted files for all subsequent checks.

```bash
bun run format
bun run typecheck
bun run lint
bun run build
```

Also run the applicable security, export, tooling, browser, and reliability checks from [the testing guide](../testing/TESTING.md). First-time tooling installation is covered in [SETUP.md](../../SETUP.md#local-security-checks-and-github-ci).

**If a check fails:** fix the candidate and repeat affected checks. Identify attempts by commit and asset hashes. Never move a published tag to conceal a failed attempt, and never describe pending checks as passed.

## Creating a GitHub Release

For a website-only deployment, keep the existing Android release as GitHub Latest. The [download page](https://mangoleafai.vercel.app/download) looks for `mangoleaf-ai.apk` on that release. A new Latest release without the APK would leave the installer unavailable. The [Web v0.13.5 footer update](history/PWA_RELEASE_HISTORY.md#v0135-website-footer-december-14-2026) kept the v0.13.4 download in place.

Use the [shipping guide](../guides/SHIP_PRODUCTION_APK.md#5-create-the-local-tag-and-review-it) for the annotated app tag, separate tag push and [release assets](../guides/SHIP_PRODUCTION_APK.md#7-publish-and-verify). Follow the [Android compatibility rules](ANDROID_APK_VERSIONING.md#custom-ota-through-github-releases) when reusing an existing APK to deliver an updated Android web bundle by OTA.

The tag must match `package.json` in the explicitly approved commit. The tag helper checks the version and full SHA. It cannot verify CI, device testing, deployment or release approval. An existing annotated local tag can be reused only for the same commit. Never force a tag. GitHub publication and Vercel promotion are separate actions.

Only app tags receive GitHub Releases. Select the existing pushed tag for the approved commit when drafting a release. For model adoption, follow the [model replacement checklist](AI_MODEL_VERSIONING.md#model-replacement-checklist). The separate model tag identifies the commit containing the reviewed assets.

## App Releases

- [Full release index and historical status](history/PWA_RELEASE_HISTORY.md#app-releases)
- [Chronological release records](history/PWA_RELEASE_HISTORY.md#release-timeline)
- [Historical v0.9.0 Android and cloud recovery preparation](history/PWA_RELEASE_HISTORY.md#v090-android-and-cloud-recovery-candidate-october-23-2026)
- [Historical handoff: October 18, 2026](history/PWA_RELEASE_HISTORY.md#october-18-2026-v070-scanner-follow-up-and-branch-handoff)

Historical records retain their original dates, measurements, and status. Use them as evidence for those builds, not as confirmation of today's production state.

<details>
<summary>Links from older documents</summary>

Older section bookmarks still resolve here. Each link opens the complete archived record.

- <a id="contents"></a> [Contents](history/PWA_RELEASE_HISTORY.md#contents)
- <a id="release-timeline"></a><a id="reading-the-release-history"></a> [Release timeline](history/PWA_RELEASE_HISTORY.md#release-timeline)
- <a id="earlier-app-milestones-v010v046"></a> [Earlier app milestones: v0.1.0–v0.4.6](history/PWA_RELEASE_HISTORY.md#earlier-app-milestones-v010v046)
- <a id="v047-history-pagination-and-scan-details"></a> [v0.4.7: history pagination and scan details](history/PWA_RELEASE_HISTORY.md#v047-history-pagination-and-scan-details)
- <a id="v048-scan-photo-fix-and-reliability-testing"></a> [v0.4.8: scan photo fix and reliability testing](history/PWA_RELEASE_HISTORY.md#v048-scan-photo-fix-and-reliability-testing)
- <a id="v049-adoption-of-v430-combined"></a> [v0.4.9: adoption of V4.3.0 Combined](history/PWA_RELEASE_HISTORY.md#v049-adoption-of-v430-combined)
- <a id="october-3-2026"></a> [October 3, 2026](history/PWA_RELEASE_HISTORY.md#october-3-2026)
- <a id="v050-private-cloud-synchronization-candidate-october-3-2026"></a><a id="v050-changes-included"></a><a id="changes-included"></a><a id="v050-validation-and-publication"></a><a id="validation-and-publication"></a><a id="v050-prepared-commit-message"></a><a id="prepared-commit-message"></a><a id="v050-prepared-tag-and-release-description"></a><a id="prepared-tag-and-release-description"></a> [v0.5.0: private cloud synchronization candidate (October 3, 2026)](history/PWA_RELEASE_HISTORY.md#v050-private-cloud-synchronization-candidate-october-3-2026)
- <a id="v051-scan-thumbnail-stability-candidate-october-5-2026"></a><a id="v051-changes-included"></a><a id="changes-included-1"></a><a id="v051-validation-and-publication"></a><a id="validation-and-publication-1"></a><a id="v051-prepared-commit-message"></a><a id="prepared-commit-message-1"></a><a id="v051-prepared-tag-and-release-description"></a><a id="prepared-tag-and-release-description-1"></a> [v0.5.1: scan-thumbnail stability candidate (October 5, 2026)](history/PWA_RELEASE_HISTORY.md#v051-scan-thumbnail-stability-candidate-october-5-2026)
- <a id="v052-scan-history-and-deletion-candidate-october-6-2026"></a><a id="v052-changes-included"></a><a id="changes-included-2"></a><a id="v052-validation-and-publication"></a><a id="validation-and-publication-2"></a><a id="v052-prepared-commit-message"></a><a id="prepared-commit-message-2"></a><a id="v052-prepared-tag-and-release-description"></a><a id="prepared-tag-and-release-description-2"></a> [v0.5.2: scan History and deletion candidate (October 6, 2026)](history/PWA_RELEASE_HISTORY.md#v052-scan-history-and-deletion-candidate-october-6-2026)
- <a id="unreleased-guideline-synchronization-fix-october-7-2026"></a> [Unreleased guideline synchronization fix (October 7, 2026)](history/PWA_RELEASE_HISTORY.md#unreleased-guideline-synchronization-fix-october-7-2026)
- <a id="v053-guideline-update-ordering-candidate-october-7-2026"></a><a id="v053-changes-included"></a><a id="changes-included-3"></a><a id="v053-validation-and-publication"></a><a id="validation-and-publication-3"></a><a id="v053-prepared-commit-message"></a><a id="prepared-commit-message-3"></a><a id="v053-prepared-tag-and-release-description"></a><a id="prepared-tag-and-release-description-3"></a> [v0.5.3: guideline update ordering candidate (October 7, 2026)](history/PWA_RELEASE_HISTORY.md#v053-guideline-update-ordering-candidate-october-7-2026)
- <a id="release-status-confirmation-october-7-2026"></a> [Release status confirmation (October 7, 2026)](history/PWA_RELEASE_HISTORY.md#release-status-confirmation-october-7-2026)
- <a id="v054-unchanged-guidance-check-prepared-release-october-7-2026"></a><a id="v054-changes-included"></a><a id="changes-included-4"></a><a id="v054-validation-and-identity"></a><a id="validation-and-identity"></a><a id="v054-prepared-commit-message"></a><a id="prepared-commit-message-4"></a><a id="v054-prepared-tag-and-release-notes"></a><a id="prepared-tag-and-release-notes"></a> [v0.5.4: unchanged guidance check prepared release (October 7, 2026)](history/PWA_RELEASE_HISTORY.md#v054-unchanged-guidance-check-prepared-release-october-7-2026)
- <a id="local-development-changes-october-9-2026"></a> [Local development changes, October 9, 2026](history/PWA_RELEASE_HISTORY.md#local-development-changes-october-9-2026)
- <a id="v055-guided-camera-and-installation-prepared-release-october-10-2026"></a><a id="v055-changes-included"></a><a id="changes-included-5"></a><a id="v055-validation-and-identity"></a><a id="validation-and-identity-1"></a><a id="v055-prepared-tag-and-release-description"></a><a id="prepared-tag-and-release-description-4"></a><a id="nextjs-security-follow-up-october-10-2026"></a> [v0.5.5: guided camera and installation prepared release (October 10, 2026)](history/PWA_RELEASE_HISTORY.md#v055-guided-camera-and-installation-prepared-release-october-10-2026)
- <a id="v060-local-history-and-v450-prepared-release-october-16-2026"></a><a id="version-correction-files"></a><a id="v060-prepared-tag-and-release-description"></a><a id="prepared-tag-and-release-description-5"></a><a id="ci-browser-follow-up-october-16-2026"></a> [v0.6.0: local History and V4.5.0 prepared release (October 16, 2026)](history/PWA_RELEASE_HISTORY.md#v060-local-history-and-v450-prepared-release-october-16-2026)
- <a id="v061-uncertain-result-scores-prepared-release-october-16-2026"></a><a id="prepared-commit-and-release-text"></a> [v0.6.1: uncertain result scores prepared release (October 16, 2026)](history/PWA_RELEASE_HISTORY.md#v061-uncertain-result-scores-prepared-release-october-16-2026)
- <a id="v070-diagnostics-and-raw-confidence-prepared-release-october-17-2026"></a><a id="v070-commit-and-tag-text"></a> [v0.7.0: diagnostics and raw confidence prepared release (October 17, 2026)](history/PWA_RELEASE_HISTORY.md#v070-diagnostics-and-raw-confidence-prepared-release-october-17-2026)
- <a id="october-18-2026-v070-scanner-follow-up-and-branch-handoff"></a> [October 18, 2026: v0.7.0 scanner follow-up and branch handoff](history/PWA_RELEASE_HISTORY.md#october-18-2026-v070-scanner-follow-up-and-branch-handoff)

</details>
