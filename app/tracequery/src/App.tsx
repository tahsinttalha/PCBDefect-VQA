import { useEffect } from "react";
import { MotionConfig } from "motion/react";
import { useTraceQueryStore } from "./store/useTraceQueryStore";
import { LeftRail } from "./components/layout/LeftRail";
import { TopBar } from "./components/layout/TopBar";
import { RightPanel } from "./components/layout/RightPanel";
import { CommandPalette } from "./components/layout/CommandPalette";
import { ToastHost } from "./components/layout/ToastHost";
import { InspectionCanvas } from "./components/inspection/InspectionCanvas";
import { PcbViewerModal } from "./components/inspection/PcbViewerModal";
import { LiveAgentPanel } from "./components/agents/LiveAgentPanel";
import { ReviewQueueView } from "./components/review/ReviewQueueView";
import { BenchmarksView } from "./components/views/BenchmarksView";

export default function App() {
  const {
    theme,
    activeView,
    commandPaletteOpen,
    setCommandPaletteOpen,
    viewerModalRecordId,
    openViewerModal,
    rightPanelOpen,
    setRightPanelOpen,
    setMobileRailOpen,
  } = useTraceQueryStore();

  // Apply Material 3 theme attribute
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  // Global keyboard shortcuts (Cmd/Ctrl+K, Esc)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
        return;
      }
      if (e.key === "Escape") {
        if (commandPaletteOpen) setCommandPaletteOpen(false);
        else if (viewerModalRecordId) openViewerModal(null);
        else if (rightPanelOpen && window.innerWidth < 1280) setRightPanelOpen(false);
        else setMobileRailOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    commandPaletteOpen,
    setCommandPaletteOpen,
    viewerModalRecordId,
    openViewerModal,
    rightPanelOpen,
    setRightPanelOpen,
    setMobileRailOpen,
  ]);

  return (
    <MotionConfig reducedMotion="user">
      <div
        className="flex h-full w-full overflow-hidden"
        style={{ backgroundColor: "var(--surface)", color: "var(--on-surface)" }}
      >
        <LeftRail />

        <div className="flex flex-1 min-w-0 flex-col h-full overflow-hidden">
          <TopBar />

          <main className="flex flex-1 min-h-0 flex-col overflow-hidden">
            {activeView === "inspect" && <InspectionCanvas />}
            {activeView === "agents" && (
              <div className="flex-1 overflow-y-auto tq-scroll">
                <LiveAgentPanel fullWidth />
              </div>
            )}
            {activeView === "review" && <ReviewQueueView />}
            {activeView === "benchmarks" && <BenchmarksView />}
          </main>
        </div>

        {/* Dock right panel on Inspect view by default so Review & Benchmarks keep full reading width */}
        {activeView === "inspect" && <RightPanel />}

        <PcbViewerModal />
        <CommandPalette />
        <ToastHost />
      </div>
    </MotionConfig>
  );
}
