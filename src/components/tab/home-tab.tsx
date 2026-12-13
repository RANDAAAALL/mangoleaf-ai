import type { ScanPageController } from "@/hooks/useScanPage";
import { memo } from "react";
import { type ScanListRecord } from "@/lib/scan-photo";
import { type Language } from "@/lib/translations";
import { HowItWorksSteps } from "@/components/scan/how-it-works-steps";
import { DiseaseCoverageCard } from "@/components/scan/disease-coverage-card";
import { ScanHistoryList } from "@/components/scan/scan-history-list";
import { DownloadPromptCard } from "@/components/scan/download-prompt-card";
import { isAndroidBuild } from "@/lib/native-bridge";

interface HomeTabProps {
  historyPage: ScanPageController;
  language: Language;
  onSelectScan: (scan: ScanListRecord) => void;
  onDeleteScan: (id: string) => Promise<void>;
  onViewAllHistory: () => void;
  onScanPress: () => void;
  onDownload: () => void;
}

export const HomeTab = memo(function HomeTab({
  historyPage,
  language,
  onSelectScan,
  onDeleteScan,
  onViewAllHistory,
  onScanPress,
  onDownload,
}: HomeTabProps) {
  return (
    <>
      <HowItWorksSteps language={language} />
      <DiseaseCoverageCard language={language} />
      <div className={isAndroidBuild() ? "" : "md:hidden"}>
        <ScanHistoryList
          historyPage={historyPage}
          language={language}
          onSelectScan={onSelectScan}
          onDeleteScan={onDeleteScan}
          onViewAllHistory={onViewAllHistory}
          onScanPress={onScanPress}
        />
      </div>
      <div className={isAndroidBuild() ? "hidden" : "hidden md:block"}>
        <DownloadPromptCard language={language} onDownload={onDownload} />
      </div>
    </>
  );
});
