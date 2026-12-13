import { useEffect, useState } from "react";
import { liveQuery } from "dexie";
import { isAndroidBuild } from "@/lib/native-bridge";
import {
  subscribeStorageChange,
  type StorageScope,
} from "@/lib/native-storage";
import { observeStorageQuery } from "@/lib/storage-query";

/** Browser queries observe Dexie; native queries refresh after committed SQLite operations. */
export function useStorageQuery<T>(
  query: (() => Promise<T>) | null,
  scope: StorageScope = "all",
  previewKey?: string,
) {
  const [attempt, retry] = useState(0);
  const [state, setState] = useState<{
    query: typeof query;
    previewKey?: string;
    attempt: number;
    data?: T;
    error?: Error;
  }>();
  // Drop multi-select IDs as soon as the caller stops observing that query.
  if (!query && state) setState(undefined);
  useEffect(() => {
    if (!query) return;
    const publish = (data: T) => setState({ query, attempt, data, previewKey });
    const fail = () =>
      setState({
        query,
        attempt,
        error: new Error("Local storage could not be read."),
      });
    if (!isAndroidBuild()) {
      const subscription = liveQuery(query).subscribe({
        next: publish,
        error: fail,
      });
      return () => subscription.unsubscribe();
    }
    return observeStorageQuery(
      query,
      (changed) => subscribeStorageChange(changed, scope),
      publish,
      fail,
    );
  }, [query, scope, attempt, previewKey]);
  const current =
    query && state?.query === query && state.attempt === attempt
      ? state
      : undefined;
  // Only an opted-in caller may display the preceding result while a new read is pending.
  // Keep it separate so callers never treat it as the answer to the new query.
  const preview =
    !current &&
    query &&
    previewKey !== undefined &&
    state?.previewKey === previewKey &&
    state.attempt === attempt
      ? state.data
      : undefined;
  return {
    data: current?.data,
    preview,
    error: current?.error,
    retry: () => retry((value) => value + 1),
  };
}
