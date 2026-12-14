# MangoLeaf AI Android APK Versioning Guide

The [published v0.13.4 release](https://github.com/RANDAAAALL/mangoleaf-ai/releases/tag/v0.13.4) supplies **APK v0.1.13 / code 14** and signed OTA sequence **11** for host code **14**. The current APK has language and private backup in Settings, with Diagnostic logs on Debug/testing builds. New native versions are installed through Android using a compatible same-signer APK. The native host can still stage signed compatible web bundles and apply them at a cold process start. [Published asset verification and commit discrepancy](history/ANDROID_APK_HISTORY.md#v600-receipt-comparison)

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
| Production APK                | `0.1.14`         | `versionName` in `android/app/build.gradle`            |
| Debug APK                     | `0.1.14-dev`     | Native version plus Debug suffix                       |
| Android update number         | `15`             | `versionCode` in `android/app/build.gradle`            |
| Default compatible host range | `15-15`          | `tools/android-bundle.mjs`                             |
| Native bridge / SQLite schema | `1` / `2`        | APK BuildConfig and bundle descriptor                  |
| Shared website / web bundle   | `0.13.6`         | Root `package.json`                                    |
| Adopted repository model      | `v6.0.0`         | [Adoption and build selection](AI_MODEL_VERSIONING.md) |

The [host 15 candidate](history/ANDROID_APK_HISTORY.md#apk-v0114code-15-about-page-december-14-2026) includes the bilingual About page. Code 14 installations need the new APK to use bundles restricted to 15-15. Moving from code 14 to 15 leaves the database at schema 2. Earlier releases and their signed updates keep their original compatibility ranges.

The [published pagination update](history/ANDROID_APK_HISTORY.md#v600-receipt-comparison) requires host 14 or later. Install a compatible same-signer APK over the existing app. Web OTA alone cannot add the new SQLite queries. The first database open upgrades schema 1 to 2 transactionally. If storage is full, free space outside the app and retry. Never clear app data to retry. For rollback after migration, deliver a compatible fix in a newer APK that understands schema 2. Do not downgrade to a schema 1 host or send host 13 bundles to this build. Supabase, private photo files and archive format 1 remain unchanged.

Previous installers, receipts and OTA bundles retain their original host bounds. Rebuild with the existing package/signing identity and record the actual installed host separately from the active web-bundle version.

## Version rules

- `versionName` is the human-readable APK version. `versionCode` is Android's integer update number; increase it for a newer distributed APK. Debug adds `-dev` and uses the separate `com.mangoleaf.ai.debug` package; Release uses `com.mangoleaf.ai`.
- A changed Java host, manifest, permission, native dependency or compatibility requirement needs a rebuilt, signed APK. Review its native version/code and bundle host bounds together. Web OTA cannot add native metadata or methods to an installed APK.
- Compatible web-only OTA changes need a sequence higher than every published sequence. Do not confuse that sequence with the APK's version code or the shared web version.
- Give changed shipped web builds a distinct app label under [PWA versioning](PWA_VERSIONING.md). Follow [model versioning](AI_MODEL_VERSIONING.md) to adopt a different model. The APK version and model version are independent.
- Record the tested commit, input fingerprint, APK hash, signing certificate, model identity and cloud target. A version label alone cannot distinguish multiple uncommitted candidate attempts. Documentation-only moves do not require a version bump.

### Installing a newer APK versus reopening an old installer

The APK in a phone's Downloads folder is a fixed installer file. Opening it does not fetch a newer release. Android's **Update** prompt indicates an installation over an existing package; it does not establish that the selected file is newer than the installed version. For a native update, download the current approved APK from the official website or its exact GitHub Release, install it over the existing same-signer app, then check the installed APK version. Do not uninstall or clear app data to update.

Opening the app can check for signed, compatible web-bundle updates; it does not silently install a new native APK. OTA cannot change the native version shown in the footer. For example, the published sequence-11 bundle requires host code 14. Install the matching APK first on an older host. See [Android's versioning rules](https://developer.android.com/studio/publish/versioning).

## Build in VS Code on Windows

Start with [Android prerequisites](../../SETUP.md#prerequisites). Gradle is pinned to 8.13 and the Android Gradle plugin to 8.13.2. Java source compatibility is 17.

- [Run the Debug APK](../guides/RUN_DEBUG_APK.md) for development and testing.
- [Run a signed Production APK](../guides/RUN_PRODUCTION_APK.md) to test locally over wired USB.
- [Ship the Production APK](../guides/SHIP_PRODUCTION_APK.md) for OTA preparation, tagging and publication.

For additional native verification without installing on a phone, run this block at the repository root. It includes unit tests and lint beyond the routine Debug installation. Instrumentation and reliability checks remain separate.

```powershell
bun run security:runtime
if ($LASTEXITCODE -ne 0) { throw 'Runtime check failed.' }
bun run android:bundle
if ($LASTEXITCODE -ne 0) { throw 'Android staging failed.' }
Push-Location android
try {
    .\gradlew.bat testDebugUnitTest lintDebug assembleDebug verifyDebugBundle --no-daemon --max-workers=2
    if ($LASTEXITCODE -ne 0) { throw 'Android build failed.' }
} finally {
    Pop-Location
}
```

Keep the matching signing key and package ID when updating an installation. The [Debug installer](../guides/RUN_DEBUG_APK.md#install-an-existing-debug-apk) can install this verified file over wired USB.

`android:bundle` stages an isolated static export with Serwist disabled. It normally reads model assets/constants from committed `HEAD`, preserving local experiments. `--working-model` is an explicit research override, not adoption. `build-inputs.json` records the selected source/model/backend identity. Refresh the public offline guideline snapshot only when intended with `bun run android:guidelines`.

<a id="experimental-debug-build"></a>

## Working-model Debug build

Use the [ordinary Debug workflow](../guides/RUN_DEBUG_APK.md) for the adopted model. To test an uncommitted model in Debug, configure the [Android prerequisites](../../SETUP.md#prerequisites) and run the following commands at the repository root.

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

Check `android/app/build/outputs/apk/debug/packaged-bundle-receipt.json` for `working-tree-explicit`, `testing` and the intended experimental model version. [Install that existing Debug APK](../guides/RUN_DEBUG_APK.md#install-an-existing-debug-apk) without rebuilding and complete the [on-device checks](../testing/ANDROID_TESTING.md#v600-debug-checks). Production staging rejects working-model overrides and local-only configurations.

## Production signing and candidate preparation

Follow [Run the Production APK](../guides/RUN_PRODUCTION_APK.md) for Windows build, receipt and USB instructions. The build verifies the Production export, signature, package, alignment and packaged files before saving the APK and its receipt under ignored `.tools/android-release/`. On other systems, `bun run android:release check` and `bun run android:release build` use external Gradle properties or environment values.

Default APK and OTA folders use `Asia/Manila` time and a `-PHT` suffix. Receipt timestamps stay in UTC. Explicit `--output` or `-OutputDirectory` names are preserved. If an existing folder is renamed, keep the old and new paths and verify matching file hashes.

Permanent keys live outside Git under `%USERPROFILE%\.mangoleaf-ai\signing`: APK key `release.p12` (alias `mangoleaf-release`) and separate encrypted OTA key `ota-private.pem`. Windows credentials are CurrentUser DPAPI-protected; the wrapper restores its environment and withholds private signing values from web/SDK children. Missing credentials fail closed. Never regenerate keys to bypass missing access. **Back up both keys and their passwords portably before publication**; copying DPAPI credentials alone is insufficient on a replacement Windows account.

For an existing APK, the [verified USB installer](../guides/RUN_PRODUCTION_APK.md#4-verify-and-install) reads the public signer configuration only. It checks the APK and receipt before using `adb -d install -r`. Signing keys, OTA files and GitHub publication are unnecessary for this installation.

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

The APK footer shows the installed native `hostVersionName` and the active model. The published Production APK shows `Android APK v0.1.13 / Model v6.0.0` in English. The candidate shows `Android APK v0.1.14 / Model v6.0.0` for Production and `Android APK v0.1.14-dev / Model v6.0.0` for Debug. About shows the independently versioned active web bundle. While the host version is loading, missing or invalid, the APK footer keeps `App` with the bundle version and model. Only the website uses `Web`.

The [live Web v0.13.5 footer](history/PWA_RELEASE_HISTORY.md#v0135-website-footer-december-14-2026) leaves the native version, code and host compatibility unchanged. Deploying the website does not change the bundle in an installed APK or require a new OTA sequence.

The website's download page distinguishes the GitHub release tag from the available native APK version. After validating the stable release and exact uploaded `mangoleaf-ai.apk` asset, it accepts an asset **label** such as `Android APK v0.1.14`. The release builder and OTA helper print the label from the verified APK receipt; copy it when publishing. An unlabeled older release remains downloadable without a guessed native version. This is publisher-supplied display metadata, not browser verification of the APK's certificate/manifest and not an installed-version check.

Follow the [release upload checklist](../guides/SHIP_PRODUCTION_APK.md#7-publish-and-verify). Keep the filename `mangoleaf-ai.apk` and supply the verified native version as its asset label. For GitHub CLI, see [upload label syntax](https://cli.github.com/manual/gh_release_upload). Never distribute a Debug build as Production.

Confirmed Android installations can use a fixed-package user-tapped intent with a same-origin `/download` fallback. Unknown installations open the guide with a primary download action and a separate explicit Open app link; never dispatch an intent and mount the guide in the same tap. The download document does not offer an unconfirmed self-fallback intent. A supported browser's positive exact-package result shows **Open app**; empty, failed, timed-out or unsupported results remain unknown. Confirmed installations make another APK download a deliberate reinstall/update choice. This hint is never Auth/bridge authorization or proof from a browser shortcut.

Release `asset_statements` associates only `https://mangoleafai.vercel.app`; Debug has no production association. Development intents target Debug, published builds target Release. Detection needs the updated APK and matching HTTPS website manifest/origin; a web OTA alone cannot add this native association. Preserve fixed navigation and ignore incoming URI data/extras. Changing the associated public origin requires a rebuilt APK and repeat checks. The supported mobile product is Android only; desktop retains its website/QR guide.

## Custom OTA through GitHub Releases

Use the [shipping guide](../guides/SHIP_PRODUCTION_APK.md#3-prepare-the-signed-web-update) for a new APK and matching OTA. The sequence must be higher than every published sequence, including rollbacks, and higher than the installed APK's bundled sequence. The wrapper verifies the signed APK, receipt, public trust, committed model, host, bridge, schema and signed archive. Preparation saves local files only. See [earlier low-level commands](history/ANDROID_APK_HISTORY.md#custom-ota-through-github-releases).

For an **Android web-bundle update delivered by OTA**, reuse a previously approved signed APK and its original receipt only if the host, model, bridge and schema remain compatible. Preserve that APK's hash and native label. Verify the new OTA against the reused APK and the new approved web commit. The APK and web commits can differ in this case. Publish all four files together under the new app tag. A [website-only deployment](PWA_VERSIONING.md#creating-a-github-release) does not deliver an OTA update.

The native updater uses Java/OkHttp, TLS, a pinned GitHub repository and RSA signature verification, then checks hashes, complete inventory and compatibility. There is no unsigned fallback. Downloads stage separately from SQLite/photos/credentials. The current interface has no App updates screen, update dialog or inline restart action. Existing native startup/reconnection checks, staging and cold-start activation remain. Older compatible bundles may still request an explicit restart through the retained bridge; that operation waits for native writes and rechecks the bundle before recreating the trusted Activity. Ordinary recreation does not activate it. Cold-start selection retains health acknowledgment and rollback. Debug disables production OTA.

### Website, APK and OTA in plain English

1. Edit, build and test the exact candidate. Pushing source alone does not update installed APKs.
2. After CI, required release validation and approval, publish the tested `mangoleaf-ai.apk`, `web-update.zip`, `update.json` and `update.sig` together on the stable GitHub Release selected by `latest`. GitHub's automatic source ZIP is not the OTA bundle.
3. Existing compatible production APKs check/download/verify the OTA, then select a verified update at a safe cold start. A new native host or incompatible model/bridge/schema needs an appropriate signed APK/model release instead.
4. Vercel separately builds/promotes the website under the [PWA release process](PWA_VERSIONING.md#candidate-testing-and-promotion). Promote the exact tested deployment. A GitHub tag/release does not control Vercel promotion.

## Verification and remaining evidence

Follow [Android testing](../testing/ANDROID_TESTING.md), [TESTING.md](../testing/TESTING.md) and the [physical-device checklist](../testing/PHYSICAL_RELIABILITY_CHECKLIST.md). Before publication, require the applicable automated/native checks, recorded physical-device and backup/recovery/OTA interruption/rollback observations, full R03, portable signing-key/password backup, exact-source CI and release approval. Local compilation, mocks and artifact signatures do not establish physical reliability or model accuracy. Preserve pending checks honestly; rebuilding after changed inputs requires affected checks again.
