# Cloud security SQL explained in plain English

The [current security guide](../../docs/security/SECURITY-AND-SYNC.md#current-client-behavior) describes the Android-only backup workflow, verified ownership, and separation between Production and testing. These scripts are maintainer references for database review and preservation.

<details>
<summary>Earlier rollout and client records</summary>

**October 25, 2026 client candidate:** both APK variants now keep scans/photos local until successful recovery-code setup. Code creation enables foreground/online backup without an additional saved-code checkbox; existing owners, existing-code pause choices and deletion jobs remain preserved. Creating a new code is explicit enablement even after an older no-code pause; connecting an existing code does not override its deliberate pause. This changes client transfer eligibility, not the deployed backup protocol: retain the current `scans`/`android_backup_reports` tables, private `scans` bucket, Auth/RLS, provisioning function and provider settings. No SQL initializer or policy change is required for this candidate. Older installed APKs can still use the earlier automatic-before-code path; the existing server remains compatible. Source changes are unpublished and require their own validation. The dated server rollout below retains its original evidence.

**Latest October 22 follow-up:** production function version 3 permits verified anonymous-owner enrollment behind its existing enable flag. Client backup is automatic; browser development stays testing-only. No SQL/RLS/provider change was required. Earlier notes describe the preceding candidate. See [current behavior](../../docs/versions/history/ANDROID_APK_HISTORY.md#automatic-production-backup-and-update-prompt-october-22-2026).

**Current addendum, October 22, 2026:** production backup resources are now initialized, the provisioning function is deployed, and the maintainer enabled its server-only flag. All nine catalog checks and safe HTTP checks passed; original reports, guidelines, users, photo metadata, bucket settings, policies and grants remain unchanged. Do not rerun the initializer or historical security migration on production or the initialized testing project. Use [current deployment status and preservation limits](../../docs/versions/history/ANDROID_APK_HISTORY.md#production-cloud-deployment-status-october-22-2026) and [rollback instructions](../../docs/versions/ANDROID_APK_VERSIONING.md#server-preparation-and-review). Older dated pending-rollout notes below retain their original scope.

[inspect-android-backup-production.sql](inspect-android-backup-production.sql) records aggregate preservation evidence without returning report/photo/user fields. [verify-android-backup.sql](verify-android-backup.sql) has nine boolean checks plus full definitions for review. Some SQL clients show only the final statement's result; execute those checks individually or combine them with `UNION ALL` rather than treating a displayed function definition as proof that all checks passed. Private snapshots and partial historical media backups stay ignored under `.tools/supabase-backups/`; no real user data belongs in these SQL files.

**Current addendum, October 21, 2026:** testing has its initialized schema, deployed provisioning function, pinned development/debug routing and explicitly copied six public guideline rows. Production reports/photos/users remain untouched; production backup SQL/function rollout is pending. Browser development has opt-in test uploads; published browser behavior is preserved. The dated setup/transition notes below retain their original scope. See [current routing and server preparation](../../docs/versions/history/ANDROID_APK_HISTORY.md#development-and-production-routing-october-21-2026).

**Empty testing project, October 20, 2026:** [initialize-android-test-project.sql](initialize-android-test-project.sql), the existing security/backup scripts, and [harden-android-test-project.sql](harden-android-test-project.sql) initialize a separately verified empty testing project. `node tools/prepare-supabase-test.mjs --project-ref <testing-ref>` composes one transaction and a hashed review plan under ignored `.tools/supabase-testing/`; it performs no remote calls and copies no application data. The initialized `mangoleafai-testing` project now has empty application tables and private photo storage. Production resources remain preserved. See [testing setup and current connection limits](../../docs/versions/ANDROID_APK_VERSIONING.md#separate-testing-project). Existing maintenance scripts below still are not a complete empty-project baseline by themselves.

**New Android candidate, October 20, 2026:** [android-backup-vault.sql](android-backup-vault.sql) is an unapplied forward change for optional recovery-code backup using the preserved `scans` table and private image bucket. It adds new owner-scoped manifests and bounded provisioning; it must not replace or claim historical data. The browser compatibility app remains local-only. Review [Android server preparation and rollback](../../docs/versions/ANDROID_APK_VERSIONING.md#server-preparation-and-review) before applying anything. Builds and diagnosis never run these SQL files automatically.

**Current source candidate, October 15, 2026:** the app now stores reports/photos only in IndexedDB and uses Supabase for public guidelines. These SQL files remain historical security and preservation tools for retained cloud resources; they are not setup requirements for the local-only candidate. No SQL, server resource, or Auth setting was changed by that candidate. See the [transition and rollback boundary](../../docs/security/SECURITY-AND-SYNC-HISTORY.md#local-only-history-candidate-october-15-2026).

</details>

This folder keeps the database instructions used to protect MangoLeaf AI's cloud scan records and photos, plus scripts for checking those protections and pausing cloud writes during a problem.

Think of these files as saved instructions for a maintainer. The live Supabase project stores and enforces the security rules; these files explain how those rules were applied and can be checked later.

## Does the application run these files?

No. Opening the app, taking a photo, running `bun run dev`, or building the app does not execute these SQL files. Farmers do not need to open them or follow extra steps.

The APK runs diagnosis locally and stores History in SQLite and private photo files. It can refresh public guidance and can send eligible reports to private backup after verified recovery-code setup. Those operations use the deployed API and policies. Public browser builds only provide project and installer pages.

This folder does not contain the actual database, uploaded photos, or a data backup. Private backups belong under ignored `.tools/supabase-backups/`, outside the public app and tracked documentation.

## What does each file do?

| File                                                             | Plain-English purpose                                                                                                                                                                                       | Does running it make lasting cloud changes?                                                                                                                                                        |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [secure-cloud-sync.sql](secure-cloud-sync.sql)                   | Install the rules that let each signed guest access only their own cloud scans and photos. Keep published treatment guidelines readable by everyone, while preventing ordinary app users from editing them. | **Yes.** It changes the scan table layout, access permissions, and security rules. It preserves existing rows and photos.                                                                          |
| [verify-cloud-security.sql](verify-cloud-security.sql)           | Inspect the installed settings: is the photo bucket private, are the expected rules present, and are access permissions restricted? Report an error when a required check fails.                            | **No.** It reads settings and counts inside a read-only transaction.                                                                                                                               |
| [test-cloud-policy-fixtures.sql](test-cloud-policy-fixtures.sql) | Copy the installed rules into temporary test tables. Pretend to be two different visitors and a caller without a signed session, then check which actions are allowed or blocked.                           | **No lasting changes.** It creates temporary test data and finishes with `ROLLBACK`, which cancels the test transaction. It does not create real Auth users, application scans, or Storage photos. |
| [rollback-cloud-security.sql](rollback-cloud-security.sql)       | Pause cloud writes and deletions while a maintainer investigates a problem. Keep private owner reads and the existing cloud data.                                                                           | **Yes.** It changes permissions and removes the write/delete policies. It does not restore the old public access rules.                                                                            |

## What protection does the first script add?

The old setup trusted a browser's `device_id`, which a caller could change. The new rules compare each request's verified guest identity with the saved record's `owner_id`.

For example, Visitor A can access Visitor A's new cloud scans and photos. Visitor A cannot access Visitor B's scans by changing the device ID in a request. A caller without a signed session cannot read private scans, but can still download the public treatment guidelines.

The script also adds fields for the owner, photo location, and model version. It does not guess who owns older records or automatically assign them to a new guest. See [legacy data and the rollout status](../../docs/security/SECURITY-AND-SYNC-HISTORY.md#implementation-status) for the preserved records and verification limits.

## Are these migrations?

A **migration** is a planned change to a database's structure or rules.

`secure-cloud-sync.sql` is the forward security change. It was applied to the existing project on October 2, 2026 through Supabase MCP as migration `secure_guest_owned_cloud_sync`, recorded with history version `20261002152830`.

The two verification files are checks, not setup migrations. The rollback file is an optional maintenance action that pauses writes; it is not a complete restoration of the previous database setup.

These are reviewed maintenance scripts under `supabase/sql/`, not a Supabase CLI-generated `supabase/migrations/` directory. They are also not a complete setup for an empty project: the forward script expects the existing `scans` and `guidelines` tables and the `scans` bucket.

## When would a maintainer use them?

- **To understand the existing setup:** read this guide and the [full security and recovery guide](../../docs/security/SECURITY-AND-SYNC.md). There is no need to rerun a migration just because these files exist.
- **To apply a reviewed security change:** first verify the backup and prerequisites, then use the forward script through an authorized database connection or migration tool. The `scans` bucket must already be private.
- **To check the installed protections:** use the catalog verification and temporary policy tests after the forward change has committed. The temporary tests check database permissions; they do not prove real guest sign-in or photo upload/download works from a browser.
- **To pause cloud writes during recovery:** use the rollback script only when that pause is intended. After resolving the problem, review the backup and prerequisites before reapplying the forward script and checking it again.

Do not run all four files as one setup sequence. The rollback would pause the cloud writes that the forward script enabled. Each file's opening comments explain its prerequisites, and database maintenance requires an appropriately privileged connection.

## Which settings are separate from these scripts?

**Allow anonymous sign-ins** is an Auth setting. These SQL files do not enable it. It can be used by eligible backup enrollment after the user sets up a recovery code. Ordinary app startup and scanning stay local. See the security guide for the verified ownership flow.

**Private bucket** is a Storage setting. Set it through the Supabase dashboard or supported Storage API. The forward SQL checks that it is already private; it does not switch the bucket to private or directly modify Storage metadata.

A failure in guest sign-in can leave cloud uploads waiting even when the database rules are correct. The SQL checks alone do not establish that all parts of synchronization work.

## Where to read more

- [Security rules, backups, evidence, and recovery](../../docs/security/SECURITY-AND-SYNC.md)
- [Project setup](../../SETUP.md#configure-supabase)
