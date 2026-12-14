# MangoLeaf AI Setup Guide

## Current website and Android setup

The companion PWA runs in phone and desktop browsers. Use it to review the information and Android download flow. The **Android-only APK** runs the scanner in Android WebView and requires Android 8.0 or newer plus a supported, up-to-date WebView. Use the Debug APK and testing backend for development scans. Production and development browser builds leave legacy IndexedDB History in place.

The [current release](docs/versions/PWA_VERSIONING.md#current-repository-snapshot) pairs **Web 0.13.6** with **Production APK 0.1.14** (code 15) and **Model v6.0.0**. The local Debug build is **0.1.14-dev** (code 15). The website and the code 15 APK include the bilingual About guide. To update a code 14 phone, install the matching same-signer APK over the existing app. [OTA sequence 12](docs/versions/history/ANDROID_APK_HISTORY.md#v0136-release) requires host 15.

Use the [working-model Debug build](docs/versions/ANDROID_APK_VERSIONING.md#working-model-debug-build) only for uncommitted model overrides. Host 15 keeps SQLite schema 2 from host 14. Installations still on schema 1 upgrade on first open. Keep the existing installation and its data. Supabase setup stays unchanged. Ordinary Debug builds use the committed model. Use the [Production guide](docs/guides/RUN_PRODUCTION_APK.md) for signing and packaging. Install newer compatible APKs over the same-signer package to preserve local data.

APK Settings contains language and private backup, with diagnostics on Debug/testing. Scans stay on the phone until verified recovery-code setup. Restore requires an explicit source code and copies completed reports while preserving the receiving phone's backup preferences. The current Settings screen has no App updates entry. Native signed OTA checks remain available to compatible Production hosts. See [current architecture](docs/ARCHITECTURE.md) and [backup security](docs/security/SECURITY-AND-SYNC.md).

<details>
<summary>Earlier setup and candidate bookmarks</summary>

<a id="app-updates-removal-candidate-november-17-2026"></a>
<a id="published-snapshot-observed-november-7-2026"></a>
<a id="current-remediation-candidate-november-6-2026"></a>
<a id="current-release-preparation-november-3-2026"></a>
<a id="settings-tools-follow-up-november-2-2026"></a>
<a id="startup-and-backup-ui-follow-up-november-2-2026"></a>
<a id="apk-settings-layout-candidate-november-2-2026"></a>
<a id="restore-copies-and-apk-update-candidate-october-25-2026"></a>
<a id="recovery-code-first-apk-backup-candidate-october-25-2026"></a>
<a id="current-browser-and-apk-behavior-october-24-2026"></a>

See the [archived Android setup snapshots](docs/versions/history/ANDROID_APK_HISTORY.md#archived-android-setup-snapshots).

</details>

## Prerequisites

For Android development on Windows, install **JDK 21**, **Android SDK Platform 36**, **Platform-Tools** (includes ADB) and stable **Build Tools**. Android Studio's SDK Manager can install the SDK components. Use the checked-in Gradle Wrapper. Set `ANDROID_HOME` to the SDK directory if it is outside `%LOCALAPPDATA%\Android\Sdk`. Set `JAVA_HOME` to your JDK if needed. The Windows helpers can use Android Studio's bundled Java runtime when `JAVA_HOME` is unset.

Use VS Code with PowerShell at the repository root. To install either APK, connect one unlocked Android phone with a **USB data cable**, enable **USB debugging** and authorize this computer. A charge-only cable cannot transfer the APK. See [connect a phone](docs/guides/RUN_DEBUG_APK.md#1-connect-one-phone-over-usb) for the connection check.

Use the [separate testing project](docs/versions/ANDROID_APK_VERSIONING.md#separate-testing-project) for development cloud tests. Keep production public settings in `.env.local`; put the testing URL/public key under the same variable names in ignored `.env.testing.local`. `bun run dev` and default `bun run android:bundle` explicitly select testing, including when Bun inherited production variables. The six public production guideline rows were copied with permission on October 21; production reports/photos/users were not copied. Restart the development server after configuration changes.

Development browsers do not scan or upload private reports. Use the Debug APK for local scanning and optional testing-project backup after recovery-code setup. Ordinary APK startup and saved photos do not create a private identity before setup. Existing browser sessions and outboxes are left intact but the website does not start their worker.

Diagnostic logs are available in Debug Settings only. Recording is optional. APK log download opens Android's document picker. The production APK and website have no Diagnostics screen.

- [Bun](https://bun.sh/) **1.4.4** available on the command line. Root `package.json` pins `bun@1.4.4`; both CI jobs read that field through `bun-version-file: package.json`.
- Git and Node.js **24.22.1 or a newer stable 24.x patch** for local tooling; `.node-version` pins the reviewed default. Git for Windows supplies the hook shell.
- `tar` for scanner installation (included with current Windows, macOS, and typical Linux installations)
- A modern browser with IndexedDB, Web Workers, Web Crypto, Canvas, and WebGL support
- A Supabase project for public treatment-guideline downloads and Realtime updates
- Optional: [Cloudflared](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/) available on the command line for `bun run tunnel`

Confirm Bun is installed:

```bash
bun --version
```

Expect `1.4.4`. Use [Bun's installation instructions](https://bun.sh/docs/installation) to install that version if needed, then check again. The `packageManager` field records the project version; it does not replace your installed executable. Keep `bun.lock` unchanged unless intentionally changing dependencies.

### Check and update Node.js

The October 21, 2026 Node security release requires updating the Node executable, even though the main Next.js development/build commands use Bun. Playwright, OTA packaging, archive verification, and the separate video project's `npx` commands use Node. `@types/node` is only a type package and does not patch that executable.

On Windows, install the official **24.22.1 LTS or newer stable 24.x** installer from the [Node 24 security release](https://nodejs.org/en/blog/release/v24.22.1/). Close and reopen VS Code and its terminals after upgrading. Then, from this project folder, run:

```powershell
node --version
bun run security:runtime
```

Both must identify an accepted patched Node 24 runtime. The version file and `package.json` engine requirement describe the policy; they do not install Node. The explicit check rejects an old executable or Bun's reported Node compatibility version. The browser test runner checks its actual Node child before building, and the OTA/archive CLIs check before processing files.

CI reads `.node-version`, enables `check-latest`, and runs the same check before browser tooling. With an exact version file, `check-latest` ensures that selected version is available; it does not automatically advance the pin to future patches. Review and update the version file and engine floor together for later security releases. Vercel manages patches within the selected Node major; verify the actual version in its build log rather than assuming the local pin controls its patch level. See the [dated exposure review](docs/security/DEPENDENCY_SECURITY.md#october-21-2026-nodejs-runtime-security-review).

## Install the project

```bash
git clone https://github.com/RANDAAAALL/mangoleaf-ai.git
cd mangoleaf-ai
bun install --frozen-lockfile
bun run security:install
```

## Dependency security and archived training records

The root app pins Next.js and its ESLint configuration to `16.4.6` for the November 18 security update. `experimental.agentUpgrade: "security"` retains security reminders without automatically upgrading dependencies. `package.json` retains the Browserslist `4.28.7` override introduced by the October 3 review. Use the frozen installation command above to reproduce the committed Bun lockfile selections. The [dependency security review](docs/security/DEPENDENCY_SECURITY.md#november-18-2026-nextjs-1646-security-upgrade) records advisory scope and current audit evidence.

Run `bun run security:dependencies` for an online package-vulnerability audit. This is separate from the credential/history scanner, `bun run security:check`. The November 18 production and full audits still report existing Glob, Zod and Minimatch findings; Next.js is absent from the upgraded audit. Keep unresolved findings visible; a nonzero audit exit is not a scanner malfunction or a reason to add an ignore rule. The dependency security review preserves the original 113-alert inventory, the newer 83-alert inventory, and each dated review's evidence and limits, including the earlier October audit and `braces` observation.

The saved Colab `colab-runtime-snapshot.txt` and V4.4 `training-runtime-snapshot.txt` / `converter-runtime-snapshot.txt` are historical inventories, not supported installation files. Do not pass them to `pip install -r`; their original versions have unresolved advisories. `bun run verify:training-archive` checks their unchanged bytes and archive mappings against the original training ledgers. The [complete alert inventories](docs/security/DEPENDENCY_SECURITY.md) preserve those findings. A new training session requires a separately reviewed, patched environment and compatibility checks.

## Configure environment variables

For a fresh checkout, copy the committed template into separate production and testing files. Skip a copy command when its destination already contains your settings:

```bash
cp .env.example .env.local
cp .env.example .env.testing.local
```

On PowerShell, use:

```powershell
Copy-Item .env.example .env.local
Copy-Item .env.example .env.testing.local
```

Use the production project's public settings in `.env.local` and the pinned testing project's public settings in `.env.testing.local`:

| Variable                               | Required                 | Purpose                                                          |
| -------------------------------------- | ------------------------ | ---------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | For the selected backend | Supabase project API URL.                                        |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | For the selected backend | Browser-safe key for public guidelines and authenticated backup. |

`bun run dev` and default Android bundles explicitly read testing settings; `android:bundle --release` selects production. Variant, host and project checks must agree. These files do not redirect a client to an arbitrary new project. Use the reviewed projects and [Android routing rules](docs/versions/ANDROID_APK_VERSIONING.md#separate-testing-project); never point automated scans at production.

Version labels are not environment variables. The shared web-bundle version comes
from `package.json` through `next.config.ts`; the model label comes from
`modelVersion` in `src/lib/constants.ts`. Website footers show `Web` and the model.
APK footers show the installed Android version and model. If the host version
is unavailable, they show `App` with the bundle version. About always shows
the separate web-bundle version in the APK. See
[PWA versioning](docs/versions/PWA_VERSIONING.md) and [AI model versioning](docs/versions/AI_MODEL_VERSIONING.md).

The committed template uses `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Older projects may keep `NEXT_PUBLIC_SUPABASE_ANON_KEY` as the compatible public-key setting. Configure one browser-safe project key; neither name may contain a secret or service-role key.

`.env.example` keeps only the public variable names and short routing/backup notes. Both APK variants save locally until successful recovery-code setup enables their own backup; public guidelines remain independent. The template adds no new settings. Keep Auth-provider prerequisites and the server-only provisioning gate in the Supabase setup/security instructions below, outside `NEXT_PUBLIC_*` variables.

Do not commit either environment file. Both are covered by `.gitignore`. Anonymous-provider settings and server provisioning flags belong in Supabase, not additional public environment variables.

## Configure Supabase

Public guideline downloads in the production and testing projects use:

- A `public.guidelines` table containing `id`, `disease_name`, `guidelines_en`, and `guidelines_bis`.
- Public SELECT access for published guidance, with RLS enabled and no browser write access.
- The `guidelines` table in the Realtime publication for live INSERT/UPDATE/DELETE notifications.
- The selected project's URL and browser-safe publishable key; never a secret or service-role key.

Android stores reports and guidelines in SQLite and photos in private app files. Both APK variants keep scans/photos local until verified setup of their own recovery code; eligible reports then back up while foreground and connected unless paused. Debug uses testing; Production APK uses production. Websites do not start private backup. Private backup also needs the reviewed `scans` and `android_backup_reports` tables, private `scans` bucket, owner policies, transfer functions and provisioning Edge Function. Supabase must allow anonymous sign-ins and new-user signups; the server-only `ANDROID_BACKUP_PROVISIONING_ENABLED` flag permits first enrollment. Use the [reviewed deployment and preservation instructions](docs/security/SECURITY-AND-SYNC.md), not an ad hoc replacement schema. Existing projects are already initialized; do not recreate them.

The website leaves legacy Dexie/IndexedDB reports and photo Blobs untouched but exposes no History or scanning controls and performs no private backup work. This also applies to development browsers. Browser storage remains subject to browser-managed eviction; the APK does not automatically import those records. Preserve existing cloud resources, users, policies and backups; this interface change authorizes no cleanup.

An installed APK includes its app/model assets and starter guidelines for offline use. The production companion website caches eligible public assets through Serwist. Development and Android builds disable that service worker. Recovery-code creation, enabled backup and explicit APK recovery need a connection, but local diagnosis and saving do not wait for them. Code creation enables backup without an extra confirmation; save the code outside the phone before losing it. Restore merges completed owned cloud reports rather than replacing local History. Unfinished enabled uploads retry on reopening/reconnection. See [runtime and recovery behavior](docs/versions/ANDROID_APK_VERSIONING.md#runtime-and-data-preservation).

When storage prevents saving, the app offers Open History, Retry save, and Discard unsaved result. Retry reuses the completed prediction and same record ID. The unsaved result exists only in memory until local commit; reloading or closing the page loses it. Deleting reports requires the user's explicit choice. Clearing the APK's app data removes its local reports and photos. Restoring completed cloud copies requires an explicit recovery-code action.

Maintain treatment text in `public.guidelines` only. Use the existing IDs `anthracnose`, `bacterial_black_spot`, `bacterial_canker`, `mango_scab`, `sooty_mold`, and `healthy`; Healthy Leaf and Healthy Fruit both read `healthy`. Populate both language fields with nonblank text. The [dated source review](./docs/treatment-guidelines/TREATMENT-GUIDELINES-REVIEW-2026-10-02.md) contains proposed replacements for manual review and entry; it has not applied them to Supabase.

The APK writes accepted guidance updates to SQLite. It seeds an empty store from `android/starter-guidelines.json`; refresh that reviewed build snapshot deliberately with `bun run android:guidelines`. Missing rows or blank selected-language fields display a translated unavailable message. Downloaded updates remain readable offline; changing Supabase does not instantly update an offline device.

## Debug APK shortcuts on Windows

For scanner development, use [Run the Debug APK](docs/guides/RUN_DEBUG_APK.md). It covers wired USB debugging, building from your latest code, reinstalling an existing APK and checking the result. Debug uses `.env.testing.local` and a separate app package.

## Run locally

```bash
bun run dev
```

Open `http://localhost:3000`.

Serwist is disabled in development to prevent stale service-worker caches. Test production caching and offline behavior from a production build served over HTTPS or localhost.

`next.config.ts` also sets `experimental.mcpServer: false`, disabling Next.js's built-in development endpoint at `/_next/mcp`. This removes development project and log access through that endpoint, including when a tunnel is running. It does not configure or disable an agent's separate GitHub MCP connector.

### Optional: temporary link to the local app

Use this option to try the app on a phone or another computer through a temporary internet link. The app still runs on your development computer, which must stay on with both terminals running. For local development on the same computer, use `bun run dev` and open `http://localhost:3000`; the tunnel is optional.

The existing `bun run tunnel` script runs `cloudflared tunnel --url http://localhost:3000`. Install Cloudflared using the prerequisite link above, then confirm it is available:

```bash
cloudflared --version
```

Start the app in one terminal and keep it running:

```bash
# Terminal 1, from the project folder
bun run dev
```

Open another terminal in the same folder:

```bash
# Terminal 2
bun run tunnel
```

Open the printed `trycloudflare.com` link on the other device. The script targets port 3000, so the app must be running on that port. Anyone with the link can access this development server until you stop the tunnel with `Ctrl+C`. Quick Tunnels are temporary development links; see [Cloudflare's guide](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/).

The configured `*.trycloudflare.com` development-origin allowance supports the tunnel's browser requests; it does not authenticate visitors. Disabling the Next.js MCP endpoint does not make the public tunnel private.

Serwist remains disabled when using `bun run dev` through the link. Use a production export for service-worker and offline-caching checks.

## Optional: review the codebase after setup

Open this repository in your AI coding agent, reference `@docs/CODEBASE_REVIEW.md` or attach the [codebase review guide](docs/CODEBASE_REVIEW.md), and write your own initial request. The guide provides the detailed instructions for a read-only review in plain English. The agent asks how to deliver the analysis and whether to create a separate technical Q&A file, with independent format and location choices. Reports saved under `docs/local-ignored-files/` remain ignored by Git.

## Production build

```bash
bun run build
```

This command builds the **website**. The static export in `out/` includes the service worker and model files. Use a static host that serves them from the site root. For an Android installer, choose a guide below.

## Release workflow shortcuts

- [Run a Production APK locally](docs/guides/RUN_PRODUCTION_APK.md) to build, verify and install a signed APK over wired USB. You can stop after testing on the phone.
- [Ship a Production APK](docs/guides/SHIP_PRODUCTION_APK.md) to prepare the corresponding signed web update, check release approval, create and push the approved tag, publish the four files and verify delivery.

Keep the matching receipts and signing material private. See [Android signing and compatibility](docs/versions/ANDROID_APK_VERSIONING.md#production-signing-and-candidate-preparation) and [release policy](docs/versions/PWA_VERSIONING.md#candidate-testing-and-promotion).

## Required pre-commit checks

Run all checks in this order before committing:

```bash
bun run typecheck
bun run lint
bun run build
```

Do not commit until all three commands pass. TypeScript and ESLint run in their own steps; the build separately verifies the static export and Serwist service-worker generation. Next.js 16 does not run ESLint as part of the build.

Husky repeats security, TypeScript, ESLint, and formatting checks automatically when you run `git push`. It does not run `bun run build`, so this full list remains required before committing. Run `bun run format` before these checks when preparing source changes. If the commit hook subsequently reformats source files, rebuild and include the regenerated service worker in a follow-up commit.

## Local security checks and GitHub CI

`bun install` runs the `prepare` script and registers Husky's `.husky/pre-commit` and `.husky/pre-push` hooks in this clone. Every coworker must install dependencies after cloning. `bun run security:install` downloads Gitleaks 8.30.1 from its official GitHub release, verifies the archive's pinned SHA-256 checksum, and installs it under ignored `.tools/`. Supported systems are Windows, macOS, and Linux on x64 or arm64. Installation needs internet access; push checks do not. No Gitleaks account or license key is needed for this direct CLI installation.

Before a commit, Husky runs `bun run format:staged`. The pinned `lint-staged` package passes staged filenames to `prettier --write --ignore-unknown` and stages formatting fixes automatically. Its default backup and handling of partially staged files preserve unstaged edits; a task failure stops the commit. No VSCode extension is required. An installed Prettier extension can use the project's local package and `.prettierrc.json`, so editor formatting follows the same rules as hooks and CI.

Use `bun run format` to format the project manually and `bun run format:check` to check without editing. `.prettierignore` excludes generated output, model assets, notebooks, lockfiles, local-only files, and the separate `video/` project. Source, tooling, workflows, and project Markdown remain included. Line endings use `auto` to accept Windows and Unix checkouts; Git attributes still require LF for hooks. ESLint loads `eslint-config-prettier` last to disable conflicting formatting rules while retaining code-quality checks.

When you push, the hook runs `bun run security:check --pre-push`, `bun run typecheck`, `bun run lint`, then `bun run format:check`. The security check examines tracked file paths and all fetched Git history, including HEAD and the exact commits supplied by Git for the push. It catches credentials and forbidden files even when a later commit deletes them. A missing scanner, incomplete shallow history, scanner error, security finding, type error, lint error, or formatting error stops the push. Ref deletions alone do not upload commits and skip the security scan, but still run typecheck, lint, and formatting checks. Push hooks and CI only check formatting; they never rewrite files. If formatting blocks a push, run `bun run format`, review and commit the fixes, then retry.

The file policy blocks `.env*` except `.env.example`, private-key/container extensions (`.pem`, `.key`, `.p12`, `.pfx`, `.keystore`), SSH private-key filenames, `secrets/` and `confidential/` directories, and the two local-only documents `docs/EMAIL_DISPATCH_WORKFLOW.md` and `docs/MANUSCRIPT_MODIFICATIONS.md`. Ignored, uncommitted `.env.local` files stay on your computer and are not scanned or uploaded. The `.env.example` template remains subject to credential scanning once committed. Other confidential documents need an explicit rule in `tools/check-security.mjs`; the scanner cannot infer business sensitivity.

Useful manual checks:

```bash
bun run security:check
bun run test:tooling
bun run verify:export  # Run after bun run build.
```

Findings show filenames, lines, rules, and commit IDs without credential values. Remove an unpushed secret from every affected local commit before retrying. If a real credential already reached GitHub, revoke or rotate it; deleting its latest file does not remove earlier exposure. Review false positives individually instead of broadly excluding files or history.

The two V6.0.0 review records store the SHA-256 digest of the image review index in a field named `token`. The `generic-api-key` exception in `.gitleaks.toml` matches only that digest in `training/review/decisions.json` and `training/input_manifest.json` under the V6.0.0 evidence folder. [The evidence verifier](tools/verify-v6-evidence.py) recomputes the digest and checks both copies.

The root `.gitleaksignore` contains three audited fingerprints for the public diagnostics localStorage name in commit `88a479d153eaeebc6487774caa9324dd4f18ec62`. They identify only those historical commit/file/rule/line combinations; no directory, file, rule, or history range is excluded. A security regression verifies that the storage-name occurrence can pass while a later synthetic credential at the same path and line still fails without printing its value. Review any future finding separately. This uses the pinned scanner's [finding fingerprints](https://github.com/gitleaks/gitleaks/blob/v8.30.1/README.md#gitleaksignore), not a skipped hook or disabled rule.

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs only for pushes to `master`, including merges. Its `security` job classifies the entire pushed commit range, installs the verified scanner and scans tracked paths/full fetched history for every push. If every changed path ends in `.md` (case-insensitive), no application dependencies, tooling tests or application job are run. Checkout, pinned Bun setup and change classification still run because the scanner needs them. A non-Markdown path anywhere in the pushed commits, including a later reverted code change or either side of a rename, requires full CI. Empty, initial, rewritten or unavailable push ranges also take the full path. This uses Git history rather than a commit-message skip or workflow-wide path filter.

For other pushes, `security` also installs frozen dependencies and runs tooling tests; after it passes, `check` runs the patched Node check, frozen install, typecheck, lint, formatting, webpack build, export verification and core browser suite, saving reports/failure traces for 14 days. The application job is explicitly skipped for a verified Markdown-only push. Both jobs keep read-only repository permission and the root Bun pin; newer pushes cancel unfinished older runs. No video dependencies or training notebooks are executed. The push introducing this workflow/helper is not Markdown-only and requires the full path. Local Husky pre-push checks remain unchanged, including for Markdown-only pushes.

CI sets `HUSKY=0` because it invokes checks directly. The build uses the existing public-client fallback settings and requires no production credentials; it is not a deployment artifact for public guideline access. Production builds still need the public Supabase values described above. App/model version labels remain sourced from code. The workflow does not deploy, change Dependabot settings, or gate an independent hosting deployment. It starts after GitHub receives a push and does not inspect pushes isolated on other branches. Local hooks can be skipped, so keep both layers. The hook deliberately excludes production build and export verification because the build is slower and downloads Google Fonts. CI runs these checks automatically; developers still run the required local build before committing and can run `bun run verify:export` afterward.

Tooling regression tests cover secret/file history checks, export assets, diagnosis lifecycle, local scans, diagnostics retention/privacy, and confidence formatting through controlled inputs. They do not establish real-camera behavior, GPU/device performance, or live Supabase behavior; the isolated browser suite and physical-device evidence have separate scopes.

## Browser tests and reliability

Use Node.js 24.22.1 or a newer stable 24.x patch alongside Bun. Install the pinned browser binaries once after `bun install`:

```bash
bun run security:runtime
node node_modules/@playwright/test/cli.js install chromium firefox
bun run test:e2e
bun run test:report
```

On Linux, include `--with-deps` when installing browsers. `test:e2e` prepares a production export in ignored `.test-app/`, compiles only local mock backend settings, and serves it on `127.0.0.1:4173`. It reuses the export only when input hashes match. It never overwrites the normal `out/` build or manually edits `public/sw.js`. Never deploy `.test-app/`; it contains test backend settings and tooling. Keep port 4173 free and run browser suites one at a time.

Run `bun run test:reliability` explicitly for 30 real predictions per supplied photo and a 30-minute mixed-use session. It defaults to one emulated Chromium phone; select another supported project explicitly to repeat measurements. These long checks are not in Husky or per-push CI. Reports are under ignored `playwright-report/` and `test-results/`; preserve formal evidence before rerunning. See [TESTING.md](docs/testing/TESTING.md) for case IDs, report-only rejection diagnostics, fixture labels, limitations, and the manual physical-device checklist.

To repeat only R03, run `bun run test:reliability:r03` from the intended source checkout. It checks Node and prepares the isolated export before the 30-minute session. Keep the report and input hashes. This shortcut covers only R03.

The core CI suite includes guided-camera, installation-guide, and diagnostics cases. R03 now alternates gallery uploads and synthetic guided-camera captures, including photo review, Retake, stream cleanup, and actual inference. Updating this protocol does not execute it; the October 9 alignment task did not run R03. Physical camera/lens behavior, permission recovery, OS background behavior, and cached offline capture still require recorded phone checks. For manual camera use, open HTTPS or localhost; an ordinary HTTP LAN address cannot provide the live camera API.

For why `.test-app/`, `.tools/`, `playwright-report/`, and `test-results/` appear locally, what creates them, and what happens if you remove them, see [local generated folders](docs/testing/TESTING.md#local-generated-folders).

## Staged releases on Vercel

To review each `master` deployment before it serves users, open Vercel **Settings > Environments > Production > Branch Tracking**, keep `master`, and disable **Auto-assign Custom Production Domains**. Confirm the dashboard setting; these repository changes do not configure Vercel. Builds remain Production/Staged until manually promoted. The previous Current deployment keeps serving the production domain.

Wait for CI and the approved release validation, then promote the exact tested deployment. Staged builds still use Production environment variables and do not create an isolated database. Prepared version labels and documentation may be pushed before approval, but must not claim an unpublished version has shipped. Follow the [release procedure](docs/versions/PWA_VERSIONING.md#candidate-testing-and-promotion) and [v0.9.0 preparation record](docs/versions/history/PWA_RELEASE_HISTORY.md#v090-android-and-cloud-recovery-candidate-october-23-2026). Earlier dated results remain evidence for their original builds. The [October 7 release-status confirmation](docs/versions/history/PWA_RELEASE_HISTORY.md#release-status-confirmation-october-7-2026) preserves its earlier publication and live-version report.

## V6.0.0 model verification

Use the [adopted notebooks](notebooks/non-experiment/v6.0.0/) and [V6.0.0 trial](docs/model-training/non-experiment/v6.0.0/TRIAL_v6_0_0.md) for the eight-class dataset, training method and evaluation. Keep executed notebooks and the original Drive run unchanged. Run `python tools/verify-v6-notebooks.py` and `python tools/verify-v6-evidence.py` from the repository root to verify the archived inputs, model files and saved results. The receipt still uses the original experimental paths. These checks require Python 3.11 or newer and do not start training.

## Threshold-fitting notebook inputs

For threshold-only experiments against the existing Trial 3 model, follow the [v3.1 Colab upload checklist](docs/model-training/experiment/v3.1/THRESHOLD_FITTING_v3_1.md). It requires the original calibrated `.keras` model and `resume_info.json`, the existing `val/` and `test/` class folders, and the OOD image collection. The root Bun dependencies do not execute this Python notebook. It writes candidate results into a separate Drive folder; application deployment remains a separate step.

## Background-replacement training experiment

For the paired retraining experiment, use the [v3.1 preparation and Colab guide](docs/model-training/experiment/v3.1/TRIAL_v3_1.md). Training needs the original `train/`, `val/`, and `test/` split, the reserved OOD collection, and a separate pool of replacement-background photos. Cutouts are generated automatically in Colab and reviewed before training. The companion v3.2 fitting notebook consumes both newly calibrated models and freezes both threshold selections before evaluation. The original threshold-only v3.1 notebook remains for the old Trial 3 weights.

The [v3.2 paired threshold guide](docs/model-training/experiment/v3.2/TRIAL_v3_2.md) documents that workflow separately. Experiment documentation follows notebook versions; these directories do not announce deployed model versions.

For the seven-class experiment with separate background and localized-lighting arms, follow the original [V4.1 Colab guide](docs/model-training/experiment/v4.1/TRIAL_v4_1.md) or the completed, step-by-step [V4.1.1 reproduction guide](docs/model-training/experiment/v4.1.1/TRIAL_v4_1_1.md). Both use the verified V4 split and existing background photos. The 32-photo OOD folder was new for V4.1 but reused in V4.1.1, so it is no longer independent evidence. Review masks and lighting previews before training; finish all four arms before threshold fitting. Colab notebooks saved separate Drive runs; the V4.1.1 Background bundle is preserved in an ignored backup for local rollback, not a deployed model.

For the completed **V4.2.0 two-model experiment**, follow the [leaf/fruit Colab guide and evidence report](docs/model-training/experiment/v4.2.0/TRIAL_v4_2_0.md). It uses the same source folders and preserved split, with Bacterial Canker assigned to the leaf group. If reproducing it, run each training notebook, then its matching threshold notebook, then return to the training notebook's saved-result figure steps. Check the actual Google Drive contents before starting. The local two-model app trial has ended; its files are preserved in ignored `.tools/model-backups/v4.2.0-dual-experiment-20260929/`. **Only leaf had a feasible fitted candidate**; neither model was deployed or released.

<a id="v450-outlier-exposure-notebook-setup"></a>

The earlier V4.5.0 Colab setup is in the [model history](docs/versions/history/AI_MODEL_HISTORY.md#v450-outlier-exposure-notebook-setup). The previous published model has a separate [V5.1.0 reproduction record](docs/model-training/non-experiment/v5.1.0/TRIAL_v5_1_0.md#colab-reproduction-and-recovery-notes).

## Phone diagnostics and stalled operations

Diagnostics was originally introduced in About in v0.7.0. Current source exposes the viewer only in Debug/testing, under Settings > Diagnostic logs; Production and public websites have no diagnostic viewer. It needs no account, backend table, or new environment setting, and works offline after the Debug app is available. Recording is off by default. Enable **Record diagnostic events** before reproducing a problem; the choice is remembered when localStorage works. Unchecking stops new events without clearing earlier history. Earlier actions performed while recording was off cannot be recovered.

Use **View logs** in Debug Settings > Diagnostic logs to inspect, copy, download a `.txt` file, or clear diagnostic history. If clipboard permission fails, select and copy the visible text manually. This is one shared recorder, not separate logs for each modal. Events remain when a modal closes or the user changes tabs; no log controls are added to scan, result, or deletion dialogs. Clearing diagnostic logs does not delete SQLite scan records, private photos, or guidelines.

The recorder keeps at most 200 recent events and a serialized UTF-8 payload of 64 KiB, removing the oldest entries as needed. Logs and the preference use localStorage key `mangoleaf-diagnostics-v1`, separate from `MangoLeafDB`. Writes are grouped behind a 250 ms timer, with a best-effort flush when the page hides or exits; the opt-in choice is written immediately. localStorage is synchronous when the write runs. A denied or failed write produces the memory-only warning rather than failing a scan or deletion. Reload survival is best effort: a frozen/terminated browser can lose recent unwritten entries, storage clearing or eviction removes the saved log, and memory-only history disappears when the page session ends. Copy or download evidence before further attempts rotate it out.

Logs contain controlled technical event names, timestamps, operation/stage durations and counts, connectivity/visibility, app/model labels, browser family/version and OS family, backend/texture precision, and known error names. They do not collect photos, original filenames, hashes, report/device/guest IDs, diagnosis classes/confidence tables, raw error messages/stacks, credentials, full user-agent strings, or page/request URLs. There is no automatic log upload or console interception. Copy/download is an explicit local export; share it deliberately with the maintainer.

### Recover and preserve evidence

1. Enable recording in Debug Settings > Diagnostic logs before testing. Note the exact Debug APK, phone and WebView versions; the export does not reliably identify an exact phone model or OS version.
2. If Run AI Diagnosis is faded, repeated tapping cannot activate it. Close photo review with X if possible, then download the logs. Readiness events can distinguish an unfinished photo check from an unavailable model; disabled-button taps themselves are not recorded.
3. If analysis starts, the existing analysis stage has a 60-second recovery deadline. This is not a completion guarantee: blocking browser/GPU work or a backgrounded page can delay timers. Use Cancel or the error's Reload action if available.
4. If analysis or deletion remains stuck and controls do not respond, fully close and reopen the Debug APK. The deletion dialog waits for the storage operation without an automatic timeout. A blocking modal or frozen WebView can prevent opening Settings to read the logs.
5. Open Debug Settings > Diagnostic logs and download the retained logs before retrying. Check History first: a save or deletion may have committed even when its screen did not advance. An unsaved scan draft is lost on reload. Do not clear site data or uninstall as a troubleshooting shortcut, because local reports/photos and logs can be erased.

A started event without a completion narrows the last observed step; it does not prove a specific GPU driver, precision setting, IndexedDB bug, or exact cause. Reopening is temporary recovery, not a fix supplied by diagnostics. Browser automation and controlled failure checks do not substitute for the [physical-device evidence record](docs/testing/PHYSICAL_RELIABILITY_CHECKLIST.md).

V6.0.0 always rejects a winning Unknown. A winning mango class requires a raw score of at least 0.85. At or above 85%, a rejected V6 report displays **Not A Mango Class** without a percentage. Below 85%, the badge displays **Uncertain / Unrecognized** with the percentage. The previous APK 0.1.12 with V5.1.0 used a 0.70 cutoff.

The classifier uses 16-bit WebGL textures. New reports retain the raw winning score. Visible percentages round down to at most one decimal and omit a trailing `.0`. For example, 84.99% displays as `84.9%`. Old reports retain their saved precision. Only an exact file and model match can reuse a result.

## Common setup issues

Keep the five matching files from the selected model together in `public/model/`. The standard APK build uses the committed model bundle. Follow the [model replacement checklist](docs/versions/AI_MODEL_VERSIONING.md#model-replacement-checklist) for a model change. Rebuild the app after changing its bundled assets.

- If a push reports a missing scanner, run `bun run security:install`. If the hook cannot find Bun, make Bun available to the terminal or Git GUI's PATH and restart that application.
- For a shallow clone, run `git fetch --unshallow` before scanning. If hooks were not registered during dependency installation, run `bun run prepare` and confirm `git config --get core.hooksPath` prints `.husky/_`.
- Scan reports save locally. For a storage-full warning, delete chosen History reports and retry saving before closing the APK.
- If guidelines do not update, verify the `guidelines` table, select policy, and Realtime publication.
- If the model does not load, confirm `public/model/model.json` and all referenced weight shards are present.
- If offline behavior seems stale during development, test a fresh production build because the service worker is intentionally disabled by `next dev`.

<a id="v450-completed-local-candidate-test-october-12-2026"></a>

See the [archived October 12 V4.5.0 candidate](docs/versions/history/AI_MODEL_HISTORY.md#v450-completed-local-candidate-test-october-12-2026).
