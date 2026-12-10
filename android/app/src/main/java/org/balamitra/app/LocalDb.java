package org.balamitra.app;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.util.Iterator;

/**
 * Balamitra's on-device database (SQLite, part of Android; no extra library).
 *
 * The app's records are kept in one table of rows. Each record collection (children, mothers, growth, attendance,
 * distributions, home visits, referrals, activities, learning notes, photo metadata, audit trail ...) is stored as
 * one or more rows:
 *   - a list is stored in chunks of up to 200 records ("children#0", "children#1", ...);
 *   - a lookup table (for example photos by id) is stored one entry per row ("visualImages/abc").
 * This keeps every row well under Android's 2 MB cursor-row limit, so a photo or a long audit trail never breaks
 * loading. Every save is one transaction: either all changed collections are written or none are.
 *
 * Schema versions are migrated in onUpgrade. Version 1 is the first schema.
 */
public class LocalDb extends SQLiteOpenHelper {
    static final String NAME = "balamitra.db";
    static final int VERSION = 1;

    LocalDb(Context c) { super(c, NAME, null, VERSION); }

    @Override
    public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE records (row_key TEXT PRIMARY KEY, collection TEXT NOT NULL, data TEXT NOT NULL, updated_at INTEGER NOT NULL)");
        db.execSQL("CREATE INDEX records_collection ON records(collection)");
        db.execSQL("CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT)");
    }

    @Override
    public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
        // Future schema changes go here, one step per version. Data is never dropped.
    }

    /** All rows as a JSON array of [rowKey, collection, dataJson] for the page to reassemble; "" when empty. */
    String loadAll() {
        SQLiteDatabase db = getReadableDatabase();
        StringBuilder sb = new StringBuilder("[");
        boolean first = true;
        try (Cursor c = db.rawQuery("SELECT row_key, collection, data FROM records ORDER BY collection, row_key", null)) {
            while (c.moveToNext()) {
                if (!first) sb.append(',');
                first = false;
                sb.append('[').append(JSONObject.quote(c.getString(0))).append(',').append(JSONObject.quote(c.getString(1))).append(',').append(c.getString(2)).append(']');
            }
        }
        return first ? "" : sb.append(']').toString();
    }

    /**
     * Replaces the rows of the collections named in the payload. Payload: {"collection": [[rowKey, data], ...], ...}.
     * One transaction for the whole save.
     */
    boolean save(String payload) {
        SQLiteDatabase db = getWritableDatabase();
        db.beginTransaction();
        try {
            JSONObject p = new JSONObject(payload);
            long now = System.currentTimeMillis();
            Iterator<String> it = p.keys();
            while (it.hasNext()) {
                String coll = it.next();
                db.delete("records", "collection = ?", new String[]{coll});
                JSONArray rows = p.getJSONArray(coll);
                for (int i = 0; i < rows.length(); i++) {
                    JSONArray r = rows.getJSONArray(i);
                    ContentValues v = new ContentValues();
                    v.put("row_key", r.getString(0));
                    v.put("collection", coll);
                    v.put("data", r.get(1).toString());
                    v.put("updated_at", now);
                    db.insertOrThrow("records", null, v);
                }
            }
            ContentValues m = new ContentValues();
            m.put("key", "lastSaved");
            m.put("value", String.valueOf(now));
            db.insertWithOnConflict("meta", null, m, SQLiteDatabase.CONFLICT_REPLACE);
            db.setTransactionSuccessful();
            return true;
        } catch (Exception e) {
            return false;
        } finally {
            db.endTransaction();
        }
    }

    /** Removes every record (used by "reload sample data" and when the user clears the app). */
    void clear() {
        getWritableDatabase().delete("records", null, null);
    }

    /** Version 1.1.0 kept records in files/balamitra.json. Read it once so an update loses nothing. */
    static File legacyFile(Context c) { return new File(c.getFilesDir(), "balamitra.json"); }
}
