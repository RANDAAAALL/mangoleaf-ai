import { useState } from "react";
import { createRoot } from "react-dom/client";
import { ScanHistoryList } from "@/components/scan/scan-history-list";
import { ScanDetailsModal } from "@/components/modal/scan-details-modal";
import { useScanPage } from "@/hooks/useScanPage";
import { UNCERTAIN_LABEL } from "@/lib/constants";
import { notifyStorageChange } from "@/lib/native-storage";
import type { ScanListRecord } from "@/lib/scan-photo";

// Synthetic native protocol exercises production readers/components without any database or Auth.
const query = new URLSearchParams(location.search);
// Simulate a partially filled final page with a controllable native reply.
let lastPage = 1;
let holdDeletePage = false;
const rowCount = query.has("five") ? 5 : query.has("paging") ? 7 : 500;
let rows = Array.from({ length: rowCount }, (_, index) => ({
  id: `fixture-${index}`,
  // Only the first page has a two-line badge on phones.
  disease_name:
    query.has("paging") && index === 0 ? UNCERTAIN_LABEL : "Healthy Leaf",
  confidence: 0.95,
  image_url: "https://legacy.invalid/never-read",
  updated_at: "2026-10-26T00:00:00Z",
  photoUri:
    query.has("missing") && index === 0
      ? "/_native/photos/missing"
      : query.has("invalid") && index === 0
        ? "https://legacy.invalid/never-read"
        : `/_native/photos/fixture-${index}`,
}));
const calls: string[] = [];
const historyFixture = {
  calls,
  deletions: 0,
  holding: false,
  release: () => {},
};
const port: {
  onmessage?: (event: { data: string }) => void;
  postMessage(data: string): void;
} = {
  postMessage(data) {
    const { id, method, payload } = JSON.parse(data);
    calls.push(method);
    const matches = rows.filter((row) =>
      row.disease_name.toLowerCase().includes(payload.search.toLowerCase()),
    );
    const filtered = matches.filter(
      (row) =>
        payload.category === "all" ||
        row.disease_name.toLowerCase().includes(payload.category),
    );
    const respond = (result: unknown) =>
      port.onmessage?.({ data: JSON.stringify({ id, result }) });
    if (method === "storage.report.matchingIds") {
      queueMicrotask(() => respond(filtered.map((row) => row.id)));
      return;
    }
    if (method !== "storage.report.page")
      throw Error("Unexpected native method");
    const { page, size, recent } = payload;
    const actual = Math.min(page, Math.ceil(filtered.length / size) || 1);
    const result = {
      rows: filtered.slice((actual - 1) * size, actual * size),
      page: actual,
      hasScans: rows.length > 0,
      counts: recent
        ? {}
        : {
            all: matches.length,
            healthy: matches.filter(
              (row) => row.disease_name === "Healthy Leaf",
            ).length,
            uncertain: matches.filter(
              (row) => row.disease_name === UNCERTAIN_LABEL,
            ).length,
            scab: 0,
          },
    };
    const holdPage =
      query.has("paging") && !recent && !payload.search && page !== lastPage;
    if (!recent) lastPage = page;
    const failRead = () =>
      port.onmessage?.({
        data: JSON.stringify({ id, error: { code: "STORAGE_UNAVAILABLE" } }),
      });
    if (
      holdDeletePage ||
      holdPage ||
      (query.has("delayed") && payload.search === "nothing")
    ) {
      const reject = holdDeletePage && query.has("delete-read-error");
      holdDeletePage = false;
      historyFixture.holding = true;
      historyFixture.release = () => {
        historyFixture.holding = false;
        if (reject) failRead();
        else respond(result);
      };
    } else if (
      !recent &&
      (query.has("error") || (query.has("page-error") && page === 2))
    ) {
      query.delete("error");
      query.delete("page-error");
      queueMicrotask(failRead);
    } else queueMicrotask(() => respond(result));
  },
};
Object.assign(window, { MangoLeafNative: port, historyFixture });

/** Exercise the real photo/list lifecycle, including metadata refresh and deletion. */
function Harness() {
  const [full, setFull] = useState(false);
  const historyPage = useScanPage(!full);
  const [selected, setSelected] = useState<ScanListRecord | null>(null);
  const remove = async (ids: string[]) => {
    // Commit the synthetic write now. Only the next page read waits for release.
    historyFixture.deletions++;
    rows = rows.filter((row) => !ids.includes(row.id));
    holdDeletePage = query.has("hold-delete");
    notifyStorageChange("reports");
  };
  return (
    <>
      <button onClick={() => setFull(false)}>Home fixture</button>
      <button onClick={() => setFull(true)}>History fixture</button>
      <button onClick={() => notifyStorageChange("reports")}>
        Refresh reports fixture
      </button>
      <button onClick={() => notifyStorageChange("guidelines")}>
        Refresh guidelines fixture
      </button>
      <output>{historyPage.data?.rows.length ?? 0}</output>
      <ScanHistoryList
        key={String(full)}
        historyPage={historyPage}
        language="en"
        onSelectScan={setSelected}
        onDeleteScan={(id) => remove([id])}
        onDeleteScans={full ? remove : undefined}
      />
      {selected && (
        <ScanDetailsModal
          scan={selected}
          language="en"
          guidelineText={{ en: "Fixture advice", bis: "Fixture advice" }}
          onLanguageChange={() => {}}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Harness />);
