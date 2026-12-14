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

Wait for **Verified signed OTA candidate**. Save the folder printed by the command. Keep the original APK folder from step 2 as well.

### Verify the APK and OTA files

This read-only check works in a fresh PowerShell window at the repository root. If you need to find the two folders, list them first.

```powershell
Get-ChildItem -LiteralPath '.tools/android-release' -Directory |
    Where-Object { $_.Name -match '^(apk|ota)-' } |
    Select-Object -ExpandProperty FullName
```

Replace **both** placeholders inside the quotes, then run the whole block together. Use the folders for the builds you tested. Their timestamps usually differ.

| Placeholder             | Paste the path to the folder containing                                               |
| ----------------------- | ------------------------------------------------------------------------------------- |
| `PASTE_APK_FOLDER_HERE` | `apk-…-PHT` with `mangoleaf-ai.apk` and `release-receipt.json`                        |
| `PASTE_OTA_FOLDER_HERE` | `ota-…-PHT` with `ota-receipt.json`, `web-update.zip`, `update.json` and `update.sig` |

Stop each path at the folder name. PowerShell adds the filenames. Include the opening `. {` and the closing `}` when you copy the block. This keeps the checks together and makes `$tag`, `$apkLabel` and both receipts available for the next steps.

```powershell
. {
    $apkDir = 'PASTE_APK_FOLDER_HERE'
    $otaDir = 'PASTE_OTA_FOLDER_HERE'

    # A failed check must not leave a previous tag ready to push.
    $tag = $null
    $approvedCommit = $null
    foreach ($folder in @($apkDir, $otaDir)) {
        if ([string]::IsNullOrWhiteSpace($folder) -or !(Test-Path -LiteralPath $folder -PathType Container)) {
            throw "Check both folder paths. Missing or invalid folder: '$folder'"
        }
    }

    $apk = Join-Path $apkDir 'mangoleaf-ai.apk'
    $receipt = Join-Path $apkDir 'release-receipt.json'
    $otaReceipt = Join-Path $otaDir 'ota-receipt.json'
    $manifest = Join-Path $otaDir 'update.json'
    $assets = @(
        $apk
        (Join-Path $otaDir 'web-update.zip')
        $manifest
        (Join-Path $otaDir 'update.sig')
    )
    foreach ($file in ($assets + @($receipt, $otaReceipt))) {
        if (!(Test-Path -LiteralPath $file -PathType Leaf) -or (Get-Item -LiteralPath $file -ErrorAction Stop).Length -eq 0) {
            throw "Missing or empty file: $file"
        }
    }

    $apkInfo = Get-Content -LiteralPath $receipt -Raw -ErrorAction Stop | ConvertFrom-Json -ErrorAction Stop
    $otaInfo = Get-Content -LiteralPath $otaReceipt -Raw -ErrorAction Stop | ConvertFrom-Json -ErrorAction Stop
    $update = Get-Content -LiteralPath $manifest -Raw -ErrorAction Stop | ConvertFrom-Json -ErrorAction Stop
    $hashes = @(Get-FileHash -LiteralPath $assets -Algorithm SHA256 -ErrorAction Stop)

    if ($apkInfo.applicationId -cne 'com.mangoleaf.ai' -or $apkInfo.cloudEnvironment -cne 'production' -or
        !$apkInfo.nativeVersionName -or !$apkInfo.nativeVersionCode -or !$apkInfo.bundledSequence -or
        !$apkInfo.bundleVersion -or !$apkInfo.inputFingerprint -or !$update.sequence) {
        throw 'Check the Production APK receipt and the signed update details.'
    }

    # The first two paths above are the installer and the signed update archive.
    if ($hashes.Count -ne 4 -or $hashes[0].Hash -ne $apkInfo.apkSha256 -or $hashes[0].Hash -ne $otaInfo.hostApkSha256) {
        throw 'Check the APK and both receipts. The installer hashes must match.'
    }
    if ($hashes[1].Hash -ne $otaInfo.archiveSha256 -or $hashes[1].Hash -ne $update.archiveSha256) {
        throw 'The ZIP hash differs from the OTA receipt or update.json.'
    }
    if ($apkInfo.sourceCommit -cnotmatch '^[0-9a-f]{40}$' -or $apkInfo.sourceCommit -ne $otaInfo.sourceCommit -or
        $apkInfo.sourceCommit -ne $update.sourceCommit -or $apkInfo.inputFingerprint -ne $otaInfo.inputFingerprint) {
        throw 'The APK and OTA must come from the same commit and build inputs.'
    }

    $expectedTag = "v$($apkInfo.bundleVersion)"
    $expectedUrl = "https://github.com/RANDAAAALL/mangoleaf-ai/releases/download/$expectedTag/web-update.zip"
    if ($otaInfo.tag -cne $expectedTag -or $update.bundleVersion -ne $apkInfo.bundleVersion -or
        $update.archiveUrl -cne $expectedUrl -or $update.sequence -ne $otaInfo.sequence -or
        $update.sequence -le $apkInfo.bundledSequence) {
        throw 'Check the release tag, web version, archive URL and OTA sequence.'
    }
    foreach ($record in @($otaInfo, $update)) {
        if ($record.nativeHostMin -ne $apkInfo.nativeVersionCode -or $record.nativeHostMax -ne $apkInfo.nativeVersionCode) {
            throw 'Both OTA host bounds must match this new APK version code.'
        }
    }

    $tag = $expectedTag
    $apkLabel = "Android APK v$($apkInfo.nativeVersionName)"
    "GitHub APK asset label: $apkLabel"
    $otaInfo | Format-List tag, sequence, sourceCommit, nativeHostMin, nativeHostMax
    $update | Format-List archiveUrl
    $hashes | Format-List Path, Hash
}
```

Expect one APK label, the release details and **four** path/hash pairs. Save all four SHA-256 hashes and keep both receipts private. Compare the printed commit with step 1, the tag and label with step 2, and the sequence with the number approved in step 3. Matching files alone cannot tell you whether you selected the intended release.

This check compares the local files and receipts. The signing command above verifies the OTA signature. Stop on any difference and locate the correct build. Never edit signed files or recycle an old manifest.

## 4. Confirm release approval

Before making anything public, check the following against this exact candidate.

- Confirm [security and CI](../../SETUP.md#local-security-checks-and-github-ci), `bun run verify:export`, `bun run test:tooling` and [browser tests](../testing/TESTING.md#install-and-run) passed. Run `bun run test:reliability` explicitly. The 30-minute R03 session alone covers only part of the suite.
- [Native checks](../testing/ANDROID_TESTING.md), [functional checks](../testing/FUNCTIONAL_CHECKLIST.md) and [physical reliability checks](../testing/PHYSICAL_RELIABILITY_CHECKLIST.md) are recorded. Include the required backup, recovery, interruption and rollback checks. Keep automated scans off Production.
- The release owner approved the exact commit, tested deployment, APK, OTA files, sequence and supporting evidence. Recheck the highest published sequence before release. If the source, build inputs or artifacts change, repeat affected checks and get approval for the new candidate.
- Follow [candidate promotion](../versions/PWA_VERSIONING.md#candidate-testing-and-promotion). Promote the exact tested Vercel deployment, verify the live website and record its actual app and model versions. The website can still offer the previous APK until GitHub publication.

## 5. Create the local tag and review it

Replace `PASTE_APPROVED_SHA_HERE` with the full lowercase commit SHA from the approved CI run. Keep the quotes. The short title in `$tagMessage` is sufficient. Add the public description in step 7. A failed CI run or an unverified newer commit cannot supply approval.

```powershell
$approvedCommit = 'PASTE_APPROVED_SHA_HERE'
$tagMessage = "MangoLeaf AI $tag"
if ($approvedCommit -cnotmatch '^[0-9a-f]{40}$') {
    throw 'Enter the full 40-character approved commit SHA.'
} elseif (!$tag -or $approvedCommit -ne $apkInfo.sourceCommit -or $approvedCommit -ne $otaInfo.sourceCommit -or $tag -cne $otaInfo.tag) {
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
2. Attach exactly the four verified files below. Keep the original filenames, including `mangoleaf-ai.apk`. If the editor only shows filenames, leave them unchanged. The **Release label** control applies to the whole release. You do not need an extra asset or a row called `Label`.
3. Publish the approved stable release as **Latest**. Compatible Production apps can now find the signed web update. A native change still needs the matching APK installation.
4. Download the four published files into a separate folder. Compare their SHA-256 hashes with step 3. Open the [official download page](https://mangoleafai.vercel.app/download) on Android, check the release tag and download the APK. Confirm the same-signer update preserves History. Record any mismatched file or version and follow the [compatibility and rollback rules](../versions/ANDROID_APK_VERSIONING.md#current-native-identity).

| Public file        | Where it comes from             |
| ------------------ | ------------------------------- |
| `mangoleaf-ai.apk` | Verified APK folder from step 2 |
| `web-update.zip`   | Signed OTA folder from step 3   |
| `update.json`      | Same OTA folder                 |
| `update.sig`       | Same OTA folder                 |

GitHub's automatic source ZIP cannot replace `web-update.zip`. Keep receipts, keys, passwords, environment files and test data out of release attachments. Record the commit, tag, asset hashes, sequence, installed versions and observed deployment in the [release history](../versions/history/PWA_RELEASE_HISTORY.md) and [Android history](../versions/history/ANDROID_APK_HISTORY.md).

### Check the published APK label

The website shows the release tag when the APK is available. For example, `Android APK available from release v0.13.6.` is correct for that release. The optional APK label `Android APK v0.1.14` adds a second line with the native version. Get the exact label from step 3. The release notes and the **Latest** selection leave the APK label unchanged.

To supply the label during the initial upload, use [GitHub CLI's asset label syntax](https://cli.github.com/manual/gh_release_upload) for that file. If the asset is already published and editable, an authorized maintainer can [update its label through the GitHub API](https://docs.github.com/en/rest/releases/assets#update-a-release-asset). Keep the filename, bytes and tag unchanged. No reupload is needed.

After publication, run this optional read-only check in the same terminal. If you reopened PowerShell, first run [Verify the APK and OTA files](#verify-the-apk-and-ota-files).

```powershell
. {
    if (!$tag -or !$apkLabel) { throw 'Run the two-folder check in step 3 first.' }
    $latest = Invoke-RestMethod -Uri 'https://api.github.com/repos/RANDAAAALL/mangoleaf-ai/releases/latest' -ErrorAction Stop
    if ($latest.tag_name -cne $tag) { throw "GitHub Latest is $($latest.tag_name). Expected $tag." }
    $installer = @($latest.assets | Where-Object { $_.name -ceq 'mangoleaf-ai.apk' })
    if ($installer.Count -ne 1) { throw 'Check the installer filename on GitHub.' }
    if ([string]::IsNullOrWhiteSpace($installer[0].label)) {
        "Confirmed $tag. No APK label supplied. The website shows the release tag only."
    } elseif ($installer[0].label -cne $apkLabel) {
        throw "Check the APK display label. Expected: $apkLabel"
    } else {
        "Confirmed $tag with label $apkLabel"
    }
}
```

If the label changes, recheck the Android download page after the website refreshes its release metadata.

## If you need to resume

- **Both folders exist.** Open PowerShell at the repository root and run [Verify the APK and OTA files](#verify-the-apk-and-ota-files) with both original folders. Compare the four hashes with your saved record. The check clears any previous approval variable.
- **The approved tag exists only locally.** After verifying the files and confirming approval, repeat [step 5](#5-create-the-local-tag-and-review-it) with the approved SHA. The helper keeps a matching annotated tag and restores the variables needed for step 6.
- **The tag is already on GitHub.** Check its target before continuing with [step 7](#7-publish-and-verify). If the release is already public, skip publication and verify the existing assets.
- **Only the APK exists.** [Select the original APK and receipt](RUN_PRODUCTION_APK.md#3-select-the-apk-and-check-its-receipt), repeat the read-only version checks in step 2, then prepare the OTA in step 3.
- **`Get-FileHash` reports an empty `LiteralPath`.** An older copy of the check relied on `$apk` from a previous command. Supplying only the OTA folder left the installer path empty. Run the full two-folder check above. It recreates `$apk` and the file list together.

Reopening a terminal alone never requires rebuilding, signing again or repeating a push.
