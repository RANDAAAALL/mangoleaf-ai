# MangoLeaf AI Architecture

## System overview

MangoLeaf AI has two delivery targets built from a shared React and TypeScript codebase. The companion PWA serves Home, About, and Android installation guidance in production and development browsers. The Android-only APK packages the PWA-based scanner interface and opens it in Android WebView through a native Java host. The packaged interface, model, and starter guidelines support offline use after installation.

The diagram shows the **repository model, MobileNetV3-Large V6.0.0**. TensorFlow.js runs inference on the phone. A scan can finish offline. SQLite stores reports and guidelines, and private app files hold photos. Public guidance and optional private backup use separate Supabase flows.

![MangoLeaf AI system overview showing Android WebView running V6.0.0 locally, the companion website, SQLite, private photos, public guidance and optional backup](diagrams/mangoleaf-architecture-v6-0-0.svg)

The [website and published Android APK](versions/PWA_VERSIONING.md#current-repository-snapshot) both use Web 0.13.6. APK 0.1.14 (code 15) includes V6.0.0, bridge 1 and SQLite schema 2. [Signed OTA sequence 12](versions/history/ANDROID_APK_HISTORY.md#v0136-release) targets host 15 only. Code 14 uses the same model and database schema with an earlier web bundle. The [earlier diagram](diagrams/mangoleaf-architecture-v5-1-0.svg) shows V5.1.0 in APK 0.1.12.

## Application layers

### App shell and orchestration

[src/app/page.tsx](../src/app/page.tsx) chooses the entry from the compiled Android target. [BrowserLanding](../src/components/layout/browser-landing.tsx) renders the public website at every viewport. The APK mounts [Application](../src/components/layout/application.tsx), which coordinates startup, model readiness, photo review, scan state, and local storage. Viewport and browser identity can change website presentation or installation guidance. The build target controls access to the scanner.

The Java host serves the installed or verified bundled files at a trusted local address using AndroidX WebKit. The native bridge accepts messages from the trusted main frame. It exposes narrow operations for storage, camera permissions, connectivity, and other platform functions. When the required bridge is unavailable, the Android build stops with an error. IndexedDB remains a legacy browser store and a compatibility fixture for isolated tests. Current website and APK builds leave existing browser scan data in place.

### Connectivity in Android WebView

The Java host observes the active default network through Android's `ConnectivityManager` and sends its status to the web interface over the trusted bridge. The APK uses Android's `NET_CAPABILITY_VALIDATED` status to decide when to attempt online features such as guidance refresh and enabled backup. The status is a connectivity hint. Each request still has its own success or failure. The browser build takes its connectivity hint from `navigator.onLine`. [Android network monitor](../android/app/src/main/java/com/mangoleaf/ai/NetworkMonitor.java) ? [Shared connection code](../src/lib/native-bridge.ts)

### User interface

Both targets render the same About page in English and Bisaya. Its scan guide reads the confidence threshold from `src/lib/model-policy.ts` and uses the same rejection labels as the scan badges. Only models with an Unknown class include the **Not A Mango Class** explanation. Reading the guide requires no photo, inference or network request.

The APK has Home, About, Scan, History, and Settings. Settings offers language and private backup in both variants. Debug/testing also offers Diagnostic logs. App updates and its restart card were removed from current Settings. About identifies the active web bundle and model. The shared footer uses the build target to choose its label. The website shows `Web` and the model. Android shows `Android APK` with the installed host version and model. Until a valid host version is available, Android shows `App` with the active bundle version and model.

Phone websites use a centered header and a bottom navigation bar with Home, About, Open or install, and the current language. Wider website layouts put navigation in the header. Website pages present project and APK download information. Scanning, History, Diagnostic logs, and private backup are APK functions.

<a id="guided-camera-capture"></a>

### Guided live camera

The guided preview shows a centered square. The app copies one centered square from the video frame using the shorter frame dimension. It stops the stream and encodes the square as a JPEG in a cancellable worker. A compatibility path encodes the same crop when the worker is unavailable or fails. Closing or backgrounding the camera cancels pending work. The native host distinguishes its permission prompt from a real background transition.

Camera and gallery images share photo review and exact-file duplicate checks. Gallery uploads enter review without the camera's square crop. The user selects **Run AI Diagnosis** to classify a new image. [Camera hook](../src/hooks/useGuidedCamera.ts)

### Installation guide

The public website displays Android installation instructions and a desktop QR code. A positive related-app result on a supported Android browser can open the fixed native package through a user-tapped intent. Otherwise the same action opens the guide. The native launch entry only brings the app forward. It ignores URI data and extras.

The download page validates the public release tag and expected APK asset. It shows a native version only when the published asset carries a valid APK version label. The production website uses a fixed-repository HTTPS APK rewrite and provides an exact-release fallback. A newer compatible same-signer installer updates the existing app in place. [Android release and download guide](versions/ANDROID_APK_VERSIONING.md#website-open-or-install)

### Presentation helpers

Shared translations provide English and Bisaya for browser and Android interfaces. The UI presents the seven supported outcomes as five disease classes, Healthy Leaf, and Healthy Fruit. Unknown is an eighth model output that triggers a rejection. It has no treatment page. Guidance availability is checked for each language independently.

### On-device AI pipeline

The APK includes the TensorFlow.js graph, three binary weight shards, and model configuration under [public/model](../public/model/). [Classifier](../src/lib/classifier.ts) loads and warms the graph locally in WebView. It prepares a 224 × 224 RGB input using the model's expected pixel range and built-in rescaling, then selects the highest calibrated class score.

The [previous V5.1.0 baseline](model-training/non-experiment/v5.1.0/TRIAL_v5_1_0.md) has seven outputs and uses a 70% cutoff. The following rules describe the adopted repository model.

The [adopted V6.0.0 model](model-training/non-experiment/v6.0.0/TRIAL_v6_0_0.md) keeps the seven mango classes in their original order. The eighth output is Unknown. The [decision rule](../src/lib/model-policy.ts) uses the highest unrounded score. If Unknown wins, the app never substitutes a lower-ranked mango class.

| Highest-scoring class | Score         | Result in Recent scans, History and Details                    |
| --------------------- | ------------- | -------------------------------------------------------------- |
| Any mango class       | 85% or higher | Accept the class and display its score                         |
| Unknown               | 85% or higher | Reject and display **Not A Mango Class** without a percentage  |
| Any class             | Below 85%     | Reject and display **Uncertain / Unrecognized** with the score |

Both rejection paths save the existing uncertain label and raw winning score. The [badge](../src/lib/scan-badge.ts) uses the saved model version and score to distinguish them. Both badges use the same gray style. Only fresh Debug results show all eight class probabilities.

Resubmitting a photo saved under `v6.0.0-experiment` or V5.1.0 triggers fresh inference under `v6.0.0`. Earlier reports stay readable.

The model's class list travels with the staged constants. Initialization checks available configuration against that list and the decision rule. It checks the output count and probabilities during warmup and prediction. The graph already includes temperature scaling. The [standard Debug build](guides/RUN_DEBUG_APK.md) uses committed model files. The [working-model procedure](versions/ANDROID_APK_VERSIONING.md#working-model-debug-build) covers intentional overrides.

#### Diagnosis recovery

Photo preparation, inference, compression for storage, and local saving have separate recovery deadlines of 20, 60, 20, and 15 seconds. Cancellation or a deadline stops the interface from awaiting that operation. A GPU read or native write already underway can still settle. An unfinished GPU inference blocks overlapping inference, and a scan already committed remains visible in History. [Stage handling](../src/lib/diagnosis-step.ts) ? [Recovery evidence and limits](PERFORMANCE.md#211-diagnosis-stage-deadlines-and-recovery-october-13-2026)

### Local persistence

The native bridge writes report metadata and current guidance to SQLite and stores compressed photos in the application's private file directory. A new scan can save offline before any backup is configured. The application hashes the selected image bytes before inference. It can reopen a matching visible scan only when its saved model version equals the active one. Older results remain in History and can be superseded by a new diagnosis when the image is submitted again.

Storage-full recovery can hold the completed result in memory while the user frees space. A retry uses the completed prediction. The existing app database and photos stay outside replaceable web bundle directories.

### Scan-card photo display

In the checkout candidate, [useScanPage](../src/hooks/useScanPage.ts) requests one view at a time. [ReportHistory](../android/app/src/main/java/com/mangoleaf/ai/ReportHistory.java) orders visible records by newest update and breaks ties by ID. Below 768 CSS pixels, Home requests one scan and History requests four per page. Wider layouts request four and six respectively. SQLite applies search and category filters before limiting the page. Counts cover the whole search and each category. Selection mode can request matching IDs across pages. After save, restore or deletion, the view refreshes and an invalid page moves to the last available page.

During a History page turn, the WebView keeps the displayed cards, counts and page number together until the requested SQLite page arrives. History ignores additional page taps until that read finishes. A different screen, search or category starts its own query and cannot display the old query's preview. Only the current reply can adjust the page after deletion. A failed read offers Retry for the requested page.

[ScanHistoryList](../src/components/scan/scan-history-list.tsx) keeps the confirmation dialog busy through both the local delete and the replacement page read. The confirmed IDs stay fixed. A successful write starts a fresh request with the same search, category and page size. An identical native page read already in progress can be shared. The old page stays behind the dialog until the current request finishes, including any adjustment after the last page disappears. A failed write keeps the selection available for retry. A failed read after a successful write offers only a page reload. Cloud deletion retries run separately.

SQLite schema 2 adds a lowercase disease name and a partial index for visible reports. The in-place upgrade reads existing report JSON in batches of 128 within one transaction. Hidden rows remain hidden. The upgrade preserves original report JSON, private photos, deletion records, settings and backup ownership. The separate backup and restore paths still have access to all eligible reports, regardless of the displayed page. No hosted migration is needed.

History pages carry metadata and validated private photo references. Mounted cards and details request their photos through the native private photo handler. Missing files retain their metadata and show a placeholder. Backup hydrates only reports it is processing, and historical cloud URLs are excluded from the display path. Report, guideline, and compatibility notifications are scoped so a guidance refresh does not start History or backup work.

### Synchronization

Public guidelines use their own HTTP and Realtime connection. The APK seeds an empty local guideline store from bundled starter data, keeps accepted guidance in SQLite, and refreshes when connected. Ordering checks protect newer Realtime updates from older HTTP snapshots. Local diagnosis and storage can operate without this connection.

Both APK variants stay local until verified receiving-code setup. Eligible reports can upload when the app is active, connected, and backup is enabled. Supabase stores scan rows and manifests separately from private photo objects. Auth and row-level security scope access to the verified owner. Debug uses the testing project and Production uses the production project.

Restore uses the entered recovery code as a temporary source reader and copies completed reports into local History. The receiver keeps its own code, owner, and Pause setting, or establishes its own code after source verification. The restore reader cannot upload or delete on the source's behalf. Pausing stops uploads. Confirmed deletion jobs remain scoped to the receiver's connected backup and can retry independently after reconnection. Separate device copies can remain. [Security and sync](security/SECURITY-AND-SYNC.md)

### Optional local diagnostics

The Debug APK Settings view can record bounded, opt-in technical events. The recorder excludes credentials, photo content, report identifiers, and prediction data. Debug fresh-result probability rows are temporary and separate from diagnostics, History, and backup. The public website and Production APK keep those development views off. [Performance and diagnostics](PERFORMANCE.md) · [Android checks](testing/ANDROID_TESTING.md)

### PWA and offline caching

The production website uses a manifest and Serwist for eligible static assets. Installer and release metadata requests use the network. Development and Android builds disable Serwist. The installed APK loads local assets through Android WebView whether or not the public site is reachable. The device can access locally saved scans, photos, and available guidance offline.

### Static assets

`public/model/` holds the active model files. `public/images/` contains application icons. Generated exports and service-worker outputs come from the normal build commands.

<a id="earlier-system-diagrams"></a>

[docs/diagrams](diagrams/) holds the [current system overview](diagrams/mangoleaf-architecture-v6-0-0.svg) and earlier diagrams. The overview is a documentation asset and stays outside the website export and APK bundle. The [V4.5.0 overview](diagrams/system-overview.svg) has an editable [Mermaid source](diagrams/system-overview.mmd). The [legacy browser cloud-sync diagram](diagrams/legacy-cloud-sync.svg) depicts the earlier storage design.

## Data flow for a scan

1. The user takes a photo or selects one already on the phone, then reviews it.
2. The app checks for an eligible exact-file match and offers to reopen the saved result if available.
3. TensorFlow.js runs the packaged model in WebView. The app looks up local guidance for an accepted condition. A rejected scan offers retake guidance.
4. The native bridge saves the report to SQLite and the photo to a private file. The app shows the result and History can read the committed record.
5. Eligible reports can be copied to private backup after verified setup while the app is active and connected. Public guidance refreshes independently.

## Build and deployment constraints

The website is a static export. The production site and GitHub Releases publish independently. Android builds package an isolated static export and the Java host. Production includes the trust configuration for compatible signed web updates. Debug uses a separate package and backend, with production OTA disabled.

The native updater can stage a verified compatible web bundle while the current APK is running and select it on a cold process start. A health check supports fallback if the updated bundle fails startup. APK or signing identity changes go through Android's package installer. SQLite, private photos, and credentials stay outside web bundles. [Android versioning](versions/ANDROID_APK_VERSIONING.md) · [Website release procedure](versions/PWA_VERSIONING.md)

### Local checks and continuous integration

Bun runs project tooling. The Node security check verifies the actual Node executable used by eligible developer tools. The production build emits static files. The development server disables its Next.js MCP endpoint, and the optional tunnel exposes only the server the developer starts. [Setup](../SETUP.md)

The scanner test harness exists only in isolated builds. Website cases exercise the public pages. Browser fixtures and automated checks cover selected paths, while APK behavior needs device checks on the identified build. The normal release process keeps CI, exact-artifact validation, and production promotion distinct. [Testing and reliability](testing/TESTING.md) · [Physical reliability checklist](testing/PHYSICAL_RELIABILITY_CHECKLIST.md)

## Test and release boundaries

The [current release snapshot](versions/PWA_VERSIONING.md#current-repository-snapshot) separates the checkout, published APK, and observed website. [Dated Android checks](testing/ANDROID_TESTING.md) retain their exact build and evidence. The V5.1.0 and V6.0.0 trials report separate results for the same 408 mango and 995 unsupported photos. They do not measure every APK, phone, or field condition.

## Project structure

### Application and Android host

| Path                                                                                                                                                                                                 | Responsibility                                                                                                   |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| [src/app](../src/app/)                                                                                                                                                                               | Next.js routes and metadata. [page.tsx](../src/app/page.tsx) chooses the website or APK entry.                   |
| [src/components/layout](../src/components/layout/)                                                                                                                                                   | Website landing shell, APK application shell, navigation, and startup UI                                         |
| [src/components/scan](../src/components/scan/), [src/components/modal](../src/components/modal/), [src/components/tab](../src/components/tab/), and [src/components/brand](../src/components/brand/) | Camera and scan views, dialogs, app screens, and shared identity assets                                          |
| [src/hooks](../src/hooks/)                                                                                                                                                                           | Camera, settings navigation, connectivity, diagnostics, and storage observation                                  |
| [src/lib](../src/lib/)                                                                                                                                                                               | Classifier, native bridge and storage adapters, backup and guidance services, and translations                   |
| [src/sw.ts](../src/sw.ts) and [public/sw.js](../public/sw.js)                                                                                                                                        | Website service-worker source and generated output                                                               |
| [public/model](../public/model/) and [public/images](../public/images/)                                                                                                                              | Adopted TensorFlow.js bundle and application icons                                                               |
| [android/app/src/main](../android/app/src/main/)                                                                                                                                                     | Java WebView host, Android resources, SQLite and private photo files, network monitoring, and native update code |
| [android](../android/)                                                                                                                                                                               | Gradle project, Android build settings, and [offline starter guidance](../android/starter-guidelines.json)       |
| [supabase/functions](../supabase/functions/) and [supabase/sql](../supabase/sql/)                                                                                                                    | Backup provisioning function and reviewed schema, policy, and verification scripts                               |
| [tools](../tools/), [tools/e2e](../tools/e2e/), and [CI workflow](../.github/workflows/ci.yml)                                                                                                       | Build and release tooling, isolated browser checks, and CI jobs                                                  |
| [video](../video/)                                                                                                                                                                                   | Separate walkthrough video project                                                                               |

### Documentation and research

| Path                                                                              | Responsibility                                                                                                                                               |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [docs/PROGRESS.md](PROGRESS.md)                                                   | Dated milestones, pending work and links to supporting records.                                                                                              |
| [docs/guides](guides/)                                                            | Windows walkthroughs for installing Debug and Production APKs over USB and shipping a signed release.                                                        |
| [docs/testing](testing/) and [docs/PERFORMANCE.md](PERFORMANCE.md)                | Test procedures, device checklists, dated validation and performance evidence                                                                                |
| [docs/security](security/) and [docs/treatment-guidelines](treatment-guidelines/) | Dependency and cloud security records, treatment literature, and bilingual guidance reviews                                                                  |
| [docs/versions](versions/) and [docs/versions/history](versions/history/)         | Current version rules and dated website, APK, and model records                                                                                              |
| [V6.0.0 notebooks](../notebooks/non-experiment/v6.0.0/)                           | [Adopted model and evaluation](model-training/non-experiment/v6.0.0/TRIAL_v6_0_0.md) with preserved run outputs, adoption receipt and rollback instructions. |
| [docs/model-training](model-training/) and [notebooks](../notebooks/)             | Model trials, evaluation evidence, reproducible notebooks, and research workflows. Both use `experiment/` and `non-experiment/` directories.                 |
| [docs/diagrams](diagrams/)                                                        | Current system overview, historical diagrams and editable Mermaid source                                                                                     |

See [local generated folders](testing/TESTING.md#local-generated-folders) for build and test outputs.

## Naming and organization conventions

Repository-wide naming, layout, testing, and documentation rules live in [AGENTS.md](../AGENTS.md). Keep this guide focused on current architecture. Record dated changes in the [version histories](versions/history/), [security history](security/SECURITY-AND-SYNC-HISTORY.md), or the relevant testing and performance records.

## Earlier architecture records

<details>
<summary>Historical section bookmarks</summary>

The [earlier architecture guide](https://github.com/RANDAAAALL/mangoleaf-ai/blob/65602424c4867f970483695a493e23bcd94514d6/docs/ARCHITECTURE.md) preserves the original dated write-ups and full project tree. The links below lead to related records in the current documentation.

<a id="app-updates-removal-november-17-2026-unreleased"></a>

- [App updates removal (November 17, 2026; unreleased)](versions/history/ANDROID_APK_HISTORY.md#apk-v0112code-13-app-updates-removal-candidate-november-17-2026)

<a id="settings-only-updates-and-browser-guide-november-10-2026-unreleased"></a>

- [Settings-only updates and browser guide (November 10, 2026; unreleased)](versions/history/ANDROID_APK_HISTORY.md#apk-v0111code-12-settings-and-download-candidate-november-10-2026)

<a id="published-artifact-follow-up-november-7-2026"></a>

- [Published artifact follow-up (November 7, 2026)](versions/history/ANDROID_APK_HISTORY.md#apk-v0110code-11-published-artifact-and-fresh-qa-november-7-2026)

<a id="qa-remediation-candidate-november-6-2026"></a>

- [QA remediation candidate (November 6, 2026)](versions/history/ANDROID_APK_HISTORY.md#apk-v0110code-11-qa-remediation-candidate-november-6-2026)

<a id="v510-adoption-and-0130-release-preparation-november-3-2026"></a>

- [V5.1.0 adoption and 0.13.0 release preparation (November 3, 2026)](versions/history/AI_MODEL_HISTORY.md#v510-repository-adoption-november-3-2026)

<a id="debug-probability-details-and-android-downloads-november-3-2026"></a>

- [Debug probability details and Android downloads (November 3, 2026)](testing/ANDROID_TESTING.md#debug-probability-details-and-download-policy-november-3-2026)

<a id="settings-controller-audit-november-3-2026"></a>

- [Settings controller audit (November 3, 2026)](PERFORMANCE.md#settings-status-and-feedback-audit-november-3-2026)

<a id="settings-tools-and-code-feedback-november-2-2026"></a>

- [Settings tools and code feedback (November 2, 2026)](testing/ANDROID_TESTING.md#settings-tools-and-code-feedback-november-2-2026)

<a id="startup-and-backup-follow-up-november-2-2026"></a>

- [Startup and backup follow-up (November 2, 2026)](versions/history/ANDROID_APK_HISTORY.md#apk-v019code-10-startup-and-backup-candidate-november-2-2026)

<a id="apk-settings-and-private-backup-layout-november-2-2026"></a>

- [APK Settings and private backup layout (November 2, 2026)](versions/history/ANDROID_APK_HISTORY.md#apk-settings-layout-candidate-november-2-2026)

<a id="v510-experimental-training-and-local-debug-override-november-1-2026"></a>

- [V5.1.0 experimental training and local Debug override (November 1, 2026)](versions/history/AI_MODEL_HISTORY.md#v510-fresh-training-and-local-debug-candidate-november-1-2026)

<a id="history-display-follow-up-october-26-2026"></a>

- [History display follow-up (October 26, 2026)](PERFORMANCE.md#history-photo-loading-and-scoped-refreshes-october-26-2026)

<a id="native-apk-updater-candidate-october-26-2026"></a>

- [Native APK updater candidate (October 26, 2026)](PERFORMANCE.md#browser-free-apk-download-october-26-2026)

<a id="separate-backup-restore-and-apk-discovery-candidate-october-25-2026"></a>

- [Separate-backup restore and APK discovery candidate (October 25, 2026)](versions/history/ANDROID_APK_HISTORY.md#apk-v018code-9-restore-copy-candidate-october-25-2026)

<a id="recovery-code-first-private-backup-candidate-october-25-2026"></a>

- [Recovery-code-first private backup candidate (October 25, 2026)](security/SECURITY-AND-SYNC-HISTORY.md#recovery-code-first-client-candidate-october-25-2026)

<a id="native-branding-and-apk-delivery-october-24-2026"></a>

- [Native branding and APK delivery (October 24, 2026)](versions/history/ANDROID_APK_HISTORY.md#icon-and-apk-download-follow-up-october-24-2026)

<a id="browser-landing-boundary-october-24-2026"></a>

- [Browser landing boundary (October 24, 2026)](versions/history/ANDROID_APK_HISTORY.md#browser-companion-change-october-24-2026)

<a id="storage-and-lifecycle-audit-october-23-2026"></a>

- [Storage and lifecycle audit (October 23, 2026)](PERFORMANCE.md#implementation-audit-october-23-2026)

<a id="website-launch-and-installation-hints-october-22-2026"></a>

- [Website launch and installation hints (October 22, 2026)](versions/history/ANDROID_APK_HISTORY.md#website-open-or-install-october-22-2026)

<a id="automatic-native-backup-and-verified-update-offers-october-22-2026"></a>

- [Automatic native backup and verified update offers (October 22, 2026)](versions/history/ANDROID_APK_HISTORY.md#automatic-production-backup-and-update-prompt-october-22-2026)

<a id="production-apk-and-release-assets-october-22-2026"></a>

- [Production APK and release assets (October 22, 2026)](versions/history/ANDROID_APK_HISTORY.md#production-apk-preparation-october-22-2026)

<a id="camera-permission-lifecycle-and-website-app-opening-october-21-2026"></a>

- [Camera permission lifecycle and website app opening (October 21, 2026)](versions/history/ANDROID_APK_HISTORY.md#camera-permission-capture-and-installed-app-opening-october-21-2026)

<a id="automatic-testing-ownership-and-recovery-october-21-2026"></a>

- [Automatic testing ownership and recovery (October 21, 2026)](security/SECURITY-AND-SYNC-HISTORY.md#automatic-testing-ownership-and-cleanup-october-21-2026)

<a id="android-system-bar-layout-october-21-2026"></a>

- [Android system-bar layout (October 21, 2026)](versions/history/ANDROID_APK_HISTORY.md#system-bars-and-web-viewport-october-21-2026)

<a id="synchronized-history-deletion-october-21-2026"></a>

- [Synchronized History deletion (October 21, 2026)](security/SECURITY-AND-SYNC-HISTORY.md#confirmed-history-deletion-october-21-2026)

<a id="android-only-mobile-platform-october-21-2026"></a>

- [Android-only mobile platform (October 21, 2026)](testing/ANDROID_TESTING.md#october-21-2026-android-only-target-follow-up)

<a id="development-cloud-routing-october-21-2026"></a>

- [Development cloud routing (October 21, 2026)](versions/history/ANDROID_APK_HISTORY.md#development-and-production-routing-october-21-2026)

<a id="java-android-and-recovery-candidate-october-20-2026"></a>

- [Java Android and recovery candidate (October 20, 2026)](versions/history/PWA_RELEASE_HISTORY.md#android-host-implementation-candidate-october-20-2026)

<a id="square-camera-release-candidate-v080-october-19-2026"></a>

- [Square-camera release candidate (v0.8.0, October 19, 2026)](versions/history/PWA_RELEASE_HISTORY.md#v080-square-camera-prepared-release-october-19-2026)

<a id="local-v5-candidate-override-october-19-2026"></a>

- [Local V5 candidate override (October 19, 2026)](versions/history/AI_MODEL_HISTORY.md#local-candidate-test-v500-october-19-2026)

<a id="current-model-and-local-only-storage-architecture-october-16-2026"></a>
<a id="current-model-and-local-only-storage-architecture-october-17-2026"></a>

- [Current model and local-only storage architecture (October 17, 2026)](versions/history/AI_MODEL_HISTORY.md#current-adopted-model-v450-october-16-2026)

<a id="v500-experimental-training-workflow-prepared-october-15-2026"></a>

- [V5.0.0 experimental training workflow prepared (October 15, 2026)](versions/history/AI_MODEL_HISTORY.md#v500-oe-fine-tuning-workflow-prepared-october-15-2026)

<a id="local-only-history-candidate-october-15-2026"></a>

- [Local-only History candidate (October 15, 2026)](versions/history/PWA_RELEASE_HISTORY.md#local-only-history-candidate-october-15-2026)

<a id="diagnosis-recovery-october-13-2026"></a>

- [Diagnosis recovery (October 13, 2026)](PERFORMANCE.md#211-diagnosis-stage-deadlines-and-recovery-october-13-2026)

<a id="optional-local-diagnostics-october-17-2026"></a>

- [Optional local diagnostics (October 17, 2026)](PERFORMANCE.md#local-diagnostics-and-raw-confidence-prepared-v070-october-17-2026)

</details>
