import { useCallback, useEffect, useRef, useState } from 'react';
import { useBuilding } from '../context/BuildingContext';
import { BuildingScrubber } from './BuildingScrubber';
import { TopNavigation } from './TopNavigation';
import { CompassOverlay } from './CompassOverlay';
import { BottomControls } from './BottomControls';
import { ApartmentSidebar } from './ApartmentSidebar';

export function ViewerLayout() {
  const { normalizedAngle, resetToNorth: resetLandscapeNorth } = useBuilding();

  const layoutRef = useRef(null);
  const [viewMode, setViewMode] = useState('landscape');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [buildingResetTrigger, setBuildingResetTrigger] = useState(0);
  const [buildingAzimuth, setBuildingAzimuth] = useState(0);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const handleResetNorth = useCallback(() => {
    if (viewMode === 'building') {
      setBuildingResetTrigger((prev) => prev + 1);
    } else {
      resetLandscapeNorth();
    }
  }, [viewMode, resetLandscapeNorth]);

  const handleToggleFullscreen = useCallback(async () => {
    const target = layoutRef.current || document.documentElement;
    try {
      if (!document.fullscreenElement) {
        if (target.requestFullscreen) {
          await target.requestFullscreen();
        }
      } else if (document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen rejection if blocked by browser policy
    }
  }, []);

  const activeCompassAngle = viewMode === 'building' ? buildingAzimuth : normalizedAngle;

  return (
    <div
      ref={layoutRef}
      className={`flex h-dvh w-screen overflow-hidden bg-[#F3F3F1] ${
        isFullscreen ? 'p-0' : 'p-2 sm:p-3'
      }`}
    >
      <div
        className={`relative flex h-full w-full overflow-hidden bg-white shadow-[0_2px_20px_rgba(0,0,0,0.06)] ${
          isFullscreen ? 'rounded-none border-0' : 'rounded-2xl border border-black/8'
        }`}
      >
        {/* Main 3D / Scrubbable Viewer Region */}
        <div className="relative flex h-full min-w-0 flex-1 flex-col overflow-hidden transition-all duration-300 ease-out">
          <div className="pointer-events-none absolute inset-x-3 top-3 z-30 flex items-center justify-between gap-2 sm:inset-x-4 sm:top-4">
            <div className="hidden w-11 shrink-0 sm:block" aria-hidden="true" />
            <TopNavigation
              viewMode={viewMode}
              onSelectMode={setViewMode}
              isSidebarOpen={isSidebarOpen}
              onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
            />
            <CompassOverlay
              angle={activeCompassAngle}
              onResetNorth={handleResetNorth}
            />
          </div>

          <BuildingScrubber
            viewMode={viewMode}
            buildingResetTrigger={buildingResetTrigger}
            onBuildingAzimuthChange={setBuildingAzimuth}
          />

          <BottomControls
            onResetNorth={handleResetNorth}
            isFullscreen={isFullscreen}
            onToggleFullscreen={handleToggleFullscreen}
          />
        </div>

        {/* Persistent Receding Apartment Sidebar */}
        <ApartmentSidebar
          isOpen={isSidebarOpen}
          onToggle={() => setIsSidebarOpen((prev) => !prev)}
        />
      </div>
    </div>
  );
}
