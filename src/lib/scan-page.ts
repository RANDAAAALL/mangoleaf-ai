import type { ScanListRecord } from "@/lib/scan-photo";

export const scanCategories = [
  "all",
  "anthracnose",
  "healthy",
  "sooty",
  "scab",
  "canker",
  "black",
  "uncertain",
] as const;
export type ScanCategory = (typeof scanCategories)[number];
export type ScanFilter = { search: string; category: ScanCategory };
export type ScanPageRequest = ScanFilter & {
  recent: boolean;
  page: number;
  size: number;
};

export type ScanPage = {
  rows: ScanListRecord[];
  page: number;
  hasScans: boolean;
  counts: Partial<Record<ScanCategory, number>>;
};
