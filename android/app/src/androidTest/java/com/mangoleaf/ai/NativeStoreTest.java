package com.mangoleaf.ai;

import static org.junit.Assert.*;
import android.content.Context;
import androidx.test.core.app.ApplicationProvider;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Runs only against a fresh instrumented app sandbox, never production/cloud storage. */
@RunWith(AndroidJUnit4.class)
public final class NativeStoreTest {
    private Context context;
    private NativeStore store;

    @Before public void create() {
        context = ApplicationProvider.getApplicationContext();
        context.deleteDatabase("mangoleaf-native-test.db");
        store = new NativeStore(context, "mangoleaf-native-test.db");
    }

    @After public void close() {
        store.close();
        context.deleteDatabase("mangoleaf-native-test.db");
        java.io.File[] photos = new java.io.File(context.getFilesDir(), "instrumentation-photos").listFiles();
        if (photos != null) for (java.io.File photo : photos) photo.delete();
    }

    private JSONObject record(String id, String status) throws Exception {
        return new JSONObject().put("id", id).put("disease_name", "Healthy Leaf")
            .put("confidence", 0.923456789).put("updated_at", "2026-10-20T00:00:00.000Z")
            .put("_status", status).put("image_url", JSONObject.NULL)
            .put("image_hash", "same-hash").put("model_version", "v4.5.0");
    }

    private JSONObject save(JSONObject record) throws Exception {
        return (JSONObject) store.dispatch("storage.report.save", new JSONObject().put("record", record));
    }

    private JSONObject page(int number, int size, boolean recent, String search, String category) throws Exception {
        return (JSONObject) store.dispatch("storage.report.page", new JSONObject().put("page", number)
            .put("size", size).put("recent", recent).put("search", search).put("category", category));
    }

    @Test public void historyPagesClampAfterDeleteAndRefreshOnImport() throws Exception {
        assertFalse(page(1, 4, false, "", "all").getBoolean("hasScans"));
        for (int i = 0; i < 9; i++) {
            save(record("entry-" + i, "local-only").put("disease_name", i < 7 ? "Mango Scab" : "Healthy Fruit"));
        }
        save(record("hidden", "pending-delete"));
        JSONObject home = page(1, 1, true, "", "all");
        assertEquals(1, home.getJSONArray("rows").length());
        assertEquals(0, home.getJSONObject("counts").length());
        assertEquals(4, page(1, 4, true, "", "all").getJSONArray("rows").length());
        assertEquals(6, page(1, 6, false, "", "all").getJSONArray("rows").length());
        JSONObject second = page(2, 4, false, "", "all");
        assertEquals("entry-4", second.getJSONArray("rows").getJSONObject(0).getString("id"));
        assertEquals(9, second.getJSONObject("counts").getInt("all"));
        assertEquals(7, second.getJSONObject("counts").getInt("scab"));
        assertEquals(2, second.getJSONObject("counts").getInt("healthy"));
        assertEquals(3, page(2, 4, false, "MaNgO", "scab").getJSONArray("rows").length());
        JSONObject empty = page(1, 4, false, "%_", "all");
        assertTrue(empty.getBoolean("hasScans"));
        assertEquals(0, empty.getJSONArray("rows").length());
        JSONArray ids = (JSONArray) store.dispatch("storage.report.matchingIds",
            new JSONObject().put("search", "sc").put("category", "scab"));
        assertEquals(7, ids.length());
        assertEquals(9, ((JSONArray) store.dispatch("storage.report.list", new JSONObject())).length());
        store.dispatch("storage.report.delete", new JSONObject().put("ids", new JSONArray().put("entry-8")));
        assertEquals(2, page(3, 4, false, "", "all").getInt("page"));
        store.dispatch("storage.report.delete", new JSONObject().put("ids", ids));
        assertEquals(1, page(2, 4, false, "", "all").getJSONObject("counts").getInt("all"));
        JSONObject restored = record("restored", "local-only").put("updated_at", "2026-11-01T00:00:00.000Z");
        store.dispatch("storage.import", new JSONObject().put("records", new JSONArray()
            .put(new JSONObject().put("record", restored))));
        assertEquals(2, page(1, 4, false, "", "all").getJSONObject("counts").getInt("healthy"));
        assertEquals("restored", page(1, 1, true, "", "all").getJSONArray("rows").getJSONObject(0).getString("id"));
        assertThrows(IllegalArgumentException.class, () -> page(1, 500, false, "", "all"));
        assertThrows(IllegalArgumentException.class, () -> page(1, 4, false, "", "unknown"));
        assertThrows(IllegalArgumentException.class, () -> page(0, 4, false, "", "all"));
    }

    @Test public void migrateLargeHistoryInPlaceAndPreserveHiddenRows() throws Exception {
        // Recreate the original schema in the disposable test database only.
        store.close();
        try (android.database.sqlite.SQLiteDatabase old = context.openOrCreateDatabase(
                "mangoleaf-native-test.db", Context.MODE_PRIVATE, null)) {
            old.execSQL("CREATE TABLE reports (id TEXT PRIMARY KEY NOT NULL, record TEXT NOT NULL, photo_name TEXT,"
                + " photo_mime TEXT, photo_sha256 TEXT, image_hash TEXT, model_version TEXT, status TEXT, updated_at TEXT NOT NULL)");
            old.beginTransaction();
            try {
                for (int i = 0; i <= 500; i++) {
                    String id = "legacy-" + i;
                    String status = i == 500 ? "pending-delete" : "local-only";
                    JSONObject row = record(id, status);
                    old.execSQL("INSERT INTO reports(id,record,photo_name,status,updated_at) VALUES(?,?,?,?,?)",
                        new Object[]{id, row.toString(), id + ".jpg", status, row.getString("updated_at")});
                }
                old.setVersion(1);
                old.setTransactionSuccessful();
            } finally { old.endTransaction(); }
        }
        store = new NativeStore(context, "mangoleaf-native-test.db");
        // Abort a later batch to check that the ALTER and earlier updates roll back together.
        try (android.database.sqlite.SQLiteDatabase old = context.openOrCreateDatabase(
                "mangoleaf-native-test.db", Context.MODE_PRIVATE, null)) {
            old.execSQL("CREATE TRIGGER fail_upgrade BEFORE UPDATE ON reports WHEN OLD.id='legacy-400' "
                + "BEGIN SELECT RAISE(ABORT, 'UPGRADE_TEST'); END");
        }
        assertThrows(android.database.sqlite.SQLiteException.class, () -> store.getWritableDatabase());
        try (android.database.sqlite.SQLiteDatabase old = context.openOrCreateDatabase(
                "mangoleaf-native-test.db", Context.MODE_PRIVATE, null);
             android.database.Cursor rows = old.rawQuery("SELECT * FROM reports LIMIT 1", null)) {
            assertEquals(1, old.getVersion());
            assertEquals(-1, rows.getColumnIndex("disease_key"));
            assertEquals(501, android.database.DatabaseUtils.queryNumEntries(old, "reports"));
            old.execSQL("DROP TRIGGER fail_upgrade");
        }
        JSONObject last = page(125, 4, false, "LEAF", "healthy");
        assertEquals(500, last.getJSONObject("counts").getInt("healthy"));
        assertEquals(4, last.getJSONArray("rows").length());
        assertEquals("v4.5.0", last.getJSONArray("rows").getJSONObject(0).getString("model_version"));
        assertEquals(501, android.database.DatabaseUtils.queryNumEntries(store.getReadableDatabase(), "reports"));
        assertEquals(2, store.getReadableDatabase().getVersion());
        try (android.database.Cursor row = store.getReadableDatabase().rawQuery(
                "SELECT record,photo_name,disease_key FROM reports WHERE id='legacy-400'", null)) {
            assertTrue(row.moveToFirst());
            assertEquals(record("legacy-400", "local-only").toString(), row.getString(0));
            assertEquals("legacy-400.jpg", row.getString(1));
            assertEquals("healthy leaf", row.getString(2));
        }
        assertEquals(1, page(1, 1, true, "", "all").getJSONArray("rows").length());
    }

    @Test public void reportSaveIsIdempotentAndConflictsDoNotOverwrite() throws Exception {
        JSONObject record = record("one", "local-only").put("owner_id", "legacy-owner");
        save(record);
        save(record);
        assertEquals(1, ((JSONArray) store.dispatch("storage.report.list", new JSONObject())).length());
        assertThrows(IllegalStateException.class, () -> save(record("one", "local-only").put("confidence", 0.5)));
        JSONObject stored = (JSONObject) store.dispatch("storage.report.get", new JSONObject().put("id", "one"));
        assertEquals(0.923456789, stored.getDouble("confidence"), 0);
        assertEquals("legacy-owner", stored.getString("owner_id"));
    }

    @Test public void duplicateLookupRequiresSameModelAndHidesTombstones() throws Exception {
        save(record("one", "local-only"));
        save(record("hidden", "pending-delete"));
        assertEquals(1, ((JSONArray) store.dispatch("storage.report.list", new JSONObject())).length());
        Object old = store.dispatch("storage.report.findByHash", new JSONObject().put("hash", "same-hash").put("modelVersion", "v5.0.0"));
        assertEquals(JSONObject.NULL, old);
        JSONObject same = (JSONObject) store.dispatch("storage.report.findByHash", new JSONObject().put("hash", "same-hash").put("modelVersion", "v4.5.0"));
        assertEquals("one", same.getString("id"));
        assertEquals(JSONObject.NULL, store.dispatch("storage.report.get", new JSONObject().put("id", "hidden")));
    }

    @Test public void importNeverResurrectsAnExistingTombstone() throws Exception {
        save(record("hidden", "pending-delete"));
        store.dispatch("storage.import", new JSONObject().put("records", new JSONArray()
            .put(new JSONObject().put("record", record("hidden", "local-only")))));
        assertEquals(0, ((JSONArray) store.dispatch("storage.report.list", new JSONObject())).length());
        JSONObject exported = (JSONObject) store.dispatch("storage.export", new JSONObject());
        assertEquals("pending-delete", exported.getJSONArray("records").getJSONObject(0).getString("_status"));
    }

    @Test public void failedImportRollsBackEarlierRows() throws Exception {
        save(record("conflict", "local-only"));
        JSONArray records = new JSONArray().put(new JSONObject().put("record", record("new", "local-only")))
            .put(new JSONObject().put("record", record("conflict", "local-only").put("confidence", 0.5)));
        assertThrows(IllegalStateException.class, () -> store.dispatch("storage.import", new JSONObject().put("records", records)));
        assertEquals(JSONObject.NULL, store.dispatch("storage.report.get", new JSONObject().put("id", "new")));
    }

    @Test public void recoveryCannotResurrectLocallyDeletedReport() throws Exception {
        JSONObject record = record("deleted", "local-only");
        save(record);
        store.dispatch("storage.report.delete", new JSONObject().put("ids", new JSONArray().put("deleted")));
        store.dispatch("storage.import", new JSONObject().put("records", new JSONArray().put(new JSONObject().put("record", record))));
        assertEquals(0, ((JSONArray) store.dispatch("storage.report.list", new JSONObject())).length());
        assertThrows(IllegalStateException.class, () -> save(record));
        JSONObject exported = (JSONObject) store.dispatch("storage.export", new JSONObject());
        assertEquals("deleted", exported.getJSONArray("deletedIds").getString(0));
    }

    @Test public void cloudDeletionSurvivesReopenAndStaysInItsVault() throws Exception {
        String id = "33333333-3333-4333-8333-333333333333";
        String scope = "ajwlojaclehxupntnsve:11111111-1111-4111-8111-111111111111";
        save(record(id, "local-only"));
        store.dispatch("storage.report.deleteSynced", new JSONObject().put("ids", new JSONArray().put(id)).put("scope", scope));
        store.close();
        store = new NativeStore(context, "mangoleaf-native-test.db");
        assertEquals(JSONObject.NULL, store.dispatch("storage.report.get", new JSONObject().put("id", id)));
        assertEquals(1, ((JSONArray) store.dispatch("storage.cloudDelete.list", new JSONObject().put("scope", scope))).length());
        String other = "ajwlojaclehxupntnsve:22222222-2222-4222-8222-222222222222";
        assertEquals(0, ((JSONArray) store.dispatch("storage.cloudDelete.list", new JSONObject().put("scope", other))).length());
        store.dispatch("storage.cloudDelete.ack", new JSONObject().put("scope", other).put("record_id", id));
        assertEquals(1, ((JSONArray) store.dispatch("storage.cloudDelete.list", new JSONObject().put("scope", scope))).length());
        store.dispatch("storage.cloudDelete.ack", new JSONObject().put("scope", scope).put("record_id", id));
        assertEquals(0, ((JSONArray) store.dispatch("storage.cloudDelete.list", new JSONObject().put("scope", scope))).length());
        // Cloud acknowledgment must never remove the permanent local anti-resurrection record.
        assertThrows(IllegalStateException.class, () -> save(record(id, "local-only")));
    }

    @Test public void failedCloudQueueWriteCannotDeleteLocalReport() throws Exception {
        String id = "33333333-3333-4333-8333-333333333333";
        save(record(id, "local-only"));
        // Fail only the isolated test database's outbox insert, inside the deletion transaction.
        store.getWritableDatabase().execSQL("CREATE TEMP TRIGGER reject_test_queue BEFORE INSERT ON settings BEGIN SELECT RAISE(ABORT, 'TEST_QUEUE_WRITE'); END");
        assertThrows(android.database.sqlite.SQLiteException.class, () -> store.dispatch("storage.report.deleteSynced", new JSONObject()
            .put("ids", new JSONArray().put(id)).put("scope", "ajwlojaclehxupntnsve:11111111-1111-4111-8111-111111111111")));
        assertNotEquals(JSONObject.NULL, store.dispatch("storage.report.get", new JSONObject().put("id", id)));
        assertEquals(0, ((JSONObject) store.dispatch("storage.export", new JSONObject())).getJSONArray("deletedIds").length());
    }

    @Test public void importedDeletionIntentDoesNotEraseVisibleRecords() throws Exception {
        save(record("visible", "local-only"));
        store.dispatch("storage.import", new JSONObject().put("records", new JSONArray())
            .put("deletedIds", new JSONArray().put("visible").put("absent")));
        assertNotEquals(JSONObject.NULL, store.dispatch("storage.report.get", new JSONObject().put("id", "visible")));
        store.dispatch("storage.import", new JSONObject().put("records", new JSONArray()
            .put(new JSONObject().put("record", record("absent", "local-only")))));
        assertEquals(JSONObject.NULL, store.dispatch("storage.report.get", new JSONObject().put("id", "absent")));
    }

    @Test public void localArchiveIncludesPhotosAndLegacyMetadataWithoutRemoteRequests() throws Exception {
        android.graphics.Bitmap bitmap = android.graphics.Bitmap.createBitmap(2, 2, android.graphics.Bitmap.Config.ARGB_8888);
        java.io.ByteArrayOutputStream bytes = new java.io.ByteArrayOutputStream();
        assertTrue(bitmap.compress(android.graphics.Bitmap.CompressFormat.PNG, 100, bytes));
        bitmap.recycle();
        JSONObject image = new JSONObject().put("base64", android.util.Base64.encodeToString(bytes.toByteArray(), android.util.Base64.NO_WRAP))
            .put("mimeType", "image/png");
        store.dispatch("storage.report.save", new JSONObject().put("record", record("photo", "local-only").put("owner_id", "old-owner")).put("image", image));
        java.io.ByteArrayOutputStream output = new java.io.ByteArrayOutputStream();
        store.writeArchive(output);
        JSONObject archive = new JSONObject(output.toString("UTF-8"));
        assertEquals("mangoleaf-local-reports", archive.getString("format"));
        JSONObject saved = archive.getJSONArray("records").getJSONObject(0);
        assertEquals("old-owner", saved.getJSONObject("record").getString("owner_id"));
        assertFalse(saved.getJSONObject("record").has("photoUri"));
        assertArrayEquals(bytes.toByteArray(), android.util.Base64.decode(saved.getJSONObject("image").getString("base64"), android.util.Base64.DEFAULT));
    }

    @Test public void guidelineCompareAndReplacePreservesNewerChanges() throws Exception {
        JSONObject row = new JSONObject().put("id", "one").put("disease_name", "Disease")
            .put("guidelines_en", "English").put("guidelines_bis", "Bisaya");
        assertEquals(true, store.dispatch("storage.guidelines.replace", new JSONObject().put("rows", new JSONArray().put(row)).put("expected", new JSONArray())));
        assertEquals(false, store.dispatch("storage.guidelines.replace", new JSONObject().put("rows", new JSONArray()).put("expected", new JSONArray())));
        assertEquals(1, ((JSONArray) store.dispatch("storage.guidelines.get", new JSONObject())).length());
    }

    @Test public void accountSessionIsEncryptedAtRestAndCanBeRemoved() throws Exception {
        store.dispatch("storage.settings.set", new JSONObject().put("key", "supabase-backup-session").put("value", "test-session-not-a-real-token"));
        assertEquals("test-session-not-a-real-token", store.dispatch("storage.settings.get", new JSONObject().put("key", "supabase-backup-session")));
        try (android.database.Cursor cursor = store.getReadableDatabase().rawQuery("SELECT value FROM settings WHERE id=?", new String[]{"supabase-backup-session"})) {
            assertTrue(cursor.moveToFirst());
            assertFalse(cursor.getString(0).contains("test-session-not-a-real-token"));
        }
        store.dispatch("storage.settings.set", new JSONObject().put("key", "supabase-backup-session").put("value", JSONObject.NULL));
        assertEquals(JSONObject.NULL, store.dispatch("storage.settings.get", new JSONObject().put("key", "supabase-backup-session")));
    }

    @Test public void photoDiskExhaustionUsesTheSameQuotaRecoveryCodeAsSQLite() {
        java.io.IOException failure = new java.io.IOException(new android.system.ErrnoException("write", android.system.OsConstants.ENOSPC));
        assertEquals("QUOTA_EXCEEDED", NativeStore.safeError(failure));
        assertEquals("QUOTA_EXCEEDED", NativeStore.safeError(new android.database.sqlite.SQLiteFullException()));
    }

    @Test public void sqliteQuotaFailurePreservesPhotosAndRetriesTheSameReport() throws Exception {
        quotaFailurePreservesPhotosAndRetries(false);
    }

    @Test public void sqliteQuotaImportFailurePreservesPhotosAndRetriesTheSameReport() throws Exception {
        quotaFailurePreservesPhotosAndRetries(true);
    }

    private void quotaFailurePreservesPhotosAndRetries(boolean importing) throws Exception {
        android.graphics.Bitmap bitmap = android.graphics.Bitmap.createBitmap(2, 2, android.graphics.Bitmap.Config.ARGB_8888);
        java.io.ByteArrayOutputStream bytes = new java.io.ByteArrayOutputStream();
        assertTrue(bitmap.compress(android.graphics.Bitmap.CompressFormat.PNG, 100, bytes));
        bitmap.recycle();
        JSONObject image = new JSONObject().put("base64", android.util.Base64.encodeToString(bytes.toByteArray(), android.util.Base64.NO_WRAP))
            .put("mimeType", "image/png");
        store.dispatch("storage.report.save", new JSONObject().put("record", record("quota-keep", "local-only")).put("image", image));

        android.database.sqlite.SQLiteDatabase database = store.getWritableDatabase();
        database.disableWriteAheadLogging();
        long previousMaximum = database.getMaximumSize();
        long pages;
        try (android.database.Cursor cursor = database.rawQuery("PRAGMA page_count", null)) {
            assertTrue(cursor.moveToFirst());
            pages = cursor.getLong(0);
        }
        // Cap only this disposable instrumentation database. The retained payload
        // needs overflow pages, producing a real SQLiteFullException without filling the phone.
        JSONObject pending = record("quota-retry", "local-only").put("fixture_padding", "x".repeat(32 * 1024));
        JSONObject item = new JSONObject().put("record", pending).put("image", image);
        JSONObject payload = importing ? new JSONObject().put("records", new JSONArray().put(item)) : item;
        String method = importing ? "storage.import" : "storage.report.save";
        java.io.File photoDirectory = new java.io.File(context.getFilesDir(), "instrumentation-photos");
        try {
            database.setMaximumSize(pages * database.getPageSize());
            android.database.sqlite.SQLiteFullException failure = assertThrows(android.database.sqlite.SQLiteFullException.class,
                () -> store.dispatch(method, payload));
            assertEquals("QUOTA_EXCEEDED", NativeStore.safeError(failure));
            assertEquals(1, ((JSONArray) store.dispatch("storage.report.list", new JSONObject())).length());
            assertEquals(JSONObject.NULL, store.dispatch("storage.report.get", new JSONObject().put("id", "quota-retry")));
            assertEquals(1, photoDirectory.listFiles().length);
        } finally {
            database.setMaximumSize(previousMaximum);
        }
        // Retrying the same retained result is idempotent, including its private photo.
        store.dispatch(method, payload);
        store.dispatch(method, payload);
        assertEquals(2, ((JSONArray) store.dispatch("storage.report.list", new JSONObject())).length());
        assertEquals(2, photoDirectory.listFiles().length);
    }
}
