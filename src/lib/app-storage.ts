import { db, type DiseaseGuideline } from "@/lib/db";
import { isAndroidBuild, nativeRequest } from "@/lib/native-bridge";
import {
  findNativeScan,
  notifyStorageChange,
  readNativeGuidelines,
  readNativeScanPage,
} from "@/lib/native-storage";
import {
  sameGuidelineSnapshot,
  type GuidelineChange,
} from "@/lib/guidelines-sync";
import {
  scanCategories,
  type ScanFilter,
  type ScanPage,
  type ScanPageRequest,
} from "@/lib/scan-page";

// Only isolated browser compatibility fixtures use the preserved Dexie store.
function legacyScans(search: string) {
  return db.scans
    .orderBy("updated_at")
    .reverse()
    .filter(
      (row) =>
        row._status !== "pending-delete" &&
        row.disease_name.toLowerCase().includes(search.toLowerCase()),
    );
}

export async function readScanPage(
  request: ScanPageRequest,
): Promise<ScanPage> {
  if (isAndroidBuild()) return readNativeScanPage(request);
  const { recent, search, category, page, size } = request;
  if (recent) {
    const rows = await legacyScans("").limit(size).toArray();
    return { rows, page: 1, hasScans: rows.length > 0, counts: {} };
  }
  const matches = await legacyScans(search).toArray();
  const counts: ScanPage["counts"] = { all: matches.length };
  for (const key of scanCategories) {
    if (key !== "all")
      counts[key] = matches.filter((scan) =>
        scan.disease_name.toLowerCase().includes(key),
      ).length;
  }
  const filtered =
    category === "all"
      ? matches
      : matches.filter((scan) =>
          scan.disease_name.toLowerCase().includes(category),
        );
  const actualPage = Math.min(page, Math.ceil(filtered.length / size) || 1);
  return {
    rows: filtered.slice((actualPage - 1) * size, actualPage * size),
    page: actualPage,
    hasScans:
      matches.length > 0 || (await legacyScans("").first()) !== undefined,
    counts,
  };
}

export async function readMatchingScanIds(
  filter: ScanFilter,
): Promise<string[]> {
  if (isAndroidBuild())
    return nativeRequest<string[]>("storage.report.matchingIds", filter);
  return legacyScans(filter.search)
    .and(
      (scan) =>
        filter.category === "all" ||
        scan.disease_name.toLowerCase().includes(filter.category),
    )
    .primaryKeys();
}

export function findStoredScan(hash: string, modelVersion: string) {
  if (isAndroidBuild()) return findNativeScan(hash, modelVersion);
  return db.scans
    .where("image_hash")
    .equals(hash)
    .filter(
      (row) =>
        row._status !== "pending-delete" && row.model_version === modelVersion,
    )
    .first();
}

export function readStoredGuidelines(): Promise<DiseaseGuideline[]> {
  return isAndroidBuild() ? readNativeGuidelines() : db.guidelines.toArray();
}

/** Both storage engines compare the previous snapshot inside their write transaction. */
export async function replaceStoredGuidelines(
  rows: DiseaseGuideline[],
  baseline: DiseaseGuideline[],
  canWrite: () => boolean,
) {
  if (!canWrite()) return false;
  if (isAndroidBuild()) {
    const saved = await nativeRequest<boolean>("storage.guidelines.replace", {
      rows,
      expected: baseline,
    });
    if (saved) notifyStorageChange("guidelines");
    return saved;
  }
  return db
    .transaction("rw", db.guidelines, async (transaction) => {
      const stored = await db.guidelines.toArray();
      if (!canWrite() || !sameGuidelineSnapshot(stored, baseline)) return false;
      if (sameGuidelineSnapshot(stored, rows)) return true;
      await db.guidelines.clear();
      await db.guidelines.bulkPut(rows);
      if (!canWrite()) transaction.abort();
      return true;
    })
    .catch((error) => {
      if (error?.name === "AbortError" && !canWrite()) return false;
      throw error;
    });
}

export async function applyStoredGuidelineChange(change: GuidelineChange) {
  if (isAndroidBuild()) {
    await nativeRequest("storage.guidelines.change", change);
    notifyStorageChange("guidelines");
  } else if (change.type === "DELETE") await db.guidelines.delete(change.id);
  else await db.guidelines.put(change.guideline);
}
