# Supabase guidelines, preserved cloud data, and recovery

## Current client behavior

Both APK variants save scans and photos locally. Verified recovery-code setup enables optional foreground backup when connected. Restore copies completed reports using a temporary source session. The receiving backup retains its own credentials and Pause setting. Confirmed cloud deletion jobs remain scoped to that backup. Auth and row-level security enforce ownership for private data.

The companion PWA serves public pages and APK guidance. It leaves legacy browser scan data in place and does not start private backup. Public treatment guidance refreshes independently inside the APK. The [security and sync history](SECURITY-AND-SYNC-HISTORY.md) records earlier clients, hosted migrations, and their verification scope. [Current architecture and synchronization](../ARCHITECTURE.md#synchronization)

## Ownership rules

A browser-safe project key identifies the backend. A verified Supabase Auth identity and protected server-owned vault claim establish private backup access. Database and Storage policies scope the backup to its owner. Device IDs and editable user metadata cannot grant access. Keep service-role or secret keys out of the public website and APK bundle.

| Resource                                           | Current access                                                                                              |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `public.guidelines`                                | Public read and Realtime guidance for the APK, with administrative changes handled separately               |
| `public.scans` and `public.android_backup_reports` | Authenticated, owner-scoped records and backup manifests                                                    |
| Private `scans` Storage bucket                     | Authenticated access to owner-scoped photo files                                                            |
| Historical scan rows and photo objects             | Preserved under existing policies, with ownership verification required before any recovery or reassignment |

## Configuration checklist

- Keep the Production and testing projects separate. The production APK uses the production project. Debug uses testing. Keep application scans and automated tests on the authorized targets described in the [Android guide](../versions/ANDROID_APK_VERSIONING.md#runtime-and-data-preservation) and [testing guide](../testing/TESTING.md#cloud-ownership-and-offline-checks).
- Keep the reviewed Auth settings, private bucket, grants, row policies, backup resources, and transfer functions in place. The server-only `ANDROID_BACKUP_PROVISIONING_ENABLED` flag controls new provisioning. Preserve existing projects and follow the reviewed setup if a change is needed. [Supabase setup](../../SETUP.md#configure-supabase) and [SQL maintenance guide](../../supabase/sql/README.md)
- Keep public treatment guidance independent of private backup. Retain public SELECT, administrative writes, and Realtime publication membership. The app keeps guidance locally for offline use. [Guideline sources](../treatment-guidelines/TREATMENT-GUIDELINES-REVIEW-2026-10-02.md)

## Backup before changing cloud settings

Store a private local backup under ignored `.tools/supabase-backups/<snapshot>/`. A backup needs:

1. The scan and guideline records, with original IDs and values.
2. Table definitions, columns, indexes, grants, RLS policies, and relevant publication membership.
3. Storage bucket settings and object inventory.
4. The actual photo bytes, with file sizes and hashes. Photo URLs or Storage metadata alone are not a photo backup.
5. The corresponding application source snapshot and an inventory of which configuration values require dashboard actions.

Compare inventories and hashes before proceeding. Preserve the original backup rather than editing it into the new schema. Private data, service keys, signed URLs, access tokens, and refresh tokens do not belong in commits or public reports. No duplicate cloud tables or second cloud bucket are required merely to hold a backup.

## Verification and evidence limits

Use the scoped [catalog checks and policy fixtures](../../supabase/sql/README.md) for authorization review. Use a local mock backend for automated app workflows. Verify separate owner access and public guideline reads in the appropriate environment. Record the exact app, APK, model, and target for a device check. The [dated implementation evidence](SECURITY-AND-SYNC-HISTORY.md#implementation-status) keeps previous local checks, hosted findings, and deployment observations attached to their recorded versions.

## Recovery and rollback

Use the private backup and the recorded migration receipt to compare the actual configuration before changing it. Preserve rows, private photo objects, local data, verified credentials, and scoped deletion queues. Prefer correcting the matching client or stopping new provisioning through its server flag. Existing sessions and deletion work have separate lifecycles.

The [Android server preparation guide](../versions/ANDROID_APK_VERSIONING.md#server-preparation-and-review) covers current backup safeguards. The [original cloud-security rollback record](SECURITY-AND-SYNC-HISTORY.md#recovery-and-rollback) describes the earlier migration and its limited write-pause SQL.

## Earlier records

The [security and sync history](SECURITY-AND-SYNC-HISTORY.md) preserves earlier browser sync, Android backup candidates, access-control reviews, and hosted migration evidence.

## Official references

- [Supabase anonymous sign-ins](https://supabase.com/docs/guides/auth/auth-anonymous): guest sessions, ownership, session loss, and abuse prevention.
- [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security): grants, signed identity, and ownership predicates.
- [Storage access control](https://supabase.com/docs/guides/storage/security/access-control): private-object policies and the SELECT/INSERT/UPDATE requirements for upload replacement.
- [Storage bucket access models](https://supabase.com/docs/guides/storage/buckets/fundamentals): public downloads and authenticated private downloads.
- [Postgres change subscriptions](https://supabase.com/docs/guides/realtime/postgres-changes): published table events and client subscriptions.

<details>
<summary>Earlier security bookmarks</summary>

- <a id="dated-security-and-implementation-records"></a> [Dated security and implementation records](SECURITY-AND-SYNC-HISTORY.md#dated-security-and-implementation-records)
- <a id="settings-ui-lifetime-audit-november-3-2026"></a> [Settings UI lifetime audit (November 3, 2026)](SECURITY-AND-SYNC-HISTORY.md#settings-ui-lifetime-audit-november-3-2026)
- <a id="native-apk-updater-boundaries-october-26-2026"></a> [Native APK updater boundaries (October 26, 2026)](SECURITY-AND-SYNC-HISTORY.md#native-apk-updater-boundaries-october-26-2026)
- <a id="separate-receiving-backup-candidate-october-25-2026"></a> [Separate receiving backup candidate (October 25, 2026)](SECURITY-AND-SYNC-HISTORY.md#separate-receiving-backup-candidate-october-25-2026)
- <a id="recovery-code-first-client-candidate-october-25-2026"></a> [Recovery-code-first client candidate (October 25, 2026)](SECURITY-AND-SYNC-HISTORY.md#recovery-code-first-client-candidate-october-25-2026)
- <a id="shared-recovery-codes-and-restore-counts"></a> [Shared recovery codes and restore counts](SECURITY-AND-SYNC-HISTORY.md#shared-recovery-codes-and-restore-counts)
- <a id="public-apk-transfer-boundary-october-24-2026"></a> [Public APK transfer boundary (October 24, 2026)](SECURITY-AND-SYNC-HISTORY.md#public-apk-transfer-boundary-october-24-2026)
- <a id="current-website-boundary-october-24-2026"></a> [Current website boundary (October 24, 2026)](SECURITY-AND-SYNC-HISTORY.md#current-website-boundary-october-24-2026)
- <a id="recovery-and-deletion-race-audit-october-23-2026"></a> [Recovery and deletion race audit (October 23, 2026)](SECURITY-AND-SYNC-HISTORY.md#recovery-and-deletion-race-audit-october-23-2026)
- <a id="website-installation-hints-october-22-2026"></a> [Website installation hints (October 22, 2026)](SECURITY-AND-SYNC-HISTORY.md#website-installation-hints-october-22-2026)
- <a id="automatic-production-enrollment-follow-up-october-22-2026"></a> [Automatic production enrollment follow-up (October 22, 2026)](SECURITY-AND-SYNC-HISTORY.md#automatic-production-enrollment-follow-up-october-22-2026)
- <a id="production-release-preparation-october-22-2026"></a> [Production release preparation (October 22, 2026)](SECURITY-AND-SYNC-HISTORY.md#production-release-preparation-october-22-2026)
- <a id="automatic-testing-ownership-and-cleanup-october-21-2026"></a> [Automatic testing ownership and cleanup (October 21, 2026)](SECURITY-AND-SYNC-HISTORY.md#automatic-testing-ownership-and-cleanup-october-21-2026)
- <a id="confirmed-history-deletion-october-21-2026"></a> [Confirmed History deletion (October 21, 2026)](SECURITY-AND-SYNC-HISTORY.md#confirmed-history-deletion-october-21-2026)
- <a id="testing-isolation-and-development-uploads-october-21-2026"></a> [Testing isolation and development uploads (October 21, 2026)](SECURITY-AND-SYNC-HISTORY.md#testing-isolation-and-development-uploads-october-21-2026)
- <a id="recovery-code-android-candidate-october-20-2026"></a> [Recovery-code Android candidate (October 20, 2026)](SECURITY-AND-SYNC-HISTORY.md#recovery-code-android-candidate-october-20-2026)
- <a id="separate-empty-testing-project-october-20-2026"></a> [Separate empty testing project (October 20, 2026)](SECURITY-AND-SYNC-HISTORY.md#separate-empty-testing-project-october-20-2026)
- <a id="local-only-history-candidate-october-15-2026"></a> [Local-only History candidate (October 15, 2026)](SECURITY-AND-SYNC-HISTORY.md#local-only-history-candidate-october-15-2026)
- <a id="preservation-and-rollback-boundary"></a> [Preservation and rollback boundary](SECURITY-AND-SYNC-HISTORY.md#preservation-and-rollback-boundary)
- <a id="optional-diagnostics-boundary-prepared-v070-october-17-2026"></a> [Optional diagnostics boundary (prepared v0.7.0, October 17, 2026)](SECURITY-AND-SYNC-HISTORY.md#optional-diagnostics-boundary-prepared-v070-october-17-2026)
- <a id="historical-cloud-client-and-security-implementation-october-214-2026"></a> [Historical cloud client and security implementation (October 2–14, 2026)](SECURITY-AND-SYNC-HISTORY.md#historical-cloud-client-and-security-implementation-october-214-2026)
- <a id="related-setup-and-testing-guides"></a> [Related setup and testing guides](SECURITY-AND-SYNC-HISTORY.md#related-setup-and-testing-guides)
- <a id="why-this-change-is-needed"></a> [Why this change is needed](SECURITY-AND-SYNC-HISTORY.md#why-this-change-is-needed)
- <a id="what-farmers-experience"></a> [What farmers experience](SECURITY-AND-SYNC-HISTORY.md#what-farmers-experience)
- <a id="treatment-guidelines-remain-separate"></a> [Treatment guidelines remain separate](SECURITY-AND-SYNC-HISTORY.md#treatment-guidelines-remain-separate)
- <a id="guideline-update-ordering-october-7-2026"></a> [Guideline update ordering: October 7, 2026](SECURITY-AND-SYNC-HISTORY.md#guideline-update-ordering-october-7-2026)
- <a id="older-data-and-the-transition"></a> [Older data and the transition](SECURITY-AND-SYNC-HISTORY.md#older-data-and-the-transition)
- <a id="implementation-status"></a> [Implementation status](SECURITY-AND-SYNC-HISTORY.md#implementation-status)
- <a id="verified-private-backup"></a> [Verified private backup](SECURITY-AND-SYNC-HISTORY.md#verified-private-backup)
- <a id="verified-local-candidate"></a> [Verified local candidate](SECURITY-AND-SYNC-HISTORY.md#verified-local-candidate)
- <a id="pending-live-transition-and-deployment"></a> [Earlier live-transition bookmark](SECURITY-AND-SYNC-HISTORY.md#pending-live-transition-and-deployment)
- <a id="verified-live-configuration"></a> [Verified live configuration](SECURITY-AND-SYNC-HISTORY.md#verified-live-configuration)
- <a id="pending-updated-client-deployment"></a> [Pending updated-client deployment](SECURITY-AND-SYNC-HISTORY.md#pending-updated-client-deployment)

</details>
