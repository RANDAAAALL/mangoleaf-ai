# Ship a Production APK and signed web update

Use this guide when publishing a **new native APK** with the matching web bundle. If you only need to test a build on your phone, stop at [local Production installation](RUN_PRODUCTION_APK.md). That workflow keeps the APK private.

The APK installs the Android host. An over-the-air (OTA) update replaces compatible web files inside that host. Vercel serves the companion website separately. A tag identifies a commit. Creating one leaves all three delivery channels unchanged.

If only the companion website is changing, follow the [website deployment instructions](../versions/PWA_VERSIONING.md#creating-a-github-release). Keep the existing Android release as Latest so the download page can still find the installer.

Use PowerShell at the repository root. Run one block at a time in the same terminal and stop on errors. Replace the marked values before pasting. If you close PowerShell, follow [the resume steps](#if-you-need-to-resume).

## 1. Prepare the candidate

- Review [APK compatibility and signing](../versions/ANDROID_APK_VERSIONING.md) and [app version rules](../versions/PWA_VERSIONING.md#version-labels-and-release-rules). If the model changed, also complete the [model checklist](../versions/AI_MODEL_VERSIONING.md#model-replacement-checklist). Finalize code, version labels and documentation together.
- Confirm access to the original APK and OTA signing keys. Verify that both keys and passwords have a protected backup usable outside the original Windows account. Keep signing material outside Git.
- Before pushing to `master`, confirm [manual Vercel promotion](../../SETUP.md#staged-releases-on-vercel) is configured. Staged builds use Production settings.
- Run [pre-commit checks](../../SETUP.md#required-pre-commit-checks) in order, including formatting before verification. Commit the intended changes, keep hooks enabled and push the candidate through the team's normal review process. Check the resulting `master` commit in [CI](https://github.com/RANDAAAALL/mangoleaf-ai/actions). Record its full 40-character SHA and staged deployment URL.

Use the checkout of that exact commit. An empty first result below means Git reports no local changes. Resolve unexpected changes before building. The build can include local app edits even when the receipt lists a commit.

```powershell
git status --short
git rev-parse HEAD
```

## 2. Build and test the signed APK

1. Follow [Production steps 1 to 3](RUN_PRODUCTION_APK.md#1-choose-your-starting-point) in this terminal. Keep `$apk`, `$receipt` and `$apkInfo` available. They identify the APK, its receipt file and the receipt contents.
2. Use a **wired USB data cable** with **USB debugging** enabled. Authorize one test phone, then [verify and install](RUN_PRODUCTION_APK.md#4-verify-and-install). Preserve the exact APK, receipt and phone observations.
3. Compare the full SHA from step 1 with `sourceCommit`. Derive the app tag from the shared version in `package.json`. The APK's version supplies its download label.

```powershell
$candidate = git rev-parse HEAD
$appVersion = (Get-Content -LiteralPath 'package.json' -Raw | ConvertFrom-Json).version
$tag = "v$appVersion"
$apkLabel = "Android APK v$($apkInfo.nativeVersionName)"
$tag
$apkLabel
$apkInfo | Format-List sourceCommit, bundleVersion, nativeVersionCode, bundledSequence, modelVersion, apkSha256
```

Check the tag and label against the [version table](../versions/ANDROID_APK_VERSIONING.md#current-native-identity) and the build output. If you are delivering an Android OTA update with a previously signed APK, follow the [APK reuse rules](../versions/ANDROID_APK_VERSIONING.md#custom-ota-through-github-releases). The same-commit checks below apply to a new APK.

## 3. Prepare the signed web update

The OTA **sequence** tells a compatible phone which update is newer. It is independent of the APK version code and app tag.

1. Check the `sequence` in the `update.json` assets of [GitHub Releases](https://github.com/RANDAAAALL/mangoleaf-ai/releases). Include rollbacks. Cross-check the [Android release records](../versions/history/ANDROID_APK_HISTORY.md).
2. Compare the highest published number with `bundledSequence` from step 2. Choose an unused integer greater than both. For example, if the higher number is 20 and 21 is unused, choose 21.
3. Confirm the number with the release owner. The helper checks the APK's sequence but cannot check every published release.

Replace `0` below with that verified number. Keep the same tag and APK paths. The command rebuilds the Production web files from this checkout and signs the update locally.

```powershell
$nextSequence = 0
if ($nextSequence -lt 2 -or $nextSequence -le $apkInfo.bundledSequence) {
    throw 'Enter the verified next unused OTA sequence.'
} elseif ($candidate -ne $apkInfo.sourceCommit -or $appVersion -ne $apkInfo.bundleVersion) {
    throw 'Check the APK receipt and source from step 2.'
} else {
    bun run android:release:windows -Action ota -Apk $apk -Receipt $receipt -Sequence $nextSequence -Tag $tag
}
```

Wait for **Verified signed OTA candidate**. Copy the printed OTA folder path into the single quotes below in place of `PASTE_OTA_FOLDER_HERE`. Use the `ota-` folder from this run, separate from the `apk-` folder.

```powershell
$otaDir = 'PASTE_OTA_FOLDER_HERE'
$otaReceipt = Join-Path $otaDir 'ota-receipt.json'
$otaInfo = Get-Content -LiteralPath $otaReceipt -Raw -ErrorAction Stop | ConvertFrom-Json
$otaInfo | Format-List tag, sequence, sourceCommit, nativeHostMin, nativeHostMax, hostApkSha256, archiveSha256
Get-Content -LiteralPath (Join-Path $otaDir 'update.json') -Raw -ErrorAction Stop |
    ConvertFrom-Json | Format-List sequence, archiveUrl
$assets = @(
    $apk
    (Join-Path $otaDir 'web-update.zip')
    (Join-Path $otaDir 'update.json')
    (Join-Path $otaDir 'update.sig')
)
Get-FileHash -LiteralPath $assets -Algorithm SHA256 -ErrorAction Stop | Format-List Path, Hash
```

Save all four hashes and keep both receipts locally. Check these values before continuing.

| Value                               | Expected match                                                        |
| ----------------------------------- | --------------------------------------------------------------------- |
| APK hash                            | `apkSha256` in the APK receipt and `hostApkSha256` in the OTA receipt |
| ZIP hash                            | `archiveSha256` in the OTA receipt                                    |
| `nativeHostMin` and `nativeHostMax` | Both match the APK's `nativeVersionCode`                              |
| Tag, sequence and commit            | Same tag as `$tag`, the chosen sequence and the full SHA from step 1  |
| `archiveUrl`                        | The exact release tag and `web-update.zip` filename                   |

Stop on any difference. Locate the correct build. Never edit signed files or recycle an old manifest.

## 4. Confirm release approval

Before making anything public, check the following against this exact candidate.

- Confirm [security and CI](../../SETUP.md#local-security-checks-and-github-ci), `bun run verify:export`, `bun run test:tooling` and [browser tests](../testing/TESTING.md#install-and-run) passed. Run `bun run test:reliability` explicitly. The 30-minute R03 session alone covers only part of the suite.
- [Native checks](../testing/ANDROID_TESTING.md), [functional checks](../testing/FUNCTIONAL_CHECKLIST.md) and [physical reliability checks](../testing/PHYSICAL_RELIABILITY_CHECKLIST.md) are recorded. Include the required backup, recovery, interruption and rollback checks. Keep automated scans off Production.
- The release owner approved the exact commit, tested deployment, APK, OTA files, sequence and supporting evidence. Recheck the highest published sequence before release. If the source, build inputs or artifacts change, repeat affected checks and get approval for the new candidate.
- Follow [candidate promotion](../versions/PWA_VERSIONING.md#candidate-testing-and-promotion). Promote the exact tested Vercel deployment, verify the live website and record its actual app and model versions. The website can still offer the previous APK until GitHub publication.

## 5. Create the local tag and review it

Replace `PASTE_APPROVED_SHA_HERE` with the full lowercase commit SHA from the approved CI run. Keep the quotes. Edit `$tagMessage` if you want a more descriptive annotation. A failed CI run or an unverified newer commit cannot supply approval.

```powershell
$approvedCommit = 'PASTE_APPROVED_SHA_HERE'
$tagMessage = "MangoLeaf AI $tag"
if ($approvedCommit -cnotmatch '^[0-9a-f]{40}$') {
    throw 'Enter the full 40-character approved commit SHA.'
} elseif ($approvedCommit -ne $apkInfo.sourceCommit -or $approvedCommit -ne $otaInfo.sourceCommit -or $tag -cne $otaInfo.tag) {
    throw 'The approved commit or tag differs from the receipts.'
} else {
    bun run release:tag --tag $tag --commit $approvedCommit --message $tagMessage
}
```

Expect **Local tag only**. Review the message and verify that the last command prints the full approved SHA.

```powershell
git show --no-patch $tag
git rev-parse "$tag^{commit}"
```

The helper keeps an existing matching annotated tag and its original message. Stop if the target or annotation is wrong. Never force, move or delete a published tag.

## 6. Push only the approved tag

**This step sends the tag to GitHub.** Run it only after reviewing step 5 and confirming permission to push. The same tag and SHA are reused.

```powershell
bun run release:tag --tag $tag --commit $approvedCommit --push
```

Expect **Only this tag was pushed to origin**. If the remote tag already exists, check its target on GitHub before proceeding. If a push failed, the local tag remains. Resolve the error before retrying. For a newly adopted model, follow the separate [model provenance tag procedure](../versions/AI_MODEL_VERSIONING.md#model-provenance-tag). Only the app tag receives a GitHub Release.

## 7. Publish and verify

1. On [GitHub Releases](https://github.com/RANDAAAALL/mangoleaf-ai/releases), choose **Draft a new release** and select the existing pushed app tag. Describe the changes, completed checks and remaining limitations.
2. Attach exactly the four verified files below. Keep the original filenames. Set the APK's display label to the value printed as **GitHub APK asset label**. Check the tag and files against the release record before publishing.
3. Publish the approved stable release as **Latest**. Compatible Production apps can now find the signed web update. A native change still needs the matching APK installation.
4. Download the four published files into a separate folder. Compare their SHA-256 hashes with step 3. Check the [official download page](https://mangoleafai.vercel.app/download) on Android, verify the APK label and download, then confirm the same-signer update preserves History. Record any mismatch immediately and follow the [compatibility and rollback rules](../versions/ANDROID_APK_VERSIONING.md#current-native-identity).

| Public file        | Where it comes from             |
| ------------------ | ------------------------------- |
| `mangoleaf-ai.apk` | Verified APK folder from step 2 |
| `web-update.zip`   | Signed OTA folder from step 3   |
| `update.json`      | Same OTA folder                 |
| `update.sig`       | Same OTA folder                 |

If using GitHub CLI, follow [its asset label format](https://cli.github.com/manual/gh_release_upload) with the exact printed APK label. Keep the filename unchanged.

GitHub's automatic source ZIP cannot replace `web-update.zip`. Keep receipts, keys, passwords, environment files and test data out of release attachments. Record the commit, tag, asset hashes, sequence, installed versions and observed deployment in the [release history](../versions/history/PWA_RELEASE_HISTORY.md) and [Android history](../versions/history/ANDROID_APK_HISTORY.md).

## If you need to resume

After reopening PowerShell, [select the original APK and receipt](RUN_PRODUCTION_APK.md#3-select-the-apk-and-check-its-receipt). Repeat the read-only version checks in step 2 and the OTA receipt and hash block in step 3 using the original OTA folder. Compare with your saved evidence. Do not rebuild, sign again or push again just to recover terminal variables.
