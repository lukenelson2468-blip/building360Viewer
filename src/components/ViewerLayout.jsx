import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useBuilding } from '../context/BuildingContext';
import { loadApartments } from '../data/apartments';
import { BuildingScrubber } from './BuildingScrubber';
import { TopNavigation } from './TopNavigation';
import { CompassOverlay } from './CompassOverlay';
import { BottomControls } from './BottomControls';
import { ApartmentCarousel } from './ApartmentCarousel';
import { FullscreenOnboarding } from './FullscreenOnboarding';

const ONBOARDING_DISMISSED_KEY = 'fullscreen_onboarding_dismissed';

export function ViewerLayout() {
  const { normalizedAngle, resetToNorth: resetLandscapeNorth } = useBuilding();

  const apartments = useMemo(() => loadApartments(), []);
  const layoutRef = useRef(null);

  const [viewMode, setViewMode] = useState('landscape');
  const [isCarouselOpen, setIsCarouselOpen] = useState(false);
  const [cardOrder, setCardOrder] = useState(() => apartments.map((a) => a.id));
  const [selectedApartmentId, setSelectedApartmentId] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [buildingResetTrigger, setBuildingResetTrigger] = useState(0);
  const [buildingAzimuth, setBuildingAzimuth] = useState(0);

  useEffect(() => {
    const handleFullscreenChange = () => {
      const fsActive = Boolean(
        document.fullscreenElement || document.webkitFullscreenElement
      );
      setIsFullscreen(fsActive);
      if (fsActive) {
        setShowOnboarding(false);
        try {
          sessionStorage.setItem(ONBOARDING_DISMISSED_KEY, '1');
        } catch {
          // Ignore sessionStorage restrictions
        }
      }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
    };
  }, []);

  useEffect(() => {
    let dismissed = false;
    try {
      dismissed = sessionStorage.getItem(ONBOARDING_DISMISSED_KEY) === '1';
    } catch {
      dismissed = false;
    }

    if (dismissed || document.fullscreenElement || document.webkitFullscreenElement) {
      return undefined;
    }

    const timerId = setTimeout(() => {
      setShowOnboarding(true);
    }, 1500);

    return () => clearTimeout(timerId);
  }, []);

  const dismissOnboarding = useCallback(() => {
    setShowOnboarding(false);
    try {
      sessionStorage.setItem(ONBOARDING_DISMISSED_KEY, '1');
    } catch {
      // Ignore sessionStorage restrictions
    }
  }, []);

  const handleResetNorth = useCallback(() => {
    if (viewMode === 'building') {
      setBuildingResetTrigger((prev) => prev + 1);
    } else {
      resetLandscapeNorth();
    }
  }, [viewMode, resetLandscapeNorth]);

  const handleToggleFullscreen = useCallback(async () => {
    if (showOnboarding) {
      dismissOnboarding();
    }

    const target = layoutRef.current || document.documentElement;
    const isCurrentlyFs = Boolean(
      document.fullscreenElement || document.webkitFullscreenElement
    );

    try {
      if (!isCurrentlyFs) {
        if (target.requestFullscreen) {
          await target.requestFullscreen();
        } else if (target.webkitRequestFullscreen) {
          target.webkitRequestFullscreen();
        }
      } else if (document.exitFullscreen) {
        await document.exitFullscreen();
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      }
    } catch {
      // Gracefully dismiss if fullscreen is unavailable or blocked
    }
  }, [showOnboarding, dismissOnboarding]);

  const activeCompassAngle = viewMode === 'building' ? buildingAzimuth : normalizedAngle;

  return (
    <div
      ref={layoutRef}
      className={`flex h-dvh w-screen overflow-hidden bg-[#F3F3F1] ${
        isFullscreen
          ? 'p-0'
          : 'p-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] sm:p-3'
      }`}
    >
      <div
        className={`relative flex h-full w-full overflow-hidden bg-white shadow-[0_2px_20px_rgba(0,0,0,0.06)] ${
          isFullscreen ? 'rounded-none border-0' : 'rounded-2xl border border-black/8'
        }`}
      >
        {/* Main 3D / Scrubbable Viewer Region */}
        <div className="relative flex h-full min-w-0 flex-1 flex-col overflow-hidden">
          <div className="pointer-events-none absolute inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-30 flex items-center justify-between gap-2 sm:inset-x-4 sm:top-4">
            <div className="hidden w-11 shrink-0 sm:block" aria-hidden="true" />
            <TopNavigation
              viewMode={viewMode}
              onSelectMode={setViewMode}
              isCarouselOpen={isCarouselOpen}
              onToggleCarousel={() => setIsCarouselOpen((prev) => !prev)}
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

          <ApartmentCarousel
            apartments={apartments}
            cardOrder={cardOrder}
            onChangeOrder={setCardOrder}
            selectedApartmentId={selectedApartmentId}
            onSelectApartment={setSelectedApartmentId}
            isOpen={isCarouselOpen}
            onToggle={() => setIsCarouselOpen((prev) => !prev)}
          />

          <FullscreenOnboarding
            visible={showOnboarding}
            onDismiss={dismissOnboarding}
          />

          <BottomControls
            onResetNorth={handleResetNorth}
            isFullscreen={isFullscreen}
            onToggleFullscreen={handleToggleFullscreen}
            showOnboarding={showOnboarding}
            onDismissOnboarding={dismissOnboarding}
          />
        </div>
      </div>
    </div>
  );
}
