# Run a signed Production APK over USB

Use this guide to test a signed APK on one Android phone **before publishing**. You can build and install locally without pushing code, creating a tag, preparing a web update or publishing a GitHub Release.

**Production uses the live Supabase project.** Use [Debug](RUN_DEBUG_APK.md) for routine development and automated tests. An existing Production installation can resume enabled backups when opened online. Use an authorized device and avoid test uploads to Production.

## 1. Choose your starting point

Open PowerShell at the repository root, where `package.json` and `android/` are located. Finish [project setup](../../SETUP.md#install-the-project) and [Android prerequisites](../../SETUP.md#prerequisites). Run one block at a time in the same terminal. Stop on any error.

```powershell
bun run security:runtime
```

- **Building a new APK?** Continue to step 2. You need the [Production settings](../../SETUP.md#configure-environment-variables) in `.env.local` and access to the existing [signing setup](../versions/ANDROID_APK_VERSIONING.md#production-signing-and-candidate-preparation).
- **Already have a signed APK and its original receipt?** Skip to step 3. The install command needs the trusted public certificate pin from the team's external `signing-config.json`. It does not need the private keys or passwords.

## 2. Build a new signed APK

First check the signing setup. The Windows wrapper uses the credentials saved by the authorized Windows account.

```powershell
bun run android:release:windows -Action check
```

If this fails, stop and contact the signing maintainer. Never generate replacement keys to work around an access problem.

Check your source before building.

```powershell
git status --short
git rev-parse HEAD
git show HEAD:public/model/model_config.json | ConvertFrom-Json | Select-Object -ExpandProperty modelVersion
```

The build takes the model files and `src/lib/constants.ts` from the local commit shown above. Other app files can include uncommitted edits. If you changed the model, check that the intended version is committed. For a release, follow the [shipping guide](SHIP_PRODUCTION_APK.md) to select and test the exact source.

```powershell
bun run android:release:windows -Action build
```

Wait for **Verified local production candidate**. Copy the folder path printed after that message. Each successful build creates a separate folder under `.tools/android-release/`, named with Philippine time and the suffix `-PHT`.

The folder contains `mangoleaf-ai.apk` and `release-receipt.json`. The receipt records the build details and the APK's SHA-256 hash. Keep the pair together. Record the printed **GitHub APK asset label** if you plan to ship this build.

## 3. Select the APK and check its receipt

If you reopened PowerShell, start at the repository root. To find earlier builds, list the local APK folders.

```powershell
Get-ChildItem -LiteralPath '.tools/android-release' -Directory -Filter 'apk-*' |
    Select-Object -ExpandProperty FullName
```

Replace `PASTE_APK_FOLDER_HERE` with the **folder path only**. Keep the single quotes. For a default build, copy from `.tools/android-release/apk-` through `-PHT`. Leave off the message prefix and filename. PowerShell adds both filenames and displays the files immediately.

```powershell
$apkDir = 'PASTE_APK_FOLDER_HERE'
$apk = Join-Path $apkDir 'mangoleaf-ai.apk'
$receipt = Join-Path $apkDir 'release-receipt.json'
Get-Item -LiteralPath $apk, $receipt -ErrorAction Stop | Format-List FullName
$apkInfo = Get-Content -LiteralPath $receipt -Raw -ErrorAction Stop | ConvertFrom-Json
$apkInfo | Format-List applicationId, cloudEnvironment, nativeVersionName, nativeVersionCode, bundleVersion, modelVersion, sourceCommit, apkSha256
```

Check both files come from the intended folder. Expect `com.mangoleaf.ai` and `production`. Compare the APK name and code, web bundle, model, commit and hash with your build record. Several builds can share a version number. If anything differs, stop and locate the correct pair.

For local installation, continue below. If you already tested this exact pair and are resuming a release, return to [the shipping guide](SHIP_PRODUCTION_APK.md#2-build-and-test-the-signed-apk) to check the commit and versions.

## 4. Verify and install

**Use wired USB debugging.** Connect one unlocked phone with a USB data cable, enable **USB debugging** and authorize this computer. Wireless debugging alone will not work. Follow [the connection check](RUN_DEBUG_APK.md#1-connect-one-phone-over-usb) and return here when the phone shows `device`. Skip the Debug installation steps.

Keep the cable connected until the installer finishes.

```powershell
bun run android:release:install -Apk $apk -Receipt $receipt
```

The helper verifies the package, signing certificate, Production target, APK hash, packaged files and alignment against the receipt before contacting the phone. It installs over the matching app and preserves its data. Approve the phone's installation prompt if one appears.

Wait for **Production APK installed over the matching app. Nothing uploaded or published.** Passing file verification alone does not confirm installation.

## 5. Verify the installed app

1. Close and reopen MangoLeaf AI. Check the APK version in the footer against `nativeVersionName`. A version ending in `-dev` belongs to Debug.
2. Check the active model and the web version in **About**. Record these separately. A compatible signed web update can change the web version while the native APK version stays the same.
3. Confirm existing History opens and **Settings** has no Diagnostic logs. Check backup preferences before any approved manual scan. For local-only use, leave backup unset or paused. Pausing uploads still allows previously confirmed deletion retries.
4. For release testing, record the [phone checks](../testing/FUNCTIONAL_CHECKLIST.md) and [physical reliability results](../testing/PHYSICAL_RELIABILITY_CHECKLIST.md). Keep the tested APK and receipt unchanged.

## Troubleshooting

| Problem                                           | Next step                                                                                                                                                                                                   |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ENOENT`, missing file or duplicated APK filename | Repeat step 3. Use the folder only and check both full paths.                                                                                                                                               |
| PowerShell reopened or variable is empty          | Repeat steps 1 and 3 in the same terminal. No rebuild is required for an intact pair.                                                                                                                       |
| Signing configuration unavailable                 | Ask the maintainer for the approved setup for your role. Keep credentials outside Git.                                                                                                                      |
| Receipt or certificate mismatch                   | Stop. Recover the matching pair and trusted signer configuration. Never edit a receipt or bypass verification with a direct install.                                                                        |
| No phone, offline or unauthorized                 | Follow [USB troubleshooting](RUN_DEBUG_APK.md#troubleshooting).                                                                                                                                             |
| Android rejects the update                        | Confirm package, signing key and version code. Do not uninstall, clear data or force a downgrade. Follow the [database compatibility rules](../versions/ANDROID_APK_VERSIONING.md#current-native-identity). |
