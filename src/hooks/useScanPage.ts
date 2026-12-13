import { useCallback, useEffect, useState } from "react";
import { useStorageQuery } from "@/hooks/useStorageQuery";
import { readScanPage } from "@/lib/app-storage";
import type { ScanPageRequest, ScanCategory } from "@/lib/scan-page";

function initialPage(recent: boolean, wide: boolean): ScanPageRequest {
  return {
    recent,
    page: 1,
    size: recent ? (wide ? 4 : 1) : wide ? 6 : 4,
    search: "",
    category: "all",
  };
}

/** One active display query. Changing screens resets History's transient filters. */
export function useScanPage(recent: boolean) {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)");
    const resize = () => setWide(media.matches);
    media.addEventListener("change", resize);
    resize();
    return () => media.removeEventListener("change", resize);
  }, []);
  const [request, setRequest] = useState(() => initialPage(recent, wide));
  const load = useCallback(() => readScanPage(request), [request]);
  // Page turns and resizes share a result set. A new screen, search or filter must start fresh.
  const previewKey = JSON.stringify([
    request.recent,
    request.search,
    request.category,
  ]);
  const {
    data: result,
    preview,
    error,
    retry,
  } = useStorageQuery(load, "reports", previewKey);
  const data =
    result ??
    (preview && preview.rows.length > request.size
      ? { ...preview, rows: preview.rows.slice(0, request.size) }
      : preview);
  const next = initialPage(recent, wide);
  if (request.recent !== recent) {
    setRequest(next);
  } else if (request.size !== next.size) {
    const first = (request.page - 1) * request.size;
    setRequest({
      ...request,
      size: next.size,
      page: Math.floor(first / next.size) + 1,
    });
  } else if (result && result.page !== request.page) {
    // Only the response to this request can correct the page after deletion.
    setRequest({ ...request, page: result.page });
  }
  return {
    request,
    data,
    error,
    retry,
    pagePending: preview !== undefined,
    // A successful delete invalidates the current page even if the selected
    // IDs were all off-screen. A new request keeps the previous page as a
    // preview and shares the native read already triggered by the commit.
    refreshAfterDelete: () => setRequest((current) => ({ ...current })),
    setPage: (page: number) => {
      if (!result || page === result.page) return;
      setRequest({ ...request, page });
    },
    setSearch: (search: string) =>
      setRequest((current) => ({
        ...current,
        search,
        page: 1,
        category: "all",
      })),
    setCategory: (category: ScanCategory) =>
      setRequest((current) => ({ ...current, category, page: 1 })),
  };
}

export type ScanPageController = ReturnType<typeof useScanPage>;
