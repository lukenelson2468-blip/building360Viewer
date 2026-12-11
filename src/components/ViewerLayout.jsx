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
  const viewerRef = useRef(null);
  const measureRafRef = useRef(null);

  const [viewMode, setViewMode] = useState('landscape');
  const [isCarouselOpen, setIsCarouselOpen] = useState(false);
  const [cardOrder, setCardOrder] = useState(() => apartments.map((a) => a.id));
  const [selectedApartmentId, setSelectedApartmentId] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showRotateHint, setShowRotateHint] = useState(false);
  const [buildingResetTrigger, setBuildingResetTrigger] = useState(0);
  const [buildingAzimuth, setBuildingAzimuth] = useState(0);
  const [viewerSize, setViewerSize] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1024,
    height: typeof window !== 'undefined' ? window.innerHeight : 720
  }));

  const scheduleMeasure = useCallback(() => {
    if (measureRafRef.current !== null) {
      cancelAnimationFrame(measureRafRef.current);
    }
    measureRafRef.current = requestAnimationFrame(() => {
      measureRafRef.current = null;
      const el = viewerRef.current;
      const nextW = el ? el.clientWidth : window.innerWidth;
      const nextH = el ? el.clientHeight : window.innerHeight;
      if (nextW > 0 && nextH > 0) {
        setViewerSize((prev) =>
          prev.width === nextW && prev.height === nextH
            ? prev
            : { width: nextW, height: nextH }
        );
      }
      if (window.innerWidth > window.innerHeight) {
        setShowRotateHint(false);
      }
    });
  }, []);

  useEffect(() => {
    scheduleMeasure();

    const viewerEl = viewerRef.current;
    let resizeObserver = null;
    if (viewerEl && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(scheduleMeasure);
      resizeObserver.observe(viewerEl);
    }

    const handleOrientationOrResize = () => {
      scheduleMeasure();
    };

    window.addEventListener('resize', handleOrientationOrResize);
    window.addEventListener('orientationchange', handleOrientationOrResize);

    return () => {
      if (measureRafRef.current !== null) {
        cancelAnimationFrame(measureRafRef.current);
      }
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleOrientationOrResize);
      window.removeEventListener('orientationchange', handleOrientationOrResize);
    };
  }, [scheduleMeasure]);

  const releaseOrientationLock = useCallback(() => {
    try {
      if (window.screen?.orientation?.unlock) {
        window.screen.orientation.unlock();
      }
    } catch {
      // Ignore unsupported orientation unlock
    }
  }, []);

  const attemptLandscapeLock = useCallback(async () => {
    try {
      if (window.screen?.orientation?.lock) {
        await window.screen.orientation.lock('landscape');
        setShowRotateHint(false);
        scheduleMeasure();
        return true;
      }
    } catch {
      // Orientation lock failed or unsupported (e.g., iOS Safari or desktop)
    }

    // If still in portrait after attempting lock, show subtle manual rotate hint
    if (window.innerHeight > window.innerWidth) {
      setShowRotateHint(true);
    }
    return false;
  }, [scheduleMeasure]);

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
      } else {
        setShowRotateHint(false);
        releaseOrientationLock();
      }
      scheduleMeasure();
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
    };
  }, [releaseOrientationLock, scheduleMeasure]);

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
        } else {
          // Fullscreen API unsupported (e.g., iPhone Safari): still offer landscape hint in portrait
          if (window.innerHeight > window.innerWidth) {
            setShowRotateHint(true);
          }
          return;
        }
        await attemptLandscapeLock();
        scheduleMeasure();
      } else {
        releaseOrientationLock();
        setShowRotateHint(false);
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (document.webkitExitFullscreen) {
          document.webkitExitFullscreen();
        }
        scheduleMeasure();
      }
    } catch {
      if (window.innerHeight > window.innerWidth) {
        setShowRotateHint(true);
      }
    }
  }, [showOnboarding, dismissOnboarding, attemptLandscapeLock, releaseOrientationLock, scheduleMeasure]);

  const activeCompassAngle = viewMode === 'building' ? buildingAzimuth : normalizedAngle;
  const isCompactHeight = viewerSize.height < 540 && viewerSize.width > viewerSize.height;

  return (
    <div
      ref={layoutRef}
      className={`flex h-dvh w-dvw overflow-hidden bg-[#F3F3F1] ${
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
        <div
          ref={viewerRef}
          className="relative flex h-full min-w-0 flex-1 flex-col overflow-hidden"
        >
          <div
            className={`pointer-events-none absolute inset-x-3 z-30 flex items-center justify-between gap-2 sm:inset-x-4 ${
              isCompactHeight
                ? 'top-[max(0.5rem,env(safe-area-inset-top))]'
                : 'top-[max(0.75rem,env(safe-area-inset-top))] sm:top-4'
            }`}
          >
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
            viewerSize={viewerSize}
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
            showRotateHint={showRotateHint}
            onDismissRotateHint={() => setShowRotateHint(false)}
            compactHeight={isCompactHeight}
          />
        </div>
      </div>
    </div>
  );
}
