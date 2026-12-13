package com.mangoleaf.ai;

import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteStatement;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Display queries run under NativeStore's lock, including count and page reads. */
final class ReportHistory {
    private static final String VISIBLE = "(status IS NULL OR status != 'pending-delete')";
    private static final String ORDER = " ORDER BY updated_at DESC,id";
    private static final String[] CATEGORIES = {
        "anthracnose", "healthy", "sooty", "scab", "canker", "black", "uncertain"
    };

    // Keep only one search's aggregate counts, never rows, IDs or photos.
    private String lastSearch;
    private JSONObject lastCounts;

    void invalidate() {
        lastSearch = null;
        lastCounts = null;
    }

    static void createIndex(SQLiteDatabase db) {
        db.execSQL("CREATE INDEX report_history ON reports(updated_at DESC,id,disease_key) WHERE " + VISIBLE);
    }

    static String diseaseKey(JSONObject record) throws JSONException {
        return record.getString("disease_name").toLowerCase(Locale.ROOT);
    }

    /** SQLiteOpenHelper wraps the entire upgrade in a transaction. Close each cursor before writing. */
    static void upgrade(SQLiteDatabase db) {
        db.execSQL("ALTER TABLE reports ADD COLUMN disease_key TEXT NOT NULL DEFAULT ''");
        String after = "";
        try (SQLiteStatement update = db.compileStatement("UPDATE reports SET disease_key=? WHERE id=?")) {
            while (true) {
                List<String> ids = new ArrayList<>();
                List<String> names = new ArrayList<>();
                try (Cursor rows = db.rawQuery("SELECT id,record FROM reports WHERE id>? ORDER BY id LIMIT 128",
                        new String[]{after})) {
                    while (rows.moveToNext()) {
                        ids.add(rows.getString(0));
                        names.add(diseaseKey(new JSONObject(rows.getString(1))));
                    }
                }
                if (ids.isEmpty()) break;
                for (int i = 0; i < ids.size(); i++) {
                    update.bindString(1, names.get(i));
                    update.bindString(2, ids.get(i));
                    update.executeUpdateDelete();
                }
                after = ids.get(ids.size() - 1);
            }
        } catch (JSONException malformed) {
            throw new IllegalStateException("INVALID_REPORT", malformed);
        }
        createIndex(db);
    }

    private record Filter(String search, String category) {
        static Filter read(JSONObject payload) throws JSONException {
            String search = payload.getString("search");
            String category = payload.getString("category");
            if (search.length() > 200 || search.indexOf('\0') >= 0 ||
                    (!category.equals("all") && !java.util.Arrays.asList(CATEGORIES).contains(category))) {
                throw new IllegalArgumentException("INVALID_ARGUMENT");
            }
            return new Filter(search.toLowerCase(Locale.ROOT), category);
        }

        String where(List<String> args) {
            String where = " WHERE " + VISIBLE;
            // instr treats %, _ and quotes as literal text, like the UI's substring search.
            if (!search.isEmpty()) {
                where += " AND instr(disease_key,?)>0";
                args.add(search);
            }
            if (!category.equals("all")) {
                where += " AND instr(disease_key,?)>0";
                args.add(category);
            }
            return where;
        }
    }

    private JSONObject counts(SQLiteDatabase db, String search) throws JSONException {
        if (search.equals(lastSearch)) return lastCounts;
        List<String> args = new ArrayList<>();
        StringBuilder sql = new StringBuilder("SELECT COUNT(*)");
        for (String category : CATEGORIES) {
            sql.append(",COUNT(CASE WHEN instr(disease_key,?)>0 THEN 1 END)");
            args.add(category);
        }
        sql.append(" FROM reports").append(new Filter(search, "all").where(args));
        JSONObject counts = new JSONObject();
        try (Cursor totals = db.rawQuery(sql.toString(), args.toArray(new String[0]))) {
            totals.moveToFirst();
            counts.put("all", totals.getInt(0));
            for (int i = 0; i < CATEGORIES.length; i++) counts.put(CATEGORIES[i], totals.getInt(i + 1));
        }
        lastSearch = search;
        lastCounts = counts;
        return counts;
    }

    JSONObject page(SQLiteDatabase db, JSONObject payload) throws JSONException {
        boolean recent = payload.getBoolean("recent");
        int size = payload.getInt("size");
        int page = payload.getInt("page");
        if (page < 1 || (recent ? (size != 1 && size != 4) : (size != 4 && size != 6))) {
            throw new IllegalArgumentException("INVALID_ARGUMENT");
        }
        Filter filter = recent ? new Filter("", "all") : Filter.read(payload);
        JSONObject counts = recent ? new JSONObject() : counts(db, filter.search());
        if (recent) page = 1;
        else {
            int matches = counts.getInt(filter.category());
            page = Math.min(page, 1 + Math.max(0, matches - 1) / size);
        }
        List<String> args = new ArrayList<>();
        String sql = "SELECT record,photo_name FROM reports" + filter.where(args) + ORDER + " LIMIT ? OFFSET ?";
        args.add(Integer.toString(size));
        args.add(Integer.toString((page - 1) * size));
        JSONArray rows = new JSONArray();
        try (Cursor cursor = db.rawQuery(sql, args.toArray(new String[0]))) {
            while (cursor.moveToNext()) rows.put(NativeStore.withPhoto(cursor.getString(0), cursor.getString(1)));
        }
        boolean hasScans = recent ? rows.length() > 0 : counts.getInt("all") > 0;
        if (!hasScans && !filter.search().isEmpty()) {
            try (Cursor any = db.rawQuery("SELECT 1 FROM reports WHERE " + VISIBLE + " LIMIT 1", null)) {
                hasScans = any.moveToFirst();
            }
        }
        return new JSONObject().put("rows", rows).put("page", page)
            .put("counts", counts).put("hasScans", hasScans);
    }

    /** Selection snapshots span all matching pages but need only identifiers. */
    JSONArray matchingIds(SQLiteDatabase db, JSONObject payload) throws JSONException {
        Filter filter = Filter.read(payload);
        List<String> args = new ArrayList<>();
        String sql = "SELECT id FROM reports" + filter.where(args) + ORDER;
        JSONArray ids = new JSONArray();
        try (Cursor cursor = db.rawQuery(sql, args.toArray(new String[0]))) {
            while (cursor.moveToNext()) ids.put(cursor.getString(0));
        }
        return ids;
    }
}
