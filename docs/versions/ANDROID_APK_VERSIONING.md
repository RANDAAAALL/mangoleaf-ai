# MangoLeaf AI Android APK Versioning Guide

The [published v0.13.3 release](https://github.com/RANDAAAALL/mangoleaf-ai/releases/tag/v0.13.3) supplies **APK v0.1.12 / code 13** and signed OTA sequence **10** for host code **13**. The current APK has language and private backup in Settings, with Diagnostic logs on Debug/testing builds. New native versions are installed through Android using a compatible same-signer APK. The native host can still stage signed compatible web bundles and apply them at a cold process start. [Published asset verification](history/ANDROID_APK_HISTORY.md#published-v0133-artifacts-december-10-2026-verification)

<details>
<summary>Earlier Android preparation bookmarks</summary>

<a id="app-updates-removal-candidate-november-17-2026"></a>
<a id="unreleased-settingsdownload-source-november-10-2026"></a>
<a id="v510-research-debug-model-november-1-2026"></a>
<a id="icon-and-apk-download-follow-up-october-24-2026"></a>

See the [November 17 APK preparation](history/ANDROID_APK_HISTORY.md#apk-v0112code-13-app-updates-removal-candidate-november-17-2026) and the [November 10 Settings and download record](history/ANDROID_APK_HISTORY.md#unreleased-settingsdownload-source-november-10-2026). The archive also holds the [November 1 Debug research setup](history/ANDROID_APK_HISTORY.md#v510-research-debug-model-november-1-2026) and [October 24 branding and download follow-up](history/ANDROID_APK_HISTORY.md#icon-and-apk-download-follow-up-october-24-2026).

</details>

## Current native identity

| Identity                      | Current checkout | Source                                                 |
| ----------------------------- | ---------------- | ------------------------------------------------------ |
| Production APK                | `0.1.13`         | `versionName` in `android/app/build.gradle`            |
| Debug APK                     | `0.1.13-dev`     | Native version plus Debug suffix                       |
| Android update number         | `14`             | `versionCode` in `android/app/build.gradle`            |
| Default compatible host range | `14-14`          | `tools/android-bundle.mjs`                             |
| Native bridge / SQLite schema | `1` / `2`        | APK BuildConfig and bundle descriptor                  |
| Shared website / web bundle   | `0.13.4`         | Root `package.json`                                    |
| Adopted repository model      | `v6.0.0`         | [Adoption and build selection](AI_MODEL_VERSIONING.md) |

The [unreleased pagination candidate](history/ANDROID_APK_HISTORY.md) requires host 14. Install a compatible same-signer APK over the existing app. Web OTA alone cannot add the new SQLite queries. The first database open upgrades schema 1 to 2 transactionally. If storage is full, free space outside the app and retry. Never clear app data to retry. For rollback after migration, deliver a compatible fix in a newer APK that understands schema 2. Do not downgrade to a schema 1 host or send host 13 bundles to this build. Supabase, private photo files and archive format 1 remain unchanged.

Previous installers, receipts and OTA bundles retain their original host bounds. Rebuild with the existing package/signing identity and record the actual installed host separately from the active web-bundle version.

## Version rules

- `versionName` is the human-readable APK version. `versionCode` is Android's integer update number; increase it for a newer distributed APK. Debug adds `-dev` and uses the separate `com.mangoleaf.ai.debug` package; Release uses `com.mangoleaf.ai`.
- A changed Java host, manifest, permission, native dependency or compatibility requirement needs a rebuilt, signed APK. Review its native version/code and bundle host bounds together. Web OTA cannot add native metadata or methods to an installed APK.
- Compatible web-only OTA changes need a sequence higher than every published sequence. Do not confuse that sequence with the APK's version code or the shared web version.
- Give changed shipped web builds their reviewed distinct app label under [PWA versioning](PWA_VERSIONING.md). Follow [model versioning](AI_MODEL_VERSIONING.md) before adopting another model; an APK version bump does not adopt V5.
- Record the tested commit, input fingerprint, APK hash, signing certificate, model identity and cloud target. A version label alone cannot distinguish multiple uncommitted candidate attempts. Documentation-only moves do not require a version bump.

### Installing a newer APK versus reopening an old installer

The APK in a phone's Downloads folder is a fixed installer file. Opening it does not fetch a newer release. Android's **Update** prompt indicates an installation over an existing package; it does not establish that the selected file is newer than the installed version. For a native update, download the current approved APK from the official website or its exact GitHub Release, install it over the existing same-signer app, then check the installed APK version. Do not uninstall or clear app data to update.

Opening the app can check for signed, compatible web-bundle updates; it does not silently install a new native APK. OTA cannot change the native version shown in the footer. For example, the published sequence-10 bundle requires host code 13. Install the matching APK first on an older host. See [Android's versioning rules](https://developer.android.com/studio/publish/versioning).

## Build in VS Code on Windows

Use JDK 21, Android SDK platform 36, a current Android System WebView and the checked-in Gradle Wrapper. Gradle is pinned to 8.13 and AGP to 8.13.2; Java source compatibility is 17. Android Studio can supply SDK/emulator tools while VS Code and PowerShell run builds. See [SETUP.md](../../SETUP.md) for prerequisites and environment configuration.

After changing code, build the web files, then the APK, then install the newly built APK. `adb install -r` alone installs the existing file; it does not compile source changes.

For the routine Windows USB workflow, use `bun run android:devices` to list devices, `bun run android:debug:install` to install the existing Debug file, or `bun run android:debug` to check the runtime, stage testing app files, build/verify and install. These commands use `tools/android-debug.ps1`, require one authorized USB phone for installation, retain the same Debug signer/data, and stop before installation on any failed prerequisite/build check. See [shortcut prerequisites and SDK discovery](../../SETUP.md#debug-apk-shortcuts-on-windows). The full shortcut verifies packaged assets; the additional unit/lint/instrumentation/reliability checks below remain separate release evidence.

```powershell
bun run security:runtime
bun run android:bundle
Push-Location android
try {
    .\gradlew.bat testDebugUnitTest lintDebug assembleDebug verifyDebugBundle --no-daemon --max-workers=2
    if ($LASTEXITCODE -ne 0) { throw 'Android build failed.' }
} finally {
    Pop-Location
}
```

Debug output is `android/app/build/outputs/apk/debug/app-debug.apk`. List devices with `adb devices -l`; select one with `adb -s <device-serial> install -r <apk-path>` when several are connected. Keep the matching signing key and package ID. Do not uninstall or clear app data to update an existing installation.

`android:bundle` stages an isolated static export with Serwist disabled. It normally reads model assets/constants from committed `HEAD`, preserving local experiments. `--working-model` is an explicit research override, not adoption. `build-inputs.json` records the selected source/model/backend identity. Refresh the public offline guideline snapshot only when intended with `bun run android:guidelines`.

<a id="experimental-debug-build"></a>

## Working-model Debug build

The adopted model has eight outputs. It rejects Unknown and requires at least 85% for the winning mango class. The ordinary `android:debug` shortcut rebuilds from committed model assets and constants. It selects V6.0.0 by default. To test an uncommitted model in Debug, configure the [Android prerequisites](../../SETUP.md#debug-apk-shortcuts-on-windows) and run the following commands at the repository root.

```powershell
bun run security:runtime
if ($LASTEXITCODE -ne 0) { throw 'Runtime check failed.' }
bun run android:bundle --working-model
if ($LASTEXITCODE -ne 0) { throw 'Working-model staging failed.' }
Push-Location android
try {
    .\gradlew.bat assembleDebug verifyDebugBundle --no-daemon --max-workers=2
    if ($LASTEXITCODE -ne 0) { throw 'Debug verification failed.' }
} finally {
    Pop-Location
}
```

Check `android/app/build/outputs/apk/debug/packaged-bundle-receipt.json` for `working-tree-explicit`, `testing` and `model-v6.0.0`. With one authorized USB test phone connected, `bun run android:debug:install` installs that verified build without rebuilding it. Confirm the [on-device checks](../testing/ANDROID_TESTING.md#v600-debug-checks). Production staging still rejects working-model overrides and local-only configs. Release builds require the committed model, the correct host and separate approval. No cloud migration or additional guideline row is needed.

## Production signing and candidate preparation

From the repository root, using the approved external signing setup:

```powershell
bun run android:release:windows -Action check
bun run android:release:windows -Action build
```

The build checks configuration, prepares the production Android export, signs/lints the APK, verifies packaged assets and independently checks the SDK signer/package/alignment. It writes a fresh unpublished `mangoleaf-ai.apk` and `release-receipt.json` under ignored `.tools/android-release/apk-<timestamp>/`. Debug stays testing-only and cannot substitute for a signed production artifact. On other systems use the equivalent `bun run android:release check` / `build` with external Gradle properties/environment values.

Default APK and OTA folder timestamps now use `Asia/Manila` with a `-PHT` suffix, for example `apk-2026-10-25T07-50-02-394-PHT`. This is a developer output-label change; receipt UTC timestamps, signed metadata, hashes, native/web/model versions and explicit `--output`/`-OutputDirectory` choices remain unchanged. Renaming an existing local candidate requires a preserved path mapping and matching before/after file hashes, rather than editing or re-signing its contents.

Permanent keys live outside Git under `%USERPROFILE%\.mangoleaf-ai\signing`: APK key `release.p12` (alias `mangoleaf-release`) and separate encrypted OTA key `ota-private.pem`. Windows credentials are CurrentUser DPAPI-protected; the wrapper restores its environment and withholds private signing values from web/SDK children. Missing credentials fail closed. Never regenerate keys to bypass missing access. **Back up both keys and their passwords portably before publication**; copying DPAPI credentials alone is insufficient on a replacement Windows account.

For local production-artifact testing before upload, use `bun run android:release:install -Apk "<verified-apk-path>" -Receipt "<matching-release-receipt-path>"` with one authorized USB phone. This invokes the Windows wrapper's `-Action install`, loads only the public signer configuration, verifies the exact production artifact with the existing SDK/receipt checks, then uses `adb -d install -r`. It updates a matching installed production package without uninstalling or clearing data; it neither builds nor publishes anything and does not require the three OTA assets. Select paths from the new build, not a previous version's manifest. See [release shortcuts](../../SETUP.md#release-workflow-shortcuts) for arguments and evidence limits. R03-only execution is available as `bun run test:reliability:r03` from the intended source copy.

## Runtime and data preservation

| Runtime                                    | Local reports/photos                               | Cloud target                 | Upload/recovery                             |
| ------------------------------------------ | -------------------------------------------------- | ---------------------------- | ------------------------------------------- |
| Development browser/tunnel, every viewport | Legacy IndexedDB data retained, no scan/History UI | Testing public settings only | No private uploads, diagnostics or recovery |
| Debug APK                                  | SQLite / private photo files                       | Pinned testing project       | Optional backup after verified code setup   |
| Production APK                             | SQLite / private photo files                       | Pinned production project    | Optional backup after verified code setup   |
| Published website, every viewport          | Legacy IndexedDB data retained, no scan/History UI | No private backend work      | Landing/download only                       |

### Separate testing project

`bun run dev` and default Android bundles select `mangoleafai-testing` through ignored `.env.testing.local`; `android:bundle --release` selects production settings. Variant/host/project checks must agree. Testing and production credentials remain separate. Never send automated scans to production or copy its reports/photos/users into testing. The initialized projects must not be recreated or initialized again. See [cloud configuration and preservation](../security/SECURITY-AND-SYNC.md).

### Cloud recovery without Sign In/Register screens

Both APK variants save locally by default. Ordinary startup, saving and reconnection do not initialize private ownership or uploads before own-code setup, except preserved own deletion retries. Explicit **Create recovery code and enable backup** attaches verified credentials to an existing eligible anonymous owner or establishes a new owner. Persisting verified own credentials enables foreground/online uploads without another saved-code checkbox. Save this phone’s code outside the phone; creation does not mean uploads have finished.

**Restore backup data** verifies the typed code in an isolated temporary source reader and copies completed scans into History. An existing receiving Code B, owner and Pause setting stay unchanged. With no own code, Restore creates and displays a separate receiving code after source verification, preserving an eligible legacy receiving identity. It never rotates the source owner into a new credential. Wrong source credentials or failed setup must preserve prior settings and leave unsafe uploads off. A partial photo failure retains committed local copies and leaves a newly created receiving code available. Save that new code: the source code cannot recover scans saved only in the receiving backup. Existing deliberately shared-code installations are not silently split.

After copying A’s two scans into B’s five, B has seven local scans and the message says **Restored 2 scans**. B’s cloud backup reaches seven only after its own enabled uploads finish. Source A stays unchanged. Repeating a restore adds zero for existing IDs; native metadata checks count actual visible insertions rather than optional acknowledgments. Preserve local deletion records and hidden pending-delete rows. A timeout/rejection remains a failure even if a native write later settles. Interrupted uploads retry after reopening/reconnection; an interrupted source copy can be retried explicitly.

SQLite/private photos, credentials and deletion jobs remain outside replaceable bundles. History deletion targets the receiving phone’s own manifest-paired cloud copy, independently of upload Pause. It does not delete a separate source backup or another phone’s local copy. Deliberately shared-code devices still share that cloud namespace and must pause stale uploads before deletion. Internal saved-own-code reconnection can recover an expired own session and finish its scoped jobs; temporary foreign readers never consume them. No Sign In/Register, manual file import/export, browser backup or cross-device deletion propagation is added. Public guidelines stay independent.

### Server preparation and review

Existing production/testing resources are deployed; this guide does not authorize rerunning initializers, changing providers or deleting historical resources. Production enrollment uses the server-only `ANDROID_BACKUP_PROVISIONING_ENABLED=true` gate, verified Auth, existing quotas and unchanged owner/path RLS. Disabling that flag stops new enrollment, not existing-session transfers or queued deletions. Keep schema/users/files/credentials/outboxes during rollback. Authoritative setup, preservation limits and rollback instructions are in [SECURITY-AND-SYNC.md](../security/SECURITY-AND-SYNC.md); dated deployment evidence is in the [Android history](history/ANDROID_APK_HISTORY.md#production-cloud-deployment-status-october-22-2026).

## Website Open or install

### Installed and available APK versions

The APK footer shows the installed native `hostVersionName` and the active model. The published Production APK shows `Android APK v0.1.12 / Model v5.1.0` in English. A Debug build from the current checkout with the default model shows `Android APK v0.1.13-dev / Model v5.1.0`. About shows the independently versioned active web bundle. Website footers show the app and model labels. If the APK host version is unavailable or invalid, the footer uses the app/model labels as a fallback.

The website's download page distinguishes the GitHub release tag from the available native APK version. After validating the stable release and exact uploaded `mangoleaf-ai.apk` asset, it accepts an asset **label** such as `Android APK v0.1.12`. The release builder and OTA helper print the label from the verified APK receipt; copy it when publishing. An unlabeled older release remains downloadable without a guessed native version. This is publisher-supplied display metadata, not browser verification of the APK's certificate/manifest and not an installed-version check.

When using GitHub CLI after release approval, its supported `file#label` syntax sets the label without renaming the asset. For example, replacing the tag/path and using the actual version printed by the build:

```powershell
gh release upload <approved-tag> ".tools/android-release/apk-<timestamp>/mangoleaf-ai.apk#Android APK v0.1.13"
```

The required four release assets remain `mangoleaf-ai.apk`, `web-update.zip`, `update.json` and `update.sig`. On a web-only release, keep the reused APK's native label even when the GitHub/web version changes. Never label a Debug APK as production. See [GitHub's upload-label syntax](https://cli.github.com/manual/gh_release_upload).

Confirmed Android installations can use a fixed-package user-tapped intent with a same-origin `/download` fallback. Unknown installations open the guide with a primary download action and a separate explicit Open app link; never dispatch an intent and mount the guide in the same tap. The download document does not offer an unconfirmed self-fallback intent. A supported browser's positive exact-package result shows **Open app**; empty, failed, timed-out or unsupported results remain unknown. Confirmed installations make another APK download a deliberate reinstall/update choice. This hint is never Auth/bridge authorization or proof from a browser shortcut.

Release `asset_statements` associates only `https://mangoleafai.vercel.app`; Debug has no production association. Development intents target Debug, published builds target Release. Detection needs the updated APK and matching HTTPS website manifest/origin; a web OTA alone cannot add this native association. Preserve fixed navigation and ignore incoming URI data/extras. Changing the associated public origin requires a rebuilt APK and repeat checks. The supported mobile product is Android only; desktop retains its website/QR guide.

## Custom OTA through GitHub Releases

After finalizing and testing source, prepare signed compatible web files with a new sequence:

```powershell
bun run android:release:windows -Action ota -Apk ".tools/android-release/apk-<timestamp>/mangoleaf-ai.apk" -Receipt ".tools/android-release/apk-<timestamp>/release-receipt.json" -Sequence <next-higher-integer> -Tag "<approved-tag>"
```

Replace placeholders and choose a sequence higher than **every published sequence**, including rollbacks. The wrapper checks the signed APK/receipt/public trust, committed model, host/bridge/schema compatibility and finished signed archive. Its local output remains unpublished. The detailed earlier low-level commands are preserved in [OTA history](history/ANDROID_APK_HISTORY.md#custom-ota-through-github-releases).

The native updater uses Java/OkHttp, TLS, a pinned GitHub repository and RSA signature verification, then checks hashes, complete inventory and compatibility. There is no unsigned fallback. Downloads stage separately from SQLite/photos/credentials. The current interface has no App updates screen, update dialog or inline restart action. Existing native startup/reconnection checks, staging and cold-start activation remain. Older compatible bundles may still request an explicit restart through the retained bridge; that operation waits for native writes and rechecks the bundle before recreating the trusted Activity. Ordinary recreation does not activate it. Cold-start selection retains health acknowledgment and rollback. Debug disables production OTA.

### Website, APK and OTA in plain English

1. Edit, build and test the exact candidate. Pushing source alone does not update installed APKs.
2. After CI, required release validation and approval, publish the tested `mangoleaf-ai.apk`, `web-update.zip`, `update.json` and `update.sig` together on the stable GitHub Release selected by `latest`. GitHub's automatic source ZIP is not the OTA bundle.
3. Existing compatible production APKs check/download/verify the OTA, then select a verified update at a safe cold start. A new native host or incompatible model/bridge/schema needs an appropriate signed APK/model release instead.
4. Vercel separately builds/promotes the website under the [PWA release process](PWA_VERSIONING.md#candidate-testing-and-promotion). Promote the exact tested deployment. A GitHub tag/release does not control Vercel promotion.

## Verification and remaining evidence

Follow [Android testing](../testing/ANDROID_TESTING.md), [TESTING.md](../testing/TESTING.md) and the [physical-device checklist](../testing/PHYSICAL_RELIABILITY_CHECKLIST.md). Before publication, require the applicable automated/native checks, recorded physical-device and backup/recovery/OTA interruption/rollback observations, full R03, portable signing-key/password backup, exact-source CI and release approval. Local compilation, mocks and artifact signatures do not establish physical reliability or model accuracy. Preserve pending checks honestly; rebuilding after changed inputs requires affected checks again.
